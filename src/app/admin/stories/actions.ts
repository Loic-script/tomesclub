"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { deleteStory, deleteStoryComment } from "@/lib/stories";

/** L'admin supprime un commentaire. */
export async function adminDeleteStoryCommentAction(commentId: string): Promise<void> {
  await requireAdmin();
  if (typeof commentId !== "string") return;
  await deleteStoryComment(commentId, null);
  refresh();
}

/** L'admin supprime une histoire (de n'importe quel membre). */
export async function adminDeleteStoryAction(storyId: string): Promise<void> {
  await requireAdmin();
  if (typeof storyId !== "string") return;
  await deleteStory(storyId, null);
  refresh();
}
