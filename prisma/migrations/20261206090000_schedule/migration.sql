-- Emploi du temps de la page « Réserver » du site : coachs, créneaux ouverts, réservations, factures pro forma
CREATE TABLE "coach" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "coach_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "schedule_slot" (
    "id" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "schedule_slot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "slot_booking" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "coachId" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "sessions" INTEGER NOT NULL DEFAULT 1,
    "invoiceNo" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),
    CONSTRAINT "slot_booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "proforma_invoice" (
    "no" TEXT NOT NULL,
    "coachId" TEXT,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "total" INTEGER NOT NULL,
    "deposit" INTEGER NOT NULL DEFAULT 0,
    "slots" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "proforma_invoice_pkey" PRIMARY KEY ("no")
);

CREATE UNIQUE INDEX "schedule_slot_coachId_format_day_time_key" ON "schedule_slot"("coachId", "format", "day", "time");
CREATE UNIQUE INDEX "slot_booking_code_key" ON "slot_booking"("code");
CREATE INDEX "slot_booking_coachId_status_idx" ON "slot_booking"("coachId", "status");
CREATE INDEX "slot_booking_phone_status_idx" ON "slot_booking"("phone", "status");
CREATE INDEX "proforma_invoice_createdAt_idx" ON "proforma_invoice"("createdAt");

ALTER TABLE "schedule_slot" ADD CONSTRAINT "schedule_slot_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "coach"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "slot_booking" ADD CONSTRAINT "slot_booking_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "coach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Rindra et ses créneaux actuels (ceux de la page du site)
INSERT INTO "coach" ("id", "name") VALUES ('rindra', 'Rindra');
INSERT INTO "schedule_slot" ("id", "coachId", "format", "day", "time") VALUES
('seed_rindra_1', 'rindra', 'En ligne', 'lundi', '08h00 – 09h00'),
('seed_rindra_2', 'rindra', 'En ligne', 'lundi', '09h00 – 10h00'),
('seed_rindra_3', 'rindra', 'En ligne', 'lundi', '19h00 – 20h00'),
('seed_rindra_4', 'rindra', 'En ligne', 'mardi', '08h00 – 09h00'),
('seed_rindra_5', 'rindra', 'En ligne', 'mardi', '09h00 – 10h00'),
('seed_rindra_6', 'rindra', 'En ligne', 'mardi', '19h00 – 20h00'),
('seed_rindra_7', 'rindra', 'En ligne', 'mercredi', '09h00 – 10h00'),
('seed_rindra_8', 'rindra', 'En ligne', 'mercredi', '19h00 – 20h00'),
('seed_rindra_9', 'rindra', 'En ligne', 'jeudi', '08h00 – 09h00'),
('seed_rindra_10', 'rindra', 'En ligne', 'jeudi', '09h00 – 10h00'),
('seed_rindra_11', 'rindra', 'En ligne', 'jeudi', '19h00 – 20h00'),
('seed_rindra_12', 'rindra', 'En ligne', 'vendredi', '08h00 – 09h00'),
('seed_rindra_13', 'rindra', 'En ligne', 'vendredi', '09h00 – 10h00'),
('seed_rindra_14', 'rindra', 'En ligne', 'vendredi', '19h00 – 20h00'),
('seed_rindra_15', 'rindra', 'À domicile', 'lundi', '08h30 – 10h00'),
('seed_rindra_16', 'rindra', 'À domicile', 'lundi', '10h30 – 12h00'),
('seed_rindra_17', 'rindra', 'À domicile', 'mardi', '08h30 – 10h00'),
('seed_rindra_18', 'rindra', 'À domicile', 'mardi', '10h30 – 12h00'),
('seed_rindra_19', 'rindra', 'À domicile', 'jeudi', '08h30 – 10h00'),
('seed_rindra_20', 'rindra', 'À domicile', 'jeudi', '10h30 – 12h00'),
('seed_rindra_21', 'rindra', 'À domicile', 'vendredi', '08h30 – 10h00'),
('seed_rindra_22', 'rindra', 'À domicile', 'vendredi', '10h30 – 12h00'),
('seed_rindra_23', 'rindra', 'Intensive', 'lundi', '08h15 – 10h15'),
('seed_rindra_24', 'rindra', 'Intensive', 'mardi', '08h15 – 10h15'),
('seed_rindra_25', 'rindra', 'Intensive', 'jeudi', '08h15 – 10h15'),
('seed_rindra_26', 'rindra', 'Intensive', 'vendredi', '08h15 – 10h15'),
('seed_rindra_27', 'rindra', 'Entreprise', 'lundi', '08h30 – 11h00'),
('seed_rindra_28', 'rindra', 'Entreprise', 'mardi', '08h30 – 11h00'),
('seed_rindra_29', 'rindra', 'Entreprise', 'jeudi', '08h30 – 11h00'),
('seed_rindra_30', 'rindra', 'Entreprise', 'vendredi', '08h30 – 11h00'),
('seed_rindra_31', 'rindra', 'Group Class', 'mardi', '19h00 – 20h00'),
('seed_rindra_32', 'rindra', 'Group Class', 'jeudi', '19h00 – 20h00'),
('seed_rindra_33', 'rindra', 'Group Class', 'vendredi', '19h00 – 20h00');
