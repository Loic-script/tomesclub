import "server-only";
import { prisma } from "@/lib/prisma";
import { pushToAdmin } from "@/lib/push";

// Les notifications de l'admin : ce qui se passe dans le club.
// (Une seule personne admin : pas besoin de destinataire.)

export type AdminNotificationKind = "signup" | "member" | "room" | "event" | "call" | "message" | "role" | "payment" | "booking" | "story";

export type AdminNotificationItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  createdAt: Date;
};

/** On garde au plus ce nombre de notifications (les plus vieilles partent). */
const KEEP = 200;

/**
 * Prévient l'admin. Ne fait jamais échouer l'action du membre :
 * si l'écriture rate, on note juste un avertissement.
 */
export async function notifyAdmin(notification: {
  kind: AdminNotificationKind;
  title: string;
  body?: string;
  link?: string;
}): Promise<void> {
  try {
    await prisma.adminNotification.create({
      data: {
        kind: notification.kind,
        title: notification.title.slice(0, 160),
        body: notification.body?.slice(0, 300) ?? null,
        link: notification.link ?? null,
      },
    });
  } catch (error) {
    console.warn("[admin] notification not saved:", error);
  }
  // Les messages ont leur propre notification push (une par message, voir coach-chat).
  if (notification.kind !== "message") {
    pushToAdmin({
      kind: "notice",
      title: notification.title,
      body: notification.body,
      url: notification.link ?? "/admin/notifications",
    });
  }
}

/** Le nombre de notifications pas encore lues (pastille de la cloche). */
export async function countAdminUnread(): Promise<number> {
  return prisma.adminNotification.count({ where: { readAt: null } });
}

/** Les dernières notifications, les plus récentes d'abord. */
export async function listAdminNotifications(take = 60): Promise<AdminNotificationItem[]> {
  const rows = await prisma.adminNotification.findMany({
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows.map(({ readAt, ...row }) => ({ ...row, read: readAt !== null }));
}

/** Tout marquer comme lu (et faire un peu de ménage). */
export async function markAllAdminRead(): Promise<void> {
  await prisma.adminNotification.updateMany({
    where: { readAt: null },
    data: { readAt: new Date() },
  });
  const old = await prisma.adminNotification.findMany({
    orderBy: { createdAt: "desc" },
    skip: KEEP,
    select: { id: true },
  });
  if (old.length > 0) {
    await prisma.adminNotification.deleteMany({ where: { id: { in: old.map((row) => row.id) } } });
  }
}

/** Tout effacer. */
export async function clearAdminNotifications(): Promise<void> {
  await prisma.adminNotification.deleteMany({});
}

/** Quel menu de l'admin montre quelles sortes de notifications. */
export const ADMIN_TAB_KINDS = {
  overview: ["call"],
  members: ["signup", "member", "role"],
  rooms: ["room"],
  events: ["event"],
  payments: ["payment"],
  schedule: ["booking"],
  stories: ["story"],
} as const;

/** Les notifications pas lues de chaque menu de l'admin. */
export async function countAdminUnreadByTab(): Promise<Record<keyof typeof ADMIN_TAB_KINDS, number>> {
  const rows = await prisma.adminNotification.groupBy({
    by: ["kind"],
    where: { readAt: null },
    _count: { _all: true },
  });
  const byKind = new Map(rows.map((row) => [row.kind, row._count._all]));
  const sum = (kinds: readonly string[]) => kinds.reduce((total, kind) => total + (byKind.get(kind) ?? 0), 0);
  return {
    overview: sum(ADMIN_TAB_KINDS.overview),
    members: sum(ADMIN_TAB_KINDS.members),
    rooms: sum(ADMIN_TAB_KINDS.rooms),
    events: sum(ADMIN_TAB_KINDS.events),
    payments: sum(ADMIN_TAB_KINDS.payments),
    schedule: sum(ADMIN_TAB_KINDS.schedule),
    stories: sum(ADMIN_TAB_KINDS.stories),
  };
}

/** L'admin ouvre un menu : ses notifications sont lues (la pastille disparaît). */
export async function markAdminTabRead(tab: keyof typeof ADMIN_TAB_KINDS): Promise<void> {
  await prisma.adminNotification.updateMany({
    where: { readAt: null, kind: { in: [...ADMIN_TAB_KINDS[tab]] } },
    data: { readAt: new Date() },
  });
}
