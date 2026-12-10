import "server-only";
import { notifyAdmin } from "@/lib/admin-notifications";
import { formatAriary } from "@/lib/lessons-shared";
import { notifyMembers } from "@/lib/notifications";
import { isOwnProof } from "@/lib/payment-proofs";
import { asPayMethod, PAY_METHOD_NAMES, type PayMethod } from "@/lib/payment-methods";
import { prisma } from "@/lib/prisma";
import {
  formatTickets,
  isPlanId,
  isTicketPack,
  orderLabel,
  PLAN_DAYS,
  planPrice,
  PLANS,
  TICKET_PRICE,
  WEEKLY_FREE_TICKETS,
  type PlanId,
  type Wallet,
} from "@/lib/tickets-shared";

// Les tickets d'un membre : deux soldes dans sa fiche (profile).
//  - ticketsBought : achetés ou donnés par l'admin, ils ne disparaissent jamais ;
//  - ticketsPlan   : ceux du forfait, jusqu'à ticketsPlanUntil.
//      Member       → 3 tickets, jusqu'au lundi suivant (heure de Madagascar) ;
//      Class / Pro  → 40 / 100 tickets, jusqu'à la fin des 30 jours de l'abonnement.
// Le forfait est renouvelé « à la demande » : quand on lit le solde après la date de fin
// (pas besoin de tâche planifiée). On dépense d'abord les tickets du forfait (ils disparaissent).

const DAY_MS = 24 * 60 * 60 * 1000;
/** Madagascar : UTC+3, sans heure d'été. */
const MG_OFFSET_MS = 3 * 60 * 60 * 1000;

/** Le début du jour (minuit à Madagascar). */
export function startOfMgDay(now = new Date()): Date {
  const local = new Date(now.getTime() + MG_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - MG_OFFSET_MS);
}

/** Le prochain lundi à minuit (Madagascar). */
function nextMgMonday(now = new Date()): Date {
  const local = new Date(now.getTime() + MG_OFFSET_MS);
  const day = local.getUTCDay(); // 0 = dimanche, 1 = lundi
  const days = (8 - day) % 7 || 7;
  return new Date(startOfMgDay(now).getTime() + days * DAY_MS);
}

const WALLET_SELECT = { ticketsBought: true, ticketsPlan: true, ticketsPlanUntil: true, plan: true, role: true } as const;

type WalletRow = { ticketsBought: number; ticketsPlan: number; ticketsPlanUntil: Date | null; plan: string | null; role: string };

const toWallet = (row: WalletRow): Wallet => ({
  bought: row.ticketsBought,
  plan: row.ticketsPlan,
  planUntil: row.ticketsPlanUntil,
  planId: isPlanId(row.plan) ? row.plan : null,
  total: row.ticketsBought + row.ticketsPlan,
});

/** Le solde d'un membre (null = pas encore de fiche). Renouvelle le forfait s'il est fini. */
export async function getWallet(userId: string): Promise<Wallet | null> {
  const row = await prisma.profile.findUnique({ where: { userId }, select: WALLET_SELECT });
  if (!row) return null;
  const now = new Date();
  if (row.ticketsPlanUntil && row.ticketsPlanUntil > now) return toWallet(row);
  return renewPlanTickets(userId, row, now);
}

