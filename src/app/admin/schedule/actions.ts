"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { adminCancelBooking, createCoach, setDayOpen, setHoursOpen, updateCoach } from "@/lib/schedule";

/** Ouvrir ou fermer des heures du coach, un jour donné (pour toutes les formules). */
export async function setHoursOpenAction(coachId: string, day: string, times: string[], open: boolean): Promise<void> {
  await requireAdmin();
  await setHoursOpen(String(coachId), String(day), Array.isArray(times) ? times.map(String).slice(0, 12) : [], open === true);
  refresh();
}

/** Ouvrir ou fermer toute une journée du coach. */
export async function setDayOpenAction(coachId: string, day: string, open: boolean): Promise<void> {
  await requireAdmin();
  await setDayOpen(String(coachId), String(day), open === true);
  refresh();
}

/** Annuler une réservation : la case redevient libre. */
export async function cancelBookingAction(id: string): Promise<void> {
  await requireAdmin();
  await adminCancelBooking(String(id));
  refresh();
}

/** Ajouter un coach, puis ouvrir son emploi du temps. */
export async function createCoachAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = await createCoach(String(formData.get("name") ?? ""));
  if (id) redirect(`/admin/schedule?coach=${encodeURIComponent(id)}`);
  refresh();
}

/** Renommer un coach, ou le cacher du site (inactif) / le remontrer. */
export async function updateCoachAction(id: string, data: { name?: string; active?: boolean }): Promise<void> {
  await requireAdmin();
  await updateCoach(String(id), {
    name: typeof data?.name === "string" ? data.name : undefined,
    active: typeof data?.active === "boolean" ? data.active : undefined,
  });
  refresh();
}
