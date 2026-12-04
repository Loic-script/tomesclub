"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { DAYS, FORMATS, GROUP, GROUP_TIME, groupBlocks, HOUR_GRID, hoursOf, isGroupSlot } from "@/lib/schedule-shared";
import type { AdminBooking } from "@/lib/schedule";
import { cancelBookingAction, setDayOpenAction, setHoursOpenAction } from "./actions";

// La semaine d'un coach. Les heures du coach sont les mêmes pour toutes les formules :
// une heure ouverte est ouverte pour En ligne, À domicile, Intensive, Entreprise et Group Class ;
// fermée, elle est fermée partout. Chaque onglet montre les cases de sa formule :
// une case est ouverte (vert) si toutes ses heures sont ouvertes. Un clic ouvre / ferme ses heures, pour tout.
// Une case réservée est dorée (avec le nom) ; une réservation d'une autre formule à la même heure la rend « Busy ».
// Group Class est à heure fixe (mercredi, jeudi, samedi 19h00 – 20h00), toujours ouvert ; les autres formules sont « Busy » à cette heure-là.

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const key = (d: string, t: string) => `${d}|${t}`;

type Change = { keys: string[]; open: boolean };

export function ScheduleBoard({
  coachId,
  format,
  open,
  bookings,
}: {
  coachId: string;
  /** L'onglet choisi (le nom d'une formule) */
  format: string;
  /** Les heures ouvertes, comme "lundi|08h00 – 09h00" */
  open: string[];
  /** Les réservations actives de ce coach */
  bookings: AdminBooking[];
}) {
  // L'écran change tout de suite ; le serveur suit derrière
  const [shownOpen, change] = useOptimistic<Set<string>, Change>(new Set(open), (current, c) => {
    const next = new Set(current);
    for (const k of c.keys) {
      if (c.open) next.add(k);
      else next.delete(k);
    }
    return next;
  });
  const [, startTransition] = useTransition();
  const [shown, setShown] = useState<{ d: string; t: string } | null>(null);

  const f = FORMATS.find((x) => x.name === format) ?? FORMATS[0];
  const isGroup = f.name === GROUP;
  const isHourOpen = (d: string, h: string) => shownOpen.has(key(d, h));
  // Une case est ouverte si toutes ses heures sont ouvertes ; « en partie » si seulement certaines
  const isOpen = (d: string, t: string) => hoursOf(t).every((h) => isHourOpen(d, h));
  const partly = (d: string, t: string) => !isOpen(d, t) && hoursOf(t).some((h) => isHourOpen(d, h));
  const overlaps = (b: AdminBooking, d: string, t: string) => b.day === d && hoursOf(b.time).some((h) => hoursOf(t).includes(h));
  // Les réservations de cette case, et celles d'une autre formule à la même heure (le coach est pris)
  const here = (d: string, t: string) => bookings.filter((b) => b.format === f.name && b.day === d && b.time === t);
  const blocker = (d: string, t: string) => bookings.find((b) => !(b.format === f.name && b.time === t) && overlaps(b, d, t));

  function toggle(d: string, t: string) {
    const next = !isOpen(d, t);
    const hours = hoursOf(t);
    startTransition(async () => {
      change({ keys: hours.map((h) => key(d, h)), open: next });
      await setHoursOpenAction(coachId, d, hours, next);
    });
  }

  function toggleDay(d: string, next: boolean) {
    startTransition(async () => {
      change({ keys: HOUR_GRID.map((t) => key(d, t)), open: next });
      await setDayOpenAction(coachId, d, next);
    });
  }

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
              scroll={false}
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
          <b className="text-white">{shownOpen.size}</b> open hours · <b className="text-white">{bookings.length}</b> booked
        </span>
        <Legend className="bg-emerald-400/25 ring-emerald-300/40" label="Open (click to close)" />
        <Legend className="bg-white/[0.05] ring-white/10" label="Closed (click to open)" />
        <Legend className="bg-[#e9c46a]/25 ring-[#e9c46a]/50" label="Booked" />
        <Legend className="bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.08)_0_4px,transparent_4px_8px)] ring-white/10" label="Busy (booked in another format)" />
      </div>
      <p className="mb-4 rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-[13px] leading-relaxed text-white/70 ring-1 ring-white/10">
        <b className="text-white">The same hours for all formats.</b> Opening or closing a slot here opens or closes its hours in every
        tab (En ligne, À domicile, Intensive, Entreprise, Group Class). A slot is open when all its hours are open: for example,
        Entreprise 08h30 – 11h00 needs 08h, 09h and 10h.
        <span className="mt-1 block">
          <b className="text-white">Group Class is fixed:</b> Wednesday, Thursday and Saturday, {GROUP_TIME}, always open. At that time the
          other formats are busy.
        </span>
        {f.note && <span className="mt-1 block text-white/50">{f.note}</span>}
      </p>

      {/* La grille : 7 jours */}
      <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
        <div className="grid min-w-[760px] grid-cols-7">
          {DAYS.map((d) => {
            const allOpen = HOUR_GRID.every((t) => isOpen(d, t));
            return (
              <div key={d} className="border-r border-white/[0.06] last:border-r-0">
                <div className="border-b border-white/[0.08] bg-white/[0.04] px-1 py-2 text-center">
                  <p className="text-sm font-bold text-white">{cap(d)}</p>
                  <button
                    type="button"
                    hidden={isGroup}
                    onClick={() => toggleDay(d, !allOpen)}
                    className="mt-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold text-white/55 ring-1 ring-white/15 transition hover:bg-white/10 hover:text-white"
                  >
                    {allOpen ? "Close all" : "Open all"}
                  </button>
                </div>
                <div className="space-y-1.5 p-1.5">
                  {f.grid.map((t) => {
                    const people = here(d, t);
                    const o = isOpen(d, t);
                    const busy = people.length ? undefined : blocker(d, t);
                    const part = partly(d, t);
                    const base = "flex w-full flex-col items-center rounded-xl px-1 py-2 text-center ring-1 transition active:scale-95";
                    if (people.length)
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setShown({ d, t })}
                          className={`${base} bg-[#e9c46a]/20 ring-[#e9c46a]/50 hover:bg-[#e9c46a]/30`}
                        >
                          <span className="text-[12px] font-bold text-[#f3d98b]">{t}</span>
                          {people.map((p) => (
                            <span key={p.id} className="mt-0.5 w-full break-words text-[11px] font-semibold leading-tight text-white">
                              {p.name}
                              <span className="block text-[10px] font-normal text-white/60">
                                {p.format} {p.time}
                              </span>
                            </span>
                          ))}
                          {!o && <span className="text-[10px] text-amber-200/80">(closed for new)</span>}
                        </button>
                      );
                    // Group Class : heure fixe, toujours ouverte (pas de clic)
                    if (isGroup)
                      return isGroupSlot(d, t) ? (
                        <div key={t} title="Fixed group class: always open" className={`${base} cursor-default bg-emerald-400/20 ring-emerald-300/40 active:scale-100`}>
                          <span className="text-[12px] font-bold text-emerald-100">{t}</span>
                          <span className="text-[10.5px] text-emerald-200/80">Open · every week</span>
                        </div>
                      ) : (
                        <div key={t} className={`${base} cursor-default bg-white/[0.02] ring-white/[0.05] active:scale-100`}>
                          <span className="text-[12px] font-bold text-white/30">{t}</span>
                          <span className="text-[10.5px] text-white/30">No group class</span>
                        </div>
                      );
                    // Le cours collectif tombe à cette heure : le coach est pris
                    if (groupBlocks(f.name, d, t))
                      return (
                        <div
                          key={t}
                          title={`Group Class every ${d}, ${GROUP_TIME}`}
                          className={`${base} cursor-not-allowed bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.06)_0_4px,transparent_4px_8px)] ring-white/10 active:scale-100`}
                        >
                          <span className="text-[12px] font-bold text-white/45">{t}</span>
                          <span className="text-[10.5px] text-white/40">Busy · Group Class</span>
                        </div>
                      );
                    // Une réservation d'une autre formule tombe à cette heure : le coach est déjà pris
                    if (busy)
                      return (
                        <div
                          key={t}
                          title={`Booked: ${busy.format} ${busy.time} (${busy.name})`}
                          className={`${base} cursor-not-allowed bg-[repeating-linear-gradient(45deg,rgba(255,255,255,0.06)_0_4px,transparent_4px_8px)] ring-white/10 active:scale-100`}
                        >
                          <span className="text-[12px] font-bold text-white/45">{t}</span>
                          <span className="text-[10.5px] text-white/40">Busy · {busy.format}</span>
                        </div>
                      );
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggle(d, t)}
                        title={o ? "Open. Click to close these hours for all formats." : "Closed. Click to open these hours for all formats."}
                        className={`${base} ${
                          o ? "bg-emerald-400/20 ring-emerald-300/40 hover:bg-emerald-400/30" : "bg-white/[0.03] ring-white/[0.08] hover:bg-white/[0.08]"
                        }`}
                      >
                        <span className={`text-[12px] font-bold ${o ? "text-emerald-100" : "text-white/55"}`}>{t}</span>
                        <span className={`text-[10.5px] ${o ? "text-emerald-200/80" : part ? "text-emerald-200/50" : "text-white/35"}`}>
                          {o ? "Open" : part ? "Partly open" : "Closed"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {shown && (
        <CellDialog
          title={`${f.name} · ${cap(shown.d)} ${shown.t}`}
          people={here(shown.d, shown.t)}
          isOpen={isOpen(shown.d, shown.t)}
          onToggle={isGroup ? undefined : () => toggle(shown.d, shown.t)}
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

/** La fenêtre d'une heure réservée : qui, son numéro, son code, sa facture, et « Annuler ». */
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
  onToggle?: () => void;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="anim-pop w-full max-w-md rounded-[1.75rem] border border-white/15 bg-[#22102f] p-5 text-white shadow-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Booked</p>
        <h2 className="mt-1 font-display text-xl font-extrabold">{title}</h2>
        <ul className="mt-4 space-y-2.5">
          {people.map((b) => (
            <li key={b.id} className="rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10">
              <p className="font-bold">{b.name}</p>
              <p className="text-xs font-semibold text-[#f3d98b]">
                {b.format} · {b.time}
              </p>
              <p className="mt-0.5 text-sm text-white/70">
                <a href={`https://wa.me/${b.phone}`} target="_blank" rel="noopener" className="font-mono text-accent hover:underline">
                  +{b.phone}
                </a>
                {b.email && <span className="break-all"> · {b.email}</span>}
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
                onClick={() =>
                  startTransition(async () => {
                    await cancelBookingAction(b.id);
                    if (people.length <= 1) onClose();
                  })
                }
                className="mt-2.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-red-200 ring-1 ring-red-300/30 transition hover:bg-red-500/15 disabled:opacity-50"
              >
                {pending ? "Cancelling..." : "Cancel this booking (free the slot)"}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          {onToggle && (
            <button type="button" onClick={onToggle} className="flex-1 rounded-full py-2.5 text-sm font-semibold text-white/75 ring-1 ring-white/15 hover:bg-white/10">
              {isOpen ? "Close this hour for new bookings" : "Open this hour for new bookings"}
            </button>
          )}
          <button type="button" onClick={onClose} className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-bold hover:bg-white/15">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
