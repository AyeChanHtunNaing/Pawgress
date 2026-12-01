import { useMemo, useState } from "react";
import { AlertCircle, BookOpen, Brain, Heart, Languages, Play, Search } from "lucide-react";
import type { Concept, GameState, HighlightPage, Manifest } from "../types";
import { renderCardMarkdown } from "../lib/markdown";
import { StudyGuideModal } from "./StudyGuideModal";

interface Props {
  manifest: Manifest;
  state: GameState;
  onStartSmartReview: () => void;
  onPracticeConcept: (concept: Concept) => void;
}

export function ReviewClinic({ manifest, state, onStartSmartReview, onPracticeConcept }: Props) {
  const [query, setQuery] = useState("");
  const [showMM, setShowMM] = useState(state.settings.showBurmeseByDefault);
  const [guideModal, setGuideModal] = useState<{
    title: string;
    pageLabel: string;
    highlights: HighlightPage[];
    pdfPage?: number;
  } | null>(null);

  const dueCardsCount = useMemo(() => {
    const now = Date.now();
    let count = 0;
    for (const c of manifest.concepts) {
      for (const k of c.cards) {
        const s = state.srs[k.id];
        if (!s || s.due <= now) count += 1;
      }
    }
    return count;
  }, [manifest.concepts, state.srs]);

  const missedQuestions = useMemo(() => {
    return manifest.questionIndex.filter((q) => {
      const st = state.questionStats[q.id];
      return st && !st.lastCorrect;
    });
  }, [manifest.questionIndex, state.questionStats]);

  const filteredConcepts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return manifest.concepts.slice(0, 24);
    return manifest.concepts.filter((c) => {
      if (c.title.toLowerCase().includes(q) || c.dom.toLowerCase().includes(q)) return true;
      return c.cards.some(
        (k) =>
          k.qe.toLowerCase().includes(q) ||
          k.ae.toLowerCase().includes(q) ||
          k.q.toLowerCase().includes(q)
      );
    });
  }, [manifest.concepts, query]);

  return (
    <div className="mx-auto max-w-5xl px-3 pb-24 pt-4 sm:px-5">
      {/* Smart Review Hero */}
      <div className="rounded-3xl border-2 border-rose-200 bg-gradient-to-br from-rose-50 via-white to-amber-50 p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-rose-700">
              <Brain className="h-3.5 w-3.5" />
              <span>Spaced Repetition &amp; Mistake Clinic</span>
            </div>
            <h2 className="mt-2 text-xl font-black text-slate-900">Mistakes Quiz Clinic</h2>
            <p className="mt-1 text-xs font-bold text-slate-600">
              {missedQuestions.length} missed exam questions waiting · {dueCardsCount} study guide cards below
            </p>
            <p className="my-text mt-0.5 text-xs text-slate-500">
              မှားခဲ့ဖူးတဲ့ မေးခွန်းတွေကို Quiz ပြန်ဖြေပြီး Heart (+2 ♥) နဲ့ XP ယူပါ။
            </p>
          </div>

          <button
            type="button"
            onClick={onStartSmartReview}
            className="duo-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-rose-500 px-6 py-3.5 text-sm font-black text-white shadow-[0_4px_0_#be123c] hover:brightness-105"
          >
            <Heart className="h-4 w-4 fill-white" />
            <span>START MISTAKES QUIZ (+2 ♥)</span>
          </button>
        </div>
      </div>

      {/* Missed Questions List */}
      {missedQuestions.length > 0 && (
        <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-500" />
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-800">
              Weak Spots ({missedQuestions.length})
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {missedQuestions.slice(0, 8).map((q) => (
              <div key={q.id} className="rounded-2xl border border-rose-100 bg-rose-50/50 p-3">
                <div className="flex items-center justify-between text-[11px] font-black text-rose-700">
                  <span>Set {q.set} · Q{q.num}</span>
                  <span>{q.cat}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs font-semibold text-slate-700">{q.preview}…</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Searchable Concept & Card Library */}
      <section className="mt-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-black text-slate-900">Concept &amp; Flashcard Library</h3>
            <p className="text-xs font-semibold text-slate-500">
              Search all {manifest.stats.concepts} concepts &amp; {manifest.stats.cards} bilingual study guide cards
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search S3, VPC, KMS, Aurora..."
                className="w-full rounded-2xl border-2 border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowMM((v) => !v)}
              className={`flex items-center gap-1 rounded-2xl border-2 px-3 py-2 text-xs font-extrabold ${
                showMM ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              <Languages className="h-4 w-4" />
              <span>{showMM ? "MM ON" : "MM"}</span>
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {filteredConcepts.map((c) => (
            <div key={c.id} className="min-w-0 overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">
                    {c.dom} · {c.src}
                  </span>
                  <h4 className="text-sm font-black text-slate-900 sm:text-base">{c.title}</h4>
                </div>
                {c.refs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPracticeConcept(c)}
                    className="duo-btn inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                  >
                    <Play className="h-3.5 w-3.5 fill-emerald-700" />
                    <span>Quiz ({c.refs.length})</span>
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2.5">
                {c.cards.map((k) => (
                  <details key={k.id} className="group rounded-2xl border border-slate-100 bg-slate-50 p-3">
                    <summary className="flex cursor-pointer list-none items-start justify-between gap-2 text-xs font-extrabold text-slate-800">
                      <div>
                        <span dangerouslySetInnerHTML={{ __html: renderCardMarkdown(k.qe || k.q) }} />
                        {showMM && k.q && (
                          <div
                            className="my-text mt-1 text-xs font-medium text-emerald-800"
                            dangerouslySetInnerHTML={{ __html: renderCardMarkdown(k.q) }}
                          />
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[10px] font-black text-slate-500 ring-1 ring-slate-200 group-open:hidden">
                        Reveal
                      </span>
                    </summary>
                    <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-700">
                      <div dangerouslySetInnerHTML={{ __html: renderCardMarkdown(k.ae) }} />
                      {showMM && k.a && (
                        <div
                          className="my-text rounded-xl bg-emerald-50/70 p-2.5 text-slate-800"
                          dangerouslySetInnerHTML={{ __html: renderCardMarkdown(k.a) }}
                        />
                      )}
                      {k.page && (
                        <button
                          type="button"
                          onClick={() =>
                            setGuideModal({
                              title: c.title,
                              pageLabel: `Book p.${k.page}`,
                              highlights: k.highlights,
                              pdfPage: Number(k.pdf) || undefined
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-extrabold text-amber-900 hover:bg-amber-200"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>View Guide p.{k.page}</span>
                        </button>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {guideModal && (
        <StudyGuideModal
          title={guideModal.title}
          pageLabel={guideModal.pageLabel}
          highlights={guideModal.highlights}
          fallbackPdfPage={guideModal.pdfPage}
          onClose={() => setGuideModal(null)}
        />
      )}
    </div>
  );
}
