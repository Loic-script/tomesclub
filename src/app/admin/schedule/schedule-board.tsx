"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { DAYS, FORMATS, coachClash, type SlotRef } from "@/lib/schedule-shared";
import type { AdminBooking } from "@/lib/schedule";
import { cancelBookingAction, setSlotOpenAction } from "./actions";

// La grille de la semaine d'un coach, pour une formule : chaque case est ouverte (vert), fermée (gris),
// réservée (doré, avec le nom) ou occupée par une autre réservation du coach (hachuré).
// Un clic ouvre / ferme la case ; sur une case réservée, il montre la réservation (et « Annuler »).

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function ScheduleBoard({
  coachId,
  format,
  open,
  bookings,
}: {
  coachId: string;
  format: string;
  open: SlotRef[];
  /** Les réservations actives de ce coach */
  bookings: AdminBooking[];
}) {
  const [pending, startTransition] = useTransition();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [shown, setShown] = useState<{ d: string; t: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const f = FORMATS.find((x) => x.name === format) ?? FORMATS[0];
  const isOpen = (d: string, t: string) => open.some((s) => s.c === f.name && s.d === d && s.t === t);
  const here = (d: string, t: string) => bookings.filter((b) => b.format === f.name && b.day === d && b.time === t);
  // Le coach ne peut pas être à deux endroits : la réservation (d'une autre case) qui bloque cette heure
  const blockingBooking = (d: string, t: string) => bookings.find((b) => coachClash({ c: f.name, d, t }, { c: b.format, d: b.day, t: b.time }));
  // La case d'une autre formule, ouverte à la même heure (elle se fermera si on ouvre celle-ci)
  const openElsewhere = (d: string, t: string) => open.find((s) => s.c !== f.name && coachClash({ c: f.name, d, t }, s));

  function toggle(d: string, t: string) {
    const key = `${d}|${t}`;
    setBusyKey(key);
    setNotice(null);
    startTransition(async () => {
      const message = await setSlotOpenAction(coachId, f.name, d, t, !isOpen(d, t));
      setNotice(message);
      setBusyKey(null);
    });
  }

  const openCount = open.filter((s) => s.c === f.name).length;
  const bookedCount = bookings.filter((b) => b.format === f.name).length;

  return (
    <div>
      {/* Les formules */}
      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {FORMATS.map((x) => {
          const on = x.name === f.name;
          return (
            <Link
              key={x.name}
              href={`/admin/schedule?coach=${encodeURIComponent(coachId)}&format=${encodeURIComponent(x.name)}`}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                on ? "bg-gradient-to-r from-accent to-brand text-white shadow-lg shadow-brand/30" : "bg-white/[0.06] text-white/70 ring-1 ring-white/10 hover:text-white"
              }`}
            >
              {x.name}
            </Link>
          );
        })}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/60">
        <span>
          <b className="text-white">{openCount}</b> open · <b className="text-white">{bookedCount}</b> booked
        </span>
        <Legend className="bg-emerald-400/25 ring-emerald-300/40" label="Open (click to close)" />
        <Legend className="bg-white/[0.05] ring-white/10" label="Closed (click to open)" />
        <Legend className="bg-[#e9c46a]/25 ring-[#e9c46a]/50" label="Booked" />
        <Legend className="bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.08)_0_4px,transparent_4px_8px)] ring-white/10" label="Busy (booked in another format)" />
      </div>
      <p className="mb-3 text-xs text-white/50">
        A coach cannot be in two places at once: opening a slot closes the slots of the other formats at the same time.
        {f.note && <> {f.note}</>}
      </p>
      {notice && (
        <p role="status" className="mb-3 rounded-xl bg-amber-400/10 px-3.5 py-2.5 text-[13px] font-semibold text-amber-100 ring-1 ring-amber-300/30">
          {notice}
        </p>
      )}

      {/* La grille : 7 jours */}
      <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
        <div className="grid min-w-[760px] grid-cols-7">
          {DAYS.map((d) => (
            <div key={d} className="border-r border-white/[0.06] last:border-r-0">
              <p className="border-b border-white/[0.08] bg-white/[0.04] py-2.5 text-center text-sm font-bold text-white">{cap(d)}</p>
              <div className="space-y-1.5 p-1.5">
                {f.grid.map((t) => {
                  const people = here(d, t);
                  const o = isOpen(d, t);
                  const blocker = people.length ? undefined : blockingBooking(d, t);
                  const elsewhere = o || blocker ? undefined : openElsewhere(d, t);
                  const loading = pending && busyKey === `${d}|${t}`;
                  const base = "flex w-full flex-col items-center rounded-xl px-1 py-2 text-center ring-1 transition disabled:opacity-50";
                  if (people.length)
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setShown({ d, t })}
                        className={`${base} bg-[#e9c46a]/20 ring-[#e9c46a]/50 hover:bg-[#e9c46a]/30`}
                      >
                        <span className="text-[12px] font-bold text-[#f3d98b]">{t}</span>
                        <span className="mt-0.5 w-full break-words text-[11px] font-semibold text-white">
                          {people.map((p) => p.name).join(", ")}
                        </span>
                        {!o && <span className="text-[10px] text-amber-200/80">(closed for new)</span>}
                      </button>
                    );
                  // Une réservation d'une autre formule tombe à cette heure : la case est bloquée
                  if (blocker)
                    return (
                      <div
                        key={t}
                        title={`Booked: ${blocker.format} ${blocker.time} (${blocker.name})`}
                        className={`${base} cursor-not-allowed bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.06)_0_4px,transparent_4px_8px)] ring-white/10`}
                      >
                        <span className="text-[12px] font-bold text-white/45">{t}</span>
                        <span className="text-[10.5px] text-white/40">Busy · {blocker.format}</span>
                      </div>
                    );
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={loading}
                      onClick={() => toggle(d, t)}
                      title={
                        o
                          ? "Click to close this slot"
                          : elsewhere
                            ? `Open in ${elsewhere.c} (${elsewhere.t}). Click to open it here instead.`
                            : "Click to open this slot"
                      }
                      className={`${base} ${
                        o
                          ? "bg-emerald-400/20 ring-emerald-300/40 hover:bg-emerald-400/30"
                          : elsewhere
                            ? "bg-white/[0.03] ring-dashed ring-emerald-300/25 hover:bg-white/[0.08]"
                            : "bg-white/[0.03] ring-white/[0.08] hover:bg-white/[0.08]"
                      }`}
                    >
                      <span className={`text-[12px] font-bold ${o ? "text-emerald-100" : "text-white/55"}`}>{t}</span>
                      <span className={`text-[10.5px] ${o ? "text-emerald-200/80" : elsewhere ? "text-emerald-200/50" : "text-white/35"}`}>
                        {loading ? "..." : o ? "Open" : elsewhere ? `Open in ${elsewhere.c}` : "Closed"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {shown && (
        <CellDialog
          title={`${f.name} · ${cap(shown.d)} ${shown.t}`}
          people={here(shown.d, shown.t)}
          isOpen={isOpen(shown.d, shown.t)}
          onToggle={() => toggle(shown.d, shown.t)}
          onClose={() => setShown(null)}
        />
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`size-3 rounded ring-1 ${className}`} />
      {label}
    </span>
  );
}

/** La fenêtre d'une case réservée : qui, son numéro, son code, sa facture, et « Annuler ». */
function CellDialog({
  title,
  people,
  isOpen,
  onToggle,
  onClose,
}: {
  title: string;
  people: AdminBooking[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="anim-pop w-full max-w-md rounded-[1.75rem] border border-white/15 bg-[#22102f] p-5 text-white shadow-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Booked slot</p>
        <h2 className="mt-1 font-display text-xl font-extrabold">{title}</h2>
        <ul className="mt-4 space-y-2.5">
          {people.map((b) => (
            <li key={b.id} className="rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10">
              <p className="font-bold">{b.name}</p>
              <p className="mt-0.5 text-sm text-white/70">
                <a href={`https://wa.me/${b.phone}`} target="_blank" rel="noopener" className="font-mono text-accent hover:underline">
                  +{b.phone}
                </a>
                {b.email && <span> · {b.email}</span>}
              </p>
              <p className="mt-1 text-xs text-white/55">
                Code <b className="font-mono text-white">{b.code}</b> · {b.sessions} session{b.sessions > 1 ? "s" : ""}
                {b.invoiceNo && (
                  <>
                    {" "}
                    · Invoice <b className="font-mono text-white">{b.invoiceNo}</b>
                  </>
                )}
              </p>
              <button
                type="button"
                disabled={pending}
                onClick={() => startTransition(async () => {
                  await cancelBookingAction(b.id);
                  if (people.length <= 1) onClose();
                })}
                className="mt-2.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-red-200 ring-1 ring-red-300/30 transition hover:bg-red-500/15 disabled:opacity-50"
              >
                {pending ? "Cancelling..." : "Cancel this booking (free the slot)"}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onToggle} className="flex-1 rounded-full py-2.5 text-sm font-semibold text-white/75 ring-1 ring-white/15 hover:bg-white/10">
            {isOpen ? "Close for new bookings" : "Open for new bookings"}
          </button>
          <button type="button" onClick={onClose} className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-bold hover:bg-white/15">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
