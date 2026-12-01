import type React from "react";
import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  Play,
  Sparkles,
  Star,
  Swords,
  Target,
  X
} from "lucide-react";
import type { Concept, Core, GameState, Manifest } from "../types";
import { DAILY_QUESTS } from "../lib/gameStore";

interface Props {
  manifest: Manifest;
  state: GameState;
  onStartConcept: (concept: Concept, mode: "quiz" | "all" | "legendary") => void;
  onStartCoreBoss: (core: Core) => void;
  onClaimQuest: (questId: string, rewardGems: number) => void;
}

export function PathView({ manifest, state, onStartConcept, onStartCoreBoss, onClaimQuest }: Props) {
  const [selectedCoreId, setSelectedCoreId] = useState<number | "all">("all");
  const [activeConcept, setActiveConcept] = useState<Concept | null>(null);

  const quizConcepts = useMemo(() => {
    return manifest.concepts.filter((c) => c.refs.length > 0);
  }, [manifest.concepts]);

  const conceptsByCore = useMemo(() => {
    const map = new Map<number, Concept[]>();
    for (const c of manifest.cores) map.set(c.id, []);
    for (const concept of quizConcepts) {
      map.get(concept.core)?.push(concept);
    }
    return map;
  }, [manifest.cores, quizConcepts]);

  // Recommend first quiz topic that isn't stage >= 2
  const nextConcept = useMemo(() => {
    return (
      quizConcepts.find((c) => (state.conceptProgress[c.id]?.stage || 0) < 2) ||
      quizConcepts[0]
    );
  }, [quizConcepts, state.conceptProgress]);

  const totalMastered = useMemo(() => {
    return quizConcepts.filter((c) => (state.conceptProgress[c.id]?.stage || 0) >= 2).length;
  }, [quizConcepts, state.conceptProgress]);

  const totalAnswered = useMemo(() => {
    return Object.keys(state.questionStats).length;
  }, [state.questionStats]);

  const visibleCores = selectedCoreId === "all"
    ? manifest.cores
    : manifest.cores.filter((c) => c.id === selectedCoreId);

  return (
    <div className="mx-auto max-w-5xl px-3 pb-24 pt-4 sm:px-5">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Winding Path */}
        <div className="lg:col-span-8">
          {/* Continue Hero Card */}
          {nextConcept && (
            <div className="mb-5 overflow-hidden rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-4 shadow-sm sm:p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3.5">
                  <img
                    src="/logo-192.png"
                    alt="Cloud Cat Mascot"
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover shadow-[0_3px_0_#2b7a00] ring-2 ring-emerald-300/60"
                  />
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-emerald-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Recommended Next</span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-black text-slate-900 sm:text-xl">
                      {nextConcept.title}
                    </h2>
                    <p className="mt-0.5 text-xs font-bold text-slate-500">
                      {nextConcept.dom} · {nextConcept.refs.length} quiz questions
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartConcept(nextConcept, "quiz")}
                  className="duo-btn inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#58cc02] px-5 py-3 text-sm font-black text-white shadow-[0_4px_0_#3e9600] hover:brightness-105"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span>START QUIZ</span>
                </button>
              </div>
            </div>
          )}

          {/* Core Filter Chips */}
          <div className="-mx-3 mb-5 flex gap-2 overflow-x-auto px-3 pb-1 no-scrollbar sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <button
              type="button"
              onClick={() => setSelectedCoreId("all")}
              className={`shrink-0 rounded-2xl border-2 px-3.5 py-1.5 text-xs font-extrabold transition ${
                selectedCoreId === "all"
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              All 7 Units ({quizConcepts.length})
            </button>
            {manifest.cores.map((core) => (
              <button
                key={core.id}
                type="button"
                onClick={() => setSelectedCoreId(core.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-2xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  selectedCoreId === core.id
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: core.color }} />
                <span>Unit {core.id}</span>
              </button>
            ))}
          </div>

          {/* Winding Skill Tree Units */}
          <div className="space-y-8">
            {visibleCores.map((core) => {
              const list = conceptsByCore.get(core.id) || [];
              const masteredCount = list.filter((c) => (state.conceptProgress[c.id]?.stage || 0) >= 2).length;
              const pct = list.length ? Math.round((masteredCount / list.length) * 100) : 0;

              return (
                <section key={core.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                  {/* Unit Banner */}
                  <div
                    className="p-4 text-white sm:p-5"
                    style={{
                      background: `linear-gradient(135deg, ${core.color}, ${core.color}dd)`
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-black uppercase tracking-widest opacity-90">
                          Unit {core.id} · {list.length} Lessons
                        </div>
                        <h3 className="mt-0.5 text-lg font-black sm:text-xl">{core.name}</h3>
                        <p className="mt-1 text-xs font-semibold opacity-90">{core.blurb}</p>
                      </div>
                      <div className="shrink-0 rounded-2xl bg-black/20 px-3 py-1.5 text-right">
                        <div className="text-xs font-black">{masteredCount}/{list.length}</div>
                        <div className="text-[10px] font-bold opacity-80">Mastered</div>
                      </div>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/20">
                      <div className="h-full rounded-full bg-white transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Stepping Stones */}
                  <div className="relative flex flex-col items-center gap-6 overflow-x-hidden bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:18px_18px] px-3 py-7 sm:px-4">
                    {list.map((concept, idx) => {
                      const prog = state.conceptProgress[concept.id];
                      const stage = prog?.stage || 0;
                      const isNext = nextConcept?.id === concept.id;
                      // Winding Duolingo S-curve offsets (auto-scaled via CSS on mobile)
                      const offsets = [0, 44, 68, 44, 0, -44, -68, -44];
                      const offsetX = offsets[idx % offsets.length];

                      const qDone = concept.refs.filter((rid) => state.questionStats[rid]?.lastCorrect).length;
                      const qTotal = concept.refs.length;

                      const btnBg =
                        stage >= 3
                          ? "bg-amber-400 shadow-[0_6px_0_#b45309] text-amber-950"
                          : stage >= 2
                            ? "bg-[#58cc02] shadow-[0_6px_0_#3d9100] text-white"
                            : stage === 1
                              ? "bg-sky-500 shadow-[0_6px_0_#0369a1] text-white"
                              : isNext
                                ? "bg-[#58cc02] shadow-[0_6px_0_#3d9100] text-white ring-4 ring-emerald-200"
                                : "bg-slate-200 shadow-[0_6px_0_#94a3b8] text-slate-600 hover:bg-slate-300";

                      return (
                        <div
                          key={concept.id}
                          className="path-node-offset relative flex flex-col items-center"
                          style={{ "--node-x": `${offsetX}px` } as React.CSSProperties}
                        >
                          {isNext && (
                            <div className="animate-float mb-2 rounded-xl border-2 border-emerald-300 bg-white px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-600 shadow-sm">
                              Start Here
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setActiveConcept(concept)}
                            className={`duo-btn group relative flex h-[66px] w-[66px] items-center justify-center rounded-full font-black transition sm:h-[72px] sm:w-[72px] ${btnBg}`}
                          >
                            {stage >= 3 ? (
                              <Crown className="h-7 w-7 fill-amber-950/20 sm:h-8 sm:w-8" />
                            ) : stage >= 2 ? (
                              <CheckCircle2 className="h-7 w-7 sm:h-8 sm:w-8" />
                            ) : (
                              <Star className={`h-6 w-6 sm:h-7 sm:w-7 ${isNext || stage === 1 ? "fill-white/30" : ""}`} />
                            )}

                            {/* Mini star pips */}
                            <div className="absolute -bottom-2 flex gap-0.5 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 shadow-sm">
                              {[1, 2, 3].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-2.5 w-2.5 ${
                                    stage >= s ? "fill-amber-400 text-amber-500" : "text-slate-300"
                                  }`}
                                />
                              ))}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveConcept(concept)}
                            className="mt-3 max-w-[164px] rounded-xl bg-white/95 px-2.5 py-1 text-center text-xs font-extrabold text-slate-800 shadow-xs ring-1 ring-slate-200/80 hover:ring-emerald-400 sm:max-w-[205px]"
                          >
                            <div className="line-clamp-2">{concept.title}</div>
                            <div className="mt-0.5 text-[10px] font-bold text-slate-400">
                              {qDone}/{qTotal} Qs solved
                            </div>
                          </button>
                        </div>
                      );
                    })}

                    {/* Unit Boss Challenge */}
                    <div className="mt-2 flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => onStartCoreBoss(core)}
                        className="duo-btn flex items-center gap-2 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-3 text-xs font-black uppercase tracking-wide text-amber-950 shadow-[0_4px_0_#b45309] hover:brightness-105"
                      >
                        <Swords className="h-4 w-4" />
                        <span>Unit {core.id} Boss Challenge</span>
                      </button>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* Right Sidebar: Quests & Overall Progress */}
        <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-20 lg:self-start">
          {/* Overall Mastery */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">Your Progress</h3>
              <Target className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-emerald-50 p-3">
                <div className="text-2xl font-black text-emerald-700">
                  {totalMastered}
                  <span className="text-sm font-bold text-emerald-500">/{quizConcepts.length}</span>
                </div>
                <div className="text-[11px] font-bold text-emerald-800">Topics Mastered</div>
              </div>
              <div className="rounded-2xl bg-sky-50 p-3">
                <div className="text-2xl font-black text-sky-700">
                  {totalAnswered}
                  <span className="text-sm font-bold text-sky-500">/{manifest.stats.questions}</span>
                </div>
                <div className="text-[11px] font-bold text-sky-800">Exam Qs Practiced</div>
              </div>
            </div>
          </div>

          {/* Daily Quests */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-700">Daily Quests</h3>
              <Flame className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-4 space-y-3.5">
              {DAILY_QUESTS.map((q) => {
                const target = q.id === "q_xp" ? state.settings.dailyGoalXp : q.target;
                const val = Math.min(target, q.progress(state));
                const pct = Math.round((val / target) * 100);
                const done = val >= target;
                const claimed = state.daily.claimedIds.includes(q.id);

                return (
                  <div key={q.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-slate-800">{q.title}</div>
                        <div className="my-text text-[11px] text-slate-500">{q.titleMy}</div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-indigo-100 px-2 py-0.5 text-[11px] font-black text-indigo-700">
                        +{q.rewardGems} Gems
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${done ? "bg-[#58cc02]" : "bg-amber-400"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold text-slate-600">
                        {val}/{target}
                      </span>
                    </div>
                    {done && !claimed && (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(q.id, q.rewardGems)}
                        className="duo-btn mt-2 w-full rounded-xl bg-indigo-600 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#3730a3]"
                      >
                        Claim +{q.rewardGems} Gems
                      </button>
                    )}
                    {claimed && (
                      <div className="mt-1.5 text-[11px] font-extrabold text-emerald-600">✓ Claimed today</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>

      {/* Concept Launch Modal */}
      {activeConcept && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setActiveConcept(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-emerald-600">
                  {activeConcept.dom} · {activeConcept.src}
                </div>
                <h3 className="mt-1 text-lg font-black text-slate-900">{activeConcept.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveConcept(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-slate-50 p-2.5">
                <div className="text-base font-black text-slate-900">{activeConcept.cards.length}</div>
                <div className="text-[10px] font-bold text-slate-500">Anki Cards</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-2.5">
                <div className="text-base font-black text-slate-900">{activeConcept.refs.length}</div>
                <div className="text-[10px] font-bold text-slate-500">Linked Qs</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-2.5">
                <div className="text-base font-black text-amber-500">
                  {state.conceptProgress[activeConcept.id]?.stage || 0}/3 ★
                </div>
                <div className="text-[10px] font-bold text-slate-500">Mastery</div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const c = activeConcept;
                  setActiveConcept(null);
                  onStartConcept(c, "quiz");
                }}
                className="duo-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#58cc02] py-3.5 text-sm font-black text-white shadow-[0_4px_0_#3d9100] hover:brightness-105"
              >
                <Play className="h-4 w-4 fill-white" />
                <span>START QUIZ ({Math.min(5, activeConcept.refs.length)} Qs · +XP)</span>
              </button>

              {activeConcept.refs.length > 5 && (
                <button
                  type="button"
                  onClick={() => {
                    const c = activeConcept;
                    setActiveConcept(null);
                    onStartConcept(c, "all");
                  }}
                  className="duo-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-sky-200 bg-sky-50 py-3 text-sm font-black text-sky-700 shadow-[0_3px_0_#bae6fd] hover:bg-sky-100"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>FULL TOPIC DRILL ({activeConcept.refs.length} Qs)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const c = activeConcept;
                  setActiveConcept(null);
                  onStartConcept(c, "legendary");
                }}
                className="duo-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-amber-300 bg-amber-50 py-3 text-sm font-black text-amber-800 shadow-[0_3px_0_#fcd34d] hover:bg-amber-100"
              >
                <Crown className="h-4 w-4" />
                <span>LEGENDARY CHALLENGE (Hard)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
