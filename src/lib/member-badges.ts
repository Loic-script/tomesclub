import "server-only";
import { levelText, statusText } from "@/lib/member-status";
import { prisma } from "@/lib/prisma";

// Lire le statut et le niveau des membres (serveur) : un seul, ou plusieurs d'un coup.

export type MemberBadge = { role: string; level: string | null; text: string };

/** Le dernier niveau de test (A1…C2) de chacun de ces membres. */
export async function latestLevels(userIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return new Map();
  const rows = await prisma.placementTest.findMany({
    where: { userId: { in: ids } },
    orderBy: { createdAt: "desc" },
    distinct: ["userId"],
    select: { userId: true, level: true },
  });
  return new Map(rows.map((row) => [row.userId, row.level]));
}

/** Le statut et le niveau de plusieurs membres (ceux sans fiche sont absents). */
export async function memberBadges(userIds: string[]): Promise<Map<string, MemberBadge>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return new Map();
  const [profiles, levels] = await Promise.all([
    prisma.profile.findMany({ where: { userId: { in: ids } }, select: { userId: true, role: true, englishLevel: true } }),
    latestLevels(ids),
  ]);
  return new Map(
    profiles.map((p) => {
      const level = levelText(levels.get(p.userId), p.englishLevel);
      return [p.userId, { role: p.role, level, text: statusText(p.role, level) }];
    }),
  );
}

/** Le statut et le niveau d'un membre (null s'il n'a pas de fiche). */
export async function memberBadge(userId: string): Promise<MemberBadge | null> {
  return (await memberBadges([userId])).get(userId) ?? null;
}
