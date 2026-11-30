-- Migration : Epic 13 « Espace personnel et administration du catalogue ».
--
-- Uniquement des AJOUTS (aucune valeur renommée ni supprimée) : sûre sur une
-- base de production existante.
--   1. `StatutModeration` + `RETRAIT_ADMIN` — retrait réversible décidé par un
--      administrateur (ST 13.4), distinct des retraits de modération et
--      ayant droit pour le reporting ;
--   2. `ActionModeration` + 7 actions journalisées (ST 13.1 → 13.6) ;
--   3. `extraits.motif_refus` — motif d'un import refusé, visible de son
--      importeur dans Mon espace (ST 13.2 / 13.3).

-- AlterEnum
ALTER TYPE "StatutModeration" ADD VALUE 'RETRAIT_ADMIN';

-- AlterEnum
ALTER TYPE "ActionModeration" ADD VALUE 'PUBLICATION_IMPORT';
ALTER TYPE "ActionModeration" ADD VALUE 'REFUS_IMPORT';
ALTER TYPE "ActionModeration" ADD VALUE 'PUBLICATION_ADMIN';
ALTER TYPE "ActionModeration" ADD VALUE 'RETRAIT_ADMIN';
ALTER TYPE "ActionModeration" ADD VALUE 'RESTAURATION_ADMIN';
ALTER TYPE "ActionModeration" ADD VALUE 'SUPPRESSION_DEFINITIVE';
ALTER TYPE "ActionModeration" ADD VALUE 'CHANGEMENT_ROLE';

-- AlterTable
ALTER TABLE "extraits" ADD COLUMN "motif_refus" TEXT;
