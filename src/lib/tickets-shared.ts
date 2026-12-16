// Les règles des tickets et des abonnements (utilisable côté serveur et navigateur).
// 1 ticket = 1 500 Ar. Les tickets achetés ne disparaissent jamais.
// Member : 3 tickets gratuits chaque lundi. Class Member : 40 tickets / 30 jours. Pro Member : 100 tickets / 30 jours.
// Les tickets du forfait (gratuits ou abonnement) disparaissent à la fin de la semaine ou des 30 jours.

/** Le prix d'un ticket (Ariary). */
export const TICKET_PRICE = 1500;

/** Les packs de tickets à acheter. */
export const TICKET_PACKS = [5, 10, 20] as const;
export type TicketPack = (typeof TICKET_PACKS)[number];
export const isTicketPack = (value: unknown): value is TicketPack => TICKET_PACKS.includes(value as TicketPack);

/** Member : les tickets gratuits donnés chaque lundi. */
export const WEEKLY_FREE_TICKETS = 3;

/** La durée d'un abonnement (jours). */
export const PLAN_DAYS = 30;

/** Les abonnements (profile.plan en base). */
export const PLANS = {
  class: { id: "class", label: "Class Member", tickets: 40, monthly: 40000, yearly: 30000 },
  pro: { id: "pro", label: "Pro Member", tickets: 100, monthly: 100000, yearly: 75000 },
} as const;
export type PlanId = keyof typeof PLANS;
export const isPlanId = (value: unknown): value is PlanId => value === "class" || value === "pro";

/** L'abonnement encore valable (sa date de fin n'est pas passée), sinon null = Member. */
export function activePlan(plan: string | null | undefined, until: Date | null | undefined, now = new Date()): PlanId | null {
  return isPlanId(plan) && until && until > now ? plan : null;
}

/** Le prix d'un mois d'abonnement (tarif réduit = engagement 1 an, payé chaque mois). */
export const planPrice = (plan: PlanId, yearly: boolean): number => (yearly ? PLANS[plan].yearly : PLANS[plan].monthly);

/** Ce que coûtent les activités (en tickets). */
export const TICKET_COSTS = {
  roomJoin: 1,
  roomCreate: 1,
  call: 1,
  event: 3,
  coaching: 10,
  workshop: 5,
  businessEnglish: 5,
  /** Ouvrir un module de leçon que l'abonnement n'ouvre pas */
  lessonModule: 5,
} as const;

/** Member : rejoindre une salle publique 2 fois par jour, appeler 1 fois par jour. */
export const MEMBER_DAILY_ROOM_JOINS = 2;
export const MEMBER_DAILY_CALLS = 1;
/** Member : créer 1 salle par semaine (du lundi au dimanche). */
export const MEMBER_WEEKLY_ROOM_CREATES = 1;

/** Ex : 1 -> "1 ticket", 5 -> "5 tickets" */
export const formatTickets = (n: number): string => `${n} ticket${Math.abs(n) === 1 ? "" : "s"}`;

/** Le solde d'un membre : les deux sortes de tickets, et leur total (le seul nombre affiché partout). */
export type Wallet = {
  /** Tickets achetés : ne disparaissent jamais */
  bought: number;
  /** Tickets du forfait (gratuits de la semaine, ou de l'abonnement) */
  plan: number;
  /** Quand les tickets du forfait disparaissent */
  planUntil: Date | null;
  /** L'abonnement en cours (null = Member) */
  planId: PlanId | null;
  total: number;
};

/** Une commande (pack ou abonnement), en texte : « 10 tickets », « Pro Member · 1 month (1-year plan) ». */
export function orderLabel(order: { kind: string; tickets: number | null; yearly: boolean }): string {
  if (isPlanId(order.kind)) return `${PLANS[order.kind].label} · 1 month${order.yearly ? " (1-year plan)" : ""}`;
  return formatTickets(order.tickets ?? 0);
}
