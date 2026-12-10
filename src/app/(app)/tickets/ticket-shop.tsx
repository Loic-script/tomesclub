"use client";

import { useState, useTransition } from "react";
import { delay, GlassCard } from "@/components/app-ui";
import { PaymentDialog, type PaymentDraft } from "@/components/payment-dialog";
import { sideNotches, TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import {
  formatTickets,
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  planPrice,
  PLANS,
  TICKET_COSTS,
  TICKET_PACKS,
  TICKET_PRICE,
  WEEKLY_FREE_TICKETS,
  type PlanId,
} from "@/lib/tickets-shared";
import { buyTicketsAction } from "./actions";

// Les packs de tickets (petits tickets à encoches) et la comparaison des abonnements :
// on compare et on choisit dans le même tableau. Un clic ouvre la fenêtre de paiement
// MVola / Orange Money ; l'admin vérifie ensuite le paiement.

type Offer = { kind: "pack"; tickets: number } | { kind: PlanId; yearly: boolean };

const offerTitle = (offer: Offer) =>
  offer.kind === "pack" ? formatTickets(offer.tickets) : `${PLANS[offer.kind].label} · 1 month${offer.yearly ? " (1-year plan)" : ""}`;
const offerPrice = (offer: Offer) => (offer.kind === "pack" ? offer.tickets * TICKET_PRICE : planPrice(offer.kind, offer.yearly));

/** Une case du tableau : oui, non, ou un petit texte. */
type Cell = boolean | string;
type Row = { label: string; note?: string; cost?: number; cells: [Cell, Cell, Cell] };

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Conversation",
    rows: [
      {
        label: "Calls, random or chosen",
        note: "The person you call pays nothing.",
        cost: TICKET_COSTS.call,
        cells: [`${MEMBER_DAILY_CALLS} a day`, "Unlimited", "Unlimited"],
      },
      { label: "Join a public room", cost: TICKET_COSTS.roomJoin, cells: [`${MEMBER_DAILY_ROOM_JOINS} a day`, "Unlimited", "Unlimited"] },
      { label: "Create a public room", cost: TICKET_COSTS.roomCreate, cells: [false, true, true] },
      { label: "Join a private room", cells: ["By invitation", true, true] },
      { label: "Create a private room", cost: TICKET_COSTS.roomCreate, cells: [false, true, true] },
    ],
  },
  {
    title: "Learning",
    rows: [
      { label: "Level test at sign-up", cells: [true, true, true] },
      { label: "English courses, A1 to C2", cells: [false, "Your level and the next", "All levels"] },
      { label: "Business English", cost: TICKET_COSTS.businessEnglish, cells: [false, true, true] },
      { label: "Coaching with a tutor", note: "30 minutes, 1 person.", cost: TICKET_COSTS.coaching, cells: [false, true, true] },
      { label: "Skills workshops", cost: TICKET_COSTS.workshop, cells: [false, "All paths, levels 1 to 3", "All paths, with feedback and certificate"] },
    ],
  },
  {
    title: "Events",
    rows: [
      { label: "Free events", cells: [true, "Priority access", "Priority access"] },
      { label: "Paid events", cost: TICKET_COSTS.event, cells: [true, true, true] },
    ],
  },
];

