import { expect, test } from "@playwright/test";
import { creerExtraitPublie, db } from "./support/donnees";
import { pageModerateur } from "./support/ui";

// Parcours cœur n°6 : demande de retrait d'un ayant droit → traitement par un
// modérateur → rapport des délais.
test("demande de retrait puis rapport des délais", async ({ page, browser }) => {
  const extrait = await creerExtraitPublie();

  await page.goto(`/demande-retrait?type=EXTRAIT&id=${extrait.id}`);
  await page.getByLabel("Identifiant / URL du contenu visé").fill(extrait.id);
  await page.getByLabel(/Œuvre concernée/).fill("Film de test");
  await page.getByLabel("Votre nom").fill("Ayant Droit");
  await page.getByLabel("Email de contact").fill("ayant.droit@example.test");
  await page.getByLabel(/Exposé de la demande/).fill("Je détiens les droits de cette œuvre.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Envoyer la demande de retrait" }).click();
  await expect(page.getByText("Votre demande a bien été reçue")).toBeVisible();

  const moderateur = await pageModerateur(browser);
  await moderateur.goto("/admin/demandes-retrait");
  const demande = moderateur.getByRole("listitem").filter({ hasText: extrait.id });
  await demande.getByRole("button", { name: "Retirer le contenu" }).click();
  await expect(moderateur.getByText("Contenu retiré et demande close.")).toBeVisible();

  // Le nettoyage initial vide les demandes : les compteurs sont donc exacts.
  const rapport = moderateur.getByTestId("rapport-delais");
  await expect(rapport).toContainText("1 demande · 0 en attente · 1 traitée · 0 rejetée");
  await expect(rapport).toContainText("1 dans les délais, 0 hors délai");

  await expect
    .poll(async () => (await db.extrait.findUnique({ where: { id: extrait.id } }))?.statut)
    .toBe("RETRAIT_AYANT_DROIT");
  await page.goto(`/bibliotheque`);
  await page.getByRole("searchbox").fill(extrait.titre);
  await expect(page.getByRole("link", { name: extrait.titre })).toHaveCount(0);
});

// N1 : l'ayant droit colle l'adresse de la page au lieu de l'identifiant.
test("demande saisie avec une adresse : le contenu est bien retiré", async ({ page, browser, baseURL }) => {
  const extrait = await creerExtraitPublie();
  const saisie = page.getByLabel("Identifiant / URL du contenu visé");
  const envoyer = page.getByRole("button", { name: "Envoyer la demande de retrait" });

  await page.goto("/demande-retrait");
  await saisie.fill("https://www.youtube.com/watch?v=aqz-KE-bpKQ");
  await page.getByLabel(/Œuvre concernée/).fill("Film de test");
  await page.getByLabel("Votre nom").fill("Ayant Droit");
  await page.getByLabel("Email de contact").fill("ayant.droit@example.test");
  await page.getByLabel(/Exposé de la demande/).fill("Je détiens les droits de cette œuvre.");
  await page.getByRole("checkbox").check();
  await envoyer.click();
  await expect(page.getByRole("alert").filter({ hasText: "Adresse non reconnue" })).toBeVisible();

  await saisie.fill(`${baseURL}/extraits/${extrait.id}/?utm_source=courriel#script`);
  await envoyer.click();
  await expect(page.getByText("Votre demande a bien été reçue")).toBeVisible();

  const moderateur = await pageModerateur(browser);
  await moderateur.goto("/admin/demandes-retrait");
  const demande = moderateur.getByRole("listitem").filter({ hasText: extrait.id });
  await demande.getByRole("button", { name: "Retirer le contenu" }).click();
  await expect(moderateur.getByText("Contenu retiré et demande close.")).toBeVisible();
  expect((await page.request.get(`/api/extraits/${extrait.id}`)).status()).toBe(404);
});

