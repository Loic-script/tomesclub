import Link from "next/link";
import type { ReactNode } from "react";
import { bottomStubNotches, TicketIcon } from "@/components/ticket-icon";
import { UiLock } from "@/components/ui-icons";

// « Pas encore dans ton abonnement » : une carte en forme de ticket verrouillé.
// En haut : la chose (icône + cadenas doré), pour qui (Class / Pro), ce qu'on y gagne.
// En bas, derrière les pointillés : le talon, avec mon plan actuel et le bouton doré vers /tickets.
// Toute la carte est un seul lien (un grand bouton facile à toucher sur téléphone).

/** La hauteur du talon (px) : les encoches sont découpées juste au-dessus. */
const STUB = 56;

const PLAN_CHIP = {
  class: { label: "Class Member", tone: "bg-accent/15 text-[#ffc49a] ring-accent/35" },
  pro: { label: "Pro Member", tone: "bg-amber-300/15 text-amber-200 ring-amber-300/35" },
} as const;

export function PlanUpsell({
  icon,
  title,
  text,
  plans = [],
  eyebrow,
  ticketNote,
  footnote,
  cta = "See the plans",
  href = "/tickets",
  className = "",
}: {
  /** L'icône de la chose verrouillée (traits blancs) */
  icon: ReactNode;
  title: string;
  /** Ce qu'on y gagne, en une ou deux lignes */
  text: string;
  /** Les abonnements qui l'ouvrent (pastilles en haut) */
  plans?: ("class" | "pro")[];
  /** Sans abonnement : un petit mot à la place des pastilles, ex : « Tickets » */
  eyebrow?: string;
  /** Une pastille avec un ticket, ex : « 1 ticket per room » */
  ticketNote?: string;
  /** Dans le talon, à gauche du bouton, ex : « Your plan: Member » */
  footnote?: string;
  cta?: string;
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`group block rounded-[1.6rem] outline-none drop-shadow-[0_18px_26px_rgba(15,4,24,0.55)] transition duration-300 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[#1f0c29] ${className}`}
    >
      <span
        style={bottomStubNotches(STUB, 10)}
        className="relative block overflow-hidden rounded-[1.6rem] bg-[linear-gradient(150deg,#4b1c5f,#2c1340_55%,#200d2b)] text-left"
      >
        {/* Une lueur dorée dans le coin, comme une lumière derrière la porte */}
        <span aria-hidden className="pointer-events-none absolute -right-12 -top-14 size-44 rounded-full bg-amber-300/[0.13] blur-3xl" />

        {/* Le corps du ticket */}
        <span className="relative flex gap-4 px-5 pb-5 pt-5">
          <span className="relative mt-0.5 shrink-0">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-brand text-white shadow-lg shadow-brand/40 ring-1 ring-white/20">
              {icon}
            </span>
            {/* Le cadenas doré : pas encore ouvert pour moi */}
            <span className="absolute -bottom-1.5 -right-1.5 flex size-6 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ffdc78,#f5a524)] text-[#2a1238] ring-[3px] ring-[#2c1340]">
              <UiLock className="size-3.5" />
            </span>
          </span>

          <span className="min-w-0 flex-1">
            {plans.length > 0 ? (
              <span className="flex flex-wrap gap-1.5">
                {plans.map((plan) => (
                  <span
                    key={plan}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] ring-1 ${PLAN_CHIP[plan].tone}`}
                  >
                    {PLAN_CHIP[plan].label}
                  </span>
                ))}
              </span>
            ) : eyebrow ? (
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.22em] text-amber-200/80">{eyebrow}</span>
            ) : null}
            <span className="mt-1.5 block font-display text-[19px] font-extrabold leading-tight text-white">{title}</span>
            <span className="mt-1 block text-[13px] leading-snug text-white/60">{text}</span>
            {ticketNote && (
              <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11.5px] font-semibold text-amber-100/90 ring-1 ring-white/10">
                <TicketIcon className="size-3.5 text-amber-200" />
                {ticketNote}
              </span>
            )}
          </span>
        </span>

        {/* Le talon : mon plan, et le bouton doré */}
        <span style={{ height: STUB }} className="relative flex items-center justify-between gap-3 bg-black/25 pl-5 pr-3">
          <span aria-hidden className="absolute inset-x-4 top-0 -translate-y-1/2 border-t-2 border-dashed border-white/15" />
          <span className="min-w-0 text-xs text-white/50">{footnote}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#ffdc78,#f5a524_60%,#e8641c)] px-4 py-2 text-[13px] font-extrabold text-[#2a1238] shadow-md shadow-amber-900/30 transition group-hover:brightness-110">
            {cta}
            <svg viewBox="0 0 24 24" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </span>
      </span>
    </Link>
  );
}
