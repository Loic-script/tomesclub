"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { formatAriary } from "@/lib/lessons-shared";
import type { AdminBooking, AdminInvoice } from "@/lib/schedule";
import { cancelBookingAction } from "./actions";

// Les réservations (toutes les données, « Annuler ») et les factures pro forma (numéro, client,
// montants ; un clic ouvre la facture pour la lire ou l'imprimer).

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function BookingList({ bookings, invoices }: { bookings: AdminBooking[]; invoices: AdminInvoice[] }) {
  const [filter, setFilter] = useState<"active" | "cancelled" | "all">("active");
  const [invoice, setInvoice] = useState<AdminInvoice | null>(null);
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const list = bookings.filter((b) => filter === "all" || b.status === filter);
  const count = (s: "active" | "cancelled") => bookings.filter((b) => b.status === s).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {([
          ["active", `Active · ${count("active")}`],
          ["cancelled", `Cancelled · ${count("cancelled")}`],
          ["all", `All · ${bookings.length}`],
        ] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${filter === k ? "bg-white text-[#2a0a1c]" : "bg-white/[0.06] text-white/70 ring-1 ring-white/10 hover:text-white"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-white/55">No bookings here.</p>
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {list.map((b) => {
            const inv = b.invoiceNo ? invoices.find((i) => i.no === b.invoiceNo) : undefined;
            return (
              <li key={b.id} className="flex flex-wrap items-start gap-3 py-3">
                <span
                  className={`mt-0.5 rounded-lg px-2 py-1 font-mono text-xs font-bold ${b.status === "active" ? "bg-[#e9c46a]/20 text-[#f3d98b]" : "bg-white/5 text-white/40 line-through"}`}
                >
                  {b.code}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white [overflow-wrap:anywhere]">
                    {b.name} <span className="font-normal text-white/50">· {b.coachName}</span>
                  </p>
                  <p className="text-sm text-white/70">
                    {b.format} · {cap(b.day)} {b.time} · {b.sessions} session{b.sessions > 1 ? "s" : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-white/50 [overflow-wrap:anywhere]">
                    <a href={`https://wa.me/${b.phone}`} target="_blank" rel="noopener" className="font-mono text-accent hover:underline">
                      +{b.phone}
                    </a>
                    {b.email && <> · {b.email}</>} · booked {when(b.createdAt)}
                    {b.cancelledAt && <> · cancelled {when(b.cancelledAt)}</>}
                  </p>
                  {b.invoiceNo && (
                    <button
                      type="button"
                      onClick={() => inv && setInvoice(inv)}
                      disabled={!inv}
                      className="mt-1 text-xs font-semibold text-[#f3d98b] underline-offset-2 hover:underline disabled:no-underline disabled:opacity-60"
                    >
                      Invoice {b.invoiceNo}
                      {!inv && " (not saved)"}
                    </button>
                  )}
                </div>
                {b.status === "active" && (
                  <button
                    type="button"
                    disabled={pending && busyId === b.id}
                    onClick={() => {
                      setBusyId(b.id);
                      startTransition(async () => {
                        await cancelBookingAction(b.id);
                        setBusyId(null);
                      });
                    }}
                    className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-red-200 ring-1 ring-red-300/30 transition hover:bg-red-500/15 disabled:opacity-50"
                  >
                    {pending && busyId === b.id ? "..." : "Cancel"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {invoice && <InvoiceDialog invoice={invoice} onClose={() => setInvoice(null)} />}
    </>
  );
}

export function InvoiceList({ invoices }: { invoices: AdminInvoice[] }) {
  const [invoice, setInvoice] = useState<AdminInvoice | null>(null);
  if (!invoices.length)
    return <p className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-white/55">No invoices yet.</p>;
  return (
    <>
      <ul className="divide-y divide-white/[0.07]">
        {invoices.map((i) => (
          <li key={i.no}>
            <button type="button" onClick={() => setInvoice(i)} className="flex w-full flex-wrap items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-white/[0.05]">
              <span className="rounded-lg bg-white/[0.08] px-2 py-1 font-mono text-xs font-bold text-white">{i.no}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">{i.name}</span>
                <span className="block text-xs text-white/55 [overflow-wrap:anywhere]">
                  {i.format} · {when(i.createdAt)} · +{i.phone}
                  {i.bookings.length > 0 && <> · booked {i.bookings.join(", ")}</>}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-display text-sm font-extrabold text-white">{formatAriary(i.total)}</span>
                {i.deposit > 0 && <span className="block text-[11px] text-white/50">deposit {formatAriary(i.deposit)}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {invoice && <InvoiceDialog invoice={invoice} onClose={() => setInvoice(null)} />}
    </>
  );
}

/** La facture pro forma, comme le client l'a téléchargée (à lire ou imprimer). */
function InvoiceDialog({ invoice: i, onClose }: { invoice: AdminInvoice; onClose: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm print:static print:bg-white" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={`Invoice ${i.no}`} className="anim-pop max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-[#1b2433] shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4">
          <div>
            <p className="font-display text-2xl font-extrabold">Facture pro forma</p>
            <p className="mt-0.5 font-mono text-sm text-zinc-500">N° {i.no}</p>
          </div>
          <p className="text-right text-sm text-zinc-500">
            Date
            <br />
            <b className="text-[#1b2433]">{new Date(i.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}</b>
          </p>
        </div>
        <div className="mt-4 text-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Facturé à</p>
          <p className="font-semibold">{i.name}</p>
          <p className="text-zinc-600">WhatsApp : +{i.phone}</p>
        </div>
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-left text-xs uppercase tracking-wider text-zinc-400">
              <th className="pb-2 font-bold">Descriptif</th>
              <th className="pb-2 text-right font-bold">Montant</th>
            </tr>
          </thead>
          <tbody>
            <tr className="align-top">
              <td className="py-2.5 pr-3">
                {i.label}
                {i.slots && <span className="mt-1 block text-xs text-zinc-500">{i.slots}</span>}
              </td>
              <td className="py-2.5 text-right font-semibold">{formatAriary(i.total)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t border-zinc-200">
              <td className="pt-2.5 font-bold">Total</td>
              <td className="pt-2.5 text-right font-extrabold">{formatAriary(i.total)}</td>
            </tr>
            {i.deposit > 0 && (
              <>
                <tr>
                  <td className="pt-1 text-zinc-600">Acompte (50 %)</td>
                  <td className="pt-1 text-right text-zinc-600">{formatAriary(i.deposit)}</td>
                </tr>
                <tr>
                  <td className="text-zinc-600">Solde restant</td>
                  <td className="text-right text-zinc-600">{formatAriary(i.total - i.deposit)}</td>
                </tr>
              </>
            )}
          </tfoot>
        </table>
        {i.bookings.length > 0 && (
          <p className="mt-4 rounded-xl bg-zinc-100 px-3 py-2 text-xs text-zinc-600">Réservation{i.bookings.length > 1 ? "s" : ""} : {i.bookings.join(", ")}</p>
        )}
        <div className="mt-5 flex gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="flex-1 rounded-full bg-[#1b2433] py-2.5 text-sm font-bold text-white">
            Print
          </button>
          <button type="button" onClick={onClose} className="flex-1 rounded-full py-2.5 text-sm font-semibold ring-1 ring-zinc-300 hover:bg-zinc-100">
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
