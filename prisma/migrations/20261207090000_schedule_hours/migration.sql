-- Une seule disponibilité par coach, pour toutes les formules : des heures (08h00 – 09h00 … 19h00 – 20h00),
-- rangées avec la formule "hours". Chaque case déjà ouverte (toutes formules) devient les heures qu'elle touche.
INSERT INTO "schedule_slot" ("id", "coachId", "format", "day", "time")
SELECT DISTINCT
  'hours_' || substr(md5(s."coachId" || '|' || s."day" || '|' || g.hr::text), 1, 20),
  s."coachId",
  'hours',
  s."day",
  lpad(g.hr::text, 2, '0') || 'h00 – ' || lpad((g.hr + 1)::text, 2, '0') || 'h00'
FROM "schedule_slot" s
CROSS JOIN generate_series(8, 19) AS g(hr)
WHERE s."format" <> 'hours'
  AND g.hr * 60 < substring(s."time", 9, 2)::int * 60 + substring(s."time", 12, 2)::int
  AND (g.hr + 1) * 60 > substring(s."time", 1, 2)::int * 60 + substring(s."time", 4, 2)::int
ON CONFLICT DO NOTHING;

DELETE FROM "schedule_slot" WHERE "format" <> 'hours';
