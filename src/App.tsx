import { useEffect, useState } from "react";
import { BookOpenCheck, Compass, Trophy } from "lucide-react";
import type { Concept, Core, ExerciseItem, GameState, Manifest } from "./types";
import { loadAllQuestions, loadManifest, loadQuestionsByIds } from "./lib/data";
import {
  computeNextSrs,
  createInitialState,
  loadGameState,
  recordExamAttempt,
  recordQuestionOutcome,
  refreshDailyAndHearts,
  saveGameState,
  touchStreak
} from "./lib/gameStore";
import { buildConceptLesson, buildCoreBossLesson, buildSmartReviewLesson } from "./lib/lessonBuilder";
import { TopBar } from "./components/TopBar";
import { PathView } from "./components/PathView";
import { LessonRunner } from "./components/LessonRunner";
import { ReviewClinic } from "./components/ReviewClinic";
import { ExamArena } from "./components/ExamArena";
import { SettingsModal } from "./components/SettingsModal";

type Tab = "path" | "review" | "exam";

interface ActiveLesson {
  title: string;
  subtitle: string;
  exercises: ExerciseItem[];
  conceptId?: number;
  mode?: "quiz" | "all" | "legendary" | "boss" | "review";
}

export function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("path");
  const [state, setState] = useState<GameState>(() => loadGameState());
  const [activeLesson, setActiveLesson] = useState<ActiveLesson | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    loadManifest()
      .then(setManifest)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dataset"));
  }, []);

  useEffect(() => {
    saveGameState(state);
  }, [state]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [tab, activeLesson]);

  // Periodically refresh heart regen timer every 30s
  useEffect(() => {
    const id = setInterval(() => {
      setState((prev) => refreshDailyAndHearts(prev));
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const handleStartConcept = async (concept: Concept, mode: "quiz" | "all" | "legendary") => {
    if (!manifest) return;
    setLoadingLesson(true);
    try {
      const qs = concept.refs.length > 0 ? await loadQuestionsByIds(concept.refs) : [];
      const exercises = buildConceptLesson(qs, state, mode);
      setActiveLesson({
        title: concept.title,
        subtitle: mode === "legendary" ? "Legendary Challenge" : mode === "all" ? "Full Topic Quiz" : "Quiz",
        exercises,
        conceptId: concept.id,
        mode
      });
    } finally {
      setLoadingLesson(false);
    }
  };

  const handleStartCoreBoss = async (core: Core) => {
    if (!manifest) return;
    setLoadingLesson(true);
    try {
      const coreConcepts = manifest.concepts.filter((c) => c.core === core.id);
      const refIds = Array.from(new Set(coreConcepts.flatMap((c) => c.refs)));
      const qs = refIds.length > 0 ? await loadQuestionsByIds(refIds) : [];
      const exercises = buildCoreBossLesson(qs, state);
      setActiveLesson({
        title: `Unit ${core.id}: ${core.name}`,
        subtitle: "Boss Challenge",
        exercises,
        mode: "boss"
      });
    } finally {
      setLoadingLesson(false);
    }
  };

  const handleStartSmartReview = async () => {
    if (!manifest) return;
    setLoadingLesson(true);
    try {
      const allQs = await loadAllQuestions();
      const exercises = buildSmartReviewLesson(allQs, state);
      setActiveLesson({
        title: "Smart Review Clinic",
        subtitle: "Mistakes & Weak Spots Quiz",
        exercises,
        mode: "review"
      });
    } finally {
      setLoadingLesson(false);
    }
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-black text-rose-600">Could not load SAA-C03 Data</h2>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-200 border-t-[#58cc02]" />
        <p className="text-sm font-extrabold text-slate-500">Loading 116 AWS Concepts &amp; 455 Questions…</p>
      </div>
    );
  }

  if (activeLesson) {
    return (
      <LessonRunner
        title={activeLesson.title}
        subtitle={activeLesson.subtitle}
        exercises={activeLesson.exercises}
        state={state}
        isReviewRefill={activeLesson.mode === "review"}
        onCardRate={(cardId, grade) => {
          setState((prev) => ({
            ...touchStreak(prev),
            srs: { ...prev.srs, [cardId]: computeNextSrs(prev.srs[cardId], grade) }
          }));
        }}
        onQuestionResult={(qId, correct, xpDelta, combo) => {
          setState((prev) => recordQuestionOutcome(prev, qId, correct, xpDelta, combo));
        }}
        onBonusXp={(xpDelta) => {
          setState((prev) => {
            const next = touchStreak(refreshDailyAndHearts(prev));
            return {
              ...next,
              xp: next.xp + xpDelta,
              daily: { ...next.daily, xpEarned: next.daily.xpEarned + xpDelta }
            };
          });
        }}
        onEnableUnlimitedHearts={() => {
          setState((prev) => ({ ...prev, settings: { ...prev.settings, unlimitedHearts: true } }));
        }}
        onSwitchToMistakesClinic={() => {
          setActiveLesson(null);
          handleStartSmartReview();
        }}
        onComplete={({ correctCount, totalCount, bestCombo }) => {
          setState((prev) => {
            const next = touchStreak(refreshDailyAndHearts(prev));
            const acc = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;
            const bonusGems = 5;
            const nextProgress = { ...next.conceptProgress };
            if (activeLesson.conceptId !== undefined) {
              const old = nextProgress[activeLesson.conceptId] || { stage: 0, bestAccuracy: 0 };
              const targetStage: 0 | 1 | 2 | 3 =
                activeLesson.mode === "legendary" && acc >= 75
                  ? 3
                  : acc >= 60
                    ? 2
                    : 1;
              nextProgress[activeLesson.conceptId] = {
                stage: Math.max(old.stage, targetStage) as 0 | 1 | 2 | 3,
                bestAccuracy: Math.max(old.bestAccuracy, acc),
                completedAt: Date.now()
              };
            }
            const refilledHearts =
              activeLesson.mode === "review" ? Math.min(next.maxHearts, next.hearts + 2) : next.hearts;

            return {
              ...next,
              gems: next.gems + bonusGems,
              hearts: refilledHearts,
              conceptProgress: nextProgress,
              daily: {
                ...next.daily,
                lessonsCompleted: next.daily.lessonsCompleted + 1,
                bestCombo: Math.max(next.daily.bestCombo, bestCombo)
              }
            };
          });
        }}
        onExit={() => setActiveLesson(null)}
      />
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50">
      <TopBar
        state={state}
        onToggleSound={() =>
          setState((prev) => ({
            ...prev,
            settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled }
          }))
        }
        onOpenSettings={() => setShowSettings(true)}
      />

      {loadingLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 backdrop-blur-xs">
          <div className="rounded-2xl bg-white px-6 py-4 text-sm font-black text-slate-800 shadow-xl">
            Preparing your lesson…
          </div>
        </div>
      )}

      {tab === "path" && (
        <PathView
          manifest={manifest}
          state={state}
          onStartConcept={handleStartConcept}
          onStartCoreBoss={handleStartCoreBoss}
          onClaimQuest={(questId, rewardGems) => {
            setState((prev) => {
              if (prev.daily.claimedIds.includes(questId)) return prev;
              return {
                ...prev,
                gems: prev.gems + rewardGems,
                daily: { ...prev.daily, claimedIds: [...prev.daily.claimedIds, questId] }
              };
            });
          }}
        />
      )}

      {tab === "review" && (
        <ReviewClinic
          manifest={manifest}
          state={state}
          onStartSmartReview={handleStartSmartReview}
          onPracticeConcept={(c) => handleStartConcept(c, "quiz")}
        />
      )}

      {tab === "exam" && (
        <ExamArena
          manifest={manifest}
          state={state}
          onSaveAttempt={(attempt, xpBonus) => setState((prev) => recordExamAttempt(prev, attempt, xpBonus))}
        />
      )}

      {/* Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center justify-around py-1.5 sm:py-2">
          {[
            { id: "path" as const, label: "Learn Path", icon: Compass },
            { id: "review" as const, label: "Review", icon: BookOpenCheck },
            { id: "exam" as const, label: "Exam Arena", icon: Trophy }
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-5 py-1.5 text-[11px] font-black transition ${
                  active ? "bg-emerald-50 text-[#3ca300]" : "text-slate-400 hover:text-slate-700"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : ""}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showSettings && (
        <SettingsModal
          state={state}
          onUpdateSettings={(patch) =>
            setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
          }
          onImportState={(imported) => setState(refreshDailyAndHearts(imported))}
          onResetAll={() => setState(createInitialState())}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

export default App;
