-- Tickets et abonnements : deux soldes (tickets achetés / tickets du forfait), les abonnements
-- Class / Pro (30 jours), les achats à vérifier par l'admin et l'historique des tickets.

ALTER TABLE "profile" ADD COLUMN "ticketsBought" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN "ticketsPlan" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "profile" ADD COLUMN "ticketsPlanUntil" TIMESTAMP(3);
ALTER TABLE "profile" ADD COLUMN "plan" TEXT;

CREATE TABLE "subscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "yearly" BOOLEAN NOT NULL DEFAULT false,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "orderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "subscription_userId_endsAt_idx" ON "subscription"("userId", "endsAt");
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ticket_order" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "tickets" INTEGER,
    "yearly" BOOLEAN NOT NULL DEFAULT false,
    "amount" INTEGER NOT NULL,
    "paymentMethod" TEXT,
    "paymentRef" TEXT,
    "paymentProofId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "ticket_order_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ticket_order_userId_createdAt_idx" ON "ticket_order"("userId", "createdAt");
CREATE INDEX "ticket_order_status_createdAt_idx" ON "ticket_order"("status", "createdAt");
ALTER TABLE "ticket_order" ADD CONSTRAINT "ticket_order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ticket_move" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "refId" TEXT,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_move_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ticket_move_userId_createdAt_idx" ON "ticket_move"("userId", "createdAt");
CREATE INDEX "ticket_move_userId_reason_createdAt_idx" ON "ticket_move"("userId", "reason", "createdAt");
ALTER TABLE "ticket_move" ADD CONSTRAINT "ticket_move_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
