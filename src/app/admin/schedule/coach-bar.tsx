"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { createCoachAction, updateCoachAction } from "./actions";

// Les coachs : choisir celui dont on gère l'emploi du temps, en ajouter un, le renommer,
// le cacher du site, et copier le lien de sa page de réservation.

type Coach = { id: string; name: string; active: boolean };

const SITE = "https://misterrindra.mg/creneaux-disponibles.html";

export function CoachBar({ coaches, current }: { coaches: Coach[]; current: Coach }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(current.name);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  const link = current.id === "rindra" ? SITE : `${SITE}?coach=${encodeURIComponent(current.id)}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {coaches.map((c) => (
          <Link
            key={c.id}
            href={`/admin/schedule?coach=${encodeURIComponent(c.id)}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              c.id === current.id ? "bg-white text-[#2a0a1c]" : "bg-white/[0.06] text-white/75 ring-1 ring-white/10 hover:text-white"
            } ${c.active ? "" : "opacity-50"}`}
          >
            {c.name}
            {!c.active && " (hidden)"}
          </Link>
        ))}
        {adding ? (
          <form action={createCoachAction} className="flex items-center gap-2">
            <input
              name="name"
              required
              minLength={2}
              maxLength={60}
              autoFocus
              placeholder="Coach name"
              className="w-40 rounded-full bg-black/30 px-3.5 py-2 text-sm text-white outline-none ring-1 ring-white/15 placeholder:text-white/35 focus:ring-2 focus:ring-accent/60"
            />
            <button type="submit" className="rounded-full bg-gradient-to-r from-accent to-brand px-4 py-2 text-sm font-bold text-white">
              Add
            </button>
            <button type="button" onClick={() => setAdding(false)} className="rounded-full px-3 py-2 text-sm text-white/60 hover:text-white">
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="rounded-full px-4 py-2 text-sm font-semibold text-accent ring-1 ring-dashed ring-accent/50 transition hover:bg-accent/10"
          >
            + Add a coach
          </button>
        )}
      </div>

      {/* Le coach choisi : son nom, visible ou caché sur le site, son lien de réservation */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/10">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          aria-label="Coach name"
          className="w-44 rounded-full bg-black/30 px-3.5 py-1.5 text-sm text-white outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-accent/60"
        />
        <button
          type="button"
          disabled={pending || name.trim() === current.name || name.trim().length < 2}
          onClick={() => startTransition(() => updateCoachAction(current.id, { name: name.trim() }))}
          className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 hover:bg-white/10 disabled:opacity-40"
        >
          Rename
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => updateCoachAction(current.id, { active: !current.active }))}
          className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white/75 ring-1 ring-white/20 hover:bg-white/10 disabled:opacity-40"
        >
          {current.active ? "Hide from the website" : "Show on the website"}
        </button>
        <span className="hidden min-w-0 flex-1 sm:block" />
        <code className="min-w-0 max-w-full flex-1 truncate rounded-lg bg-black/30 px-2.5 py-1.5 text-[11px] text-white/70 sm:flex-none">{link}</code>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              // Le navigateur refuse : l'admin peut sélectionner le lien.
            }
          }}
          className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
      </div>
    </div>
  );
}
