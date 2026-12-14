import "server-only";
import { prisma } from "@/lib/prisma";
import {
  formatTickets,
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  TICKET_COSTS,
} from "@/lib/tickets-shared";
import { addTickets, countSpentToday, getWallet, spendTickets, startOfMgDay } from "@/lib/tickets";

// Ce que coûtent les activités, et qui a le droit (étape 2 des tickets) :
//  - entrer dans une salle publique : 1 ticket (une seule fois par salle) ; Member : 2 salles par jour ;
//    salle programmée : le ticket est pris dès « Participate », rendu si on annule avant le début ou si l'hôte annule ;
//  - créer une salle (publique ou privée) : 1 ticket ; un simple Member ne peut pas (Class, Pro, Leader, Coach oui) ;
//  - appeler (au hasard ou un membre choisi) : 1 ticket pour celui qui appelle, quand l'appel commence vraiment ;
//    Member : 1 appel par jour ; la personne appelée ne paie rien ;
//  - événement payant : 3 tickets à l'inscription, rendus si on se désinscrit avant le direct.
// Avant chaque dépense, le membre confirme dans la fenêtre « Use your tickets » (TicketConfirmDialog).
// Les leçons ne se paient pas en tickets (paiement MVola / Orange Money comme avant).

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

/** Peut-il créer une salle ? (Member seul : non.) */
export async function canCreateRooms(userId: string): Promise<boolean> {
  const { subscribed, staff } = await memberRights(userId);
  return subscribed || staff;
}

/** Créer une salle : vérifie le droit et paie 1 ticket. Rend une erreur, ou null. */
export async function payRoomCreate(userId: string, label: string): Promise<string | null> {
  const { wallet, subscribed, staff } = await memberRights(userId);
  if (!subscribed && !staff) return `Members can't create rooms. Get Class Member or Pro Member on the Tickets page.`;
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
