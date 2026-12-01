import { useRef, useState } from "react";
import { Download, Trash2, Upload, X } from "lucide-react";
import type { GameState } from "../types";

interface Props {
  state: GameState;
  onUpdateSettings: (patch: Partial<GameState["settings"]>) => void;
  onImportState: (imported: GameState) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function SettingsModal({ state, onUpdateSettings, onImportState, onResetAll, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [msg, setMsg] = useState("");

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pawgress-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Backup downloaded!");
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text()) as GameState;
      if (typeof parsed.xp !== "number" || !parsed.settings) {
        setMsg("Invalid backup JSON file.");
        return;
      }
      onImportState(parsed);
      setMsg("Backup imported!");
    } catch {
      setMsg("Could not read JSON file.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs" onClick={onClose}>
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-slate-900">Settings &amp; Backup</h2>
          <button type="button" onClick={onClose} className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-slate-50 p-3.5">
            <div>
              <div className="text-sm font-extrabold text-slate-800">Unlimited Hearts (Relaxed)</div>
              <div className="text-xs font-semibold text-slate-500">Study without losing hearts on mistakes</div>
            </div>
            <input
              type="checkbox"
              checked={state.settings.unlimitedHearts}
              onChange={(e) => onUpdateSettings({ unlimitedHearts: e.target.checked })}
              className="h-5 w-5 accent-[#58cc02]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-slate-50 p-3.5">
            <div>
              <div className="text-sm font-extrabold text-slate-800">Show Burmese Hints by Default</div>
              <div className="text-xs font-semibold text-slate-500">Keep OFF for English-first exam training</div>
            </div>
            <input
              type="checkbox"
              checked={state.settings.showBurmeseByDefault}
              onChange={(e) => onUpdateSettings({ showBurmeseByDefault: e.target.checked })}
              className="h-5 w-5 accent-[#58cc02]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-slate-50 p-3.5">
            <div>
              <div className="text-sm font-extrabold text-slate-800">Sound Effects</div>
              <div className="text-xs font-semibold text-slate-500">Chimes on correct answers &amp; level ups</div>
            </div>
            <input
              type="checkbox"
              checked={state.settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="h-5 w-5 accent-[#58cc02]"
            />
          </label>

          <div className="rounded-2xl bg-slate-50 p-3.5">
            <div className="text-sm font-extrabold text-slate-800">Daily XP Goal</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[30, 50, 100].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => onUpdateSettings({ dailyGoalXp: goal })}
                  className={`rounded-xl py-2 text-xs font-black ${
                    state.settings.dailyGoalXp === goal
                      ? "bg-[#58cc02] text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200"
                  }`}
                >
                  {goal} XP
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleExport}
              className="duo-btn flex items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white py-2.5 text-xs font-black text-slate-700"
            >
              <Download className="h-4 w-4" />
              <span>Export Backup</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="duo-btn flex items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white py-2.5 text-xs font-black text-slate-700"
            >
              <Upload className="h-4 w-4" />
              <span>Import Backup</span>
            </button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleFile} />
          </div>

          {msg && <p className="text-center text-xs font-extrabold text-emerald-600">{msg}</p>}

          <div className="border-t border-slate-100 pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl py-2 text-xs font-extrabold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset All Progress</span>
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setConfirmReset(false);
                    setMsg("Progress reset.");
                  }}
                  className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-black text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-xl bg-slate-100 py-2 text-xs font-black text-slate-700"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
