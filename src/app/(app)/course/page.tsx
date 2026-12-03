import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { delay } from "@/components/app-ui";
import { latestPlacement } from "@/lib/placement";
import { LEVEL_NAMES, generalModule, weakSections } from "@/lib/placement-shared";
import { requireMember } from "@/lib/session";
import { COURSE_OPEN } from "@/lib/course-access";
import { becomeStudent } from "@/lib/user-roles";
import { packStatuses } from "@/lib/course-purchases";
import { findPack, LESSON_PACKS } from "@/lib/lessons-shared";
import { privateRoomPayment } from "@/lib/private-room-payment";
import { LessonsSection } from "./lessons-section";
import { MagicCircle, StarSky } from "./game-art";

export const metadata: Metadata = { title: "English course" };

// Page /course : « Take an English course ». Le test de niveau est obligatoire la première fois :
// sans test, on part directement au test (en plein écran). Ensuite : mon niveau, mon parcours,
// les leçons et les vidéos.
export default function CoursePage({ searchParams }: PageProps<"/course">) {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <Course searchParams={searchParams} />
    </Suspense>
  );
}

async function Course({ searchParams }: { searchParams: PageProps<"/course">["searchParams"] }) {
  const user = await requireMember();
  // Le cours n'est pas encore ouvert aux membres (voir COURSE_OPEN)
  if (!COURSE_OPEN) redirect("/home");
  const test = await latestPlacement(user.id);
  if (!test) redirect("/level-test");
  // Il suit l'English course : un Member devient Student (rattrape ceux qui ont passé le test avant cette règle)
  await becomeStudent(user.id);

  // Les leçons : où en est chaque niveau, le numéro MVola de l'admin, le niveau ouvert au départ
  const [statuses, params] = await Promise.all([packStatuses(user.id), searchParams]);
  const payment = privateRoomPayment();
  const asked = typeof params.pack === "string" ? findPack(params.pack) : null;
  const mine = findPack(test.level);
  // L'onglet ouvert au départ : celui demandé dans l'adresse, sinon le niveau du membre (A2 -> onglet A2)
  const initialPack = asked?.id ?? mine?.id ?? LESSON_PACKS[0].id;

  const weak = weakSections(test);
  const takenOn = new Date(test.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div className="space-y-5">
        {/* Mon niveau, comme une carte de joueur dans un jeu */}
        <section
          style={delay(120)}
          className="game-sky game-gold anim-rise relative isolate overflow-hidden rounded-[2rem] p-5 text-white"
        >
          <StarSky />
          <MagicCircle className="pointer-events-none absolute -right-20 -top-16 -z-10 size-64 opacity-20" />
          <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.28em] text-[#e9c46a]">Player card</p>
          <div className="mt-3 flex items-center gap-4">
            {/* L'emblème du rang : un hexagone doré */}
            <span className="pt-pop relative flex size-24 shrink-0 items-center justify-center">
              <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full drop-shadow-[0_0_14px_rgba(233,196,106,0.55)]">
                <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#1a0f2e" stroke="#e9c46a" strokeWidth="3" />
                <polygon points="50,13 84,32 84,68 50,87 16,68 16,32" fill="none" stroke="#e9c46a" strokeOpacity="0.45" strokeWidth="1.2" />
              </svg>
              <span className="relative font-display text-[2rem] font-extrabold text-[#f3d98b]">{test.level}</span>
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/55">Rank</p>
              <p className="font-display text-2xl font-extrabold leading-tight text-[#f3d98b]">{LEVEL_NAMES[test.level]}</p>
              <p className="mt-0.5 text-[12.5px] text-white/65">Level test of {takenOn}</p>
            </div>
          </div>

          <div className="mt-4 space-y-2 rounded-2xl bg-black/35 p-3.5 ring-1 ring-[#e9c46a]/25">
            <p className="flex items-start gap-2 text-[13.5px] leading-snug">
              <span className="mt-0.5 shrink-0 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#e9c46a]">Quest</span>
              <span className="text-white/90">{generalModule(test.level)}</span>
            </p>
            {weak.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-rose-300">Train</span>
                {weak.map((name) => (
                  <span key={name} className="rounded-full bg-rose-400/15 px-2.5 py-0.5 text-[11.5px] font-bold text-rose-200 ring-1 ring-rose-300/25">
                    {name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/level-test"
            className="group mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 font-display text-[13px] font-extrabold uppercase tracking-[0.14em] text-[#f3d98b] ring-1 ring-[#e9c46a]/60 transition hover:bg-[#e9c46a]/10 hover:text-white"
          >
            <RetakeIcon className="size-4 transition-transform duration-500 group-hover:-rotate-180" />
            Retake the level test
          </Link>
        </section>

        {/* Les leçons : modules 1-2 gratuits, les autres premium (paiement MVola confirmé par l'admin) */}
        <LessonsSection
          packs={LESSON_PACKS}
          statuses={statuses}
          myLevel={test.level}
          initialPack={initialPack}
          mvola={payment.mvola}
          orange={payment.orange}
          receiver={payment.receiver}
        />

        {/* Les vidéos : ajoutées par le coach */}
        <Card title="Videos" hint={`For level ${test.level}`} delayMs={440} icon={<VideoIcon className="size-4" />}>
          <Empty>No videos yet. Your coach will add your videos here.</Empty>
        </Card>
      </div>
    </>
  );
}

/* ---------- Petits morceaux ---------- */

function Card({ title, hint, delayMs, icon, children }: { title: string; hint: string; delayMs: number; icon: ReactNode; children: ReactNode }) {
  return (
    <section style={delay(delayMs)} className="neu anim-rise rounded-3xl px-4 py-5 sm:p-5">
      <div className="mb-3 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">{icon}</span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold leading-tight text-white">{title}</h2>
          <p className="text-[13px] text-white/60">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-white/15 px-4 py-5 text-center text-[14px] text-white/60">{children}</p>;
}

const svg = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
function RetakeIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}
function VideoIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <rect x="2" y="6" width="14" height="12" rx="3" />
      <path d="m16 10 6-3v10l-6-3" />
    </svg>
  );
}
