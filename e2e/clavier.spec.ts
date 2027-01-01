// M5 — clavier seul : le focus se voit et ne retombe jamais sur la page après
// une action.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { creerCompte, creerExtraitPublie } from "./support/donnees";
import { importerVideo, pageModerateur, seConnecter } from "./support/ui";

/** Active une commande comme au clavier : focus puis Entrée. */
async function entree(page: Page, cible: Locator) {
  await cible.focus();
  await page.keyboard.press("Enter");
}

const focusPerdu = (page: Page) =>
  page.evaluate(() => !document.activeElement || document.activeElement === document.body);

async function focusGarde(page: Page, apres: string) {
  await expect.poll(() => focusPerdu(page), { message: `focus perdu après ${apres}` }).toBe(false);
}

/** Vrai contour (un halo en ombre portée est écrasé par les styles des boutons). */
async function focusVisible(cible: Locator, nom: string) {
  await cible.focus();
  const contour = await cible.evaluate((el) => {
    const s = getComputedStyle(el);
    return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
  });
  expect(contour, `pas d'indicateur de focus : ${nom}`).toBe(true);
}

test("indicateur de focus et lien d'évitement", async ({ page }) => {
  await seConnecter(page, await creerCompte());
  const extrait = await creerExtraitPublie();
  await page.goto(`/extraits/${extrait.id}`);
  const favori = page.getByRole("button", { name: "Ajouter aux favoris" });
  await expect(favori).toBeVisible();

  await page.keyboard.press("Tab");
  const evitement = page.getByRole("link", { name: "Aller au contenu" });
  await expect(evitement).toBeFocused();
  await expect(evitement).toBeInViewport();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Bibliothèque" })).toBeFocused();

  for (const [nom, cible] of Object.entries({
    Importer: page.getByRole("button", { name: "Importer" }),
    "Se déconnecter": page.getByRole("button", { name: "Se déconnecter" }),
    Bibliothèque: page.getByRole("button", { name: "Bibliothèque" }),
    Signaler: page.getByRole("button", { name: "Signaler", exact: true }),
    favori,
  })) {
    await page.keyboard.press("Shift"); // modalité clavier
    await focusVisible(cible, nom);
  }
});

test("favori et signalement : focus conservé, Échap ferme le panneau", async ({ page }) => {
  await seConnecter(page, await creerCompte());
  const extrait = await creerExtraitPublie();
  await page.goto(`/extraits/${extrait.id}`);

  await entree(page, page.getByRole("button", { name: "Ajouter aux favoris" }));
  const retirer = page.getByRole("button", { name: "Retirer des favoris" });
  await expect(retirer).toBeEnabled();
  await expect(retirer).toBeFocused();

  const signaler = page.getByRole("button", { name: "Signaler", exact: true });
  await entree(page, signaler);
  await expect(page.getByLabel("Motif")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("signaler-panel")).toBeHidden();
  await expect(signaler).toBeFocused();

  await page.keyboard.press("Enter");
  await page.getByLabel("Motif").selectOption({ index: 1 });
  await entree(page, page.getByRole("button", { name: "Envoyer le signalement" }));
  await expect(page.getByText("votre signalement a été transmis")).toBeFocused();

  await page.goto("/mon-espace/favoris");
  await entree(page, page.getByRole("button", { name: "Retirer des favoris" }));
  await expect(page.getByRole("button", { name: "Retirer des favoris" })).toHaveCount(0);
  await focusGarde(page, "le retrait d'un favori");

  await page.context().clearCookies();
  await seConnecter(page, await creerCompte("MODERATEUR"));
  await page.goto("/admin/moderation");
  const rejeter = page.getByRole("button", { name: "Rejeter" });
  await expect(rejeter.first()).toBeVisible();
  await focusVisible(rejeter.first(), "Rejeter");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toBeFocused();
});

test("case des CGU : contour visible", async ({ page }) => {
  await page.goto("/inscription");
  const caseCgu = page.getByRole("checkbox");
  await expect(caseCgu).toBeEnabled();
  await page.keyboard.press("Shift");
  await caseCgu.focus();
  await expect(caseCgu.locator("+ span")).toHaveCSS("outline-style", "solid");
});

test("import, publication, enregistrement, export et partage", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  await seConnecter(page, await creerCompte());
  const titre = await importerVideo(page, info);
  await focusGarde(page, "la fin de l'import");

  const moderateur = await pageModerateur(browser);
  await moderateur.goto("/admin/imports");
  await entree(
    moderateur,
    moderateur.getByRole("article", { name: titre }).getByRole("button", { name: "Publier" })
  );
  await expect(moderateur.getByRole("status")).toContainText("est publié");
  await focusGarde(moderateur, "Publier");
  await moderateur.context().close();

  await page.goto("/bibliotheque");
  await page.getByRole("link", { name: titre }).click();

  await entree(page, page.getByRole("button", { name: "Activer le micro" }));
  const demarrer = page.getByRole("button", { name: "Démarrer l'enregistrement" });
  await expect(demarrer).toBeFocused();
  await page.keyboard.press("Enter");
  const arreter = page.getByRole("button", { name: "Arrêter l'enregistrement" });
  await expect(arreter).toBeFocused();
  // L'annonce aux lecteurs d'écran ne contient pas le chronomètre.
  await expect(page.getByTestId("annonce-enregistrement")).toHaveText("Enregistrement en cours.");
  await page.waitForTimeout(1500);
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Enregistrement terminé/)).toBeFocused();

  await entree(page, page.getByRole("button", { name: /Générer et télécharger/ }));
  await expect(page.getByText(/Votre doublage est prêt/)).toBeFocused({ timeout: 60_000 });

  await entree(page, page.getByRole("button", { name: "Partager ce doublage" }));
  await expect(page.getByText(/Lien public de partage/)).toBeVisible();
  await focusGarde(page, "Partager");
});

test.describe("avant l'hydratation", () => {
  test.use({ javaScriptEnabled: false });

  test("connexion et inscription : l'envoi est désactivé, pas sans effet", async ({ page }) => {
    await page.goto("/connexion");
    await expect(page.getByRole("button", { name: "Me connecter" })).toBeDisabled();
    await page.goto("/inscription");
    await expect(page.getByTestId("register-form").locator('button[type="submit"]')).toBeDisabled();
  });
});
