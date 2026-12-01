"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { Attachment, nameOf, uploadFile } from "@/components/chat-thread";
import { MemberAvatar } from "@/components/member-avatar";
import { UiPaperclip } from "@/components/ui-icons";
import { REACTION_KINDS, type ChatFile, type ReactionCount } from "@/lib/chat-types";

type GroupMessage = {
  id: string;
  userId: string | null;
  name: string;
  hasPhoto: boolean;
  fromCoach: boolean;
  body: string;
  /** Un fichier joint (photo, vidéo, document…) */
  file: ChatFile | null;
  createdAt: string;
  mine: boolean;
  /** Les réactions (icône + nombre) */
  reactions: ReactionCount[];
};

/** Les réactions d'un message après mon choix (null = j'enlève la mienne). */
function withMyReaction(reactions: ReactionCount[], kind: string | null): ReactionCount[] {
  return REACTION_KINDS.map((k) => {
    const old = reactions.find((item) => item.kind === k) ?? { kind: k, count: 0, mine: false };
    return { kind: k, count: old.count - (old.mine ? 1 : 0) + (k === kind ? 1 : 0), mine: k === kind };
  }).filter((item) => item.count > 0);
}

/** Quelqu'un qui a lu le groupe jusqu'à readAt (les « vu »). userId null = le coach. */
type GroupReader = { userId: string | null; name: string; hasPhoto: boolean; readAt: string };

/** « 14:37 » aujourd'hui, sinon « Monday 1 December, 14:37 ». */
function when(iso: string): string {
  return new Date(iso).toDateString() === new Date().toDateString() ? time(iso) : `${day(iso)}, ${time(iso)}`;
}

/** Un fichier en train de partir (avec sa barre d'avancement). */
type Upload = { id: number; name: string; progress: number; error: string | null };

const EVERY_MS = 4000;
const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));

/**
 * Le chat de groupe du club : tout le monde écrit dans le même fil.
 * Mes messages à droite (dégradé orange), les autres à gauche avec leur photo et leur nom ;
 * le coach a un badge. Les nouveaux messages arrivent toutes les 4 secondes.
 */
