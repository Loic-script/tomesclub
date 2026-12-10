import "server-only";
import { notifyAdmin } from "@/lib/admin-notifications";
import { findPack, formatAriary, isFreeModule, LESSON_PACKS, packsForPlan, type PackId, type PackStatus } from "@/lib/lessons-shared";
import { notifyMembers } from "@/lib/notifications";
import { isOwnProof } from "@/lib/payment-proofs";
import { asPayMethod, PAY_METHOD_NAMES, type PayMethod } from "@/lib/payment-methods";
import { latestPlacement } from "@/lib/placement";
import { prisma } from "@/lib/prisma";
import { getWallet } from "@/lib/tickets";

// L'achat des modules premium d'un niveau : le membre paie par MVola (référence et/ou capture),
// l'admin vérifie dans « Payments », puis confirme ou refuse. Confirmé = tout le niveau est ouvert.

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
 * Le membre peut-il ouvrir ce module ?
 * Niveau payé et confirmé : tout est ouvert. Sinon il faut que l'abonnement ouvre ce niveau,
 * et seuls les modules gratuits sont ouverts.
 */
export async function canOpenModule(userId: string, packId: string, n: number): Promise<boolean> {
  const paid = await prisma.coursePurchase.findFirst({
    where: { userId, pack: packId, status: "paid" },
    select: { id: true },
  });
  if (paid) return true;
  if (!isFreeModule(n)) return false;
  return (await allowedPacks(userId)).includes(packId as PackId);
}

/** Le membre envoie son paiement pour un niveau. Rend un message d'erreur, ou null si c'est bon. */
export async function requestCoursePurchase(
  user: { id: string; name: string },
  packId: string,
  payment: { method: PayMethod; ref: string; proofId: string | null },
): Promise<string | null> {
  const pack = findPack(packId);
  if (!pack) return "This level does not exist.";
  const ref = payment.ref.trim().slice(0, 60);
  const proofId = payment.proofId && (await isOwnProof(payment.proofId, user.id)) ? payment.proofId : null;
  if (ref.length < 4 && !proofId) return "Give the payment reference or a screenshot of the payment.";
  if (!(await allowedPacks(user.id)).includes(pack.id)) {
    return "Your plan does not open this level. Class Member opens your level and the next, Pro Member opens all levels.";
  }

  const open = await prisma.coursePurchase.findFirst({
    where: { userId: user.id, pack: pack.id, status: { in: ["pending", "paid"] } },
    select: { status: true },
  });
  if (open?.status === "paid") return "You already have this level.";
  if (open?.status === "pending") return "Your payment is already waiting for the admin.";

  await prisma.coursePurchase.create({
    data: { userId: user.id, pack: pack.id, amount: pack.price, paymentMethod: payment.method, paymentRef: ref || null, paymentProofId: proofId },
  });
  await notifyAdmin({
    kind: "payment",
    title: `Lesson payment · ${pack.label} ${pack.name}`,
    body: `${user.name} · ${formatAriary(pack.price)} · ${PAY_METHOD_NAMES[payment.method]}${ref ? ` · ref ${ref}` : " · screenshot"}`,
    link: "/admin/payments",
  });
  return null;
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
