import { addChunk, CHUNK_MAX, sendApplication, startApplication } from "@/lib/coach-applications";
import { sitePreflight, siteReply } from "@/lib/site-cors";

// /api/coach-application : le formulaire « Postuler » de la page « Nos English Coach » (site misterrindra.mg).
//   POST ?action=start                                         → { ok, id }
//   POST ?action=chunk&id=&kind=diplome|photo|video&name=&type=&offset=   (corps = un morceau du fichier) → { ok, size }
//   POST ?action=send   (corps = texte JSON : id, informations, créneaux)  → { ok, ref }  (l'e-mail part à Rindra)

export async function OPTIONS(request: Request) {
  return sitePreflight(request);
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const q = (name: string) => url.searchParams.get(name) ?? "";
  try {
    const action = q("action");
    if (action === "start") return siteReply(request, { ok: true, id: await startApplication() });

    if (action === "chunk") {
      if (Number(request.headers.get("content-length") ?? 0) > CHUNK_MAX) {
        return siteReply(request, { ok: false, error: "Morceau trop grand." }, 413);
      }
      const data = Buffer.from(await request.arrayBuffer());
      if (data.length > CHUNK_MAX) return siteReply(request, { ok: false, error: "Morceau trop grand." }, 413);
      const offset = Number(q("offset"));
      if (!Number.isSafeInteger(offset) || offset < 0) return siteReply(request, { ok: false, error: "Demande illisible." }, 400);
      const res = await addChunk({ id: q("id"), kind: q("kind"), name: q("name"), type: q("type"), offset, data });
      return siteReply(request, res, res.ok ? 200 : 400);
    }

    if (action === "send") {
      const raw = await request.text();
      if (raw.length > 60_000) return siteReply(request, { ok: false, error: "Demande trop grande." }, 413);
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return siteReply(request, { ok: false, error: "Demande illisible." }, 400);
      }
      const base = (process.env.BETTER_AUTH_URL || url.origin).replace(/\/+$/, "");
      const res = await sendApplication(body, base);
      return siteReply(request, res, res.ok ? 200 : 400);
    }

    return siteReply(request, { ok: false, error: "Action inconnue." }, 400);
  } catch (error) {
    console.error("[coach-application] failed:", error);
    return siteReply(request, { ok: false, error: "Erreur du serveur. Réessayez dans un instant." }, 500);
  }
}
