"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ActivityIcon } from "@/components/activity-icon";
import { Countdown } from "@/components/countdown";
import { MemberAvatar } from "@/components/member-avatar";
import { TicketConfirmDialog } from "@/components/ticket-confirm-dialog";
import { TicketChip } from "@/components/ticket-icon";
import { TICKET_COSTS } from "@/lib/tickets-shared";
import { cancelScheduledRoomAction, rsvpRoomAction, startScheduledRoomNowAction } from "./actions";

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
  /** Le statut et le niveau de l'hôte, ex : « Class Member · A2 » */
  hostStatus?: string;
  hostId: string | null;
  hostHasPhoto: boolean;
  isMine: boolean;
  going: number;
  imGoing: boolean;
  /** Mon ticket est déjà pris (dès « Participate ») */
  paid: boolean;
  people: { id: string; name: string; hasPhoto: boolean }[];
};

/**
 * Une salle programmée : l'activité, le thème, la date, le compte à rebours,
 * combien participent, et le bouton « Participate » (ou « Join now » à l'heure).
 * « Participate » ouvre toujours la fenêtre de confirmation : le ticket est pris là,
 * et il revient si on annule avant le début.
 */
export function ScheduledRoomCard({ room, highlight = false }: { room: ScheduledRoomView; highlight?: boolean }) {
  const [going, setGoing] = useState(room.imGoing);
  const [count, setCount] = useState(room.going);
  const [started, setStarted] = useState(false);
  const [pending, startTransition] = useTransition();
  const [showPeople, setShowPeople] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState(room.paid);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /** « Participate » dans la fenêtre : le ticket est pris, puis la carte dit « You're going ». */
  async function participate(): Promise<string | null> {
    const problem = await rsvpRoomAction(room.id, true);
    if (problem) return problem;
    setNotice(null);
    setGoing(true);
    setPaid(true);
    setCount((value) => value + 1);
    return null;
  }

  /** « Cancel » avant le début : le ticket revient. */
  function leave() {
    setError(null);
    startTransition(async () => {
      const problem = await rsvpRoomAction(room.id, false);
      if (problem) {
        setError(problem);
        return;
      }
      setGoing(false);
      setCount((value) => Math.max(0, value - 1));
      if (paid) setNotice("Your ticket is back.");
      setPaid(false);
      // La pastille dorée du menu se met à jour
      window.dispatchEvent(new Event("tc:refresh-tickets"));
    });
  }

  function cancelRoom() {
    setGone(true);
    startTransition(() => cancelScheduledRoomAction(room.id));
  }

  function startNow() {
    setError(null);
    startTransition(async () => {
      const result = await startScheduledRoomNowAction(room.id);
      if (result?.error) setError(result.error);
    });
  }

  if (gone) {
    return (
      <p className="anim-rise rounded-3xl bg-white/5 px-4 py-6 text-center text-sm text-white/60 ring-1 ring-white/10">
        Room cancelled. The participants were notified.
      </p>
    );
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
            {room.levelLabel ? room.levelLabel : ""}
            {room.durationMin ? ` · ${room.durationMin} min` : ""}
            {room.maxParticipants ? ` · ${room.maxParticipants} max` : ""}
          </p>
        </div>
      </div>

      {/* L'hôte : sa photo et son nom ouvrent son profil */}
      <div className="relative mt-3 flex items-center gap-2.5">
        {room.hostId ? (
          <Link href={`/members/${room.hostId}`} className="group/host flex min-w-0 items-center gap-2.5 rounded-full py-0.5 pr-3 transition hover:bg-white/10">
            <MemberAvatar userId={room.hostId} name={room.hostName} hasPhoto={room.hostHasPhoto} size="size-8" />
            <span className="min-w-0 text-xs text-white/60">
              Hosted by <b className="break-words text-white group-hover/host:text-accent">{room.hostName}</b>
              {room.hostStatus && <span className="text-white/45"> · {room.hostStatus}</span>}
            </span>
          </Link>
        ) : (
          <span className="flex items-center gap-2.5 text-xs text-white/60">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo local */}
            <img src="/icons/icon-192.png" alt="" className="size-8 rounded-full ring-2 ring-accent/50" />
            Hosted by <b className="text-white">Coach Rindra</b>
            <span className="text-white/45">· Coach</span>
          </span>
        )}
      </div>

      {/* La date et le compte à rebours */}
      <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-black/20 p-3 ring-1 ring-white/10">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">Starts</p>
          <p className="break-words text-sm font-semibold text-white">{room.whenLabel}</p>
        </div>
        <Countdown to={room.startsAt} size="sm" onDone={() => setStarted(true)} />
      </div>

      {/* Qui participe : les photos, et la liste en touchant */}
      <button
        type="button"
        onClick={() => setShowPeople((value) => !value)}
        disabled={room.people.length === 0}
        aria-expanded={showPeople}
        className="relative mt-3 flex w-full items-center gap-2.5 rounded-xl px-1 py-1 text-left text-xs text-white/65 transition enabled:hover:text-white"
      >
        {room.people.length > 0 && (
          <span className="flex -space-x-2">
            {room.people.slice(0, 5).map((person) => (
              <span key={person.id} className="rounded-full ring-2 ring-[#3a1236]">
                <MemberAvatar userId={person.id} name={person.name} hasPhoto={person.hasPhoto} size="size-7" />
              </span>
            ))}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="font-bold text-white">{count}</span> {count === 1 ? "person is" : "people are"} going
        </span>
        {room.people.length > 0 && <span className="shrink-0 font-semibold text-accent">{showPeople ? "Hide ▴" : "See who ▾"}</span>}
      </button>
      {showPeople && (
        <ul className="anim-rise relative mt-2 max-h-56 space-y-1 overflow-y-auto rounded-2xl bg-black/20 p-2 ring-1 ring-white/10">
          {room.people.map((person) => (
            <li key={person.id}>
              <Link href={`/members/${person.id}`} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-white/10">
                <MemberAvatar userId={person.id} name={person.name} hasPhoto={person.hasPhoto} size="size-8" />
                <span className="min-w-0 flex-1 break-words text-sm font-semibold text-white">{person.name}</span>
                <span aria-hidden className="text-white/35">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {error && <p role="alert" className="relative mt-2 text-xs text-amber-300">{error}</p>}
      {notice && !error && <p role="status" className="relative mt-2 text-xs text-emerald-200">{notice}</p>}

      {/* « Participate » : on confirme d'abord, puis le ticket est pris */}
      {confirming && (
        <TicketConfirmDialog
          kind="Room"
          title="Participate in this room?"
          item={room.topic ?? room.name}
          cost={TICKET_COSTS.roomJoin}
          note="Your place is saved, and you pay nothing more at the start. If you cancel before it starts, your ticket comes back."
          confirmLabel="Participate"
          onConfirm={participate}
          onClose={() => setConfirming(false)}
        />
      )}

      {/* Les actions */}
      <div className="relative mt-3 flex flex-wrap items-center justify-end gap-2">
        {started ? (
          <Link
            href={`/room/${room.id}`}
            prefetch={false}
            className="anim-pop inline-flex shrink-0 items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
          >
            Join now
            {!room.isMine && !paid && <TicketChip count={TICKET_COSTS.roomJoin} title="Cost" />}
          </Link>
        ) : room.isMine ? (
          confirmCancel ? (
            <>
              <span className="mr-auto text-xs font-semibold text-amber-200">Cancel this room?</span>
              <button type="button" onClick={() => setConfirmCancel(false)} className="rounded-full px-4 py-2 text-xs font-semibold text-white/70 hover:bg-white/10">
                Keep it
              </button>
              <button type="button" onClick={cancelRoom} disabled={pending} className="rounded-full bg-red-500/80 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-60">
                Yes, cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                className="rounded-full px-4 py-2.5 text-sm font-semibold text-white/70 ring-1 ring-white/20 transition hover:bg-white/10 hover:text-white"
              >
                Cancel room
              </button>
              <button
                type="button"
                onClick={startNow}
                disabled={pending}
                className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 active:scale-95 disabled:opacity-70"
              >
                {pending ? "Starting…" : "▶ Start now"}
              </button>
            </>
          )
        ) : going ? (
          <>
            <span className="mr-auto flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-4 py-2 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/50">
              ✓ You&apos;re going
            </span>
            {/* Mon ticket est pris : rien à payer à l'heure (sinon, ce que l'entrée coûtera) */}
            {paid ? (
              <span className="text-xs font-semibold text-emerald-200">Ticket paid</span>
            ) : (
              <TicketChip count={TICKET_COSTS.roomJoin} title="Cost, when you join" />
            )}
            <button
              type="button"
              onClick={leave}
              disabled={pending}
              className="rounded-full px-4 py-2 text-xs font-semibold text-white/60 ring-1 ring-white/15 transition hover:bg-white/10 hover:text-white disabled:opacity-60"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-accent to-brand px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand/30 transition duration-300 hover:-translate-y-0.5 active:scale-95 disabled:opacity-70"
          >
            Participate
            <TicketChip count={TICKET_COSTS.roomJoin} title="Cost" />
          </button>
        )}
      </div>
    </article>
  );
}
