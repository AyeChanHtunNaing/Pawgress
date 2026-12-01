import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import {
  Award,
  Check,
  Clock,
  Flag,
  Languages,
  Play,
  ShieldCheck,
  Trophy,
  X
} from "lucide-react";
import type { ExamAttempt, GameState, Manifest, Question } from "../types";
import { loadSetQuestions } from "../lib/data";
import { soundFX } from "../lib/sound";

interface Props {
  manifest: Manifest;
  state: GameState;
  onSaveAttempt: (attempt: ExamAttempt, xpBonus: number) => void;
}

const DOMAINS = [
  "Design Secure Architectures",
  "Design Resilient Architectures",
  "Design High-Performing Architectures",
  "Design Cost-Optimized Architectures"
];

export function ExamArena({ manifest, state, onSaveAttempt }: Props) {
  const [activeSet, setActiveSet] = useState<number | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);

  // Active exam session state
  const [qIdx, setQIdx] = useState(0);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [secondsLeft, setSecondsLeft] = useState(130 * 60);
  const [startTs, setStartTs] = useState(0);
  const [showMM, setShowMM] = useState(state.settings.showBurmeseByDefault);
  const [submitted, setSubmitted] = useState<ExamAttempt | null>(null);
  const [reviewWrongOnly, setReviewWrongOnly] = useState(false);
  const [showMobilePalette, setShowMobilePalette] = useState(false);

  // Domain Readiness stats from overall questionStats
  const domainStats = useMemo(() => {
    const map: Record<string, { total: number; attempted: number; correct: number }> = {};
    for (const d of DOMAINS) map[d] = { total: 0, attempted: 0, correct: 0 };
    for (const q of manifest.questionIndex) {
      if (!map[q.cat]) map[q.cat] = { total: 0, attempted: 0, correct: 0 };
      map[q.cat].total += 1;
      const st = state.questionStats[q.id];
      if (st) {
        map[q.cat].attempted += 1;
        if (st.lastCorrect) map[q.cat].correct += 1;
      }
    }
    return map;
  }, [manifest.questionIndex, state.questionStats]);

  // Countdown timer
  useEffect(() => {
    if (!activeSet || submitted || loading) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [activeSet, submitted, loading]);

  const startExam = async (setNo: number, count: number) => {
    setLoading(true);
    setActiveSet(setNo);
    setSubmitted(null);
    setSelections({});
    setFlagged(new Set());
    setQIdx(0);
    setShowMM(state.settings.showBurmeseByDefault);
    try {
      const list = await loadSetQuestions(setNo);
      const picked = count < list.length ? list.slice(0, count) : list;
      setQuestions(picked);
      setSecondsLeft(count === 65 ? 130 * 60 : count * 120);
      setStartTs(Date.now());
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (q: Question, label: string) => {
    if (submitted) return;
    soundFX.tap(state.settings.soundEnabled);
    setSelections((prev) => {
      const cur = prev[q.id] || [];
      if (q.needCount === 1) return { ...prev, [q.id]: [label] };
      if (cur.includes(label)) return { ...prev, [q.id]: cur.filter((x) => x !== label) };
      if (cur.length >= q.needCount) return { ...prev, [q.id]: [...cur.slice(1), label] };
      return { ...prev, [q.id]: [...cur, label] };
    });
  };

  const handleSubmitExam = () => {
    if (!activeSet || questions.length === 0) return;
    let score = 0;
    const domainScores: Record<string, { correct: number; total: number }> = {};

    for (const q of questions) {
      if (!domainScores[q.cat]) domainScores[q.cat] = { correct: 0, total: 0 };
      domainScores[q.cat].total += 1;
      const picked = [...(selections[q.id] || [])].sort().join(",");
      const expected = [...q.answers].sort().join(",");
      if (picked === expected) {
        score += 1;
        domainScores[q.cat].correct += 1;
      }
    }

    const attempt: ExamAttempt = {
      id: `exam-${Date.now()}`,
      setNo: activeSet,
      score,
      total: questions.length,
      durationSec: Math.max(1, Math.round((Date.now() - startTs) / 1000)),
      completedAt: Date.now(),
      domainScores
    };

    const pct = Math.round((score / questions.length) * 100);
    const xpBonus = score * 10 + (pct >= 72 ? 50 : 15);
    if (pct >= 72) {
      soundFX.levelUp(state.settings.soundEnabled);
      confetti({ particleCount: 80, spread: 70 });
    }
    onSaveAttempt(attempt, xpBonus);
    setSubmitted(attempt);
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // === ACTIVE EXAM OR RESULTS SCREEN ===
  if (activeSet !== null) {
    if (loading) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center text-sm font-extrabold text-slate-500">
          Loading Set {activeSet} questions…
        </div>
      );
    }

    if (submitted) {
      const pct = Math.round((submitted.score / submitted.total) * 100);
      const passed = pct >= 72;
      const reviewList = reviewWrongOnly
        ? questions.filter((q) => [...(selections[q.id] || [])].sort().join(",") !== [...q.answers].sort().join(","))
        : questions;

      return (
        <div className="mx-auto max-w-4xl px-4 pb-24 pt-6">
          <div className={`rounded-3xl border-2 p-6 text-center shadow-sm ${passed ? "border-emerald-300 bg-emerald-50" : "border-amber-300 bg-amber-50"}`}>
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm">
              <Trophy className={`h-9 w-9 ${passed ? "text-emerald-500" : "text-amber-500"}`} />
            </div>
            <h2 className="mt-3 text-2xl font-black text-slate-900">
              Set {submitted.setNo} Result: {submitted.score} / {submitted.total} ({pct}%)
            </h2>
            <p className="mt-1 text-sm font-extrabold text-slate-600">
              {passed ? "PASS TARGET REACHED (≥ 72%) — Exam Ready!" : "Keep practicing! AWS SAA-C03 passing score is ~72%."}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
              {Object.entries(submitted.domainScores).map(([dom, ds]) => {
                const dp = Math.round((ds.correct / ds.total) * 100);
                return (
                  <div key={dom} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200/70">
                    <div className="flex justify-between text-xs font-extrabold text-slate-700">
                      <span className="truncate">{dom}</span>
                      <span>{ds.correct}/{ds.total} ({dp}%)</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${dp >= 72 ? "bg-[#58cc02]" : "bg-amber-400"}`}
                        style={{ width: `${dp}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setReviewWrongOnly((v) => !v)}
                className="duo-btn rounded-2xl border-2 border-slate-300 bg-white px-5 py-2.5 text-xs font-black text-slate-700"
              >
                {reviewWrongOnly ? "Show All Questions" : "Filter Wrong Answers Only"}
              </button>
              <button
                type="button"
                onClick={() => setActiveSet(null)}
                className="duo-btn rounded-2xl bg-slate-900 px-6 py-2.5 text-xs font-black text-white"
              >
                Back to Exam Arena
              </button>
            </div>
          </div>

          {/* Review Explanations */}
          <div className="mt-6 space-y-4">
            {reviewList.map((q) => {
              const picked = selections[q.id] || [];
              const ok = [...picked].sort().join(",") === [...q.answers].sort().join(",");
              return (
                <div key={q.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-700">
                      Q{q.num} · {q.cat}
                    </span>
                    <span className={`rounded-xl px-2.5 py-0.5 text-xs font-black ${ok ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                      {ok ? "Correct" : `Wrong (Yours: ${picked.join(", ") || "—"} | Correct: ${q.answers.join(", ")})`}
                    </span>
                  </div>
                  <div className="rich-html mt-2 text-sm font-bold text-slate-900" dangerouslySetInnerHTML={{ __html: q.stemEn }} />
                  {q.stemMy && (
                    <div className="my-text rich-html mt-2 rounded-xl bg-emerald-50/70 p-3 text-xs text-slate-700" dangerouslySetInnerHTML={{ __html: q.stemMy }} />
                  )}
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                    {q.explanation.map((b, i) =>
                      b.type === "figure" ? (
                        <img key={i} src={b.src} alt={b.caption} className="max-h-64 rounded-xl border border-slate-200" />
                      ) : (
                        <div key={i} className="space-y-1 text-xs text-slate-700">
                          {b.myHtml && <div className="my-text rich-html text-slate-900" dangerouslySetInnerHTML={{ __html: b.myHtml }} />}
                          {b.enHtml && <div className="rich-html text-slate-500" dangerouslySetInnerHTML={{ __html: b.enHtml }} />}
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const q = questions[qIdx];
    const picked = selections[q.id] || [];
    const answeredCount = Object.values(selections).filter((arr) => arr.length > 0).length;

    return (
      <div className="mx-auto max-w-5xl px-3 pb-24 pt-4 sm:px-5">
        {/* Exam Header */}
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveSet(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
              <div>
                <div className="text-sm font-black text-slate-900">Set {activeSet} Mock Exam</div>
                <div className="text-[11px] font-bold text-slate-500">
                  Answered {answeredCount}/{questions.length}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowMobilePalette((v) => !v)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-black text-slate-700 lg:hidden"
            >
              {showMobilePalette ? "Hide Grid" : `Palette (${qIdx + 1}/${questions.length})`}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => setShowMM((v) => !v)}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold ${
                showMM ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 text-slate-600"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              <span>{showMM ? "MM ON" : "MM"}</span>
            </button>
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-black text-slate-800">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>{fmtTime(secondsLeft)}</span>
            </div>
            <button
              type="button"
              onClick={handleSubmitExam}
              className="duo-btn rounded-xl bg-[#58cc02] px-4 py-1.5 text-xs font-black text-white shadow-[0_3px_0_#3d9100]"
            >
              Finish &amp; Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Question Card */}
          <div className="min-w-0 lg:col-span-8">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-xl bg-slate-100 px-2.5 py-1 text-xs font-black text-slate-700">
                  Question {qIdx + 1} of {questions.length} · {q.cat}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => {
                      const next = new Set(prev);
                      if (next.has(q.id)) next.delete(q.id);
                      else next.add(q.id);
                      return next;
                    })
                  }
                  className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold ${
                    flagged.has(q.id) ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>{flagged.has(q.id) ? "Flagged" : "Flag"}</span>
                </button>
              </div>

              <div className="mt-2 inline-block rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-black text-indigo-700">
                Select {q.needCount}
              </div>

              <div className="rich-html mt-3 text-sm font-bold leading-relaxed text-slate-900 sm:text-base" dangerouslySetInnerHTML={{ __html: q.stemEn }} />

              {showMM && q.stemMy && (
                <div className="my-text rich-html mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950" dangerouslySetInnerHTML={{ __html: q.stemMy }} />
              )}

              <div className="mt-5 space-y-2.5">
                {q.options.map((opt) => {
                  const sel = picked.includes(opt.label);
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => handleSelectOption(q, opt.label)}
                      className={`duo-btn flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
                        sel
                          ? "border-sky-500 bg-sky-50 text-sky-950 shadow-[0_3px_0_#0284c7]"
                          : "border-slate-200 bg-white text-slate-800 hover:border-slate-300"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-xs font-black ${
                          sel ? "border-sky-500 bg-sky-500 text-white" : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {sel ? <Check className="h-4 w-4" /> : opt.label}
                      </span>
                      <div className="min-w-0 flex-1 text-sm font-semibold">
                        <div className="rich-html" dangerouslySetInnerHTML={{ __html: opt.enHtml }} />
                        {showMM && opt.myHtml && (
                          <div className="my-text mt-1 text-xs text-emerald-800" dangerouslySetInnerHTML={{ __html: opt.myHtml }} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between">
                <button
                  type="button"
                  disabled={qIdx === 0}
                  onClick={() => setQIdx((i) => Math.max(0, i - 1))}
                  className="duo-btn rounded-2xl border-2 border-slate-200 bg-white px-5 py-2.5 text-xs font-black text-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={qIdx === questions.length - 1}
                  onClick={() => setQIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="duo-btn rounded-2xl bg-slate-900 px-6 py-2.5 text-xs font-black text-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Question Navigator Grid */}
          <div className={`${showMobilePalette ? "order-first block" : "hidden"} lg:order-none lg:col-span-4 lg:block lg:sticky lg:top-20 lg:self-start`}>
            <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">Question Palette</h4>
              <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-8 lg:grid-cols-7">
                {questions.map((item, i) => {
                  const ans = (selections[item.id] || []).length > 0;
                  const flg = flagged.has(item.id);
                  const cur = i === qIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setQIdx(i)}
                      className={`relative h-8 rounded-lg text-xs font-black transition ${
                        cur
                          ? "bg-slate-900 text-white"
                          : ans
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {i + 1}
                      {flg && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // === EXAM ARENA LOBBY ===
  return (
    <div className="mx-auto max-w-5xl px-3 pb-24 pt-4 sm:px-5">
      {/* Domain Readiness */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <h2 className="text-base font-black text-slate-900">SAA-C03 Domain Readiness</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {DOMAINS.map((dom) => {
            const st = domainStats[dom] || { total: 0, attempted: 0, correct: 0 };
            const acc = st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0;
            return (
              <div key={dom} className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                  <span>{dom}</span>
                  <span className="text-emerald-700">{acc}% acc</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-[#58cc02]" style={{ width: `${acc}%` }} />
                </div>
                <div className="mt-1.5 text-[11px] font-bold text-slate-500">
                  {st.correct} correct · {st.attempted}/{st.total} practiced
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Practice Exam Sets 1 - 7 */}
      <h3 className="mt-7 text-base font-black text-slate-900">Practice Exam Arena (Sets 1–7)</h3>
      <p className="text-xs font-semibold text-slate-500">
        65 real-style scenario questions per set · Timed 130 min or Quick 15-Q Sprint
      </p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6, 7].map((setNo) => {
          const attempts = state.examHistory.filter((a) => a.setNo === setNo);
          const best = attempts.length > 0 ? Math.max(...attempts.map((a) => Math.round((a.score / a.total) * 100))) : null;
          return (
            <div key={setNo} className="flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded-xl bg-indigo-50 px-3 py-1 text-xs font-black text-indigo-700">
                    Set {setNo}
                  </span>
                  {best !== null && (
                    <span className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-black ${best >= 72 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                      <Award className="h-3.5 w-3.5" />
                      Best {best}%
                    </span>
                  )}
                </div>
                <h4 className="mt-3 text-lg font-black text-slate-900">SAA-C03 Mock Set {setNo}</h4>
                <p className="mt-1 text-xs font-semibold text-slate-500">65 questions · Bilingual explanations &amp; diagrams</p>
              </div>

              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => startExam(setNo, 65)}
                  className="duo-btn flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#58cc02] py-2.5 text-xs font-black text-white shadow-[0_3px_0_#3d9100]"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  <span>Full (65)</span>
                </button>
                <button
                  type="button"
                  onClick={() => startExam(setNo, 15)}
                  className="duo-btn rounded-2xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-black text-slate-700 hover:bg-slate-100"
                >
                  Sprint (15)
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
