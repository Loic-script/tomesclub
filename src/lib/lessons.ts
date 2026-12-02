import "server-only";
import { findPack, type PackId } from "@/lib/lessons-shared";

// Le contenu des leçons (les fichiers HTML du coach, dans src/content/lessons).
// Chaque module n'est chargé que quand un membre qui y a droit l'ouvre.

const LOADERS: Partial<Record<PackId, Record<number, () => Promise<{ default: string }>>>> = {
  A1: {
    1: () => import("@/content/lessons/a1/m01"),
    2: () => import("@/content/lessons/a1/m02"),
    3: () => import("@/content/lessons/a1/m03"),
    4: () => import("@/content/lessons/a1/m04"),
    5: () => import("@/content/lessons/a1/m05"),
    6: () => import("@/content/lessons/a1/m06"),
    7: () => import("@/content/lessons/a1/m07"),
    8: () => import("@/content/lessons/a1/m08"),
    9: () => import("@/content/lessons/a1/m09"),
    10: () => import("@/content/lessons/a1/m10"),
    11: () => import("@/content/lessons/a1/m11"),
  },
};

/** Le HTML d'un module, ou null s'il n'existe pas. (Le droit d'accès se vérifie avant !) */
export async function loadLessonHtml(packId: string, n: number): Promise<string | null> {
  const pack = findPack(packId);
  if (!pack || !pack.modules.some((m) => m.n === n)) return null;
  const load = LOADERS[pack.id]?.[n];
  if (!load) return null;
  return (await load()).default;
}
