"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactElement } from "react";
import { SideRail, type RailItem } from "@/components/side-rail";
import { GuideDialog } from "@/components/guide-dialog";
import { GuideQuestionIcon } from "@/components/guide-icons";
import { TicketIcon } from "@/components/ticket-icon";
import { authClient } from "@/lib/auth-client";
import { COURSE_OPEN } from "@/lib/course-access";
import type { GuideStepData } from "@/lib/guide-defaults";

// La navigation : barre du bas (tablette, ordinateur) ; rail sur le côté droit (téléphone).
const TABS = [
  { href: "/home", label: "Home", icon: HomeIcon },
  { href: "/calls", label: "Calls", icon: PhoneIcon },
  { href: "/rooms", label: "Rooms", icon: RoomsIcon },
  { href: "/events", label: "Events", icon: CalendarIcon },
  { href: "/notifications", label: "Alerts", icon: BellIcon },
  { href: "/profile", label: "Profile", icon: UserIcon },
] as const;

export function BottomNav({ guideSteps = [] }: { guideSteps?: GuideStepData[] }) {
  const pathname = usePathname();
  const router = useRouter();
  // Le guide « How it works »
  const [guideOpen, setGuideOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { unread, tabs, tickets } = useUnreadCount(pathname);

  async function signOut() {
    setSigningOut(true);
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  /** La pastille d'un menu (Alerts = le total ; rien sur le menu ouvert). */
  const badgeOf = (href: string) =>
    href === "/notifications" ? unread : isActive(href) ? 0 : (tabs[TAB_KEY[href] ?? ""] ?? 0);

  /** Un onglet de la barre du bas : icône + nom + pastille. */
  const renderTab = (tab: { href: string; label: string; icon: () => ReactElement }) => {
    const active = isActive(tab.href);
    const Icon = tab.icon;
    const count = badgeOf(tab.href);
    return (
      <Link
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className={`${ITEM} ${active ? "neu-inset text-accent" : "text-white/60 hover:-translate-y-0.5 hover:text-white"}`}
      >
        <span className="relative">
          <Icon />
          {count > 0 && <Badge count={count} />}
          {/* Tickets : mon solde, en doré */}
          {tab.href === "/tickets" && tickets !== null && <TicketCount count={tickets} />}
        </span>
        {tab.label}
      </Link>
    );
  };

  // Téléphone : tous les menus dans le rail de droite (le Logout est dans la barre bleue du haut).
  const railItems: RailItem[] = [
    ...ALL_TABS.map((tab) => {
      const Icon = tab.icon;
      return {
        key: tab.href,
        // Téléphone : le solde est aussi dans la barre bleue du haut
        label: tab.href === "/tickets" && tickets !== null ? `Tickets · ${tickets}` : tab.label,
        href: tab.href,
        icon: <Icon />,
        active: isActive(tab.href),
        badge: badgeOf(tab.href),
      };
    }),
    {
      key: "guide",
      label: "Guide",
      icon: <GuideQuestionIcon className="size-5 text-accent" />,
      onClick: () => setGuideOpen(true),
    },
  ];

  return (
    <>
      {/* Tablette et ordinateur : la barre du bas, avec tous les menus */}
      <div className="fixed inset-x-4 bottom-4 z-20 mx-auto max-w-2xl max-sm:hidden">
        <nav aria-label="Main" className="neu nav-glass rounded-full p-2">
          <ul className="flex items-center justify-between gap-1">
            {/* Tablette, ordinateur : pas de « Messages » ici, c'est le bouton rond en bas à droite */}
            {ALL_TABS.filter((tab) => tab.href !== "/group").map((tab) => (
              <li key={tab.href} className="flex-1">
                {renderTab(tab)}
              </li>
            ))}
            {/* Tablette : le guide ici (Logout est dans la barre bleue du haut) */}
            <li className="flex-1 lg:hidden">
              <GuideTab onClick={() => setGuideOpen(true)} />
            </li>
            {/* Ordinateur : Logout (pas de barre bleue sur grand écran) */}
            <li className="flex-1 max-lg:hidden">
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                className={`${ITEM} w-full text-white/60 hover:-translate-y-0.5 hover:text-accent disabled:opacity-60`}
              >
                <LogoutIcon />
                {signingOut ? "..." : "Logout"}
              </button>
            </li>
          </ul>
        </nav>
      </div>

      {/* Téléphone : le rail sur le côté droit */}
      <SideRail className="sm:hidden" label="Main" items={railItems} />

      <GuideDialog steps={guideSteps} open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}

/** L'onglet « Guide » (le ?) : ouvre la fenêtre « How it works ». */
function GuideTab({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="How Tomes Club works"
      className={`${ITEM} w-full text-white/60 hover:-translate-y-0.5 hover:text-accent`}
    >
      <GuideQuestionIcon className="size-5 text-accent" />
      Guide
    </button>
  );
}

/** Le style commun des boutons de la barre. */
const ITEM =
  "flex flex-col items-center gap-0.5 rounded-full px-2 py-2 text-[11px] max-md:px-1 font-semibold leading-tight transition-all duration-300";

/** La liste des membres. */
const MEMBERS_TAB = { href: "/members", label: "Members", icon: MembersIcon } as const;

/** Le chat de groupe du club. */
const GROUP_TAB = { href: "/group", label: "Messages", icon: GroupNavIcon } as const;

/** Mes tickets : le solde, les abonnements et les packs à acheter. */
const TICKETS_TAB = { href: "/tickets", label: "Tickets", icon: TicketNavIcon } as const;

function TicketNavIcon() {
  return <TicketIcon />;
}

/** « Take an English course » : le test de niveau, le parcours, les leçons et les vidéos. */
const COURSE_TAB = { href: "/course", label: "Course", icon: CourseIcon } as const;

/** Le podcast du club : les histoires audio des membres (page Storytelling). */
const PODCAST_TAB = { href: "/storytelling", label: "Podcast", icon: MicIcon } as const;

/** Tous les menus, dans l'ordre (Course après Home ; Podcast après Rooms ; Members, Group et Tickets après Events). */
// Le menu « Course » reste caché tant que le cours n'est pas ouvert (voir COURSE_OPEN)
const ALL_TABS = [TABS[0], ...(COURSE_OPEN ? [COURSE_TAB] : []), ...TABS.slice(1, 3), PODCAST_TAB, TABS[3], MEMBERS_TAB, GROUP_TAB, TICKETS_TAB, ...TABS.slice(4)];

function CourseIcon() {
  return (
    <svg {...iconProps}>
      <path d="m2 9 10-5 10 5-10 5z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg {...iconProps}>
      <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" />
      <path d="M5 11.5a7 7 0 0 0 14 0M12 18.5v3M8.5 21.5h7M11 6h2M11 9h2" />
    </svg>
  );
}

function GroupNavIcon() {
  return (
    <svg {...iconProps}>
      <path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 21l1.9-5.4A8.5 8.5 0 1 1 21 11.5Z" />
      <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" />
    </svg>
  );
}

function MembersIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="7.5" r="3" />
      <path d="M6.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="5" cy="10" r="2.1" />
      <path d="M1.8 17.5a3.6 3.6 0 0 1 4-3" />
      <circle cx="19" cy="10" r="2.1" />
      <path d="M22.2 17.5a3.6 3.6 0 0 0-4-3" />
    </svg>
  );
}

/** Le solde de tickets sur l'onglet Tickets (doré, toujours visible). */
function TicketCount({ count }: { count: number }) {
  return (
    <span
      aria-label={`${count} tickets`}
      className="absolute -right-3 -top-2 flex min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-[#ffcf5a] to-[#f5a524] px-1 text-[9px] font-extrabold leading-4 text-[#2a1238] ring-2 ring-[#2a1238]"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function Badge({ count }: { count: number }) {
  return (
    <span
      aria-label={`${count} new`}
      className="absolute -right-2.5 -top-2 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-4 text-white ring-2 ring-[#2a1238]"
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/**
 * Le nombre de notifications pas lues : relu à chaque changement de page
 * et toutes les 30 secondes (seulement si l onglet est visible).
 */
/** Le menu et sa clé dans les pastilles (voir MEMBER_TAB_KINDS). */
const TAB_KEY: Record<string, string> = { "/home": "home", "/calls": "calls", "/rooms": "rooms", "/events": "events", "/storytelling": "storytelling", "/group": "messages" };

function useUnreadCount(pathname: string): { unread: number; tabs: Record<string, number>; tickets: number | null } {
  const [unread, setUnread] = useState(0);
  const [tabs, setTabs] = useState<Record<string, number>>({});
  const [tickets, setTickets] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const response = await fetch("/api/notifications/unread", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { unread?: number; tabs?: Record<string, number> | null; tickets?: number | null };
        if (alive) {
          setUnread(data.unread ?? 0);
          setTabs(data.tabs ?? {});
          setTickets(typeof data.tickets === "number" ? data.tickets : null);
          // La pastille de la barre bleue du haut (téléphone) se met à jour aussi
          if (typeof data.tickets === "number") window.dispatchEvent(new CustomEvent("tc:tickets", { detail: data.tickets }));
        }
      } catch {
        // Pas de réseau : on réessaie au prochain tour.
      }
    };
    void load();
    const timer = setInterval(load, 30 * 1000);
    // Des tickets viennent d'être dépensés (fenêtre « Use your tickets ») : on redemande le solde tout de suite
    const reload = () => void load();
    window.addEventListener("tc:refresh-tickets", reload);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("tc:refresh-tickets", reload);
    };
  }, [pathname]);
  return { unread, tabs, tickets };
}

/* Icônes fines (traits blancs) */

const iconProps = {
  viewBox: "0 0 24 24",
  className: "size-5",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function LogoutIcon() {
  return (
    <svg {...iconProps}>
      <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" />
      <path d="M10 8l-4 4 4 4M6 12h10" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6 10v10h4.5v-5.5h3V20H18V10" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg {...iconProps}>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L8.1 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 1.9Z" />
    </svg>
  );
}

function RoomsIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.8 19a6.2 6.2 0 0 1 12.4 0" />
      <circle cx="17" cy="9.5" r="2.4" />
      <path d="M15.6 14.5a4.9 4.9 0 0 1 5.6 4.5" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg {...iconProps}>
      <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
      <path d="M10.5 20a2 2 0 0 0 3 0" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}
