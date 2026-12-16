import { UiCalendar } from "@/components/ui-icons";
import type { Metadata } from "next";
import { markTabRead } from "@/lib/notifications";
import { roomCreateRights } from "@/lib/ticket-rules";
import { formatTickets, MEMBER_WEEKLY_ROOM_CREATES, TICKET_COSTS } from "@/lib/tickets-shared";
import { TicketChip } from "@/components/ticket-icon";
import { PlanUpsell } from "@/components/plan-upsell";
import { listInvitableMembers, privateModeFor } from "@/lib/private-rooms";
import { ActivityIcon } from "@/components/activity-icon";
import Link from "next/link";
import { Suspense } from "react";
import { delay, GlassCard, PageHeader } from "@/components/app-ui";
import { RoomProgress, RoomTimeLeft } from "@/components/room-timer";
import { getActivityMap, listActivities } from "@/lib/activities";
import { levelLabel } from "@/lib/room-activities";
import { formatWhen, listOpenRooms, listScheduledRooms } from "@/lib/rooms";
import { ScheduledRoomCard } from "./scheduled-room-card";
import { requireMember } from "@/lib/session";
import { CreateRoomForm } from "./create-room-form";
import { DeleteRoomButton } from "./delete-room-button";

export const metadata: Metadata = { title: "Rooms" };

// Page /rooms : les salles de groupe ouvertes, et en créer une.
export default function RoomsPage({ searchParams }: PageProps<"/rooms">) {
  return (
    <Suspense
      fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}
    >
      <RoomsHome searchParams={searchParams} />
    </Suspense>
  );
}

