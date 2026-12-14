import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { StoryCard } from "@/components/story-card";
import { requireAdmin } from "@/lib/admin";
import { markAdminTabRead } from "@/lib/admin-notifications";
import { countStories, listStories } from "@/lib/stories";
import { MicIcon } from "../admin-icons";
import { AdminHeader, delay, EmptyState, Panel } from "../admin-ui";
import { adminDeleteStoryAction, adminDeleteStoryCommentAction } from "./actions";

export const metadata: Metadata = { title: "Podcast · Admin" };

const PAGE = 24;
const MAX_SHOWN = 240;

// Page /admin/stories : écouter les histoires des membres, et supprimer celles qui ne vont pas.
export default function AdminStoriesPage({ searchParams }: PageProps<"/admin/stories">) {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <AdminStories searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminStories({ searchParams }: { searchParams: PageProps<"/admin/stories">["searchParams"] }) {
  await requireAdmin();
  await connection();
  // Ce menu est ouvert : sa pastille disparaît
  await markAdminTabRead("stories");
  const take = Math.min(MAX_SHOWN, Math.max(PAGE, Math.floor(Number((await searchParams).n)) || PAGE));
  const [{ stories, hasMore }, total] = await Promise.all([listStories({ viewerId: null, take }), countStories()]);

  return (
    <>
      <AdminHeader
        eyebrow="Storytelling"
        title="Podcast"
        subtitle={`${total} ${total === 1 ? "story" : "stories"} from the members. Listen to them, and delete the ones that break the club rules.`}
      />
      {stories.length === 0 ? (
        <Panel style={delay(100)}>
          <EmptyState icon={<MicIcon className="size-7" />} title="No story yet" text="You will get a notification when a member publishes one." />
        </Panel>
      ) : (
        <ul className="grid items-start gap-4 lg:grid-cols-2">
          {stories.map((story, index) => (
            // Le menu « ••• » ouvert passe au-dessus de la carte suivante
            <li key={story.id} className="anim-rise relative has-[[aria-expanded=true]]:z-20" style={delay(100 + Math.min(index, 8) * 50)}>
              <StoryCard story={story} authorHref={`/admin/members/${story.author.id}`} deleteAction={adminDeleteStoryAction} deleteCommentAction={adminDeleteStoryCommentAction} />
            </li>
          ))}
        </ul>
      )}
      {hasMore && take < MAX_SHOWN && (
        <p className="mt-6 text-center">
          <Link href={`/admin/stories?n=${take + PAGE}`} scroll={false} className="neu-sm neu-btn inline-flex min-h-11 items-center rounded-full px-6 text-sm font-bold text-white">
            Show more stories
          </Link>
        </p>
      )}
    </>
  );
}
