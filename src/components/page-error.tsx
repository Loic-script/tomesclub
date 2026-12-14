"use client";

import { useEffect } from "react";
import { reloadIfOldVersion } from "@/lib/page-recovery";

/**
 * Une page (ou un bouton) a eu une erreur : on le dit simplement, avec « Try again ».
 * Sans cette carte, toute l'application était remplacée par une page blanche.
 */
export function PageError({ error, retry, home }: { error: unknown; retry: () => void; home: { href: string; label: string } }) {
  useEffect(() => {
    console.error(error);
    reloadIfOldVersion(error);
  }, [error]);

  return (
    <div role="alert" className="anim-rise mx-auto my-10 w-full max-w-sm rounded-3xl bg-[#2a1238] px-6 py-8 text-center text-white ring-1 ring-white/15">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent/20 text-accent">
        <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M20 12a8 8 0 1 1-2.6-5.9M20 3.5V8h-4.5" />
        </svg>
      </span>
      <h1 className="mt-4 font-display text-xl font-extrabold">This page stopped</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/70">Check your internet connection, then try again.</p>
      <div className="mt-6 grid gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="min-h-11 rounded-full bg-gradient-to-r from-accent to-brand px-5 text-sm font-extrabold text-white transition hover:brightness-110 active:scale-[0.98]"
        >
          Try again
        </button>
        {/* Un vrai chargement de page : il repart de zéro */}
        <a href={home.href} className="flex min-h-11 items-center justify-center rounded-full bg-white/10 px-5 text-sm font-bold text-white transition hover:bg-white/15">
          {home.label}
        </a>
      </div>
    </div>
  );
}
