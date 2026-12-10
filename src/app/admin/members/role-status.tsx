"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ROLES, userTypeLabel, type Role } from "@/lib/onboarding-options";
import { acceptRoleAction, refuseRoleAction, setRoleAction } from "./actions";

// Deux statuts par membre :
//  - l'abonnement (Member, Class Member, Pro Member) : vient du paiement, ou du bloc « Tickets » de la fiche ;
//  - le rôle donné par l'admin (aucun, Leader, Coach) : l'étiquette ci-dessous est un bouton qui ouvre
//    un petit menu pour le changer (le membre reçoit une notification). Une ancienne demande Leader / Coach : Accept / Refuse.

/** Tous les statuts qu'on peut afficher (abonnement ou rôle). */
export type StatusKey = Role | "class" | "pro";

export const STATUS_META: Record<StatusKey, { tone: string; ring: string; hint: string; icon: ReactNode }> = {
  member: {
    tone: "bg-white/10 text-white/80 ring-white/15",
    ring: "from-white/45 to-white/10",
    hint: "No Leader or Coach role",
    icon: <path d="M16 19a4 4 0 0 0-8 0M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />,
  },
  class: {
    tone: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/30",
    ring: "from-emerald-300 to-teal-600",
    hint: "Class plan (30 days, 40 tickets)",
    icon: <path d="m2 9 10-5 10 5-10 5zM6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />,
  },
  pro: {
    tone: "bg-amber-400/15 text-amber-200 ring-amber-300/35",
    ring: "from-amber-300 to-orange-600",
    hint: "Pro plan (30 days, 100 tickets)",
    icon: <path d="M5 18h14M5 18l-1.5-9 5 3.5L12 6l3.5 6.5 5-3.5L19 18" />,
  },
  leader: {
    tone: "bg-accent/15 text-accent ring-accent/35",
    ring: "from-accent to-brand",
    hint: "Hosts rooms and events",
    icon: <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" />,
  },
  teacher: {
    tone: "bg-[#6d72ff]/20 text-[#c9cbff] ring-[#8b8fff]/35",
    ring: "from-[#8b8fff] to-[#4b4fd1]",
    hint: "Coaches classes and events",
    icon: <path d="M3 5h18v11H3zM8 21l4-5 4 5M7 9h6M7 12h9" />,
  },
};
export const ROLE_META = STATUS_META;

export const roleOf = (role: string | null | undefined): Role => (ROLES.find((r) => r.value === role)?.value ?? "member");

export function RoleIcon({ role, className = "size-3.5" }: { role: StatusKey; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      {STATUS_META[role].icon}
    </svg>
  );
}

