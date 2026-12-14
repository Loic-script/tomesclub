import "server-only";
import { connection } from "next/server";
import { notifyAdmin } from "@/lib/admin-notifications";
import { createRoomServiceClient, LIST_TIMEOUT_SECONDS } from "@/lib/livekit";
import { notifyAllMembers, notifyMembers } from "@/lib/notifications";
import { ringMembers } from "@/lib/rings";
import { prisma } from "@/lib/prisma";
import { getActivity } from "@/lib/activities";
import { memberBadges } from "@/lib/member-badges";
import { paidRooms, payRoomJoin, refundRoomJoin } from "@/lib/ticket-rules";

// Les salles de groupe (rooms), ouvertes à tous les membres.

/** Préfixe des salles LiveKit, pour ne pas mélanger avec les appels privés. */
export const ROOM_PREFIX = "room_";

/** La salle LiveKit se ferme 10 minutes après le départ de la dernière personne. */
const EMPTY_TIMEOUT_SECONDS = 10 * 60;
const MAX_PARTICIPANTS = 30;

export type OpenRoom = {
  id: string;
  name: string;
  topic: string | null;
  hostName: string;
  /** Le statut et le niveau de l'hôte, ex : « Class Member · A2 » (« Coach » pour l'admin) */
  hostStatus: string;
  participants: number;
  isPrivate: boolean;
  isMine: boolean;
  /** J'ai déjà payé mon ticket pour cette salle : j'y entre sans repayer */
  paid: boolean;
  activity: string | null;
  format: string | null;
  durationMin: number | null;
  level: string | null;
  /** Fin prévue (texte ISO) : création + durée. Null si pas de durée. */
  endsAt: string | null;
  /** Le nombre de places (null = ancienne salle sans limite choisie). */
  maxParticipants: number | null;
};

/** La fin prévue d'une salle (en ms), ou null si elle n'a pas de durée. */
export function roomEndsAt(room: {
  createdAt: Date;
  durationMin: number | null;
  scheduledFor?: Date | null;
}): number | null {
  // Salle programmée : le temps commence à la date prévue.
  const start = room.scheduledFor ?? room.createdAt;
  return room.durationMin
    ? start.getTime() + room.durationMin * 60 * 1000
    : null;
}

/** Salle programmée dont l'heure n'est pas encore arrivée ? (à appeler après connection()) */
export function roomStartsLater(room: { scheduledFor?: Date | null }): boolean {
  return Boolean(room.scheduledFor && room.scheduledFor.getTime() > Date.now());
}

/** Le temps de la salle est-il fini ? (à appeler après connection()) */
export function roomIsOver(room: {
  createdAt: Date;
  durationMin: number | null;
  scheduledFor?: Date | null;
}): boolean {
  const end = roomEndsAt(room);
  return end !== null && Date.now() >= end;
}

/**
 * Ferme une salle pour de bon : LiveKit fait sortir tout le monde,
 * puis la salle est supprimée de la base.
 */
export async function closeRoom(id: string): Promise<void> {
  try {
    await createRoomServiceClient().deleteRoom(`${ROOM_PREFIX}${id}`);
  } catch (error) {
    // Déjà fermée dans LiveKit (ou serveur vidéo injoignable) : on supprime quand même.
    console.warn("[closeRoom]", error);
  }
  await prisma.room.deleteMany({ where: { id } });
}

/** L'hôte supprime sa salle. Renvoie false si ce n'est pas sa salle. */
export async function deleteRoomByHost(
  userId: string,
  roomId: string,
): Promise<boolean> {
  const room = await prisma.room.findFirst({
    where: { id: roomId, createdById: userId },
    select: { id: true, scheduledFor: true },
  });
  if (!room) return false;
  // Pas encore commencée : on l'annule (les participants retrouvent leur ticket)
  if (roomStartsLater(room)) await cancelScheduledRoom(room.id, userId);
  else await closeRoom(room.id);
  return true;
}

/** Les personnes dans la salle LiveKit (leurs identifiants). Null = serveur injoignable. */
export async function listRoomPeople(id: string): Promise<string[] | null> {
  try {
    const people = await createRoomServiceClient().listParticipants(
      `${ROOM_PREFIX}${id}`,
    );
    return people.map((person) => person.identity);
  } catch (error) {
    console.warn("[listRoomPeople]", error);
    return null;
  }
}

