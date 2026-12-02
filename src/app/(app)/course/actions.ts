"use server";

import { requestCoursePurchase } from "@/lib/course-purchases";
import { requireMember } from "@/lib/session";

/** Le membre a payé un niveau par MVola : on enregistre sa preuve, l'admin vérifiera. */
export async function buyLessonsAction(
  packId: string,
  payment: { ref?: string | null; proofId?: string | null },
): Promise<{ error: string | null }> {
  const user = await requireMember();
  const error = await requestCoursePurchase({ id: user.id, name: user.name || user.firstName }, String(packId), {
    ref: typeof payment?.ref === "string" ? payment.ref : "",
    proofId: typeof payment?.proofId === "string" ? payment.proofId : null,
  });
  return { error };
}