/** L'abonnement en cours, en étiquette de couleur (Member n'a pas d'étiquette). */
export function PlanChip({ plan, large = false }: { plan: "class" | "pro" | null; large?: boolean }) {
  if (!plan) return null;
  const meta = STATUS_META[plan];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold ring-1 ${meta.tone} ${large ? "px-3.5 py-2 text-sm" : "px-2.5 py-1 text-[11px]"}`}>
      <RoleIcon role={plan} className={large ? "size-4" : "size-3.5"} />
      {plan === "class" ? "Class Member" : "Pro Member"}
    </span>
  );
}

const MENU_WIDTH = 248;

/** L'étiquette du rôle. Un clic ouvre le menu : aucun (Member), Leader, Coach. */
export function StatusPicker({ userId, role, large = false }: { userId: string; role: string; large?: boolean }) {
  const [shown, setShown] = useOptimistic<Role, Role>(roleOf(role), (_, next) => next);
  const [pending, startTransition] = useTransition();
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const meta = ROLE_META[shown];

  function toggle() {
    if (pos || !button.current) return setPos(null);
    // Le menu s'ouvre sous l'étiquette, ou au-dessus s'il n'y a pas assez de place en bas
    const r = button.current.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 290;
    setPos({
      top: up ? r.top - 8 : r.bottom + 8,
      left: Math.max(8, Math.min(window.innerWidth - MENU_WIDTH - 8, r.left)),
      up,
    });
  }

  // Fermer le menu : clic ailleurs, touche Échap, ou la page qui défile
  useEffect(() => {
    if (!pos) return;
    const outside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!menu.current?.contains(target) && !button.current?.contains(target)) setPos(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPos(null);
    const scroll = (e: Event) => !menu.current?.contains(e.target as Node) && setPos(null);
    window.addEventListener("mousedown", outside);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", scroll);
    return () => {
      window.removeEventListener("mousedown", outside);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", scroll);
    };
  }, [pos]);

  function choose(next: Role) {
    setPos(null);
    if (next === shown) return;
    startTransition(async () => {
      setShown(next);
      await setRoleAction(userId, next);
    });
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        title="Change the role"
        onClick={toggle}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-bold ring-1 transition duration-200 hover:brightness-125 active:scale-95 ${meta.tone} ${
          large ? "px-3.5 py-2 text-sm" : "px-2.5 py-1 text-[11px]"
        } ${pending ? "animate-pulse" : ""}`}
      >
        <RoleIcon role={shown} className={large ? "size-4" : "size-3.5"} />
        {userTypeLabel(shown)}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={`size-3 opacity-60 transition-transform duration-200 ${pos ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {pos &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label="Choose a role"
            style={{ top: pos.top, left: pos.left, width: MENU_WIDTH, translate: pos.up ? "0 -100%" : undefined }}
            className="fixed z-[80]"
          >
            <div className="anim-pop overflow-hidden rounded-2xl border border-white/15 bg-[#22102f]/95 p-1.5 text-white shadow-2xl shadow-black/60 backdrop-blur-xl">
              <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">Leader or Coach role</p>
              {ROLES.map((r) => {
                const m = ROLE_META[r.value];
                const on = r.value === shown;
                return (
                  <button
                    key={r.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={on}
                    onClick={() => choose(r.value)}
                    className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${on ? "bg-white/10" : "hover:bg-white/[0.07]"}`}
                  >
                    <span className={`flex size-8 shrink-0 items-center justify-center rounded-xl ring-1 ${m.tone}`}>
                      <RoleIcon role={r.value} className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold">{r.label}</span>
                      <span className="block text-[11px] text-white/50">{m.hint}</span>
                    </span>
                    {on && (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-4 shrink-0 text-accent">
                        <path d="m5 12 5 5 9-10" />
                      </svg>
                    )}
                  </button>
                );
              })}
              <p className="px-2.5 pb-1 pt-1.5 text-[10.5px] leading-snug text-white/40">The member gets a notification. Class and Pro Member come from a plan (Tickets box of the profile).</p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function RoleStatus({
  userId,
  role,
  roleRequest,
  completed,
  large = false,
}: {
  userId: string;
  role: string;
  roleRequest: string | null;
  completed: boolean;
  /** Fiche du membre : boutons plus grands. */
  large?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  if (!completed) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-300/25">
        <span aria-hidden className="size-1.5 rounded-full bg-amber-300" />
        Profile not finished
      </span>
    );
  }

  const button = large ? "px-4 py-2 text-sm" : "px-2.5 py-1 text-[11px]";

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusPicker userId={userId} role={role} large={large} />
      {roleRequest && (
        <span className="inline-flex flex-wrap items-center gap-1 rounded-full bg-amber-400/10 p-0.5 pl-2.5 ring-1 ring-amber-300/30">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold text-amber-200">
            <span aria-hidden className="anim-ping size-1.5 rounded-full bg-amber-300" />
            Asks {userTypeLabel(roleRequest)}
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => acceptRoleAction(userId))}
            className={`rounded-full bg-emerald-500 font-bold text-white transition hover:bg-emerald-400 disabled:opacity-50 ${button}`}
          >
            Accept
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => startTransition(() => refuseRoleAction(userId))}
            className={`rounded-full font-semibold text-white/70 transition hover:bg-red-500/20 hover:text-red-200 disabled:opacity-50 ${button}`}
          >
            Refuse
          </button>
        </span>
      )}
    </span>
  );
}
