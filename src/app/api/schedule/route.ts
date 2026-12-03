import { connection } from "next/server";
import { bookSlots, cancelBooking, moveBooking, myBookings, publicSchedule, saveInvoice } from "@/lib/schedule";
import { sitePreflight, siteReply } from "@/lib/site-cors";

// /api/schedule : la page « Réserver » du site misterrindra.mg parle ici (à la place du script Google).
//   GET  ?action=slots&coach=rindra           → { ok, coach, open, taken, cap }
//   GET  ?action=mine&code=XXXXXX&phone=261…   → { ok, bookings }
//   POST { action: "book" | "move" | "cancel" | "invoice", … }   (envoyé en texte, comme avant)
// Seul le site (et les tests en local) peut appeler : les autres sites sont refusés par le navigateur.

const reply = siteReply;

export async function OPTIONS(request: Request) {
  return sitePreflight(request);
}

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  try {
    if (action === "slots") return reply(request, await publicSchedule(url.searchParams.get("coach")));
    if (action === "mine") return reply(request, await myBookings(url.searchParams.get("code"), url.searchParams.get("phone")));
    return reply(request, { ok: false, error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("[schedule] GET failed:", error);
    return reply(request, { ok: false, error: "Erreur du serveur. Réessayez dans un instant." }, 500);
  }
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 20_000) return reply(request, { ok: false, error: "Demande trop grande." }, 413);
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return reply(request, { ok: false, error: "Demande illisible." }, 400);
  }
  try {
    if (body.action === "book") return reply(request, await bookSlots(body));
    if (body.action === "move") return reply(request, await moveBooking(body));
    if (body.action === "cancel") return reply(request, await cancelBooking(body));
    if (body.action === "invoice") return reply(request, await saveInvoice(body));
    return reply(request, { ok: false, error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("[schedule] POST failed:", error);
    return reply(request, { ok: false, error: "Erreur du serveur. Réessayez dans un instant." }, 500);
  }
}