/** Le forfait est fini : l'abonnement suivant commence, ou le membre redevient Member (3 tickets / semaine). */
async function renewPlanTickets(userId: string, row: WalletRow, now: Date): Promise<Wallet> {
  const sub = await prisma.subscription.findFirst({
    where: { userId, startsAt: { lte: now }, endsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    select: { plan: true, endsAt: true },
  });
  const plan = sub && isPlanId(sub.plan) ? sub.plan : null;
  const ended = !plan && isPlanId(row.plan);
  const data = plan
    ? { plan, ticketsPlan: PLANS[plan].tickets, ticketsPlanUntil: sub!.endsAt, role: PLANS[plan].role }
    : {
        plan: null,
        ticketsPlan: WEEKLY_FREE_TICKETS,
        ticketsPlanUntil: nextMgMonday(now),
        // L'abonnement est fini : le titre redevient Member (seulement s'il vient de l'abonnement)
        ...(ended && (row.role === "student" || row.role === "pro") ? { role: "member" } : {}),
      };
  // Seulement si personne ne l'a déjà fait entre-temps (deux pages ouvertes en même temps)
  const { count } = await prisma.profile.updateMany({
    where: { userId, ticketsPlanUntil: row.ticketsPlanUntil },
    data,
  });
  if (count === 0) {
    const fresh = await prisma.profile.findUnique({ where: { userId }, select: WALLET_SELECT });
    return toWallet(fresh ?? row);
  }
  if (ended) {
    await notifyMembers(
      [userId],
      {
        kind: "announcement",
        title: `Your ${PLANS[row.plan as PlanId].label} plan has ended`,
        body: `You are a Member again, with ${WEEKLY_FREE_TICKETS} free tickets every Monday. Your bought tickets stay.`,
        link: "/tickets",
      },
      { always: true },
    );
  }
  return toWallet({ ...row, ...data, role: data.role ?? row.role });
}

/**
 * Dépense des tickets (d'abord ceux du forfait). Rend un message d'erreur, ou null si c'est payé.
 * `reason` et `label` vont dans l'historique du membre.
 */
export async function spendTickets(
  userId: string,
  cost: number,
  reason: string,
  options: { refId?: string; label?: string } = {},
): Promise<string | null> {
  if (cost <= 0) return null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const wallet = await getWallet(userId);
    if (!wallet) return "Please finish your profile first.";
    if (wallet.total < cost) {
      return `You need ${formatTickets(cost)}. You have ${formatTickets(wallet.total)}. Get more tickets on the Tickets page.`;
    }
    const fromPlan = Math.min(wallet.plan, cost);
    const fromBought = cost - fromPlan;
    const done = await prisma.$transaction(async (tx) => {
      // Seulement si le solde n'a pas bougé depuis la lecture (sinon on recommence)
      const { count } = await tx.profile.updateMany({
        where: { userId, ticketsPlan: wallet.plan, ticketsBought: wallet.bought, ticketsPlanUntil: wallet.planUntil },
        data: { ticketsPlan: { decrement: fromPlan }, ticketsBought: { decrement: fromBought } },
      });
      if (count === 0) return false;
      await tx.ticketMove.create({
        data: { userId, amount: -cost, reason, refId: options.refId ?? null, label: options.label ?? null },
      });
      return true;
    });
    if (done) return null;
  }
  return "Your tickets could not be used. Please try again.";
}

/** Ajoute des tickets qui ne disparaissent pas (achat validé, cadeau de l'admin, remboursement). */
export async function addTickets(
  userId: string,
  amount: number,
  reason: "buy" | "admin" | "refund",
  options: { refId?: string; label?: string } = {},
): Promise<void> {
  if (amount <= 0) return;
  await prisma.$transaction([
    prisma.profile.update({ where: { userId }, data: { ticketsBought: { increment: amount } } }),
    prisma.ticketMove.create({
      data: { userId, amount, reason, refId: options.refId ?? null, label: options.label ?? null },
    }),
  ]);
}

/** Combien de fois aujourd'hui (heure de Madagascar) le membre a dépensé pour ces raisons. */
export async function countSpentToday(userId: string, reasons: string[]): Promise<number> {
  return prisma.ticketMove.count({
    where: { userId, reason: { in: reasons }, amount: { lt: 0 }, createdAt: { gte: startOfMgDay() } },
  });
}

/**
 * Ajoute 30 jours d'abonnement. Pendant un abonnement en cours, le nouveau commence à sa fin.
 * Sinon il commence tout de suite : les tickets de la semaine sont remplacés par ceux de l'abonnement.
 */
export async function addSubscription(
  userId: string,
  plan: PlanId,
  options: { yearly: boolean; source: "payment" | "admin"; orderId?: string },
): Promise<{ startsAt: Date; endsAt: Date }> {
  const now = new Date();
  const last = await prisma.subscription.findFirst({
    where: { userId, endsAt: { gt: now } },
    orderBy: { endsAt: "desc" },
    select: { endsAt: true },
  });
  const startsAt = last ? last.endsAt : now;
  const endsAt = new Date(startsAt.getTime() + PLAN_DAYS * DAY_MS);
  await prisma.subscription.create({
    data: { userId, plan, yearly: options.yearly, startsAt, endsAt, source: options.source, orderId: options.orderId ?? null },
  });
  if (!last) {
    // Commence maintenant : on finit le forfait actuel, et on le renouvelle (→ l'abonnement)
    await prisma.profile.update({ where: { userId }, data: { ticketsPlanUntil: now } });
    await getWallet(userId);
    await notifyMembers(
      [userId],
      {
        kind: "announcement",
        title: `You are now a ${PLANS[plan].label}`,
        body: `${formatTickets(PLANS[plan].tickets)} for 30 days. Enjoy!`,
        link: "/tickets",
      },
      { always: true },
    );
  }
  return { startsAt, endsAt };
}

