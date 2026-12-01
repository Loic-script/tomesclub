import "server-only";
import { randomUUID } from "node:crypto";
import { rm, stat } from "node:fs/promises";
import path from "node:path";
import { cleanFileName, safeExtension, storageRoot, writeUpload } from "@/lib/activity-files";
import { isAdmin } from "@/lib/admin";
import { REACTION_KINDS, messagePreview, type ChatFile, type ReactionCount } from "@/lib/chat-types";
import { fileKindOf } from "@/lib/file-kinds";
import { prisma } from "@/lib/prisma";
import { pushToAdmin, pushToAllMembers } from "@/lib/push";
import { getCurrentUser } from "@/lib/session";

// Le chat de groupe : un seul fil pour tout le club. Le coach (admin) écrit sans compte membre.
// On peut joindre un fichier (photo, vidéo, document…) : sur le disque, <dossier des fichiers>/group-files/<id>.<ext>

export const GROUP_MAX_LENGTH = 1000;
/** On montre les 150 derniers messages. */
const SHOWN = 150;

export type GroupMessage = {
  id: string;
  /** null = le coach */
  userId: string | null;
  name: string;
  hasPhoto: boolean;
  fromCoach: boolean;
  body: string;
  /** Un fichier joint (photo, vidéo, document…) */
  file: ChatFile | null;
  /** Les réactions (dans l'ordre de REACTION_KINDS) */
  reactions: ReactionCount[];
  createdAt: string;
  /** Écrit par la personne qui regarde */
  mine: boolean;
};

/** Qui regarde : un membre (son id) ou le coach. */
export type GroupViewer = { userId: string } | { coach: true };

/** Qui fait la requête : ?as=coach depuis l'espace admin (session admin), sinon le membre connecté. */
export async function groupViewerOf(request: Request): Promise<GroupViewer | null> {
  if (new URL(request.url).searchParams.get("as") === "coach") {
    return (await isAdmin()) ? { coach: true } : null;
  }
  const user = await getCurrentUser();
  return user ? { userId: user.id } : null;
}

/** La clé de quelqu'un pour les réactions et la lecture : l'id du membre, ou "coach". */
function readerOf(viewer: GroupViewer): string {
  return "coach" in viewer ? "coach" : viewer.userId;
}

/** Les réactions d'un message, comptées (icône + nombre, et si j'en fais partie). */
function countReactions(rows: { kind: string; reader: string }[], reader: string): ReactionCount[] {
  return REACTION_KINDS.map((kind) => {
    const of = rows.filter((row) => row.kind === kind);
    return { kind, count: of.length, mine: of.some((row) => row.reader === reader) };
  }).filter((item) => item.count > 0);
}

/** Où est le fichier joint d'un message, sur le disque. */
function groupFilePath(id: string, name: string): string {
  return path.join(storageRoot(), "group-files", `${id}${safeExtension(name)}`);
}

/** Le texte nettoyé (null s'il est vide). */
export function cleanGroupText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\r\n/g, "\n").trim().slice(0, GROUP_MAX_LENGTH);
  return text.length > 0 ? text : null;
}

const SELECT = {
  id: true,
  userId: true,
  body: true,
  fileName: true,
  fileMime: true,
  fileSize: true,
  fileKind: true,
  createdAt: true,
  reactions: { select: { kind: true, reader: true } },
  user: { select: { name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } },
} as const;

type Row = {
  id: string;
  userId: string | null;
  body: string;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number | null;
  fileKind: string | null;
  createdAt: Date;
  reactions: { kind: string; reader: string }[];
  user: { name: string; profile: { firstName: string; lastName: string; photoType: string | null } | null } | null;
};

function toMessage(row: Row, viewer: GroupViewer): GroupMessage {
  const fromCoach = row.userId === null;
  const name = fromCoach
    ? "Coach Rindra"
    : row.user?.profile
      ? `${row.user.profile.firstName} ${row.user.profile.lastName}`.trim()
      : (row.user?.name ?? "Member");
  return {
    id: row.id,
    userId: row.userId,
    name,
    hasPhoto: Boolean(row.user?.profile?.photoType),
    fromCoach,
    body: row.body,
    file: row.fileName
      ? {
          name: row.fileName,
          mime: row.fileMime ?? "application/octet-stream",
          size: row.fileSize ?? 0,
          kind: row.fileKind ?? "other",
          url: `/api/group-files/${row.id}`,
        }
      : null,
    createdAt: row.createdAt.toISOString(),
    reactions: countReactions(row.reactions, readerOf(viewer)),
    mine: "coach" in viewer ? fromCoach : row.userId === viewer.userId,
  };
}

