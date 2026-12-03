// Les pages du site misterrindra.mg appellent l'application (réservations, candidatures des coachs).
// Seul le site (et les tests en local) peut appeler : les autres sites sont refusés par le navigateur.

const SITE_ORIGINS = [
  "https://misterrindra.mg",
  "https://www.misterrindra.mg",
  ...(process.env.SITE_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
];

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  // En local, la page du site peut aussi être ouverte directement depuis le disque (file://, origine "null")
  const localFile = origin === "null" && process.env.NODE_ENV !== "production";
  const allowed = origin && (SITE_ORIGINS.includes(origin) || localFile || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    Vary: "Origin",
    "Cache-Control": "no-store",
    ...(allowed ? { "Access-Control-Allow-Origin": origin } : {}),
  };
}

/** Réponse JSON avec les en-têtes CORS du site. */
export function siteReply(request: Request, body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders(request) });
}

/** Réponse à la question préalable du navigateur (OPTIONS). */
export function sitePreflight(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders(request),
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}
