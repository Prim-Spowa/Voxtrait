/**
 * Qui peut lire un média d'extrait ou un fichier de doublage. Un refus se
 * traduit toujours par un 404. Serveur uniquement.
 *
 * Les erreurs de service (base, Redis) sont propagées : elles ne doivent jamais
 * passer pour un refus ni pour un visiteur déconnecté.
 */

import { RoleInsuffisantError } from "@/lib/authz";
import { resolveLocalPersistentPlaybackUrl } from "@/lib/media/localObjectStorageAdapters";
import { exigerModerateur, NonAuthentifieError } from "@/lib/moderationAuth";
import { prisma } from "@/lib/prisma";
import { readActiveSessionFromCookieStore, type ReadonlyCookieStore } from "@/lib/session";
import { getDoublageJobStore } from "@/lib/stores/doublageJobStore";

export async function estModerateur(cookieStore: ReadonlyCookieStore): Promise<boolean> {
  try {
    await exigerModerateur(cookieStore);
    return true;
  } catch (err) {
    if (err instanceof NonAuthentifieError || err instanceof RoleInsuffisantError) return false;
    throw err;
  }
}

/**
 * Média d'extrait : `VALIDE` pour tous ; en attente ou rejeté pour l'importeur
 * et les modérateurs ; retiré pour les seuls modérateurs. Un fichier qui
 * n'appartient à aucun extrait n'est pas servi. La session n'est lue que pour
 * un extrait non publié.
 */
export async function peutLireMediaExtrait(
  ref: string,
  cookieStore: () => Promise<ReadonlyCookieStore>
): Promise<boolean> {
  const extraits = await prisma.extrait.findMany({
    where: { urlSource: resolveLocalPersistentPlaybackUrl(ref) },
    select: { statut: true, importeParId: true },
  });
  if (extraits.length === 0) return false;
  if (extraits.some((e) => e.statut === "VALIDE")) return true;

  const jar = await cookieStore();
  const session = await readActiveSessionFromCookieStore(jar);
  if (!session) return false;
  const importeur = extraits.some(
    (e) => (e.statut === "EN_ATTENTE" || e.statut === "REJETE") && e.importeParId === session.sub
  );
  return importeur || estModerateur(jar);
}

/**
 * Le fichier généré `ref` (lien de téléchargement signé) vient d'un doublage
 * retiré, ou d'un extrait qui n'est plus publié.
 */
export async function fichierGenereRetire(ref: string): Promise<boolean> {
  const jobs = (await getDoublageJobStore().list()).filter((job) => job.outputRef === ref);
  const jobIds = jobs.map((job) => job.id);
  const [partages, sauvegardes] = await Promise.all([
    prisma.doublagePartage.findMany({
      where: { OR: [{ fichierRef: ref }, { id: { in: jobIds } }] },
      select: { extraitId: true, statutModeration: true },
    }),
    prisma.doublage.findMany({
      where: { OR: [{ fichierUrl: { contains: ref } }, { jobId: { in: jobIds } }] },
      select: { extraitId: true, statutModeration: true },
    }),
  ]);
  const lignes = [...partages, ...sauvegardes];
  if (lignes.some((l) => l.statutModeration !== "VALIDE")) return true;

  const extraitIds = [
    ...new Set([...lignes.map((l) => l.extraitId), ...jobs.map((j) => j.input.extraitId)]),
  ];
  if (extraitIds.length === 0) return false;
  const publies = await prisma.extrait.count({
    where: { id: { in: extraitIds }, statut: "VALIDE" },
  });
  return publies !== extraitIds.length;
}