/** Ce que l'hôte choisit en créant la salle. */
export type NewRoom = {
  name: string;
  topic: string | null;
  isPrivate: boolean;
  activity: string | null;
  description: string | null;
  format: string | null;
  level: string | null;
  durationMin: number | null;
  maxParticipants: number;
  /** Salle privée : les membres invités par l'hôte. */
  invitees: string[];
  /** Salle privée payante : mvola | orange, la référence de la transaction, le montant (Ar). */
  paymentMethod: string | null;
  paymentRef: string | null;
  /** Ou une capture d'écran du paiement (payment_proof) */
  paymentProofId: string | null;
  paymentAmount: number | null;
};

/** Ouvre la salle dans LiveKit (la vidéo). */
export async function openLiveKitRoom(
  id: string,
  maxParticipants: number,
): Promise<void> {
  await createRoomServiceClient().createRoom({
    name: `${ROOM_PREFIX}${id}`,
    emptyTimeout: EMPTY_TIMEOUT_SECONDS,
    // LiveKit refuse lui-même les personnes en trop.
    maxParticipants: Math.min(maxParticipants, MAX_PARTICIPANTS),
  });
}

/**
 * La même salle, créée par le même membre il y a moins de 5 minutes et toujours là ?
 * Sur un mauvais réseau, la réponse peut se perdre et la demande repartir :
 * on retrouve la première salle, au lieu d'en créer (et payer) une deuxième.
 */
export async function findSameRecentRoom(creatorId: string, input: NewRoom, scheduledFor: Date | null): Promise<string | null> {
  const room = await prisma.room.findFirst({
    where: {
      createdById: creatorId,
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
      name: input.name.slice(0, 60),
      topic: input.topic,
      activity: input.activity,
      isPrivate: input.isPrivate,
      durationMin: input.durationMin,
      scheduledFor,
    },
    select: { id: true },
  });
  return room?.id ?? null;
}

/**
 * Crée une salle : d'abord dans la base, puis dans LiveKit.
 * needsApproval (salle privée d'un Leader / Teacher) : la salle attend l'accord de l'admin,
 * elle ne s'ouvre dans LiveKit qu'après (voir approvePrivateRoom).
 */
