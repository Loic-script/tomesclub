"use client";

import { useState, useTransition } from "react";
import { delay, GlassCard } from "@/components/app-ui";
import { PaymentDialog, type PaymentDraft } from "@/components/payment-dialog";
import { PaymentSentDialog } from "@/components/payment-sent-dialog";
import { PlanCards, YearlyToggle } from "@/components/plan-cards";
import { stubNotches, TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import {
  formatTickets,
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  MEMBER_WEEKLY_ROOM_CREATES,
  planPrice,
  PLANS,
  TICKET_COSTS,
  TICKET_PACKS,
  TICKET_PRICE,
  WEEKLY_FREE_TICKETS,
  type PlanId,
} from "@/lib/tickets-shared";
import { buyTicketsAction } from "./actions";

// Les packs de tickets (tickets horizontaux avec un talon doré), les cartes d'abonnement,
// puis le tableau pour comparer. Un clic ouvre la fenêtre de paiement MVola / Orange Money ;
// l'admin vérifie ensuite le paiement.

/** Le nom et la petite phrase de chaque pack (5, 10, 20 tickets). */
const PACK_INFO: Record<number, { name: string; text: string }> = {
  5: { name: "Starter Pack", text: "A few rooms and calls to start." },
  10: { name: "Regular Pack", text: "A good week of rooms and calls." },
  20: { name: "Power Pack", text: "Enough for coaching or many events." },
};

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
      { label: "Create a public room", cost: TICKET_COSTS.roomCreate, cells: [`${MEMBER_WEEKLY_ROOM_CREATES} a week`, true, true] },
      { label: "Join a private room", cells: ["By invitation", true, true] },
      { label: "Create a private room", cost: TICKET_COSTS.roomCreate, cells: [`${MEMBER_WEEKLY_ROOM_CREATES} a week`, true, true] },
    ],
  },
  {
    title: "Learning",
    rows: [
      { label: "Level test at sign-up", cells: [true, true, true] },
      { label: "English courses, A1 to C2", cells: [`${TICKET_COSTS.lessonModule} tickets a module`, "Your level and the next", "All levels"] },
      { label: "Other course modules", cost: TICKET_COSTS.lessonModule, note: "Per module, yours forever.", cells: [true, true, true] },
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
  // Le paiement est parti : la fenêtre « Please wait for the admin »
  const [sent, setSent] = useState<{ offer: Offer; draft: PaymentDraft } | null>(null);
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
      if (error) setMessage({ ok: false, text: error });
      else setSent({ offer: chosen, draft });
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

        <div className="mt-4 space-y-3">
          {TICKET_PACKS.map((tickets) => {
            const info = PACK_INFO[tickets];
            return (
              <button
                key={tickets}
                type="button"
                disabled={pending}
                onClick={() => choose({ kind: "pack", tickets })}
                aria-label={`Buy the ${info?.name ?? "pack"}: ${formatTickets(tickets)} for ${formatAriary(tickets * TICKET_PRICE)}`}
                className="group block w-full text-left outline-none drop-shadow-[0_12px_20px_rgba(20,6,30,0.45)] transition duration-200 enabled:hover:-translate-y-0.5 disabled:opacity-60"
              >
                <span
                  style={stubNotches("30%", 10)}
                  className="relative flex min-h-[7.25rem] overflow-hidden rounded-[1.25rem] bg-[linear-gradient(120deg,#3d1a52,#2a1238)] ring-0"
                >
                  {/* Le talon doré : le nombre de tickets */}
                  <span className="relative flex w-[30%] flex-col items-center justify-center bg-[linear-gradient(150deg,#ffdc78,#f5a524_60%,#e8641c)] px-2 text-[#2a1238]">
                    <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.35)_50%,transparent_65%)]" />
                    <span className="relative font-display text-[2.4rem] font-extrabold leading-none tabular-nums">{tickets}</span>
                    <span className="relative mt-1 font-mono text-[9.5px] font-bold uppercase tracking-[0.24em] opacity-70">tickets</span>
                  </span>

                  {/* La ligne de découpe, alignée sur les encoches */}
                  <span aria-hidden className="absolute inset-y-3 left-[30%] -translate-x-1/2 border-l-2 border-dashed border-[#2a1238]/50" />

                  {/* Le corps : nom, phrase, prix, bouton */}
                  <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 py-3.5 pl-5 pr-4">
                    <span className="font-display text-[17px] font-extrabold leading-tight text-white">{info?.name ?? formatTickets(tickets)}</span>
                    <span className="text-[12.5px] leading-snug text-white/55">{info?.text}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="min-w-0 flex-1 font-display text-lg font-extrabold tabular-nums text-amber-100">
                        {formatAriary(tickets * TICKET_PRICE)}
                      </span>
                      <span className="rounded-full bg-gradient-to-r from-accent to-brand px-4 py-1.5 text-xs font-extrabold text-white shadow-md shadow-brand/40 transition group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-white">
                        Buy now
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* ----- Les abonnements : trois cartes ----- */}
      <section className="anim-rise space-y-3" style={delay(220)} aria-label="Plans">
        <div className="flex flex-wrap items-center gap-3 px-1">
          <h2 className="min-w-0 flex-1 font-display text-lg font-extrabold text-white">Plans</h2>
          <YearlyToggle yearly={yearly} onChange={setYearly} />
        </div>
        <p className="px-1 text-[12.5px] leading-relaxed text-white/55">
          {yearly
            ? "1-year plan: a lower price, paid every month for 12 months."
            : `A plan lasts 30 days. When it ends, you are a Member again with ${WEEKLY_FREE_TICKETS} free tickets every Monday.`}
        </p>
        <PlanCards mode="shop" yearly={yearly} current={currentPlan} pending={pending} onChoose={(id) => id !== "member" && choose({ kind: id, yearly })} />
      </section>

      {/* ----- Le tableau pour comparer ----- */}
      <GlassCard className="anim-rise" style={delay(280)}>
        <h2 className="font-display text-lg font-extrabold text-white">Compare the plans</h2>
        <p className="mt-0.5 text-[12.5px] text-white/55">The number next to a line is its price in tickets.</p>

        <div role="table" aria-label="Compare the plans" className="mt-4">
          {/* L'en-tête reste visible pendant qu'on fait défiler le tableau */}
          <div
            role="row"
            className="sticky top-[4.6rem] z-10 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#2a1238]/90 p-1 ring-1 ring-white/[0.08] backdrop-blur-md lg:top-4"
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

        </div>

        <p className="mt-4 text-[12px] leading-relaxed text-white/45">
          Plan tickets are used first and end with the week or the 30 days. Bought tickets never expire.
        </p>
      </GlassCard>

      {sent && (
        <PaymentSentDialog
          what={offerTitle(sent.offer)}
          amountLabel={formatAriary(offerPrice(sent.offer))}
          method={sent.draft.method}
          reference={sent.draft.ref.trim()}
          screenshot={Boolean(sent.draft.proofId)}
          after={
            sent.offer.kind === "pack"
              ? `your ${formatTickets(sent.offer.tickets)} arrive`
              : currentPlan
                ? "this month is added after your current plan"
                : "your plan starts and your tickets arrive"
          }
          onClose={() => setSent(null)}
        />
      )}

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
