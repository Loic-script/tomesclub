import "server-only";
import { notifyAdmin } from "@/lib/admin-notifications";
import { memberBadges } from "@/lib/member-badges";
import { planLabel, staffLabel } from "@/lib/member-status";
import { notifyMembers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  isPeaks,
  MAX_COMMENT,
  MAX_COMMENTS_PER_MEMBER,
  MAX_STORIES_PER_DAY,
  MAX_STORY_SECONDS,
  MAX_STORY_TITLE,
  MIN_STORY_SECONDS,
  type StoryReactionKind,
  type StoryView,
} from "@/lib/stories-shared";

// Storytelling (menu « Podcast ») : publier, lister, écouter, réagir, supprimer.

/** Un message à montrer au membre (règle non respectée). */
export class StoryError extends Error {}

/**
 * Le vrai type du fichier, lu dans ses premiers octets (le nom et le type annoncés ne valent pas confiance).
 * null = ce n'est pas un son que l'on connaît.
 */
export function sniffAudio(bytes: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length < 12) return null;
  if (text(4, 8) === "ftyp") return "audio/mp4";
  if (text(0, 4) === "RIFF" && text(8, 12) === "WAVE") return "audio/wav";
  if (text(0, 4) === "OggS") return "audio/ogg";
  if (text(0, 4) === "fLaC") return "audio/flac";
  if (text(0, 3) === "ID3") return "audio/mpeg";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "audio/webm";
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return "audio/aac";
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  return null;
}

/** Ce membre a-t-il déjà publié trop d'histoires aujourd'hui ? Rend le message, ou null. */
export async function storyLimitMessage(userId: string): Promise<string | null> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const count = await prisma.story.count({ where: { userId, createdAt: { gte: since } } });
  return count >= MAX_STORIES_PER_DAY ? `You can publish ${MAX_STORIES_PER_DAY} stories a day. Come back tomorrow.` : null;
}

/** Publie une histoire. Lance StoryError (message pour le membre) si quelque chose ne va pas. */
export async function createStory(input: {
  userId: string;
  title: string;
  durationSec: number;
  peaks: string;
  audio: Uint8Array<ArrayBuffer>;
}): Promise<string> {
  const title = input.title.replace(/\s+/g, " ").trim();
  if (!title) throw new StoryError("Give your story a title first.");
  if (title.length > MAX_STORY_TITLE) throw new StoryError(`The title is too long (${MAX_STORY_TITLE} letters maximum).`);
  const duration = Math.round(input.durationSec);
  if (!Number.isFinite(duration) || duration < MIN_STORY_SECONDS) throw new StoryError("This story is too short. Record a little more.");
  if (duration > MAX_STORY_SECONDS) throw new StoryError(`This story is too long (${MAX_STORY_SECONDS / 60} minutes maximum).`);
  if (!isPeaks(input.peaks)) throw new StoryError("This audio could not be read. Try again.");
  const mime = sniffAudio(input.audio);
  if (!mime) throw new StoryError("This file is not an audio file. Choose an MP3, M4A, WAV or OGG file.");

  const author = await prisma.user.findFirst({
    where: { id: input.userId, profile: { completedAt: { not: null } } },
    select: { name: true, followers: { select: { followerId: true } } },
  });
  if (!author) throw new StoryError("Finish your profile first.");

  const story = await prisma.story.create({
    data: {
      userId: input.userId,
      title,
      mime,
      size: input.audio.byteLength,
      durationSec: duration,
      peaks: input.peaks,
      audio: { create: { data: input.audio } },
    },
    select: { id: true },
  });

  // Ceux qui suivent ce membre (réglage « Followers and stories »), et l'admin.
  const link = `/storytelling?story=${story.id}`;
  await notifyMembers(
    author.followers.map((row) => row.followerId),
    { kind: "story", title: `${author.name} told a new story`, body: title, link },
  );
  await notifyAdmin({ kind: "story", title: `${author.name} published a story`, body: title, link: `/admin/stories` });
  return story.id;
}

