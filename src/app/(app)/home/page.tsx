import type { Metadata } from "next";
import { countUnread, markTabRead } from "@/lib/notifications";
import { GuideButton } from "@/components/guide-dialog";
import { getGuideSteps, shouldShowGuide } from "@/lib/guide";
import { markGuideSeenAction } from "../guide-actions";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { delay, PageHeader } from "@/components/app-ui";
import { MemberAvatar } from "@/components/member-avatar";
import { EventCover } from "@/components/event-cover";
import { CountUp } from "@/components/count-up";
import { EventsCarousel } from "./events-carousel";
import { formatWhen, listScheduledRooms } from "@/lib/rooms";
import { ScheduledRoomCard } from "../rooms/scheduled-room-card";
import { getActivityMap } from "@/lib/activities";
import { levelLabel } from "@/lib/room-activities";
import { RegisterButton } from "../events/event-response-buttons";
import { getEventRegistrations } from "@/lib/event-responses";
import { eventTicketsLabel } from "@/lib/event-price";
import { listActiveCalls } from "@/lib/calls";
import { prisma } from "@/lib/prisma";
import { listOpenRooms } from "@/lib/rooms";
import { requireMember } from "@/lib/session";
import { latestPlacement } from "@/lib/placement";
import { LEVEL_NAMES, type Level } from "@/lib/placement-shared";
import { COURSE_OPEN } from "@/lib/course-access";
import { countStories } from "@/lib/stories";
import { PodcastArt, PodcastBadge } from "@/components/podcast-art";
import { TicketChip } from "@/components/ticket-icon";
import { TICKET_COSTS } from "@/lib/tickets-shared";
import Image from "next/image";

export const metadata: Metadata = { title: "Home" };

// Page /home : l'accueil de l'application — un coup d'œil sur le club
// et les grandes tuiles vers chaque section.
export default function HomePage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <HomeDashboard />
    </Suspense>
  );
}

/** Tout ce que l'accueil montre (dépend de l'heure de la requête). */
async function loadHome(userId: string) {
  await connection();
  const soon = new Date(Date.now() - 2 * 60 * 60 * 1000);
  return Promise.all([
    prisma.profile.findUnique({ where: { userId }, select: { photoType: true } }),
    listActiveCalls(userId),
    listOpenRooms(userId),
    prisma.event.findMany({
      where: { kind: "event", status: "published", startsAt: { gte: soon } },
      orderBy: { startsAt: "asc" },
      take: 8,
      select: {
        id: true,
        title: true,
        description: true,
        startsAt: true,
        imageType: true,
        isPaid: true,
        price: true,
        currency: true,
        liveStartedAt: true,
        liveEndedAt: true,
      },
    }),
    prisma.event.count({ where: { kind: "event", status: "published", startsAt: { gte: soon } } }),
    prisma.profile.count({ where: { completedAt: { not: null } } }),
    // Mon dernier test de niveau (la tuile « Take an English course »)
    latestPlacement(userId),
    // Les histoires du podcast
    countStories(),
  ]);
}