/** Les abonnements en cours et à venir d'un membre (upcoming = déjà payé, commence plus tard). */
export async function listCurrentSubscriptions(userId: string) {
  const now = new Date();
  const rows = await prisma.subscription.findMany({
    where: { userId, endsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    select: { id: true, plan: true, yearly: true, startsAt: true, endsAt: true, source: true },
  });
  return rows.map((row) => ({ ...row, upcoming: row.startsAt > now }));
}

/** L'historique des tickets d'un membre (les plus récents). */
export async function listTicketMoves(userId: string, take = 30) {
  return prisma.ticketMove.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, amount: true, reason: true, label: true, createdAt: true },
  });
}

// ---------------------------------------------------------------------
// Les achats (pack de tickets ou mois d'abonnement) payés par MVola / Orange Money
// ---------------------------------------------------------------------

export type OrderInput =
  | { kind: "pack"; tickets: number }
  | { kind: PlanId; yearly: boolean };

/** Le membre envoie son paiement. Rend un message d'erreur, ou null si c'est bon. */
export async function createTicketOrder(
  user: { id: string; name: string },
  input: OrderInput,
  payment: { method: PayMethod; ref: string; proofId: string | null },
): Promise<string | null> {
  const ref = payment.ref.trim().slice(0, 60);
  const proofId = payment.proofId && (await isOwnProof(payment.proofId, user.id)) ? payment.proofId : null;
  if (ref.length < 4 && !proofId) return "Give the payment reference or a screenshot of the payment.";

  let data: { kind: string; tickets: number | null; yearly: boolean; amount: number };
  if (input.kind === "pack") {
    if (!isTicketPack(input.tickets)) return "This pack does not exist.";
    data = { kind: "pack", tickets: input.tickets, yearly: false, amount: input.tickets * TICKET_PRICE };
  } else if (isPlanId(input.kind)) {
    data = { kind: input.kind, tickets: null, yearly: input.yearly === true, amount: planPrice(input.kind, input.yearly === true) };
  } else {
    return "This offer does not exist.";
  }

  const waiting = await prisma.ticketOrder.count({ where: { userId: user.id, status: "pending" } });
  if (waiting >= 3) return "You already have 3 payments waiting for the admin. Please wait for the check.";

  const order = await prisma.ticketOrder.create({
    data: { userId: user.id, ...data, paymentMethod: payment.method, paymentRef: ref || null, paymentProofId: proofId },
  });
  await notifyAdmin({
    kind: "payment",
    title: `Tickets payment · ${orderLabel(order)}`,
    body: `${user.name} · ${formatAriary(order.amount)} · ${PAY_METHOD_NAMES[payment.method]}${ref ? ` · ref ${ref}` : " · screenshot"}`,
    link: "/admin/payments",
  });
  return null;
}

/** Les achats d'un membre (en attente et validés). */
export async function listMyTicketOrders(userId: string, take = 10) {
  const rows = await prisma.ticketOrder.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, kind: true, tickets: true, yearly: true, amount: true, status: true, createdAt: true },
  });
  return rows.map((row) => ({ ...row, label: orderLabel(row) }));
}

export type TicketOrderRow = {
  id: string;
  label: string;
  amount: number;
  paymentMethod: PayMethod;
  paymentRef: string | null;
  paymentProofId: string | null;
  status: "pending" | "paid";
  createdAt: Date;
  member: { id: string; name: string; hasPhoto: boolean };
};

