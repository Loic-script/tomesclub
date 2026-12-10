"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { stubNotches, TicketIcon } from "@/components/ticket-icon";

/**
 * Ordinateur : mon solde de tickets en haut à gauche (au-dessus du calendrier),
 * dessiné comme un petit ticket. Un clic ouvre la page Tickets.
 * Mis à jour par la barre de navigation (événement « tc:tickets »).
 */
export function SideTickets({ initial, title, className = "" }: { initial: number; title: string; className?: string }) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    const onTickets = (event: Event) => {
      const value = (event as CustomEvent<number>).detail;
      if (typeof value === "number") setCount(value);
    };
    window.addEventListener("tc:tickets", onTickets);
    return () => window.removeEventListener("tc:tickets", onTickets);
  }, []);

  return (
    <Link
      href="/tickets"
      aria-label={`My tickets: ${count}. Open the Tickets page`}
      style={stubNotches("70%", 9)}
      className={`group relative flex h-[5.5rem] overflow-hidden rounded-2xl bg-[linear-gradient(135deg,#ffdc78,#f5a524_55%,#e8641c)] text-[#2a1238] shadow-[0_18px_36px_-18px_rgba(245,165,36,0.7)] transition duration-300 hover:-translate-y-0.5 hover:brightness-105 ${className}`}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgba(255,255,255,0.35)_45%,transparent_60%)]" />
      <span className="relative flex w-[70%] flex-col justify-center pl-4 pr-3">
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.3em] opacity-65">My tickets</span>
        <span className="mt-0.5 flex items-baseline gap-1.5">
          <span className="font-display text-[2.4rem] font-extrabold leading-none tracking-[-0.05em] tabular-nums">{count}</span>
          <span className="text-xs font-extrabold">{count === 1 ? "ticket" : "tickets"}</span>
        </span>
      </span>
      <span aria-hidden className="absolute inset-y-3 left-[70%] border-l-2 border-dashed border-[#2a1238]/30" />
      <span className="relative flex w-[30%] flex-col items-center justify-center gap-0.5 px-1.5 text-center">
        <TicketIcon className="size-5 opacity-75" />
        <span className="text-[11px] font-extrabold leading-tight">{title}</span>
      </span>
    </Link>
  );
}
