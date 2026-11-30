import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/app-ui";
import { GroupChat } from "@/components/group-chat";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Group chat" };

// Page /group : le chat de groupe de tout le club.
export default function GroupPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <GroupHome />
    </Suspense>
  );
}

async function GroupHome() {
  await requireMember();
  return (
    <>
      <PageHeader eyebrow="Community" title="Group chat" subtitle="One chat for the whole club." members={false} />
      <GroupChat />
    </>
  );
}
