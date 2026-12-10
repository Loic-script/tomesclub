"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { decideCoursePurchase } from "@/lib/course-purchases";
import { confirmTicketOrder, deleteTicketOrder } from "@/lib/tickets";

/** Paiement de leçons : l'admin confirme (le niveau s'ouvre) ou refuse. Le membre est prévenu. */
export async function decideCoursePaymentAction(id: string, paid: boolean): Promise<void> {
  await requireAdmin();
  await decideCoursePurchase(String(id), paid === true);
  refresh();
}

/** Achat de tickets ou d'abonnement : l'admin valide (les tickets / l'abonnement sont donnés). */
export async function confirmTicketOrderAction(id: string): Promise<void> {
  await requireAdmin();
  await confirmTicketOrder(String(id));
  refresh();
}

/** Achat de tickets ou d'abonnement introuvable : l'admin le supprime (le membre est prévenu). */
export async function deleteTicketOrderAction(id: string): Promise<void> {
  await requireAdmin();
  await deleteTicketOrder(String(id));
  refresh();
}
