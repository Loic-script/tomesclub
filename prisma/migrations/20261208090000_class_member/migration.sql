-- « Student » devient « Class Member » (la valeur reste "student") : seulement après le paiement
-- confirmé d'un niveau de l'English course, plus pour le test de niveau ou les leçons gratuites.

-- Les Students sans leçon payée et confirmée redeviennent Members
UPDATE "profile" SET "role" = 'member'
WHERE "role" = 'student'
  AND "userId" NOT IN (SELECT "userId" FROM "course_purchase" WHERE "status" = 'paid');

-- Les Members qui ont déjà une leçon payée et confirmée deviennent Class Members
UPDATE "profile" SET "role" = 'student'
WHERE "role" = 'member'
  AND "userId" IN (SELECT "userId" FROM "course_purchase" WHERE "status" = 'paid');
