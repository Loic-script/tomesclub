-- Achat des modules premium d'un niveau (paiement MVola validé par l'admin)
CREATE TABLE "course_purchase" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pack" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "paymentRef" TEXT,
    "paymentProofId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "course_purchase_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "course_purchase_userId_pack_idx" ON "course_purchase"("userId", "pack");
CREATE INDEX "course_purchase_status_createdAt_idx" ON "course_purchase"("status", "createdAt");

ALTER TABLE "course_purchase" ADD CONSTRAINT "course_purchase_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
