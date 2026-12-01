import type { ExerciseItem, GameState, Question } from "../types";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildConceptLesson(
  linkedQuestions: Question[],
  state: GameState,
  mode: "quiz" | "all" | "legendary"
): ExerciseItem[] {
  const prioritized = [...linkedQuestions].sort((a, b) => {
    const sa = state.questionStats[a.id];
    const sb = state.questionStats[b.id];
    const score = (st: typeof sa) => {
      if (!st) return 0; // unseen first
      if (!st.lastCorrect) return 1; // missed second
      return 2 + st.correctCount; // mastered later
    };
    return score(sa) - score(sb);
  });

  const maxQs =
    mode === "all"
      ? prioritized.length
      : mode === "legendary"
        ? Math.min(8, prioritized.length)
        : Math.min(5, prioritized.length);

  return prioritized.slice(0, maxQs).map((q) => ({
    kind: "mcq",
    id: `mcq-${q.id}`,
    question: q
  }));
}

export function buildCoreBossLesson(
  questions: Question[],
  state: GameState
): ExerciseItem[] {
  const sorted = [...questions].sort((a, b) => {
    const sa = state.questionStats[a.id];
    const sb = state.questionStats[b.id];
    const rank = (st: typeof sa) => (!st ? 1 : !st.lastCorrect ? 0 : 2);
    return rank(sa) - rank(sb);
  });
  const picked = shuffle(sorted.slice(0, 14)).slice(0, Math.min(8, sorted.length));
  return picked.map((q) => ({ kind: "mcq", id: `boss-${q.id}`, question: q }));
}

export function buildSmartReviewLesson(
  questions: Question[],
  state: GameState
): ExerciseItem[] {
  const missed = questions.filter((q) => {
    const st = state.questionStats[q.id];
    return st && (!st.lastCorrect || st.flagged);
  });
  const pool =
    missed.length >= 5
      ? shuffle(missed)
      : [...shuffle(missed), ...shuffle(questions.filter((q) => !state.questionStats[q.id]))];

  return pool.slice(0, 6).map((q) => ({
    kind: "mcq",
    id: `rev-mcq-${q.id}`,
    question: q
  }));
}
