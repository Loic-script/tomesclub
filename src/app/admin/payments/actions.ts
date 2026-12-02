"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { decideCoursePurchase } from "@/lib/course-purchases";

/** Paiement de leçons : l'admin confirme (le niveau s'ouvre) ou refuse. Le membre est prévenu. */
export async function decideCoursePaymentAction(id: string, paid: boolean): Promise<void> {
  await requireAdmin();
  await decideCoursePurchase(String(id), paid === true);
  refresh();
}
