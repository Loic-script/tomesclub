"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { createPortal } from "react-dom";
import { stubNotches } from "@/components/ticket-icon";
import { reloadIfOldVersion } from "@/lib/page-recovery";
import { formatTickets } from "@/lib/tickets-shared";

// La fenêtre « Use your tickets » : elle s'ouvre AVANT chaque dépense de tickets
// (entrer dans une salle, créer une salle, s'inscrire à un événement, appeler).
// Rien n'est retiré tant que le membre n'a pas appuyé sur le bouton de confirmation.

/** true seulement dans le navigateur (createPortal a besoin de document). */
const useClient = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export function TicketConfirmDialog({
  kind,
  title,
  item,
  cost,
  note,
  confirmLabel,
  balance: knownBalance,
  onConfirm,
  onClose,
  onDone,
}: {
  /** Le petit mot au-dessus du nom, ex : « Room », « Event », « Video call » */
  kind: string;
  /** La question, ex : « Join this room? » */
  title: string;
  /** Ce qu'on paie, ex : le thème de la salle, le titre de l'événement */
  item: string;
  cost: number;
  /** Une phrase pour rassurer : quand le ticket part, quand il revient */
  note: string;
  /** Le bouton qui paie, ex : « Join the room » */
  confirmLabel: string;
  /** Mon solde, s'il est déjà connu (sinon la fenêtre le demande) */
  balance?: number;
  /** Paie et fait l'action : rend un message d'erreur, ou rien quand c'est fait */
  onConfirm: () => Promise<string | null | void>;
  /** « Cancel », Échap ou clic à côté */
  onClose: () => void;
  /** Après la réussite (par défaut : on ferme la fenêtre) */
  onDone?: () => void;
}) {
  const client = useClient();
  const [fetched, setFetched] = useState<number | null>(null);
  const balance = knownBalance ?? fetched;
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Mon solde (le même que la pastille dorée du menu)
  useEffect(() => {
    if (knownBalance !== undefined) return;
    let alive = true;
    fetch("/api/notifications/unread", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { tickets?: number | null } | null) => {
        if (alive && typeof data?.tickets === "number") setFetched(data.tickets);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [knownBalance]);

  // Échap ferme la fenêtre (pas pendant le paiement)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, pending]);

  const short = balance !== null && balance < cost;

  function confirm() {
    setError(null);
    startTransition(async () => {
      let problem: string | null | void;
      try {
        problem = await onConfirm();
      } catch (failure) {
        // Un changement de page (ex : l'appel s'ouvre) passe aussi par ici : on le laisse faire
        unstable_rethrow(failure);
        if (reloadIfOldVersion(failure)) return;
        problem = "That did not work. Check your connection and try again.";
      }
      if (problem) {
        setError(problem);
        return;
      }
      // Le menu redemande le solde tout de suite (la pastille dorée change)
      window.dispatchEvent(new Event("tc:refresh-tickets"));
      (onDone ?? onClose)();
    });
  }

  if (!client) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-confirm-title"
      aria-describedby="ticket-confirm-note"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
    >
      <div className="anim-rise w-full max-w-md rounded-t-[2rem] border border-white/15 bg-[#2a1238] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/60 sm:rounded-[2rem] sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">Use your tickets</p>
        <h2 id="ticket-confirm-title" className="mt-1 font-display text-2xl font-extrabold text-white">
          {title}
        </h2>

        {/* Le ticket : le talon doré dit ce que ça coûte, le corps dit pour quoi */}
        <div
          style={stubNotches("27%", 10)}
          className="relative mt-4 flex min-h-[6.25rem] overflow-hidden rounded-[1.25rem] bg-[linear-gradient(120deg,#3d1a52,#22102e)]"
        >
          <div className="relative flex w-[27%] flex-col items-center justify-center bg-[linear-gradient(150deg,#ffdc78,#f5a524_60%,#e8641c)] px-2 text-[#2a1238]">
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.35)_50%,transparent_65%)]" />
            <span className="relative font-display text-[2.3rem] font-extrabold leading-none tabular-nums">{cost}</span>
            <span className="relative mt-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.22em] opacity-70">
              {cost === 1 ? "ticket" : "tickets"}
            </span>
          </div>
          <span aria-hidden className="absolute inset-y-3 left-[27%] -translate-x-1/2 border-l-2 border-dashed border-[#2a1238]/50" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-3.5 pl-5 pr-4">
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.26em] text-amber-200/70">{kind}</span>
            <span className="break-words font-display text-[16px] font-extrabold leading-snug text-white">{item}</span>
          </div>
        </div>

        {/* Mon solde : avant → après */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-black/25 px-4 py-3 ring-1 ring-white/10">
          <span className="text-sm text-white/55">Your tickets</span>
          {balance === null ? (
            <span aria-hidden className="h-5 w-16 animate-pulse rounded-md bg-white/10" />
          ) : short ? (
            <span className="font-display text-lg font-extrabold tabular-nums text-red-300">{balance}</span>
          ) : (
            <span
              className="flex items-center gap-2 font-display text-lg font-extrabold tabular-nums"
              aria-label={`${formatTickets(balance)} now, ${formatTickets(balance - cost)} after`}
            >
              <span className="text-white/55">{balance}</span>
              <ArrowIcon />
              <span className="text-amber-200">{balance - cost}</span>
            </span>
          )}
        </div>

        <p id="ticket-confirm-note" className="mt-3 text-sm leading-relaxed text-white/60">
          {short ? `You need ${formatTickets(cost)}. Get more on the Tickets page.` : note}
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200 ring-1 ring-red-400/30">
            {error}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            autoFocus
            className="rounded-full bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/15 disabled:opacity-60"
          >
            Cancel
          </button>
          {short ? (
            <Link
              href="/tickets"
              className="rounded-full bg-gradient-to-r from-accent to-brand px-4 py-3 text-center text-sm font-extrabold text-white shadow-lg shadow-brand/30 transition hover:brightness-110"
            >
              Get tickets
            </Link>
          ) : (
            <button
              type="button"
              onClick={confirm}
              disabled={pending}
              className="rounded-full bg-gradient-to-r from-accent to-brand px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-brand/30 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-70"
            >
              {pending ? "Please wait..." : confirmLabel}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4 text-white/40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
