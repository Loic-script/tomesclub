import { fileResponse } from "@/lib/activity-files";
import { openApplicationFile } from "@/lib/coach-applications";

// GET /api/coach-application/<numéro>/<diplome|photo|video>
// Le lien de l'e-mail de candidature, pour un fichier trop lourd pour être joint.
// Le numéro du dossier est secret (seul l'e-mail le connaît).
export async function GET(request: Request, ctx: RouteContext<"/api/coach-application/[id]/[kind]">) {
  const { id, kind } = await ctx.params;
  const file = await openApplicationFile(id, kind);
  if (!file) return new Response("Not found", { status: 404 });
  return fileResponse(request, file);
}
