import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/app-ui";
import { MessagesHub } from "@/components/messages-hub";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Messages" };

// Page /group : la messagerie (Coach ou Groupe Tomes Club). Téléphone : menu « Messages » du rail.
// /group?open=group ouvre directement le groupe (lien des notifications) ; ?open=coach la discussion avec le coach.
export default function MessagesPage(props: PageProps<"/group">) {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <MessagesHome searchParams={props.searchParams} />
    </Suspense>
  );
}

async function MessagesHome({ searchParams }: { searchParams: PageProps<"/group">["searchParams"] }) {
  await requireMember();
  const { open } = await searchParams;
  return (
    <>
      <PageHeader eyebrow="Community" title="Messages" subtitle="Talk with the coach or with the whole club." members={false} />
      <MessagesHub variant="page" initialOpen={open === "group" || open === "coach" ? open : null} />
    </>
  );
}
