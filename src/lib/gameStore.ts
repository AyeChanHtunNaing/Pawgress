import type { ExamAttempt, GameState, SrsState } from "../types";

const STORAGE_KEY = "saa_quest_state_v1";
export const HEART_REGEN_MS = 20 * 60 * 1000;
const DAY_MS = 86_400_000;

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function yesterdayISO(): string {
  const d = new Date(Date.now() - DAY_MS);
  return todayISO(d);
}

export function createInitialState(): GameState {
  const today = todayISO();
  return {
    xp: 0,
    gems: 50,
    hearts: 5,
    maxHearts: 5,
    lastHeartAt: Date.now(),
    streakDays: 0,
    lastActiveDate: "",
    srs: {},
    questionStats: {},
    conceptProgress: {},
    examHistory: [],
    daily: {
      date: today,
      lessonsCompleted: 0,
      questionsAnswered: 0,
      xpEarned: 0,
      bestCombo: 0,
      claimedIds: []
    },
    settings: {
      soundEnabled: true,
      showBurmeseByDefault: false,
      unlimitedHearts: false,
      dailyGoalXp: 50
    }
  };
}

export function loadGameState(): GameState {
  const fallback = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const merged: GameState = {
      ...fallback,
      ...parsed,
      settings: { ...fallback.settings, ...(parsed.settings || {}) },
      daily: { ...fallback.daily, ...(parsed.daily || {}) },
      srs: parsed.srs || {},
      questionStats: parsed.questionStats || {},
      conceptProgress: parsed.conceptProgress || {},
      examHistory: parsed.examHistory || []
    };
    return refreshDailyAndHearts(merged);
  } catch {
    return fallback;
  }
}

