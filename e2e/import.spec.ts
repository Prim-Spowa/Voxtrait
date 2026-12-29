import { expect, test } from "@playwright/test";
import { creerCompte } from "./support/donnees";
import { importerVideo, pageModerateur, publierImport, seConnecter } from "./support/ui";

// Parcours cœur n°3 : import avec certification des droits → compression par le
// worker → validation par un modérateur → vidéo visible dans la bibliothèque.
test("import, validation par un modérateur, publication", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);

  // Tant que personne n'a validé, la vidéo n'est pas publique.
  await page.goto("/bibliotheque");
  await page.getByRole("searchbox").fill(titre);
  await expect(page.getByRole("link", { name: titre })).toHaveCount(0);

  await publierImport(await pageModerateur(browser), titre);

  await page.reload();
  await page.getByRole("searchbox").fill(titre);
  await expect(page.getByTestId("extraits-grid").getByRole("link", { name: titre })).toBeVisible();
});