export function GroupChat({ coach = false, bare = false }: { coach?: boolean; /** Sans cadre ni en-tête (dans la messagerie) */ bare?: boolean }) {
  const base = coach ? "/api/group?as=coach" : "/api/group";
  const [messages, setMessages] = useState<GroupMessage[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const version = useRef(0);
  // Les fichiers (photo, vidéo, document…) : bouton trombone, glisser-déposer, ou coller une image
  const uploadBase = coach ? "/api/group/files?as=coach" : "/api/group/files";
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadCounter = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Le menu d'un message (réagir, copier, supprimer) : quel message, et où est sa bulle à l'écran
  const [menu, setMenu] = useState<{ id: string; rect: DOMRect } | null>(null);
  // Les « vu » : qui a lu jusqu'où ; et le message dont l'admin regarde la liste « Seen by »
  const [readers, setReaders] = useState<GroupReader[]>([]);
  const [seenOf, setSeenOf] = useState<string | null>(null);
  // Le message dont on regarde « qui a réagi »
  const [reactionsOf, setReactionsOf] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      const startedAt = version.current;
      try {
        const response = await fetch(base, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { messages?: GroupMessage[]; readers?: GroupReader[] };
        if (alive && data.messages && startedAt === version.current) {
          setMessages(data.messages);
          setReaders(data.readers ?? []);
        }
      } catch {
        // Pas de réseau : on réessaie au prochain tour.
      }
    };
    void load();
    const timer = setInterval(load, EVERY_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [base]);

  // On descend en bas à chaque nouveau message (sauf si on lit plus haut).
  const lastId = messages?.[messages.length - 1]?.id;
  useEffect(() => {
    const list = listRef.current;
    if (list && stick.current) list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, [lastId, uploads.length]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const response = await fetch(base, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await response.json().catch(() => null)) as { message?: GroupMessage; error?: string } | null;
      if (!response.ok || !data?.message) {
        setError(data?.error ?? "The message was not sent. Try again.");
        return;
      }
      version.current += 1;
      stick.current = true;
      setMessages((previous) => [...(previous ?? []), data.message!]);
      setText("");
    } catch {
      setError("No connection. Try again.");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    version.current += 1;
    setMessages((previous) => (previous ?? []).filter((message) => message.id !== id));
    await fetch(`${base}${base.includes("?") ? "&" : "?"}id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  }

  /** Réagir (ou enlever ma réaction si je touche la même) : tout de suite à l'écran, puis au serveur. */
  function react(id: string, kind: string) {
    const message = messages?.find((item) => item.id === id);
    if (!message) return;
    const current = message.reactions.find((item) => item.mine)?.kind ?? null;
    const next = current === kind ? null : kind;
    version.current += 1;
    setMessages((previous) =>
      (previous ?? []).map((item) => (item.id === id ? { ...item, reactions: withMyReaction(item.reactions, next) } : item)),
    );
    void fetch(base, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, kind: next }),
    }).catch(() => {});
  }

  /** Envoie des fichiers, un par un (dans l'ordre). */
  function sendFiles(files: File[]) {
    for (const file of files) {
      const id = ++uploadCounter.current;
      const name = nameOf(file);
      stick.current = true;
      setUploads((list) => [...list, { id, name, progress: 0, error: null }]);
      queue.current = queue.current.then(async () => {
        try {
          const message = await uploadFile<GroupMessage>(
            `${uploadBase}${uploadBase.includes("?") ? "&" : "?"}name=${encodeURIComponent(name)}`,
            file,
            (progress) => setUploads((list) => list.map((item) => (item.id === id ? { ...item, progress } : item))),
          );
          version.current += 1;
          stick.current = true;
          setMessages((previous) =>
            previous?.some((item) => item.id === message.id) ? previous : [...(previous ?? []), message],
          );
          setUploads((list) => list.filter((item) => item.id !== id));
        } catch (problem) {
          const reason = problem instanceof Error ? problem.message : "The file was not sent.";
          setUploads((list) => list.map((item) => (item.id === id ? { ...item, error: reason } : item)));
        }
      });
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    event.preventDefault();
    sendFiles(files);
  }

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(true);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    sendFiles(Array.from(event.dataTransfer.files));
  }

  const menuMessage = menu ? (messages?.find((item) => item.id === menu.id) ?? null) : null;
  const seenMessage = seenOf ? (messages?.find((item) => item.id === seenOf) ?? null) : null;
  const reactionsMessage = reactionsOf ? (messages?.find((item) => item.id === reactionsOf) ?? null) : null;

  // Les « vu » (comme Messenger) : chaque personne est montrée sous le dernier message qu'elle a lu.
  const seenUnder = new Map<string, GroupReader[]>();
  for (const reader of readers) {
    let lastSeen: string | null = null;
    for (const message of messages ?? []) {
      if (message.createdAt > reader.readAt) break;
      lastSeen = message.id;
    }
    if (lastSeen) seenUnder.set(lastSeen, [...(seenUnder.get(lastSeen) ?? []), reader]);
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
      className={
        bare
          ? "relative flex min-h-0 flex-1 flex-col"
          : "relative flex h-[calc(100dvh-9rem)] min-h-[420px] flex-col overflow-hidden rounded-3xl bg-[linear-gradient(180deg,rgba(36,18,63,0.92),rgba(45,11,34,0.92))] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10 max-sm:-mx-4 max-sm:h-[calc(100dvh-5.5rem)] max-sm:rounded-none max-sm:ring-0 lg:h-[calc(100dvh-10rem)]"
      }
    >
      {/* L'en-tête du groupe */}
      {!bare && (
      <header className="flex items-center gap-3 border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-xl shadow-black/40 ring-1 ring-white/25">
          <GroupIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-bold text-white">Tomes Club community</span>
          <span className="block text-xs text-white/55">Everyone in the club · say hello in English!</span>
        </span>
      </header>
      )}

      {/* Glisser un fichier ici pour l'envoyer à tout le monde */}
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-accent/70 bg-black/60 text-sm font-semibold text-white backdrop-blur-sm">
          <UiPaperclip className="size-8 text-accent" />
          Drop to send to everyone
        </div>
      )}

      {/* Les messages */}
      <div
        ref={listRef}
        onScroll={(event) => {
          const el = event.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {messages === null ? (
          <p className="py-10 text-center text-sm text-white/50">Loading…</p>
        ) : messages.length === 0 ? null : (
          messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay = !previous || day(previous.createdAt) !== day(message.createdAt);
            const sameSender =
              !newDay && previous && previous.userId === message.userId && previous.fromCoach === message.fromCoach;
            return (
              <div key={message.id}>
                {newDay && (
                  <p className="my-3 text-center">
                    <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/60">{day(message.createdAt)}</span>
                  </p>
                )}
                <Bubble
                  message={message}
                  grouped={Boolean(sameSender)}
                  profileBase={coach ? "/admin/members/" : "/members/"}
                  onMenu={(rect) => setMenu({ id: message.id, rect })}
                  onShowReactions={() => setReactionsOf(message.id)}
                />
                {seenUnder.has(message.id) && (
                  <SeenRow readers={seenUnder.get(message.id) ?? []} onOpen={coach ? () => setSeenOf(message.id) : undefined} />
                )}
              </div>
            );
          })
        )}
        {/* Les fichiers en train de partir */}
        {uploads.map((upload) => (
          <div key={upload.id} className="flex justify-end pt-2">
            <div className="w-64 max-w-[82%] rounded-3xl rounded-br-lg bg-gradient-to-br from-accent/80 to-brand/80 px-4 py-2.5 text-sm text-white shadow-md">
              <p className="break-words font-medium">
                <UiPaperclip className="-mt-0.5 mr-1 inline size-4" />
                {upload.name}
              </p>
              {upload.error ? (
                <div className="mt-1.5 flex items-start gap-2">
                  <p className="flex-1 text-xs text-amber-200">{upload.error}</p>
                  <button
                    type="button"
                    onClick={() => setUploads((list) => list.filter((item) => item.id !== upload.id))}
                    className="text-xs font-bold underline"
                  >
                    OK
                  </button>
                </div>
              ) : (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/25">
                  <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${upload.progress}%` }} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Écrire */}
      <div className="border-t border-white/10 bg-black/20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {error && <p className="mb-2 text-xs text-amber-300">{error}</p>}
        <div className="flex items-end gap-2">
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              sendFiles(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Send a photo, a video or a file"
            title="Photo, video, file..."
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white active:scale-90"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
              <path d="m21 11.5-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9" />
            </svg>
          </button>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKey}
            onPaste={onPaste}
            rows={1}
            maxLength={1000}
            placeholder={coach ? "Write to the whole club…" : "Write to everyone…"}
            className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl bg-white/[0.08] px-4 py-3 text-sm text-white outline-none ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-accent/60"
          />
          <button
            type="button"
            onClick={() => void send()}
            disabled={sending || !text.trim()}
            aria-label="Send"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand text-white shadow-lg transition active:scale-90 disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Qui a réagi à un message (tout le monde peut le voir) */}
      {reactionsMessage && (
        <ReactionsSheet
          message={reactionsMessage}
          url={`${base}${base.includes("?") ? "&" : "?"}reactions=${encodeURIComponent(reactionsMessage.id)}`}
          profileBase={coach ? "/admin/members/" : "/members/"}
          onRemoveMine={(kind) => react(reactionsMessage.id, kind)}
          onClose={() => setReactionsOf(null)}
        />
      )}

      {/* Admin : la liste de ceux qui ont vu un message */}
      {seenMessage && (
        <SeenSheet
          message={seenMessage}
          readers={readers.filter(
            (reader) =>
              reader.readAt >= seenMessage.createdAt &&
              (reader.userId === null ? !seenMessage.fromCoach : reader.userId !== seenMessage.userId),
          )}
          onClose={() => setSeenOf(null)}
        />
      )}

      {/* Le menu d'un message : réagir, copier, supprimer */}
      {menuMessage && menu && (
        <MessageMenu
          message={menuMessage}
          rect={menu.rect}
          canDelete={menuMessage.mine || coach}
          onReact={(kind) => react(menuMessage.id, kind)}
          onDelete={() => remove(menuMessage.id)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  );
}

/**
 * Une bulle de message. Son menu (réagir, copier, supprimer) s'ouvre par :
 * un appui long (téléphone), un clic droit, ou le petit bouton à côté de la bulle (ordinateur).
 */
function Bubble({
  message,
  grouped,
  profileBase,
  onMenu,
  onShowReactions,
}: {
  message: GroupMessage;
  grouped: boolean;
  /** Le début du lien vers un profil (« /members/ » ou « /admin/members/ ») */
  profileBase: string;
  onMenu: (rect: DOMRect) => void;
  /** Toucher les réactions sous la bulle : la liste de qui a réagi */
  onShowReactions: () => void;
}) {
  const bubble = useRef<HTMLDivElement>(null);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openMenu = () => {
    if (bubble.current) onMenu(bubble.current.getBoundingClientRect());
  };
  const cancelPress = () => {
    if (press.current) clearTimeout(press.current);
    press.current = null;
  };
  // Appui long (téléphone) et clic droit (ordinateur)
  const hold = {
    onContextMenu: (event: ReactMouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      cancelPress();
      openMenu();
    },
    onTouchStart: () => {
      cancelPress();
      press.current = setTimeout(() => {
        navigator.vibrate?.(12);
        openMenu();
      }, 450);
    },
    onTouchEnd: cancelPress,
    onTouchMove: cancelPress,
    onTouchCancel: cancelPress,
  };
  const noCallout = "[-webkit-touch-callout:none] max-sm:select-none";

  // Le profil de l'auteur (pas de profil pour le coach)
  const profile = message.userId && !message.fromCoach ? `${profileBase}${message.userId}` : null;
  if (message.mine) {
    return (
      <div className={`group anim-rise flex flex-col items-end ${grouped ? "" : "pt-2"}`}>
        <div className="flex max-w-[82%] items-end gap-1.5">
          <MenuButton onClick={openMenu} />
          <div
            ref={bubble}
            {...hold}
            className={`${noCallout} min-w-0 rounded-3xl rounded-br-lg bg-gradient-to-br from-accent to-brand px-4 py-2.5 text-sm text-white shadow-md`}
          >
            <BubbleContent message={message} />
            <p className="mt-0.5 text-right text-[10px] text-white/70">{time(message.createdAt)}</p>
          </div>
        </div>
        <Reactions reactions={message.reactions} onOpen={onShowReactions} end />
      </div>
    );
  }
  return (
    <div className={`group anim-rise flex items-end gap-2 ${grouped ? "" : "pt-2"}`}>
      <span className={`w-8 shrink-0 ${message.reactions.length > 0 ? "mb-6" : ""}`}>
        {!grouped &&
          (message.fromCoach ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo local
            <img src="/icons/icon-192.png" alt="" className="size-8 rounded-full ring-2 ring-accent/60" />
          ) : profile ? (
            <Link href={profile} aria-label={`See the profile of ${message.name}`} className="block rounded-full transition hover:scale-105 hover:ring-2 hover:ring-accent/60">
              <MemberAvatar userId={message.userId ?? ""} name={message.name} hasPhoto={message.hasPhoto} size="size-8" />
            </Link>
          ) : (
            <MemberAvatar userId={message.userId ?? ""} name={message.name} hasPhoto={message.hasPhoto} size="size-8" />
          ))}
      </span>
      <div className="flex min-w-0 max-w-[78%] flex-col">
        {!grouped && (
          <p className="mb-1 ml-3 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-white/60">
            {profile ? (
              <Link href={profile} className="transition hover:text-accent hover:underline">
                {message.name}
              </Link>
            ) : (
              message.name
            )}
            {message.fromCoach && <span className="rounded-full bg-accent px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wider text-navy">Coach</span>}
          </p>
        )}
        <div className="flex items-end gap-1.5">
          <div
            ref={bubble}
            {...hold}
            className={`${noCallout} min-w-0 rounded-3xl rounded-bl-lg px-4 py-2.5 text-sm text-white shadow-md ${message.fromCoach ? "bg-[#2e3192]/70 ring-1 ring-accent/40" : "bg-white/10"}`}
          >
            <BubbleContent message={message} />
            <p className="mt-0.5 text-[10px] text-white/50">{time(message.createdAt)}</p>
          </div>
          <MenuButton onClick={openMenu} />
        </div>
        <Reactions reactions={message.reactions} onOpen={onShowReactions} />
      </div>
    </div>
  );
}

/** Le contenu d'une bulle : le fichier joint (photo, vidéo, document…), puis le texte. */
function BubbleContent({ message }: { message: GroupMessage }) {
  return (
    <>
      {message.file && (
        <div className={message.body ? "mb-1.5" : ""}>
          <Attachment file={message.file} mine={message.mine} />
        </div>
      )}
      {message.body && <p className="whitespace-pre-line break-words">{message.body}</p>}
    </>
  );
}

/** Les réactions sous une bulle (icône + nombre). Les toucher : la liste de qui a réagi (tout le monde peut la voir). */
function Reactions({ reactions, onOpen, end = false }: { reactions: ReactionCount[]; onOpen: () => void; end?: boolean }) {
  if (reactions.length === 0) return null;
  return (
    <div className={`relative z-[1] -mt-2 flex flex-wrap gap-1 ${end ? "justify-end pr-3" : "pl-3"}`}>
      {reactions.map((reaction) => (
        <button
          key={reaction.kind}
          type="button"
          onClick={onOpen}
          aria-label={`${REACTION_LABEL[reaction.kind] ?? reaction.kind}: ${reaction.count}. See who reacted`}
          className={`flex items-center gap-1 rounded-full py-0.5 pl-0.5 pr-2 text-[11px] font-bold shadow-md ring-1 transition hover:scale-110 active:scale-95 ${
            reaction.mine ? "bg-[#3d1f63] text-white ring-accent/70" : "bg-[#2a1546] text-white/75 ring-white/15"
          }`}
        >
          <span className="anim-pop inline-flex">
            <ReactionIcon kind={reaction.kind} className="size-[18px]" />
          </span>
          {reaction.count}
        </button>
      ))}
    </div>
  );
}

/** Le petit bouton à côté de la bulle : il ouvre le menu (au survol sur ordinateur ; discret sur téléphone). */
function MenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="React, copy or delete"
      title="React"
      className="mb-1 flex size-7 shrink-0 items-center justify-center rounded-full text-white/45 opacity-0 transition hover:scale-110 hover:bg-white/10 hover:text-accent focus:opacity-100 group-hover:opacity-100 max-sm:opacity-60"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M8.8 14a4 4 0 0 0 6.4 0M9.5 9.8h.01M14.5 9.8h.01" />
      </svg>
    </button>
  );
}

