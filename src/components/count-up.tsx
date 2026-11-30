"use client";

import { useEffect, useState } from "react";

/**
 * Un chiffre qui « monte » de 0 jusqu'à sa valeur quand il apparaît (environ 1 seconde, ralentit à la fin).
 * Si l'appareil demande moins de mouvement, le chiffre s'affiche tout de suite.
 */
export function CountUp({ value, delayMs = 0 }: { value: number; delayMs?: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || value <= 0) {
      const id = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    let start = 0;
    const duration = 900 + Math.min(value, 50) * 8;
    const tick = (time: number) => {
      if (!start) start = time;
      const t = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(eased * value));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    const timer = setTimeout(() => {
      frame = requestAnimationFrame(tick);
    }, delayMs);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [value, delayMs]);

  return <span className="tabular-nums">{shown}</span>;
}
