"use client";

import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { PageIndisponible } from "@/components/ui/PageIndisponible";

/** Erreur de rendu d'une page (base ou service coupé, par exemple). */
export default function ErreurPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  // `reset` seul réafficherait le rendu serveur en échec : on le redemande.
  function reessayer() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return <PageIndisponible onReessayer={reessayer} />;
}
