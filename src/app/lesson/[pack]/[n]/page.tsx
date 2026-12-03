import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { canOpenModule } from "@/lib/course-purchases";
import { loadLessonHtml } from "@/lib/lessons";
import { findPack, isFreeModule } from "@/lib/lessons-shared";
import { latestPlacement } from "@/lib/placement";
import { requireMember } from "@/lib/session";
import { COURSE_OPEN } from "@/lib/course-access";

export const metadata: Metadata = { title: "Lesson" };

// Page /lesson/<niveau>/<module> : une leçon en plein écran (le fichier du coach, tel quel),
// avec une barre en haut pour revenir aux leçons et passer au module suivant.
// Modules 1-2 : gratuits. Les autres : seulement si le niveau est payé (confirmé par l'admin).
export default function LessonPage({ params }: PageProps<"/lesson/[pack]/[n]">) {
  return (
    <main className="flex h-dvh flex-col bg-[#f8f2f1]">
      <Suspense fallback={<p className="m-auto text-[#6b6270]">Loading the lesson...</p>}>
        {params.then(({ pack, n }) => (
          <Lesson packId={pack} n={Number(n)} />
        ))}
      </Suspense>
    </main>
  );
}

async function Lesson({ packId, n }: { packId: string; n: number }) {
  const user = await requireMember();
  // Le cours n'est pas encore ouvert aux membres (voir COURSE_OPEN)
  if (!COURSE_OPEN) redirect("/home");
  // Le test de niveau d'abord
  if (!(await latestPlacement(user.id))) redirect("/level-test");

  const pack = findPack(packId.toUpperCase());
  const lesson = pack?.modules.find((m) => m.n === n);
  if (!pack || !lesson) notFound();
  if (!(await canOpenModule(user.id, pack.id, n))) redirect(`/course?pack=${pack.id}#lessons`);

  const html = await loadLessonHtml(pack.id, n);
  if (!html) notFound();

  const index = pack.modules.findIndex((m) => m.n === n);
  const prev = pack.modules[index - 1] ?? null;
  const next = pack.modules[index + 1] ?? null;
  // Le module suivant est-il ouvert pour ce membre ?
  const nextOpen = next ? isFreeModule(next.n) || (await canOpenModule(user.id, pack.id, next.n)) : false;

  return (
    <>
      <header className="relative z-10 border-b-4 border-accent bg-[linear-gradient(135deg,#4a0620,#7a082e_45%,#9c0b3b)] text-white shadow-[0_12px_30px_-18px_rgba(74,6,32,0.9)]">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-3 pb-2.5 pt-[max(0.6rem,env(safe-area-inset-top))] sm:px-4">
          <Link
            href={`/course?pack=${pack.id}#lessons`}
            aria-label="Back to my lessons"
            title="Back to my lessons"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition hover:bg-white/20"
          >
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
              {pack.label} · Module {lesson.n} / {pack.modules.length}
            </p>
            <p className="truncate font-display text-lg font-extrabold leading-tight sm:text-xl">{lesson.title}</p>
          </div>
          <nav aria-label="Modules" className="flex shrink-0 items-center gap-1.5">
            {prev ? (
              <Link
                href={`/lesson/${pack.id}/${prev.n}`}
                aria-label={`Previous: ${prev.title}`}
                className="flex size-10 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15 transition hover:bg-white/20"
              >
                <Chevron className="size-5 rotate-180" />
              </Link>
            ) : (
              <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-white/5 text-white/30">
                <Chevron className="size-5 rotate-180" />
              </span>
            )}
            {next && (
              <Link
                href={nextOpen ? `/lesson/${pack.id}/${next.n}` : `/course?pack=${pack.id}#lessons`}
                aria-label={nextOpen ? `Next: Module ${next.n}, ${next.title}` : `Module ${next.n} is premium: unlock it`}
                title={next.title}
                className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-extrabold text-brand transition hover:-translate-y-0.5"
              >
                {!nextOpen && <LockIcon className="size-3.5" />}
                Module {next.n}
                <Chevron className="size-4" />
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* La leçon du coach. Elle a besoin du micro (« Record ») et de la voix de l'appareil.
          Ces fichiers viennent du coach (contenu de confiance) : allow-same-origin est nécessaire pour le micro. */}
      <iframe
        title={`${pack.label} · Module ${lesson.n} · ${lesson.title}`}
        srcDoc={html}
        sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-modals allow-top-navigation-by-user-activation"
        allow="microphone; autoplay; fullscreen"
        className="w-full flex-1 border-0 bg-white"
      />
    </>
  );
}

function Chevron({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
function LockIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
