import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { delay } from "@/components/app-ui";
import { PodcastArt, PodcastBadge } from "@/components/podcast-art";
import { StoryCard } from "@/components/story-card";
import { markTabRead } from "@/lib/notifications";
import { requireMember } from "@/lib/session";
import { listStories, storyLimitMessage } from "@/lib/stories";
import { commentStoryAction, deleteMyStoryAction, deleteStoryCommentAction, reactToStoryAction } from "./actions";
import { StoryComposer } from "./story-composer";

export const metadata: Metadata = { title: "Storytelling" };

/** Combien d'histoires on montre, et combien de plus avec « Show more ». */
const PAGE = 20;
const MAX_SHOWN = 200;

// Page /storytelling (menu « Podcast ») : raconter une histoire en anglais, et écouter celles des autres.
// ?story=<id> : l'histoire d'une notification, montrée en premier. ?n=40 : « Show more ».
export default function StorytellingPage({ searchParams }: PageProps<"/storytelling">) {
  return (
    <>
      <Hero />
      <Suspense fallback={<p className="relative -mt-10 rounded-t-[2rem] bg-[#341547] py-24 text-center text-white/60 max-sm:-mx-4 sm:rounded-3xl">Loading...</p>}>
        <Storytelling searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Le haut de la page : le micro au milieu de l'onde, sur le papier clair du club. */
function Hero() {
  return (
    <header className="anim-rise relative isolate overflow-hidden rounded-[2rem] max-sm:-mx-4 max-sm:rounded-none bg-[radial-gradient(120%_90%_at_50%_0%,#fffaf6_0%,var(--color-cream)_55%,#ffd9c0_100%)] px-4 pb-12 pt-5 text-center shadow-[0_22px_40px_-18px_rgba(0,0,0,0.85)]">
      <PodcastBadge />
      <h1 className="mt-3 font-display text-[2.6rem] font-extrabold leading-none tracking-[-0.03em] text-[#2a1238] sm:text-5xl">Storytelling</h1>
      <p className="mt-2.5 -rotate-2 font-display text-xl font-extrabold leading-tight text-brand sm:text-2xl">
        Share your story,
        <br />
        practise your English!
      </p>
      <PodcastArt mic="center" className="-mx-4 mt-2 block w-[calc(100%+2rem)] max-w-none" />
    </header>
  );
}

async function Storytelling({ searchParams }: { searchParams: PageProps<"/storytelling">["searchParams"] }) {
  const user = await requireMember();
  await connection();
  // Ce menu est ouvert : sa pastille disparaît
  await markTabRead(user.id, "storytelling");
  const params = await searchParams;
  const pinnedId = typeof params.story === "string" ? params.story : null;
  const take = Math.min(MAX_SHOWN, Math.max(PAGE, Math.floor(Number(params.n)) || PAGE));
  const [{ stories, hasMore, pinnedFound }, limitMessage] = await Promise.all([
    listStories({ viewerId: user.id, take, pinnedId }),
    storyLimitMessage(user.id),
  ]);

  return (
    <>
      {/* La carte monte un peu sur le dessin, comme un studio posé devant */}
      <div className="anim-rise relative -mt-10 max-sm:-mx-4" style={delay(120)}>
        <StoryComposer limitMessage={limitMessage} />
      </div>

      <section className="mt-7" aria-labelledby="stories-title">
        <h2 id="stories-title" className="mb-3 px-1 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Listen to the club
        </h2>
        {pinnedId && !pinnedFound && (
          <p className="neu-inset mb-3 rounded-2xl px-4 py-3 text-sm font-medium text-white/80">This story was deleted. Here are the latest ones.</p>
        )}
        {stories.length === 0 ? (
          <div className="neu anim-rise rounded-3xl px-5 py-8 text-center" style={delay(200)}>
            <p className="font-display text-lg font-bold text-white">No story yet</p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-white/70">
              Be the first: press Record audio and talk about your day, a trip, or a person you love.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {stories.map((story, index) => (
              // Le menu « ••• » ouvert passe au-dessus de la carte suivante
              <li key={story.id} className="anim-rise relative has-[[aria-expanded=true]]:z-20" style={delay(180 + Math.min(index, 6) * 60)}>
                <StoryCard
                  story={story}
                  focused={story.id === pinnedId}
                  authorHref={story.mine ? "/profile" : `/members/${story.author.id}`}
                  reactAction={reactToStoryAction}
                  commentAction={commentStoryAction}
                  deleteCommentAction={deleteStoryCommentAction}
                  deleteAction={story.mine ? deleteMyStoryAction : undefined}
                />
              </li>
            ))}
          </ul>
        )}
        {hasMore && take < MAX_SHOWN && (
          <p className="mt-5 text-center">
            <Link
              href={`/storytelling?n=${take + PAGE}`}
              scroll={false}
              className="neu-sm neu-btn inline-flex min-h-11 items-center rounded-full px-6 text-sm font-bold text-white"
            >
              Show more stories
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
