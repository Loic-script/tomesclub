"use server";

import { refresh } from "next/cache";
import { requireMember } from "@/lib/session";
import { deleteStory, setStoryReaction } from "@/lib/stories";
import { isStoryReaction, type StoryReactionKind } from "@/lib/stories-shared";

// Les actions de la page Storytelling (publier passe par POST /api/stories : le fichier est trop gros pour une action).

/** Poser, changer ou retirer (null) ma réaction. */
export async function reactToStoryAction(storyId: string, kind: StoryReactionKind | null): Promise<void> {
  const user = await requireMember();
  if (typeof storyId !== "string" || (kind !== null && !isStoryReaction(kind))) return;
  await setStoryReaction(user.id, storyId, kind);
}

/** Supprimer une de MES histoires. */
export async function deleteMyStoryAction(storyId: string): Promise<void> {
  const user = await requireMember();
  if (typeof storyId !== "string") return;
  await deleteStory(storyId, user.id);
  refresh();
}
