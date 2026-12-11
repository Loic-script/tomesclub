"use server";

import { isAdmin } from "@/lib/admin";
import { closeRoom, getRoom, listRoomPeople, roomIsOver } from "@/lib/rooms";
import { requireMember } from "@/lib/session";
import { payRoomJoin } from "@/lib/ticket-rules";

/**
 * Le bouton « Join the room » de la fenêtre de confirmation : c'est ici (et seulement ici)
 * que le ticket d'entrée est retiré. Rend un message d'erreur, ou null.
 */
export async function joinRoomAction(roomId: string): Promise<string | null> {
  const user = await requireMember();
  const room = await getRoom(roomId);
  if (!room || roomIsOver(room)) return "This room is closed.";
  // L'hôte et les salles privées : rien à payer
  if (room.isPrivate || room.createdById === user.id) return null;
  // Salle pleine : on ne fait pas payer pour rien
  if (room.maxParticipants !== null) {
    const people = await listRoomPeople(room.id);
    if (people && people.length >= room.maxParticipants && !people.includes(user.id)) return "This room is full.";
  }
  return payRoomJoin(user.id, room.id, room.topic ?? room.name);
}

/**
 * Appelée par le navigateur quand le compte à rebours arrive à 0.
 * Le serveur vérifie lui-même que le temps est bien fini, puis ferme la salle
 * (tout le monde sort) et la supprime.
 */
export async function endRoomIfOver(roomId: string): Promise<void> {
  if (!(await isAdmin())) await requireMember();
  const room = await getRoom(roomId);
  if (!room || !roomIsOver(room)) return;
  await closeRoom(room.id);
}
