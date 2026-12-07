import type { ReactNode } from "react";

// Le statut (Member, Class Member, Leader, Teacher) dans un hexagone doré régulier,
// comme le niveau « A1 » de la carte de joueur : intérieur sombre, bord doré, texte doré.

export function StatusHex({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="relative inline-flex size-[4.5rem] shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full drop-shadow-[0_0_10px_rgba(233,196,106,0.55)]">
        <polygon points="50,3 93,27 93,73 50,97 7,73 7,27" fill="#1a0f2e" stroke="#e9c46a" strokeWidth="4" />
      </svg>
      <span className="relative px-1 text-center font-display text-[9.5px] font-extrabold uppercase leading-none tracking-[0.08em] text-[#f3d98b]">
        {children}
      </span>
    </span>
  );
}
