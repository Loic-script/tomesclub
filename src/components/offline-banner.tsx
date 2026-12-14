"use client";

import { useOffline } from "next/offline";

/**
 * Plus d'internet : un petit message en bas de l'écran. L'action en cours attend,
 * et part toute seule quand internet revient (voir experimental.useOffline dans next.config.ts).
 */
export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <p
      role="status"
      className="anim-rise fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[80] mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2.5 rounded-full bg-[#2a1238] px-5 py-3 text-sm font-semibold text-white shadow-2xl shadow-black/60 ring-1 ring-accent/50"
    >
      <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-accent" />
      No internet. We continue when it comes back.
    </p>
  );
}
