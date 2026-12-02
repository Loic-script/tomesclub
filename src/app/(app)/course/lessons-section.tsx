"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties } from "react";
import { PaymentDialog } from "@/components/payment-dialog";
import {
  FREE_MODULES,
  formatAriary,
  isFreeModule,
  type LessonPack,
  type PackId,
  type PackStatus,
} from "@/lib/lessons-shared";
import { buyLessonsAction } from "./actions";

// Les leçons : un onglet par niveau, les modules (1 et 2 gratuits, les autres premium),
// et le bouton pour débloquer le niveau (paiement MVola, l'admin confirme).

const rise = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function LessonsSection({
  packs,
  statuses,
  myLevel,
  initialPack,
  mvola,
  receiver,
}: {
  packs: LessonPack[];
  statuses: Record<PackId, PackStatus>;
  /** Le niveau du membre (son test) */
  myLevel: string;
  initialPack: PackId;
  mvola: string | null;
  receiver: string | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<PackId>(initialPack);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const pack = packs.find((p) => p.id === selected) ?? packs[0];
  const status = statuses[pack.id];
  const unlocked = status === "paid";
  const premiumCount = Math.max(0, pack.modules.length - FREE_MODULES);

  function sendPayment(value: { ref: string; proofId: string | null }) {
    setPaying(false);
    setError("");
    startTransition(async () => {
      const result = await buyLessonsAction(pack.id, value);
      if (result.error) setError(result.error);
      router.refresh();
    });
  }

  return (
    <section id="lessons" className="scroll-mt-6">
      <div className="anim-rise mb-3 flex items-end justify-between gap-3" style={rise(320)}>
        <div>
          <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">
            <span aria-hidden className="h-px w-5 rounded-full bg-accent/70" />
            Lessons
          </p>
          <h2 className="font-display text-2xl font-extrabold leading-tight text-white">Your English lessons</h2>
        </div>
      </div>

      {/* Les niveaux */}
      <div role="tablist" aria-label="Levels" className="anim-rise -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={rise(360)}>
        {packs.map((p) => {
          const on = p.id === selected;
          const st = statuses[p.id];
          return (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                setSelected(p.id);
                setError("");
              }}
              className={`relative flex shrink-0 flex-col items-start rounded-2xl px-3.5 py-2 text-left transition duration-300 ${
                on ? "bg-white text-brand shadow-[0_12px_24px_-14px_rgba(0,0,0,0.8)]" : "bg-white/[0.07] text-white/75 ring-1 ring-white/10 hover:bg-white/[0.12] hover:text-white"
              }`}
            >
              <span className="font-display text-base font-extrabold leading-none">{p.label}</span>
              <span className={`mt-1 text-[10px] font-semibold ${on ? "text-brand/70" : "text-white/50"}`}>
                {p.modules.length ? `${p.modules.length} modules` : "Soon"}
              </span>
              {st === "paid" && (
                <span aria-label="Unlocked" className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-emerald-400 text-[#073b24]">
                  <CheckIcon className="size-2.5" />
                </span>
              )}
              {p.id === myLevel && st !== "paid" && (
                <span aria-label="Your level" className="absolute -right-1 -top-1 size-3 rounded-full bg-accent ring-2 ring-[#3a0a24]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Le niveau choisi */}
      <div key={pack.id} className="anim-rise relative isolate overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand/70 via-[#5a0a33]/80 to-navy/80 p-5 text-white ring-1 ring-white/15 shadow-[0_24px_45px_-24px_rgba(0,0,0,0.85)]" style={rise(60)}>
        <span aria-hidden className="tile-glow absolute -right-14 -top-14 -z-10 size-44 rounded-full bg-accent/30 blur-3xl" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
              Level {pack.label}
              {pack.id === myLevel && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] tracking-normal text-[#3a0518]">Your level</span>}
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold leading-tight">{pack.name}</p>
            <p className="mt-1 text-[13px] text-white/75">
              {pack.modules.length
                ? `${pack.modules.length} modules · ${Math.min(FREE_MODULES, pack.modules.length)} free · ${premiumCount} premium`
                : "Lessons for this level are coming soon."}
            </p>
          </div>
          <StatusPill status={status} price={pack.price} />
        </div>

        {pack.modules.length > 0 && !unlocked && (
          <div className="mt-4 rounded-2xl bg-black/20 p-3.5 ring-1 ring-white/10">
            {status === "pending" ? (
              <p className="flex items-start gap-2.5 text-[13.5px] leading-snug text-white/85">
                <HourglassIcon className="mt-0.5 size-4 shrink-0 text-accent" />
                Your payment was sent. The admin is checking it; the premium modules open as soon as it is confirmed.
              </p>
            ) : (
              <>
                <p className="text-[13.5px] leading-snug text-white/85">
                  {status === "refused" && <b className="text-red-200">Your last payment was not confirmed. </b>}
                  Modules 1 and 2 are free. Unlock modules {FREE_MODULES + 1} to {pack.modules.length} of {pack.label} with one payment.
                </p>
                <button
                  type="button"
                  onClick={() => setPaying(true)}
                  disabled={pending}
                  className="group mt-3 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-accent to-[#ffb36b] px-5 py-2.5 text-[14px] font-extrabold text-[#3a0518] shadow-[0_14px_28px_-14px_rgba(247,148,74,0.9)] transition duration-300 hover:-translate-y-0.5 active:scale-[0.97] disabled:opacity-60"
                >
                  <UnlockIcon className="size-4 transition-transform duration-300 group-hover:-rotate-12" />
                  {pending ? "Sending..." : `Unlock ${pack.label} · ${formatAriary(pack.price)}`}
                </button>
              </>
            )}
          </div>
        )}
        {pack.modules.length === 0 && (
          <p className="mt-4 rounded-2xl border border-dashed border-white/20 px-4 py-4 text-center text-[13.5px] text-white/70">
            Coming soon. Premium price: {formatAriary(pack.price)}.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-500/15 px-4 py-3 text-[13.5px] font-semibold text-red-100 ring-1 ring-red-300/30">
          {error}
        </p>
      )}

      {/* Les modules */}
      {pack.modules.length > 0 && (
        <ol className="mt-4 grid gap-2.5">
          {pack.modules.map((m, i) => {
            const open = isFreeModule(m.n) || unlocked;
            const free = isFreeModule(m.n);
            const body = (
              <>
                <span
                  className={`flex size-11 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-extrabold transition duration-500 ${
                    open ? "bg-white text-brand group-hover:-rotate-6 group-hover:scale-110" : "bg-white/[0.08] text-white/45"
                  }`}
                >
                  {m.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] font-bold leading-snug ${open ? "text-white" : "text-white/60"}`}>{m.title}</span>
                  <span className="block text-[12px] text-white/50">{m.summary ?? `Module ${m.n} · ${pack.label}`}</span>
                </span>
                {free ? (
                  <span className="shrink-0 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">Free</span>
                ) : open ? (
                  <span className="shrink-0 rounded-full bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-accent">Premium</span>
                ) : (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-white/55">
                    <LockIcon className="size-3" />
                    Premium
                  </span>
                )}
                {open && <OpenHint />}
              </>
            );
            const shell =
              "group flex w-full items-center gap-3 rounded-[1.35rem] p-3 text-left ring-1 transition duration-300";
            return (
              <li key={m.n} className="anim-rise" style={rise(120 + i * 45)}>
                {open ? (
                  <Link href={`/lesson/${pack.id}/${m.n}`} className={`${shell} bg-white/[0.07] ring-white/10 hover:-translate-y-0.5 hover:bg-white/[0.12] hover:ring-white/25`}>
                    {body}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => status !== "pending" && setPaying(true)}
                    className={`${shell} bg-white/[0.03] ring-white/[0.06] ${status === "pending" ? "cursor-default" : "hover:bg-white/[0.06]"}`}
                    aria-label={`${m.title}: premium, locked`}
                  >
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {paying && (
        <PaymentDialog
          eyebrow={`Lessons · ${pack.label} ${pack.name}`}
          amountLabel={formatAriary(pack.price)}
          intro={`Unlock all the premium modules of ${pack.label} for ${formatAriary(pack.price)}. Send it to the admin by MVola. The admin checks it and opens the modules.`}
          mvola={mvola}
          receiver={receiver}
          initial={null}
          onCancel={() => setPaying(false)}
          onPaid={sendPayment}
        />
      )}
    </section>
  );
}

/** La flèche d'un module ; pendant l'ouverture de la leçon : un cercle qui tourne (useLinkStatus). */
function OpenHint() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status" className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-accent">
      <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
      Opening...
    </span>
  ) : (
    <ArrowIcon className="size-4 shrink-0 text-white/45 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-white" />
  );
}

function StatusPill({ status, price }: { status: PackStatus; price: number }) {
  if (status === "paid")
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1.5 text-[12px] font-bold text-emerald-100 ring-1 ring-emerald-300/30">
        <CheckIcon className="size-3.5" />
        Unlocked
      </span>
    );
  if (status === "pending")
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-accent/20 px-3 py-1.5 text-[12px] font-bold text-accent ring-1 ring-accent/30">
        <HourglassIcon className="size-3.5" />
        Checking payment
      </span>
    );
  return (
    <span className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-[12px] font-bold text-white/85 ring-1 ring-white/15">
      Premium · {formatAriary(price)}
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
function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg {...svg} strokeWidth={2.4} className={className}>
      <path d="M5 12h14M13 6l6 6-6 6" />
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
