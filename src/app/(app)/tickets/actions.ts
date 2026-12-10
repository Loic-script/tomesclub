"use server";

import { refresh } from "next/cache";
import { asPayMethod } from "@/lib/payment-methods";
import { requireMember } from "@/lib/session";
import { createTicketOrder, type OrderInput } from "@/lib/tickets";
import { isPlanId } from "@/lib/tickets-shared";

/** Le membre a payé un pack de tickets ou un mois d'abonnement : l'achat attend la vérification de l'admin. */
export async function buyTicketsAction(
  offer: { kind: string; tickets?: number; yearly?: boolean },
  payment: { method: string; ref: string; proofId: string | null },
): Promise<{ error: string | null }> {
  const user = await requireMember();
  const input: OrderInput | null =
    offer.kind === "pack"
      ? { kind: "pack", tickets: Number(offer.tickets) }
      : isPlanId(offer.kind)
        ? { kind: offer.kind, yearly: offer.yearly === true }
        : null;
  if (!input) return { error: "This offer does not exist." };
  const error = await createTicketOrder(
    { id: user.id, name: user.name },
    input,
    { method: asPayMethod(payment.method), ref: String(payment.ref ?? ""), proofId: payment.proofId ? String(payment.proofId) : null },
  );
  if (!error) refresh();
  return { error };
}
