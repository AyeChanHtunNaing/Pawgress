export interface Core {
  id: number;
  name: string;
  blurb: string;
  color: string;
}

export interface HighlightPage {
  p: number; // PDF page number matching gp{p}.jpg
  r: [number, number, number, number][]; // [left%, top%, width%, height%]
}

export interface AnkiCard {
  id: string;
  hash: string;
  q: string;   // Burmese Q
  qe: string;  // English Q
  a: string;   // Burmese A
  ae: string;  // English A
  page: string;
  pdf: string;
  sec: string;
  highlights: HighlightPage[];
}

export interface Concept {
  id: number;
  title: string;
  topic: string;
  core: number;
  dom: string;
  src: string;
  refs: string[]; // e.g., ["1-2", "1-60"]
  cards: AnkiCard[];
}

export interface QuestionIndexItem {
  id: string;
  set: number;
  num: number;
  cat: string;
  needCount: 1 | 2 | 3;
  conceptIds: number[];
  preview: string;
}

export interface Manifest {
  cores: Core[];
  concepts: Concept[];
  questionIndex: QuestionIndexItem[];
  guidePages: number[];
  stats: {
    concepts: number;
    cards: number;
    questions: number;
    guidePages: number;
  };
}

export interface QuestionOption {
  label: string;
  enHtml: string;
  myHtml: string;
}

export type ExplanationBlock =
  | {
      type: "xp";
      myHtml: string;
      enHtml: string;
    }
  | {
      type: "figure";
      src: string;
      caption: string;
    };

export interface Question {
  id: string;
  set: number;
  num: number;
  cat: string;
  needCount: 1 | 2 | 3;
  stemEn: string;
  stemMy: string;
  options: QuestionOption[];
  answers: string[];
  explanation: ExplanationBlock[];
  refs: string[];
  conceptIds: number[];
}

export interface SrsState {
  ivl: number;
  ef: number;
  reps: number;
  due: number;
}

export interface QuestionStat {
  attempts: number;
  correctCount: number;
  lastCorrect: boolean;
  lastSeen: number;
  flagged?: boolean;
}

export interface ConceptProgress {
  stage: 0 | 1 | 2 | 3; // 0: new, 1: concept learned, 2: questions passed, 3: legendary
  bestAccuracy: number;
  completedAt?: number;
}

export interface ExamAttempt {
  id: string;
  setNo: number;
  score: number;
  total: number;
  durationSec: number;
  completedAt: number;
  domainScores: Record<string, { correct: number; total: number }>;
}

export interface DailyQuestProgress {
  date: string; // YYYY-MM-DD
  lessonsCompleted: number;
  questionsAnswered: number;
  xpEarned: number;
  bestCombo: number;
  claimedIds: string[];
}

export interface GameSettings {
  soundEnabled: boolean;
  showBurmeseByDefault: boolean;
  unlimitedHearts: boolean;
  dailyGoalXp: number;
}

export interface GameState {
  xp: number;
  gems: number;
  hearts: number;
  maxHearts: number;
  lastHeartAt: number;
  streakDays: number;
  lastActiveDate: string;
  srs: Record<string, SrsState>;
  questionStats: Record<string, QuestionStat>;
  conceptProgress: Record<number, ConceptProgress>;
  examHistory: ExamAttempt[];
  daily: DailyQuestProgress;
  settings: GameSettings;
}

export type ExerciseItem =
  | {
      kind: "card";
      id: string;
      conceptId: number;
      conceptTitle: string;
      card: AnkiCard;
    }
  | {
      kind: "mcq";
      id: string;
      question: Question;
    };
