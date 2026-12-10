"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { ArrowIcon, SearchIcon, UsersIcon } from "../admin-icons";
import { DeleteMemberButton } from "./delete-member-button";
import { PlanChip, ROLE_META, RoleIcon, RoleStatus, roleOf } from "./role-status";

export type AdminMemberRow = {
  id: string;
  name: string;
  firstName: string;
  email: string;
  level: string | null;
  place: string | null;
  completed: boolean;
  /** Rôle donné par l'admin : member (aucun) | leader | teacher */
  role: string;
  /** Abonnement en cours (null = Member) */
  plan: "class" | "pro" | null;
  /** Demande en attente : leader | teacher */
  roleRequest: string | null;
  hasPhoto: boolean;
  online: boolean;
  joined: string;
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "online", label: "Online" },
  { key: "waiting", label: "Waiting" },
  { key: "member", label: "Members" },
  { key: "class", label: "Class Members" },
  { key: "pro", label: "Pro Members" },
  { key: "leader", label: "Leaders" },
  { key: "teacher", label: "Coaches" },
  { key: "pending", label: "Not finished" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

/** Sans accents et en minuscules : "Loïc" se trouve en tapant "loic". */
function simplify(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function matchesFilter(member: AdminMemberRow, filter: FilterKey): boolean {
  if (filter === "online") return member.online;
  if (filter === "waiting") return Boolean(member.roleRequest);
  if (filter === "member") return member.plan === null;
  if (filter === "class" || filter === "pro") return member.plan === filter;
  if (filter === "leader" || filter === "teacher") return roleOf(member.role) === filter;
  if (filter === "pending") return !member.completed;
  return true;
}

/** Les colonnes du grand écran : membre, niveau, lieu, statut, boutons. */
const COLUMNS = "xl:grid-cols-[minmax(0,2.1fr)_minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1.7fr)_auto]";

function LevelChip({ level }: { level: string | null }) {
  if (!level) return <span className="text-xs text-white/30">No level</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#6d72ff]/15 px-2.5 py-1 text-[11px] font-semibold text-[#c9cbff] ring-1 ring-[#8b8fff]/25">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden className="size-3">
        <path d="M5 20v-5M12 20V9M19 20V4" />
      </svg>
      {level}
    </span>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-px size-3.5 shrink-0 text-white/40">
      <path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

// La liste des membres côté admin : recherche instantanée + filtres.
export function MembersBrowser({ members }: { members: AdminMemberRow[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");

  const shown = useMemo(() => {
    const needle = simplify(query.trim());
    return members.filter(
      (member) =>
        matchesFilter(member, filter) &&
        (!needle || simplify(`${member.name} ${member.email} ${member.place ?? ""}`).includes(needle)),
    );
  }, [members, query, filter]);

  return (
    <div className="anim-rise space-y-5" style={{ "--d": "100ms" } as React.CSSProperties}>
      {/* ----- Recherche + filtres ----- */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <label className="neu-inset flex items-center gap-3 rounded-2xl px-4 py-3 focus-within:ring-2 focus-within:ring-accent/60 xl:w-80 xl:shrink-0">
          <SearchIcon className="size-5 shrink-0 text-white/45" />
          <span className="sr-only">Search a member</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, email or city…"
            className="w-full bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold text-white/50 hover:text-white"
            >
              Clear
            </button>
          )}
        </label>

        <div role="group" aria-label="Filter members" className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1 xl:pb-0">
          {FILTERS.map((option) => {
            const count = members.filter((member) => matchesFilter(member, option.key)).length;
            const active = filter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option.key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-all duration-300 ${
                  active
                    ? "bg-gradient-to-r from-accent to-brand text-white shadow-lg shadow-brand/30"
                    : "neu-sm text-white/65 hover:text-white"
                }`}
              >
                {option.key === "online" && <span aria-hidden className="size-1.5 rounded-full bg-emerald-300" />}
                {(option.key === "member" || option.key === "class" || option.key === "pro" || option.key === "leader" || option.key === "teacher") && (
                  <RoleIcon role={option.key} className="size-3.5 opacity-80" />
                )}
                {option.label}
                <span className={`tabular-nums ${active ? "text-white/80" : "text-white/40"}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ----- La liste ----- */}
      {shown.length === 0 ? (
        <div className="neu flex flex-col items-center rounded-3xl px-4 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-white/10 text-white/60">
            <UsersIcon className="size-7" />
          </span>
          <p className="mt-3 font-semibold text-white">No member found</p>
          <p className="mt-1 text-sm text-white/50">Try another name or another filter.</p>
        </div>
      ) : (
        <div className="neu overflow-hidden rounded-3xl max-sm:-mx-4 max-sm:!rounded-none max-sm:!border-x-0">
          {/* Les titres des colonnes (grand écran) */}
          <div className={`hidden gap-4 border-b border-white/10 bg-white/[0.03] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white/40 xl:grid ${COLUMNS}`}>
            <span>Member</span>
            <span>Level</span>
            <span>Location</span>
            <span>Status · click to change</span>
            <span className="w-24 text-right">Actions</span>
          </div>

          <ul className="divide-y divide-white/[0.06]">
            {shown.map((member, index) => {
              const role = roleOf(member.role);
              // La couleur : le rôle Leader / Coach d'abord, sinon l'abonnement
              const tone = role !== "member" ? role : (member.plan ?? "member");
              return (
                <li
                  key={member.id}
                  style={{ "--d": `${Math.min(index, 14) * 30}ms` } as React.CSSProperties}
                  className={`anim-rise group relative px-4 py-4 transition-colors duration-200 hover:bg-white/[0.045] sm:px-5 xl:grid xl:items-center xl:gap-4 ${COLUMNS}`}
                >
                  {/* Un trait de couleur à gauche au survol (couleur du statut) */}
                  <span aria-hidden className={`absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-gradient-to-b opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${ROLE_META[tone].ring}`} />

                  {/* Le membre + les boutons (sur téléphone, les boutons restent sur la même ligne) */}
                  <div className="flex min-w-0 items-center gap-3 xl:contents">
                    <Link href={`/admin/members/${member.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="relative shrink-0">
                        {/* L'anneau de la photo prend la couleur du statut */}
                        <span className={`block rounded-full bg-gradient-to-br p-[2px] ${ROLE_META[tone].ring}`}>
                          <span className="block rounded-full bg-[#2a1238] p-[2px]">
                            <MemberAvatar userId={member.id} name={member.name} hasPhoto={member.hasPhoto} size="size-10" />
                          </span>
                        </span>
                        {member.online && (
                          <span aria-label="Online" className="absolute -bottom-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full bg-[#2a1238]">
                            <span className="absolute size-2.5 animate-ping rounded-full bg-emerald-400/60" />
                            <span className="relative size-2.5 rounded-full bg-emerald-400" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-bold leading-snug text-white transition-colors group-hover:text-accent">
                          {member.name}
                        </span>
                        <span className="block break-all text-xs text-white/45">{member.email}</span>
                      </span>
                    </Link>

                    {/* Colonnes du grand écran */}
                    <span className="hidden xl:block">
                      <LevelChip level={member.level} />
                    </span>
                    <span className="hidden min-w-0 xl:block">
                      <span className="flex items-start gap-1.5 text-xs text-white/70">
                        <PinIcon />
                        <span className="min-w-0 break-words">{member.place ?? <span className="text-white/30">Unknown</span>}</span>
                      </span>
                      <span className="mt-0.5 block pl-5 text-[11px] text-white/35">Joined {member.joined}</span>
                    </span>
                    <span className="hidden min-w-0 xl:block">
                      <span className="flex flex-wrap items-center gap-1.5">
                      <PlanChip plan={member.plan} />
                      <RoleStatus userId={member.id} role={member.role} roleRequest={member.roleRequest} completed={member.completed} />
                    </span>
                    </span>

                    <span className="flex shrink-0 items-center justify-end gap-2 xl:w-24">
                      <DeleteMemberButton userId={member.id} name={member.firstName} compact />
                      <Link
                        href={`/admin/members/${member.id}`}
                        aria-label={`View ${member.name}`}
                        className="neu-sm neu-btn hidden size-9 items-center justify-center rounded-full text-white/70 transition group-hover:text-accent sm:flex"
                      >
                        <ArrowIcon />
                      </Link>
                    </span>
                  </div>

                  {/* Téléphone et tablette : les détails sous le nom */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-[3.25rem] text-[11px] xl:hidden">
                    <PlanChip plan={member.plan} />
                    <RoleStatus userId={member.id} role={member.role} roleRequest={member.roleRequest} completed={member.completed} />
                    {member.level && <LevelChip level={member.level} />}
                    {member.place && (
                      <span className="inline-flex min-w-0 items-start gap-1 break-words text-white/50">
                        <PinIcon />
                        {member.place}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="text-center text-xs text-white/35">
        Showing {shown.length} of {members.length}
      </p>
    </div>
  );
}
