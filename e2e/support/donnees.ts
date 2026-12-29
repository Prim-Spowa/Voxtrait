// Préparation des données : comptes et extraits écrits dans la base de test.
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { CGU_VERSION } from "../../src/lib/cgu";
import { createScryptPasswordHasher } from "../../src/lib/password";

export const PREFIXE_E2E = "E2E ";
export const DOMAINE_E2E = "@e2e.test";
export const MOT_DE_PASSE = "Doublage-E2E-2026!";

export const db = new PrismaClient();

let compteur = 0;
/** Suffixe unique, y compris entre une exécution et sa relance. */
export const unique = () => `${Date.now()}-${compteur++}`;

export interface Compte {
  id: string;
  email: string;
}

export async function creerCompte(
  role: "UTILISATEUR" | "MODERATEUR" | "ADMIN" = "UTILISATEUR",
  prenom = role === "MODERATEUR" ? "Modérateur" : "Membre"
): Promise<Compte> {
  const compte = await db.utilisateur.create({
    data: {
      email: `${role.toLowerCase()}-${unique()}${DOMAINE_E2E}`,
      motDePasseHash: await createScryptPasswordHasher().hash(MOT_DE_PASSE),
      nom: "Testeur",
      prenom,
      age: 30,
      cguAccepteesLe: new Date(),
      cguVersionAcceptee: CGU_VERSION,
    },
    select: { id: true, email: true },
  });
  // La promotion passe par la vraie commande, contre la base de test.
  if (role !== "UTILISATEUR") {
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/adminRole.ts", compte.email, role],
      { stdio: "pipe" }
    );
  }
  return compte;
}

/** Extrait déjà publié, pour les parcours qui ne testent pas l'import. */
export async function creerExtraitPublie() {
  return db.extrait.create({
    data: {
      titre: `${PREFIXE_E2E}extrait ${unique()}`,
      origine: "FR",
      type: "FILM",
      source: "EMBED",
      urlSource: "https://www.youtube.com/embed/aqz-KE-bpKQ",
      statut: "VALIDE",
    },
  });
}