export function refreshDailyAndHearts(state: GameState): GameState {
  const today = todayISO();
  let next = state;

  if (state.daily.date !== today) {
    next = {
      ...next,
      daily: {
        date: today,
        lessonsCompleted: 0,
        questionsAnswered: 0,
        xpEarned: 0,
        bestCombo: 0,
        claimedIds: []
      }
    };
  }

  // Break streak if missed yesterday and today hasn't started
  if (
    next.lastActiveDate &&
    next.lastActiveDate !== today &&
    next.lastActiveDate !== yesterdayISO() &&
    next.streakDays > 0
  ) {
    next = { ...next, streakDays: 0 };
  }

  // Regenerate hearts passively over time
  if (next.hearts < next.maxHearts) {
    const elapsed = Date.now() - next.lastHeartAt;
    const gained = Math.floor(elapsed / HEART_REGEN_MS);
    if (gained > 0) {
      const updatedHearts = Math.min(next.maxHearts, next.hearts + gained);
      next = {
        ...next,
        hearts: updatedHearts,
        lastHeartAt: updatedHearts >= next.maxHearts ? Date.now() : next.lastHeartAt + gained * HEART_REGEN_MS
      };
    }
  }

  return next;
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeNextSrs(prev: SrsState | undefined, grade: 0 | 1 | 2 | 3): SrsState {
  const now = Date.now();
  const s: SrsState = prev ? { ...prev } : { ivl: 0, ef: 2.5, reps: 0, due: now };
  if (grade === 0) {
    s.ef = Math.max(1.3, s.ef - 0.2);
    s.ivl = 0;
    s.reps = 0;
    s.due = now + 10 * 60_000;
    return s;
  }
  if (grade === 1) {
    s.ef = Math.max(1.3, s.ef - 0.15);
    s.ivl = Math.max(1, Math.round((s.ivl || 1) * 1.2));
  } else if (grade === 2) {
    s.ivl = s.reps === 0 ? 1 : s.reps === 1 ? 3 : Math.round(s.ivl * s.ef);
  } else {
    s.ef += 0.15;
    s.ivl = s.reps === 0 ? 4 : Math.round(Math.max(s.ivl, 1) * s.ef * 1.3);
  }
  s.reps += 1;
  s.due = now + s.ivl * DAY_MS;
  return s;
}

export function touchStreak(state: GameState): GameState {
  const today = todayISO();
  if (state.lastActiveDate === today) return state;
  const yest = yesterdayISO();
  const streakDays = state.lastActiveDate === yest ? state.streakDays + 1 : 1;
  return {
    ...state,
    streakDays,
    lastActiveDate: today
  };
}

export function recordQuestionOutcome(
  state: GameState,
  qId: string,
  correct: boolean,
  xpDelta: number,
  combo: number
): GameState {
  let next = refreshDailyAndHearts(state);
  next = touchStreak(next);

  const prevStat = next.questionStats[qId] || {
    attempts: 0,
    correctCount: 0,
    lastCorrect: false,
    lastSeen: 0
  };

  const loseHeart = !correct && !next.settings.unlimitedHearts;
  const newHearts = loseHeart ? Math.max(0, next.hearts - 1) : next.hearts;

  return {
    ...next,
    xp: next.xp + xpDelta,
    hearts: newHearts,
    lastHeartAt: next.hearts === next.maxHearts && loseHeart ? Date.now() : next.lastHeartAt,
    questionStats: {
      ...next.questionStats,
      [qId]: {
        ...prevStat,
        attempts: prevStat.attempts + 1,
        correctCount: prevStat.correctCount + (correct ? 1 : 0),
        lastCorrect: correct,
        lastSeen: Date.now()
      }
    },
    daily: {
      ...next.daily,
      questionsAnswered: next.daily.questionsAnswered + 1,
      xpEarned: next.daily.xpEarned + xpDelta,
      bestCombo: Math.max(next.daily.bestCombo, combo)
    }
  };
}

export function recordExamAttempt(state: GameState, attempt: ExamAttempt, xpBonus: number): GameState {
  let next = refreshDailyAndHearts(state);
  next = touchStreak(next);
  return {
    ...next,
    xp: next.xp + xpBonus,
    gems: next.gems + (attempt.score / attempt.total >= 0.72 ? 25 : 10),
    examHistory: [attempt, ...next.examHistory].slice(0, 30),
    daily: {
      ...next.daily,
      xpEarned: next.daily.xpEarned + xpBonus
    }
  };
}

export function getLevelInfo(xp: number): { level: number; title: string; current: number; needed: number; pct: number } {
  const titles = [
    "Cloud Novice",
    "IAM Apprentice",
    "VPC Explorer",
    "EC2 Builder",
    "Storage Guardian",
    "Resilient Architect",
    "Serverless Ninja",
    "Cost Optimizer",
    "SAA Master",
    "AWS Legend"
  ];
  const step = 250;
  const level = Math.floor(xp / step) + 1;
  const current = xp % step;
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return { level, title, current, needed: step, pct: Math.round((current / step) * 100) };
}

export interface QuestDef {
  id: string;
  title: string;
  titleMy: string;
  target: number;
  progress: (s: GameState) => number;
  rewardGems: number;
}

export const DAILY_QUESTS: QuestDef[] = [
  {
    id: "q_xp",
    title: "Earn Daily XP Goal",
    titleMy: "နေ့စဉ် XP Goal ပြည့်အောင်လုပ်ပါ",
    target: 50,
    progress: (s) => s.daily.xpEarned,
    rewardGems: 15
  },
  {
    id: "q_lesson",
    title: "Complete 2 Lessons",
    titleMy: "Lesson ၂ ခု ပြီးအောင်ကစားပါ",
    target: 2,
    progress: (s) => s.daily.lessonsCompleted,
    rewardGems: 20
  },
  {
    id: "q_combo",
    title: "Hit a 4x Answer Combo",
    titleMy: "မေးခွန်း ၄ ပုဒ် ဆက်တိုက်မှန်အောင်ဖြေပါ",
    target: 4,
    progress: (s) => s.daily.bestCombo,
    rewardGems: 15
  }
];