export async function createRoom(
  creatorId: string | null,
  input: NewRoom,
  needsApproval = false,
  /** Salle programmée : la date de début (null = ouverte tout de suite). */
  scheduledFor: Date | null = null,
): Promise<{ id: string }> {
  const { name, topic, isPrivate } = input;
  const waiting = isPrivate && needsApproval;
  const room = await prisma.room.create({
    data: {
      name: name.slice(0, 60),
      topic,
      isPrivate,
      activity: input.activity,
      description: input.description,
      format: input.format,
      level: input.level,
      durationMin: input.durationMin,
      maxParticipants: input.maxParticipants,
      createdById: creatorId,
      pendingApproval: waiting,
      paymentMethod: input.paymentMethod,
      paymentRef: input.paymentRef,
      paymentAmount: input.paymentAmount,
      paymentProofId: input.paymentProofId,
      scheduledFor,
    },
    select: { id: true },
  });

  // Les invités (salle privée) : seulement des membres qui existent, sans l'hôte.
  if (isPrivate && input.invitees.length > 0) {
    const valid = await prisma.user.findMany({
      where: { id: { in: input.invitees.filter((id) => id !== creatorId) } },
      select: { id: true },
    });
    await prisma.roomInvite.createMany({
      data: valid.map((user) => ({ roomId: room.id, userId: user.id })),
      skipDuplicates: true,
    });
  }

  // Salle programmée : la salle vidéo s'ouvrira à l'heure (voir startScheduledRooms).
  if (!waiting && !scheduledFor) {
    try {
      await openLiveKitRoom(room.id, input.maxParticipants);
    } catch (error) {
      await prisma.room.delete({ where: { id: room.id } });
      throw error;
    }
  }

  // Le nom de l'hôte : un membre, ou "Coach" (salle ouverte par l'admin).
  const host = creatorId
    ? ((
        await prisma.user.findUnique({
          where: { id: creatorId },
          select: { name: true },
        })
      )?.name ?? "A member")
    : "Admin";
  const activity = await getActivity(input.activity);

  // Une salle programmée : tout le monde est prévenu, avec la date.
  if (!isPrivate && scheduledFor) {
    await notifyAllMembers(
      {
        kind: "room",
        title: `Scheduled room: ${name.slice(0, 60)}${activity ? ` · ${activity.name}` : ""}`,
        body: `${host} · ${formatWhen(scheduledFor)}. Tap Participate to get a reminder!`,
        link: `/rooms#scheduled-${room.id}`,
      },
      creatorId ?? undefined,
    );
  }

  // Une salle ouverte à tous : on prévient les membres (les salles privées, non).
  if (!isPrivate && !scheduledFor) {
    await notifyAllMembers(
      {
        kind: "room",
        title: activity
          ? `New room: ${name.slice(0, 60)} · ${activity.name}`
          : `New room: ${name.slice(0, 60)}`,
        body: topic
          ? `${host} · ${topic}`
          : `${host} opened a room. Come and practice!`,
        link: `/room/${room.id}`,
      },
      creatorId ?? undefined,
    );
  }

  // Salle privée en attente (paiement à confirmer) : les invités savent déjà qu'ils sont invités.
  // La sonnerie et le lien vers l'appel viennent quand l'admin confirme (voir approvePrivateRoom).
  if (isPrivate && waiting) {
    const invites = await prisma.roomInvite.findMany({
      where: { roomId: room.id },
      select: { userId: true },
    });
    await notifyMembers(
      invites.map((invite) => invite.userId),
      {
        kind: "room",
        title: `${host} invites you to a private room`,
        body: `${name.slice(0, 60)} · It opens when the admin confirms the payment.`,
        link: "/rooms",
      },
      { always: true },
    );
  }

  // Salle privée ouverte tout de suite (par l'admin) : les invités sont prévenus.
  if (isPrivate && !waiting) {
    const invites = await prisma.roomInvite.findMany({
      where: { roomId: room.id },
      select: { userId: true },
    });
    await notifyMembers(
      invites.map((invite) => invite.userId),
      {
        kind: "room",
        title: `${host} invites you to a private room`,
        body: name.slice(0, 60),
        link: `/room/${room.id}`,
      },
      { always: true },
    );
    await ringMembers(
      invites.map((invite) => invite.userId),
      {
        kind: "room",
        title: name.slice(0, 60),
        body: `${host} invites you to a private room`,
        link: `/room/${room.id}`,
      },
    );
  }

  // L'admin voit toutes les salles que les membres ouvrent (publiques et privées).
  if (creatorId) {
    await notifyAdmin({
      kind: "room",
      title: waiting
        ? `${host} asks to open a private room`
        : scheduledFor
          ? `${host} scheduled a room for ${formatWhen(scheduledFor)}`
          : `${host} opened a ${isPrivate ? "private " : ""}room`,
      body: waiting
        ? "Accept or refuse it in Rooms."
        : [activity ? activity.name : null, topic].filter(Boolean).join(" · "),
      link: "/admin/rooms",
    });
  }

  return room;
}

/**
 * Les salles encore ouvertes dans LiveKit, avec le nombre de personnes dedans.
 * Les salles privées des autres sont cachées ; les miennes restent visibles pour moi.
 * viewerId null = l'admin : il voit toutes les salles.
 * Null = serveur vidéo injoignable.
 */
