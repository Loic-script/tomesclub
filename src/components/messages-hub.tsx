"use client";

import { useEffect, useState } from "react";
import { ChatThread } from "@/components/chat-thread";
import { GroupChat, GroupIcon, useGroupLast } from "@/components/group-chat";

type CoachPreview = { unread: number; last: { body: string; fileName: string | null; fromCoach: boolean; createdAt: string } | null };

const SEEN_KEY = "tc-group-seen";

/** « 14:37 » aujourd'hui, sinon « 13 Nov ». */
function shortTime(iso: string): string {
  const date = new Date(iso);
  const today = new Date().toDateString() === date.toDateString();
  return new Intl.DateTimeFormat("en-GB", today ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }).format(date);
}

function readSeen(): number {
  try {
    return Number(localStorage.getItem(SEEN_KEY) ?? 0);
  } catch {
    return 0;
  }
}

/**
 * La messagerie : la liste des discussions (comme Messenger), puis la discussion choisie.
 *  - « Coach Rindra » : la discussion privée avec l'admin ;
 *  - « Tomes Club community » : le groupe de tout le club.
 * variant « panel » : dans la fenêtre du bouton rond (ordinateur) ; « page » : la page Messages (téléphone).
 */
export function MessagesHub({ variant, onClose }: { variant: "page" | "panel"; onClose?: () => void }) {
  const [open, setOpen] = useState<"coach" | "group" | null>(null);
  const [coach, setCoach] = useState<CoachPreview>({ unread: 0, last: null });
  const group = useGroupLast();
  const [seen, setSeen] = useState(0);

  // L'aperçu de la discussion avec le coach (sans la marquer « lue »)
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (alive) setSeen(readSeen());
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/chat?peek=1", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as CoachPreview;
        if (alive) setCoach({ unread: data.unread ?? 0, last: data.last ?? null });
      } catch {
        // Pas de réseau : on réessaie au prochain tour.
      }
    };
    void load();
    const timer = setInterval(load, 10_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [open]);

  // Le groupe est ouvert : tout est « vu »
  const groupAt = group ? new Date(group.createdAt).getTime() : 0;
  useEffect(() => {
    if (open !== "group" || !groupAt) return;
    try {
      localStorage.setItem(SEEN_KEY, String(groupAt));
    } catch {}
  }, [open, groupAt]);

  const groupNew = Boolean(group && !group.mine && open !== "group" && groupAt > seen);
  const shell =
    variant === "page"
      ? "flex h-[calc(100dvh-9rem)] min-h-[420px] flex-col overflow-hidden rounded-3xl bg-[linear-gradient(180deg,rgba(36,18,63,0.92),rgba(45,11,34,0.92))] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10 max-sm:-mx-4 max-sm:h-[calc(100dvh-5.5rem)] max-sm:rounded-none max-sm:ring-0"
      : "flex min-h-0 flex-1 flex-col";

  // ---------- Une discussion ouverte ----------
  if (open) {
    return (
      <div className={shell}>
        <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.04] px-3 py-3">
          <button
            type="button"
            onClick={() => setOpen(null)}
            aria-label="Back to the list"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
          {open === "coach" ? <CoachAvatar small /> : <GroupAvatar small />}
          <span className="min-w-0 flex-1">
            <span className="block break-words font-display text-base font-bold text-white">
              {open === "coach" ? "Coach Rindra" : "Tomes Club community"}
            </span>
            <span className="block text-[11px] text-white/50">
              {open === "coach" ? "Admin · ask anything" : "Everyone in the club"}
            </span>
          </span>
          {onClose && <CloseButton onClick={onClose} />}
        </header>
        {open === "coach" ? (
          <ChatThread
            getUrl="/api/chat"
            postUrl="/api/chat"
            uploadUrl="/api/chat/files"
            side="member"
            emptyText="Say hello to the admin! Ask a question about English, the classes or the app."
          />
        ) : (
          <GroupChat bare />
        )}
      </div>
    );
  }

  // ---------- La liste des discussions ----------
  return (
    <div className={shell}>
      <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg font-bold text-white">Messages</span>
          <span className="block text-[11px] text-white/50">Your chats in Tomes Club</span>
        </span>
        {onClose && <CloseButton onClick={onClose} />}
      </header>
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        <ConversationRow
          avatar={<CoachAvatar />}
          name="Coach Rindra"
          badge="Admin"
          preview={
            coach.last
              ? `${coach.last.fromCoach ? "" : "You: "}${coach.last.body || (coach.last.fileName ? `📎 ${coach.last.fileName}` : "")}`
              : "Ask anything about English, the classes or the app"
          }
          time={coach.last ? shortTime(coach.last.createdAt) : null}
          unread={coach.unread}
          onOpen={() => {
            setOpen("coach");
            setCoach((value) => ({ ...value, unread: 0 }));
          }}
        />
        <ConversationRow
          avatar={<GroupAvatar />}
          name="Tomes Club community"
          badge="Group"
          preview={group ? `${group.mine ? "You" : group.name.split(" ")[0]}: ${group.body}` : "Say hello to the whole club!"}
          time={group ? shortTime(group.createdAt) : null}
          unread={groupNew ? -1 : 0}
          onOpen={() => {
            setSeen(groupAt);
            setOpen("group");
          }}
        />
      </ul>
    </div>
  );
}

/** Une ligne de la liste : photo, nom, dernier message, heure, pastille (unread -1 = un point). */
function ConversationRow({
  avatar,
  name,
  badge,
  preview,
  time,
  unread,
  onOpen,
}: {
  avatar: React.ReactNode;
  name: string;
  badge: string;
  preview: string;
  time: string | null;
  unread: number;
  onOpen: () => void;
}) {
  const fresh = unread !== 0;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="anim-rise flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition hover:bg-white/[0.07] active:scale-[0.99]"
      >
        {avatar}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`min-w-0 flex-1 break-words text-[15px] text-white ${fresh ? "font-bold" : "font-semibold"}`}>{name}</span>
            <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/60">{badge}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={`min-w-0 flex-1 break-words text-xs ${fresh ? "font-semibold text-white" : "text-white/55"}`}>
              {preview}
              {time && <span className="text-white/40"> · {time}</span>}
            </span>
            {unread > 0 && (
              <span className="flex min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-navy">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
            {unread < 0 && <span aria-label="New messages" className="size-2.5 shrink-0 rounded-full bg-accent shadow-[0_0_10px_rgba(247,148,74,0.9)]" />}
          </span>
        </span>
      </button>
    </li>
  );
}

function CoachAvatar({ small = false }: { small?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- logo local
    <img src="/icons/icon-192.png" alt="" className={`${small ? "size-10" : "size-12"} shrink-0 rounded-full ring-2 ring-accent/50`} />
  );
}

function GroupAvatar({ small = false }: { small?: boolean }) {
  return (
    <span className={`flex ${small ? "size-10" : "size-12"} shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-lg ring-2 ring-white/15`}>
      <GroupIcon className={small ? "size-5" : "size-6"} />
    </span>
  );
}

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Close"
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}
