import { isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/session";
import { findStoryAudio, storyAudioStream } from "@/lib/stories";

// GET /api/stories/<id> : le son d'une histoire, pour les membres connectés et l'admin.
// Gère « Range » : avancer dans l'histoire, et l'iPhone (qui refuse de jouer sans ça).
export async function GET(request: Request, ctx: RouteContext<"/api/stories/[id]">) {
  if (!(await getCurrentUser()) && !(await isAdmin())) return new Response("Unauthorized", { status: 401 });

  const { id } = await ctx.params;
  const audio = await findStoryAudio(id);
  if (!audio) return new Response("Not found", { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": audio.mime,
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    // Le son d'une histoire ne change jamais
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    // Ouvert seul dans un onglet : aucun script ne peut tourner
    "Content-Security-Policy": "sandbox; default-src 'none'; media-src 'self'",
  };

  const last = audio.size - 1;
  const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (!range || (!range[1] && !range[2])) {
    return new Response(storyAudioStream(id, 0, last), { headers: { ...headers, "Content-Length": String(audio.size) } });
  }

  // "bytes=100-199", "bytes=100-", ou "bytes=-500" (les 500 derniers octets)
  const start = range[1] ? Number(range[1]) : Math.max(0, audio.size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), last) : last;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${audio.size}` } });
  return new Response(storyAudioStream(id, start, end), {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${audio.size}`, "Content-Length": String(end - start + 1) },
  });
}
