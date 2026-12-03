"use server";

import { redirect } from "next/navigation";
import { COURSE_OPEN } from "@/lib/course-access";
import { savePlacement } from "@/lib/placement";
import type { PlacementAnswers, PlacementOutcome } from "@/lib/placement-shared";
import { requireMember } from "@/lib/session";
import { becomeStudent } from "@/lib/user-roles";

/** Le membre a fini le test de niveau : le serveur le note et l'enregistre. */
export async function submitPlacementAction(answers: PlacementAnswers): Promise<PlacementOutcome> {
  const user = await requireMember();
  // Le cours (et son test) n'est pas encore ouvert aux membres (voir COURSE_OPEN)
  if (!COURSE_OPEN) redirect("/home");
  // On ne garde que des réponses propres (nombres ou vides, textes courts).
  const picks = Array.isArray(answers?.picks)
    ? answers.picks.slice(0, 20).map((row) =>
        Array.isArray(row) ? row.slice(0, 20).map((x) => (Number.isInteger(x) ? (x as number) : null)) : [],
      )
    : [];
  const texts = Array.isArray(answers?.texts) ? answers.texts.slice(0, 20).map((t) => String(t ?? "").slice(0, 5000)) : [];
  const outcome = await savePlacement(user.id, { picks, texts });
  // Il a commencé l'English course : un Member devient Student (un Leader / Teacher ne change pas)
  await becomeStudent(user.id);
  return outcome;
}