async function RoomsHome({ searchParams }: { searchParams: PageProps<"/rooms">["searchParams"] }) {
  const user = await requireMember();
  // Ce menu est ouvert : sa pastille disparaît
  await markTabRead(user.id, "rooms");
  const params = await searchParams;
  const refused = params.refused === "1";
  const justScheduled = typeof params.scheduled === "string" ? params.scheduled : null;
  const [rooms, activities, privateMode, members, scheduled, createRights] = await Promise.all([
    listOpenRooms(user.id),
    listActivities(),
    privateModeFor(user.id),
    listInvitableMembers(user.id),
    listScheduledRooms(user.id),
    roomCreateRights(user.id),
  ]);
  const activityByKey = await getActivityMap([...(rooms ?? []), ...scheduled].map((room) => room.activity));

  return (
    <>
      <PageHeader
        eyebrow="Group practice"
        title="Rooms"
        subtitle="Group conversations, open to every member."
      />

      <div className="space-y-5">
        {/* La salle privée a été refusée par l'admin */}
        {refused && (
          <div className="anim-rise flex items-start gap-3 rounded-2xl bg-amber-400/10 p-4 text-sm text-amber-100 ring-1 ring-amber-300/30">
            <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-bold text-navy">!</span>
            <div>
              <p className="font-semibold text-amber-50">Your private room was not approved</p>
              <p className="mt-0.5 text-amber-100/80">
                The admin refused it, so it is closed. You can open a public room, or write to the admin.
              </p>
            </div>
          </div>
        )}

        <div className="anim-rise" style={delay(150)}>
          {createRights.allowed ? (
            <>
            {createRights.weekly && (
              <p className="mb-2 px-1 text-xs font-semibold text-white/70">Member: you can create {MEMBER_WEEKLY_ROOM_CREATES} room a week.</p>
            )}
            <CreateRoomForm
              activities={activities}
              privateMode={privateMode}
              members={members}
              ticketCost={TICKET_COSTS.roomCreate}
            />
            </>
          ) : (
            // Member qui a déjà créé sa salle de la semaine
            <PlanUpsell
              icon={<HostIcon />}
              plans={["class", "pro"]}
              title="Create more rooms"
              text="Choose the activity, the theme and the level. You host, the others join."
              ticketNote={`${formatTickets(TICKET_COSTS.roomCreate)} per room`}
              footnote={`You created your room of the week. Next one on Monday.`}
            />
          )}
        </div>

        {/* Les salles programmées : tout le monde les voit, et peut dire « je participe »
            (elles ne dépendent pas du serveur vidéo : elles s'affichent toujours) */}
        {(
          <section className="anim-rise space-y-3" style={delay(220)}>
            <h2 className="flex items-center gap-2 px-1 font-display text-lg font-bold text-white">
              Scheduled
              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-xs font-bold text-accent">{scheduled.length}</span>
            </h2>
            {justScheduled && (
              <p className="rounded-2xl bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-100 ring-1 ring-emerald-400/30">
                ✓ Your room is scheduled. Everyone was notified, and it opens by itself at the time.
              </p>
            )}
            {scheduled.length === 0 && (
              <GlassCard className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-xl" aria-hidden>
                  <UiCalendar className="size-5 text-accent" />
                </span>
                <p className="text-sm text-white/65">
                  No room scheduled yet. Tap <b className="text-white">Create a room</b>, then{" "}
                  <b className="text-white">Schedule for later</b> to plan one.
                </p>
              </GlassCard>
            )}
            <ul className="space-y-3">
              {scheduled.map((room) => {
                const activity = room.activity ? activityByKey.get(room.activity) : undefined;
                return (
                  <li key={room.id}>
                    <ScheduledRoomCard
                      highlight={room.id === justScheduled}
                      room={{
                        ...room,
                        activityName: activity?.name ?? null,
                        activityIcon: activity?.icon ?? null,
                        levelLabel: levelLabel(room.level),
                        whenLabel: formatWhen(new Date(room.startsAt)),
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="anim-rise space-y-3" style={delay(280)}>
          <h2 className="px-1 font-display text-lg font-bold text-white">
            Open rooms
          </h2>

          {rooms === null ? (
            <GlassCard>
              <p className="text-sm text-amber-300">
                The video server is not running, so rooms are unavailable right
                now.
              </p>
            </GlassCard>
          ) : rooms.length === 0 ? (
            <GlassCard>
              <p className="text-center text-sm text-white/60">
                No open room right now. Be the first to create one!
              </p>
            </GlassCard>
          ) : (
            <ul className="space-y-4">
              {rooms.map((room, index) => {
                const activity = room.activity ? activityByKey.get(room.activity) : undefined;
                const level = levelLabel(room.level);
                const isFull =
                  room.maxParticipants !== null && room.participants >= room.maxParticipants;
                const chips = [
                  level,
                  room.format,
                  room.durationMin ? `${room.durationMin} min` : null,
                ].filter((chip): chip is string => Boolean(chip));
                return (
                  <li key={room.id} className="anim-rise" style={delay(320 + index * 80)}>
                    <article className="neu group overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-0.5">
                      <div className="flex gap-4 p-5 pb-4">
                        {/* L activité, en grande icône */}
                        <span
                          title={activity?.name}
                          className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-brand font-display text-xl font-bold text-white shadow-lg ring-1 ring-white/20"
                        >
                          {activity ? (
                            <ActivityIcon icon={activity.icon} className="size-7 drop-shadow" />
                          ) : (
                            (room.name[0]?.toUpperCase() ?? "R")
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {activity && (
                              <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                                {activity.name}
                              </span>
                            )}
                            {room.isPrivate && (
                              <span className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent">
                                <LockIcon /> Private
                              </span>
                            )}
                          </div>
                          <h3 className="break-words font-display text-lg font-bold leading-snug text-white">
                            {room.name}
                          </h3>
                          {room.topic && (
                            <p className="mt-1 text-sm leading-5 text-white/80">
                              <span aria-hidden className="text-accent">“</span>
                              {room.topic}
                              <span aria-hidden className="text-accent">”</span>
                            </p>
                          )}
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-white/55">
                            <span>
                              Hosted by {room.isMine ? "you" : room.hostName}
                              <span className="text-white/40"> · {room.hostStatus}</span>
                            </span>
                            <span aria-hidden>·</span>
                            <span className="inline-flex items-center gap-1.5">
                              <PeopleDot />
                              <span className={isFull ? "font-semibold text-accent" : ""}>
                                {room.participants}
                                {room.maxParticipants !== null && `/${room.maxParticipants}`}
                              </span>{" "}
                              {isFull ? "· full" : "in the room"}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Le niveau, le format, la durée */}
                      {chips.length > 0 && (
                        <ul className="flex flex-wrap gap-1.5 px-5 pb-4">
                          {chips.map((chip) => (
                            <li
                              key={chip}
                              className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/75 ring-1 ring-white/10"
                            >
                              {chip}
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Le temps restant et le bouton */}
                      <div className="flex items-center gap-3 border-t border-white/10 bg-white/[0.03] px-5 py-3">
                        <div className="min-w-0 flex-1">
                          {room.endsAt ? (
                            <RoomTimeLeft endsAt={room.endsAt} refreshOnEnd />
                          ) : (
                            <span className="text-xs text-white/50">No time limit</span>
                          )}
                          {room.isPrivate && room.isMine && (
                            <p className="mt-1 break-words text-[11px] text-white/45">
                              Share the room link to invite people.
                            </p>
                          )}
                        </div>
                        {room.isMine && <DeleteRoomButton roomId={room.id} />}
                        {isFull ? (
                          <span className="shrink-0 rounded-full bg-white/10 px-5 py-2 text-sm font-bold text-white/50">
                            Full
                          </span>
                        ) : (
                          <Link
                            href={`/room/${room.id}`}
                            prefetch={false}
                            className="neu-btn inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-5 py-2 text-sm font-bold text-white shadow-md"
                          >
                            Join
                            {/* Salle publique d'un autre, pas encore payée : 1 ticket (une seule fois) */}
                            {!room.isMine && !room.isPrivate && !room.paid && <TicketChip count={TICKET_COSTS.roomJoin} title="Cost" />}
                          </Link>
                        )}
                      </div>

                      {room.endsAt && room.durationMin && (
                        <RoomProgress endsAt={room.endsAt} durationMin={room.durationMin} />
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function PeopleDot() {
  return <span aria-hidden className="size-1.5 rounded-full bg-green-400" />;
}

function LockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-3"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** L'hôte et son groupe : une grande tête devant, deux petites derrière (créer sa salle). */
function HostIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M4.2 11.8a2.6 2.6 0 1 1 1.8-4.6M19.8 11.8a2.6 2.6 0 1 0-1.8-4.6" />
      <path d="M1.8 17.5a4.4 4.4 0 0 1 2.6-3.4M22.2 17.5a4.4 4.4 0 0 0-2.6-3.4" />
    </svg>
  );
}
