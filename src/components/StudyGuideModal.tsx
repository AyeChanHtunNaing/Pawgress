import { useState } from "react";
import { X, ZoomIn, ZoomOut, BookOpen } from "lucide-react";
import type { HighlightPage } from "../types";

interface Props {
  title: string;
  pageLabel: string;
  highlights: HighlightPage[];
  fallbackPdfPage?: number;
  onClose: () => void;
}

export function StudyGuideModal({ title, pageLabel, highlights, fallbackPdfPage, onClose }: Props) {
  const [zoomed, setZoomed] = useState(false);

  const pages = highlights.length > 0
    ? highlights
    : fallbackPdfPage
      ? [{ p: fallbackPdfPage, r: [] }]
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-3" onClick={onClose}>
      <div
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Tutorials Dojo Study Guide · {pageLabel}</span>
            </div>
            <h3 className="truncate text-sm font-extrabold text-slate-900">{title}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
              {zoomed ? "Fit" : "Zoom"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4">
          {pages.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
              No Study Guide page image linked for this card.
            </div>
          ) : (
            <div className="space-y-4">
              {pages.map((hp) => (
                <div
                  key={hp.p}
                  className={`relative mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${
                    zoomed ? "w-[140%] max-w-none" : "w-full"
                  }`}
                >
                  <img
                    src={`/assets/guide/p${hp.p}.jpg`}
                    alt={`Study Guide page ${hp.p}`}
                    className="block w-full select-none"
                    loading="lazy"
                  />
                  {hp.r.map((rect, idx) => (
                    <span
                      key={idx}
                      className="pointer-events-none absolute rounded-sm bg-amber-300/35 ring-1 ring-amber-400/60 mix-blend-multiply"
                      style={{
                        left: `${rect[0]}%`,
                        top: `${rect[1]}%`,
                        width: `${rect[2]}%`,
                        height: `${rect[3]}%`
                      }}
                    />
                  ))}
                  <span className="absolute right-3 bottom-3 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-bold text-white">
                    Book p.{hp.p - 1} · PDF p.{hp.p}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
