import {
  cleanGroupText,
  countGroupUnread,
  deleteGroupMessage,
  groupViewerOf as viewer,
  lastGroupMessage,
  listGroupReaders,
  listReactionPeople,
  listGroupMessages,
  markGroupRead,
  postGroupMessage,
  reactToGroupMessage,
} from "@/lib/group-chat";

// Le chat de groupe du club.
// GET    /api/group?peek=1      → { last, unread } : l'aperçu et la pastille rouge (rien ne devient « lu »)
// GET    /api/group             → les derniers messages + qui a lu jusqu'où (les « vu ») ; tout devient « lu »
// POST   /api/group { body }    → écrire
// GET    /api/group?reactions=… → qui a réagi à ce message
// PATCH  /api/group { id, kind } → réagir (kind null = enlever ma réaction)
// DELETE /api/group?id=…        → effacer (le sien ; le coach : n'importe lequel)
// ?as=coach : depuis l'espace admin (session admin), on écrit en tant que coach.
// Les fichiers : POST /api/group/files (voir à côté).

export async function GET(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  // ?reactions=<id du message> : qui a réagi (tout le club peut le voir)
  const reactionsOf = new URL(request.url).searchParams.get("reactions");
  if (reactionsOf) return Response.json({ people: await listReactionPeople(who, reactionsOf) });
  if (new URL(request.url).searchParams.has("peek")) {
    const [last, unread] = await Promise.all([lastGroupMessage(who), countGroupUnread(who)]);
    return Response.json({ last, unread });
  }
  const [messages, readers] = await Promise.all([listGroupMessages(who), listGroupReaders(who), markGroupRead(who)]);
  return Response.json({ messages, readers });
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

export async function PATCH(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const data = (await request.json().catch(() => null)) as { id?: unknown; kind?: unknown } | null;
  if (typeof data?.id !== "string") return Response.json({ error: "No message." }, { status: 400 });
  await reactToGroupMessage(who, data.id, typeof data.kind === "string" ? data.kind : null);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const who = await viewer(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id");
  if (id) await deleteGroupMessage(who, id);
  return Response.json({ ok: true });
}
