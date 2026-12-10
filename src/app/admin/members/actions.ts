"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { isRole, MANUAL_ROLES } from "@/lib/onboarding-options";
import { prisma } from "@/lib/prisma";
import { giveSubscription, giveTickets } from "@/lib/tickets";
import { isPlanId } from "@/lib/tickets-shared";
import { answerRoleRequest, setRole } from "@/lib/user-roles";

/** Supprime un membre et tout ce qui va avec (fiche, sessions, appels) — admin seulement. */
export async function deleteMember(userId: string): Promise<void> {
  // Une Server Action est un point d'entrée public : on revérifie la session admin.
  await requireAdmin();

  await prisma.user.delete({ where: { id: userId } }).catch(() => {
    // Déjà supprimé ? On continue simplement vers la liste.
  });

  redirect("/admin/members");
}

/** Accepte la demande Leader / Teacher d'un membre — admin seulement. */
export async function acceptRoleAction(userId: string): Promise<void> {
  await requireAdmin();
  await answerRoleRequest(userId, true);
  refresh();
}

/** Refuse la demande : le membre reste Member — admin seulement. */
export async function refuseRoleAction(userId: string): Promise<void> {
  await requireAdmin();
  await answerRoleRequest(userId, false);
  refresh();
}

/** Choisit le statut d'un utilisateur : Member, Leader ou Coach — admin seulement (Class / Pro = un abonnement). */
export async function setRoleAction(userId: string, role: string): Promise<void> {
  await requireAdmin();
  if (!isRole(role) || !(MANUAL_ROLES as readonly string[]).includes(role)) return;
  await setRole(String(userId), role);
  refresh();
}

/** L'admin donne des tickets à un membre (ils ne disparaissent pas). */
export async function giveTicketsAction(userId: string, amount: number): Promise<{ error: string | null }> {
  await requireAdmin();
  const error = await giveTickets(String(userId), Number(amount));
  if (!error) refresh();
  return { error };
}

/** L'admin donne 30 jours d'abonnement Class Member ou Pro Member. */
export async function giveSubscriptionAction(userId: string, plan: string): Promise<{ error: string | null }> {
  await requireAdmin();
  if (!isPlanId(plan)) return { error: "Choose Class Member or Pro Member." };
  const error = await giveSubscription(String(userId), plan);
  if (!error) refresh();
  return { error };
}