export async function listOpenRooms(
  viewerId: string | null,
): Promise<OpenRoom[] | null> {
  // Jamais pendant un préchargement (la demande était coupée au milieu)
  await connection();
  let liveRooms;
  try {
    liveRooms = await createRoomServiceClient(LIST_TIMEOUT_SECONDS).listRooms();
  } catch (error) {
    console.error("[listOpenRooms] serveur LiveKit indisponible", error);
    return null;
  }

  const open = liveRooms.filter((room) => room.name.startsWith(ROOM_PREFIX));
  if (open.length === 0) return [];

  const rows = await prisma.room.findMany({
    where: {
      id: { in: open.map((room) => room.name.slice(ROOM_PREFIX.length)) },
      pendingApproval: false,
      // Les salles privées : seulement pour leur hôte et leurs invités (l'admin voit tout).
      ...(viewerId
        ? {
            OR: [
              { isPrivate: false },
              { createdById: viewerId },
              { invites: { some: { userId: viewerId } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      topic: true,
      isPrivate: true,
      activity: true,
      format: true,
      durationMin: true,
      scheduledFor: true,
      level: true,
      maxParticipants: true,
      createdAt: true,
      createdById: true,
      createdBy: {
        select: { name: true, profile: { select: { firstName: true } } },
      },
    },
  });

  // Les salles dont le temps est fini : on les cache et on les ferme dans LiveKit.
  const finished = rows.filter(roomIsOver);
  if (finished.length > 0) {
    await Promise.allSettled(finished.map((row) => closeRoom(row.id)));
  }
  const stillOpen = rows.filter((row) => !finished.includes(row));

  const participantsById = new Map(
    open.map((room) => [
      room.name.slice(ROOM_PREFIX.length),
      Number(room.numParticipants),
    ]),
  );

  const [hosts, paid] = await Promise.all([
    memberBadges(stillOpen.map((row) => row.createdById ?? "")),
    viewerId ? paidRooms(viewerId, stillOpen.map((row) => row.id)) : new Set<string>(),
  ]);
  return stillOpen.map((row) => ({
    id: row.id,
    name: row.name,
    topic: row.topic,
    hostName: row.createdBy
      ? (row.createdBy.profile?.firstName ?? row.createdBy.name)
      : "Admin",
    hostStatus: row.createdById ? (hosts.get(row.createdById)?.text ?? "Member") : "Coach",
    participants: participantsById.get(row.id) ?? 0,
    isPrivate: row.isPrivate,
    isMine: viewerId !== null && row.createdById === viewerId,
    paid: paid.has(row.id),
    activity: row.activity,
    format: row.format,
    durationMin: row.durationMin,
    level: row.level,
    endsAt: row.durationMin ? new Date(roomEndsAt(row)!).toISOString() : null,
    maxParticipants: row.maxParticipants,
  }));
}

/** Une salle, si elle existe dans la base. */
export function getRoom(id: string) {
  return prisma.room.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      topic: true,
      activity: true,
      description: true,
      format: true,
      level: true,
      durationMin: true,
      maxParticipants: true,
      createdAt: true,
      createdById: true,
      isPrivate: true,
      pendingApproval: true,
      refusedAt: true,
      scheduledFor: true,
    },
  });
}

/** « Saturday 28 November · 18:00 » (heure de Madagascar). */
export function formatWhen(date: Date): string {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Indian/Antananarivo" }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Indian/Antananarivo" }).format(date);
  return `${day} · ${time}`;
}

export type ScheduledRoom = {
  id: string;
  name: string;
  topic: string | null;
  activity: string | null;
  level: string | null;
  durationMin: number | null;
  maxParticipants: number | null;
  startsAt: string;
  hostName: string;
  /** Le statut et le niveau de l'hôte, ex : « Class Member · A2 » (« Coach » pour l'admin) */
  hostStatus: string;
  /** L'hôte (null = l'admin) et s'il a une photo */
  hostId: string | null;
  hostHasPhoto: boolean;
  isMine: boolean;
  going: number;
  imGoing: boolean;
  /** J'ai déjà payé mon ticket (dès « Participate ») */
  paid: boolean;
  /** Les participants (les 50 premiers) */
  people: { id: string; name: string; hasPhoto: boolean }[];
};

/** Les salles programmées à venir (publiques), la plus proche d'abord. */
export async function listScheduledRooms(viewerId: string | null, take = 20): Promise<ScheduledRoom[]> {
  await connection();
  const rows = await prisma.room.findMany({
    where: { scheduledFor: { gt: new Date() }, isPrivate: false, pendingApproval: false },
    orderBy: { scheduledFor: "asc" },
    take,
    select: {
      id: true,
      name: true,
      topic: true,
      activity: true,
      level: true,
      durationMin: true,
      maxParticipants: true,
      scheduledFor: true,
      createdById: true,
      createdBy: { select: { name: true, profile: { select: { firstName: true, photoType: true } } } },
      _count: { select: { rsvps: true } },
      rsvps: {
        orderBy: { createdAt: "asc" },
        take: 50,
        select: { userId: true, user: { select: { name: true, profile: { select: { firstName: true, lastName: true, photoType: true } } } } },
      },
    },
  });
  const hosts = await memberBadges(rows.map((row) => row.createdById ?? ""));
  const mine = viewerId
    ? new Set(
        (await prisma.roomRsvp.findMany({ where: { userId: viewerId, roomId: { in: rows.map((row) => row.id) } }, select: { roomId: true } })).map(
          (row) => row.roomId,
        ),
      )
    : new Set<string>();
  const paid = viewerId ? await paidRooms(viewerId, rows.map((row) => row.id)) : new Set<string>();
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    topic: row.topic,
    activity: row.activity,
    level: row.level,
    durationMin: row.durationMin,
    maxParticipants: row.maxParticipants,
    startsAt: row.scheduledFor!.toISOString(),
    hostName: row.createdBy ? (row.createdBy.profile?.firstName ?? row.createdBy.name) : "Admin",
    hostStatus: row.createdById ? (hosts.get(row.createdById)?.text ?? "Member") : "Coach",
    hostId: row.createdById,
    hostHasPhoto: Boolean(row.createdBy?.profile?.photoType),
    isMine: viewerId !== null && row.createdById === viewerId,
    going: row._count.rsvps,
    imGoing: mine.has(row.id),
    paid: paid.has(row.id),
    people: row.rsvps.map((rsvp) => ({
      id: rsvp.userId,
      name: rsvp.user.profile ? `${rsvp.user.profile.firstName} ${rsvp.user.profile.lastName}`.trim() : rsvp.user.name,
      hasPhoto: Boolean(rsvp.user.profile?.photoType),
    })),
  }));
}

