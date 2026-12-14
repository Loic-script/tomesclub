import type { CSSProperties } from "react";

// Le dessin du podcast (tuile de l'accueil et haut de la page Storytelling) : un grand micro sombre,
// sa traînée de couleur en diagonale, et sa grille qui devient une onde aux couleurs du club.

/** La hauteur des barres de l'onde (0 à 1) : une voix, avec ses phrases et ses silences. */
const WAVE = [
  0.16, 0.34, 0.58, 0.42, 0.82, 1, 0.66, 0.9, 0.52, 0.3, 0.18, 0.44, 0.72, 0.94, 0.6, 0.38, 0.22, 0.5, 0.78, 0.56, 0.86, 0.4, 0.26, 0.14, 0.36,
  0.62, 0.46, 0.7, 0.32, 0.2, 0.1, 0.06,
];

/** Le centre de l'onde (la grille du micro). */
const MIDDLE = 62;

/** Les traits de la grille : la couleur de chacun. */
const SLOTS = ["#ffb52e", "#f7944a", "#e4567f", "#a65bd0"];

function Bars({ from, direction, count, gradient }: { from: number; direction: 1 | -1; count: number; gradient: string }) {
  return Array.from({ length: count }, (_, index) => {
    const height = 6 + WAVE[index % WAVE.length] * 74;
    return (
      <rect
        key={index}
        className="pod-bar"
        style={{ "--i": index } as CSSProperties}
        x={from + direction * index * 8 - 2.3}
        y={MIDDLE - height / 2}
        width={4.6}
        height={height}
        rx={2.3}
        fill={`url(#${gradient})`}
      />
    );
  });
}

export function PodcastArt({ mic, className = "" }: { mic: "left" | "center"; className?: string }) {
  const x = mic === "left" ? 76 : 200;
  const id = `pod-${mic}`;
  return (
    <svg viewBox="0 0 400 168" preserveAspectRatio={mic === "left" ? "xMinYMid meet" : undefined} className={className} aria-hidden>
      <defs>
        {/* La palette du club, de gauche à droite : bleu nuit, violet, bordeaux, orange, or */}
        <linearGradient id={`${id}-wave`} gradientUnits="userSpaceOnUse" x1={mic === "left" ? 110 : 10} y1="0" x2="392" y2="0">
          <stop offset="0%" stopColor="#2e3192" />
          <stop offset="27%" stopColor="#7b2a9b" />
          <stop offset="52%" stopColor="#c2185b" />
          <stop offset="77%" stopColor="#f7944a" />
          <stop offset="100%" stopColor="#ffb52e" />
        </linearGradient>
        <linearGradient id={`${id}-trail`} gradientUnits="userSpaceOnUse" x1={x} y1="60" x2={x + 82} y2="142">
          <stop offset="0%" stopColor="#7b2a9b" stopOpacity="0.5" />
          <stop offset="45%" stopColor="#c2185b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#f7944a" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4a2a78" />
          <stop offset="55%" stopColor="#24123f" />
          <stop offset="100%" stopColor="#160b29" />
        </linearGradient>
      </defs>

      {/* La traînée : l'ombre du micro, qui part en diagonale et s'efface */}
      <path d={`M${x + 21.2} 18.8 L${x + 113.2} 110.8 L${x + 70.8} 189.2 L${x - 21.2} 97.2 Z`} fill={`url(#${id}-trail)`} />

      {/* L'onde : elle part de la grille du micro (à gauche : assez longue pour toucher le bord droit, même sur grand écran) */}
      {mic === "left" ? (
        <Bars from={x + 46} direction={1} count={56} gradient={`${id}-wave`} />
      ) : (
        <>
          <Bars from={x + 50} direction={1} count={18} gradient={`${id}-wave`} />
          <Bars from={x - 50} direction={-1} count={18} gradient={`${id}-wave`} />
        </>
      )}

      {/* Le support */}
      <g fill="none" stroke="#24123f" strokeWidth="7" strokeLinecap="round">
        <path d={`M${x - 42} 70v6a42 42 0 0 0 84 0v-6`} />
        <path d={`M${x} 120v28M${x - 24} 152h48`} />
      </g>

      {/* La capsule, son reflet, et sa grille */}
      <rect x={x - 30} y="10" width="60" height="96" rx="30" fill={`url(#${id}-body)`} />
      <path d={`M${x - 20} 64V40a20 20 0 0 1 8-16`} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="3.5" strokeLinecap="round" />
      <g strokeWidth="4.6" strokeLinecap="round">
        {SLOTS.map((color, index) => (
          <path key={color} d={`M${x + (index % 2 ? -2 : 3)} ${42.5 + index * 13}h${index % 2 ? 22 : 17}`} stroke={color} />
        ))}
      </g>
    </svg>
  );
}

/** La petite couronne du badge « Tomes Club Podcast » et des leaders. */
export function CrownIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M3.2 7.4c0-.8.9-1.2 1.5-.7l3.6 3 2.9-5.2a.9.9 0 0 1 1.6 0l2.9 5.2 3.6-3c.6-.5 1.5-.1 1.5.7l-1.5 9.4a1.2 1.2 0 0 1-1.2 1H5.9a1.2 1.2 0 0 1-1.2-1Z" />
      <rect x="5" y="19.2" width="14" height="2" rx="1" />
    </svg>
  );
}

/** Le badge doré « Tomes Club Podcast ». */
export function PodcastBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ffcf5a] to-[#f5a524] px-3 py-1.5 font-display text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#2a1238] shadow-[0_8px_18px_-8px_rgba(122,74,0,0.7)] ${className}`}
    >
      <CrownIcon className="size-3.5" />
      Tomes Club Podcast
    </span>
  );
}
