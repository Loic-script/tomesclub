import "server-only";
import { findPack, LESSON_PACKS, packsForPlan, type PackId, type PackStatus } from "@/lib/lessons-shared";
import { notifyMembers } from "@/lib/notifications";
import { asPayMethod, type PayMethod } from "@/lib/payment-methods";
import { latestPlacement } from "@/lib/placement";
import { prisma } from "@/lib/prisma";
import { boughtModules } from "@/lib/ticket-rules";
import { getWallet } from "@/lib/tickets";

// Les leçons sont gratuites : l'abonnement ouvre les niveaux (voir packsForPlan).
// Les anciens achats de niveaux (MVola, vérifiés par l'admin dans « Payments ») restent ouverts.

/** Où en est chaque niveau pour ce membre (payé l'emporte sur en attente, puis refusé). */
export async function packStatuses(userId: string): Promise<Record<PackId, PackStatus>> {
  const rows = await prisma.coursePurchase.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { pack: true, status: true },
  });
  const out = Object.fromEntries(LESSON_PACKS.map((p) => [p.id, "none"])) as Record<PackId, PackStatus>;
  const rank: Record<PackStatus, number> = { none: 0, refused: 1, pending: 2, paid: 3 };
  for (const row of rows) {
    const pack = findPack(row.pack);
    const status = row.status as PackStatus;
    if (pack && rank[status] > rank[out[pack.id]]) out[pack.id] = status;
  }
  return out;
}

/** Les niveaux que son abonnement ouvre (voir packsForPlan). */
export async function allowedPacks(userId: string): Promise<PackId[]> {
  const [wallet, test] = await Promise.all([getWallet(userId), latestPlacement(userId)]);
  return packsForPlan(wallet?.planId ?? null, test?.level ?? "");
}

/**
 * Le membre peut-il ouvrir les leçons de ce niveau ? Les leçons sont gratuites, selon l'abonnement :
 * un niveau ouvert par l'abonnement = tous ses modules. Un niveau payé avant reste ouvert.
 */
export async function canOpenPack(userId: string, packId: string): Promise<boolean> {
  if ((await allowedPacks(userId)).includes(packId as PackId)) return true;
  const paid = await prisma.coursePurchase.findFirst({
    where: { userId, pack: packId, status: "paid" },
    select: { id: true },
  });
  return Boolean(paid);
}

/** Ce module est-il ouvert ? Son niveau est ouvert (abonnement, ancien achat), ou il a été acheté en tickets. */
export async function canOpenModule(userId: string, packId: string, n: number): Promise<boolean> {
  if ((await boughtModules(userId)).has(`${packId}:${n}`)) return true;
  return canOpenPack(userId, packId);
}

export type CoursePaymentRow = {
  id: string;
  pack: PackId;
  packLabel: string;
  amount: number;
  paymentMethod: PayMethod;
  paymentRef: string | null;
  paymentProofId: string | null;
  status: PackStatus;
  createdAt: Date;
  decidedAt: Date | null;
  member: { id: string; name: string; hasPhoto: boolean };
};

/** Les paiements de leçons pour l'admin : ceux à vérifier d'abord, puis les derniers traités. */
export async function listCoursePayments(take = 60): Promise<CoursePaymentRow[]> {
  const rows = await prisma.coursePurchase.findMany({
    orderBy: [{ createdAt: "desc" }],
    take,
    include: {
      user: { select: { id: true, name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } },
    },
  });
  return rows.map((row) => {
    const pack = findPack(row.pack);
    const profile = row.user.profile;
    return {
      id: row.id,
      pack: (pack?.id ?? "A1") as PackId,
      packLabel: pack ? `${pack.label} · ${pack.name}` : row.pack,
      amount: row.amount,
      paymentMethod: asPayMethod(row.paymentMethod),
      paymentRef: row.paymentRef,
      paymentProofId: row.paymentProofId,
      status: row.status as PackStatus,
      createdAt: row.createdAt,
      decidedAt: row.decidedAt,
      member: {
        id: row.user.id,
        name: profile ? `${profile.firstName} ${profile.lastName}`.trim() : row.user.name,
        hasPhoto: Boolean(profile?.photoType),
      },
    };
  });
}

/** L'admin confirme (paid = true) ou refuse un paiement de leçons. Le membre est prévenu. */
export async function decideCoursePurchase(id: string, paid: boolean): Promise<void> {
  const row = await prisma.coursePurchase.findUnique({ where: { id }, select: { userId: true, pack: true, status: true } });
  if (!row) return;
  const status = paid ? "paid" : "refused";
  if (row.status === status) return;
  await prisma.coursePurchase.update({ where: { id }, data: { status, decidedAt: new Date() } });
  const pack = findPack(row.pack);
  const name = pack ? `${pack.label} ${pack.name}` : row.pack;
  await notifyMembers(
    [row.userId],
    paid
      ? { kind: "announcement", title: `Payment confirmed ✓ · ${name} lessons unlocked`, body: "All the modules of this level are open.", link: "/course#lessons" }
      : { kind: "announcement", title: `Payment not confirmed · ${name}`, body: "The admin could not find your payment. Check the reference and send it again.", link: "/course#lessons" },
    { always: true },
  );
}
