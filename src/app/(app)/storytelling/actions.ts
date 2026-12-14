"use server";

import { refresh } from "next/cache";
import { requireMember } from "@/lib/session";
import { addStoryComment, deleteStory, deleteStoryComment, setStoryReaction } from "@/lib/stories";
import { isStoryReaction, type StoryReactionKind } from "@/lib/stories-shared";

// Les actions de la page Storytelling (publier passe par POST /api/stories : le fichier est trop gros pour une action).

/** Poser, changer ou retirer (null) ma réaction. */
export async function reactToStoryAction(storyId: string, kind: StoryReactionKind | null): Promise<void> {
  const user = await requireMember();
  if (typeof storyId !== "string" || (kind !== null && !isStoryReaction(kind))) return;
  await setStoryReaction(user.id, storyId, kind);
}

/** Commenter une histoire. Rend un message d'erreur, ou null. */
export async function commentStoryAction(storyId: string, text: string): Promise<string | null> {
  const user = await requireMember();
  if (typeof storyId !== "string" || typeof text !== "string") return "Write a comment first.";
  const problem = await addStoryComment(user.id, storyId, text);
  if (!problem) refresh();
  return problem;
}

/** Supprimer un commentaire : le mien, ou un commentaire sur mon histoire. */
export async function deleteStoryCommentAction(commentId: string): Promise<void> {
  const user = await requireMember();
  if (typeof commentId !== "string") return;
  await deleteStoryComment(commentId, user.id);
  refresh();
}

/** Supprimer une de MES histoires. */
export async function deleteMyStoryAction(storyId: string): Promise<void> {
  const user = await requireMember();
  if (typeof storyId !== "string") return;
  await deleteStory(storyId, user.id);
  refresh();
}
