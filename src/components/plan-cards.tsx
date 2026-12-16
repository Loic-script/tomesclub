"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { edgeNotches, TicketIcon } from "@/components/ticket-icon";
import { formatAriary } from "@/lib/lessons-shared";
import {
  MEMBER_DAILY_CALLS,
  MEMBER_DAILY_ROOM_JOINS,
  MEMBER_WEEKLY_ROOM_CREATES,
  planPrice,
  PLANS,
  TICKET_COSTS,
  WEEKLY_FREE_TICKETS,
  type PlanId,
} from "@/lib/tickets-shared";

// Les trois cartes d'abonnement (Member, Class Member, Pro Member), en forme de grand ticket :
// en haut le prix, puis une ligne de découpe avec deux encoches, puis ce qui est compris.
// Utilisées dans le formulaire d'accueil et sur la page Tickets (même fond prune partout).

export type PlanChoice = "member" | PlanId;

type CardInfo = {
  id: PlanChoice;
  title: string;
  tagline: string;
  perks: string[];
};

const CARDS: CardInfo[] = [
  {
    id: "member",
    title: "Member",
    tagline: "Practice a little every week.",
    perks: [
      `${WEEKLY_FREE_TICKETS} free tickets every Monday`,
      `${MEMBER_DAILY_ROOM_JOINS} public rooms a day`,
      `${MEMBER_DAILY_CALLS} call a day`,
      `${MEMBER_WEEKLY_ROOM_CREATES} room to create a week`,
      `Course modules: ${TICKET_COSTS.lessonModule} tickets each`,
      "Level test and events",
    ],
  },
  {
    id: "class",
    title: PLANS.class.label,
    tagline: "Learn with a class, every day.",
    perks: [
      "Unlimited calls and public rooms",
      "Create public and private rooms",
      "English courses: your level and the next",
      "Business English, coaching, workshops",
      "Priority access to free events",
    ],
  },
  {
    id: "pro",
    title: PLANS.pro.label,
    tagline: "Everything, for serious progress.",
    perks: [
      "Everything in Class Member",
      "All course levels, A1 to C2",
      "Workshops with feedback and certificate",
      `${PLANS.pro.tickets} tickets for coaching and events`,
    ],
  },
];

