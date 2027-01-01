"use client";

import { PageIndisponible } from "@/components/ui/PageIndisponible";
import "@/styles/globals.css";
import "@/styles/ui.css";

/** Erreur du gabarit racine : remplace toute la page, `<html>` compris. */
export default function ErreurGlobale() {
  return (
    <html lang="fr">
      <body>
        <PageIndisponible onReessayer={() => window.location.reload()} />
      </body>
    </html>
  );
}
