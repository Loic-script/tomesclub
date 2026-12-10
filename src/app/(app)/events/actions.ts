"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { CreateEventState } from "@/app/admin/events/actions";
import { endEventLive, startEventLive } from "@/lib/event-live";
import { readEventForm } from "@/lib/event-form";
import { setEventRegistration } from "@/lib/event-responses";
import { canProposeEvents, isEventHost, proposeEvent } from "@/lib/member-events";
import { prisma } from "@/lib/prisma";
import { requireMember } from "@/lib/session";
import { payEvent, refundEvent } from "@/lib/ticket-rules";

/**
 * Bouton "Register" : s'inscrire (on = true) ou se désinscrire.
 * Événement payant : 3 tickets, rendus si on se désinscrit avant le direct.
 * Rend un message d'erreur, ou null si tout va bien.
 */
export async function registerToEvent(eventId: string, on: boolean): Promise<string | null> {
  const user = await requireMember();
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { isPaid: true, title: true, liveStartedAt: true },
  });
  if (!event) return "This event does not exist anymore.";

  if (on !== true) {
    await setEventRegistration(user.id, eventId, false);
    if (event.isPaid && !event.liveStartedAt) await refundEvent(user.id, eventId, event.title);
    return null;
  }

  if (!event.isPaid) {
    await setEventRegistration(user.id, eventId, true);
    return null;
  }

  const unpaid = await payEvent(user.id, eventId, event.title);
  if (unpaid) return unpaid;
  const done = await setEventRegistration(user.id, eventId, true, { method: "tickets", ref: null, proofId: null });
  // L'événement n'accepte plus d'inscriptions : on rend les tickets
  if (!done) await refundEvent(user.id, eventId, event.title);
  return done ? null : "This event is not open for registration.";
}

/** "Propose an event" (Leader / Teacher) : gratuit, l'admin doit l'accepter. */
export async function proposeEventAction(_state: CreateEventState, formData: FormData): Promise<CreateEventState> {
  const user = await requireMember();
  if (!(await canProposeEvents(user.id))) return { error: "Only Leaders and Coaches can propose an event." };
  formData.set("kind", "event");
  const input = await readEventForm(formData);
  if (typeof input === "string") return { error: input };
  const eventId = await proposeEvent(user.id, `${user.firstName}`, input);
  refresh();
  return { error: null, eventId };
}

/** L'organisateur lance le direct de son événement (publié). */
export async function startMyEventAction(eventId: string): Promise<void> {
  const user = await requireMember();
  if (!(await isEventHost(eventId, user.id))) return;
  await startEventLive(eventId);
  redirect(`/live/${eventId}`);
}

/** L'organisateur termine le direct (tout le monde sort). */
export async function endMyEventAction(eventId: string): Promise<void> {
  const user = await requireMember();
  if (!(await isEventHost(eventId, user.id))) return;
  await endEventLive(eventId);
  refresh();
}
