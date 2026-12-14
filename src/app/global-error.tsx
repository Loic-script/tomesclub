"use client";

import { useEffect } from "react";
import { reloadIfOldVersion } from "@/lib/page-recovery";

// Le dernier filet : même la coque de l'application a une erreur.
// Cette page remplace tout, sans nos styles : ils sont écrits ici.
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
    reloadIfOldVersion(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          textAlign: "center",
          color: "#fff",
          fontFamily: "system-ui, sans-serif",
          background: "linear-gradient(160deg,#1a1150,#45091f 45%,#7a082e)",
        }}
      >
        <title>Tomes Club</title>
        <main>
          <h1 style={{ margin: 0, fontSize: 24 }}>Tomes Club stopped</h1>
          <p style={{ margin: "12px 0 24px", opacity: 0.75 }}>Check your internet connection, then reload.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ minHeight: 44, padding: "0 28px", border: 0, borderRadius: 999, background: "#f7944a", color: "#2a1238", fontSize: 15, fontWeight: 800 }}
          >
            Reload
          </button>
        </main>
      </body>
    </html>
  );
}