/** Le dernier message (l'aperçu dans la liste des discussions). */
export async function lastGroupMessage(viewer: GroupViewer): Promise<GroupMessage | null> {
  const row = await prisma.groupMessage.findFirst({ orderBy: { createdAt: "desc" }, select: SELECT });
  return row ? toMessage(row, viewer) : null;
}

/** Les derniers messages, du plus ancien au plus récent. */
export async function listGroupMessages(viewer: GroupViewer): Promise<GroupMessage[]> {
  const rows = await prisma.groupMessage.findMany({ orderBy: { createdAt: "desc" }, take: SHOWN, select: SELECT });
  return rows.reverse().map((row) => toMessage(row, viewer));
}

type NewFile = { name: string; mime: string; body: ReadableStream<Uint8Array> };

/** Taille max d'un fichier envoyé par un membre (le coach : la grande limite). */
const MEMBER_FILE_MAX_BYTES = 100 * 1024 * 1024;

/**
 * Chaque nouveau message sonne chez tout le club (sauf chez celui qui écrit), et chez l'admin.
 * Même tag « group » : la nouvelle notification remplace la précédente (pas une pile de 20 notifications).
 */
function announce(message: GroupMessage): GroupMessage {
  const who = message.fromCoach ? "Coach Rindra" : message.name.split(" ")[0] || "A member";
  const body = `${who}: ${messagePreview(message.body, message.file?.name).slice(0, 150)}`;
  const title = "Tomes Club community";
  pushToAllMembers(message.userId, { kind: "message", title, body, url: "/group?open=group", tag: "group" });
  if (!message.fromCoach) pushToAdmin({ kind: "message", title, body, url: "/admin/messages?group=1", tag: "group" });
  return message;
}

/**
 * Écrire dans le groupe : un texte, ou un fichier.
 * Un membre : au plus un texte toutes les 2 secondes (pas de rafale) ; les fichiers partent un par un.
 */
export async function postGroupMessage(viewer: GroupViewer, body: string, file?: NewFile): Promise<GroupMessage | string> {
  const userId = "userId" in viewer ? viewer.userId : null;
  if (!file) {
    if (userId) {
      const last = await prisma.groupMessage.findFirst({
        where: { userId, fileName: null },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });
      if (last && Date.now() - last.createdAt.getTime() < 2000) return "Slow down a little.";
    }
    const row = await prisma.groupMessage.create({ data: { userId, body }, select: SELECT });
    return announce(toMessage(row, viewer));
  }
  const id = randomUUID();
  const name = cleanFileName(file.name);
  const target = groupFilePath(id, name);
  const size = await writeUpload(file.body, target, userId ? MEMBER_FILE_MAX_BYTES : undefined);
  try {
    const row = await prisma.groupMessage.create({
      data: {
        id,
        userId,
        body,
        fileName: name,
        fileMime: file.mime || "application/octet-stream",
        fileSize: size,
        fileKind: fileKindOf(name, file.mime),
      },
      select: SELECT,
    });
    return announce(toMessage(row, viewer));
  } catch (error) {
    await rm(target, { force: true });
    throw error;
  }
}

/** Le fichier joint d'un message du groupe (tout le club peut le voir). */
export async function openGroupFile(id: string): Promise<{ path: string; size: number; mime: string; name: string } | null> {
  const row = await prisma.groupMessage.findUnique({ where: { id }, select: { fileName: true, fileMime: true } });
  if (!row?.fileName) return null;
  const file = groupFilePath(id, row.fileName);
  const info = await stat(file).catch(() => null);
  if (!info) return null;
  return { path: file, size: info.size, mime: row.fileMime ?? "application/octet-stream", name: row.fileName };
}

/** Effacer un message (et son fichier) : le sien, ou n'importe lequel pour le coach. */
export async function deleteGroupMessage(viewer: GroupViewer, id: string): Promise<void> {
  const where = "coach" in viewer ? { id } : { id, userId: viewer.userId };
  const row = await prisma.groupMessage.findFirst({ where, select: { fileName: true } });
  if (!row) return;
  await prisma.groupMessage.deleteMany({ where });
  if (row.fileName) await rm(groupFilePath(id, row.fileName), { force: true });
}

