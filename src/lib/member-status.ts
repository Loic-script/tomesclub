import { ENGLISH_LEVELS } from "@/lib/onboarding-options";
import { PLANS, type PlanId } from "@/lib/tickets-shared";

// Le statut et le niveau d'un membre, à afficher partout (profil, fiche d'un membre, hôte d'une salle,
// appel, événement). Utilisable côté serveur et navigateur.
// Deux statuts possibles :
//  - l'abonnement : Member, Class Member ou Pro Member (toujours un) ;
//  - un rôle donné par l'admin : Leader ou Coach (facultatif, valeur "leader" / "teacher" en base).

/** Le niveau : celui du test (A1…C2) s'il l'a passé, sinon celui de sa fiche (Beginner…). */
export function levelText(placementLevel: string | null | undefined, englishLevel: string | null | undefined): string | null {
  if (placementLevel) return placementLevel;
  return ENGLISH_LEVELS.find((level) => level.value === englishLevel)?.label ?? null;
}

/** L'abonnement : « Member », « Class Member » ou « Pro Member ». */
export const planLabel = (plan: PlanId | null | undefined): string => (plan ? PLANS[plan].label : "Member");

/** Le rôle donné par l'admin : « Leader », « Coach », ou null. */
export function staffLabel(role: string | null | undefined): string | null {
  if (role === "leader") return "Leader";
  if (role === "teacher") return "Coach";
  return null;
}

/** Les deux statuts ensemble, ex : « Pro Member · Coach », « Member ». */
export const titleText = (role: string | null | undefined, plan: PlanId | null | undefined): string =>
  [planLabel(plan), staffLabel(role)].filter(Boolean).join(" · ");

/** Ex : « Class Member · A2 », « Member · Leader · Beginner ». */
export function statusText(role: string | null | undefined, plan: PlanId | null | undefined, level: string | null): string {
  return [titleText(role, plan), level].filter(Boolean).join(" · ");
}
