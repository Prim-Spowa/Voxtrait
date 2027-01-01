// M5 — téléphone (360 et 390 px) : rien ne dépasse, les commandes restent
// utilisables au doigt.
import { expect, test, type Page } from "@playwright/test";
import { creerCompte, creerExtraitPublie, db } from "./support/donnees";
import { seConnecter } from "./support/ui";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 740 } });

const LARGEURS = [360, 390];
// Chaque page est compilée à la première visite en développement.
test.describe.configure({ timeout: 180_000 });

/** Pages dont le contenu est plus large que l'écran, avec la largeur mesurée. */
async function debordements(page: Page, chemins: string[]): Promise<string[]> {
  const fautifs: string[] = [];
  for (const largeur of LARGEURS) {
    await page.setViewportSize({ width: largeur, height: 740 });
    for (const chemin of chemins) {
      await page.goto(chemin);
      // Pas de `networkidle` : un lecteur intégré ne l'atteint jamais.
      await expect(page.getByRole("heading").first()).toBeVisible();
      await expect(page.getByText(/^Chargement/)).toHaveCount(0);
      await page.waitForTimeout(500);
      const mesuree = await page.evaluate(() => document.documentElement.scrollWidth);
      if (mesuree > largeur) fautifs.push(`${chemin} : ${mesuree} px pour ${largeur}`);
    }
  }
  return fautifs;
}

test("visiteur : aucune page ne dépasse de l'écran", async ({ page }) => {
  const extrait = await creerExtraitPublie();
  expect(
    await debordements(page, [
      "/bibliotheque",
      `/extraits/${extrait.id}`,
      "/connexion",
      "/inscription",
      "/cgu",
      "/demande-retrait",
      "/page-inexistante",
    ])
  ).toEqual([]);
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeInViewport({ ratio: 1 });
});

test("membre au nom long : aucune page ne dépasse de l'écran", async ({ page }) => {
  const compte = await creerCompte("UTILISATEUR", "Marie-Charlotte-Alexandrine");
  await seConnecter(page, compte);
  const extrait = await creerExtraitPublie();
  await db.favori.create({ data: { utilisateurId: compte.id, extraitId: extrait.id } });
  expect(
    await debordements(page, [
      "/bibliotheque",
      `/extraits/${extrait.id}`,
      "/mon-espace",
      "/mon-espace/favoris",
      "/mon-espace/historique",
      "/import",
    ])
  ).toEqual([]);
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeInViewport({ ratio: 1 });
});

test("modérateur : les pages d'administration ne dépassent pas", async ({ page }) => {
  await seConnecter(page, await creerCompte("MODERATEUR"));
  const extrait = await creerExtraitPublie();
  expect(
    await debordements(page, [
      "/admin",
      "/admin/journal",
      "/admin/moderation",
      "/admin/imports",
      "/admin/demandes-retrait",
      "/admin/extraits",
      `/admin/scripts/${extrait.id}`,
    ])
  ).toEqual([]);
});

test("page d'extrait : script sous la scène, commandes lisibles et assez grandes", async ({
  page,
}) => {
  await seConnecter(page, await creerCompte());
  const extrait = await creerExtraitPublie();
  await page.goto(`/extraits/${extrait.id}`);

  const boite = async (cible: ReturnType<Page["locator"]>) => {
    await expect(cible).toBeVisible();
    return (await cible.boundingBox())!;
  };
  const titre = await boite(page.getByRole("heading", { level: 1 }));
  const exportDoublage = await boite(page.getByTestId("doublage-export"));
  const script = await boite(page.getByRole("heading", { name: "Le script" }));
  expect(titre.width).toBeGreaterThan(280);
  expect(script.y).toBeGreaterThan(exportDoublage.y + exportDoublage.height);
  expect((await boite(page.getByTestId("voice-recorder"))).width).toBeGreaterThan(280);
  const micro = await boite(page.getByRole("button", { name: "Activer le micro" }));
  expect(micro.x).toBeGreaterThanOrEqual(0);
  expect(micro.x + micro.width).toBeLessThanOrEqual(360);
  expect(micro.width).toBeGreaterThan(150);

  const cibles = [
    ["favori", page.getByRole("button", { name: /favoris/ }), 44],
    ["lien de pied de page", page.locator("footer a").first(), 44],
    ["mode scène (libellé cliquable)", page.locator("label:has([role=switch])"), 44],
    ["mode scène (interrupteur)", page.getByRole("switch", { name: "Mode scène" }), 24],
  ] as const;
  for (const [nom, cible, minimum] of cibles) {
    const { width, height } = await boite(cible);
    expect(Math.min(width, height), nom).toBeGreaterThanOrEqual(minimum);
  }
});

test("administration : ni le catalogue ni une longue adresse ne débordent", async ({ page }) => {
  await creerExtraitPublie();
  // Demande d'avant la normalisation : l'adresse est enregistrée telle quelle.
  const { id } = await db.demandeRetrait.create({
    data: {
      contenuType: "EXTRAIT",
      contenuId: `https://voxtrait.example/extraits/${"a".repeat(120)}?source=${"b".repeat(80)}`,
      oeuvre: "c".repeat(100),
      demandeurNom: "Ayant Droit",
      demandeurEmail: `${"d".repeat(60)}@example.test`,
      motif: "e".repeat(100),
      declarationBonneFoi: true,
    },
  });
  await seConnecter(page, await creerCompte("ADMIN"));
  try {
    expect(await debordements(page, ["/admin", "/admin/comptes", "/admin/extraits", "/admin/demandes-retrait"])).toEqual([]);
  } finally {
    // Le rapport des délais (retrait.spec) compte les demandes.
    await db.demandeRetrait.delete({ where: { id } });
  }
});
