import { expect, test } from "@playwright/test";
import { importerVideo, pageModerateur, publierImport, seConnecter } from "./support/ui";
import { creerCompte } from "./support/donnees";
import { doublerEtPartager } from "./support/doublage";

// Parcours cœur n°5 : doublage partagé → signalement anonyme → retrait par un
// modérateur → le lien public ne répond plus. Le seul bouton « Signaler » de
// l'application est sur la page d'un doublage partagé.
test("signalement anonyme puis retrait en modération", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);
  const moderateur = await pageModerateur(browser);
  await publierImport(moderateur, titre);
  const lien = await doublerEtPartager(page, titre);

  const anonyme = await (await browser.newContext()).newPage();
  await anonyme.goto(lien);
  await anonyme.getByRole("button", { name: "Signaler" }).click();
  const panneau = anonyme.getByTestId("signaler-panel");
  await panneau.getByLabel("Motif").selectOption({ label: "Autre" });
  await panneau.getByRole("button", { name: "Envoyer le signalement" }).click();
  await expect(anonyme.getByText("votre signalement a été transmis")).toBeVisible();

  const jobId = new URL(lien).pathname.split("/").pop() as string;
  await moderateur.goto("/admin/moderation");
  const signalement = moderateur.getByRole("listitem").filter({ hasText: jobId });
  await signalement.getByRole("button", { name: "Retirer le contenu" }).click();
  await expect(signalement).toHaveCount(0);

  expect((await anonyme.goto(lien))?.status()).toBe(404);
});