const COLUMNS = [
  { id: null, label: "Member" },
  { id: "class", label: PLANS.class.label },
  { id: "pro", label: PLANS.pro.label },
] as const;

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
  const mine = COLUMNS.findIndex((column) => column.id === currentPlan);

  function choose(next: Offer) {
    setMessage(null);
    setOffer(next);
  }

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
          : { ok: true, text: `Payment sent for ${offerTitle(chosen)}. You get a notification when the admin confirms it.` },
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

      {/* ----- Les packs : trois petits tickets ----- */}
      <GlassCard className="anim-rise" style={delay(160)}>
        <div className="flex items-baseline gap-3">
          <h2 className="min-w-0 flex-1 font-display text-lg font-extrabold text-white">Buy tickets</h2>
          <p className="font-mono text-[11px] font-semibold text-white/50">1 = {formatAriary(TICKET_PRICE)}</p>
        </div>
        <p className="mt-0.5 text-[13px] text-white/55">Bought tickets never expire.</p>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {TICKET_PACKS.map((tickets) => (
            <button
              key={tickets}
              type="button"
              disabled={pending}
              onClick={() => choose({ kind: "pack", tickets })}
              aria-label={`Buy ${formatTickets(tickets)} for ${formatAriary(tickets * TICKET_PRICE)}`}
              style={sideNotches(8)}
              className="group flex flex-col items-center rounded-xl bg-[linear-gradient(165deg,rgba(255,214,110,0.22),rgba(245,165,36,0.08))] px-2 pb-3 pt-3.5 text-white outline-none transition duration-200 hover:-translate-y-0.5 hover:bg-[linear-gradient(165deg,rgba(255,214,110,0.32),rgba(245,165,36,0.14))] focus-visible:bg-[linear-gradient(165deg,rgba(255,214,110,0.45),rgba(245,165,36,0.2))] disabled:opacity-60"
            >
              <span className="font-display text-[1.7rem] font-extrabold leading-none tabular-nums text-amber-100">{tickets}</span>
              <span className="mt-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.2em] text-amber-200/70">tickets</span>
              <span aria-hidden className="my-2.5 w-[70%] border-t border-dashed border-amber-200/30" />
              <span className="text-[12px] font-bold tabular-nums text-white/85">{formatAriary(tickets * TICKET_PRICE)}</span>
            </button>
          ))}
        </div>
      </GlassCard>

      {/* ----- Les abonnements : comparer et choisir ----- */}
      <GlassCard className="anim-rise" style={delay(220)}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 font-display text-lg font-extrabold text-white">Plans</h2>
          <div role="radiogroup" aria-label="How you pay" className="flex rounded-full bg-black/25 p-1 ring-1 ring-white/10">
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
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/55">
          {yearly
            ? "1-year plan: a lower price, paid every month for 12 months."
            : `A plan lasts 30 days. When it ends, you are a Member again with ${WEEKLY_FREE_TICKETS} free tickets every Monday.`}
        </p>

        <div role="table" aria-label="Compare the plans" className="mt-4">
          {/* L'en-tête reste visible pendant qu'on fait défiler le tableau */}
          <div
            role="row"
            className="sticky top-[4.6rem] z-10 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#2a1238]/95 p-1.5 shadow-[0_10px_24px_-14px_rgba(0,0,0,0.8)] ring-1 ring-white/10 backdrop-blur-md lg:top-4"
          >
            {COLUMNS.map((column, index) => (
              <div
                key={column.label}
                role="columnheader"
                className={`rounded-xl px-1.5 py-2 text-center ${
                  column.id === "pro" ? "bg-gradient-to-b from-amber-300/20 to-transparent" : ""
                } ${index === mine ? "ring-2 ring-accent/70" : ""}`}
              >
                <p className="font-display text-[13px] font-extrabold leading-tight text-white">{column.label}</p>
                <p className="mt-0.5 text-[11.5px] font-bold tabular-nums text-white/75">
                  {column.id ? formatAriary(planPrice(column.id, yearly)) : "Free"}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-300/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-100">
                  <TicketIcon className="size-3" />
                  {column.id ? `${PLANS[column.id].tickets}/30d` : `${WEEKLY_FREE_TICKETS}/week`}
                </p>
              </div>
            ))}
          </div>

          {SECTIONS.map((section) => (
            <div key={section.title} role="rowgroup">
              <p className="mb-1 mt-5 flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.22em] text-accent">
                <span aria-hidden className="h-px w-4 bg-accent/70" />
                {section.title}
              </p>
              {section.rows.map((row) => (
                <div key={row.label} role="row" className="border-t border-white/[0.07] py-2.5">
                  <div className="flex items-start gap-2">
                    <span role="rowheader" className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-semibold text-white">{row.label}</span>
                      {row.note && <span className="block text-[11.5px] text-white/45">{row.note}</span>}
                    </span>
                    {row.cost !== undefined && (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-300/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-100">
                        <TicketIcon className="size-3.5" />
                        {row.cost}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {row.cells.map((cell, index) => (
                      <div
                        key={COLUMNS[index].label}
                        role="cell"
                        className={`flex min-h-8 items-center justify-center rounded-lg px-1 py-1 text-center text-[11.5px] font-semibold leading-snug ${
                          index === mine ? "bg-white/[0.07]" : ""
                        } ${cell === false ? "text-white/30" : "text-white/80"}`}
                      >
                        <CellValue value={cell} />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}

          {/* Choisir : sous chaque colonne */}
          <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/[0.07] pt-3">
            {COLUMNS.map((column, index) =>
              column.id === null ? (
                <span key={column.label} className="flex items-center justify-center text-center text-[11.5px] font-bold text-white/50">
                  {index === mine ? "Your plan" : "Free"}
                </span>
              ) : (
                <button
                  key={column.label}
                  type="button"
                  disabled={pending}
                  onClick={() => choose({ kind: column.id, yearly })}
                  className={`rounded-full px-2 py-2.5 text-[12px] font-bold leading-tight text-white transition hover:brightness-110 disabled:opacity-60 ${
                    column.id === "pro"
                      ? "bg-gradient-to-r from-[#f5a524] to-[#e8641c] text-[#2a1238] shadow-lg shadow-amber-900/30"
                      : "bg-gradient-to-r from-accent to-brand shadow-lg shadow-brand/30"
                  }`}
                >
                  {index === mine ? "Pay next month" : "Choose"}
                </button>
              ),
            )}
          </div>
        </div>

        <p className="mt-4 text-[12px] leading-relaxed text-white/45">
          The number next to a line is its price in tickets. Plan tickets are used first and end with the week or the 30 days.
        </p>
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

/** Oui (coche verte), non (trait discret), ou le texte de la case. */
function CellValue({ value }: { value: Cell }) {
  if (value === true) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" className="size-4 text-emerald-300" role="img" aria-label="Yes">
        <path d="m5 12 5 5 9-10" />
      </svg>
    );
  }
  if (value === false) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="size-3.5" role="img" aria-label="No">
        <path d="M7 12h10" />
      </svg>
    );
  }
  return <>{value}</>;
}
