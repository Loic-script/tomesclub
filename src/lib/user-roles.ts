import "server-only";
import { notifyMembers } from "@/lib/notifications";
import { userTypeLabel, type Role } from "@/lib/onboarding-options";
import { prisma } from "@/lib/prisma";

// Le type d'utilisateur (Member / Class Member / Leader / Teacher).
// Tout le monde commence "member". Une demande Leader / Teacher attend la réponse de l'admin.
// Class Member (valeur "student" en base) : automatique quand l'admin confirme le paiement
// d'un niveau de l'English course (pas pour le test, les leçons gratuites, une salle privée ou un événement).
// L'admin peut aussi choisir directement le statut de chacun.

/**
 * Le paiement d'un niveau de l'English course est confirmé : un Member devient Class Member.
 * Un Leader / Teacher (ou un Class Member) ne change pas. Rien à faire s'il n'y a pas encore de fiche.
 */
export async function becomeClassMember(userId: string): Promise<void> {
  // role "member" dans le filtre : seul un Member change, même si deux appels arrivent en même temps
  const { count } = await prisma.profile.updateMany({ where: { userId, role: "member" }, data: { role: "student" } });
  if (count === 0) return;
  await notifyMembers([userId], {
    kind: "announcement",
    title: "You are now a Class Member!",
    body: "Your English course payment is confirmed. Enjoy your lessons!",
    link: "/profile",
  });
}

/** L'admin choisit le statut d'un utilisateur. Une demande en attente est close. Le membre est prévenu. */
export async function setRole(userId: string, role: Role): Promise<void> {
  const before = await prisma.profile.findUnique({ where: { userId }, select: { role: true } });
  if (!before) return;
  await prisma.profile.update({ where: { userId }, data: { role, roleRequest: null } });
  if (before.role === role) return;
  await notifyMembers([userId], {
    kind: "announcement",
    title: `You are now a ${userTypeLabel(role)}`,
    body: "The admin changed your status.",
    link: "/profile",
  });
}

/** L'admin accepte ou refuse la demande. Le membre reçoit une notification. */
export async function answerRoleRequest(userId: string, accept: boolean): Promise<void> {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { roleRequest: true } });
  const request = profile?.roleRequest;
  if (!request) return;

  await prisma.profile.update({
    where: { userId },
    data: accept ? { role: request, roleRequest: null } : { roleRequest: null },
  });

  const label = userTypeLabel(request);
  await notifyMembers([userId], {
    kind: "announcement",
    title: accept ? `You are now a ${label}!` : `Your ${label} request was not accepted`,
    body: accept
      ? "The admin confirmed your status."
      : "You stay a Member. Write to the admin if you have a question.",
    link: "/profile",
  });
}
