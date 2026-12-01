import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  Heart,
  Infinity as InfinityIcon,
  Languages,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  Zap
} from "lucide-react";
import type { ExerciseItem, GameState, HighlightPage } from "../types";
import { renderCardMarkdown } from "../lib/markdown";
import { soundFX } from "../lib/sound";
import { StudyGuideModal } from "./StudyGuideModal";

interface Props {
  title: string;
  subtitle: string;
  exercises: ExerciseItem[];
  state: GameState;
  isReviewRefill?: boolean;
  onCardRate: (cardId: string, grade: 0 | 1 | 2 | 3) => void;
  onQuestionResult: (qId: string, correct: boolean, xpDelta: number, combo: number) => void;
  onBonusXp: (xp: number) => void;
  onEnableUnlimitedHearts: () => void;
  onSwitchToMistakesClinic: () => void;
  onComplete: (summary: { xpEarned: number; correctCount: number; totalCount: number; bestCombo: number }) => void;
  onExit: () => void;
}

export function LessonRunner({
  title,
  subtitle,
  exercises,
  state,
  isReviewRefill,
  onCardRate,
  onQuestionResult,
  onBonusXp,
  onEnableUnlimitedHearts,
  onSwitchToMistakesClinic,
  onComplete,
  onExit
}: Props) {
  const [queue, setQueue] = useState<ExerciseItem[]>(exercises);
  const [idx, setIdx] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [totalInitial] = useState(exercises.length);

  // Session counters
  const [xpEarned, setXpEarned] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());

  // Per-item UI states
  const [showMM, setShowMM] = useState(state.settings.showBurmeseByDefault);
  const [cardRevealed, setCardRevealed] = useState(false);

  // MCQ states
  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);
  const [checkedStatus, setCheckedStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [showExplanation, setShowExplanation] = useState(false);
  const [showExpMM, setShowExpMM] = useState(true);
  const [shakeWrong, setShakeWrong] = useState(false);

  // Guide modal
  const [guideModal, setGuideModal] = useState<{
    title: string;
    pageLabel: string;
    highlights: HighlightPage[];
    pdfPage?: number;
  } | null>(null);

  const [finished, setFinished] = useState(false);

  const current = queue[idx];

  useEffect(() => {
    setShowMM(state.settings.showBurmeseByDefault);
    setCardRevealed(false);
    setSelectedLabels([]);
    setCheckedStatus("idle");
    setShowExplanation(false);
  }, [idx, state.settings.showBurmeseByDefault]);

  const progressPct = totalInitial > 0 ? Math.min(100, Math.round((completedCount / totalInitial) * 100)) : 100;

  const advanceNext = (wasMastered: boolean, requeueItem?: ExerciseItem, earnedNow = 0) => {
    const nextCompleted = wasMastered ? completedCount + 1 : completedCount;
    if (wasMastered) setCompletedCount(nextCompleted);

    let nextQueue = queue;
    if (requeueItem) {
      nextQueue = [...queue, { ...requeueItem, id: `${requeueItem.id}-retry-${Date.now()}` }];
      setQueue(nextQueue);
    }

    if (idx + 1 >= nextQueue.length) {
      soundFX.levelUp(state.settings.soundEnabled);
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
      setFinished(true);
      onComplete({
        xpEarned: xpEarned + earnedNow,
        correctCount: firstTryCorrect,
        totalCount: totalInitial,
        bestCombo
      });
    } else {
      setIdx(idx + 1);
    }
  };

  // Out of hearts guard (only for non-review, non-unlimited)
  if (!finished && !isReviewRefill && !state.settings.unlimitedHearts && state.hearts <= 0) {
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-100 text-rose-500">
          <Heart className="h-10 w-10 fill-rose-500" />
        </div>
        <h2 className="mt-4 text-2xl font-black text-slate-900">Out of Hearts!</h2>
        <p className="mt-2 text-sm font-semibold text-slate-600">
          You ran out of hearts for now. Practice your mistakes in the Review Clinic to earn +2 Hearts, or switch to Relaxed Mode (Unlimited Hearts).
        </p>
        <p className="my-text mt-1 text-xs text-slate-500">
          အသက်ကုန်သွားပါပြီ — Review Clinic မှာ ပြန်လေ့ကျင့်ပြီး Heart ပြန်ဖြည့်နိုင်သလို Unlimited Mode ကိုလည်း ပြောင်းနိုင်ပါတယ်။
        </p>
        <div className="mt-6 flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={onSwitchToMistakesClinic}
            className="duo-btn rounded-2xl bg-[#58cc02] py-3.5 text-sm font-black text-white shadow-[0_4px_0_#3d9100]"
          >
            Refill Hearts via Smart Review (+2 ♥)
          </button>
          <button
            type="button"
            onClick={onEnableUnlimitedHearts}
            className="duo-btn rounded-2xl border-2 border-slate-200 bg-white py-3 text-sm font-black text-slate-700 shadow-[0_3px_0_#cbd5e1]"
          >
            Enable Unlimited Hearts Mode
          </button>
          <button
            type="button"
            onClick={onExit}
            className="py-2 text-xs font-extrabold text-slate-500 hover:text-slate-800"
          >
            Back to Path
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const acc = totalInitial > 0 ? Math.round((firstTryCorrect / totalInitial) * 100) : 100;
    return (
      <div className="mx-auto flex min-h-[82vh] max-w-lg flex-col items-center justify-center px-4 text-center">
        <div className="animate-float relative flex h-24 w-24 items-center justify-center">
          <img
            src="/logo-192.png"
            alt="Cloud Cat Mascot"
            className="h-24 w-24 rounded-3xl object-cover shadow-lg ring-4 ring-amber-300"
          />
          <span className="absolute -right-2 -bottom-2 flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow">
            <Trophy className="h-5 w-5" />
          </span>
        </div>
        <h2 className="mt-5 text-3xl font-black text-slate-900">Lesson Complete!</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">{title}</p>
        {isReviewRefill && (
          <div className="mt-3 rounded-2xl bg-rose-50 px-4 py-2 text-xs font-black text-rose-600">
            ♥ +2 Hearts Refilled!
          </div>
        )}

        <div className="mt-6 grid w-full grid-cols-3 gap-3">
          <div className="rounded-2xl border-2 border-amber-200 bg-amber-50 p-3.5">
            <div className="text-xs font-extrabold uppercase text-amber-700">XP Earned</div>
            <div className="mt-1 flex items-center justify-center gap-1 text-2xl font-black text-amber-600">
              <Zap className="h-5 w-5 fill-amber-500" />
              <span>+{xpEarned}</span>
            </div>
          </div>
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3.5">
            <div className="text-xs font-extrabold uppercase text-emerald-700">Accuracy</div>
            <div className="mt-1 text-2xl font-black text-emerald-600">{acc}%</div>
          </div>
          <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 p-3.5">
            <div className="text-xs font-extrabold uppercase text-sky-700">Best Combo</div>
            <div className="mt-1 flex items-center justify-center gap-1 text-2xl font-black text-sky-600">
              <Flame className="h-5 w-5 fill-sky-500" />
              <span>{bestCombo}x</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="duo-btn mt-8 w-full rounded-2xl bg-[#58cc02] py-4 text-sm font-black uppercase tracking-wide text-white shadow-[0_4px_0_#3d9100] hover:brightness-105"
        >
          Continue
        </button>
      </div>
    );
  }

  if (!current) return null;

  const handleCheckMcq = () => {
    if (current.kind !== "mcq" || selectedLabels.length === 0) return;
    const expected = [...current.question.answers].sort().join(",");
    const actual = [...selectedLabels].sort().join(",");
    const isCorrect = expected === actual;

    const isFirstTry = !seenIds.has(current.question.id);
    if (isFirstTry) {
      setSeenIds((prev) => new Set(prev).add(current.question.id));
    }

    if (isCorrect) {
      const nextCombo = combo + 1;
      const xpGain = 15 + Math.min(nextCombo - 1, 4) * 3;
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      if (isFirstTry) setFirstTryCorrect((c) => c + 1);
      setXpEarned((x) => x + xpGain);
      setCheckedStatus("correct");
      soundFX.correct(state.settings.soundEnabled, nextCombo);
      onQuestionResult(current.question.id, true, xpGain, nextCombo);
    } else {
      setCombo(0);
      setCheckedStatus("wrong");
      setShowExplanation(true);
      setShakeWrong(true);
      setTimeout(() => setShakeWrong(false), 380);
      soundFX.wrong(state.settings.soundEnabled);
      onQuestionResult(current.question.id, false, 0, 0);
    }
  };

  const handleToggleOption = (label: string) => {
    if (checkedStatus !== "idle" || current.kind !== "mcq") return;
    soundFX.tap(state.settings.soundEnabled);
    if (current.question.needCount === 1) {
      setSelectedLabels([label]);
    } else {
      setSelectedLabels((prev) => {
        if (prev.includes(label)) return prev.filter((x) => x !== label);
        if (prev.length >= current.question.needCount) {
          return [...prev.slice(1), label];
        }
        return [...prev, label];
      });
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 pb-44 sm:pb-36">
      {/* Lesson Top Bar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onExit}
            className="shrink-0 rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Exit lesson"
          >
            <X className="h-5 w-5" />
          </button>

          {/* Progress Bar */}
          <div className="h-3 min-w-[64px] flex-1 overflow-hidden rounded-full bg-slate-200 sm:h-3.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#58cc02] to-[#7be02c] transition-all duration-300"
              style={{ width: `${Math.max(5, progressPct)}%` }}
            />
          </div>

          {combo >= 2 && (
            <div className="flex shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-2 py-1 text-[11px] font-black text-amber-700 sm:px-2.5 sm:text-xs">
              <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              <span>{combo}x</span>
            </div>
          )}

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => setShowMM((v) => !v)}
            className={`flex shrink-0 items-center gap-1 rounded-xl border-2 px-2 py-1 text-[11px] font-extrabold transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
              showMM
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
            title="Toggle Burmese translation"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{showMM ? "MM ON" : "MM"}</span>
          </button>

          {/* Hearts */}
          <div className="flex shrink-0 items-center gap-1 text-xs font-black text-rose-500 sm:text-sm">
            <Heart className="h-4 w-4 fill-rose-500" />
            {state.settings.unlimitedHearts ? (
              <InfinityIcon className="h-4 w-4" />
            ) : (
              <span>{state.hearts}</span>
            )}
          </div>
        </div>
      </div>

      {/* Main Stage */}
      <main className="mx-auto max-w-3xl px-3 pt-4 sm:px-4 sm:pt-6">
        <div className="mb-3 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-400 sm:text-xs">
          <span className="min-w-0 truncate">{title} · {subtitle}</span>
          <span className="shrink-0">Step {Math.min(completedCount + 1, totalInitial)} / {totalInitial}</span>
        </div>

        {/* === EXERCISE TYPE 1: CONCEPT BITE CARD === */}
        {current.kind === "card" && (
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-100 px-3 py-1 text-xs font-black text-sky-700">
                <Sparkles className="h-3.5 w-3.5" />
                Concept Bite
              </span>
              {current.card.page && (
                <button
                  type="button"
                  onClick={() =>
                    setGuideModal({
                      title: current.conceptTitle,
                      pageLabel: `Book p.${current.card.page}`,
                      highlights: current.card.highlights,
                      pdfPage: Number(current.card.pdf) || undefined
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800 hover:bg-amber-100"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Study Guide p.{current.card.page}</span>
                </button>
              )}
            </div>

            <div className="mt-4">
              <div
                className="rich-html text-lg font-extrabold leading-snug text-slate-900 sm:text-xl"
                dangerouslySetInnerHTML={{ __html: renderCardMarkdown(current.card.qe || current.card.q) }}
              />
              {showMM && current.card.q && (
                <div
                  className="my-text mt-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3.5 text-sm font-medium text-emerald-950"
                  dangerouslySetInnerHTML={{ __html: renderCardMarkdown(current.card.q) }}
                />
              )}
            </div>

            {!cardRevealed ? (
              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => {
                    soundFX.tap(state.settings.soundEnabled);
                    setCardRevealed(true);
                  }}
                  className="duo-btn w-full rounded-2xl border-2 border-sky-300 bg-sky-500 py-4 text-sm font-black uppercase tracking-wide text-white shadow-[0_4px_0_#0284c7] hover:brightness-105"
                >
                  Tap to Reveal Answer
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
                <div
                  className="rich-html rounded-2xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-800"
                  dangerouslySetInnerHTML={{ __html: renderCardMarkdown(current.card.ae) }}
                />
                {showMM && current.card.a && (
                  <div
                    className="my-text rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm text-slate-800"
                    dangerouslySetInnerHTML={{ __html: renderCardMarkdown(current.card.a) }}
                  />
                )}

                <div className="pt-2">
                  <div className="mb-2 text-center text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    How well did you recall this? (Spaced Repetition)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { g: 0 as const, label: "Again", sub: "10m", cls: "bg-rose-50 border-rose-200 text-rose-700 shadow-[0_3px_0_#fecdd3]" },
                      { g: 1 as const, label: "Hard", sub: "1d", cls: "bg-amber-50 border-amber-200 text-amber-700 shadow-[0_3px_0_#fde68a]" },
                      { g: 2 as const, label: "Good", sub: "1-3d", cls: "bg-emerald-50 border-emerald-200 text-emerald-700 shadow-[0_3px_0_#a7f3d0]" },
                      { g: 3 as const, label: "Easy", sub: "4d", cls: "bg-sky-50 border-sky-200 text-sky-700 shadow-[0_3px_0_#bae6fd]" }
                    ].map((btn) => (
                      <button
                        key={btn.g}
                        type="button"
                        onClick={() => {
                          onCardRate(current.card.id, btn.g);
                          const xpGain = 10;
                          setXpEarned((x) => x + xpGain);
                          onBonusXp(xpGain);
                          if (btn.g > 0 && !seenIds.has(current.id)) {
                            setSeenIds((p) => new Set(p).add(current.id));
                            setFirstTryCorrect((c) => c + 1);
                          }
                          soundFX.correct(state.settings.soundEnabled, 1);
                          advanceNext(btn.g > 0, btn.g === 0 ? current : undefined, xpGain);
                        }}
                        className={`duo-btn flex flex-col items-center rounded-2xl border-2 py-2.5 text-xs font-black ${btn.cls}`}
                      >
                        <span>{btn.label}</span>
                        <span className="text-[10px] font-bold opacity-75">{btn.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === EXERCISE TYPE 2: EXAM MCQ === */}
        {current.kind === "mcq" && (
          <div className={`min-w-0 ${shakeWrong ? "animate-shake" : ""}`}>
            <div className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white p-4 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-black text-slate-700">
                    Set {current.question.set} · Q{current.question.num}
                  </span>
                  <span className="rounded-xl bg-indigo-50 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700">
                    {current.question.cat}
                  </span>
                </div>
                <span
                  className={`rounded-xl px-2.5 py-1 text-[11px] font-black ${
                    current.question.needCount > 1
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  Select {current.question.needCount === 1 ? "ONE" : current.question.needCount === 2 ? "TWO" : "THREE"}
                </span>
              </div>

              {/* Stem English */}
              <div
                className="rich-html mt-4 text-[15px] font-bold leading-relaxed text-slate-900 sm:text-base"
                dangerouslySetInnerHTML={{ __html: current.question.stemEn }}
              />

              {/* Stem Burmese (On demand via MM toggle) */}
              {showMM && current.question.stemMy && (
                <div
                  className="my-text rich-html mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-950"
                  dangerouslySetInnerHTML={{ __html: current.question.stemMy }}
                />
              )}

              {/* Options */}
              <div className="mt-5 space-y-2.5">
                {current.question.options.map((opt) => {
                  const isSelected = selectedLabels.includes(opt.label);
                  const isAnswer = current.question.answers.includes(opt.label);

                  let cardStyle =
                    "border-slate-200 bg-white text-slate-800 shadow-[0_3px_0_#e2e8f0] hover:border-slate-300";
                  let badgeStyle = "border-slate-200 bg-slate-50 text-slate-600";

                  if (checkedStatus === "idle" && isSelected) {
                    cardStyle = "border-sky-500 bg-sky-50/70 text-sky-950 shadow-[0_3px_0_#0284c7]";
                    badgeStyle = "border-sky-500 bg-sky-500 text-white";
                  } else if (checkedStatus !== "idle") {
                    if (isAnswer) {
                      cardStyle = "border-[#58cc02] bg-emerald-50 text-emerald-950 shadow-[0_3px_0_#3d9100]";
                      badgeStyle = "border-[#58cc02] bg-[#58cc02] text-white";
                    } else if (isSelected && !isAnswer) {
                      cardStyle = "border-rose-400 bg-rose-50 text-rose-950 shadow-[0_3px_0_#e11d48]";
                      badgeStyle = "border-rose-500 bg-rose-500 text-white";
                    } else {
                      cardStyle = "border-slate-100 bg-slate-50/60 text-slate-400";
                    }
                  }

                  return (
                    <button
                      key={opt.label}
                      type="button"
                      disabled={checkedStatus !== "idle"}
                      onClick={() => handleToggleOption(opt.label)}
                      className={`duo-btn flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${cardStyle}`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-xs font-black ${badgeStyle}`}
                      >
                        {checkedStatus !== "idle" && isAnswer ? <Check className="h-4 w-4" /> : opt.label}
                      </span>
                      <div className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                        <div className="rich-html" dangerouslySetInnerHTML={{ __html: opt.enHtml }} />
                        {showMM && opt.myHtml && (
                          <div
                            className="my-text mt-1.5 text-xs font-medium text-emerald-800/90"
                            dangerouslySetInnerHTML={{ __html: opt.myHtml }}
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Explanation Drawer (after checking) */}
            {checkedStatus !== "idle" && (
              <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExplanation((v) => !v)}
                    className="flex items-center gap-2 text-sm font-black text-slate-800"
                  >
                    <BookOpen className="h-4 w-4 text-emerald-600" />
                    <span>Explanation &amp; Architecture Diagrams</span>
                    {showExplanation ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  {showExplanation && (
                    <button
                      type="button"
                      onClick={() => setShowExpMM((v) => !v)}
                      className="rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-600 hover:bg-slate-50"
                    >
                      {showExpMM ? "Showing: MM + EN" : "Showing: EN Only"}
                    </button>
                  )}
                </div>

                {showExplanation && (
                  <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                    {current.question.explanation.map((block, bIdx) => {
                      if (block.type === "figure") {
                        return (
                          <figure key={bIdx} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2">
                            <img src={block.src} alt={block.caption || "AWS Diagram"} className="mx-auto max-h-80 rounded-xl object-contain" />
                            {block.caption && (
                              <figcaption className="mt-1.5 text-center text-xs font-bold text-slate-500">
                                {block.caption}
                              </figcaption>
                            )}
                          </figure>
                        );
                      }
                      return (
                        <div key={bIdx} className="space-y-2 rounded-2xl bg-slate-50 p-3.5 text-sm leading-relaxed">
                          {showExpMM && block.myHtml && (
                            <div
                              className="my-text rich-html text-slate-900"
                              dangerouslySetInnerHTML={{ __html: block.myHtml }}
                            />
                          )}
                          {block.enHtml && (
                            <div
                              className={`rich-html ${showExpMM && block.myHtml ? "border-t border-slate-200 pt-2 text-xs text-slate-600" : "text-slate-800"}`}
                              dangerouslySetInnerHTML={{ __html: block.enHtml }}
                            />
                          )}
                        </div>
                      );
                    })}

                    {current.question.refs.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {current.question.refs.map((url) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span className="max-w-[200px] truncate">{url.replace(/^https?:\/\//, "")}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Duolingo Sticky Bottom Action Bar for MCQs */}
      {current.kind === "mcq" && (
        <div
          className={`fixed inset-x-0 bottom-0 z-30 border-t-2 px-3 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] transition-colors sm:px-4 sm:py-4 ${
            checkedStatus === "correct"
              ? "border-emerald-300 bg-emerald-50"
              : checkedStatus === "wrong"
                ? "border-rose-300 bg-rose-50"
                : "border-slate-200 bg-white"
          }`}
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {checkedStatus === "idle" ? (
              <>
                <div className="text-xs font-bold text-slate-500">
                  {selectedLabels.length}/{current.question.needCount} selected
                </div>
                <button
                  type="button"
                  disabled={selectedLabels.length !== current.question.needCount}
                  onClick={handleCheckMcq}
                  className={`duo-btn w-full rounded-2xl px-8 py-3.5 text-sm font-black uppercase tracking-wide sm:w-auto ${
                    selectedLabels.length === current.question.needCount
                      ? "bg-[#58cc02] text-white shadow-[0_4px_0_#3d9100] hover:brightness-105"
                      : "cursor-not-allowed bg-slate-200 text-slate-400"
                  }`}
                >
                  Check Answer
                </button>
              </>
            ) : checkedStatus === "correct" ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#58cc02] text-white">
                    <Check className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="text-base font-black text-emerald-800">Nicely done!</div>
                    <button
                      type="button"
                      onClick={() => setShowExplanation((v) => !v)}
                      className="text-xs font-extrabold text-emerald-700 underline"
                    >
                      {showExplanation ? "Hide explanation" : "View Burmese & English explanation"}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => advanceNext(true)}
                  className="duo-btn w-full rounded-2xl bg-[#58cc02] px-8 py-3.5 text-sm font-black uppercase tracking-wide text-white shadow-[0_4px_0_#3d9100] sm:w-auto"
                >
                  Continue
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 text-white">
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-base font-black text-rose-800">
                      Correct answer: {current.question.answers.join(", ")}
                    </div>
                    <div className="text-xs font-bold text-rose-700">
                      We&apos;ll ask this one again before the lesson ends!
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => advanceNext(false, current)}
                  className="duo-btn w-full rounded-2xl bg-rose-500 px-8 py-3.5 text-sm font-black uppercase tracking-wide text-white shadow-[0_4px_0_#be123c] sm:w-auto"
                >
                  Got It
                </button>
              </>
            )}
          </div>
        </div>
      )}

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
