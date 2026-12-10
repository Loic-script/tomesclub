"use client";

import { useState, useTransition } from "react";
import { delay, GlassCard } from "@/components/app-ui";
import { PaymentDialog, type PaymentDraft } from "@/components/payment-dialog";
import { TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import {
  formatTickets,
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  planPrice,
  PLANS,
  TICKET_PACKS,
  TICKET_PRICE,
  WEEKLY_FREE_TICKETS,
  type PlanId,
} from "@/lib/tickets-shared";
import { buyTicketsAction } from "./actions";

// Les abonnements (Member gratuit, Class Member, Pro Member) et les packs de tickets.
// Un clic sur « Subscribe » ou « Buy » ouvre la fenêtre de paiement MVola / Orange Money ;
// l'admin vérifie ensuite le paiement.

type Offer = { kind: "pack"; tickets: number } | { kind: PlanId; yearly: boolean };

const offerTitle = (offer: Offer) =>
  offer.kind === "pack" ? formatTickets(offer.tickets) : `${PLANS[offer.kind].label} · 1 month${offer.yearly ? " (1-year plan)" : ""}`;
const offerPrice = (offer: Offer) => (offer.kind === "pack" ? offer.tickets * TICKET_PRICE : planPrice(offer.kind, offer.yearly));

const PLAN_PERKS: Record<PlanId, string[]> = {
  class: ["Join public rooms as often as you want (1 ticket each)", "Coaching, workshops and Business English", "Calls without daily limit (1 ticket each)"],
  pro: ["Everything in Class Member", "100 tickets for more rooms, calls and events", "The best price per ticket"],
};

export function TicketShop({
  currentPlan,
  payment,
}: {
  currentPlan: PlanId | null;
  payment: { mvola: string | null; orange: string | null; receiver: string | null };
}) {
  const [yearly, setYearly] = useState(false);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function pay(draft: PaymentDraft) {
    if (!offer) return;
    const chosen = offer;
    startTransition(async () => {
      const { error } = await buyTicketsAction(
        chosen.kind === "pack" ? { kind: "pack", tickets: chosen.tickets } : { kind: chosen.kind, yearly: chosen.yearly },
        { method: draft.method, ref: draft.ref, proofId: draft.proofId },
      );
      setOffer(null);
      setMessage(
        error
          ? { ok: false, text: error }
          : { ok: true, text: `Thank you! The admin will check your payment for ${offerTitle(chosen)}. You get a notification when it is confirmed.` },
      );
    });
  }

  return (
    <>
      {message && (
        <p
          role="status"
          className={`anim-rise rounded-2xl px-4 py-3 text-sm font-semibold ${
            message.ok ? "bg-emerald-500/15 text-emerald-100 ring-1 ring-emerald-300/30" : "bg-red-500/15 text-red-100 ring-1 ring-red-300/30"
          }`}
        >
          {message.text}
        </p>
      )}

      {/* ----- Les abonnements ----- */}
      <GlassCard className="anim-rise" style={delay(160)}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 font-display text-lg font-extrabold text-white">Plans</h2>
          {/* Au mois, ou engagement 1 an (tarif réduit, payé chaque mois) */}
          <div role="radiogroup" aria-label="Billing" className="flex rounded-full bg-black/25 p-1 ring-1 ring-white/10">
            {[
              { value: false, label: "Monthly" },
              { value: true, label: "1-year plan" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                role="radio"
                aria-checked={yearly === option.value}
                onClick={() => setYearly(option.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  yearly === option.value ? "bg-gradient-to-r from-accent to-brand text-white shadow" : "text-white/60 hover:text-white"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        {yearly && (
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            1-year plan: a lower price, paid every month for 12 months.
          </p>
        )}

        <div className="mt-4 space-y-3">
          {/* Member : gratuit */}
          <article className={`rounded-2xl p-4 ring-1 ${currentPlan === null ? "bg-white/[0.08] ring-accent/50" : "bg-white/[0.04] ring-white/10"}`}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-extrabold text-white">Member</h3>
                <p className="text-sm font-bold text-white/80">Free</p>
              </div>
              {currentPlan === null && <span className="rounded-full bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-accent">Your plan</span>}
            </div>
            <ul className="mt-2 space-y-1 text-[13px] text-white/70">
              <li>{WEEKLY_FREE_TICKETS} free tickets every Monday</li>
              <li>Public rooms: {MEMBER_DAILY_ROOM_JOINS} a day</li>
              <li>Calls: {MEMBER_DAILY_CALLS} a day</li>
            </ul>
          </article>

          {(["class", "pro"] as const).map((id) => {
            const plan = PLANS[id];
            const mine = currentPlan === id;
            return (
              <article
                key={id}
                className={`rounded-2xl p-4 ring-1 ${
                  id === "pro" ? "bg-gradient-to-br from-amber-400/15 to-orange-600/10 ring-amber-300/30" : "bg-white/[0.06] ring-white/10"
                } ${mine ? "!ring-2 !ring-accent/70" : ""}`}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-extrabold text-white">{plan.label}</h3>
                    <p className="text-sm font-bold text-white/85">
                      {formatAriary(planPrice(id, yearly))} <span className="font-semibold text-white/50">/ month</span>
                    </p>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-100">
                    <TicketIcon className="size-3.5" />
                    {plan.tickets}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[13px] text-white/70">
                  <li>{formatTickets(plan.tickets)} for 30 days</li>
                  {PLAN_PERKS[id].map((perk) => (
                    <li key={perk}>{perk}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setMessage(null);
                    setOffer({ kind: id, yearly });
                  }}
                  className="mt-3 w-full rounded-full bg-gradient-to-r from-accent to-brand py-2.5 text-sm font-bold text-white shadow-lg shadow-brand/30 transition hover:brightness-110 disabled:opacity-60"
                >
                  {mine ? "Pay the next month" : `Become ${plan.label}`}
                </button>
              </article>
            );
          })}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-white/50">
          A plan lasts 30 days from the day the admin confirms it. When it ends, you are a Member again with {WEEKLY_FREE_TICKETS} free tickets
          every Monday. Plan tickets you did not use are lost.
        </p>
      </GlassCard>

      {/* ----- Les packs de tickets ----- */}
      <GlassCard className="anim-rise" style={delay(210)}>
        <h2 className="font-display text-lg font-extrabold text-white">Buy tickets</h2>
        <p className="mt-0.5 text-sm text-white/55">
          1 ticket = {formatAriary(TICKET_PRICE)}. Bought tickets never expire.
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {TICKET_PACKS.map((tickets) => (
            <button
              key={tickets}
              type="button"
              disabled={pending}
              onClick={() => {
                setMessage(null);
                setOffer({ kind: "pack", tickets });
              }}
              className="neu-sm neu-btn flex flex-col items-center gap-1 rounded-2xl px-2 py-3.5 text-white transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              <TicketIcon className="size-6 text-amber-300" />
              <span className="font-display text-xl font-extrabold tabular-nums">{tickets}</span>
              <span className="text-[11px] font-semibold text-white/60">{formatAriary(tickets * TICKET_PRICE)}</span>
            </button>
          ))}
        </div>
      </GlassCard>

      {offer && (
        <PaymentDialog
          eyebrow={offer.kind === "pack" ? "Tickets" : "Plan"}
          amountLabel={formatAriary(offerPrice(offer))}
          intro={`${offerTitle(offer)}. The admin checks the payment, then your ${offer.kind === "pack" ? "tickets arrive" : "plan starts"}.`}
          mvola={payment.mvola}
          orange={payment.orange}
          receiver={payment.receiver}
          initial={null}
          onCancel={() => setOffer(null)}
          onPaid={pay}
        />
      )}
    </>
  );
}
