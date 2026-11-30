/**
 * Commande de changement de rôle — ST 13.1.
 *
 *   npm run admin:promouvoir  -- <email>   → rôle ADMIN
 *   npm run admin:retrograder -- <email>   → rôle UTILISATEUR
 *
 * Le rôle cible est le premier argument (fixé par le script npm), l'e-mail le
 * second. Utilise la base de `DATABASE_URL` (chargée depuis `.env` par
 * `loadEnv`). Code de sortie : 0 si succès ou rôle déjà attribué, 1 sinon.
 */

import "./loadEnv";
import { prisma } from "@/lib/prisma";
import { estRoleConnu } from "@/lib/authz";
import {
  changerRole,
  CompteIntrouvableError,
  CompteSuspenduError,
  LIBELLES_ROLE,
  type CompteRole,
} from "@/lib/adminRole";
import { prismaDecisionModerationStore } from "@/lib/stores/moderationStores";

async function main(): Promise<number> {
  const [role, email] = process.argv.slice(2);

  if (!estRoleConnu(role)) {
    console.error(`Rôle cible invalide : « ${role ?? ""} ».`);
    return 1;
  }
  if (!email) {
    const commande = role === "ADMIN" ? "admin:promouvoir" : "admin:retrograder";
    console.error(`Usage : npm run ${commande} -- <email>`);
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
    const resultat = await changerRole(
      {
        utilisateurs: {
          trouverParEmail: (e) => delegate.findUnique({ where: { email: e } }),
          changerRole: async (id, r) => {
            await delegate.update({ where: { id }, data: { role: r } });
          },
        },
        journal: prismaDecisionModerationStore(),
      },
      { email, role }
    );

    const libelle = LIBELLES_ROLE[resultat.nouveauRole];
    if (resultat.statut === "inchange") {
      console.log(`ℹ️  ${resultat.email} a déjà le rôle ${libelle} : rien à faire.`);
    } else {
      console.log(
        `✅ ${resultat.email} : ${LIBELLES_ROLE[resultat.ancienRole]} → ${libelle}. ` +
          "Le changement prend effet à la prochaine requête."
      );
    }
    return 0;
  } catch (err) {
    if (err instanceof CompteIntrouvableError || err instanceof CompteSuspenduError) {
      console.error(`❌ ${err.message}`);
      return 1;
    }
    console.error("❌ Échec du changement de rôle :", err);
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().then((code) => process.exit(code));
