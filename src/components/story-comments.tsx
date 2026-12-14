"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { MAX_COMMENT, type StoryCommentView, type StoryView } from "@/lib/stories-shared";

/** Sans toucher « Show all », on voit seulement les derniers commentaires. */
const FIRST_SHOWN = 3;

/** Les commentaires d'une histoire : les lire, en écrire un (15 caractères au plus), en supprimer un. */
export function StoryComments({
  story,
  commentAction,
  deleteAction,
}: {
  story: StoryView;
  /** Absent pour l'admin : il lit et supprime seulement */
  commentAction?: (storyId: string, text: string) => Promise<string | null>;
  deleteAction: (commentId: string) => Promise<void>;
}) {
  const [all, setAll] = useState(false);
  const { comments, commentCount } = story;
  const shown = all ? comments : comments.slice(-FIRST_SHOWN);
  if (!commentAction && comments.length === 0) return null;

  return (
    <section aria-label={`Comments on ${story.title}`} className="mt-4 border-t border-white/10 pt-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-white">
          Comments <span className="tabular-nums text-white/60">{commentCount}</span>
        </h4>
        {comments.length > FIRST_SHOWN && (
          <button
            type="button"
            onClick={() => setAll(!all)}
            aria-expanded={all}
            className="-my-2 min-h-11 rounded-full px-2 text-xs font-bold text-[#ffc79a] outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-accent"
          >
            {all ? "Show less" : "Show all"}
          </button>
        )}
      </div>

      {comments.length === 0 ? (
        <p className="mt-1 text-xs text-white/60">No comment yet. Be the first!</p>
      ) : (
        <ul className={`mt-2 space-y-2 ${all ? "max-h-80 overflow-y-auto" : ""}`}>
          {shown.map((comment) => (
            <Comment
              key={comment.id}
              comment={comment}
              href={!commentAction ? `/admin/members/${comment.author.id}` : comment.mine ? "/profile" : `/members/${comment.author.id}`}
              deleteAction={deleteAction}
            />
          ))}
        </ul>
      )}
      {commentAction && <CommentForm storyId={story.id} onSend={commentAction} />}
    </section>
  );
}

function Comment({ comment, href, deleteAction }: { comment: StoryCommentView; href: string; deleteAction: (commentId: string) => Promise<void> }) {
  // Supprimer en deux touches (pas d'erreur par accident)
  const [armed, setArmed] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const { author } = comment;

  function remove() {
    if (!armed) {
      setArmed(true);
      return;
    }
    setFailed(false);
    startTransition(async () => {
      try {
        await deleteAction(comment.id);
      } catch {
        setFailed(true);
        setArmed(false);
      }
    });
  }

  return (
    <li className="flex items-center gap-2.5">
      <MemberAvatar userId={author.id} name={author.name} hasPhoto={author.hasPhoto} size="size-8" />
      <div className="min-w-0 flex-1">
        <p className="break-words text-xs text-white/60">
          <Link href={href} className="font-bold text-white/85 hover:underline">
            {author.name}
          </Link>{" "}
          · {comment.when}
        </p>
        <p className="break-words text-sm font-medium text-white">{comment.body}</p>
        {failed && (
          <p role="alert" className="text-xs font-semibold text-red-200">
            Not deleted. Try again.
          </p>
        )}
      </div>
      {comment.canDelete && (
        <button
          type="button"
          onClick={remove}
          onBlur={() => setArmed(false)}
          disabled={pending}
          aria-label={armed ? "Tap again to delete this comment" : `Delete the comment "${comment.body}"`}
          className={`flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full px-3 text-xs font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60 ${
            armed ? "bg-red-500 text-white" : "text-white/50 hover:bg-white/10 hover:text-white"
          }`}
        >
          {armed ? (
            pending ? "Deleting…" : "Delete?"
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="size-4" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          )}
        </button>
      )}
    </li>
  );
}

function CommentForm({ storyId, onSend }: { storyId: string; onSend: (storyId: string, text: string) => Promise<string | null> }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send(event: FormEvent) {
    event.preventDefault();
    if (pending || !text.trim()) return;
    setError(null);
    startTransition(async () => {
      try {
        const problem = await onSend(storyId, text);
        if (problem) setError(problem);
        else setText("");
      } catch {
        setError("Your comment was not sent. Try again.");
      }
    });
  }

  return (
    <form onSubmit={send} className="mt-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={MAX_COMMENT}
            readOnly={pending}
            autoComplete="off"
            enterKeyHint="send"
            aria-label={`Your comment, ${MAX_COMMENT} characters maximum`}
            placeholder="Nice story!"
            className="h-11 w-full rounded-full border border-white/15 bg-black/25 pl-4 pr-14 text-base text-white outline-none placeholder:text-white/40 focus:border-accent"
          />
          <span aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold tabular-nums text-white/60">
            {text.length}/{MAX_COMMENT}
          </span>
        </div>
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="min-h-11 shrink-0 rounded-full bg-gradient-to-r from-accent to-brand px-5 text-sm font-bold text-white outline-none transition focus-visible:ring-2 focus-visible:ring-white active:scale-95 disabled:opacity-50"
        >
          {pending ? "Sending…" : "Send"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-200">
          {error}
        </p>
      )}
    </form>
  );
}