/** Les achats de tickets pour l'admin (les plus récents). */
export async function listTicketOrders(take = 80): Promise<TicketOrderRow[]> {
  const rows = await prisma.ticketOrder.findMany({
    orderBy: { createdAt: "desc" },
    take,
    include: {
      user: { select: { id: true, name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } },
    },
  });
  return rows.map((row) => {
    const profile = row.user.profile;
    return {
      id: row.id,
      label: orderLabel(row),
      amount: row.amount,
      paymentMethod: asPayMethod(row.paymentMethod),
      paymentRef: row.paymentRef,
      paymentProofId: row.paymentProofId,
      status: row.status === "paid" ? "paid" : "pending",
      createdAt: row.createdAt,
      member: {
        id: row.user.id,
        name: profile ? `${profile.firstName} ${profile.lastName}`.trim() : row.user.name,
        hasPhoto: Boolean(profile?.photoType),
      },
    };
  });
}

/** L'admin valide un achat : les tickets ou l'abonnement sont donnés, le membre est prévenu. */
export async function confirmTicketOrder(id: string): Promise<void> {
  // pending → paid une seule fois, même si l'admin clique deux fois
  const { count } = await prisma.ticketOrder.updateMany({
    where: { id, status: "pending" },
    data: { status: "paid", decidedAt: new Date() },
  });
  if (count === 0) return;
  const order = await prisma.ticketOrder.findUnique({ where: { id } });
  if (!order) return;
  const profile = await prisma.profile.findUnique({ where: { userId: order.userId }, select: { userId: true } });
  if (!profile) return;

  if (isPlanId(order.kind)) {
    const { startsAt } = await addSubscription(order.userId, order.kind, { yearly: order.yearly, source: "payment", orderId: order.id });
    // Un abonnement qui commence plus tard : on le dit au membre (sinon addSubscription l'a déjà prévenu)
    if (startsAt.getTime() > Date.now() + 60 * 1000) {
      const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Indian/Antananarivo" }).format(startsAt);
      await notifyMembers(
        [order.userId],
        { kind: "announcement", title: `Payment confirmed · ${orderLabel(order)}`, body: `Your next month starts on ${day}, right after the current one.`, link: "/tickets" },
        { always: true },
      );
    }
  } else {
    const tickets = order.tickets ?? 0;
    await addTickets(order.userId, tickets, "buy", { refId: order.id, label: `Bought ${formatTickets(tickets)}` });
    await notifyMembers(
      [order.userId],
      { kind: "announcement", title: `Payment confirmed · ${formatTickets(tickets)} added`, body: "Your bought tickets never expire.", link: "/tickets" },
      { always: true },
    );
  }
}

/** L'admin supprime un achat qu'il n'a pas trouvé (seulement s'il n'est pas encore validé). Le membre est prévenu. */
export async function deleteTicketOrder(id: string): Promise<void> {
  const order = await prisma.ticketOrder.findUnique({ where: { id }, select: { userId: true, status: true, kind: true, tickets: true, yearly: true } });
  if (!order || order.status !== "pending") return;
  const { count } = await prisma.ticketOrder.deleteMany({ where: { id, status: "pending" } });
  if (count === 0) return;
  await notifyMembers(
    [order.userId],
    {
      kind: "announcement",
      title: `Payment not found · ${orderLabel(order)}`,
      body: "The admin could not find your payment. Check the reference and send it again.",
      link: "/tickets",
    },
    { always: true },
  );
}

/** L'admin donne des tickets (ils ne disparaissent pas). Le membre est prévenu. */
export async function giveTickets(userId: string, amount: number): Promise<string | null> {
  const n = Math.round(amount);
  if (!Number.isFinite(n) || n < 1 || n > 1000) return "Choose a number between 1 and 1000.";
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { userId: true } });
  if (!profile) return "This member has not finished the profile yet.";
  await addTickets(userId, n, "admin", { label: `Gift from the admin` });
  await notifyMembers(
    [userId],
    { kind: "announcement", title: `The admin gave you ${formatTickets(n)}`, body: "These tickets never expire.", link: "/tickets" },
    { always: true },
  );
  return null;
}

/** L'admin donne 30 jours d'abonnement (Class / Pro), sans paiement. */
export async function giveSubscription(userId: string, plan: PlanId): Promise<string | null> {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { userId: true } });
  if (!profile) return "This member has not finished the profile yet.";
  const { startsAt } = await addSubscription(userId, plan, { yearly: false, source: "admin" });
  if (startsAt.getTime() > Date.now() + 60 * 1000) {
    await notifyMembers(
      [userId],
      { kind: "announcement", title: `The admin gave you 1 month of ${PLANS[plan].label}`, body: "It starts right after your current plan.", link: "/tickets" },
      { always: true },
    );
  }
  return null;
}
