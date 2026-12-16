import "server-only";
import { prisma } from "@/lib/prisma";
import {
  formatTickets,
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  MEMBER_WEEKLY_ROOM_CREATES,
  TICKET_COSTS,
} from "@/lib/tickets-shared";
import { findPack } from "@/lib/lessons-shared";
import { addTickets, countSpentToday, getWallet, spendTickets, startOfMgDay, startOfMgWeek } from "@/lib/tickets";

// Ce que coûtent les activités, et qui a le droit (étape 2 des tickets) :
//  - entrer dans une salle publique : 1 ticket (une seule fois par salle) ; Member : 2 salles par jour ;
//    salle programmée : le ticket est pris dès « Participate », rendu si on annule avant le début ou si l'hôte annule ;
//  - créer une salle (publique ou privée) : 1 ticket ; un simple Member : 1 salle par semaine (Class, Pro, Leader, Coach : sans limite) ;
//  - appeler (au hasard ou un membre choisi) : 1 ticket pour celui qui appelle, quand l'appel commence vraiment ;
//    Member : 1 appel par jour ; la personne appelée ne paie rien ;
//  - événement payant : 3 tickets à l'inscription, rendus si on se désinscrit avant le direct.
// Avant chaque dépense, le membre confirme dans la fenêtre « Use your tickets » (TicketConfirmDialog).
//  - leçons : l'abonnement ouvre des niveaux ; un module qu'il n'ouvre pas s'achète 5 tickets (pour toujours).

/** Abonné (Class / Pro), et rôle Leader / Coach. */
async function memberRights(userId: string) {
  const [wallet, profile] = await Promise.all([
    getWallet(userId),
    prisma.profile.findUnique({ where: { userId }, select: { role: true } }),
  ]);
  const staff = profile?.role === "leader" || profile?.role === "teacher";
  return { wallet, subscribed: Boolean(wallet?.planId), staff };
}

/** Déjà payé pour cette chose, et pas remboursé (ex : la même salle après un rechargement de la page) ? */
async function alreadyPaid(userId: string, reason: string, refId: string): Promise<boolean> {
  const [paid, refunded] = await Promise.all([
    prisma.ticketMove.count({ where: { userId, reason, refId, amount: { lt: 0 } } }),
    prisma.ticketMove.count({ where: { userId, reason: "refund", refId } }),
  ]);
  return paid > refunded;
}

/** Pas assez de tickets ? Le message à montrer, sinon null. */
function missing(total: number, cost: number): string | null {
  if (total >= cost) return null;
  return `You need ${formatTickets(cost)}. You have ${formatTickets(total)}. Get more tickets on the Tickets page.`;
}

/* ---------- Salles ---------- */

/** Les salles créées cette semaine (une salle qui n'a pas pu s'ouvrir, donc remboursée, ne compte pas). */
async function roomCreatesThisWeek(userId: string): Promise<number> {
  const since = startOfMgWeek();
  const [made, refunded] = await Promise.all([
    prisma.ticketMove.count({ where: { userId, reason: "room-create", amount: { lt: 0 }, createdAt: { gte: since } } }),
    prisma.ticketMove.count({ where: { userId, reason: "refund", label: { startsWith: "Room not opened" }, createdAt: { gte: since } } }),
  ]);
  return Math.max(0, made - refunded);
}

/**
 * Peut-il créer une salle maintenant ? Class, Pro, Leader, Coach : toujours.
 * Member : 1 salle par semaine. `weekly` = il est Member (la limite s'applique à lui).
 */
export async function roomCreateRights(userId: string): Promise<{ allowed: boolean; weekly: boolean }> {
  const { subscribed, staff } = await memberRights(userId);
  if (subscribed || staff) return { allowed: true, weekly: false };
  return { allowed: (await roomCreatesThisWeek(userId)) < MEMBER_WEEKLY_ROOM_CREATES, weekly: true };
}

/** Créer une salle : vérifie le droit et paie 1 ticket. Rend une erreur, ou null. */
export async function payRoomCreate(userId: string, label: string): Promise<string | null> {
  const { wallet } = await memberRights(userId);
  if (!(await roomCreateRights(userId)).allowed) {
    return `Members can create ${MEMBER_WEEKLY_ROOM_CREATES} room a week. Come back on Monday, or get Class Member or Pro Member on the Tickets page.`;
  }
  const lack = missing(wallet?.total ?? 0, TICKET_COSTS.roomCreate);
  if (lack) return lack;
  return spendTickets(userId, TICKET_COSTS.roomCreate, "room-create", { label: `Room created · ${label}` });
}

/** La salle n'a pas pu s'ouvrir : on rend le ticket. */
export async function refundRoomCreate(userId: string, label: string): Promise<void> {
  await addTickets(userId, TICKET_COSTS.roomCreate, "refund", { label: `Room not opened · ${label}` });
}

/**
 * Entrer dans une salle publique, SANS payer : déjà payée ? sinon, ce qui bloque (ou null) et mon solde.
 * (La page de la salle s'en sert pour montrer la fenêtre « Join this room? » avant de payer.)
 */
export async function roomJoinCheck(
  userId: string,
  roomId: string,
): Promise<{ paid: boolean; problem: string | null; balance: number }> {
  const [paid, { wallet, subscribed }] = await Promise.all([alreadyPaid(userId, "room-join", roomId), memberRights(userId)]);
  const balance = wallet?.total ?? 0;
  if (paid) return { paid: true, problem: null, balance };
  if (!subscribed && (await roomJoinsToday(userId)) >= MEMBER_DAILY_ROOM_JOINS) {
    return {
      paid: false,
      problem: `Members can join ${MEMBER_DAILY_ROOM_JOINS} rooms a day. Come back tomorrow, or get Class Member or Pro Member on the Tickets page.`,
      balance,
    };
  }
  return { paid: false, problem: missing(balance, TICKET_COSTS.roomJoin), balance };
}

