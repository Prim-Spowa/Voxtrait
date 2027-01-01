"use client";

import { useEffect, useState } from "react";

/** `false` au rendu serveur, `true` une fois la page interactive. */
export function useHydrate(): boolean {
  const [pret, setPret] = useState(false);
  useEffect(() => setPret(true), []);
  return pret;
}
