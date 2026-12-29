// Gestes d'interface communs aux parcours.
import { execFileSync } from "node:child_process";
import { expect, type Browser, type Page, type TestInfo } from "@playwright/test";
import { creerCompte, MOT_DE_PASSE, PREFIXE_E2E, unique, type Compte } from "./donnees";

export async function seConnecter(page: Page, compte: Compte): Promise<void> {
  await page.goto("/connexion");
  const formulaire = page.getByTestId("login-form");
  await formulaire.getByLabel("Adresse e-mail").fill(compte.email);
  await formulaire.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  const reponse = page.waitForResponse((r) => r.url().endsWith("/api/auth/login"));
  await formulaire.getByRole("button", { name: "Me connecter" }).click();
  expect((await reponse).status()).toBe(200);
  // Sans attendre la redirection, elle peut interrompre le `goto` suivant.
  await page.waitForURL(/\/mon-espace$/);
}

/** Onglet d'un compte modérateur neuf, dans son propre contexte navigateur. */
export async function pageModerateur(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await seConnecter(page, await creerCompte("MODERATEUR"));
  return page;
}

/** Petite vidéo de test (4 s, image et son) générée par FFmpeg. */
function genererVideo(fichier: string): void {
  execFileSync(
    process.env.FFMPEG_PATH || "ffmpeg",
    [
      "-y", "-loglevel", "error",
      "-f", "lavfi", "-i", "testsrc=size=320x240:rate=25",
      "-f", "lavfi", "-i", "sine=frequency=440",
      "-t", "4", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
      fichier,
    ],
    { stdio: "pipe" }
  );
}

/** Import réel par le formulaire, jusqu'à la fin du traitement par le worker. */
export async function importerVideo(page: Page, info: TestInfo): Promise<string> {
  const titre = `${PREFIXE_E2E}import ${unique()}`;
  const video = info.outputPath("video-e2e.mp4");
  genererVideo(video);

  await page.goto("/import");
  const formulaire = page.getByTestId("import-form");
  await formulaire.getByLabel("Fichier vidéo").setInputFiles(video);
  await formulaire.getByLabel("Titre").fill(titre);
  // La case native est masquée : on clique son libellé, comme un utilisateur.
  await formulaire.getByText(/^Je certifie/).click();
  await expect(formulaire.getByRole("checkbox")).toBeChecked();
  await formulaire.getByRole("button", { name: "Importer cette vidéo" }).click();
  await expect(page.getByRole("button", { name: "Importer une autre vidéo" })).toBeVisible({
    timeout: 60_000,
  });
  return titre;
}

export async function publierImport(page: Page, titre: string): Promise<void> {
  await page.goto("/admin/imports");
  await page.getByRole("article", { name: titre }).getByRole("button", { name: "Publier" }).click();
  await expect(page.getByRole("status")).toContainText("est publié dans la bibliothèque");
}
