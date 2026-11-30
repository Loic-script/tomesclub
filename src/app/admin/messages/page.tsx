import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin";
import { listConversations } from "@/lib/coach-chat";
import { AdminHeader } from "../admin-ui";
import { MessagesBoard } from "./messages-board";

export const metadata: Metadata = { title: "Messages · Admin" };

// Page /admin/messages : discuter avec chaque membre.
// /admin/messages?m=<id du membre> ouvre directement sa discussion ; ?group=1 ouvre le groupe (notifications).
export default function AdminMessagesPage(props: PageProps<"/admin/messages">) {
  return (
    <>
      {/* Téléphone : ce haut est caché, la discussion prend tout l'écran (voir .admin-top dans globals.css) */}
      <div className="admin-top">
        <AdminHeader eyebrow="Messages" />
      </div>
      <Suspense fallback={<p className="pt-20 text-center text-white/60">Loading...</p>}>
        <Board searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Board({ searchParams }: { searchParams: PageProps<"/admin/messages">["searchParams"] }) {
  await requireAdmin();
  const [{ m, group }, conversations] = await Promise.all([searchParams, listConversations()]);
  return (
    <MessagesBoard initial={conversations} initialUser={typeof m === "string" ? m : null} initialGroup={group === "1"} />
  );
}