/** L'hôte annule sa salle programmée : la salle est supprimée, les tickets reviennent, les participants sont prévenus. */
export async function cancelScheduledRoom(roomId: string, userId: string): Promise<void> {
  const room = await prisma.room.findFirst({
    where: { id: roomId, createdById: userId, scheduledFor: { gt: new Date() } },
    select: { id: true, name: true, topic: true, scheduledFor: true, rsvps: { select: { userId: true } } },
  });
  if (!room) return;
  // Deux clics : seul le premier supprime la salle, donc les tickets ne reviennent qu'une fois
  const { count } = await prisma.room.deleteMany({ where: { id: room.id } });
  if (count === 0) return;
  const refunded = new Set<string>();
  for (const rsvp of room.rsvps) {
    try {
      if (await refundRoomJoin(rsvp.userId, room.id, room.topic ?? room.name)) refunded.add(rsvp.userId);
    } catch (error) {
      // Un remboursement raté ne bloque pas les autres
      console.error("[cancelScheduledRoom] refund", room.id, rsvp.userId, error);
    }
  }
  await notifyAdmin({
    kind: "room",
    title: `A scheduled room was cancelled: ${room.name.slice(0, 60)}`,
    body: `It was planned for ${formatWhen(room.scheduledFor!)} · ${room.rsvps.length} people were going.`,
    link: "/admin/rooms",
  });
  const people = room.rsvps.map((rsvp) => rsvp.userId);
  for (const paid of [true, false]) {
    await notifyMembers(
      people.filter((id) => refunded.has(id) === paid),
      {
        kind: "room",
        title: `Cancelled: ${room.name.slice(0, 60)}`,
        body: `The room planned for ${formatWhen(room.scheduledFor!)} was cancelled by the host.${paid ? " Your ticket is back." : ""}`,
        link: "/rooms",
      },
      { always: true },
    );
  }
}

/** L'hôte commence sa salle programmée tout de suite : elle s'ouvre, les participants sont appelés. */
export async function startScheduledRoomNow(roomId: string, userId: string): Promise<boolean> {
  const room = await prisma.room.findFirst({
    where: { id: roomId, createdById: userId, scheduledFor: { gt: new Date() } },
    select: { id: true, name: true, maxParticipants: true, rsvps: { select: { userId: true } } },
  });
  if (!room) return false;
  const now = new Date();
  await prisma.room.update({ where: { id: room.id }, data: { scheduledFor: now, soonNotifiedAt: now, startNotifiedAt: now } });
  await openLiveKitRoom(room.id, room.maxParticipants ?? MAX_PARTICIPANTS);
  const people = room.rsvps.map((rsvp) => rsvp.userId);
  await notifyMembers(
    people,
    { kind: "room", title: `${room.name.slice(0, 60)} is starting now`, body: "The host started early. Tap to join!", link: `/room/${room.id}` },
    { always: true },
  );
  await ringMembers(people, { kind: "room", title: room.name.slice(0, 60), body: "The scheduled room is starting", link: `/room/${room.id}` });
  return true;
}

/**
 * « Je participe » (1 ticket, pris ici) / « je ne participe plus » (le ticket revient) à une salle programmée.
 * Rend un message d'erreur, ou null.
 */
