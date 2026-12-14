"use server";

import { refresh } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { deleteStory } from "@/lib/stories";

/** L'admin supprime une histoire (de n'importe quel membre). */
export async function adminDeleteStoryAction(storyId: string): Promise<void> {
  await requireAdmin();
  if (typeof storyId !== "string") return;
  await deleteStory(storyId, null);
  refresh();
}
