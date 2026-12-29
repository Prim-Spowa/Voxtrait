/**
 * Commande de changement de rôle — ST 13.1. Usage : voir `adminRoleCommande.ts`.
 *
 * Utilise la base de `DATABASE_URL` (chargée depuis `.env` par `loadEnv`, sans
 * écraser une variable déjà posée dans le shell). Code de sortie : 0 si succès
 * ou rôle déjà attribué, 1 sinon.
 */

import "./loadEnv";
import { prisma } from "@/lib/prisma";
import type { CompteRole } from "@/lib/adminRole";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";
import { executer, lireArguments } from "./adminRoleCommande";

async function main(): Promise<number> {
  const demande = lireArguments(process.argv.slice(2));
  if (!demande.ok) {
    console.error(demande.message);
    return 1;
  }
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL n'est pas défini (fichier .env) : base de données inconnue.");
    return 1;
  }

  const delegate = prisma.utilisateur as unknown as {
    findUnique(args: { where: { email: string } }): Promise<CompteRole | null>;
    update(args: { where: { id: string }; data: { role: string } }): Promise<unknown>;
  };

  try {
    return await executer(
      demande,
      {
        utilisateurs: {
          trouverParEmail: (email) => delegate.findUnique({ where: { email } }),
          changerRole: async (id, role) => {
            await delegate.update({ where: { id }, data: { role } });
          },
        },
        journal: prismaDecisionModerationStore(),
      },
      { info: console.log, erreur: console.error }
    );
  } catch (err) {
    console.error("❌ Échec du changement de rôle :", err);
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().then((code) => process.exit(code));