export async function setRoomRsvp(roomId: string, userId: string, going: boolean): Promise<string | null> {
  const room = await prisma.room.findFirst({
    where: { id: roomId, scheduledFor: { gt: new Date() }, isPrivate: false },
    select: {
      id: true,
      name: true,
      topic: true,
      createdById: true,
      scheduledFor: true,
      maxParticipants: true,
      _count: { select: { rsvps: true } },
    },
  });
  if (!room) return "This room already started, or it was cancelled.";
  const label = room.topic ?? room.name;

  if (!going) {
    // Remboursé seulement si sa place existait encore : deux clics ne rendent pas deux tickets
    const { count } = await prisma.roomRsvp.deleteMany({ where: { roomId, userId } });
    if (count > 0) await refundRoomJoin(userId, room.id, label);
    return null;
  }

  // L'hôte est déjà dans sa salle
  if (room.createdById === userId) return null;
  const already = await prisma.roomRsvp.findUnique({ where: { roomId_userId: { roomId, userId } }, select: { userId: true } });
  if (already) return null;
  // Complet (l'hôte prend une place) : on ne fait pas payer pour rien
  if (room.maxParticipants !== null && room._count.rsvps >= room.maxParticipants - 1) return "This room is full.";

  // La place d'abord (une seule par membre : deux clics ne paient pas deux fois), puis le ticket
  const { count } = await prisma.roomRsvp.createMany({ data: [{ roomId, userId }], skipDuplicates: true });
  if (count === 0) return null;
  let unpaid: string | null = "Your ticket could not be used. Please try again.";
  try {
    unpaid = await payRoomJoin(userId, room.id, label);
  } finally {
    if (unpaid) await prisma.roomRsvp.deleteMany({ where: { roomId, userId } });
  }
  if (unpaid) return unpaid;

  // Une nouvelle personne : l'hôte le sait
  if (room.createdById) {
    const who = await prisma.profile.findUnique({ where: { userId }, select: { firstName: true } });
    await notifyMembers([room.createdById], {
      kind: "room",
      title: `${who?.firstName ?? "A member"} is going to your room`,
      body: `${room.name.slice(0, 60)} · ${formatWhen(room.scheduledFor!)}`,
      link: `/rooms#scheduled-${room.id}`,
    });
  }
  return null;
}

/**
 * Appelé chaque minute par le serveur (voir instrumentation) :
 * 10 min avant → rappel aux participants ; à l'heure → la salle vidéo s'ouvre et ça sonne.
 */
export async function startScheduledRooms(): Promise<number> {
  const now = new Date();
  const soon = await prisma.room.findMany({
    where: { scheduledFor: { gt: now, lte: new Date(now.getTime() + 10 * 60 * 1000) }, soonNotifiedAt: null },
    select: { id: true, name: true, createdById: true, rsvps: { select: { userId: true } } },
  });
  for (const room of soon) {
    await prisma.room.update({ where: { id: room.id }, data: { soonNotifiedAt: now } });
    const people = [...room.rsvps.map((r) => r.userId), ...(room.createdById ? [room.createdById] : [])];
    await notifyMembers(
      people,
      { kind: "room", title: `${room.name.slice(0, 60)} starts in 10 minutes`, body: "Get ready: the room opens soon.", link: `/room/${room.id}` },
      { always: true },
    );
  }

  const due = await prisma.room.findMany({
    where: { scheduledFor: { lte: now }, startNotifiedAt: null },
    select: { id: true, name: true, createdById: true, maxParticipants: true, rsvps: { select: { userId: true } } },
  });
  for (const room of due) {
    await prisma.room.update({ where: { id: room.id }, data: { startNotifiedAt: now } });
    try {
      await openLiveKitRoom(room.id, room.maxParticipants ?? MAX_PARTICIPANTS);
    } catch (error) {
      console.warn("[scheduled rooms] could not open", room.id, error);
    }
    const people = [...room.rsvps.map((r) => r.userId), ...(room.createdById ? [room.createdById] : [])];
    await notifyMembers(
      people,
      { kind: "room", title: `${room.name.slice(0, 60)} is starting now`, body: "Tap to join the room.", link: `/room/${room.id}` },
      { always: true },
    );
    await ringMembers(people, { kind: "room", title: room.name.slice(0, 60), body: "The scheduled room is starting", link: `/room/${room.id}` });
  }
  return soon.length + due.length;
}
