import "server-only";
import { levelText, statusText } from "@/lib/member-status";
import { prisma } from "@/lib/prisma";
import { activePlan, type PlanId } from "@/lib/tickets-shared";

// Lire le statut (abonnement + rôle Leader / Coach) et le niveau des membres (serveur) : un seul, ou plusieurs d'un coup.

/** role = leader | teacher | member (le rôle donné par l'admin) ; plan = l'abonnement en cours (null = Member). */
export type MemberBadge = { role: string; plan: PlanId | null; level: string | null; text: string };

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
    prisma.profile.findMany({ where: { userId: { in: ids } }, select: { userId: true, role: true, englishLevel: true, plan: true, ticketsPlanUntil: true } }),
    latestLevels(ids),
  ]);
  const now = new Date();
  return new Map(
    profiles.map((p) => {
      const level = levelText(levels.get(p.userId), p.englishLevel);
      const plan = activePlan(p.plan, p.ticketsPlanUntil, now);
      return [p.userId, { role: p.role, plan, level, text: statusText(p.role, plan, level) }];
    }),
  );
}

/** Le statut et le niveau d'un membre (null s'il n'a pas de fiche). */
export async function memberBadge(userId: string): Promise<MemberBadge | null> {
  return (await memberBadges([userId])).get(userId) ?? null;
}
