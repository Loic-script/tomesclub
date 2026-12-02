-- Le moyen de paiement (MVola ou Orange Money) pour les événements payants et les leçons
ALTER TABLE "event_response" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "course_purchase" ADD COLUMN "paymentMethod" TEXT;
