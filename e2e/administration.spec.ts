import { expect, test, type Page } from "@playwright/test";
import { creerCompte, creerExtraitPublie, db, MOT_DE_PASSE, unique } from "./support/donnees";
import { seConnecter } from "./support/ui";

// Administration : accueil selon le rôle, navigation, comptes, journal, refus.

const navigation = (page: Page) => page.getByRole("navigation", { name: "Navigation d'administration" });
const tuile = (page: Page, nom: RegExp) => page.locator(".adm-tuiles").getByRole("link", { name: nom });
const COMMUNES = ["Accueil", "Signalements", "Demandes de retrait", "Imports", "Journal"];

// Chaque page est compilée à la première visite en développement.
test.describe.configure({ timeout: 180_000 });

test("visiteur : /admin renvoie à la connexion puis revient", async ({ page }) => {
  const compte = await creerCompte("MODERATEUR");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/connexion\?next=%2Fadmin$/);
  const formulaire = page.getByTestId("login-form");
  await formulaire.getByLabel("Adresse e-mail").fill(compte.email);
  await formulaire.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await formulaire.getByRole("button", { name: "Me connecter" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { level: 1, name: "Administration" })).toBeVisible();
});

test("modérateur : compteurs, navigation sans les sections réservées, refus", async ({ page }) => {
  await seConnecter(page, await creerCompte("MODERATEUR"));
  await page.getByRole("region", { name: "Administration" }).getByRole("link", { name: "Demandes de retrait" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Demandes de retrait (ayants droit)" })).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("RETRAIT_AYANT_DROIT");

  await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Administration" }).click();
  await expect(navigation(page).getByRole("link")).toHaveText(COMMUNES);
  const attendu = {
    Signalements: await db.signalement.count({ where: { statut: "EN_ATTENTE" } }),
    "Demandes de retrait": await db.demandeRetrait.count({ where: { statut: "EN_ATTENTE" } }),
    "Imports à valider": await db.extrait.count({ where: { statut: "EN_ATTENTE" } }),
  };
  for (const [titre, n] of Object.entries(attendu)) {
    await expect(tuile(page, new RegExp(`^${titre}`))).toContainText(`${n} en attente`);
  }
  await expect(tuile(page, /^(Extraits|Comptes)/)).toHaveCount(0);

  // Au clavier : l'entrée « Journal » s'ouvre avec Entrée et devient la page courante.
  await navigation(page).getByRole("link", { name: "Imports" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/journal$/);
  await expect(navigation(page).locator('[aria-current="page"]')).toHaveText("Journal");

  await page.goto("/admin/comptes");
  await expect(page.getByRole("heading", { level: 1, name: "Accès refusé" })).toBeVisible();
  expect((await page.request.get("/api/admin/comptes")).status()).toBe(403);
});

test("administrateur : parcourt, suspend puis réactive un membre, journal", async ({ page, browser }) => {
  const prenom = `Cible${unique()}`;
  const membre = await creerCompte("UTILISATEUR", prenom);
  const autreAdmin = await creerCompte("ADMIN", `Autre${unique()}`);
  const admin = await creerCompte("ADMIN", "Gestion");

  const pageMembre = await (await browser.newContext()).newPage();
  await seConnecter(pageMembre, membre);
  await seConnecter(page, admin);

  await page.goto("/admin");
  await expect(navigation(page).getByRole("link")).toHaveText([...COMMUNES, "Extraits", "Comptes"]);
  for (const entree of [...COMMUNES, "Extraits", "Comptes"]) {
    await navigation(page).getByRole("link", { name: entree, exact: true }).click();
    await expect(navigation(page).locator('[aria-current="page"]')).toHaveText(entree);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  const rechercher = async (texte: string) => {
    // Le formulaire n'est utilisable qu'une fois la page hydratée.
    await expect(page.getByRole("button", { name: "Rechercher", exact: true })).toBeEnabled();
    await page.getByLabel(/Rechercher/).fill(texte);
    await page.getByLabel(/Rechercher/).press("Enter");
  };
  const cartes = page.getByRole("region", { name: "Liste des comptes" }).getByRole("listitem");
  await rechercher(`${prenom} testeur`);
  await expect(cartes).toHaveCount(1);
  await cartes.getByRole("button", { name: /^Suspendre/ }).click();
  const dialogue = page.getByRole("dialog");
  await dialogue.getByLabel(/Motif/).fill("Essai de suspension");
  await dialogue.getByRole("button", { name: "Confirmer la suspension" }).click();
  await expect(page.getByRole("status")).toContainText("est suspendu");
  expect((await pageMembre.request.get("/api/favoris")).status()).toBe(401);

  await page.getByLabel("Statut").selectOption("SUSPENDU");
  await expect(cartes).toHaveCount(1);
  await cartes.getByRole("button", { name: /^Réactiver/ }).click();
  await expect(page.getByRole("status")).toContainText("est réactivé");
  await expect(page.getByText("Aucun compte ne correspond.")).toBeVisible();
  await seConnecter(pageMembre, membre);

  // Ni son propre compte ni un autre administrateur.
  await page.getByLabel("Statut").selectOption("");
  for (const compte of [admin, autreAdmin]) {
    await rechercher(compte.email);
    await expect(cartes).toHaveCount(1);
    await expect(cartes.getByRole("button")).toHaveCount(0);
    const res = await page.request.patch(`/api/admin/comptes/${compte.id}`, { data: { action: "SUSPENDRE" } });
    expect(res.status()).toBe(409);
  }

  await page.goto("/admin/journal");
  const decisions = page.getByRole("region", { name: "Décisions" }).getByRole("listitem").filter({ hasText: prenom });
  await expect(decisions.filter({ hasText: "Compte suspendu" })).toContainText("par Gestion Testeur");
  await expect(decisions.filter({ hasText: "Compte suspendu" })).toContainText("Essai de suspension");
  await expect(decisions.filter({ hasText: "Compte réactivé" })).toHaveCount(1);
  await expect(page.getByRole("main")).not.toContainText(/SUSPENSION_COMPTE|REACTIVATION_COMPTE|CHANGEMENT_ROLE|MODERATEUR/);
});

test("modérateur : ne peut pas suspendre un administrateur depuis un signalement", async ({ page }) => {
  const admin = await creerCompte("ADMIN", "Intouchable");
  const extrait = await creerExtraitPublie();
  await db.extrait.update({ where: { id: extrait.id }, data: { importeParId: admin.id } });
  await db.signalement.create({ data: { contenuType: "EXTRAIT", contenuId: extrait.id, motif: "Autre" } });
  await seConnecter(page, await creerCompte("MODERATEUR"));
  await page.goto("/admin/moderation");
  const signalement = page.getByRole("listitem").filter({ hasText: extrait.titre });
  await signalement.getByRole("button", { name: "Suspendre le compte" }).click();
  await signalement.getByRole("button", { name: /^Confirmer la suspension/ }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(signalement).toHaveCount(1);
  expect((await db.utilisateur.findUniqueOrThrow({ where: { id: admin.id } })).statut).toBe("ACTIF");
});

test("membre : accès refusé partout, aucun lien dans la barre", async ({ page }) => {
  await seConnecter(page, await creerCompte());
  await expect(page.getByRole("link", { name: "Administration" })).toHaveCount(0);
  for (const chemin of ["/admin", "/admin/journal", "/admin/comptes", "/admin/moderation", "/admin/demandes-retrait"]) {
    await page.goto(chemin);
    await expect(page.getByRole("heading", { level: 1, name: "Accès refusé" })).toBeVisible();
    await expect(navigation(page)).toHaveCount(0);
  }
  expect((await page.request.get("/api/admin/comptes")).status()).toBe(403);
});