/** Mensuel ou « 1 an » (prix plus bas, payé chaque mois pendant 12 mois). */
export function YearlyToggle({
  yearly,
  onChange,
}: {
  yearly: boolean;
  onChange: (yearly: boolean) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="How you pay"
      className="inline-flex rounded-full bg-[#2a1238] p-1 ring-1 ring-white/10"
    >
      {[
        { value: false, label: "Monthly" },
        { value: true, label: "1-year plan · save 25%" },
      ].map((option) => (
        <button
          key={option.label}
          type="button"
          role="radio"
          aria-checked={yearly === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
            yearly === option.value
              ? "bg-gradient-to-r from-accent to-brand text-white shadow"
              : "text-white/60 hover:text-white"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function PlanCards({
  yearly,
  onChoose,
  mode,
  current = null,
  selected = null,
  paid = false,
  pending = false,
  columns = false,
}: {
  yearly: boolean;
  onChoose: (choice: PlanChoice) => void;
  /** signup : on choisit son statut à l'inscription ; shop : on achète un mois (page Tickets) */
  mode: "signup" | "shop";
  /** L'abonnement en cours (page Tickets) */
  current?: PlanId | null;
  /** La carte choisie (inscription) */
  selected?: PlanChoice | null;
  /** Inscription : le paiement de la carte choisie est déjà donné */
  paid?: boolean;
  pending?: boolean;
  /** Trois colonnes sur grand écran (sinon les cartes sont l'une sous l'autre) */
  columns?: boolean;
}) {
  return (
    <div className={`grid gap-3 ${columns ? "md:grid-cols-3" : ""}`}>
      {CARDS.map((card, index) => {
        const isCurrent =
          mode === "shop" &&
          (card.id === "member" ? current === null : current === card.id);
        let button: string;
        if (mode === "signup") {
          if (selected === card.id)
            button =
              card.id === "member"
                ? "Chosen"
                : paid
                  ? "Paid · change payment"
                  : "Pay now";
          else button = card.id === "member" ? "Start free" : "Join now";
        } else if (card.id === "member") {
          button = isCurrent ? "Your plan" : "Free";
        } else {
          button = isCurrent ? "Pay next month" : "Join now";
        }
        return (
          <PlanCard
            key={card.id}
            card={card}
            index={index}
            yearly={yearly}
            button={button}
            chosen={mode === "signup" ? selected === card.id : isCurrent}
            disabled={pending || (mode === "shop" && card.id === "member")}
            onClick={() => onChoose(card.id)}
          />
        );
      })}
    </div>
  );
}

function PlanCard({
  card,
  index,
  yearly,
  button,
  chosen,
  disabled,
  onClick,
}: {
  card: CardInfo;
  index: number;
  yearly: boolean;
  button: string;
  chosen: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  // La ligne de découpe suit la hauteur du haut de la carte (le texte peut passer sur deux lignes)
  const top = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState<number | null>(null);
  useEffect(() => {
    const node = top.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setCut(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const plan = card.id === "member" ? null : PLANS[card.id];
  const popular = card.id === "class";
  const gold = card.id === "pro";
  const price = plan ? planPrice(plan.id, yearly) : 0;
  const perTicket = plan ? Math.round(price / plan.tickets) : 0;

  return (
    // Le filtre est sur le parent : l'ombre suit la forme du ticket (encoches comprises)
    <div
      className={`anim-rise h-full transition duration-300 ${
        chosen
          ? "drop-shadow-[0_18px_30px_rgba(156,11,59,0.5)]"
          : "drop-shadow-[0_14px_22px_rgba(20,6,30,0.45)]"
      }`}
      style={{ "--d": `${80 + index * 70}ms` } as CSSProperties}
    >
      <article
        style={cut ? edgeNotches(cut) : undefined}
        className={`@container relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border-2 text-white ${
          chosen
            ? "border-accent"
            : popular
              ? "border-accent/35"
              : gold
                ? "border-amber-300/30"
                : "border-white/10"
        } ${
          gold
            ? "bg-[linear-gradient(165deg,#4a2346,#2a1238_55%,#1f0c29)]"
            : popular
              ? "bg-[linear-gradient(165deg,#5a1640,#2e1240_55%,#211030)]"
              : "bg-[linear-gradient(165deg,#3a1a4d,#26112f_60%)]"
        }`}
      >
        {/* Une lueur douce en haut de la carte */}
        <span
          aria-hidden
          className={`pointer-events-none absolute -right-10 -top-16 size-44 rounded-full blur-3xl ${
            gold
              ? "bg-amber-300/20"
              : popular
                ? "bg-accent/25"
                : "bg-white/[0.06]"
          }`}
        />

        <div ref={top} className="relative px-4 pb-5 pt-5 @[17rem]:px-5">
          {popular && (
            <span className="mb-2 inline-block rounded-full bg-gradient-to-r from-accent to-brand px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] shadow-md shadow-brand/40">
              Most popular
            </span>
          )}
          <div>
            <h3
              className={`font-display text-xl font-extrabold leading-tight ${
                gold
                  ? "bg-gradient-to-r from-amber-100 to-amber-300 bg-clip-text text-transparent"
                  : ""
              }`}
            >
              {card.title}
            </h3>
          </div>
          <p className="mt-1 text-[13px] text-white/60">{card.tagline}</p>

          <p className="mt-4 flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-display text-[2.1rem] font-extrabold @[17rem]:text-[2.6rem] leading-none tracking-[-0.04em] tabular-nums">
              {plan ? formatAriary(price).replace(/\s*Ar$/, "") : "Free"}
            </span>
            {plan && (
              <span className="text-sm font-extrabold text-white/80">Ar</span>
            )}
            <span className="text-[13px] text-white/50">
              {plan ? "/ month" : "forever"}
            </span>
          </p>
          <p className="mt-1.5 text-[12px] leading-snug text-white/55">
            {!plan ? (
              "No payment. New tickets each week."
            ) : yearly ? (
              <>
                <span className="text-white/35 line-through">
                  {formatAriary(plan.monthly)}
                </span>{" "}
                · 1-year plan, paid each month for 12 months.
              </>
            ) : (
              `Or ${formatAriary(plan.yearly)} a month on the 1-year plan.`
            )}
          </p>

          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${
                gold
                  ? "bg-amber-300/20 text-amber-100"
                  : "bg-amber-300/[0.13] text-amber-100/90"
              }`}
            >
              <TicketIcon className="size-3.5 shrink-0" />
              {plan
                ? `${plan.tickets} tickets a month`
                : `${WEEKLY_FREE_TICKETS} tickets a week`}
            </span>
            {plan && (
              <span className="text-[11.5px] text-white/50">
                {formatAriary(perTicket)} per ticket
              </span>
            )}
          </p>
        </div>

        {/* La ligne de découpe, entre les deux encoches */}
        <span
          aria-hidden
          className="mx-4 border-t-2 border-dashed border-white/15"
        />

        <ul className="relative flex-1 space-y-2.5 px-4 pb-4 pt-4 @[17rem]:px-5">
          {card.perks.map((perk) => (
            <li
              key={perk}
              className="flex items-start gap-2.5 text-[13px] leading-snug text-white/85"
            >
              <span
                aria-hidden
                className={`mt-px flex size-[1.1rem] shrink-0 items-center justify-center rounded-full ${
                  gold
                    ? "bg-amber-300/20 text-amber-200"
                    : popular
                      ? "bg-accent/20 text-accent"
                      : "bg-white/10 text-white/70"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-2.5"
                >
                  <path d="m5 12 5 5 9-10" />
                </svg>
              </span>
              {perk}
            </li>
          ))}
        </ul>

        <div className="relative px-4 pb-5 @[17rem]:px-5">
          <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            aria-pressed={chosen}
            className={`w-full rounded-full px-4 py-3 text-sm font-extrabold transition duration-200 enabled:hover:brightness-110 enabled:active:scale-[0.98] disabled:cursor-default ${
              !plan
                ? chosen
                  ? "bg-white text-[#2a1238]"
                  : "bg-white/10 text-white ring-1 ring-white/20 enabled:hover:bg-white/15"
                : gold
                  ? "bg-gradient-to-r from-[#ffd36e] via-[#f5a524] to-[#e8641c] text-[#2a1238] shadow-lg shadow-amber-900/40"
                  : "bg-gradient-to-r from-accent to-brand text-white shadow-lg shadow-brand/40"
            }`}
          >
            {button}
          </button>
        </div>
      </article>
    </div>
  );
}