/**
 * Le menu d'un message, posé juste au-dessus (ou au-dessous) de la bulle :
 * une rangée de réactions qui arrivent une par une, puis « Copy text » et « Delete ».
 * Supprimer demande une 2e touche (pas d'erreur par accident).
 */
function MessageMenu({
  message,
  rect,
  canDelete,
  onReact,
  onDelete,
  onClose,
}: {
  message: GroupMessage;
  rect: DOMRect;
  canDelete: boolean;
  onReact: (kind: string) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  // Échap, ou la fenêtre qui change de taille : on ferme
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const mine = message.reactions.find((item) => item.mine)?.kind ?? null;
  const width = 276;
  const height = 64 + (message.body ? 44 : 0) + (canDelete ? 44 : 0) + (message.body || canDelete ? 10 : 0);
  const left = Math.max(8, Math.min(message.mine ? rect.right - width : rect.left, window.innerWidth - width - 8));
  const above = rect.top - height - 8;
  const top = Math.max(8, Math.min(above >= 8 ? above : rect.bottom + 8, window.innerHeight - height - 8));

  return createPortal(
    <>
      <div
        aria-hidden
        onClick={onClose}
        onContextMenu={(event) => {
          event.preventDefault();
          onClose();
        }}
        className="anim-fade fixed inset-0 z-[90] bg-black/45 backdrop-blur-[2px] sm:bg-black/10 sm:backdrop-blur-0"
      />
      <div
        role="menu"
        aria-label="Message options"
        style={{ left, top, width }}
        className="anim-pop fixed z-[91] overflow-hidden rounded-3xl bg-[#2a1546]/95 p-1.5 text-white shadow-2xl shadow-black/60 ring-1 ring-white/15 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between px-0.5 py-0.5">
          {REACTION_KINDS.map((kind, index) => (
            <button
              key={kind}
              type="button"
              role="menuitem"
              aria-label={REACTION_LABEL[kind]}
              title={REACTION_LABEL[kind]}
              onClick={() => {
                onReact(kind);
                onClose();
              }}
              className={`flex size-12 items-center justify-center rounded-full transition duration-200 hover:-translate-y-1.5 hover:scale-125 active:scale-95 ${
                mine === kind ? "bg-white/15 ring-1 ring-accent/70" : "hover:bg-white/10"
              }`}
            >
              <span className="reaction-in inline-flex" style={{ animationDelay: `${index * 45}ms` }}>
                <ReactionIcon kind={kind} className="size-9" />
              </span>
            </button>
          ))}
        </div>
        {(message.body || canDelete) && (
          <div className="mt-1 space-y-0.5 border-t border-white/10 pt-1">
            {message.body && (
              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message.body);
                    setCopied(true);
                    setTimeout(onClose, 600);
                  } catch {
                    onClose();
                  }
                }}
                className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-sm font-semibold text-white/85 transition hover:bg-white/10"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-[18px] text-white/60" aria-hidden>
                  <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
                  <path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
                </svg>
                {copied ? "Copied" : "Copy text"}
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  onDelete();
                  onClose();
                }}
                className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-sm font-semibold transition ${
                  confirm ? "bg-red-500/90 text-white" : "text-red-300 hover:bg-red-500/15"
                }`}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                </svg>
                {confirm ? "Tap again to delete" : message.mine ? "Delete" : "Delete for everyone"}
              </button>
            )}
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}

/** Quelqu'un qui a réagi (mine = moi). userId null = le coach. */
type ReactionPerson = { kind: string; userId: string | null; name: string; hasPhoto: boolean; mine: boolean };

/**
 * Qui a réagi à un message (tout le monde peut le voir) : un onglet « All », puis un par réaction.
 * Ma ligne a un bouton « Remove » pour enlever ma réaction.
 */
function ReactionsSheet({
  message,
  url,
  profileBase,
  onRemoveMine,
  onClose,
}: {
  message: GroupMessage;
  url: string;
  profileBase: string;
  onRemoveMine: (kind: string) => void;
  onClose: () => void;
}) {
  const [people, setPeople] = useState<ReactionPerson[] | null>(null);
  const [tab, setTab] = useState("all");
  const total = message.reactions.reduce((sum, reaction) => sum + reaction.count, 0);
  // Relu quand les réactions changent
  const signature = message.reactions.map((reaction) => `${reaction.kind}:${reaction.count}`).join(",");

  useEffect(() => {
    let alive = true;
    fetch(url, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { people?: ReactionPerson[] } | null) => {
        if (alive) setPeople(data?.people ?? []);
      })
      .catch(() => {
        if (alive) setPeople([]);
      });
    return () => {
      alive = false;
    };
  }, [url, signature]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shown = (people ?? []).filter((person) => tab === "all" || person.kind === tab);
  const tabs = [{ kind: "all", count: total }, ...message.reactions.map((reaction) => ({ kind: reaction.kind, count: reaction.count }))];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Reactions" className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center sm:p-4">
      <div aria-hidden onClick={onClose} className="anim-fade absolute inset-0 bg-black/55 backdrop-blur-sm" />
      <div className="anim-pop relative flex max-h-[75dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-3xl bg-[#24123f] text-white shadow-2xl shadow-black/60 ring-1 ring-white/15 sm:rounded-3xl">
        <header className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
          <div className="no-scrollbar flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {tabs.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => setTab(item.kind)}
                aria-pressed={tab === item.kind}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  tab === item.kind ? "bg-white/15 text-white ring-1 ring-accent/70" : "text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.kind === "all" ? "All" : <ReactionIcon kind={item.kind} className="size-5" />}
                {item.count}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-5" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {people === null ? (
            <li className="px-3 py-8 text-center text-sm text-white/50">Loading…</li>
          ) : shown.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-white/50">No reaction yet.</li>
          ) : (
            shown.map((person, index) => {
              const face = (
                <span className="relative shrink-0">
                  <ReaderAvatar reader={{ ...person, readAt: "" }} size="size-10" />
                  <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-[#24123f]">
                    <ReactionIcon kind={person.kind} className="size-5" />
                  </span>
                </span>
              );
              const text = (
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold">{person.mine ? "You" : person.name}</span>
                  <span className="block text-[11px] text-white/45">{REACTION_LABEL[person.kind] ?? person.kind}</span>
                </span>
              );
              return (
                <li
                  key={`${person.userId ?? "coach"}-${person.kind}`}
                  className="anim-rise"
                  style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
                >
                  {person.mine ? (
                    <div className="flex items-center gap-3 rounded-2xl px-3 py-2">
                      {face}
                      {text}
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveMine(person.kind);
                          onClose();
                        }}
                        className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-red-300 ring-1 ring-red-400/40 transition hover:bg-red-500/15"
                      >
                        Remove
                      </button>
                    </div>
                  ) : person.userId ? (
                    <Link
                      href={`${profileBase}${person.userId}`}
                      className="flex items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-white/[0.07]"
                    >
                      {face}
                      {text}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl px-3 py-2">
                      {face}
                      {text}
                    </div>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

/** La photo de quelqu'un qui a lu (le logo pour le coach). */
function ReaderAvatar({ reader, size }: { reader: GroupReader; size: string }) {
  if (!reader.userId) {
    // eslint-disable-next-line @next/next/no-img-element -- logo local
    return <img src="/icons/icon-192.png" alt="" className={`${size} rounded-full`} />;
  }
  return <MemberAvatar userId={reader.userId} name={reader.name} hasPhoto={reader.hasPhoto} size={size} />;
}

/**
 * Les petites photos « vu » sous un message (5 au plus, puis +N), alignées à droite.
 * L'admin peut les toucher : la liste de ceux qui ont vu s'ouvre.
 */
function SeenRow({ readers, onOpen }: { readers: GroupReader[]; onOpen?: () => void }) {
  const shown = readers.slice(0, 5);
  const more = readers.length - shown.length;
  const label = `Seen by ${readers.map((reader) => reader.name.split(" ")[0]).join(", ")}`;
  const faces = (
    <>
      {shown.map((reader, index) => (
        <span
          key={reader.userId ?? "coach"}
          className="anim-pop -ml-1 inline-flex rounded-full ring-2 ring-[#24123f] first:ml-0"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <ReaderAvatar reader={reader} size="size-4" />
        </span>
      ))}
      {more > 0 && <span className="ml-1 text-[10px] font-semibold text-white/50">+{more}</span>}
    </>
  );
  return (
    <div className="mt-1 flex justify-end pr-1">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          title={label}
          aria-label={`${label}. See the list`}
          className="flex items-center rounded-full px-1.5 py-1 transition hover:scale-105 hover:bg-white/10 active:scale-95"
        >
          {faces}
        </button>
      ) : (
        <span title={label} aria-label={label} className="flex items-center px-1.5 py-1">
          {faces}
        </span>
      )}
    </div>
  );
}

/** Admin : la liste « Seen by » d'un message (photo, nom, dernière visite, lien vers le profil). */
function SeenSheet({ message, readers, onClose }: { message: GroupMessage; readers: GroupReader[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Seen by" className="fixed inset-0 z-[95] flex items-end justify-center sm:items-center sm:p-4">
      <div aria-hidden onClick={onClose} className="anim-fade absolute inset-0 bg-black/55 backdrop-blur-sm" />
      <div className="anim-pop relative flex max-h-[75dvh] w-full max-w-sm flex-col overflow-hidden rounded-t-3xl bg-[#24123f] text-white shadow-2xl shadow-black/60 ring-1 ring-white/15 sm:rounded-3xl">
        <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-brand shadow-lg">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
              <path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
              <circle cx="12" cy="12" r="2.8" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-base font-bold">Seen by {readers.length}</span>
            <span className="line-clamp-2 break-words text-[11px] text-white/50">
              {message.body || (message.file ? `File: ${message.file.name}` : "")}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-5" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {readers.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-white/50">Nobody has seen it yet.</li>
          ) : (
            readers.map((reader, index) => {
              const row = (
                <>
                  <ReaderAvatar reader={reader} size="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words text-sm font-semibold">{reader.name}</span>
                    <span className="block text-[11px] text-white/45">Last seen {when(reader.readAt)}</span>
                  </span>
                </>
              );
              return (
                <li key={reader.userId ?? "coach"} className="anim-rise" style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}>
                  {reader.userId ? (
                    <Link
                      href={`/admin/members/${reader.userId}`}
                      className="flex items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-white/[0.07]"
                    >
                      {row}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl px-3 py-2">{row}</div>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>,
    document.body,
  );
}

const REACTION_LABEL: Record<string, string> = { like: "Like", love: "Love", haha: "Haha", wow: "Wow", sad: "Sad" };

/** Les réactions : des icônes dessinées en couleur (jamais d'emoji). */
function ReactionIcon({ kind, className = "size-6" }: { kind: string; className?: string }) {
  const face = "#fbbf24";
  const ink = "#7c2d12";
  if (kind === "like") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="11" fill="#2f7cf6" />
        <path d="M6.3 11h2.1v6.6H6.3zM9.9 11.3l2.5-4.5c.4-.7 1.3-.9 1.9-.4.5.4.6 1 .5 1.6l-.5 2.2h3.1c1 0 1.7.9 1.5 1.9l-.9 4.1c-.2.8-.9 1.4-1.7 1.4h-5.4a1 1 0 0 1-1-1v-5.3Z" fill="#fff" />
      </svg>
    );
  }
  if (kind === "love") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="11" fill="#ef4444" />
        <path d="M12 17.6s-5.3-3.1-5.3-6.8a2.9 2.9 0 0 1 5.3-1.7 2.9 2.9 0 0 1 5.3 1.7c0 3.7-5.3 6.8-5.3 6.8Z" fill="#fff" />
      </svg>
    );
  }
  if (kind === "haha") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="11" fill={face} />
        <path d="M6.8 9.6l1.9-1.3 1.9 1.3M13.4 9.6l1.9-1.3 1.9 1.3" fill="none" stroke={ink} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6.6 12.4h10.8a5.4 5.4 0 0 1-10.8 0Z" fill={ink} />
        <path d="M9.4 16.3a3.6 3.6 0 0 1 5.2 0 5.4 5.4 0 0 1-5.2 0Z" fill="#f87171" />
      </svg>
    );
  }
  if (kind === "wow") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="11" fill={face} />
        <path d="M6.9 6.9c.8-.6 1.8-.8 2.8-.5M17.1 6.9c-.8-.6-1.8-.8-2.8-.5" fill="none" stroke={ink} strokeWidth={1.4} strokeLinecap="round" />
        <ellipse cx="8.7" cy="9.8" rx="1.2" ry="1.6" fill={ink} />
        <ellipse cx="15.3" cy="9.8" rx="1.2" ry="1.6" fill={ink} />
        <ellipse cx="12" cy="15.6" rx="2.3" ry="2.9" fill={ink} />
      </svg>
    );
  }
  if (kind === "sad") {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <circle cx="12" cy="12" r="11" fill={face} />
        <path d="M6.8 8.6l2.6-1M17.2 8.6l-2.6-1M8.6 16.6a4 4 0 0 1 6.8 0" fill="none" stroke={ink} strokeWidth={1.5} strokeLinecap="round" />
        <circle cx="8.8" cy="10.8" r="1.1" fill={ink} />
        <circle cx="15.2" cy="10.8" r="1.1" fill={ink} />
        <path d="M17.6 12.6c.7 1 1.1 1.7 1.1 2.2a1.1 1.1 0 0 1-2.2 0c0-.5.4-1.2 1.1-2.2Z" fill="#60a5fa" />
      </svg>
    );
  }
  return null;
}
export function GroupIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {/* La même bulle que le bouton rond du message */}
      <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.4A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
    </svg>
  );
}

export type GroupPreview = { name: string; body: string; createdAt: string; mine: boolean } | null;

/**
 * L'aperçu du groupe pour la liste des discussions : le dernier message, et combien de messages pas lus.
 * Relu toutes les 10 secondes, et tout de suite quand `refresh` change (ex : on revient à la liste).
 */
export function useGroupLast(coach = false, refresh?: unknown): { last: GroupPreview; unread: number } {
  const [state, setState] = useState<{ last: GroupPreview; unread: number }>({ last: null, unread: 0 });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch(coach ? "/api/group?as=coach&peek=1" : "/api/group?peek=1", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { last?: GroupMessage | null; unread?: number };
        const message = data.last;
        if (!alive) return;
        setState({
          last: message
            ? {
                name: message.name,
                body: message.body || (message.file ? `File: ${message.file.name}` : ""),
                createdAt: message.createdAt,
                mine: message.mine,
              }
            : null,
          unread: data.unread ?? 0,
        });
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
  }, [coach, refresh]);
  return state;
}