/**
 * Entrer dans une salle publique (pas l'hôte) : 1 ticket, une seule fois par salle. Rend une erreur, ou null.
 * Salle programmée : payé dès « Participate » ; à l'heure, on entre sans repayer.
 */
export async function payRoomJoin(userId: string, roomId: string, label: string): Promise<string | null> {
  const check = await roomJoinCheck(userId, roomId);
  if (check.paid) return null;
  if (check.problem) return check.problem;
  return spendTickets(userId, TICKET_COSTS.roomJoin, "room-join", { refId: roomId, label: `Room · ${label}` });
}

/** Salle programmée : il ne participe plus, ou l'hôte a annulé. Le ticket revient (true = il avait payé). */
export async function refundRoomJoin(userId: string, roomId: string, label: string): Promise<boolean> {
  if (!(await alreadyPaid(userId, "room-join", roomId))) return false;
  await addTickets(userId, TICKET_COSTS.roomJoin, "refund", { refId: roomId, label: `Room cancelled · ${label}` });
  return true;
}

/** Parmi ces salles, celles que ce membre a déjà payées (et pas remboursées). */
export async function paidRooms(userId: string, roomIds: string[]): Promise<Set<string>> {
  if (roomIds.length === 0) return new Set();
  const moves = await prisma.ticketMove.groupBy({
    by: ["refId"],
    where: { userId, refId: { in: roomIds }, reason: { in: ["room-join", "refund"] } },
    _sum: { amount: true },
  });
  return new Set(moves.flatMap((move) => (move.refId && (move._sum.amount ?? 0) < 0 ? [move.refId] : [])));
}

/** Les salles payées aujourd'hui (une participation annulée, donc remboursée, ne compte pas). */
async function roomJoinsToday(userId: string): Promise<number> {
  const joins = await prisma.ticketMove.findMany({
    where: { userId, reason: "room-join", amount: { lt: 0 }, createdAt: { gte: startOfMgDay() } },
    select: { refId: true },
  });
  return (await paidRooms(userId, joins.flatMap((join) => join.refId ?? []))).size;
}

/* ---------- Leçons ---------- */

/** La clé d'un module acheté : « A1:3 ». */
const moduleKey = (packId: string, n: number) => `${packId}:${n}`;

/** Les modules achetés en tickets par ce membre (ex : « A1:3 »). */
export async function boughtModules(userId: string): Promise<Set<string>> {
  const moves = await prisma.ticketMove.findMany({
    where: { userId, reason: "lesson-module", amount: { lt: 0 } },
    select: { refId: true },
  });
  return new Set(moves.flatMap((move) => move.refId ?? []));
}

/** Acheter un module (5 tickets). Déjà acheté : rien à payer. Rend une erreur, ou null. */
export async function payLessonModule(userId: string, packId: string, n: number): Promise<string | null> {
  const pack = findPack(packId);
  const lesson = pack?.modules.find((m) => m.n === n);
  if (!pack || !lesson) return "This lesson does not exist.";
  const key = moduleKey(pack.id, n);
  if (await alreadyPaid(userId, "lesson-module", key)) return null;
  const { wallet } = await memberRights(userId);
  const lack = missing(wallet?.total ?? 0, TICKET_COSTS.lessonModule);
  if (lack) return lack;
  return spendTickets(userId, TICKET_COSTS.lessonModule, "lesson-module", { refId: key, label: `Lesson · ${pack.label} Module ${n} · ${lesson.title}` });
}

/* ---------- Appels ---------- */

/** Avant d'appeler : assez de tickets, et (Member) pas encore son appel du jour. Rend une erreur, ou null. */
export async function checkCanCall(userId: string): Promise<string | null> {
  const { wallet, subscribed } = await memberRights(userId);
  if (!subscribed && (await countSpentToday(userId, ["call"])) >= MEMBER_DAILY_CALLS) {
    return `Members can make ${MEMBER_DAILY_CALLS} call a day. Come back tomorrow, or get Class Member or Pro Member on the Tickets page.`;
  }
  return missing(wallet?.total ?? 0, TICKET_COSTS.call);
}

/** L'appel commence vraiment (les deux sont là) : celui qui a appelé paie 1 ticket. */
export async function payCall(callerId: string, callId: string): Promise<void> {
  if (await alreadyPaid(callerId, "call", callId)) return;
  const error = await spendTickets(callerId, TICKET_COSTS.call, "call", { refId: callId, label: "Call" });
  if (error) console.warn("[payCall]", callId, error);
}

/* ---------- Événements ---------- */

/** S'inscrire à un événement payant : 3 tickets. Rend une erreur, ou null. */
export async function payEvent(userId: string, eventId: string, title: string): Promise<string | null> {
  if (await alreadyPaid(userId, "event", eventId)) return null;
  const wallet = await getWallet(userId);
  const lack = missing(wallet?.total ?? 0, TICKET_COSTS.event);
  if (lack) return lack;
  return spendTickets(userId, TICKET_COSTS.event, "event", { refId: eventId, label: `Event · ${title}` });
}

/** Désinscription avant le direct : les tickets payés pour cet événement reviennent (une seule fois). */
export async function refundEvent(userId: string, eventId: string, title: string): Promise<void> {
  if (!(await alreadyPaid(userId, "event", eventId))) return;
  await addTickets(userId, TICKET_COSTS.event, "refund", { refId: eventId, label: `Event cancelled · ${title}` });
}
