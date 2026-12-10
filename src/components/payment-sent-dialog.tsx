"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { UiHourglass } from "@/components/ui-icons";
import { PayMethodLogo } from "@/components/payment-dialog";
import { PAY_METHOD_NAMES, type PayMethod } from "@/lib/payment-methods";

// La fenêtre qui suit « I have paid » (pack de tickets ou abonnement) :
// le paiement est parti, il faut attendre que l'admin le vérifie. On rappelle ce qui a été envoyé.

export function PaymentSentDialog({
  what,
  amountLabel,
  method,
  reference,
  screenshot,
  after,
  onClose,
}: {
  /** Ce qui a été acheté, ex : « 5 tickets », « Class Member · 1 month » */
  what: string;
  amountLabel: string;
  method: PayMethod;
  /** La référence donnée (vide = seulement la capture) */
  reference: string;
  screenshot: boolean;
  /** Ce qui se passe quand l'admin confirme, ex : « your tickets arrive » */
  after: string;
  onClose: () => void;
}) {
  // Échap ferme la fenêtre
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-sent-title"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="anim-rise w-full max-w-md rounded-t-[2rem] border border-white/15 bg-[#2a1238] p-5 text-center shadow-2xl shadow-black/60 sm:rounded-[2rem] sm:p-6">
        {/* Le sablier qui attend l'admin */}
        <span className="relative mx-auto flex size-16 items-center justify-center">
          <span aria-hidden className="anim-ping absolute inset-1 rounded-full bg-amber-300/20" />
          <span className="relative flex size-16 items-center justify-center rounded-full bg-amber-300/15 text-amber-200 ring-1 ring-amber-200/30">
            <UiHourglass className="size-8" />
          </span>
        </span>

        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-accent">Payment sent</p>
        <h2 id="payment-sent-title" className="mt-1 font-display text-2xl font-extrabold text-white">
          Please wait for the admin
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-white/65">
          The admin checks your payment. When it is confirmed, {after}. You get a notification.
        </p>

        {/* Ce qui a été envoyé */}
        <dl className="mt-5 divide-y divide-white/[0.08] rounded-2xl bg-black/25 px-4 text-left text-sm ring-1 ring-white/10">
          <Row label="For">{what}</Row>
          <Row label="Amount">
            <span className="font-bold tabular-nums">{amountLabel}</span>
          </Row>
          <Row label="Paid with">
            <span className="inline-flex items-center gap-1.5">
              <PayMethodLogo method={method} />
              {PAY_METHOD_NAMES[method]}
            </span>
          </Row>
          <Row label="Proof">
            {[reference ? `Ref ${reference}` : null, screenshot ? "Screenshot" : null].filter(Boolean).join(" · ")}
          </Row>
        </dl>

        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="mt-5 w-full rounded-full bg-gradient-to-r from-accent to-brand px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-brand/30 transition hover:brightness-110 active:scale-[0.98]"
        >
          OK
        </button>
      </div>
    </div>,
    document.body,
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-white/50">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold text-white">{children}</dd>
    </div>
  );
}
