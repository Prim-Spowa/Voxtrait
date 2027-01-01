// Exécuté une fois avant les parcours : retire les données des exécutions
// précédentes pour que les listes (bibliothèque, files de modération) restent
// prévisibles. Ne touche que ce qui porte les marques des E2E.
import Redis from "ioredis";
import { db, DOMAINE_E2E, PREFIXE_E2E } from "./donnees";

export default async function nettoyer(): Promise<void> {
  const extraits = await db.extrait.findMany({
    where: { titre: { startsWith: PREFIXE_E2E } },
    select: { id: true },
  });
  const ids = extraits.map((e) => e.id);
  await db.signalement.deleteMany({});
  await db.demandeRetrait.deleteMany({});
  await db.favori.deleteMany({ where: { extraitId: { in: ids } } });
  await db.doublage.deleteMany({ where: { extraitId: { in: ids } } });
  await db.extrait.deleteMany({ where: { id: { in: ids } } });
  await db.utilisateur.deleteMany({ where: { email: { endsWith: DOMAINE_E2E } } });
  await db.$disconnect();

  // Sessions et compteurs de limitation de débit (jamais les files `bull:*`,
  // que le worker déjà démarré est en train d'écouter).
  const redis = new Redis(process.env.REDIS_URL as string);
  const cles = (await redis.keys("*")).filter((cle) => !cle.startsWith("bull:"));
  if (cles.length) await redis.del(...cles);
  await redis.quit();
}
