import { Flame, Gem, Heart, Infinity as InfinityIcon, Settings, Volume2, VolumeX, Zap } from "lucide-react";
import type { GameState } from "../types";
import { getLevelInfo } from "../lib/gameStore";

interface Props {
  state: GameState;
  onToggleSound: () => void;
  onOpenSettings: () => void;
}

export function TopBar({ state, onToggleSound, onOpenSettings }: Props) {
  const lvl = getLevelInfo(state.xp);
  const dailyPct = Math.min(100, Math.round((state.daily.xpEarned / state.settings.dailyGoalXp) * 100));

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-5 sm:py-2.5">
        {/* Brand & Level */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <img
            src="/logo-192.png"
            alt="Pawgress Mascot"
            className="h-9 w-9 shrink-0 rounded-xl object-cover shadow-[0_3px_0_#2b7a00] ring-1 ring-emerald-500/30 sm:h-10 sm:w-10 sm:rounded-2xl"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-black text-slate-900 sm:text-base">Pawgress</span>
              <span className="hidden rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700 md:inline-block">
                Lv.{lvl.level} · {lvl.title}
              </span>
            </div>
            <div className="mt-0.5 hidden items-center gap-2 sm:flex">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#58cc02] transition-all duration-300"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-slate-500">
                Today {state.daily.xpEarned}/{state.settings.dailyGoalXp} XP
              </span>
            </div>
            <div className="text-[10px] font-bold text-slate-500 sm:hidden">
              Lv.{lvl.level} · {state.daily.xpEarned}/{state.settings.dailyGoalXp} XP
            </div>
          </div>
        </div>

        {/* Gamification Stats */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
          <div
            title="Daily Streak"
            className="flex items-center gap-1 rounded-xl bg-amber-50 px-1.5 py-1 text-[11px] font-extrabold text-amber-600 sm:px-2.5 sm:py-1.5 sm:text-xs"
          >
            <Flame className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${state.streakDays > 0 ? "fill-amber-500 text-amber-500" : "text-slate-400"}`} />
            <span>{state.streakDays}</span>
          </div>

          <div
            title="Total XP"
            className="hidden items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1.5 text-xs font-extrabold text-sky-600 md:flex"
          >
            <Zap className="h-4 w-4 fill-sky-500 text-sky-500" />
            <span>{state.xp}</span>
          </div>

          <div
            title="Gems"
            className="flex items-center gap-1 rounded-xl bg-indigo-50 px-1.5 py-1 text-[11px] font-extrabold text-indigo-600 sm:px-2.5 sm:py-1.5 sm:text-xs"
          >
            <Gem className="h-3.5 w-3.5 fill-indigo-400 text-indigo-600 sm:h-4 sm:w-4" />
            <span>{state.gems}</span>
          </div>

          <div
            title={state.settings.unlimitedHearts ? "Unlimited Hearts (Relaxed Mode)" : "Hearts"}
            className="flex items-center gap-1 rounded-xl bg-rose-50 px-1.5 py-1 text-[11px] font-extrabold text-rose-600 sm:px-2.5 sm:py-1.5 sm:text-xs"
          >
            <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500 sm:h-4 sm:w-4" />
            {state.settings.unlimitedHearts ? (
              <InfinityIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            ) : (
              <span>{state.hearts}</span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:p-2"
            title={state.settings.soundEnabled ? "Mute sound" : "Enable sound"}
          >
            {state.settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:p-2"
            title="Settings & Backup"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slim mobile daily goal progress bar */}
      <div className="h-1 w-full bg-slate-100 sm:hidden">
        <div
          className="h-full bg-[#58cc02] transition-all duration-300"
          style={{ width: `${dailyPct}%` }}
        />
      </div>
    </header>
  );
}
