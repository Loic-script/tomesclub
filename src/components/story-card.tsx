"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { CrownIcon } from "@/components/podcast-art";
import { StoryComments } from "@/components/story-comments";
import { StoryPlayer } from "@/components/story-player";
import { REACTION_LABELS, STORY_REACTIONS, type StoryReactionKind, type StoryView } from "@/lib/stories-shared";

// Une histoire du podcast : qui parle, le titre, le lecteur, et les réactions.
// La même carte pour les membres et pour l'admin (sans boutons de réaction, avec « Delete »).

export function StoryCard({
  story,
  authorHref,
  focused = false,
  reactAction,
  commentAction,
  deleteCommentAction,
  deleteAction,
}: {
  story: StoryView;
  /** La fiche de l'auteur */
  authorHref: string;
  /** L'histoire d'une notification : on fait défiler jusqu'à elle, avec un cadre orange */
  focused?: boolean;
  /** Réagir (absent pour l'admin : on voit seulement les nombres) */
  reactAction?: (storyId: string, kind: StoryReactionKind | null) => Promise<void>;
  /** Commenter (absent pour l'admin : il lit et supprime) */
  commentAction?: (storyId: string, text: string) => Promise<string | null>;
  deleteCommentAction: (commentId: string) => Promise<void>;
  /** Supprimer (seulement pour l'auteur et l'admin) */
  deleteAction?: (storyId: string) => Promise<void>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { author } = story;
  const card = useRef<HTMLElement>(null);

  useEffect(() => {
    if (focused) card.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focused]);

  return (
    <article ref={card} className={`neu relative rounded-3xl p-4 sm:p-5 ${focused ? "ring-2 ring-accent" : ""}`}>
      <header className="flex items-start gap-3">
        <Link href={authorHref} aria-label={`${author.name}'s profile`} className="relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <MemberAvatar userId={author.id} name={author.name} hasPhoto={author.hasPhoto} size="size-12" />
          <AuthorMark role={author.role} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={authorHref} className="break-words text-[15px] font-bold leading-snug text-white hover:underline">
              {author.name}
            </Link>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                author.role === "leader" || author.role === "teacher" ? "bg-[#ffcf5a] text-[#2a1238]" : "bg-white/15 text-white/85"
              }`}
            >
              {author.status}
            </span>
            {author.level && <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[11px] font-bold text-[#ffc79a]">{author.level}</span>}
          </div>
          <p className="mt-0.5 text-xs text-white/55">{story.when}</p>
        </div>
        {deleteAction && <StoryMenu title={story.title} open={menuOpen} onOpenChange={setMenuOpen} onDelete={() => deleteAction(story.id)} />}
      </header>

      <h3 className="mb-3 mt-3 break-words font-display text-lg font-bold leading-snug text-white">{story.title}</h3>
      <StoryPlayer src={`/api/stories/${story.id}`} durationSec={story.durationSec} peaks={story.peaks} title={story.title} />
      <Reactions story={story} reactAction={reactAction} />
      <StoryComments story={story} commentAction={commentAction} deleteAction={deleteCommentAction} />
    </article>
  );
}

/** La pastille sur la photo : couronne (Leader), chapeau (Coach), étoile (les autres). */
function AuthorMark({ role }: { role: string }) {
  const staff = role === "leader" || role === "teacher";
  return (
    <span
      aria-hidden
      className={`absolute -bottom-0.5 -right-1 flex size-5 items-center justify-center rounded-full ring-2 ring-[#3a1030] ${
        staff ? "bg-[#ffcf5a] text-[#2a1238]" : "bg-accent text-white"
      }`}
    >
      {role === "leader" ? (
        <CrownIcon className="size-3" />
      ) : role === "teacher" ? (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-3">
          <path d="m1.5 9.5 10.5-5.5 10.5 5.5L12 15Z" />
          <path d="M6 14.2v3.3c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-3.3L12 17.4Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-3">
          <path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8Z" />
        </svg>
      )}
    </span>
  );
}

/** Les quatre réactions. Une seule par membre : toucher une autre la change, toucher la même la retire. */
function Reactions({ story, reactAction }: { story: StoryView; reactAction?: (storyId: string, kind: StoryReactionKind | null) => Promise<void> }) {
  const fresh = { counts: story.reactions, mine: story.myReaction };
  const [state, setState] = useState(fresh);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();

  // La page a été relue : on reprend les vrais nombres.
  const [seen, setSeen] = useState(story.reactions);
  if (seen !== story.reactions) {
    setSeen(story.reactions);
    setState(fresh);
  }

  function react(kind: StoryReactionKind) {
    if (!reactAction) return;
    const before = state;
    const next = before.mine === kind ? null : kind;
    const counts = { ...before.counts };
    if (before.mine) counts[before.mine] = Math.max(0, counts[before.mine] - 1);
    if (next) counts[next] += 1;
    // Le nombre change tout de suite ; si l'envoi rate, on revient en arrière.
    setState({ counts, mine: next });
    setFailed(false);
    startTransition(async () => {
      try {
        await reactAction(story.id, next);
      } catch {
        setState(before);
        setFailed(true);
      }
    });
  }

  return (
    <>
      <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label="Reactions">
        {STORY_REACTIONS.map((kind) => {
          const active = state.mine === kind;
          const inside = (
            <>
              <span key={active ? "on" : "off"} className={active ? "reaction-in" : ""}>
                <StoryReactionIcon kind={kind} className="size-6" />
              </span>
              <span className="min-w-[1ch] text-sm font-bold tabular-nums">{state.counts[kind]}</span>
            </>
          );
          const look = "flex min-h-11 items-center justify-center gap-2 rounded-full px-1.5 py-1.5 ring-1";
          return reactAction ? (
            <button
              key={kind}
              type="button"
              onClick={() => react(kind)}
              aria-pressed={active}
              aria-label={`${REACTION_LABELS[kind]}, ${state.counts[kind]}`}
              title={REACTION_LABELS[kind]}
              className={`${look} outline-none transition focus-visible:ring-2 focus-visible:ring-accent active:scale-95 ${
                active ? "bg-white/20 text-white ring-accent" : "bg-white/[0.07] text-white/75 ring-white/10 hover:bg-white/15 hover:text-white"
              }`}
            >
              {inside}
            </button>
          ) : (
            <span key={kind} title={REACTION_LABELS[kind]} className={`${look} bg-white/[0.07] text-white/75 ring-white/10`}>
              {inside}
            </span>
          );
        })}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-200">
          Your reaction was not saved. Try again.
        </p>
      )}
    </>
  );
}

/** Le menu « ••• » : supprimer, en deux touches (pas d'erreur par accident). */
function StoryMenu({ title, open, onOpenChange, onDelete }: { title: string; open: boolean; onOpenChange: (open: boolean) => void; onDelete: () => Promise<void> }) {
  const box = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  // Toucher à côté, ou Échap : le menu se ferme.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onOpenChange(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={box} className="relative -mr-2 -mt-1 shrink-0">
      <button
        type="button"
        onClick={() => {
          setArmed(false);
          setFailed(false);
          onOpenChange(!open);
        }}
        aria-expanded={open}
        aria-label={`Options for ${title}`}
        className="flex size-11 items-center justify-center rounded-full text-white/60 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-accent"
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden>
          <circle cx="5" cy="12" r="1.9" />
          <circle cx="12" cy="12" r="1.9" />
          <circle cx="19" cy="12" r="1.9" />
        </svg>
      </button>
      {open && (
        <div className="anim-dropdown absolute right-0 top-full z-10 w-52 rounded-2xl border border-white/15 bg-[#24123f] p-1.5 shadow-2xl shadow-black/60">
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!armed) {
                setArmed(true);
                return;
              }
              setFailed(false);
              startTransition(async () => {
                try {
                  await onDelete();
                } catch {
                  setFailed(true);
                  setArmed(false);
                }
              });
            }}
            className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition disabled:opacity-60 ${
              armed ? "bg-red-500 text-white" : "text-red-200 hover:bg-red-500/15"
            }`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0" aria-hidden>
              <path d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.5 6.5l.8 12a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12M10 10.5v6M14 10.5v6" />
            </svg>
            {pending ? "Deleting…" : armed ? "Tap again to delete" : "Delete story"}
          </button>
          {failed && (
            <p role="alert" className="px-3 pb-1.5 pt-1 text-xs font-semibold text-red-200">
              Not deleted. Try again.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Les réactions dessinées (pas d'émojis) : pouce, cœur, mains, flamme. */
function StoryReactionIcon({ kind, className }: { kind: StoryReactionKind; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      {kind === "like" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#2f7cf6" />
          <path
            d="M6.3 11h2.1v6.6H6.3zM9.9 11.3l2.5-4.5c.4-.7 1.3-.9 1.9-.4.5.4.6 1 .5 1.6l-.5 2.2h3.1c1 0 1.7.9 1.5 1.9l-.9 4.1c-.2.8-.9 1.4-1.7 1.4h-5.4a1 1 0 0 1-1-1v-5.3Z"
            fill="#fff"
          />
        </>
      )}
      {kind === "love" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#ef4444" />
          <path d="M12 17.6s-5.3-3.1-5.3-6.8a2.9 2.9 0 0 1 5.3-1.7 2.9 2.9 0 0 1 5.3 1.7c0 3.7-5.3 6.8-5.3 6.8Z" fill="#fff" />
        </>
      )}
      {kind === "clap" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#f5a524" />
          {/* Deux mains qui se touchent, et trois traits pour le bruit */}
          <g stroke="#7a3d00" strokeWidth="1.3" strokeLinecap="round">
            <path d="M12 3.6v2M8.4 4.6l.8 1.7M15.6 4.6l-.8 1.7" />
          </g>
          <g fill="#fff" stroke="#f5a524" strokeWidth="0.7">
            <path d="M11.4 8.4c.6-.5 1.4-.3 1.7.4l3 6.6c.7 1.7-.1 3.5-1.8 4.1-1.4.5-2.8 0-3.6-1.2l-3.1-4.6c-.4-.6-.2-1.3.3-1.6.5-.3 1.1-.2 1.5.2l1.3 1.4-.1-4c0-.5.3-1 .8-1.3Z" transform="rotate(24 12 13)" />
            <path d="M12.6 8.4c-.6-.5-1.4-.3-1.7.4l-3 6.6c-.7 1.7.1 3.5 1.8 4.1 1.4.5 2.8 0 3.6-1.2l3.1-4.6c.4-.6.2-1.3-.3-1.6-.5-.3-1.1-.2-1.5.2l-1.3 1.4.1-4c0-.5-.3-1-.8-1.3Z" transform="rotate(-14 12 13)" />
          </g>
        </>
      )}
      {kind === "fire" && (
        <>
          <circle cx="12" cy="12" r="11" fill="#3b1030" />
          <path d="M12.4 3.8c.4 2.9 4.9 4.8 4.9 9.3a5.3 5.3 0 0 1-10.6 0c0-2 .9-3.3 1.9-4.3.2 1.1.8 1.8 1.5 2.1-.1-2.7.7-5.3 2.3-7.1Z" fill="#ff6a2b" />
          <path d="M12.2 10.6c.3 1.5 2.4 2.1 2.4 4.2a2.6 2.6 0 0 1-5.2 0c0-1 .5-1.7 1-2.2.1.5.4.8.8 1 0-1.1.3-2.2 1-3Z" fill="#ffd25e" />
        </>
      )}
    </svg>
  );
}
