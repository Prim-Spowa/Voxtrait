import { expect, test, type Page } from "@playwright/test";
import { importerVideo, pageModerateur, publierImport, seConnecter } from "./support/ui";
import { creerCompte, creerExtraitPublie, db } from "./support/donnees";
import { doubler, doublerEtPartager, partager } from "./support/doublage";

async function signaler(page: Page, adresse: string): Promise<void> {
  await page.goto(adresse);
  await page.getByRole("button", { name: "Signaler", exact: true }).click();
  const panneau = page.getByTestId("signaler-panel");
  await panneau.getByLabel("Motif").selectOption({ label: "Autre" });
  await panneau.getByRole("button", { name: "Envoyer le signalement" }).click();
  await expect(page.getByText("votre signalement a été transmis")).toBeVisible();
}

// Parcours cœur n°5 : doublage partagé → signalement anonyme → retrait par un
// modérateur → le lien public ne répond plus.
test("signalement anonyme puis retrait en modération", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);
  const moderateur = await pageModerateur(browser);
  await publierImport(moderateur, titre);
  const lien = await doublerEtPartager(page, titre);

  const anonyme = await (await browser.newContext()).newPage();
  await signaler(anonyme, lien);

  const jobId = new URL(lien).pathname.split("/").pop() as string;
  await moderateur.goto("/admin/moderation");
  const signalement = moderateur.getByRole("listitem").filter({ hasText: jobId });
  await signalement.getByRole("button", { name: "Retirer le contenu" }).click();
  await expect(signalement).toHaveCount(0);

  expect((await anonyme.goto(lien))?.status()).toBe(404);
});

// I2, P3 : A partage, B signale, le modérateur suspend → A est suspendu et
// déconnecté de fait, B n'est pas touché.
test("la suspension vise l'auteur du contenu, pas le signaleur", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  const auteur = await creerCompte("UTILISATEUR", "Auteur");
  const signaleur = await creerCompte("UTILISATEUR", "Signaleur");
  await seConnecter(page, auteur);
  const titre = await importerVideo(page, info);
  const moderateur = await pageModerateur(browser);
  await publierImport(moderateur, titre);
  const lien = await doublerEtPartager(page, titre);

  const pageSignaleur = await (await browser.newContext()).newPage();
  await seConnecter(pageSignaleur, signaleur);
  await signaler(pageSignaleur, lien);

  const jobId = new URL(lien).pathname.split("/").pop() as string;
  await moderateur.goto("/admin/moderation");
  const signalement = moderateur.getByRole("listitem").filter({ hasText: jobId });
  await expect(signalement).toContainText("Auteur du contenu : Auteur Testeur");
  await signalement.getByRole("button", { name: "Suspendre le compte" }).click();
  await signalement
    .getByRole("button", { name: "Confirmer la suspension de Auteur Testeur" })
    .click();
  await expect(signalement).toHaveCount(0);

  const statut = async (id: string) =>
    (await db.utilisateur.findUniqueOrThrow({ where: { id } })).statut;
  expect(await statut(auteur.id)).toBe("SUSPENDU");
  expect(await statut(signaleur.id)).toBe("ACTIF");

  // La session déjà ouverte de A est refusée dès la requête suivante.
  expect((await page.request.get("/api/favoris")).status()).toBe(401);
  await page.goto("/mon-espace");
  await expect(page).toHaveURL(/\/connexion/);
  await pageSignaleur.goto("/mon-espace");
  await expect(pageSignaleur.getByRole("heading", { name: "Bonjour Signaleur" })).toBeVisible();
});

// P2, M2 : signalement d'un extrait depuis sa page, par un visiteur.
test("signalement d'un extrait, visible en modération avec son aperçu", async ({ page, browser }) => {
  const extrait = await creerExtraitPublie();
  await signaler(page, `/extraits/${extrait.id}`);

  const moderateur = await pageModerateur(browser);
  await moderateur.goto("/admin/moderation");
  const signalement = moderateur.getByRole("listitem").filter({ hasText: extrait.titre });
  await expect(signalement).toContainText("un visiteur anonyme");
  // Aucun importeur : personne à suspendre, et surtout pas le signaleur.
  await expect(signalement.getByRole("button", { name: "Suspendre le compte" })).toBeDisabled();
  await signalement.getByRole("button", { name: "Voir l'aperçu" }).click();
  await expect(signalement.locator("iframe")).toHaveAttribute("src", extrait.urlSource);
});

// P1, C2 : après retrait d'un extrait, plus rien n'en est lisible par un visiteur.
test("extrait retiré : média, fiche, script et doublage partagé inaccessibles", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);
  const extrait = await db.extrait.findFirstOrThrow({ where: { titre } });

  const contexteVisiteur = await browser.newContext();
  const visiteur = await contexteVisiteur.newPage();
  const statut = async (url: string) => (await visiteur.request.get(url)).status();

  // En attente : le média n'est lisible que par l'importeur et la modération.
  expect(await statut(extrait.urlSource)).toBe(404);
  expect((await page.request.get(extrait.urlSource)).status()).toBe(200);

  const moderateur = await pageModerateur(browser);
  await publierImport(moderateur, titre);
  await doubler(page, titre);
  await page.getByRole("button", { name: "Sauvegarder dans mon espace" }).click();
  await expect(page.getByText("Doublage sauvegardé en privé.")).toBeVisible();
  const lien = await partager(page);
  const jobId = new URL(lien).pathname.split("/").pop() as string;

  const adresses = [
    extrait.urlSource,
    `/api/extraits/${extrait.id}`,
    `/api/extraits/${extrait.id}/script`,
    `/api/doublages/partages/${jobId}/fichier`,
    lien,
  ];
  for (const adresse of adresses) expect(await statut(adresse), adresse).toBe(200);

  await signaler(visiteur, `/extraits/${extrait.id}`);
  await moderateur.goto("/admin/moderation");
  const signalement = moderateur.getByRole("listitem").filter({ hasText: titre });
  await signalement.getByRole("button", { name: "Retirer le contenu" }).click();
  await expect(signalement).toHaveCount(0);

  for (const adresse of adresses) expect(await statut(adresse), adresse).toBe(404);
  // La modération garde l'accès au média pour revoir sa décision.
  expect((await moderateur.request.get(extrait.urlSource)).status()).toBe(200);

  await page.goto("/mon-espace/historique");
  const historique = page.getByTestId("historique-list");
  await expect(historique).toContainText("L'extrait d'origine a été retiré");
  await expect(historique.getByRole("button", { name: "Partager" })).toHaveCount(0);
  await expect(historique.getByRole("link", { name: "Doubler à nouveau" })).toHaveCount(0);
});
