"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ActivityIcon } from "@/components/activity-icon";
import { Countdown } from "@/components/countdown";
import { rsvpRoomAction } from "./actions";

export type ScheduledRoomView = {
  id: string;
  name: string;
  topic: string | null;
  activityName: string | null;
  activityIcon: string | null;
  levelLabel: string | null;
  durationMin: number | null;
  maxParticipants: number | null;
  startsAt: string;
  whenLabel: string;
  hostName: string;
  isMine: boolean;
  going: number;
  imGoing: boolean;
};

/**
 * Une salle programmée : l'activité, le thème, la date, le compte à rebours,
 * combien participent, et le bouton « Participate » (ou « Join now » à l'heure).
 */
export function ScheduledRoomCard({ room, highlight = false }: { room: ScheduledRoomView; highlight?: boolean }) {
  const [going, setGoing] = useState(room.imGoing);
  const [count, setCount] = useState(room.going);
  const [started, setStarted] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !going;
    setGoing(next);
    setCount((value) => value + (next ? 1 : -1));
    startTransition(() => rsvpRoomAction(room.id, next));
  }

  return (
    <article
      id={`scheduled-${room.id}`}
      className={`relative scroll-mt-24 overflow-hidden rounded-3xl bg-[linear-gradient(150deg,rgba(46,49,146,0.55),rgba(122,8,46,0.55))] p-4 shadow-[0_22px_45px_-18px_rgba(0,0,0,0.7)] ring-1 ${
        highlight ? "ring-2 ring-accent" : "ring-white/12"
      }`}
    >
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-accent/25 blur-2xl" />

      <div className="relative flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent ring-1 ring-white/15">
          <ActivityIcon icon={room.activityIcon} className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
            <span className="rounded-full bg-accent/15 px-2 py-0.5">Scheduled</span>
            {room.activityName}
            {room.isMine && <span className="rounded-full bg-white/15 px-2 py-0.5 text-white">Your room</span>}
          </p>
          <h3 className="mt-1 break-words font-display text-lg font-bold leading-snug text-white">{room.topic ?? room.name}</h3>
          <p className="mt-0.5 break-words text-xs text-white/60">
            by {room.hostName}
            {room.levelLabel ? ` · ${room.levelLabel}` : ""}
            {room.durationMin ? ` · ${room.durationMin} min` : ""}
            {room.maxParticipants ? ` · ${room.maxParticipants} max` : ""}
          </p>
        </div>
      </div>

      {/* La date et le compte à rebours */}
      <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-black/20 p-3 ring-1 ring-white/10">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Starts</p>
          <p className="break-words text-sm font-semibold text-white">{room.whenLabel}</p>
        </div>
        <Countdown to={room.startsAt} size="sm" onDone={() => setStarted(true)} />
      </div>

      {/* Participer / entrer */}
      <div className="relative mt-3 flex items-center gap-3">
        <p className="min-w-0 flex-1 text-xs text-white/65">
          <span className="font-bold text-white">{count}</span> {count === 1 ? "person is" : "people are"} going
        </p>
        {started ? (
          <Link
            href={`/room/${room.id}`}
            className="anim-pop shrink-0 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
          >
            Join now
          </Link>
        ) : room.isMine ? (
          <span className="shrink-0 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white/75">You host it</span>
        ) : (
          <button
            type="button"
            onClick={toggle}
            disabled={pending}
            aria-pressed={going}
            className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-bold transition duration-300 active:scale-95 disabled:opacity-70 ${
              going
                ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50"
                : "bg-gradient-to-r from-accent to-brand text-white shadow-lg shadow-brand/30 hover:-translate-y-0.5"
            }`}
          >
            {going ? "✓ Going" : "Participate"}
          </button>
        )}
      </div>
    </article>
  );
}
