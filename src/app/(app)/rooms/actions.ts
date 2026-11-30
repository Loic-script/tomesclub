"use server";

import { redirect } from "next/navigation";
import { isOwnProof } from "@/lib/payment-proofs";
import { privateRoomPayment } from "@/lib/private-room-payment";
import { privateModeFor } from "@/lib/private-rooms";
import { readRoomForm } from "@/lib/room-form";
import { cancelScheduledRoom, createRoom, deleteRoomByHost, setRoomRsvp, startScheduledRoomNow } from "@/lib/rooms";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/session";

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

  // Salle privée : verrouillée pour un simple membre ; Leader / Teacher → l'admin doit accepter.
  if (input.isPrivate && (await privateModeFor(user.id)) === "locked") {
    return { error: "Please finish your profile before opening a private room." };
  }
  if (input.isPrivate) {
    // Une capture qui n'est pas la sienne ne compte pas.
    if (input.paymentProofId && !(await isOwnProof(input.paymentProofId, user.id))) input.paymentProofId = null;
    const hasRef = Boolean(input.paymentRef && input.paymentRef.length >= 4);
    if (!hasRef && !input.paymentProofId) {
      return { error: "Please pay with MVola, then give the reference or a screenshot of the payment." };
    }
    input.paymentAmount = privateRoomPayment().price;
  }

  let roomId: string;
  try {
    const room = await createRoom(user.id, input, input.isPrivate, scheduledFor);
    roomId = room.id;
  } catch (error) {
    console.error("[createRoomAction]", error);
    return { error: "Could not create the room. Is the video server running?" };
  }

  // Programmée : retour à la liste (la salle s'ouvrira à l'heure) ; sinon on y entre.
  redirect(scheduledFor ? `/rooms?scheduled=${roomId}#scheduled-${roomId}` : `/room/${roomId}`);
}

/** « Participate » / « Not going » sur une salle programmée. */
export async function rsvpRoomAction(roomId: string, going: boolean): Promise<void> {
  const user = await requireMember();
  if (typeof roomId !== "string") return;
  await setRoomRsvp(roomId, user.id, Boolean(going));
  revalidatePath("/rooms");
  revalidatePath("/home");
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
