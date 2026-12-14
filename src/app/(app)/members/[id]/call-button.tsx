"use client";

import { useState } from "react";
import { TicketConfirmDialog } from "@/components/ticket-confirm-dialog";
import { TicketChip } from "@/components/ticket-icon";
import { TICKET_COSTS } from "@/lib/tickets-shared";
import { startDirectCall } from "../../calls/actions";

// Le bouton « Call » de la fiche d'un membre : d'abord la fenêtre « Call Anna? », puis l'appel vidéo part.
// (Celui qui appelle paie 1 ticket quand l'appel commence ; Member : 1 appel par jour.)
export function CallMemberButton({ memberId, firstName }: { memberId: string; firstName: string }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        title={`Call ${firstName} · 1 ticket`}
        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-accent to-brand px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand/30 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 1.9Z" />
        </svg>
        Call
        <TicketChip count={TICKET_COSTS.call} title="Cost" />
      </button>
      {confirming && (
        <TicketConfirmDialog
          kind="Video call"
          title={`Call ${firstName}?`}
          item={`Video call with ${firstName}`}
          cost={TICKET_COSTS.call}
          note={`You pay only when ${firstName} answers and the call starts. No answer, no ticket.`}
          confirmLabel="Call"
          onConfirm={async () => {
            // Sans erreur, la page de l'appel s'ouvre
            const result = await startDirectCall(memberId);
            return result?.error ?? null;
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
