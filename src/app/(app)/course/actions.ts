"use server";

import { redirect } from "next/navigation";
import { COURSE_OPEN } from "@/lib/course-access";
import { requestCoursePurchase } from "@/lib/course-purchases";
import { asPayMethod } from "@/lib/payment-methods";
import { requireMember } from "@/lib/session";

/** Le membre a payé un niveau par MVola : on enregistre sa preuve, l'admin vérifiera. */
export async function buyLessonsAction(
  packId: string,
  payment: { method?: string | null; ref?: string | null; proofId?: string | null },
): Promise<{ error: string | null }> {
  const user = await requireMember();
  // Le cours n'est pas encore ouvert aux membres (voir COURSE_OPEN)
  if (!COURSE_OPEN) redirect("/home");
  const error = await requestCoursePurchase({ id: user.id, name: user.name || user.firstName }, String(packId), {
    method: asPayMethod(payment?.method),
    ref: typeof payment?.ref === "string" ? payment.ref : "",
    proofId: typeof payment?.proofId === "string" ? payment.proofId : null,
  });
  return { error };
}