/** Combien de messages des autres je n'ai pas encore lus (la pastille rouge). Jamais ouvert : ceux des 3 derniers jours. */
export async function countGroupUnread(viewer: GroupViewer): Promise<number> {
  const read = await prisma.groupRead.findUnique({ where: { reader: readerOf(viewer) }, select: { readAt: true } });
  const since = read?.readAt ?? new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  return prisma.groupMessage.count({
    where: {
      createdAt: { gt: since },
      ...("coach" in viewer
        ? { userId: { not: null } }
        : { OR: [{ userId: null }, { userId: { not: viewer.userId } }] }),
    },
  });
}

/** Quelqu'un qui a lu le groupe, et jusqu'à quand (pour les « vu » sous les messages). userId null = le coach. */
export type GroupReader = { userId: string | null; name: string; hasPhoto: boolean; readAt: string };

/** Qui a lu le groupe et jusqu'à quand (les « vu »), sans la personne qui regarde. */
export async function listGroupReaders(viewer: GroupViewer): Promise<GroupReader[]> {
  const rows = await prisma.groupRead.findMany({
    where: { reader: { not: readerOf(viewer) } },
    orderBy: { readAt: "desc" },
    take: 300,
  });
  const ids = rows.map((row) => row.reader).filter((id) => id !== "coach");
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } },
  });
  const byId = new Map(users.map((user) => [user.id, user]));
  return rows.flatMap((row): GroupReader[] => {
    const readAt = row.readAt.toISOString();
    if (row.reader === "coach") return [{ userId: null, name: "Coach Rindra", hasPhoto: false, readAt }];
    const user = byId.get(row.reader);
    if (!user) return [];
    const name = user.profile ? `${user.profile.firstName} ${user.profile.lastName}`.trim() : user.name;
    return [{ userId: user.id, name: name || user.name, hasPhoto: Boolean(user.profile?.photoType), readAt }];
  });
}

/** Les personnes derrière des clés (id du membre, ou "coach") : nom et photo. */
async function peopleOf(keys: string[]): Promise<Map<string, { userId: string | null; name: string; hasPhoto: boolean }>> {
  const ids = [...new Set(keys.filter((key) => key !== "coach"))];
  const users = ids.length
    ? await prisma.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } },
      })
    : [];
  const people = new Map<string, { userId: string | null; name: string; hasPhoto: boolean }>();
  people.set("coach", { userId: null, name: "Coach Rindra", hasPhoto: false });
  for (const user of users) {
    const name = user.profile ? `${user.profile.firstName} ${user.profile.lastName}`.trim() : user.name;
    people.set(user.id, { userId: user.id, name: name || user.name, hasPhoto: Boolean(user.profile?.photoType) });
  }
  return people;
}

/** Quelqu'un qui a réagi à un message (mine = moi). */
export type ReactionPerson = { kind: string; userId: string | null; name: string; hasPhoto: boolean; mine: boolean };

/** Qui a réagi à un message, la réaction la plus récente d'abord (tout le club peut le voir). */
export async function listReactionPeople(viewer: GroupViewer, messageId: string): Promise<ReactionPerson[]> {
  const rows = await prisma.groupReaction.findMany({
    where: { messageId },
    orderBy: { createdAt: "desc" },
    select: { kind: true, reader: true },
  });
  const people = await peopleOf(rows.map((row) => row.reader));
  const me = readerOf(viewer);
  return rows.flatMap((row) => {
    const person = people.get(row.reader);
    return person ? [{ ...person, kind: row.kind, mine: row.reader === me }] : [];
  });
}

/** Le groupe est ouvert : tout est lu (la pastille disparaît). */
export async function markGroupRead(viewer: GroupViewer): Promise<void> {
  const reader = readerOf(viewer);
  const readAt = new Date();
  await prisma.groupRead.upsert({ where: { reader }, create: { reader, readAt }, update: { readAt } });
}

/** Réagir à un message (kind = null : enlever ma réaction). Une seule réaction par personne et par message. */
export async function reactToGroupMessage(viewer: GroupViewer, id: string, kind: string | null): Promise<void> {
  const reader = readerOf(viewer);
  if (kind === null) {
    await prisma.groupReaction.deleteMany({ where: { messageId: id, reader } });
    return;
  }
  if (!(REACTION_KINDS as readonly string[]).includes(kind)) return;
  if ((await prisma.groupMessage.count({ where: { id } })) === 0) return;
  await prisma.groupReaction.upsert({
    where: { messageId_reader: { messageId: id, reader } },
    create: { messageId: id, reader, kind },
    update: { kind },
  });
}
