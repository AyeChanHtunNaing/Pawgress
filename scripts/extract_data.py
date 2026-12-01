#!/usr/bin/env python3
"""Extract structured JSON + image assets from SAA-C03 Concept Drill.html."""

import base64
import hashlib
import html as html_lib
import json
import os
import re
from html.parser import HTMLParser
from pathlib import Path

SRC_HTML = Path("/Users/chan/Downloads/SAA-C03 Drill/SAA-C03 Concept Drill.html")
OUT_PUBLIC = Path("/Users/chan/devs/aws-saa-game/public")
DATA_DIR = OUT_PUBLIC / "data"
SETS_DIR = DATA_DIR / "sets"
Q_IMGS_DIR = OUT_PUBLIC / "assets" / "q-imgs"
GUIDE_DIR = OUT_PUBLIC / "assets" / "guide"


def js_hash(s: str) -> str:
    """Exact replica of the JS djb2 hash() used in SAA-C03 Concept Drill.html."""
    h = 5381
    for ch in s:
        h = ((h << 5) + h + ord(ch)) & 0xFFFFFFFF
        if h >= 0x80000000:
            h -= 0x100000000
    return to_base36(h & 0xFFFFFFFF)


def to_base36(n: int) -> str:
    if n == 0:
        return "0"
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    out = []
    while n:
        n, r = divmod(n, 36)
        out.append(digits[r])
    return "".join(reversed(out))


class Node:
    def __init__(self, tag, attrs=None):
        self.tag = tag
        self.attrs = dict(attrs or [])
        self.children = []
        self.text = ""

    def get_attr(self, name, default=""):
        return self.attrs.get(name, default)

    def has_class(self, cls):
        return cls in self.get_attr("class", "").split()

    def inner_text(self):
        if self.tag == "#text":
            return self.text
        return "".join(c.inner_text() for c in self.children)

    def to_html(self, exclude_classes=None):
        exclude_classes = set(exclude_classes or [])
        if self.tag == "#text":
            return html_lib.escape(self.text, quote=False)
        if exclude_classes and any(self.has_class(c) for c in exclude_classes):
            return ""
        attrs_str = ""
        for k, v in self.attrs.items():
            attrs_str += f' {k}="{html_lib.escape(v, quote=True)}"'
        void_tags = {"br", "hr", "img", "input", "meta", "link"}
        if self.tag in void_tags:
            return f"<{self.tag}{attrs_str}>"
        inner = "".join(c.to_html(exclude_classes) for c in self.children)
        return f"<{self.tag}{attrs_str}>{inner}</{self.tag}>"

    def inner_html(self, exclude_classes=None):
        return "".join(c.to_html(exclude_classes) for c in self.children)


class DOMBuilder(HTMLParser):
    void_tags = {"br", "hr", "img", "input", "meta", "link"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root")
        self.stack = [self.root]

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)
        if tag not in self.void_tags:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        node = Node(tag, attrs)
        self.stack[-1].children.append(node)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if data:
            n = Node("#text")
            n.text = data
            self.stack[-1].children.append(n)


def parse_dom(fragment: str) -> Node:
    b = DOMBuilder()
    b.feed(fragment)
    b.close()
    return b.root


def save_data_uri(data_uri: str, dest_dir: Path, prefix: str = "") -> str:
    m = re.match(r"^data:image/([a-zA-Z0-9+.-]+);base64,(.+)$", data_uri.strip(), re.S)
    if not m:
        return data_uri
    ext = m.group(1).lower()
    if ext == "jpeg":
        ext = "jpg"
    raw = base64.b64decode(m.group(2))
    digest = hashlib.sha1(raw).hexdigest()[:14]
    fname = f"{prefix}{digest}.{ext}"
    out_path = dest_dir / fname
    if not out_path.exists():
        out_path.write_bytes(raw)
    return f"/assets/{dest_dir.name}/{fname}"


