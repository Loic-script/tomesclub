"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Les rappels de temps pendant un appel ou une room :
 *  - à 2 minutes puis à 1 minute : une bannière qui descend en haut (et le téléphone vibre) ;
 *  - les 20 dernières secondes : un grand chiffre au milieu (20, 19, 18…), avec un anneau qui se vide.
 * nowSeconds : l'heure actuelle en secondes (useNow), endsAt : la fin prévue.
 */
export function TimeReminders({ endsAt, nowSeconds }: { endsAt: string | null; nowSeconds: number | null }) {
  const [toast, setToast] = useState<string | null>(null);
  const shown = useRef(new Set<number>());

  const left =
    endsAt && nowSeconds !== null ? Math.floor(new Date(endsAt).getTime() / 1000) - nowSeconds : null;

  useEffect(() => {
    if (left === null) return;
    for (const mark of [120, 60]) {
      // On passe le cap (ou on arrive juste après) : une seule fois par cap.
      if (left <= mark && left > mark - 5 && !shown.current.has(mark)) {
        shown.current.add(mark);
        setToast(mark === 120 ? "2 minutes left" : "1 minute left");
        if ("vibrate" in navigator) navigator.vibrate?.([120, 80, 120]);
        const timer = setTimeout(() => setToast(null), 4500);
        return () => clearTimeout(timer);
      }
    }
  }, [left]);

  const finalCount = left !== null && left > 0 && left <= 20 ? left : null;

  return (
    <>
      {/* La bannière « 2 minutes left » / « 1 minute left » */}
      {toast && (
        <div role="status" className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex justify-center px-4">
          <div className="time-toast flex items-center gap-3 rounded-full bg-gradient-to-r from-accent to-brand py-2.5 pl-2.5 pr-5 text-white shadow-[0_18px_40px_-12px_rgba(156,11,59,0.9)] ring-1 ring-white/30">
            <span className="flex size-9 items-center justify-center rounded-full bg-white/20">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 1.5M9 2.5h6" />
              </svg>
            </span>
            <span>
              <span className="block font-display text-base font-extrabold leading-tight">{toast}</span>
              <span className="block text-[11px] text-white/85">Time to wrap up your conversation</span>
            </span>
          </div>
        </div>
      )}

      {/* Les 20 dernières secondes : le grand chiffre au milieu */}
      {finalCount !== null && (
        <div aria-live="assertive" className="pointer-events-none fixed inset-0 z-[55] flex items-center justify-center">
          <div className="relative flex size-44 items-center justify-center sm:size-56">
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="45" fill="rgba(10,6,24,0.55)" stroke="rgba(255,255,255,0.12)" strokeWidth="5" />
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke="url(#count-ring)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 45}
                strokeDashoffset={2 * Math.PI * 45 * (1 - finalCount / 20)}
                className="transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
              <defs>
                <linearGradient id="count-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f7944a" />
                  <stop offset="1" stopColor="#ff6f91" />
                </linearGradient>
              </defs>
            </svg>
            <span
              key={finalCount}
              className={`count-pop font-display font-extrabold tabular-nums text-white drop-shadow-[0_4px_20px_rgba(247,148,74,0.7)] ${
                finalCount <= 5 ? "text-8xl text-accent sm:text-9xl" : "text-7xl sm:text-8xl"
              }`}
            >
              {finalCount}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
