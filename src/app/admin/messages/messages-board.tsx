"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChatThread } from "@/components/chat-thread";
import { GroupChat, GroupIcon, useGroupLast } from "@/components/group-chat";
import { MemberAvatar } from "@/components/member-avatar";
import type { ChatMessage, Conversation } from "@/lib/chat-types";
import { ChatIcon, SearchIcon } from "../admin-icons";

// La messagerie de l'admin : la liste des membres à gauche, la discussion à droite.
// Sur téléphone : la liste, puis la discussion en plein écran (bouton retour).

const LIST_MS = 8000;
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** "12:29" si c'est aujourd'hui, sinon "12 Nov". */
function shortTime(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? timeFormat.format(date) : dateFormat.format(date);
}

export function MessagesBoard({
  initial,
  initialUser,
  initialGroup = false,
}: {
  initial: Conversation[];
  initialUser: string | null;
  /** Ouvrir tout de suite le groupe (lien d'une notification) */
  initialGroup?: boolean;
}) {
  const [conversations, setConversations] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialUser && initial.some((item) => item.userId === initialUser) ? initialUser : null,
  );
  const [search, setSearch] = useState("");
  // Le groupe Tomes Club (1re ligne de la liste)
  const [groupOpen, setGroupOpen] = useState(initialGroup);
  const { last: groupLast, unread: groupUnread } = useGroupLast(true, groupOpen);
  const groupFresh = groupUnread > 0 && !groupOpen;

  // La liste se met à jour toute seule (nouveaux messages, pastilles).
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/admin/chat", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { conversations?: Conversation[] };
        if (alive && data.conversations) setConversations(data.conversations);
      } catch {
        // Pas de réseau : on réessaie au prochain tour.
      }
    };
    const timer = setInterval(load, LIST_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const selected = conversations.find((item) => item.userId === selectedId) ?? null;

  // Téléphone : une conversation ouverte prend tout l'écran (la barre du bas se cache).
  const chatOpen = selected !== null || groupOpen;
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("admin-chat-open", chatOpen);
    return () => root.classList.remove("admin-chat-open");
  }, [chatOpen]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? conversations.filter((item) => item.name.toLowerCase().includes(query)) : conversations;
  }, [conversations, search]);

  /** Mon message vient de partir : la discussion remonte en haut de la liste. */
  function onSent(message: ChatMessage) {
    setConversations((list) => {
      const updated = list.map((item) =>
        item.userId === selectedId
          ? { ...item, lastBody: message.body, lastFromCoach: true, lastAt: message.createdAt, unread: 0 }
          : item,
      );
      return [...updated].sort((a, b) => {
        if (a.lastAt && b.lastAt) return a.lastAt < b.lastAt ? 1 : -1;
        if (a.lastAt) return -1;
        if (b.lastAt) return 1;
        return a.name.localeCompare(b.name);
      });
    });
  }

  return (
    // Téléphone : la discussion prend tout l'écran (le haut de la page est caché, la barre du bas reste par-dessus).
    <div data-chat-board className="neu anim-rise -mx-4 -mb-32 -mt-6 max-sm:-mb-4 grid h-dvh min-h-[440px] overflow-hidden max-lg:!border-0 sm:-mx-6 lg:mx-0 lg:-mb-8 lg:mt-0 lg:h-[calc(100dvh-6.5rem)] lg:grid-cols-[320px_1fr] lg:rounded-3xl">
      {/* ----- La liste des membres ----- */}
      <aside className={`min-h-0 flex-col border-white/10 lg:flex lg:border-r ${chatOpen ? "hidden" : "flex"}`}>
        <div className="p-3">
          <label className="neu-inset flex items-center gap-2 rounded-full px-4 py-2.5">
            <SearchIcon className="size-4 text-white/50" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search a member"
              aria-label="Search a member"
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
            />
          </label>
        </div>
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-28 max-sm:pb-3 lg:pb-3">
          {/* 1re ligne : le groupe Tomes Club (tout le club) */}
          <li>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setGroupOpen(true);
              }}
              aria-current={groupOpen ? "true" : undefined}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left ring-1 ring-accent/25 transition ${
                groupOpen ? "bg-white/[0.12]" : "bg-white/[0.04] hover:bg-white/[0.08]"
              }`}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-xl shadow-black/40 ring-1 ring-white/25">
                <GroupIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 break-words text-sm font-bold text-white">Tomes Club community</span>
                  {groupLast && <span className="shrink-0 text-[10px] text-white/40">{shortTime(groupLast.createdAt)}</span>}
                </span>
                <span className="mt-0.5 flex items-start gap-2">
                  {/* Un aperçu court (2 lignes, puis « … ») : le message entier se lit dans le groupe */}
                  <span className={`line-clamp-2 min-w-0 flex-1 break-words text-xs ${groupFresh ? "font-semibold text-white" : "text-white/55"}`}>
                    {groupLast ? `${groupLast.mine ? "You" : groupLast.name.split(" ")[0]}: ${groupLast.body}` : "The group chat of the whole club"}
                  </span>
                  {groupFresh && (
                    <span className="anim-pop mt-0.5 flex min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold leading-5 text-white shadow-[0_0_12px_rgba(239,68,68,0.65)]">
                      {groupUnread > 9 ? "9+" : groupUnread}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
          {visible.length === 0 && <li className="px-3 py-8 text-center text-sm text-white/50">No member found.</li>}
          {visible.map((item) => {
            const active = item.userId === selectedId;
            return (
              <li key={item.userId}>
                <button
                  type="button"
                  onClick={() => {
                    setGroupOpen(false);
                    setSelectedId(item.userId);
                    setConversations((list) =>
                      list.map((row) => (row.userId === item.userId ? { ...row, unread: 0 } : row)),
                    );
                  }}
                  aria-current={active ? "true" : undefined}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                    active ? "bg-white/[0.12]" : "hover:bg-white/[0.06]"
                  }`}
                >
                  <MemberAvatar userId={item.userId} name={item.name} hasPhoto={item.hasPhoto} size="size-11" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={`min-w-0 flex-1 break-words text-sm text-white ${item.unread ? "font-bold" : "font-semibold"}`}>
                        {item.name}
                      </span>
                      {item.lastAt && <span className="shrink-0 text-[10px] text-white/40">{shortTime(item.lastAt)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={`min-w-0 flex-1 break-words text-xs ${item.unread ? "font-semibold text-white" : "text-white/50"}`}>
                        {item.lastBody ? `${item.lastFromCoach ? "You: " : ""}${item.lastBody}` : "No message yet"}
                      </span>
                      {item.unread > 0 && (
                        <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-navy">
                          {item.unread > 9 ? "9+" : item.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ----- La discussion ----- */}
      <section className={`min-h-0 min-w-0 flex-col max-lg:pb-[env(safe-area-inset-bottom)] lg:flex ${chatOpen ? "flex" : "hidden"}`}>
        {groupOpen ? (
          <>
            <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.04] px-3 py-3 sm:px-4">
              <button
                type="button"
                onClick={() => setGroupOpen(false)}
                aria-label="Back to the list"
                className="flex size-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-xl shadow-black/40 ring-1 ring-white/25">
                <GroupIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words font-display text-base font-bold text-white">Tomes Club community</span>
                <span className="block text-[11px] text-white/45">Everyone reads it · you write as Coach Rindra</span>
              </span>
            </header>
            <GroupChat coach bare />
          </>
        ) : selected ? (
          <>
            <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.04] px-3 py-3 sm:px-4">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Back to the list"
                className="flex size-9 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
                  <path d="m15 6-6 6 6 6" />
                </svg>
              </button>
              {/* La photo et le nom ouvrent la fiche du membre */}
              <Link
                href={`/admin/members/${selected.userId}`}
                aria-label={`Open the profile of ${selected.name}`}
                className="group -my-1 flex min-w-0 flex-1 items-center gap-3 rounded-full py-1 pr-2 transition hover:bg-white/[0.06]"
              >
                <MemberAvatar userId={selected.userId} name={selected.name} hasPhoto={selected.hasPhoto} size="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-display text-base font-bold text-white group-hover:text-accent">{selected.name}</span>
                  <span className="block text-[11px] text-white/45">Tap to see the profile</span>
                </span>
              </Link>
              <Link
                href={`/admin/members/${selected.userId}`}
                className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
              >
                Profile
              </Link>
            </header>
            <ChatThread
              key={selected.userId}
              getUrl={`/api/admin/chat?user=${encodeURIComponent(selected.userId)}`}
              postUrl="/api/admin/chat"
              uploadUrl={`/api/admin/chat/files?user=${encodeURIComponent(selected.userId)}`}
              extra={{ userId: selected.userId }}
              side="coach"
              emptyText={`No message yet. Write the first one to ${selected.name}.`}
              onSent={onSent}
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="flex size-16 items-center justify-center rounded-3xl bg-white/10 text-white/60">
              <ChatIcon className="size-7" />
            </span>
            <p className="mt-4 font-semibold text-white">Choose a member</p>
            <p className="mt-1 max-w-xs text-sm text-white/50">Pick someone in the list to read or write a message.</p>
          </div>
        )}
      </section>
    </div>
  );
}
