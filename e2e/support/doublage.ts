// Enregistrement de la voix (micro factice de Chromium, cf. playwright.config)
// puis mixage réel par le worker.
import { expect, type Page } from "@playwright/test";

export async function doubler(page: Page, titre: string): Promise<void> {
  await page.goto("/bibliotheque");
  await page.getByRole("searchbox").fill(titre);
  await page.getByTestId("extraits-grid").getByRole("link", { name: titre }).click();
  await page.getByRole("button", { name: "Activer le micro" }).click();
  await page.getByRole("button", { name: "Démarrer l'enregistrement" }).click();
  // Le temps d'enregistrer une seconde de voix.
  await expect(page.getByTestId("recording-indicator")).toContainText("0:02");
  await page.getByRole("button", { name: "Arrêter l'enregistrement" }).click();
  await page.getByRole("button", { name: "Générer et télécharger le doublage" }).click();
  await expect(page.getByText("Votre doublage est prêt.")).toBeVisible({ timeout: 60_000 });
}

/** Renvoie le chemin public `/doublage/:id`. */
export async function partager(page: Page): Promise<string> {
  const reponse = page.waitForResponse((r) => r.url().endsWith("/partage"));
  await page.getByRole("button", { name: "Partager ce doublage" }).click();
  const corps = (await (await reponse).json()) as { job: { id: string } };
  return new URL(`/doublage/${corps.job.id}`, page.url()).toString();
}

export async function doublerEtPartager(page: Page, titre: string): Promise<string> {
  await doubler(page, titre);
  return partager(page);
}