async function HomeDashboard() {
  const user = await requireMember();
  // Ce menu est ouvert : sa pastille disparaît
  await markTabRead(user.id, "home");
  const [[profile, activeCalls, rooms, nextEvents, upcomingCount, membersCount, placement, storiesCount], unread, guideSteps, firstVisit] =
    await Promise.all([loadHome(user.id), countUnread(user.id), getGuideSteps(), shouldShowGuide(user.id)]);
  // Mes inscriptions aux prochains événements (pour le bouton Register), et le numéro MVola de l'admin
  const registrations = await getEventRegistrations(nextEvents.map((event) => event.id), user.id);
  // Les salles programmées à venir (les 3 plus proches)
  const scheduled = await listScheduledRooms(user.id, 8);
  const scheduledActivities = await getActivityMap(scheduled.map((room) => room.activity));

  return (
    <>
      <PageHeader
        eyebrow="Welcome back"
        title={
          <>
            Hello, <span className="text-highlight">{user.firstName}</span>
          </>
        }
        subtitle="Ready to practice your English today?"
        // La photo de profil en haut à droite ; les membres sont dans les tuiles plus bas.
        members={false}
        rightTop
        // Téléphone : la photo et le guide sont dans la barre du haut.
        rightOnPhone={false}
        right={
          <div className="flex items-center gap-2.5">
            {/* Le guide "How it works" (s'ouvre tout seul une fois pour un nouveau membre) */}
            <GuideButton steps={guideSteps} autoOpen={firstVisit} onSeen={markGuideSeenAction} />
            <Link href="/profile" aria-label="My profile" className="neu-btn rounded-full">
              <MemberAvatar
                userId={user.id}
                name={user.firstName}
                hasPhoto={Boolean(profile?.photoType)}
                size="size-12"
              />
            </Link>
          </div>
        }
      />

      <div className="space-y-5">
        {/* Un appel t'attend ? C'est la première chose à voir. */}
        {activeCalls.length > 0 && (
          <div className="anim-rise" style={delay(120)}>
            <Link
              href={`/call/${activeCalls[0].id}`}
              className="neu-btn flex items-center gap-3 rounded-3xl bg-gradient-to-r from-brand to-brand-dark p-4 text-white shadow-lg"
            >
              <span className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15">
                <span aria-hidden className="anim-ping absolute inset-0 rounded-full bg-accent/50" />
                <PhoneIcon className="relative size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">
                  {activeCalls[0].startedByMe
                    ? "Your call is in progress"
                    : `${activeCalls[0].startedByName} is calling you`}
                </span>
                <span className="block text-sm text-white/70">Tap to join the video call</span>
              </span>
              <span className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand">
                Join
              </span>
            </Link>
          </div>
        )}

        {/* Les prochains événements : on glisse de gauche à droite */}
        {nextEvents.length > 0 && (
          <section className="anim-rise" style={delay(280)}>
            <div className="mb-2.5 flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                {nextEvents.length > 1 ? "Next classes" : "Next class"}
              </h2>
              <Link href="/events" className="text-xs font-semibold text-white/60 transition hover:text-white">
                See all ›
              </Link>
            </div>
            <EventsCarousel>
              {nextEvents.map((event) => {
                const mine = registrations.get(event.id);
                return (
                  <div
                    key={event.id}
                    className="overflow-hidden rounded-3xl bg-white/5 shadow-[0_22px_45px_-15px_rgba(0,0,0,0.6)] ring-1 ring-white/10"
                  >
                    <Link href={`/events?event=${event.id}`} className="block">
                      <EventCover event={event} className="h-40" />
                      <span className="block px-4 pb-2 pt-3 pr-24 font-display text-base font-bold uppercase leading-snug tracking-wide text-white">
                        {event.title}
                      </span>
                    </Link>
                    {/* S'inscrire (la fenêtre montre d'abord la description complète) */}
                    <div className="px-4 pb-4 pt-1">
                      <RegisterButton
                        eventId={event.id}
                        registered={mine?.mine ?? false}
                        locked={mine?.minePaid ?? false}
                        details={{
                          title: event.title,
                          description: event.description,
                          dateLabel: event.startsAt ? longDate(event.startsAt) : null,
                          priceLabel: eventTicketsLabel(event),
                          isPaid: event.isPaid,
                          imageUrl: event.imageType ? `/api/event/image/${event.id}` : null,
                        }}
                        payment={
                          event.isPaid
                            ? {
                                label: eventTicketsLabel(event),
                                paid: mine?.minePaid ?? false,
                              }
                            : null
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </EventsCarousel>
          </section>
        )}

        {/* Les salles programmées : compte à rebours et « Participate » */}
        {scheduled.length > 0 && (
          <section className="anim-rise" style={delay(320)}>
            <div className="mb-2.5 flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                {scheduled.length > 1 ? "Scheduled rooms" : "Scheduled room"}
              </h2>
              <Link href="/rooms" className="text-xs font-semibold text-white/60 transition hover:text-white">
                See all ›
              </Link>
            </div>
            <EventsCarousel>
              {scheduled.map((room) => {
                const activity = room.activity ? scheduledActivities.get(room.activity) : undefined;
                return (
                  <ScheduledRoomCard
                    key={room.id}
                    room={{
                      ...room,
                      activityName: activity?.name ?? null,
                      activityIcon: activity?.icon ?? null,
                      levelLabel: levelLabel(room.level),
                      whenLabel: formatWhen(new Date(room.startsAt)),
                    }}
                  />
                );
              })}
            </EventsCarousel>
          </section>
        )}

        {/* Les tuiles de couleur, en mosaïque (deux hautes, quatre normales) avec le chiffre du moment */}
        <div className="grid auto-rows-[8.25rem] grid-cols-2 gap-3.5 [grid-auto-flow:dense]">
          {/* Le cours d'anglais : une tuile unique, avec le drapeau en couverture */}
          <CourseTile level={placement?.level ?? null} locked={!COURSE_OPEN} />
          {/* Le podcast : une grande tuile claire, avec le micro et son onde */}
          <PodcastTile count={storiesCount} />
          <Tile
            href="/calls"
            tickets={TICKET_COSTS.call}
            title="Calls"
            value={activeCalls.length}
            unit="now"
            hint="Talk to a member"
            tone="from-accent/60 to-brand/55"
            tall
            delayMs={200}
            icon={<PhoneIcon className="size-4" />}
          />
          <Tile
            href="/rooms"
            tickets={TICKET_COSTS.roomJoin}
            title="Rooms"
            value={rooms === null ? "–" : rooms.length}
            unit="open"
            hint="Group talks"
            tone="from-indigo-400/40 to-navy/70"
            delayMs={280}
            icon={<PeopleIcon className="size-4" />}
          />
          <Tile
            href="/events"
            title="Events"
            value={upcomingCount}
            unit="ahead"
            hint="Classes & news"
            tone="from-brand/60 to-brand-dark/50"
            delayMs={360}
            icon={<CalendarIcon className="size-4" />}
          />
          <Tile
            href="/members"
            title="Members"
            value={membersCount}
            unit="in the club"
            hint="Everyone"
            tone="from-cream/35 via-accent/35 to-accent/15"
            delayMs={440}
            icon={<MembersIcon className="size-4" />}
          />
          <Tile
            href="/notifications"
            title="Notifications"
            value={unread}
            unit="new"
            hint="What's new for you"
            tone="from-rose-400/45 to-brand/55"
            tall
            delayMs={520}
            icon={<BellIcon className="size-4" />}
          />
          <Tile
            href="/profile"
            title="Profile"
            value="Me"
            hint="Your info & photo"
            tone="from-violet-400/35 to-navy/70"
            delayMs={600}
            icon={<UserIcon className="size-4" />}
          />
        </div>
      </div>
    </>
  );
}

/* ---------- Petits morceaux ---------- */

/**
 * Une tuile de couleur : le nom en haut, un grand chiffre, une petite étoile,
 * et un motif léger dans le coin. "tall" = deux fois plus haute.
 */
function Tile({
  href,
  title,
  value,
  unit,
  hint,
  tone,
  tall = false,
  wide = false,
  delayMs,
  icon,
  tickets,
}: {
  href: string;
  /** Ce que coûte l'activité (pastille dorée à la place de l'étoile) */
  tickets?: number;
  title: string;
  value: number | string;
  unit?: string;
  hint: string;
  /** Les couleurs du dégradé (classes Tailwind from-/via-/to-). */
  tone: string;
  tall?: boolean;
  /** Toute la largeur (deux colonnes). */
  wide?: boolean;
  delayMs: number;
  icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      style={delay(delayMs)}
      className={`anim-rise tile-live group relative isolate flex flex-col overflow-hidden rounded-[1.75rem] bg-gradient-to-br ${tone} p-4 text-white shadow-[0_18px_35px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/15 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5 hover:scale-[1.02] hover:shadow-[0_30px_55px_-18px_rgba(0,0,0,0.9)] active:scale-[0.97] ${
        tall ? "row-span-2" : ""
      } ${wide ? "col-span-2" : ""}`}
    >
      {/* Lumière douce (elle respire), reflet qui passe de temps en temps, motif décoratif */}
      <span aria-hidden className="tile-glow absolute -right-16 -top-16 -z-10 size-44 bg-[radial-gradient(closest-side,rgba(255,255,255,0.22),transparent)]" />
      <span aria-hidden className="tile-shine pointer-events-none absolute inset-0 -z-10" style={{ animationDelay: `${delayMs * 4}ms` }} />
      <TilePattern />

      <span className="flex items-start justify-between gap-2">
        <span className="font-display text-[15px] font-bold leading-tight drop-shadow-sm">{title}</span>
        {tickets ? (
          <TicketChip count={tickets} title="Cost" short />
        ) : (
          <SparkleIcon className="size-4 shrink-0 text-white/85 transition-transform duration-500 group-hover:rotate-90" />
        )}
      </span>

      <span className={`flex items-baseline gap-1.5 ${tall ? "mt-auto" : "mt-auto"}`}>
        <span
          className={`font-display font-extrabold leading-none tracking-tight drop-shadow ${
            tall ? "text-6xl" : "text-[2.6rem]"
          }`}
        >
          {typeof value === "number" ? <CountUp value={value} delayMs={delayMs + 150} /> : value}
        </span>
        {unit && <span className="text-xs font-semibold text-white/80">{unit}</span>}
      </span>

      <span className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-white/85">
        <span className="flex size-6 items-center justify-center rounded-lg bg-white/20 transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-125">{icon}</span>
        <span className="break-words">{hint}</span>
      </span>
    </Link>
  );
}

/**
 * La tuile « Take an English course » : pas comme les autres. Le drapeau en couverture (qui bouge
 * doucement comme au vent), un cadre doré, mon niveau dans un hexagone, et un bouton Start / Continue.
 * Verrouillée (cours pas encore ouvert, voir COURSE_OPEN) : un cadenas, « Coming soon », et elle ne s'ouvre pas.
 */
function CourseTile({ level, locked }: { level: Level | null; locked: boolean }) {
  const base =
    "anim-rise group relative isolate col-span-2 row-span-2 flex flex-col overflow-hidden rounded-[1.75rem] text-white shadow-[0_22px_40px_-18px_rgba(0,0,0,0.85)] ring-2 ring-[#e9c46a]/70";
  const content = <CourseTileContent level={level} locked={locked} />;

  if (locked) {
    return (
      <div
        style={delay(120)}
        aria-disabled="true"
        aria-label="English course, coming soon"
        title="Coming soon"
        className={`${base} cursor-not-allowed select-none`}
      >
        {content}
      </div>
    );
  }
  return (
    <Link
      href="/course"
      style={delay(120)}
      className={`${base} transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_0_0_2px_#e9c46a,0_34px_60px_-20px_rgba(0,0,0,0.95)] active:scale-[0.98]`}
    >
      {content}
    </Link>
  );
}

function CourseTileContent({ level, locked }: { level: Level | null; locked: boolean }) {
  return (
    <>
      {/* La couverture : le drapeau, qui ondule doucement */}
      <Image
        src="/course-cover.webp"
        alt=""
        fill
        sizes="(max-width: 640px) 100vw, 512px"
        className="course-flag -z-20 object-cover brightness-[0.72] contrast-[1.08] saturate-[0.8]"
        priority
      />
      {/* Le filtre : une teinte bordeaux, un voile sombre pour bien lire le texte, les bords assombris, un reflet */}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[#5a0a33] mix-blend-color opacity-30" />
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(14,10,40,0.94)_0%,rgba(30,10,45,0.82)_45%,rgba(122,8,46,0.5)_100%)]" />
      <span aria-hidden className="absolute inset-0 -z-10 shadow-[inset_0_0_60px_rgba(0,0,0,0.55)]" />
      <span aria-hidden className="tile-shine pointer-events-none absolute inset-0 -z-10" />

      <span className="flex items-start justify-between gap-3 p-4">
        <span className="rounded-full bg-[#e9c46a] px-2.5 py-1 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#2a0a1c]">
          English course
        </span>
        {/* Mon niveau dans un hexagone doré */}
        <span className="relative flex size-16 shrink-0 items-center justify-center transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110">
          <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full drop-shadow-[0_0_12px_rgba(233,196,106,0.6)]">
            <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#1a0f2e" fillOpacity="0.85" stroke="#e9c46a" strokeWidth="4" />
          </svg>
          {locked ? (
            <LockIcon className="relative size-6 text-[#f3d98b]" />
          ) : (
            <span className={`relative font-display font-extrabold text-[#f3d98b] ${level ? "text-xl" : "text-[11px] uppercase tracking-wider"}`}>
              {level ?? "Test"}
            </span>
          )}
        </span>
      </span>

      <span className="mt-auto p-4 pt-0">
        <span className="block font-display text-[1.75rem] font-extrabold leading-[1.05] drop-shadow">
          Take an <span className="text-[#f3d98b]">English course</span>
        </span>
        <span className="mt-1.5 block text-[13px] font-medium text-white/80">
          {locked
            ? "Lessons, videos & level test are on their way."
            : level
              ? `${LEVEL_NAMES[level]} · lessons, videos & courses`
              : "Take the level test first, then start your lessons."}
        </span>
        {locked ? (
          <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-black/45 px-4 py-2 font-display text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#f3d98b] ring-1 ring-[#e9c46a]/60">
            <LockIcon className="size-4" />
            Coming soon
          </span>
        ) : (
          <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#e9c46a] to-accent px-4 py-2 font-display text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#2a0a1c] shadow-[0_10px_22px_-10px_rgba(233,196,106,0.9)]">
            <CapIcon className="size-4" />
            {level ? "Continue" : "Start the test"}
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="size-4 transition-transform duration-300 group-hover:translate-x-1">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        )}
      </span>

      {/* Verrouillée : un voile sombre par-dessus tout */}
      {locked && <span aria-hidden className="pointer-events-none absolute inset-0 bg-black/25" />}
    </>
  );
}

/**
 * La tuile « Podcast » : la seule tuile claire de l'accueil. Le micro à gauche, son onde qui file
 * jusqu'au bord droit, et le nom en grandes lettres espacées, comme une affiche d'émission.
 */
function PodcastTile({ count }: { count: number }) {
  return (
    <Link
      href="/storytelling"
      style={delay(160)}
      className="anim-rise group relative isolate col-span-2 row-span-2 flex flex-col overflow-hidden rounded-[1.75rem] bg-[radial-gradient(110%_100%_at_15%_10%,#fffaf6_0%,var(--color-cream)_55%,#ffd9c0_100%)] p-4 text-[#2a1238] shadow-[0_22px_40px_-18px_rgba(0,0,0,0.85)] outline-none transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] hover:-translate-y-1.5 hover:shadow-[0_34px_60px_-20px_rgba(0,0,0,0.95)] focus-visible:ring-4 focus-visible:ring-accent active:scale-[0.98]"
    >
      <PodcastArt mic="left" className="absolute inset-x-0 top-6 -z-10 h-40 w-full" />
      <PodcastBadge className="self-end" />

      <span className="mt-auto flex items-end justify-between gap-3">
        <span className="min-w-0">
          <span className="block font-display text-[1.7rem] font-extrabold uppercase leading-none tracking-[0.26em]! min-[380px]:text-[2rem]">Podcast</span>
          <span className="mt-2 block text-xs font-bold uppercase leading-none tracking-[0.5em] text-brand">Storytelling</span>
          <span className="mt-2 block text-[13px] font-semibold leading-tight text-[#2a1238]/80">
            {count === 0 ? "Be the first to tell a story" : `${count} ${count === 1 ? "story" : "stories"} to listen to`}
          </span>
        </span>
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-[0_10px_20px_-8px_rgba(156,11,59,0.8)] transition-transform duration-500 group-hover:scale-110">
          <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-6">
            <path d="M8.5 5.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L9.7 4.9a.8.8 0 0 0-1.2.7Z" />
          </svg>
        </span>
      </span>
    </Link>
  );
}

/** Le motif léger dans le coin (lignes et points, comme un circuit). */
function TilePattern() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 80 80"
      className="absolute -bottom-3 -right-3 -z-10 size-20 text-white/15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    >
      <path d="M10 70h20l10-10h20M20 78V60l8-8h24M40 80V66l6-6h30M60 50v-8l8-8h12" />
      <circle cx="60" cy="60" r="2.2" fill="currentColor" />
      <circle cx="52" cy="52" r="2.2" fill="currentColor" />
      <circle cx="60" cy="42" r="2.2" fill="currentColor" />
      <circle cx="30" cy="70" r="2.2" fill="currentColor" />
    </svg>
  );
}

function SparkleIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2c.4 3.6 1.6 6 3.3 7.7C17 11.4 19.4 12.6 23 13c-3.6.4-6 1.6-7.7 3.3C13.6 18 12.4 20.4 12 24c-.4-3.6-1.6-6-3.3-7.7C7 14.6 4.6 13.4 1 13c3.6-.4 6-1.6 7.7-3.3C10.4 8 11.6 5.6 12 2Z" />
    </svg>
  );
}

/* Icônes fines */

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function CapIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m2 9 10-5 10 5-10 5z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function PhoneIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 1.9Z" />
    </svg>
  );
}

function PeopleIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.8 19a6.2 6.2 0 0 1 12.4 0" />
      <circle cx="17" cy="9.5" r="2.4" />
      <path d="M15.6 14.5a4.9 4.9 0 0 1 5.6 4.5" />
    </svg>
  );
}

function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </svg>
  );
}

function MembersIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <circle cx="12" cy="7.5" r="3" />
      <path d="M6.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="5" cy="10" r="2.1" />
      <path d="M1.8 17.5a3.6 3.6 0 0 1 4-3" />
      <circle cx="19" cy="10" r="2.1" />
      <path d="M22.2 17.5a3.6 3.6 0 0 0-4-3" />
    </svg>
  );
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <path d="M6 9.5a6 6 0 0 1 12 0c0 4.5 1.8 6.5 1.8 6.5H4.2S6 14 6 9.5Z" />
      <path d="M10 19.5a2 2 0 0 0 4 0" />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg {...iconProps} className={className}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

/** « Saturday 28 November · 20:30 » */
function longDate(date: Date): string {
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(date);
  return `${day} · ${time}`;
}
