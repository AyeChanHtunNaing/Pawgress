import type { Manifest, Question } from "../types";

let manifestCache: Manifest | null = null;
const setCache = new Map<number, Question[]>();
const questionMap = new Map<string, Question>();

export async function loadManifest(): Promise<Manifest> {
  if (manifestCache) return manifestCache;
  const res = await fetch("/data/manifest.json");
  if (!res.ok) throw new Error(`Failed to load manifest: ${res.status}`);
  manifestCache = (await res.json()) as Manifest;
  return manifestCache;
}

export async function loadSetQuestions(setNo: number): Promise<Question[]> {
  if (setCache.has(setNo)) return setCache.get(setNo)!;
  const res = await fetch(`/data/sets/set-${setNo}.json`);
  if (!res.ok) throw new Error(`Failed to load set ${setNo}: ${res.status}`);
  const list = (await res.json()) as Question[];
  setCache.set(setNo, list);
  for (const q of list) {
    questionMap.set(q.id, q);
  }
  return list;
}

export async function loadQuestionsByIds(ids: string[]): Promise<Question[]> {
  const neededSets = new Set<number>();
  for (const id of ids) {
    if (!questionMap.has(id)) {
      const setNo = Number(id.split("-")[0]);
      if (setNo >= 1 && setNo <= 7) neededSets.add(setNo);
    }
  }
  if (neededSets.size > 0) {
    await Promise.all(Array.from(neededSets).map((s) => loadSetQuestions(s)));
  }
  return ids.map((id) => questionMap.get(id)).filter((q): q is Question => Boolean(q));
}

export async function loadAllQuestions(): Promise<Question[]> {
  await Promise.all([1, 2, 3, 4, 5, 6, 7].map((s) => loadSetQuestions(s)));
  return Array.from(questionMap.values());
}
