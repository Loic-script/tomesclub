import type { Metadata } from "next";
import { Suspense } from "react";
import { delay, GlassCard, PageHeader } from "@/components/app-ui";
import { TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import { userTypeLabel } from "@/lib/onboarding-options";
import { prisma } from "@/lib/prisma";
import { privateRoomPayment } from "@/lib/private-room-payment";
import { requireMember } from "@/lib/session";
import { getWallet, listCurrentSubscriptions, listMyTicketOrders, listTicketMoves } from "@/lib/tickets";
import { formatTickets, isPlanId, PLANS, TICKET_COSTS, WEEKLY_FREE_TICKETS } from "@/lib/tickets-shared";
import { TicketShop } from "./ticket-shop";

export const metadata: Metadata = { title: "Tickets" };

// Page /tickets : mon solde de tickets, les abonnements (Class / Pro), les packs à acheter,
// ce que coûtent les activités, et mon historique.
export default function TicketsPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <Tickets />
    </Suspense>
  );
}

/** Ex : « Mon 15 Dec » (heure de Madagascar). */
const shortDate = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Indian/Antananarivo" }).format(date);

async function Tickets() {
  const user = await requireMember();
  const [wallet, subscriptions, orders, moves, profile] = await Promise.all([
    getWallet(user.id),
    listCurrentSubscriptions(user.id),
    listMyTicketOrders(user.id),
    listTicketMoves(user.id),
    prisma.profile.findUnique({ where: { userId: user.id }, select: { role: true } }),
  ]);
  const total = wallet?.total ?? 0;
  const planId = wallet?.planId ?? null;
  const pending = orders.filter((order) => order.status === "pending");
  const payment = privateRoomPayment();
  // L'abonnement suivant (payé pendant le mois en cours)
  const next = subscriptions.find((sub) => sub.upcoming);

  const costs = [
    { label: "Join a public room", cost: TICKET_COSTS.roomJoin, note: "Members: 2 rooms a day" },
    { label: "Create a room", cost: TICKET_COSTS.roomCreate },
    { label: "Call a member (random or chosen)", cost: TICKET_COSTS.call, note: "Members: 1 call a day. The person you call pays nothing." },
    { label: "Paid event", cost: TICKET_COSTS.event },
    { label: "Coaching (1 person)", cost: TICKET_COSTS.coaching, note: "Class and Pro Members" },
    { label: "Skills workshop", cost: TICKET_COSTS.workshop, note: "Class and Pro Members" },
    { label: "Business English", cost: TICKET_COSTS.businessEnglish, note: "Class and Pro Members" },
  ];

  return (
    <>
      <PageHeader eyebrow="Your wallet" title="Tickets" subtitle="Use tickets to join rooms, call members and take part in events." />

      <div className="space-y-5">
        {/* ----- Mon solde : un seul nombre (les deux sortes de tickets ensemble) ----- */}
        <section
          className="anim-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#ffcf5a] via-[#f5a524] to-[#e2591b] p-5 text-[#2a1238] shadow-xl shadow-black/30"
          style={delay(80)}
        >
          <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/25 blur-2xl" />
          <div className="relative flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/35">
              <TicketIcon className="size-8" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-70">My tickets</p>
              <p className="font-display text-4xl font-extrabold leading-none tabular-nums">{total}</p>
            </div>
            <span className="shrink-0 rounded-full bg-[#2a1238]/85 px-3 py-1.5 text-xs font-bold text-white">
              {userTypeLabel(profile?.role)}
            </span>
          </div>
          {wallet && (
            <p className="relative mt-3 text-[13px] font-semibold leading-snug opacity-85">
              {planId
                ? `${PLANS[planId].label} until ${wallet.planUntil ? shortDate(wallet.planUntil) : "?"}.`
                : `${WEEKLY_FREE_TICKETS} free tickets every Monday.`}{" "}
              {wallet.plan > 0 &&
                `${formatTickets(wallet.plan)} ${planId ? "from your plan" : "free this week"}, until ${wallet.planUntil ? shortDate(wallet.planUntil) : "?"}.`}{" "}
              {wallet.bought > 0 && `${formatTickets(wallet.bought)} bought (they never expire).`}
            </p>
          )}
          {next && isPlanId(next.plan) && (
            <p className="relative mt-1.5 text-[12.5px] font-semibold opacity-80">
              Next month: {PLANS[next.plan].label}, from {shortDate(next.startsAt)}.
            </p>
          )}
        </section>

        {/* ----- En attente de l'admin ----- */}
        {pending.length > 0 && (
          <GlassCard className="anim-rise" style={delay(120)}>
            <h2 className="text-sm font-bold text-white">Waiting for the admin</h2>
            <p className="mt-0.5 text-xs text-white/55">The admin checks your payment, then your tickets arrive. You get a notification.</p>
            <ul className="mt-3 space-y-2">
              {pending.map((order) => (
                <li key={order.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-3 py-2.5 ring-1 ring-white/10">
                  <span aria-hidden className="anim-ping size-2 shrink-0 rounded-full bg-amber-300" />
                  <span className="min-w-0 flex-1 text-sm font-semibold text-white">{order.label}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-white/80">{formatAriary(order.amount)}</span>
                </li>
              ))}
            </ul>
          </GlassCard>
        )}

        {/* ----- Abonnements et packs (avec la fenêtre de paiement) ----- */}
        <TicketShop
          currentPlan={planId}
          payment={{ mvola: payment.mvola, orange: payment.orange, receiver: payment.receiver }}
        />

        {/* ----- Ce que coûtent les activités ----- */}
        <GlassCard className="anim-rise" style={delay(260)}>
          <h2 className="font-display text-lg font-extrabold text-white">What costs tickets</h2>
          <ul className="mt-3 divide-y divide-white/[0.08]">
            {costs.map((row) => (
              <li key={row.label} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-white">{row.label}</span>
                  {row.note && <span className="block text-xs text-white/50">{row.note}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-bold text-amber-200">
                  <TicketIcon className="size-3.5" />
                  {row.cost}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-white/50">
            Plan tickets (free or from a subscription) are used first. They end with the week or with the 30 days. Bought tickets never expire.
          </p>
        </GlassCard>

        {/* ----- Mon historique ----- */}
        <GlassCard className="anim-rise" style={delay(320)}>
          <h2 className="font-display text-lg font-extrabold text-white">History</h2>
          {moves.length === 0 ? (
            <p className="mt-2 text-sm text-white/55">Nothing yet. Your tickets in and out appear here.</p>
          ) : (
            <ul className="mt-3 divide-y divide-white/[0.08]">
              {moves.map((move) => (
                <li key={move.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{move.label ?? move.reason}</span>
                    <span className="block text-xs text-white/45">{shortDate(move.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 text-sm font-extrabold tabular-nums ${move.amount > 0 ? "text-emerald-300" : "text-white/70"}`}>
                    {move.amount > 0 ? `+${move.amount}` : move.amount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </>
  );
}
