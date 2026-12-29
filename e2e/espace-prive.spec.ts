import { expect, test } from "@playwright/test";
import Redis from "ioredis";
import { creerCompte, creerExtraitPublie, db } from "./support/donnees";
import { doubler, partager } from "./support/doublage";
import { importerVideo, pageModerateur, publierImport, seConnecter } from "./support/ui";

// Parcours cœur n°4 : favoris et historique de l'espace privé.
test("favoris : accès à l'extrait, contenu retiré inerte", async ({ page }) => {
  const compte = await creerCompte();
  const [visible, retire] = [await creerExtraitPublie(), await creerExtraitPublie()];
  await seConnecter(page, compte);

  for (const extrait of [visible, retire]) {
    await page.goto(`/extraits/${extrait.id}`);
    await page.getByRole("button", { name: "Ajouter aux favoris" }).click();
    await expect(page.getByRole("button", { name: "Retirer des favoris" })).toBeVisible();
    await expect.poll(() => db.favori.count({ where: { extraitId: extrait.id } })).toBe(1);
  }
  await db.extrait.update({ where: { id: retire.id }, data: { statut: "RETRAIT_MODERATION" } });

  await page.goto("/mon-espace/favoris");
  const grille = page.getByTestId("favoris-grid");
  await expect(grille.getByText("Contenu retiré")).toBeVisible();
  await expect(grille.getByRole("link", { name: retire.titre })).toHaveCount(0);
  await grille.getByRole("link", { name: visible.titre }).click();
  await expect(page).toHaveURL(new RegExp(`/extraits/${visible.id}$`));
});

test("doublage sauvegardé et partagé : relisible après disparition du job", async ({
  page,
  browser,
}, info) => {
  test.setTimeout(180_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);
  await publierImport(await pageModerateur(browser), titre);

  await doubler(page, titre);
  await page.getByRole("button", { name: "Sauvegarder dans mon espace" }).click();
  await expect(page.getByText("Doublage sauvegardé en privé.")).toBeVisible();
  const lien = await partager(page);

  // Équivaut à l'expiration du job : sa clé disparaît de Redis.
  const redis = new Redis(process.env.REDIS_URL as string);
  const jobId = lien.split("/").pop() as string;
  const cles = (await redis.keys(`*${jobId}*`)).filter((cle) => !cle.startsWith("bull:"));
  expect(cles.length).toBeGreaterThan(0);
  await redis.del(...cles);
  await redis.quit();

  await page.goto("/mon-espace/historique");
  const historique = page.getByTestId("historique-list");
  await expect(historique.getByRole("link", { name: "Doubler à nouveau" })).toHaveAttribute(
    "href",
    /\/extraits\//
  );
  const telechargement = await historique
    .getByRole("link", { name: "Télécharger" })
    .getAttribute("href");
  expect(telechargement).toMatch(/^\/api\/doublages\/sauvegardes\/[^/]+\/fichier\?telecharger=1$/);
  expect((await page.request.get(telechargement as string)).status()).toBe(200);

  const anonyme = await (await browser.newContext()).newPage();
  expect((await anonyme.goto(lien))?.status()).toBe(200);
  const source = await anonyme.locator("video source").first().getAttribute("src");
  expect((await anonyme.request.get(source as string)).status()).toBe(200);
});
