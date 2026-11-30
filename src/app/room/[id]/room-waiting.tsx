"use client";

import { UiHourglass } from "@/components/ui-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Countdown } from "@/components/countdown";

/** Avant l'heure d'une salle programmée : le compte à rebours ; à zéro, la page s'ouvre toute seule. */
export function RoomWaiting({ title, startsAt, whenLabel, back }: { title: string; startsAt: string; whenLabel: string; back: string }) {
  const router = useRouter();
  return (
    <div className="m-auto w-full max-w-sm px-6 text-center">
      <div className="anim-pop mx-auto flex size-20 items-center justify-center rounded-3xl bg-gradient-to-br from-accent to-brand text-4xl shadow-2xl shadow-brand/40">
        <UiHourglass className="size-10 text-white" />
      </div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-accent">Scheduled room</p>
      <h1 className="mt-1 break-words font-display text-2xl font-bold text-white">{title}</h1>
      <p className="mt-1 text-sm text-white/60">{whenLabel}</p>
      <div className="mt-6 flex justify-center">
        <Countdown to={startsAt} size="lg" onDone={() => setTimeout(() => router.refresh(), 1500)} />
      </div>
      <p className="mt-6 text-xs text-white/50">Stay on this page: the room opens by itself when the countdown ends.</p>
      <Link href={back} className="mt-6 inline-block rounded-full bg-white/10 px-6 py-2.5 text-sm font-bold text-white ring-1 ring-white/20">
        Back to rooms
      </Link>
    </div>
  );
}
