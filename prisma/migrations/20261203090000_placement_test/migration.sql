-- Test de niveau d'anglais (obligatoire avant le premier cours)
CREATE TABLE "placement_test" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "business" TEXT,
    "sections" JSONB NOT NULL,
    "writing" TEXT,
    "speaking" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "placement_test_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "placement_test_userId_createdAt_idx" ON "placement_test"("userId", "createdAt");

ALTER TABLE "placement_test" ADD CONSTRAINT "placement_test_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
