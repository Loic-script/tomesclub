import { fileResponse } from "@/lib/activity-files";
import { isAdmin } from "@/lib/admin";
import { auth } from "@/lib/auth";
import { openGroupFile } from "@/lib/group-chat";

// GET /api/group-files/<id du message>  (?download=1 pour télécharger)
// Le fichier joint d'un message du groupe : visible par tous les membres connectés et par l'admin.
export async function GET(request: Request, ctx: RouteContext<"/api/group-files/[id]">) {
  const { id } = await ctx.params;
  if (!(await isAdmin())) {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return new Response("Unauthorized", { status: 401 });
  }
  const file = await openGroupFile(id);
  if (!file) return new Response("Not found", { status: 404 });
  return fileResponse(request, file);
}
