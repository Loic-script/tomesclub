"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { PayMethodLogo } from "@/components/payment-dialog";
import { PAY_METHOD_NAMES, type PayMethod } from "@/lib/payment-methods";
import { setPaidAction } from "../events/actions";
import { PaymentCheckDialog } from "../payment-check-dialog";
import { confirmTicketOrderAction, decideCoursePaymentAction, deleteTicketOrderAction } from "./actions";

// La liste des paiements de l'admin : un clic ouvre la vérification (référence, capture),
// puis Confirm / Refuse / Delete. Chaque bouton demande une confirmation (« Yes, ... »).
// Les salles privées se valident dans Rooms (le bouton y mène).

export type PaymentItem = {
  key: string;
  kind: "tickets" | "course" | "event" | "room";
  status: "pending" | "paid" | "refused";
  memberId: string | null;
  memberName: string;
  hasPhoto: boolean;
  context: string;
  amountLabel: string;
  method: PayMethod;
  reference: string | null;
  proofId: string | null;
  when: string;
  sortAt: number;
  purchaseId?: string;
  eventId?: string;
  orderId?: string;
};

const KIND_LABEL: Record<PaymentItem["kind"], string> = { tickets: "Tickets", course: "Lessons", event: "Event", room: "Private room" };
const KIND_TONE: Record<PaymentItem["kind"], string> = {
  tickets: "bg-amber-400/20 text-amber-200",
  course: "bg-accent/20 text-accent",
  event: "bg-violet-400/20 text-violet-200",
  room: "bg-sky-400/20 text-sky-200",
};

/** Ce que l'admin veut faire : valider, refuser (leçons, événement), ou supprimer (tickets). */
type Decision = "confirm" | "refuse" | "delete" | "unpay";

const QUESTION: Record<Decision, string> = {
  confirm: "Did you find this money on your phone? The member gets what was paid.",
  refuse: "Refuse this payment? The member is told to send it again.",
  delete: "Delete this payment? The member is told the payment was not found.",
  unpay: "Cancel this confirmation? The member loses access again.",
};
const YES: Record<Decision, string> = { confirm: "Yes, confirm", refuse: "Yes, refuse", delete: "Yes, delete", unpay: "Yes, cancel it" };

export function PaymentList({ items }: { items: PaymentItem[] }) {
  const [open, setOpen] = useState<PaymentItem | null>(null);
  const [asking, setAsking] = useState<Decision | null>(null);
  const [pending, startTransition] = useTransition();

  function close() {
    setOpen(null);
    setAsking(null);
  }

  function decide(item: PaymentItem, decision: Decision) {
    startTransition(async () => {
      const paid = decision === "confirm";
      if (item.kind === "tickets" && item.orderId) {
        if (decision === "confirm") await confirmTicketOrderAction(item.orderId);
        if (decision === "delete") await deleteTicketOrderAction(item.orderId);
      }
      if (item.kind === "course" && item.purchaseId) await decideCoursePaymentAction(item.purchaseId, paid);
      if (item.kind === "event" && item.eventId && item.memberId) await setPaidAction(item.eventId, item.memberId, paid);
      close();
    });
  }

  /** Un bouton qui demande d'abord « Yes, ... ». */
  const ask = (decision: Decision, label: string, tone: "good" | "bad" | "soft") => (
    <button
      type="button"
      disabled={pending}
      onClick={() => setAsking(decision)}
      className={`flex-1 rounded-full py-2.5 text-sm font-bold transition disabled:opacity-50 ${
        tone === "good"
          ? "bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-900/40 hover:brightness-110"
          : tone === "bad"
            ? "font-semibold text-red-200 ring-1 ring-red-300/30 hover:bg-red-500/15"
            : "font-semibold text-white/70 ring-1 ring-white/15 hover:bg-white/10 hover:text-white"
      }`}
    >
      {label}
    </button>
  );

  function actionsFor(item: PaymentItem) {
    // La fenêtre de confirmation : la question, puis « Yes » ou « No »
    if (asking) {
      return (
        <div className="anim-pop w-full">
          <p className="mb-2.5 text-center text-sm font-semibold text-white">{QUESTION[asking]}</p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => setAsking(null)}
              className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-bold hover:bg-white/15 disabled:opacity-50"
            >
              No
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => decide(item, asking)}
              className={`flex-1 rounded-full py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-60 ${
                asking === "confirm" ? "bg-gradient-to-r from-emerald-500 to-emerald-600 shadow-emerald-900/40" : "bg-red-500 shadow-red-900/40 hover:bg-red-600"
              }`}
            >
              {pending ? "Saving..." : YES[asking]}
            </button>
          </div>
        </div>
      );
    }
    if (item.kind === "room") {
      return (
        <Link
          href="/admin/rooms"
          className="flex-1 rounded-full bg-gradient-to-r from-accent to-brand py-2.5 text-center text-sm font-bold text-white"
        >
          Accept in Rooms
        </Link>
      );
    }
    if (item.status === "paid") {
      return (
        <>
          {item.kind !== "tickets" && ask("unpay", item.kind === "course" ? "Cancel (lock again)" : "Mark as not paid", "soft")}
          <button type="button" onClick={close} className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-bold hover:bg-white/15">
            Close
          </button>
        </>
      );
    }
    return (
      <>
        {item.kind === "tickets" && ask("delete", "Delete", "bad")}
        {item.kind === "course" && item.status === "pending" && ask("refuse", "Refuse", "bad")}
        {ask("confirm", "Confirm payment", "good")}
      </>
    );
  }

  return (
    <>
      <ul className="divide-y divide-white/[0.07]">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => {
                setAsking(null);
                setOpen(item);
              }}
              className="group flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left transition hover:bg-white/[0.05]"
            >
              {item.memberId ? (
                <MemberAvatar userId={item.memberId} name={item.memberName} hasPhoto={item.hasPhoto} size="size-10" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <PayMethodLogo method={item.method} size={22} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-white">{item.memberName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${KIND_TONE[item.kind]}`}>
                    {KIND_LABEL[item.kind]}
                  </span>
                </span>
                <span className="block text-[12.5px] text-white/60">
                  {item.context} · {PAY_METHOD_NAMES[item.method]} · {item.reference ? `ref ${item.reference}` : item.proofId ? "screenshot" : "no reference"} · {item.when}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block font-display text-sm font-extrabold text-white">{item.amountLabel}</span>
                <StatusChip status={item.status} />
              </span>
            </button>
          </li>
        ))}
      </ul>

      {open && (
        <PaymentCheckDialog
          onClose={close}
          check={{
            memberId: open.memberId,
            memberName: open.memberName,
            hasPhoto: open.hasPhoto,
            context: open.context,
            amountLabel: open.amountLabel,
            reference: open.reference,
            proofId: open.proofId,
            confirmed: open.status === "paid",
            method: open.method,
          }}
          actions={actionsFor(open)}
        />
      )}
    </>
  );
}

function StatusChip({ status }: { status: PaymentItem["status"] }) {
  const tone =
    status === "paid" ? "bg-emerald-400/15 text-emerald-200" : status === "refused" ? "bg-red-400/15 text-red-200" : "bg-yellow-400/15 text-yellow-200";
  const label = status === "paid" ? "Confirmed" : status === "refused" ? "Refused" : "To check";
  return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${tone}`}>{label}</span>;
}
