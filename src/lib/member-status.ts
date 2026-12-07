import { ENGLISH_LEVELS, userTypeLabel } from "@/lib/onboarding-options";

// Le statut (Member, Class Member, Leader, Teacher) et le niveau d'un membre, à afficher partout
// (profil, fiche d'un membre, hôte d'une salle, appel, événement). Utilisable côté serveur et navigateur.

/** Le niveau : celui du test (A1…C2) s'il l'a passé, sinon celui de sa fiche (Beginner…). */
export function levelText(placementLevel: string | null | undefined, englishLevel: string | null | undefined): string | null {
  if (placementLevel) return placementLevel;
  return ENGLISH_LEVELS.find((level) => level.value === englishLevel)?.label ?? null;
}

/** Ex : « Class Member · A2 », « Leader · Beginner », « Member ». */
export function statusText(role: string | null | undefined, level: string | null): string {
  return [userTypeLabel(role), level].filter(Boolean).join(" · ");
}
