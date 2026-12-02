"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MemberAvatar } from "@/components/member-avatar";
import { PayMethodLogo } from "@/components/payment-dialog";
import { PAY_METHOD_NAMES, type PayMethod } from "@/lib/payment-methods";
import { setPaidAction } from "../events/actions";
import { PaymentCheckDialog } from "../payment-check-dialog";
import { decideCoursePaymentAction } from "./actions";

// La liste des paiements de l'admin : un clic ouvre la vérification (référence, capture),
// puis Confirm / Refuse. Les salles privées se valident dans Rooms (le bouton y mène).

export type PaymentItem = {
  key: string;
  kind: "course" | "event" | "room";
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
};

const KIND_LABEL: Record<PaymentItem["kind"], string> = { course: "Lessons", event: "Event", room: "Private room" };
const KIND_TONE: Record<PaymentItem["kind"], string> = {
  course: "bg-accent/20 text-accent",
  event: "bg-violet-400/20 text-violet-200",
  room: "bg-sky-400/20 text-sky-200",
};

export function PaymentList({ items }: { items: PaymentItem[] }) {
  const [open, setOpen] = useState<PaymentItem | null>(null);
  const [pending, startTransition] = useTransition();

  function decide(item: PaymentItem, paid: boolean) {
    startTransition(async () => {
      if (item.kind === "course" && item.purchaseId) await decideCoursePaymentAction(item.purchaseId, paid);
      if (item.kind === "event" && item.eventId && item.memberId) await setPaidAction(item.eventId, item.memberId, paid);
      setOpen(null);
    });
  }

  return (
    <>
      <ul className="divide-y divide-white/[0.07]">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => setOpen(item)}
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
                  <span className="truncate text-sm font-bold text-white">{item.memberName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${KIND_TONE[item.kind]}`}>
                    {KIND_LABEL[item.kind]}
                  </span>
                </span>
                <span className="block truncate text-[12.5px] text-white/60">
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
          onClose={() => setOpen(null)}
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
          actions={
            open.kind === "room" ? (
              <Link
                href="/admin/rooms"
                className="flex-1 rounded-full bg-gradient-to-r from-accent to-brand py-2.5 text-center text-sm font-bold text-white"
              >
                Accept in Rooms
              </Link>
            ) : open.status === "paid" ? (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => decide(open, false)}
                  className="flex-1 rounded-full py-2.5 text-sm font-semibold text-white/70 ring-1 ring-white/15 hover:bg-white/10 hover:text-white disabled:opacity-50"
                >
                  {open.kind === "course" ? "Cancel (lock again)" : "Mark as not paid"}
                </button>
                <button type="button" onClick={() => setOpen(null)} className="flex-1 rounded-full bg-white/10 py-2.5 text-sm font-bold hover:bg-white/15">
                  Close
                </button>
              </>
            ) : (
              <>
                {open.kind === "course" && open.status === "pending" && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => decide(open, false)}
                    className="flex-1 rounded-full py-2.5 text-sm font-semibold text-red-200 ring-1 ring-red-300/30 hover:bg-red-500/15 disabled:opacity-50"
                  >
                    Refuse
                  </button>
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => decide(open, true)}
                  className="flex-1 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/40 transition hover:brightness-110 disabled:opacity-60"
                >
                  {pending ? "Saving..." : "Confirm payment"}
                </button>
              </>
            )
          }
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
