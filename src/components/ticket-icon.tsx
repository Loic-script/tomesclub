import type { CSSProperties } from "react";

/** L'icône « ticket » (traits fins), pour la barre de navigation, la barre du haut et la page Tickets. */
export function TicketIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h14a1.5 1.5 0 0 1 1.5 1.5V10a2 2 0 0 0 0 4v2.5A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5V14a2 2 0 0 0 0-4z" />
      <path d="M14.5 6.5v1.5M14.5 11v2M14.5 16v1.5" />
    </svg>
  );
}

/** Deux trous ronds découpés dans une carte (masque CSS), comme un vrai ticket. */
function notches(first: string, second: string, radius: number): CSSProperties {
  const hole = (at: string) => `radial-gradient(circle at ${at}, transparent ${radius}px, #000 ${radius + 0.5}px)`;
  const image = `${hole(first)}, ${hole(second)}`;
  return { maskImage: image, WebkitMaskImage: image, maskComposite: "intersect", WebkitMaskComposite: "source-in" };
}

/** Les encoches en haut et en bas, à la ligne de découpe (x = position de la ligne, ex : "66%"). */
export const stubNotches = (x: string, radius = 11): CSSProperties => notches(`${x} 0`, `${x} 100%`, radius);

/** Les encoches à gauche et à droite (petits tickets des packs). */
export const sideNotches = (radius = 8): CSSProperties => notches("0 50%", "100% 50%", radius);

/** Les encoches à gauche et à droite, à une hauteur précise (y en pixels) : la ligne de découpe d'une carte. */
export const edgeNotches = (y: number, radius = 10): CSSProperties => notches(`0 ${y}px`, `100% ${y}px`, radius);

/** Les encoches à gauche et à droite, à `height` pixels du bas : la découpe d'un talon en bas de carte. */
export const bottomStubNotches = (height: number, radius = 10): CSSProperties =>
  notches(`0 calc(100% - ${height}px)`, `100% calc(100% - ${height}px)`, radius);

/**
 * La petite pastille dorée « 3 tickets » :
 *  - le solde d'un membre (profils : tout le monde le voit) ;
 *  - ce que coûte une activité, sur son bouton ou sa carte, avant d'ouvrir quoi que ce soit (title="Cost").
 * short = l'icône et le chiffre seulement (petites tuiles) ; le mot reste lu par les lecteurs d'écran.
 */
export function TicketChip({ count, title = "Tickets", short = false }: { count: number; title?: string; short?: boolean }) {
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[linear-gradient(135deg,#ffdc78,#f5a524)] py-0.5 text-xs font-extrabold tabular-nums text-[#2a1238] shadow-sm ${
        short ? "px-2" : "px-3"
      }`}
    >
      <TicketIcon className="size-3.5" />
      {count} <span className={short ? "sr-only" : undefined}>{count === 1 ? "ticket" : "tickets"}</span>
    </span>
  );
}
