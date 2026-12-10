"use client";

import { useState, useTransition } from "react";
import { TicketIcon } from "@/components/ticket-icon";
import { formatTickets, PLANS, type PlanId } from "@/lib/tickets-shared";
import { giveSubscriptionAction, giveTicketsAction } from "./actions";

// Fiche d'un membre (admin) : son solde de tickets, et deux gestes :
// donner des tickets (ils ne disparaissent pas) ou donner 30 jours de Class / Pro Member.
// Chaque bouton demande une confirmation (« Yes, give ... »).

type Ask = { kind: "tickets"; amount: number } | { kind: "plan"; plan: PlanId };

export function MemberTickets({
  userId,
  firstName,
  total,
  detail,
}: {
  userId: string;
  firstName: string;
  total: number;
  /** Ex : « 40 from the Pro plan until 12 Jan · 5 bought » */
  detail: string;
}) {
  const [amount, setAmount] = useState("5");
  const [asking, setAsking] = useState<Ask | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const question = (ask: Ask) =>
    ask.kind === "tickets"
      ? `Give ${formatTickets(ask.amount)} to ${firstName}? They never expire.`
      : `Give 30 days of ${PLANS[ask.plan].label} to ${firstName}? (${formatTickets(PLANS[ask.plan].tickets)}, no payment)`;

  function confirm(ask: Ask) {
    startTransition(async () => {
      const { error } = ask.kind === "tickets" ? await giveTicketsAction(userId, ask.amount) : await giveSubscriptionAction(userId, ask.plan);
      setAsking(null);
      setMessage(
        error
          ? { ok: false, text: error }
          : { ok: true, text: ask.kind === "tickets" ? `${formatTickets(ask.amount)} given.` : `${PLANS[ask.plan].label} given.` },
      );
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ffcf5a] to-[#f5a524] text-[#2a1238]">
          <TicketIcon className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-3xl font-extrabold leading-none tabular-nums text-white">{total}</p>
          <p className="mt-1 text-xs text-white/55">{detail}</p>
        </div>
      </div>

      {asking ? (
        <div className="anim-pop rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/15">
          <p className="text-sm font-semibold text-white">{question(asking)}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setAsking(null)}
              className="flex-1 rounded-full bg-white/10 py-2 text-sm font-bold text-white hover:bg-white/15 disabled:opacity-50"
            >
              No
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm(asking)}
              className="flex-1 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 py-2 text-sm font-bold text-white shadow-lg shadow-emerald-900/40 disabled:opacity-60"
            >
              {pending ? "Saving..." : "Yes, give"}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Donner des tickets */}
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={1000}
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-label="Number of tickets to give"
              className="w-24 rounded-xl bg-black/30 px-3 py-2 text-sm font-bold tabular-nums text-white outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-accent/60"
            />
            <button
              type="button"
              onClick={() => {
                const n = Math.round(Number(amount));
                setMessage(null);
                if (!Number.isFinite(n) || n < 1 || n > 1000) return setMessage({ ok: false, text: "Choose a number between 1 and 1000." });
                setAsking({ kind: "tickets", amount: n });
              }}
              className="flex-1 rounded-full bg-gradient-to-r from-accent to-brand py-2 text-sm font-bold text-white shadow-lg shadow-brand/30 hover:brightness-110"
            >
              Give tickets
            </button>
          </div>

          {/* Donner un abonnement */}
          <div className="grid grid-cols-2 gap-2">
            {(["class", "pro"] as const).map((plan) => (
              <button
                key={plan}
                type="button"
                onClick={() => {
                  setMessage(null);
                  setAsking({ kind: "plan", plan });
                }}
                className="neu-sm neu-btn rounded-full px-3 py-2 text-xs font-bold text-white"
              >
                Give {PLANS[plan].label}
              </button>
            ))}
          </div>
        </>
      )}

      {message && <p className={`text-xs font-semibold ${message.ok ? "text-emerald-300" : "text-red-300"}`}>{message.text}</p>}
    </div>
  );
}
