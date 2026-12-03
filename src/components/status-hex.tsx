import type { ReactNode } from "react";

// Un badge en forme d'hexagone doré (comme le niveau « A1 » de la carte de joueur),
// allongé pour un mot : le statut (Member, Student, Leader, Teacher) ou le niveau.

const HEX = "polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%)";

export function StatusHex({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span title={title} className="relative inline-flex drop-shadow-[0_0_10px_rgba(233,196,106,0.45)]">
      {/* Le bord doré */}
      <span aria-hidden className="absolute inset-0 bg-[#e9c46a]" style={{ clipPath: HEX }} />
      {/* L'intérieur sombre, un peu plus petit (le bord reste visible) */}
      <span
        className="relative m-[2px] inline-flex h-7 items-center bg-[#1a0f2e] px-4 font-display text-[12px] font-extrabold uppercase tracking-[0.14em] text-[#f3d98b]"
        style={{ clipPath: HEX }}
      >
        {children}
      </span>
    </span>
  );
}
