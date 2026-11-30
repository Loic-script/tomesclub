import { UploadTooBigError } from "@/lib/activity-files";
import { uploadFromRequest } from "@/lib/chat-upload";
import { groupViewerOf, postGroupMessage } from "@/lib/group-chat";

// POST /api/group/files?name=<nom du fichier>   (?as=coach depuis l'espace admin)
// Envoie un fichier (photo, vidéo, document…) dans le groupe. Le corps de la requête = le fichier lui-même.
export async function POST(request: Request) {
  const who = await groupViewerOf(request);
  if (!who) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const upload = uploadFromRequest(request);
  if ("error" in upload) return Response.json({ error: upload.error }, { status: upload.status });

  try {
    const result = await postGroupMessage(who, "", upload.file);
    if (typeof result === "string") return Response.json({ error: result }, { status: 429 });
    return Response.json({ message: result });
  } catch (error) {
    if (error instanceof UploadTooBigError) {
      return Response.json({ error: "This file is too big." }, { status: 413 });
    }
    console.error("[group] file not saved:", error);
    return Response.json({ error: "The file was not saved. Try again." }, { status: 500 });
  }
}
