"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type CSSProperties } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { TicketConfirmDialog } from "@/components/ticket-confirm-dialog";
import { TicketChip } from "@/components/ticket-icon";
import { TICKET_COSTS } from "@/lib/tickets-shared";
import { cancelRandomSearch, startRandomSearch } from "./actions";

// La carte "partenaire au hasard", façon radar : ma photo au centre, des cercles autour.
// Pendant la recherche : les ondes partent du centre, le faisceau tourne, et les photos des
// membres de l'app sortent une à une autour de moi, comme des épingles sur une carte.
// Dès que deux personnes cherchent en même temps, l'appel démarre.

export type RadarPerson = { id: string; name: string; hasPhoto: boolean };

/** Où sortent les épingles (en % de la scène) : autour du centre, sans le cacher. */
const SPOTS = [
  { x: 27, y: 15, size: "size-12" },
  { x: 79, y: 22, size: "size-11" },
  { x: 11, y: 47, size: "size-10" },
  { x: 89, y: 58, size: "size-12" },
  { x: 24, y: 82, size: "size-11" },
  { x: 70, y: 86, size: "size-10" },
  { x: 54, y: 6, size: "size-9" },
];

export function RandomSearchCard({
  me,
  people,
  onlineCount,
}: {
  me: RadarPerson;
  /** Des membres de l'app (en ligne d'abord) : leurs photos sortent pendant la recherche */
  people: RadarPerson[];
  onlineCount: number;
}) {
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  // Pendant la recherche : on demande toutes les 2,5 s si un partenaire est arrivé.
  useEffect(() => {
    if (!searching) return;

    const timer = setInterval(async () => {
      try {
        const response = await fetch("/api/match/status");
        if (!response.ok) return;
        const data = (await response.json()) as { status: string; callId?: string };
        if (data.status === "matched" && data.callId) {
          clearInterval(timer);
          router.push(`/call/${data.callId}`);
        } else if (data.status === "idle") {
          setSearching(false);
          setMessage("No partner found yet. Try again in a moment!");
        }
      } catch {
        // Petite erreur réseau : on réessaiera au prochain tour.
      }
    }, 2500);

    return () => {
      clearInterval(timer);
      // Si on quitte la page pendant la recherche, on sort de la file.
      cancelRandomSearch().catch(() => {});
    };
  }, [searching, router]);

  /** « Search a partner » (après la fenêtre de confirmation) : on entre dans la file. Rend une erreur, ou null. */
  async function start(): Promise<string | null> {
    setMessage(null);
    const result = await startRandomSearch();
    if (result.error) return result.error;
    if (result.callId) router.push(`/call/${result.callId}`);
    else setSearching(true);
    return null;
  }

  function cancel() {
    startTransition(async () => {
      await cancelRandomSearch();
      setSearching(false);
      setMessage(null);
    });
  }

  const pins = people.slice(0, SPOTS.length);

  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] bg-[radial-gradient(120%_90%_at_50%_45%,#5a1a6e_0%,#3a1250_45%,#25102f_100%)] px-4 pb-6 pt-5 text-center shadow-[0_30px_60px_-30px_rgba(0,0,0,0.85)] ring-1 ring-white/10 max-sm:-mx-4 max-sm:rounded-none max-sm:px-0 max-sm:ring-0 sm:px-6">
      {/* Téléphone : la carte touche les bords de l'écran (pas de marge, pas d'espace) */}
      {/* Le titre */}
      <p className="font-display text-[11px] font-extrabold uppercase tracking-[0.3em] text-accent">Random video call</p>
      <h2 className="mt-1 font-display text-2xl font-extrabold text-white">Meet a new partner</h2>
      <p className="mt-0.5 px-4 text-sm text-white/60 sm:px-0">
        {onlineCount > 0
          ? `${onlineCount} ${onlineCount === 1 ? "member" : "members"} online now`
          : "Practice English with a surprise member of the club"}
      </p>

      {/* Le radar */}
      <div className="relative mx-auto mt-4 aspect-square w-full max-w-[19rem] max-sm:max-w-none">
        {/* Des petits points, comme une carte du monde vue de loin */}
        <span
          aria-hidden
          className="absolute inset-[4%] rounded-full bg-[radial-gradient(rgba(255,255,255,0.13)_1px,transparent_1.5px)] [background-size:13px_13px] [mask-image:radial-gradient(circle,#000_45%,transparent_72%)]"
        />
        {/* Les cercles fixes */}
        {[92, 68, 44].map((size) => (
          <span
            key={size}
            aria-hidden
            style={{ width: `${size}%`, height: `${size}%` }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.09]"
          />
        ))}

        {searching && (
          <>
            {/* Le faisceau qui tourne */}
            <span
              aria-hidden
              className="radar-sweep absolute inset-[4%] rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_290deg,rgba(247,148,74,0.32)_360deg)]"
            />
            {/* Les ondes qui partent du centre */}
            {[0, 1000, 2000].map((wait) => (
              <span
                key={wait}
                aria-hidden
                style={{ animationDelay: `${wait}ms` }}
                className="radar-ripple absolute inset-[4%] rounded-full border-2 border-accent/50 bg-accent/[0.06]"
              />
            ))}
          </>
        )}

        {/* Moi, au centre */}
        <span className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <span aria-hidden className={`absolute -inset-3 rounded-full bg-accent/25 blur-md ${searching ? "anim-ping" : ""}`} />
          <span className="relative block rounded-full bg-gradient-to-br from-accent to-brand p-[3px] shadow-[0_12px_30px_-8px_rgba(156,11,59,0.8)]">
            <span className="block rounded-full bg-[#2a1238] p-[3px]">
              <MemberAvatar userId={me.id} name={me.name} hasPhoto={me.hasPhoto} size="size-20" />
            </span>
          </span>
        </span>

        {/* Les membres : ils sortent un par un quand on cherche */}
        {searching &&
          pins.map((person, index) => {
            const spot = SPOTS[index];
            return (
              <span
                key={person.id}
                aria-hidden
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              >
                <span className="pin-pop block" style={{ "--d": `${250 + index * 380}ms` } as CSSProperties}>
                  <span
                    className="pin-float relative block"
                    style={{ "--d": `${index * 240}ms`, "--t": `${3 + (index % 3) * 0.6}s` } as CSSProperties}
                  >
                    {/* L'épingle : la photo dans un rond blanc, avec une petite pointe */}
                    <span className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-white" />
                    <span className="relative block rounded-full bg-white p-[2.5px] shadow-[0_8px_18px_-6px_rgba(0,0,0,0.7)]">
                      <MemberAvatar userId={person.id} name={person.name} hasPhoto={person.hasPhoto} size={spot.size} />
                    </span>
                  </span>
                </span>
              </span>
            );
          })}
      </div>

      {/* En bas : chercher, ou raccrocher pendant la recherche */}
      {searching ? (
        <div className="mt-3 flex flex-col items-center gap-3">
          <p aria-live="polite" className="text-[15px] font-semibold text-white">
            <span className="radar-dots">Looking for a partner</span>
          </p>
          <p className="-mt-2 text-xs text-white/50">The call starts as soon as someone else searches too.</p>
          <button
            type="button"
            onClick={cancel}
            disabled={pending}
            aria-label="Stop searching"
            className="flex size-14 items-center justify-center rounded-full bg-red-500 text-white shadow-[0_12px_28px_-8px_rgba(239,68,68,0.8)] transition hover:bg-red-600 active:scale-95 disabled:opacity-60"
          >
            <HangUpIcon />
          </button>
        </div>
      ) : (
        <div className="mx-auto mt-3 max-w-xs">
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-accent to-brand px-5 py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-brand/40 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            <PhoneIcon />
            Search a partner
            <TicketChip count={TICKET_COSTS.call} title="Cost" />
          </button>
          <p className="mt-2 text-xs text-white/45">The caller pays 1 ticket when the call starts.</p>
        </div>
      )}

      {/* Avant de chercher : la fenêtre de confirmation (le ticket part quand l'appel commence) */}
      {confirming && (
        <TicketConfirmDialog
          kind="Random video call"
          title="Search a partner?"
          item="A surprise member of the club"
          cost={TICKET_COSTS.call}
          note="You pay only when a partner is found and the call starts. No call, no ticket."
          confirmLabel="Search"
          onConfirm={start}
          onClose={() => setConfirming(false)}
        />
      )}

      <p aria-live="polite" className="mt-3 text-center text-sm text-amber-300 empty:hidden">
        {message}
      </p>
    </section>
  );
}

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 1.9Z" />
    </svg>
  );
}

/** Le téléphone raccroché (le combiné à l'horizontale). */
function HangUpIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
      <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.99.99 0 0 1 0-1.41C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .28-.11.53-.29.71l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 0 0-2.67-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9Z" />
    </svg>
  );
}
