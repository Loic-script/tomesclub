"use client";

import { useEffect, useRef } from "react";
import { useNow } from "@/components/room-timer";

/** Les morceaux du temps qui reste (null côté serveur). */
export function useTimeLeft(to: string) {
  const now = useNow();
  if (now === null) return null;
  const left = Math.max(0, Math.floor(new Date(to).getTime() / 1000) - now);
  return {
    left,
    days: Math.floor(left / 86400),
    hours: Math.floor((left % 86400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
  };
}

const two = (value: number) => String(value).padStart(2, "0");

/**
 * Le compte à rebours avant le début : des petites cases (jours, heures, min, s)
 * qui changent chaque seconde. onDone : appelé une fois, quand on arrive à zéro.
 */
export function Countdown({ to, onDone, size = "md" }: { to: string; onDone?: () => void; size?: "sm" | "md" | "lg" }) {
  const time = useTimeLeft(to);
  const done = useRef(false);
  useEffect(() => {
    if (time && time.left === 0 && !done.current) {
      done.current = true;
      onDone?.();
    }
  }, [time, onDone]);

  if (!time) return <span className="inline-block h-10" aria-hidden />;
  if (time.left === 0) {
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/40">
        <span className="relative flex size-2">
          <span className="anim-ping absolute inset-0 rounded-full bg-emerald-400" />
          <span className="relative size-2 rounded-full bg-emerald-400" />
        </span>
        Starting now
      </span>
    );
  }

  const parts = [
    ...(time.days > 0 ? [{ value: String(time.days), label: time.days === 1 ? "day" : "days" }] : []),
    { value: two(time.hours), label: "h" },
    { value: two(time.minutes), label: "min" },
    ...(time.days === 0 ? [{ value: two(time.seconds), label: "s" }] : []),
  ];
  const box =
    size === "lg"
      ? "min-w-16 px-2.5 py-2 text-3xl"
      : size === "sm"
        ? "min-w-9 px-1.5 py-1 text-base"
        : "min-w-11 px-2 py-1.5 text-xl";
  return (
    <span className="inline-flex items-end gap-1.5" aria-label="Time before the start">
      {parts.map((part) => (
        <span key={part.label} className="flex flex-col items-center">
          <span
            key={part.value}
            className={`anim-pop rounded-xl bg-white/10 text-center font-display font-extrabold tabular-nums text-white ring-1 ring-white/15 ${box}`}
          >
            {part.value}
          </span>
          <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/50">{part.label}</span>
        </span>
      ))}
    </span>
  );
}
