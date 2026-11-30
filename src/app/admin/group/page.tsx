import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupChat } from "@/components/group-chat";
import { requireAdmin } from "@/lib/admin";
import { AdminHeader } from "../admin-ui";

export const metadata: Metadata = { title: "Group chat" };

// Page /admin/group : le coach écrit dans le chat de groupe du club (et peut effacer un message).
export default function AdminGroupPage() {
  return (
    <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
      <AdminGroup />
    </Suspense>
  );
}

async function AdminGroup() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-3xl">
      <AdminHeader eyebrow="Community" title="Group chat" subtitle="Everyone in the club reads it. You write as Coach Rindra." />
      <GroupChat coach />
    </div>
  );
}
