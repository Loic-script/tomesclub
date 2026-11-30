import "server-only";
import { prisma } from "@/lib/prisma";

// Le chat de groupe : un seul fil pour tout le club. Le coach (admin) écrit sans compte membre.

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
  createdAt: string;
  /** Écrit par la personne qui regarde */
  mine: boolean;
};

/** Qui regarde : un membre (son id) ou le coach. */
export type GroupViewer = { userId: string } | { coach: true };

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
  createdAt: true,
  user: { select: { name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } },
} as const;

type Row = {
  id: string;
  userId: string | null;
  body: string;
  createdAt: Date;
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
    createdAt: row.createdAt.toISOString(),
    mine: "coach" in viewer ? fromCoach : row.userId === viewer.userId,
  };
}

/** Les derniers messages, du plus ancien au plus récent. */
export async function listGroupMessages(viewer: GroupViewer): Promise<GroupMessage[]> {
  const rows = await prisma.groupMessage.findMany({ orderBy: { createdAt: "desc" }, take: SHOWN, select: SELECT });
  return rows.reverse().map((row) => toMessage(row, viewer));
}

/** Écrire dans le groupe. Un membre : au plus un message toutes les 2 secondes (pas de rafale). */
export async function postGroupMessage(viewer: GroupViewer, body: string): Promise<GroupMessage | string> {
  if ("userId" in viewer) {
    const last = await prisma.groupMessage.findFirst({
      where: { userId: viewer.userId },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    if (last && Date.now() - last.createdAt.getTime() < 2000) return "Slow down a little 🙂";
  }
  const row = await prisma.groupMessage.create({
    data: { userId: "userId" in viewer ? viewer.userId : null, body },
    select: SELECT,
  });
  return toMessage(row, viewer);
}

/** Effacer un message : le sien, ou n'importe lequel pour le coach. */
export async function deleteGroupMessage(viewer: GroupViewer, id: string): Promise<void> {
  await prisma.groupMessage.deleteMany({
    where: "coach" in viewer ? { id } : { id, userId: viewer.userId },
  });
}