def parse_anki_deck(text: str, hl_map: dict):
    chunks = re.split(r"^\s*---\s*$", str(text or ""), flags=re.M)
    cards = []
    key_map = {
        "Q": "q",
        "Q-en": "qe",
        "A": "a",
        "A-en": "ae",
        "Page": "page",
        "PDF": "pdf",
        "Sec": "sec",
        "HL": "hl",
    }
    for chunk in chunks:
        c = {"q": "", "qe": "", "a": "", "ae": "", "page": "", "pdf": "", "sec": "", "hl": ""}
        cur = None
        for line in chunk.split("\n"):
            m = re.match(r"^(Q|Q-en|A|A-en|Page|PDF|Sec|HL):\s?(.*)$", line)
            if m:
                cur = key_map[m.group(1)]
                c[cur] = m.group(2)
            elif cur and line.strip():
                c[cur] += "\n" + line
        if c["q"] or c["a"]:
            cid_hash = js_hash(c["q"] + c["a"])
            hl_hash = js_hash(c["ae"]) if c["ae"] else ""
            highlights = hl_map.get(hl_hash, [])
            cards.append({
                "hash": cid_hash,
                "q": c["q"].strip(),
                "qe": c["qe"].strip(),
                "a": c["a"].strip(),
                "ae": c["ae"].strip(),
                "page": c["page"].strip(),
                "pdf": c["pdf"].strip(),
                "sec": c["sec"].strip(),
                "highlights": highlights,
            })
    return cards


def parse_question(qid: str, raw_html: str):
    set_str, num_str = qid.split("-")
    set_no, q_no = int(set_str), int(num_str)
    root = parse_dom(raw_html)
    sec = next((c for c in root.children if c.tag == "section"), root)

    cat_raw = ""
    need_count = 1
    stem_en = ""
    stem_my = ""
    options = []
    answers = []
    explanation = []
    refs = []

    for child in sec.children:
        if child.tag == "#text":
            continue
        if child.has_class("hd"):
            for span in child.children:
                if span.tag == "span" and span.has_class("cat"):
                    cat_raw = span.inner_text().strip()
                elif span.tag == "span" and span.has_class("need"):
                    need_txt = span.inner_text()
                    if "THREE" in need_txt:
                        need_count = 3
                    elif "TWO" in need_txt:
                        need_count = 2
                    else:
                        need_count = 1
        elif child.has_class("stem"):
            stem_en = child.inner_html().strip()
        elif child.has_class("mybox"):
            stem_my = child.inner_html().strip()
        elif child.has_class("opt"):
            label = ""
            en_parts = []
            my_parts = []
            for oc in child.children:
                if oc.tag == "span" and oc.has_class("l"):
                    label = oc.inner_text().strip()
                else:
                    # Extract Burmese <span class="m my"> inside this span/element
                    def collect_my(node):
                        out = []
                        if node.tag != "#text" and node.has_class("my"):
                            out.append(node.inner_html().strip())
                        elif node.tag != "#text":
                            for ch in node.children:
                                out.extend(collect_my(ch))
                        return out

                    if oc.tag != "#text":
                        my_parts.extend(collect_my(oc))
                        en_html = oc.to_html(exclude_classes={"my"}).strip()
                        if en_html:
                            en_parts.append(en_html)
                    elif oc.text.strip():
                        en_parts.append(html_lib.escape(oc.text.strip()))
            options.append({
                "label": label,
                "enHtml": "".join(en_parts).strip(),
                "myHtml": " ".join(p for p in my_parts if p).strip(),
            })
        elif child.has_class("ans"):
            ans_txt = child.inner_text()
            m = re.search(r"Correct answers?:\s*([A-F,\s]+)", ans_txt)
            if m:
                answers = [a.strip() for a in m.group(1).split(",") if a.strip()]
        elif child.has_class("xp"):
            my_html = ""
            en_html = ""
            for xc in child.children:
                if xc.tag != "#text" and xc.has_class("my"):
                    my_html = xc.inner_html().strip()
                elif xc.tag != "#text" and xc.has_class("en"):
                    en_html = xc.inner_html().strip()
            if my_html or en_html:
                explanation.append({
                    "type": "xp",
                    "myHtml": my_html,
                    "enHtml": en_html,
                })
        elif child.tag == "figure":
            img_node = next((c for c in child.children if c.tag == "img"), None)
            cap_node = next((c for c in child.children if c.tag == "figcaption"), None)
            if img_node:
                src = img_node.get_attr("src")
                if src.startswith("data:image/"):
                    src = save_data_uri(src, Q_IMGS_DIR)
                explanation.append({
                    "type": "figure",
                    "src": src,
                    "caption": cap_node.inner_text().strip() if cap_node else "",
                })
        elif child.has_class("ref"):
            ref_txt = child.inner_text()
            refs = re.findall(r"https?://[^\s·]+", ref_txt)

    # Normalize category
    cat = cat_raw.replace("CSAA – ", "").strip()
    if not cat:
        # 7-4 is KMS EBS encryption -> Design Secure Architectures
        cat = "Design Secure Architectures"

    return {
        "id": qid,
        "set": set_no,
        "num": q_no,
        "cat": cat,
        "needCount": need_count,
        "stemEn": stem_en,
        "stemMy": stem_my,
        "options": options,
        "answers": answers,
        "explanation": explanation,
        "refs": refs,
    }