/** Combien de commentaires on charge par histoire (les plus récents). */
const COMMENTS_SHOWN = 100;

const STORY_SELECT = {
  id: true,
  title: true,
  durationSec: true,
  peaks: true,
  createdAt: true,
  user: { select: { id: true, name: true, profile: { select: { photoType: true } } } },
  comments: {
    orderBy: { createdAt: "desc" },
    take: COMMENTS_SHOWN,
    select: {
      id: true,
      body: true,
      createdAt: true,
      user: { select: { id: true, name: true, profile: { select: { photoType: true } } } },
    },
  },
  _count: { select: { comments: true } },
} as const;

/** « 2 hours ago », « yesterday »… (calculé au moment de la requête) */
function timeAgo(date: Date): string {
  const minutes = Math.floor(Math.max(0, Date.now() - date.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

/**
 * Les histoires, la plus récente d'abord.
 * `viewerId` : le membre qui regarde (null = l'admin). `pinnedId` : l'histoire d'une notification, mise en premier.
 */
export async function listStories(input: {
  viewerId: string | null;
  take: number;
  pinnedId?: string | null;
}): Promise<{ stories: StoryView[]; hasMore: boolean; pinnedFound: boolean }> {
  const [rows, pinned] = await Promise.all([
    prisma.story.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: input.take + 1, select: STORY_SELECT }),
    input.pinnedId ? prisma.story.findUnique({ where: { id: input.pinnedId }, select: STORY_SELECT }) : null,
  ]);
  const page = rows.slice(0, input.take);
  const shown = pinned ? [pinned, ...page.filter((row) => row.id !== pinned.id)] : page;
  const ids = shown.map((row) => row.id);

  const [counts, mine, badges] = await Promise.all([
    prisma.storyReaction.groupBy({ by: ["storyId", "kind"], where: { storyId: { in: ids } }, _count: { _all: true } }),
    input.viewerId
      ? prisma.storyReaction.findMany({ where: { userId: input.viewerId, storyId: { in: ids } }, select: { storyId: true, kind: true } })
      : [],
    memberBadges(shown.map((row) => row.user.id)),
  ]);
  const countOf = new Map(counts.map((row) => [`${row.storyId}:${row.kind}`, row._count._all]));
  const myKind = new Map(mine.map((row) => [row.storyId, row.kind as StoryReactionKind]));

  const stories = shown.map((row): StoryView => {
    const badge = badges.get(row.user.id);
    const count = (kind: StoryReactionKind) => countOf.get(`${row.id}:${kind}`) ?? 0;
    return {
      id: row.id,
      title: row.title,
      durationSec: row.durationSec,
      peaks: row.peaks,
      when: timeAgo(row.createdAt),
      author: {
        id: row.user.id,
        name: row.user.name,
        hasPhoto: Boolean(row.user.profile?.photoType),
        role: badge?.role ?? "member",
        // Le rôle du club d'abord (Leader, Coach), sinon l'abonnement (Member, Class Member, Pro Member)
        status: staffLabel(badge?.role) ?? planLabel(badge?.plan),
        level: badge?.level ?? null,
      },
      mine: row.user.id === input.viewerId,
      reactions: { like: count("like"), love: count("love"), clap: count("clap"), fire: count("fire") },
      myReaction: myKind.get(row.id) ?? null,
      comments: row.comments
        .map((comment) => ({
          id: comment.id,
          body: comment.body,
          when: timeAgo(comment.createdAt),
          author: { id: comment.user.id, name: comment.user.name, hasPhoto: Boolean(comment.user.profile?.photoType) },
          mine: comment.user.id === input.viewerId,
          canDelete: input.viewerId === null || comment.user.id === input.viewerId || row.user.id === input.viewerId,
        }))
        .reverse(),
      commentCount: row._count.comments,
    };
  });
  return { stories, hasMore: rows.length > input.take, pinnedFound: pinned !== null };
}

/** Le nombre d'histoires publiées (la tuile de l'accueil, la page de l'admin). */
export async function countStories(): Promise<number> {
  return prisma.story.count();
}

/** Ma réaction sur une histoire : posée, changée, ou retirée (null). */
export async function setStoryReaction(userId: string, storyId: string, kind: StoryReactionKind | null): Promise<void> {
  if (kind === null) {
    await prisma.storyReaction.deleteMany({ where: { storyId, userId } });
    return;
  }
  // L'histoire a pu être supprimée entre-temps : dans ce cas, rien à faire.
  if ((await prisma.story.count({ where: { id: storyId } })) === 0) return;
  await prisma.storyReaction.upsert({
    where: { storyId_userId: { storyId, userId } },
    create: { storyId, userId, kind },
    update: { kind },
  });
}

/** Écrit un commentaire. Rend un message si quelque chose ne va pas, sinon null. */
export async function addStoryComment(userId: string, storyId: string, text: string): Promise<string | null> {
  const body = text.replace(/\s+/g, " ").trim();
  if (!body) return "Write a comment first.";
  if (body.length > MAX_COMMENT) return `Your comment is too long (${MAX_COMMENT} characters maximum).`;
  const [story, author, before] = await Promise.all([
    prisma.story.findUnique({ where: { id: storyId }, select: { userId: true, title: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.storyComment.findMany({ where: { storyId, userId }, select: { body: true, createdAt: true } }),
  ]);
  if (!story || !author) return "This story was deleted.";
  // Le même commentaire, il y a moins d'une minute : la demande est partie deux fois (mauvais réseau)
  if (before.some((row) => row.body === body && Date.now() - row.createdAt.getTime() < 60_000)) return null;
  if (before.length >= MAX_COMMENTS_PER_MEMBER) return `You can write ${MAX_COMMENTS_PER_MEMBER} comments on one story.`;

  await prisma.storyComment.create({ data: { storyId, userId, body } });
  if (story.userId !== userId) {
    await notifyMembers([story.userId], {
      kind: "story",
      title: `${author.name} commented on your story`,
      body,
      link: `/storytelling?story=${storyId}`,
    });
  }
  return null;
}

/** Supprime un commentaire. `viewerId` : son auteur ou l'auteur de l'histoire (null = l'admin). */
export async function deleteStoryComment(commentId: string, viewerId: string | null): Promise<void> {
  await prisma.storyComment.deleteMany({
    where: { id: commentId, ...(viewerId ? { OR: [{ userId: viewerId }, { story: { userId: viewerId } }] } : {}) },
  });
}

/** Supprime une histoire et son son. `ownerId` : seulement si elle est à ce membre (null = l'admin). */
export async function deleteStory(storyId: string, ownerId: string | null): Promise<boolean> {
  const { count } = await prisma.story.deleteMany({ where: { id: storyId, ...(ownerId ? { userId: ownerId } : {}) } });
  return count > 0;
}

/** Les informations du son (sans les octets). */
export async function findStoryAudio(storyId: string): Promise<{ mime: string; size: number } | null> {
  return prisma.story.findUnique({ where: { id: storyId }, select: { mime: true, size: true } });
}

/** On lit le son dans la base par petits morceaux : jamais tout le fichier en mémoire. */
const CHUNK_BYTES = 256 * 1024;

/** Les octets `start` à `end` (compris) du son, en flux. */
export function storyAudioStream(storyId: string, start: number, end: number): ReadableStream<Uint8Array> {
  let position = start;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (position > end) {
        controller.close();
        return;
      }
      const length = Math.min(CHUNK_BYTES, end - position + 1);
      // substring() compte à partir de 1
      const rows = await prisma.$queryRaw<{ chunk: Uint8Array }[]>`
        SELECT substring("data" FROM ${position + 1}::int FOR ${length}::int) AS chunk
        FROM "story_audio" WHERE "storyId" = ${storyId}`;
      const chunk = rows[0]?.chunk;
      if (!chunk || chunk.length === 0) {
        // Histoire supprimée pendant l'écoute
        controller.error(new Error("story audio is gone"));
        return;
      }
      position += chunk.length;
      controller.enqueue(chunk);
    },
  });
}
