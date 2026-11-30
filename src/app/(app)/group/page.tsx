import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/app-ui";
import { MessagesHub } from "@/components/messages-hub";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Messages" };

// Page /group : la messagerie (Coach ou Groupe Tomes Club). Téléphone : menu « Messages » du rail.
export default function MessagesPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <MessagesHome />
    </Suspense>
  );
}

async function MessagesHome() {
  await requireMember();
  return (
    <>
      <PageHeader eyebrow="Community" title="Messages" subtitle="Talk with the coach or with the whole club." members={false} />
      <MessagesHub variant="page" />
    </>
  );
}