def main():
    for d in (DATA_DIR, SETS_DIR, Q_IMGS_DIR, GUIDE_DIR):
        d.mkdir(parents=True, exist_ok=True)

    txt = SRC_HTML.read_text(encoding="utf-8")

    # 1. Parse CORES
    cm = re.search(r"const CORES=(\[.*?\]);", txt, re.S)
    # CORES uses unquoted JS keys, parse via regex or JSON-ify keys
    cores_raw = cm.group(1)
    cores_json = re.sub(r'([{,])\s*(id|name|blurb|color):', r'\1"\2":', cores_raw)
    cores = json.loads(cores_json)

    # 2. Parse GUIDE.HL
    gm = re.search(r"const GUIDE=\{HL:(\{.*?\}),PAGES:\{\}\};", txt, re.S)
    hl_map = json.loads(gm.group(1))

    # 3. Parse ALL_CONCEPTS
    am = re.search(r"const ALL_CONCEPTS=(\[.*?\]);", txt)
    raw_concepts = json.loads(am.group(1))

    # Build question -> concepts reverse lookup too
    q_to_concepts = {}
    concepts = []
    total_cards = 0
    for idx, c in enumerate(raw_concepts):
        cards = parse_anki_deck(c.get("anki", ""), hl_map)
        for card in cards:
            card["id"] = f"{c['t']}|{card['hash']}"
            total_cards += 1
        ref_ids = [f"{r[0]}-{r[1]}" for r in c.get("refs", [])]
        for rid in ref_ids:
            q_to_concepts.setdefault(rid, []).append(idx)
        concepts.append({
            "id": idx,
            "title": c["t"],
            "topic": c.get("tm", ""),
            "core": c["core"],
            "dom": c.get("dom", ""),
            "src": c.get("src", ""),
            "refs": ref_ids,
            "cards": cards,
        })

    # 4. Extract Guide Pages
    gps = re.findall(r'<script type="text/plain" id="gp(\d+)">(.*?)</script>', txt, re.S)
    guide_pages = []
    for p_str, data_uri in gps:
        p = int(p_str)
        m = re.match(r"^data:image/([a-zA-Z0-9+.-]+);base64,(.+)$", data_uri.strip(), re.S)
        if m:
            ext = "jpg" if m.group(1).lower() == "jpeg" else m.group(1).lower()
            out_path = GUIDE_DIR / f"p{p}.{ext}"
            out_path.write_bytes(base64.b64decode(m.group(2)))
            guide_pages.append(p)

    # 5. Parse all 455 Questions into sets/set-1..7.json
    qvs = re.findall(r'<script type="text/plain" id="qv-(\d+-\d+)">(.*?)</script>', txt, re.S)
    sets_data = {s: [] for s in range(1, 8)}
    question_index = []

    for qid, raw_html in qvs:
        q = parse_question(qid, raw_html)
        q["conceptIds"] = q_to_concepts.get(qid, [])
        sets_data[q["set"]].append(q)

        # Build short preview from stemEn text
        plain_stem = re.sub(r"<[^>]+>", " ", q["stemEn"])
        plain_stem = html_lib.unescape(re.sub(r"\s+", " ", plain_stem)).strip()
        question_index.append({
            "id": q["id"],
            "set": q["set"],
            "num": q["num"],
            "cat": q["cat"],
            "needCount": q["needCount"],
            "conceptIds": q["conceptIds"],
            "preview": plain_stem[:140],
        })

    for s, q_list in sets_data.items():
        q_list.sort(key=lambda x: x["num"])
        (SETS_DIR / f"set-{s}.json").write_text(
            json.dumps(q_list, ensure_ascii=False), encoding="utf-8"
        )

    question_index.sort(key=lambda x: (x["set"], x["num"]))

    manifest = {
        "cores": cores,
        "concepts": concepts,
        "questionIndex": question_index,
        "guidePages": sorted(guide_pages),
        "stats": {
            "concepts": len(concepts),
            "cards": total_cards,
            "questions": len(question_index),
            "guidePages": len(guide_pages),
        },
    }
    (DATA_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False), encoding="utf-8"
    )

    q_img_count = len(list(Q_IMGS_DIR.iterdir()))
    print(f"Extracted {len(concepts)} concepts, {total_cards} cards, {len(question_index)} questions, {len(guide_pages)} guide pages, {q_img_count} diagram images.")


if __name__ == "__main__":
    main()
