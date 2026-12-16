"use server";

import { requireMember } from "@/lib/session";
import { payLessonModule } from "@/lib/ticket-rules";

/** Acheter un module de leçon (5 tickets). Rend un message d'erreur, ou null quand il est ouvert. */
export async function unlockModuleAction(packId: string, n: number): Promise<string | null> {
  const user = await requireMember();
  if (typeof packId !== "string" || !Number.isInteger(n)) return "This lesson does not exist.";
  return payLessonModule(user.id, packId, n);
}
