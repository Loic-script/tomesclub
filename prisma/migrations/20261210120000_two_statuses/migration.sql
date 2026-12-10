-- Deux statuts séparés :
--  - l'abonnement (Member / Class Member / Pro Member) est dans "plan" (avec "ticketsPlanUntil") ;
--  - "role" ne garde que le rôle donné par l'admin : leader | teacher (Coach) | member (aucun).
-- Les anciennes valeurs "student" (Class Member) et "pro" de "role" redeviennent "member".
UPDATE "profile" SET "role" = 'member' WHERE "role" IN ('student', 'pro');
