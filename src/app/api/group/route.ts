import { cleanGroupText, deleteGroupMessage, groupViewerOf as viewer, listGroupMessages, postGroupMessage } from "@/lib/group-chat";

// Le chat de groupe du club.
// GET  /api/group           → les derniers messages
// POST /api/group { body }  → écrire
// DELETE /api/group?id=…    → effacer (le sien ; le coach : n'importe lequel)
// ?as=coach : depuis l'espace admin (session admin), on écrit en tant que coach.
// Les fichiers : POST /api/group/files (voir à côté).

export async function GET(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  return Response.json({ messages: await listGroupMessages(who) });
}

export async function POST(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const data = (await request.json().catch(() => null)) as { body?: unknown } | null;
  const body = cleanGroupText(data?.body);
  if (!body) return Response.json({ error: "Write a message first." }, { status: 400 });
  const result = await postGroupMessage(who, body);
  if (typeof result === "string") return Response.json({ error: result }, { status: 429 });
  return Response.json({ message: result });
}

export async function DELETE(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (id) await deleteGroupMessage(who, id);
  return Response.json({ ok: true });
}
