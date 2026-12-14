"use server";

import { redirect } from "next/navigation";
import { privateModeFor } from "@/lib/private-rooms";
import { readRoomForm } from "@/lib/room-form";
import { cancelScheduledRoom, createRoom, deleteRoomByHost, findSameRecentRoom, setRoomRsvp, startScheduledRoomNow } from "@/lib/rooms";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/session";
import { payRoomCreate, refundRoomCreate } from "@/lib/ticket-rules";

export type CreateRoomState = { error: string | null };

/** Formulaire "Create a room" : vérifie les choix, crée la salle puis y entre directement. */
export async function createRoomAction(
  _prevState: CreateRoomState,
  formData: FormData,
): Promise<CreateRoomState> {
  const user = await requireMember();

  const input = await readRoomForm(formData);
  if (typeof input === "string") return { error: input };

  // Programmer pour plus tard ? (au moins 5 minutes après maintenant, au plus 30 jours)
  const rawWhen = String(formData.get("scheduledFor") ?? "").trim();
  let scheduledFor: Date | null = null;
  if (rawWhen) {
    const when = new Date(rawWhen);
    if (Number.isNaN(when.getTime())) return { error: "Please choose a valid date and time." };
    if (when.getTime() < Date.now() + 4 * 60 * 1000) return { error: "Choose a time at least 5 minutes from now." };
    if (when.getTime() > Date.now() + 30 * 24 * 60 * 60 * 1000) return { error: "You can schedule a room up to 30 days ahead." };
    if (input.isPrivate) return { error: "Private rooms can't be scheduled yet. Choose Public to schedule." };
    scheduledFor = when;
  }

  if (input.isPrivate && (await privateModeFor(user.id)) === "locked") {
    return { error: "Please finish your profile before opening a private room." };
  }
  // Pas de paiement MVola pour une salle : elle coûte 1 ticket (Class, Pro, Leader, Coach)
  input.paymentMethod = null;
  input.paymentRef = null;
  input.paymentProofId = null;
  input.paymentAmount = null;

  // Demande envoyée deux fois (réseau coupé au milieu) : la salle existe déjà, on ne paie pas encore
  let roomId = await findSameRecentRoom(user.id, input, scheduledFor);
  if (!roomId) {
    const label = input.topic ?? "New room";
    const unpaid = await payRoomCreate(user.id, label);
    if (unpaid) return { error: unpaid };
    try {
      roomId = (await createRoom(user.id, input, false, scheduledFor)).id;
    } catch (error) {
      console.error("[createRoomAction]", error);
      await refundRoomCreate(user.id, label);
      return { error: "Could not create the room. Is the video server running?" };
    }
  }

  // Programmée : retour à la liste (la salle s'ouvrira à l'heure) ; sinon on y entre.
  redirect(scheduledFor ? `/rooms?scheduled=${roomId}#scheduled-${roomId}` : `/room/${roomId}`);
}

/**
 * « Participate » (après la fenêtre de confirmation : 1 ticket) / « Cancel » (le ticket revient)
 * sur une salle programmée. Rend un message d'erreur, ou null.
 */
export async function rsvpRoomAction(roomId: string, going: boolean): Promise<string | null> {
  const user = await requireMember();
  if (typeof roomId !== "string") return "Room not found.";
  const problem = await setRoomRsvp(roomId, user.id, Boolean(going));
  revalidatePath("/rooms");
  revalidatePath("/home");
  return problem;
}

/** Bouton "Delete" de l hôte : ferme la salle (tout le monde sort) et la supprime. */
export async function deleteRoomAction(roomId: string): Promise<void> {
  const user = await requireMember();
  await deleteRoomByHost(user.id, roomId);
}

/** L'hôte annule sa salle programmée. */
export async function cancelScheduledRoomAction(roomId: string): Promise<void> {
  const user = await requireMember();
  if (typeof roomId !== "string") return;
  await cancelScheduledRoom(roomId, user.id);
  revalidatePath("/rooms");
  revalidatePath("/home");
}

/** L'hôte commence sa salle programmée maintenant, puis y entre. */
export async function startScheduledRoomNowAction(roomId: string): Promise<{ error: string } | void> {
  const user = await requireMember();
  if (typeof roomId !== "string") return { error: "Room not found." };
  let ok = false;
  try {
    ok = await startScheduledRoomNow(roomId, user.id);
  } catch (error) {
    console.error("[startScheduledRoomNow]", error);
    return { error: "Could not open the room. Is the video server running?" };
  }
  if (!ok) return { error: "This room can't be started." };
  redirect(`/room/${roomId}`);
}
