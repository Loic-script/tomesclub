import "server-only";
import { notifyMembers } from "@/lib/notifications";
import { userTypeLabel, type Role } from "@/lib/onboarding-options";
import { prisma } from "@/lib/prisma";

// Le rôle donné par l'admin : aucun, Leader ou Coach (valeur "teacher" en base).
// L'abonnement (Member / Class Member / Pro Member) est à part : il vient des paiements (src/lib/tickets.ts).
// Les anciennes demandes Leader / Coach (avant le 10/12/2026) peuvent encore attendre la réponse de l'admin.

/** L'admin choisit le rôle d'un utilisateur. Une demande en attente est close. Le membre est prévenu. */
export async function setRole(userId: string, role: Role): Promise<void> {
  const before = await prisma.profile.findUnique({ where: { userId }, select: { role: true } });
  if (!before) return;
  await prisma.profile.update({ where: { userId }, data: { role, roleRequest: null } });
  if (before.role === role) return;
  await notifyMembers([userId], {
    kind: "announcement",
    title: role === "member" ? `You are no longer a ${userTypeLabel(before.role)}` : `You are now a ${userTypeLabel(role)}`,
    body: "The admin changed your role.",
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
      : "Nothing changes for you. Write to the admin if you have a question.",
    link: "/profile",
  });
}
