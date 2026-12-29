-- Partage public d'un doublage, indépendant de la durée de vie du job Redis.
-- Migration additive : aucune table existante n'est modifiée.

-- CreateTable
CREATE TABLE "doublages_partages" (
    "id" TEXT NOT NULL,
    "extrait_id" TEXT NOT NULL,
    "extrait_titre" TEXT,
    "fichier_ref" TEXT NOT NULL,
    "share_url" TEXT NOT NULL,
    "utilisateur_id" TEXT,
    "statut_moderation" "StatutModeration" NOT NULL DEFAULT 'VALIDE',
    "date_creation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doublages_partages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "doublages_partages_extrait_id_idx" ON "doublages_partages"("extrait_id");
