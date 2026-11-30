"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent } from "react";
import { Attachment, nameOf, uploadFile } from "@/components/chat-thread";
import { MemberAvatar } from "@/components/member-avatar";
import { UiPaperclip } from "@/components/ui-icons";
import type { ChatFile } from "@/lib/chat-types";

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
};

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

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      const startedAt = version.current;
      try {
        const response = await fetch(base, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { messages?: GroupMessage[] };
        if (alive && data.messages && startedAt === version.current) setMessages(data.messages);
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
                <Bubble message={message} grouped={Boolean(sameSender)} canDelete={message.mine || coach} onDelete={() => remove(message.id)} profileBase={coach ? "/admin/members/" : "/members/"} />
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
    </div>
  );
}

/** Une bulle de message. */
function Bubble({
  message,
  grouped,
  canDelete,
  onDelete,
  profileBase,
}: {
  message: GroupMessage;
  grouped: boolean;
  canDelete: boolean;
  onDelete: () => void;
  /** Le début du lien vers un profil (« /members/ » ou « /admin/members/ ») */
  profileBase: string;
}) {
  // Le profil de l'auteur (pas de profil pour le coach)
  const profile = message.userId && !message.fromCoach ? `${profileBase}${message.userId}` : null;
  if (message.mine) {
    return (
      <div className={`group anim-rise flex justify-end ${grouped ? "" : "pt-2"}`}>
        <div className="flex max-w-[82%] items-end gap-1.5">
          {canDelete && <DeleteButton onClick={onDelete} />}
          <div className="rounded-3xl rounded-br-lg bg-gradient-to-br from-accent to-brand px-4 py-2.5 text-sm text-white shadow-md">
            <BubbleContent message={message} />
            <p className="mt-0.5 text-right text-[10px] text-white/70">{time(message.createdAt)}</p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`group anim-rise flex items-end gap-2 ${grouped ? "" : "pt-2"}`}>
      <span className="w-8 shrink-0">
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
      <div className="flex max-w-[78%] flex-col">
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
        <div className={`rounded-3xl rounded-bl-lg px-4 py-2.5 text-sm text-white shadow-md ${message.fromCoach ? "bg-[#2e3192]/70 ring-1 ring-accent/40" : "bg-white/10"}`}>
          <BubbleContent message={message} />
          <p className="mt-0.5 text-[10px] text-white/50">{time(message.createdAt)}</p>
        </div>
        {canDelete && <DeleteButton onClick={onDelete} />}
      </div>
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

function DeleteButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Delete this message"
      className="mb-1 flex size-7 shrink-0 items-center justify-center rounded-full text-white/40 opacity-0 transition hover:bg-white/10 hover:text-red-300 focus:opacity-100 group-hover:opacity-100 max-sm:opacity-60"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-3.5" aria-hidden>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
    </button>
  );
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

/** Le dernier message du groupe (pour la liste des discussions), relu toutes les 10 secondes. */
export function useGroupLast(coach = false): GroupPreview {
  const [last, setLast] = useState<GroupPreview>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch(coach ? "/api/group?as=coach" : "/api/group", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { messages?: GroupMessage[] };
        const message = data.messages?.[data.messages.length - 1];
        if (alive) setLast(message ? { name: message.name, body: message.body || (message.file ? `File: ${message.file.name}` : ""), createdAt: message.createdAt, mine: message.mine } : null);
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
  }, [coach]);
  return last;
}
