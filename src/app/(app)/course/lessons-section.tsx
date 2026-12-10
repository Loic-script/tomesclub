"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { PaymentDialog, type PaymentDraft } from "@/components/payment-dialog";
import {
  FREE_MODULES,
  formatAriary,
  isFreeModule,
  type LessonModule,
  type LessonPack,
  type PackId,
  type PackStatus,
} from "@/lib/lessons-shared";
import { buyLessonsAction } from "./actions";
import { MagicCircle, Mascot, StarSky } from "./game-art";

// Les leçons, façon menu de jeu : un ciel étoilé, un carrousel de modules (la carte du centre
// en grand avec un cadre doré, les voisines plus petites), « START LESSON », et une barre de
// dialogue en bas avec la mascotte. Modules 1-2 gratuits ; les autres : payer le niveau (MVola).

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function LessonsSection({
  packs,
  statuses,
  allowed,
  myLevel,
  initialPack,
  mvola,
  orange,
  receiver,
}: {
  packs: LessonPack[];
  statuses: Record<PackId, PackStatus>;
  /** Les niveaux que l'abonnement ouvre (un niveau payé reste ouvert) */
  allowed: PackId[];
  /** Le niveau du membre (son test) */
  myLevel: string;
  initialPack: PackId;
  mvola: string | null;
  orange: string | null;
  receiver: string | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<PackId>(initialPack);
  const [focus, setFocus] = useState(0);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const pack = packs.find((p) => p.id === selected) ?? packs[0];
  const status = statuses[pack.id];
  const unlocked = status === "paid";
  const modules = pack.modules;
  const current: LessonModule | undefined = modules[focus];
  // Le niveau est fermé par l'abonnement (Member : tous ; Class : sauf son niveau et le suivant)
  const planLocked = !unlocked && !allowed.includes(pack.id);
  const isOpen = (m: LessonModule) => unlocked || (!planLocked && isFreeModule(m.n));
  const planMessage =
    allowed.length === 0
      ? "Courses are for Class Member and Pro Member."
      : "Class Member opens your level and the next. Pro Member opens all levels.";

  function choosePack(id: PackId) {
    setSelected(id);
    setFocus(0);
    setError("");
  }
  const move = (step: number) => setFocus((f) => Math.min(modules.length - 1, Math.max(0, f + step)));

  function sendPayment(value: PaymentDraft) {
    setPaying(false);
    setError("");
    startTransition(async () => {
      const result = await buyLessonsAction(pack.id, { method: value.method, ref: value.ref, proofId: value.proofId });
      if (result.error) setError(result.error);
      router.refresh();
    });
  }

  // Glisser au doigt (téléphone) : gauche / droite
  const startX = useRef<number | null>(null);
  const onPointerDown = (e: PointerEvent) => {
    startX.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 40) move(dx < 0 ? 1 : -1);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      move(-1);
    }
  };

  return (
    <section id="lessons" className="scroll-mt-6">
      <div className="anim-rise mb-3" style={rise(260)}>
        <h2 className="font-display text-2xl font-extrabold leading-tight text-white">Choose your lesson</h2>
      </div>

      {/* Les niveaux, comme des mondes */}
      <div role="tablist" aria-label="Levels" className="anim-rise -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={rise(300)}>
        {packs.map((p) => {
          const on = p.id === selected;
          const st = statuses[p.id];
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => choosePack(p.id)}
              className={`relative shrink-0 rounded-xl px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider transition duration-300 ${
                on ? "game-gold bg-[#1a0f2e] text-[#f3d98b]" : "bg-white/[0.06] text-white/55 ring-1 ring-white/10 hover:text-white"
              }`}
            >
              {p.label}
              {st === "paid" && (
                <span aria-label="Unlocked" className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-emerald-400 text-[#073b24]">
                  <CheckIcon className="size-2.5" />
                </span>
              )}
              {st !== "paid" && !allowed.includes(p.id) && (
                <span aria-label="Locked by your plan" className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-[#1a0f2e] text-white/70 ring-1 ring-white/25">
                  <LockIcon className="size-2.5" />
                </span>
              )}
              {p.id === myLevel && st !== "paid" && allowed.includes(p.id) && (
                <span aria-label="Your level" className="absolute -right-1 -top-1 size-3 rounded-full bg-accent ring-2 ring-[#1a0f2e]" />
              )}
            </button>
          );
        })}
      </div>

      {/* La scène */}
      <div key={pack.id} className="game-sky anim-rise relative isolate overflow-hidden rounded-[2rem] ring-1 ring-[#e9c46a]/25 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]" style={rise(60)}>
        <StarSky />
        <MagicCircle className="pointer-events-none absolute left-1/2 top-[44%] -z-10 size-[26rem] -translate-x-1/2 -translate-y-1/2 opacity-[0.16]" />

        {/* En haut : le monde et l'état de l'achat */}
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <p className="font-display text-[13px] font-extrabold uppercase tracking-[0.2em] text-[#f3d98b]">
            {pack.label} <span className="text-white/45">·</span> <span className="text-white/80">{pack.name}</span>
          </p>
          <StatusPill status={status} price={pack.price} hasModules={modules.length > 0} />
        </div>

        {modules.length === 0 ? (
          <div className="px-6 pb-8 pt-10 text-center">
            <LockIcon className="mx-auto size-10 text-[#e9c46a]/70" />
            <p className="mt-3 font-display text-xl font-extrabold text-white">Coming soon</p>
            <p className="mt-1 text-[13.5px] text-white/65">The lessons of {pack.name} are being prepared. Premium price: {formatAriary(pack.price)}.</p>
          </div>
        ) : (
          <>
            <p className="game-blink mt-3 text-center text-[11px] font-bold uppercase tracking-[0.28em] text-white/55">
              {current && isOpen(current) ? "Tap the card to start" : "Premium lesson"}
            </p>

            {/* Le carrousel */}
            <div
              role="listbox"
              aria-label={`${pack.label} modules`}
              tabIndex={0}
              onKeyDown={onKeyDown}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              className="relative mx-auto mt-3 h-44 w-full touch-pan-y select-none outline-none focus-visible:ring-2 focus-visible:ring-[#e9c46a]/60"
            >
              {modules.map((m, i) => {
                const d = i - focus;
                if (Math.abs(d) > 2) return null;
                const center = d === 0;
                const open = isOpen(m);
                const style: CSSProperties = {
                  transform: `translateX(calc(-50% + ${d * 66}%)) scale(${center ? 1 : Math.abs(d) === 1 ? 0.8 : 0.64})`,
                  opacity: center ? 1 : Math.abs(d) === 1 ? 0.75 : 0.22,
                  zIndex: 10 - Math.abs(d),
                };
                const face = (
                  <ModuleFace m={m} total={modules.length} center={center} open={open} free={isFreeModule(m.n)} />
                );
                const cls = `absolute left-1/2 top-0 h-full w-[56%] rounded-[1.4rem] text-left transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1.2,0.36,1)] ${
                  center ? "game-gold bg-[linear-gradient(160deg,#241443,#140b26_60%,#2a0b24)]" : "bg-[linear-gradient(160deg,#21133d,#140b26)] ring-1 ring-[#e9c46a]/25"
                }`;
                if (center && open)
                  return (
                    <Link key={m.n} href={`/lesson/${pack.id}/${m.n}`} role="option" aria-selected className={cls} style={style}>
                      {face}
                    </Link>
                  );
                return (
                  <button
                    key={m.n}
                    type="button"
                    role="option"
                    aria-selected={center}
                    aria-label={center ? `${m.title}: premium, locked` : `Module ${m.n}: ${m.title}`}
                    onClick={() => (center ? status !== "pending" && !planLocked && setPaying(true) : setFocus(i))}
                    className={cls}
                    style={style}
                  >
                    {face}
                  </button>
                );
              })}

              {/* Les flèches dorées */}
              <button
                type="button"
                aria-label="Previous module"
                onClick={() => move(-1)}
                disabled={focus === 0}
                className="absolute left-1.5 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#e9c46a] transition hover:bg-white/10 disabled:opacity-20"
              >
                <Triangle className="game-nudge-l size-4 rotate-180" />
              </button>
              <button
                type="button"
                aria-label="Next module"
                onClick={() => move(1)}
                disabled={focus === modules.length - 1}
                className="absolute right-1.5 top-1/2 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-[#e9c46a] transition hover:bg-white/10 disabled:opacity-20"
              >
                <Triangle className="game-nudge-r size-4" />
              </button>
            </div>

            {/* Les points : un par module */}
            <div className="mt-4 flex items-center justify-center gap-1.5" aria-hidden>
              {modules.map((m, i) => (
                <button
                  key={m.n}
                  type="button"
                  tabIndex={-1}
                  onClick={() => setFocus(i)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === focus ? "w-6 bg-[#e9c46a]" : isOpen(m) ? "w-1.5 bg-white/55" : "w-1.5 bg-white/20"
                  }`}
                />
              ))}
            </div>

            {/* Le menu : l'action du module choisi */}
            <div className="mt-4 flex flex-col items-center gap-1.5 px-4">
              {current && isOpen(current) ? (
                <Link
                  href={`/lesson/${pack.id}/${current.n}`}
                  className="group inline-flex items-center gap-2 rounded-full px-6 py-2 font-display text-[15px] font-extrabold uppercase tracking-[0.18em] text-[#f3d98b] transition hover:bg-white/[0.07] hover:text-white"
                >
                  <Triangle className="size-3 transition-transform duration-300 group-hover:translate-x-0.5" />
                  Start lesson
                  <StartHint />
                </Link>
              ) : planLocked ? (
                <Link
                  href="/tickets"
                  className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#e9c46a] to-accent px-6 py-2.5 font-display text-[14px] font-extrabold uppercase tracking-[0.12em] text-[#2a0a1c] shadow-[0_14px_28px_-12px_rgba(233,196,106,0.8)] transition duration-300 hover:-translate-y-0.5"
                >
                  <LockIcon className="size-4" />
                  See the plans
                </Link>
              ) : status === "pending" ? (
                <p className="flex items-center gap-2 py-2 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
                  <HourglassIcon className="size-4" />
                  Checking your payment
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => setPaying(true)}
                  disabled={pending}
                  className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#e9c46a] to-accent px-6 py-2.5 font-display text-[14px] font-extrabold uppercase tracking-[0.12em] text-[#2a0a1c] shadow-[0_14px_28px_-12px_rgba(233,196,106,0.8)] transition duration-300 hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-60"
                >
                  <UnlockIcon className="size-4 transition-transform duration-300 group-hover:-rotate-12" />
                  {pending ? "Sending..." : `Unlock ${pack.label} · ${formatAriary(pack.price)}`}
                </button>
              )}
              {planLocked && <p className="text-center text-[11.5px] text-white/50">{planMessage}</p>}
              {!unlocked && !planLocked && status !== "pending" && (
                <p className="text-center text-[11.5px] text-white/50">
                  {status === "refused" ? "Your last payment was not confirmed. " : ""}
                  Modules 1–{FREE_MODULES} free · one payment opens modules {FREE_MODULES + 1}–{modules.length}
                </p>
              )}
            </div>

            {/* La barre de dialogue, avec la mascotte */}
            {current && (
              <div className="relative mt-4 flex items-end gap-3 border-t-2 border-[#e9c46a]/70 bg-black/45 px-3 pb-3 pt-3 backdrop-blur-sm">
                <Mascot className="-mt-10 size-20 shrink-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]" />
                <div className="min-w-0 pb-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e9c46a]">
                    Module {current.n} · {planLocked ? "Locked by your plan" : isFreeModule(current.n) ? "Free" : unlocked ? "Premium" : "Premium, locked"}
                  </p>
                  <p key={`${pack.id}-${current.n}`} className="game-type text-[14px] font-semibold leading-snug text-[#f6e7b8]">
                    {current.summary ?? current.title}
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Tous les modules, comme les cases d'une carte de jeu */}
      {modules.length > 0 && (
        <div className="anim-rise mt-5" style={rise(160)}>
          <p className="mb-2.5 flex items-center justify-between font-display text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#e9c46a]">
            All modules
            <span className="text-white/55">
              {modules.filter(isOpen).length} / {modules.length} open
            </span>
          </p>
          <ol className="grid grid-cols-2 gap-2.5">
            {modules.map((m, i) => {
              const open = isOpen(m);
              const tile = `game-sky group relative isolate flex h-full w-full flex-col overflow-hidden rounded-2xl p-3 text-left transition duration-300 ${
                i === focus ? "game-gold" : open ? "ring-1 ring-[#e9c46a]/45 hover:-translate-y-0.5 hover:ring-[#e9c46a]" : "ring-1 ring-white/10 hover:ring-white/25"
              }`;
              const inner = (
                <>
                  <span aria-hidden className="game-stars pointer-events-none absolute inset-0 -z-10 opacity-50" />
                  <span className="flex items-center justify-between gap-2">
                    <HexNumber n={m.n} open={open} />
                    {isFreeModule(m.n) && !planLocked ? (
                      <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">Free</span>
                    ) : open ? (
                      <span className="flex size-5 items-center justify-center rounded-full bg-[#e9c46a]/25 text-[#f3d98b]">
                        <CheckIcon className="size-3" />
                      </span>
                    ) : (
                      <LockIcon className="size-4 text-white/45" />
                    )}
                  </span>
                  <span className={`mt-2 font-display text-[14.5px] font-extrabold leading-tight ${open ? "text-[#f3d98b]" : "text-white/55"}`}>{m.title}</span>
                  {m.summary && <span className={`mt-1 text-[11.5px] leading-snug ${open ? "text-white/70" : "text-white/40"}`}>{m.summary}</span>}
                </>
              );
              return (
                <li key={m.n}>
                  {open ? (
                    <Link href={`/lesson/${pack.id}/${m.n}`} className={tile}>
                      {inner}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFocus(i);
                        if (status !== "pending" && !planLocked) setPaying(true);
                      }}
                      aria-label={`${m.title}: premium, locked`}
                      className={tile}
                    >
                      {inner}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-500/15 px-4 py-3 text-[13.5px] font-semibold text-red-100 ring-1 ring-red-300/30">
          {error}
        </p>
      )}

      {paying && (
        <PaymentDialog
          eyebrow={`Lessons · ${pack.label} ${pack.name}`}
          amountLabel={formatAriary(pack.price)}
          intro={`Unlock all the premium modules of ${pack.label} for ${formatAriary(pack.price)}. Send it to the admin by MVola or Orange Money. The admin checks it and opens the modules.`}
          mvola={mvola}
          orange={orange}
          receiver={receiver}
          initial={null}
          onCancel={() => setPaying(false)}
          onPaid={sendPayment}
        />
      )}
    </section>
  );
}

/** Le contenu d'une carte de module. */
function ModuleFace({ m, total, center, open, free }: { m: LessonModule; total: number; center: boolean; open: boolean; free: boolean }) {
  return (
    <span className="relative flex h-full flex-col overflow-hidden rounded-[1.4rem] p-3.5">
      {/* Le grand numéro doré en filigrane */}
      <span aria-hidden className={`pointer-events-none absolute -right-1 -top-3 font-display text-[5.5rem] font-extrabold leading-none ${center ? "text-[#e9c46a]/15" : "text-white/[0.06]"}`}>
        {String(m.n).padStart(2, "0")}
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className={`font-display text-[11px] font-extrabold uppercase tracking-[0.2em] ${center ? "text-[#e9c46a]" : "text-white/50"}`}>
          {String(m.n).padStart(2, "0")} / {String(total).padStart(2, "0")}
        </span>
        {free ? (
          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">Free</span>
        ) : open ? (
          <span className="rounded-full bg-[#e9c46a]/20 px-2 py-0.5 text-[10px] font-bold text-[#f3d98b]">Premium</span>
        ) : (
          <LockIcon className={`size-4 ${center ? "text-[#e9c46a]" : "text-white/40"}`} />
        )}
      </span>
      <span
        className={`mt-auto font-display font-extrabold leading-[1.1] ${center ? "text-[1.45rem] text-[#f3d98b]" : "text-base text-white/75"} ${
          open ? "" : "opacity-80"
        }`}
      >
        {m.title}
      </span>
      {center && <span className="mt-1.5 h-0.5 w-10 rounded-full bg-gradient-to-r from-[#e9c46a] to-transparent" />}
    </span>
  );
}

/** Le numéro d'un module dans un petit hexagone doré (gris s'il est fermé). */
function HexNumber({ n, open }: { n: number; open: boolean }) {
  return (
    <span className="relative flex size-9 shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 size-full">
        <polygon
          points="50,4 92,27 92,73 50,96 8,73 8,27"
          fill={open ? "#1a0f2e" : "rgba(255,255,255,0.04)"}
          stroke={open ? "#e9c46a" : "rgba(255,255,255,0.25)"}
          strokeWidth="5"
        />
      </svg>
      <span className={`relative font-display text-[13px] font-extrabold ${open ? "text-[#f3d98b]" : "text-white/45"}`}>{n}</span>
    </span>
  );
}

/** Pendant l'ouverture de la leçon : un petit cercle qui tourne (useLinkStatus). */
function StartHint() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" aria-label="Opening" className="size-4 animate-spin rounded-full border-2 border-[#e9c46a]/30 border-t-[#e9c46a]" /> : null;
}

function StatusPill({ status, price, hasModules }: { status: PackStatus; price: number; hasModules: boolean }) {
  if (status === "paid")
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100 ring-1 ring-emerald-300/30">
        <CheckIcon className="size-3" />
        Unlocked
      </span>
    );
  if (status === "pending")
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-accent ring-1 ring-accent/30">
        <HourglassIcon className="size-3" />
        Checking
      </span>
    );
  return (
    <span className="shrink-0 rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] font-bold text-white/75 ring-1 ring-white/15">
      {hasModules ? "Premium" : "Soon"} · {formatAriary(price)}
    </span>
  );
}

const svg = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};
function Triangle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M7 3.5v17L20 12z" fill="currentColor" />
    </svg>
  );
}
function LockIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function UnlockIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <rect x="4" y="10" width="16" height="11" rx="2.5" />
      <path d="M8 10V7a4 4 0 0 1 7.7-1.5" />
    </svg>
  );
}
function CheckIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} strokeWidth={3.2} className={className}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}
function HourglassIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} className={className}>
      <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" />
    </svg>
  );
}
