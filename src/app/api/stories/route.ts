import { getCurrentUser } from "@/lib/session";
import { createStory, StoryError, storyLimitMessage } from "@/lib/stories";
import { MAX_STORY_BYTES } from "@/lib/stories-shared";

const TOO_BIG = `This audio is too big (${MAX_STORY_BYTES / 1024 / 1024} MB maximum).`;

/** Lit le corps de la requête, sans jamais dépasser la limite. null = trop gros. */
async function readLimited(body: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

// POST /api/stories?title=&duration=&peaks=
// Un membre publie une histoire. Le corps de la requête = le son. Réponse : { id } ou { error }.
// (Cette adresse ne passe pas par proxy.ts : il couperait les fichiers de plus de 10 Mo.)
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });
  if (!request.body) return Response.json({ error: "The audio is empty." }, { status: 400 });
  const announced = Number(request.headers.get("content-length") ?? 0);
  if (announced > MAX_STORY_BYTES) return Response.json({ error: TOO_BIG }, { status: 413 });

  try {
    const limit = await storyLimitMessage(user.id);
    if (limit) return Response.json({ error: limit }, { status: 429 });

    const audio = await readLimited(request.body, MAX_STORY_BYTES);
    if (!audio) return Response.json({ error: TOO_BIG }, { status: 413 });
    // La connexion a été coupée au milieu : on ne garde pas une moitié d'histoire
    if (announced > 0 && audio.byteLength !== announced) {
      return Response.json({ error: "The audio did not arrive complete. Try again." }, { status: 400 });
    }

    const params = new URL(request.url).searchParams;
    const id = await createStory({
      userId: user.id,
      title: params.get("title") ?? "",
      durationSec: Number(params.get("duration")),
      peaks: params.get("peaks") ?? "",
      audio,
    });
    return Response.json({ id });
  } catch (error) {
    if (error instanceof StoryError) return Response.json({ error: error.message }, { status: 400 });
    console.error("[stories] not saved:", error);
    return Response.json({ error: "Your story was not published. Try again." }, { status: 500 });
  }
}
