import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { delay, PageHeader } from "@/components/app-ui";
import { latestPlacement } from "@/lib/placement";
import {
  BUSINESS_PATH,
  GENERAL_PATH,
  LEVEL_NAMES,
  LEVELS,
  businessAdvice,
  generalModule,
  weakSections,
} from "@/lib/placement-shared";
import { requireMember } from "@/lib/session";
import { packStatuses } from "@/lib/course-purchases";
import { findPack, LESSON_PACKS } from "@/lib/lessons-shared";
import { privateRoomPayment } from "@/lib/private-room-payment";
import { LessonsSection } from "./lessons-section";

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
  const test = await latestPlacement(user.id);
  if (!test) redirect("/level-test");

  // Les leçons : où en est chaque niveau, le numéro MVola de l'admin, le niveau ouvert au départ
  const [statuses, params] = await Promise.all([packStatuses(user.id), searchParams]);
  const payment = privateRoomPayment();
  const asked = typeof params.pack === "string" ? findPack(params.pack) : null;
  const mine = findPack(test.level);
  const initialPack =
    asked?.id ?? (mine && mine.modules.length > 0 ? mine.id : (LESSON_PACKS.find((p) => p.modules.length > 0)?.id ?? "A1"));

  const level = LEVELS.indexOf(test.level);
  // Le module Business English conseillé : BE-1 jusqu'à B1, BE-2 en B2, BE-3 à partir de C1
  const business = test.business === null ? -1 : LEVELS.indexOf(test.business);
  const businessNow = business < 0 ? -1 : business <= 2 ? 0 : business === 3 ? 1 : 2;
  const weak = weakSections(test);
  const takenOn = new Date(test.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <PageHeader
        eyebrow="English course"
        title={
          <>
            Take an <span className="text-highlight">English course</span>
          </>
        }
        subtitle="Lessons, videos and courses that match your level."
        members={false}
        keepOnPhone
      />

      <div className="space-y-5">
        {/* Mon niveau */}
        <section
          style={delay(120)}
          className="anim-rise relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-accent/55 via-brand/60 to-navy/70 p-5 text-white shadow-[0_24px_45px_-24px_rgba(0,0,0,0.8)] ring-1 ring-white/15"
        >
          <span aria-hidden className="tile-glow absolute -right-12 -top-12 -z-10 size-40 rounded-full bg-white/20 blur-2xl" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/80">Your level</p>
          <div className="mt-3 flex items-center gap-4">
            <span className="pt-pop flex size-20 shrink-0 items-center justify-center rounded-full bg-white font-display text-4xl font-extrabold text-brand shadow-[0_0_0_8px_rgba(255,255,255,0.14)]">
              {test.level}
            </span>
            <div className="min-w-0">
              <p className="font-display text-2xl font-extrabold leading-tight">{LEVEL_NAMES[test.level]}</p>
              <p className="mt-0.5 text-[13px] text-white/80">Level test of {takenOn}</p>
            </div>
          </div>
          <p className="mt-4 rounded-2xl bg-white/12 px-4 py-3 text-[14px] leading-snug ring-1 ring-white/15">
            <b>Start with:</b> {generalModule(test.level)}
            {weak.length > 0 && (
              <>
                <br />
                <b>To strengthen:</b> {weak.join(", ")}
              </>
            )}
          </p>
          <Link
            href="/level-test"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-brand transition hover:-translate-y-0.5"
          >
            <RetakeIcon className="size-4" />
            Retake the level test
          </Link>
        </section>

        {/* Mon parcours général */}
        <Card title="Your course path" hint="General English, from A1 to C2" delayMs={200} icon={<PathIcon className="size-4" />}>
          <ol className="space-y-2">
            {GENERAL_PATH.map((step, i) => (
              <PathStep key={step.level} code={step.level} title={step.title} state={i < level ? "done" : i === level ? "now" : "next"} />
            ))}
          </ol>
        </Card>

        {/* Business English */}
        <Card title="Business English" hint={businessAdvice(test.business)} delayMs={280} icon={<BriefcaseIcon className="size-4" />}>
          <ol className="space-y-2">
            {BUSINESS_PATH.map((step, i) => (
              <PathStep
                key={step.code}
                code={step.code}
                title={`${step.title} (${step.level})`}
                state={businessNow < 0 ? "next" : i < businessNow ? "done" : i === businessNow ? "now" : "next"}
              />
            ))}
          </ol>
        </Card>

        {/* Les leçons : modules 1-2 gratuits, les autres premium (paiement MVola confirmé par l'admin) */}
        <LessonsSection
          packs={LESSON_PACKS}
          statuses={statuses}
          myLevel={test.level}
          initialPack={initialPack}
          mvola={payment.mvola}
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

/** Une étape du parcours : faite, en cours (mon niveau), ou à venir. */
function PathStep({ code, title, state }: { code: string; title: string; state: "done" | "now" | "next" }) {
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1 transition ${
        state === "now" ? "bg-white/15 ring-accent/70" : state === "done" ? "bg-white/5 ring-white/10" : "bg-transparent ring-white/10"
      }`}
    >
      <span
        className={`flex h-9 min-w-12 shrink-0 items-center justify-center rounded-xl px-2 font-display text-sm font-extrabold ${
          state === "now" ? "bg-accent text-[#3a0518]" : state === "done" ? "bg-white/15 text-white" : "bg-white/5 text-white/55"
        }`}
      >
        {code}
      </span>
      <span className={`min-w-0 flex-1 text-[14px] font-semibold ${state === "next" ? "text-white/60" : "text-white"}`}>{title}</span>
      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
          state === "now" ? "bg-accent text-[#3a0518]" : state === "done" ? "bg-emerald-400/20 text-emerald-200" : "bg-white/5 text-white/50"
        }`}
      >
        {state === "now" ? "Your level" : state === "done" ? "Below your level" : "Next"}
      </span>
    </li>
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
function PathIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="5" r="2" />
      <path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7" />
    </svg>
  );
}
function BriefcaseIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <rect x="3" y="7" width="18" height="13" rx="3" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" />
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
