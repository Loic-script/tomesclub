import type { Metadata } from "next";
import { Suspense } from "react";
import { delay, GlassCard, PageHeader } from "@/components/app-ui";
import { stubNotches, TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import { userTypeLabel } from "@/lib/onboarding-options";
import { prisma } from "@/lib/prisma";
import { privateRoomPayment } from "@/lib/private-room-payment";
import { requireMember } from "@/lib/session";
import { getWallet, listCurrentSubscriptions, listMyTicketOrders, listTicketMoves } from "@/lib/tickets";
import { formatTickets, isPlanId, PLANS, WEEKLY_FREE_TICKETS } from "@/lib/tickets-shared";
import { TicketShop } from "./ticket-shop";

export const metadata: Metadata = { title: "Tickets" };

// Page /tickets : mon solde (dessiné comme un vrai ticket), mes paiements en attente,
// les packs, la comparaison des abonnements (on choisit dans le tableau) et mon historique.
export default function TicketsPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <Tickets />
    </Suspense>
  );
}

/** Ex : « Mon 14 Dec » (heure de Madagascar). */
const shortDate = (date: Date | null) =>
  date
    ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Indian/Antananarivo" }).format(date)
    : "?";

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
  const next = subscriptions.find((sub) => sub.upcoming);

  // Le détail sous le ticket : d'où viennent les tickets, et jusqu'à quand
  const breakdown = wallet
    ? [
        wallet.plan > 0 && `${formatTickets(wallet.plan)} ${planId ? "from your plan" : "free this week"}, until ${shortDate(wallet.planUntil)}.`,
        wallet.bought > 0 && `${formatTickets(wallet.bought)} bought, they never expire.`,
        wallet.total === 0 && `New free tickets on ${shortDate(wallet.planUntil)}.`,
        next && isPlanId(next.plan) && `Next month: ${PLANS[next.plan].label} from ${shortDate(next.startsAt)}.`,
      ].filter(Boolean)
    : [];

  return (
    <>
      <PageHeader eyebrow="Your wallet" title="Tickets" subtitle="Rooms, calls, events and coaching are paid with tickets." />

      <div className="space-y-5">
        {/* ----- Mon solde : un vrai ticket (encoches, ligne de découpe, talon) ----- */}
        <section className="anim-rise" style={delay(60)} aria-label={`You have ${formatTickets(total)}`}>
          <div
            style={stubNotches("68%")}
            className="relative flex min-h-[9.5rem] overflow-hidden rounded-[1.4rem] bg-[linear-gradient(135deg,#ffdc78,#f5a524_55%,#e8641c)] text-[#2a1238] shadow-[0_22px_44px_-22px_rgba(245,165,36,0.75)]"
          >
            {/* Un léger reflet en diagonale */}
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,0.35)_45%,transparent_60%)]" />

            <div className="relative flex w-[68%] flex-col justify-center py-4 pl-5 pr-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.32em] opacity-65">Tomes Club · Admit</p>
              <p className="mt-1.5 flex items-baseline gap-2">
                <span className="font-display text-[3.6rem] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{total}</span>
                <span className="text-sm font-extrabold">{total === 1 ? "ticket" : "tickets"}</span>
              </p>
            </div>

            {/* La ligne de découpe, alignée sur les encoches */}
            <span aria-hidden className="absolute inset-y-4 left-[68%] border-l-2 border-dashed border-[#2a1238]/30" />

            {/* Le talon : mon titre */}
            <div className="relative flex w-[32%] flex-col items-center justify-center gap-1 px-2 text-center">
              <TicketIcon className="size-6 opacity-75" />
              <p className="font-display text-[15px] font-extrabold leading-tight">{userTypeLabel(profile?.role)}</p>
              <p className="font-mono text-[9.5px] font-bold uppercase leading-snug tracking-wider opacity-65">
                {planId ? `Until ${shortDate(wallet?.planUntil ?? null)}` : `${WEEKLY_FREE_TICKETS} free each Monday`}
              </p>
            </div>
          </div>

          {breakdown.length > 0 && (
            <p className="mt-2.5 px-1 text-[12.5px] leading-relaxed text-white/60">{breakdown.join(" ")}</p>
          )}
        </section>

        {/* ----- Mes paiements en attente ----- */}
        {pending.length > 0 && (
          <section className="anim-rise space-y-2" style={delay(110)} aria-label="Waiting for the admin">
            {pending.map((order) => (
              <div key={order.id} className="flex items-center gap-3 rounded-2xl bg-amber-300/[0.08] px-4 py-3 ring-1 ring-amber-200/20">
                <span aria-hidden className="anim-ping size-2 shrink-0 rounded-full bg-amber-300" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-white">{order.label}</span>
                  <span className="block text-xs text-white/55">The admin is checking your payment of {formatAriary(order.amount)}.</span>
                </span>
              </div>
            ))}
          </section>
        )}

        {/* ----- Les packs et les abonnements (avec la fenêtre de paiement) ----- */}
        <TicketShop currentPlan={planId} payment={{ mvola: payment.mvola, orange: payment.orange, receiver: payment.receiver }} />

        {/* ----- Mon historique ----- */}
        <GlassCard className="anim-rise" style={delay(320)}>
          <h2 className="font-display text-lg font-extrabold text-white">History</h2>
          {moves.length === 0 ? (
            <p className="mt-2 text-sm text-white/55">Your tickets in and out will show here.</p>
          ) : (
            <ul className="mt-2 divide-y divide-white/[0.07]">
              {moves.map((move) => (
                <li key={move.id} className="flex items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{move.label ?? move.reason}</span>
                    <span className="block font-mono text-[11px] text-white/40">{shortDate(move.createdAt)}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[13px] font-bold tabular-nums ${
                      move.amount > 0 ? "bg-emerald-400/15 text-emerald-200" : "bg-white/[0.07] text-white/70"
                    }`}
                  >
                    {move.amount > 0 ? `+${move.amount}` : `−${Math.abs(move.amount)}`}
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
