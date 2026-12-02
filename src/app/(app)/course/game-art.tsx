// Les dessins du « menu de jeu » des leçons : le ciel étoilé, le cercle magique et la mascotte (un hibou diplômé).
// Rien d'interactif ici : utilisable par la page (serveur) et par la sélection des leçons (navigateur).

/** Deux couches d'étoiles qui scintillent (voir .game-stars dans globals.css). */
export function StarSky() {
  return (
    <>
      <span aria-hidden className="game-stars pointer-events-none absolute inset-0 -z-10" />
      <span aria-hidden className="game-stars-2 pointer-events-none absolute inset-0 -z-10" />
    </>
  );
}

/** Le cercle magique qui tourne doucement derrière les cartes. */
export function MagicCircle({ className }: { className?: string }) {
  // Arrondi : le serveur et le navigateur doivent écrire exactement les mêmes nombres
  const r = (n: number) => Math.round(n * 100) / 100;
  const star = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${r(100 + 78 * Math.cos(a))},${r(100 + 78 * Math.sin(a))}`;
  });
  const ticks = Array.from({ length: 36 }, (_, i) => (i * 10 * Math.PI) / 180);
  return (
    <div aria-hidden className={className}>
      <svg viewBox="0 0 200 200" className="game-spin size-full text-[#e9c46a]" fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="0.8" />
        <circle cx="100" cy="100" r="88" strokeWidth="0.5" strokeDasharray="2 4" />
        {ticks.map((a, i) => (
          <line key={i} x1={r(100 + 88 * Math.cos(a))} y1={r(100 + 88 * Math.sin(a))} x2={r(100 + 94 * Math.cos(a))} y2={r(100 + 94 * Math.sin(a))} strokeWidth="0.6" />
        ))}
        <polygon points={[star[0], star[2], star[4]].join(" ")} strokeWidth="0.7" />
        <polygon points={[star[1], star[3], star[5]].join(" ")} strokeWidth="0.7" />
      </svg>
      <svg viewBox="0 0 200 200" className="game-spin-rev absolute inset-[18%] text-[#e9c46a]" fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="1" />
        <circle cx="100" cy="100" r="60" strokeWidth="0.8" strokeDasharray="6 5" />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (Math.PI / 4) * i;
          return <circle key={i} cx={r(100 + 78 * Math.cos(a))} cy={r(100 + 78 * Math.sin(a))} r="4" strokeWidth="0.8" />;
        })}
      </svg>
    </div>
  );
}

/** La mascotte : un petit hibou avec un chapeau de diplômé (dessin maison). */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      {/* corps */}
      <ellipse cx="60" cy="78" rx="34" ry="36" fill="#7a082e" />
      <ellipse cx="60" cy="86" rx="22" ry="24" fill="#f6e7b8" />
      {/* plumes du ventre */}
      <path d="M48 82q6 5 12 0q6 5 12 0M50 94q5 4 10 0q5 4 10 0" fill="none" stroke="#c9a24a" strokeWidth="2" strokeLinecap="round" />
      {/* oreilles */}
      <path d="M30 52l6-16 12 12zM90 52l-6-16-12 12z" fill="#7a082e" />
      {/* yeux */}
      <circle cx="46" cy="60" r="12" fill="#fff" />
      <circle cx="74" cy="60" r="12" fill="#fff" />
      <circle cx="47" cy="61" r="5.5" fill="#1b1030" />
      <circle cx="73" cy="61" r="5.5" fill="#1b1030" />
      <circle cx="49" cy="59" r="1.8" fill="#fff" />
      <circle cx="75" cy="59" r="1.8" fill="#fff" />
      {/* bec */}
      <path d="M56 70l4 7 4-7z" fill="#f7944a" />
      {/* ailes */}
      <path d="M26 76q-8 14 6 26q2-14 2-24zM94 76q8 14-6 26q-2-14-2-24z" fill="#5a0622" />
      {/* pattes */}
      <path d="M50 113v4M54 113v4M66 113v4M70 113v4" stroke="#f7944a" strokeWidth="2.5" strokeLinecap="round" />
      {/* chapeau de diplômé */}
      <path d="M30 36l30-13 30 13-30 13z" fill="#1b1030" />
      <path d="M44 42v8q16 8 32 0v-8" fill="#1b1030" />
      <path d="M90 36v14" stroke="#e9c46a" strokeWidth="2" />
      <circle cx="90" cy="52" r="3" fill="#e9c46a" />
    </svg>
  );
}
