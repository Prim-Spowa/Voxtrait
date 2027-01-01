import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DoublagePartagePage, { generateMetadata } from "../page";
import { trouverPartagePublic, type PartagePublic } from "@/lib/doublagePartage";

vi.mock("@/lib/doublagePartage", () => ({ trouverPartagePublic: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/doublage/job-1",
}));

const partage: PartagePublic = {
  id: "job-1",
  extraitId: "e1",
  extraitTitre: "Réverbérations",
  extraitThumbnail: null,
  fichierUrl: "/api/doublages/partages/job-1/fichier",
  shareUrl: "https://voxtrait.test/doublage/job-1",
};

const params = () => Promise.resolve({ id: "job-1" });

describe("Page publique /doublage/:id", () => {
  beforeEach(() => vi.mocked(trouverPartagePublic).mockReset());

  it("lit la vidéo du partage enregistré", async () => {
    vi.mocked(trouverPartagePublic).mockResolvedValue(partage);
    const { container } = render(await DoublagePartagePage({ params: params() }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Réverbérations");
    expect(container.querySelector("video source")).toHaveAttribute("src", partage.fichierUrl);
    expect(trouverPartagePublic).toHaveBeenCalledWith("job-1");
  });

  it("publie des métadonnées avec une URL de vidéo absolue", async () => {
    vi.mocked(trouverPartagePublic).mockResolvedValue(partage);
    const meta = await generateMetadata({ params: params() });
    expect(JSON.stringify(meta.openGraph)).toContain(
      "https://voxtrait.test/api/doublages/partages/job-1/fichier"
    );
  });

  it("répond 404, sans titre, à un partage absent ou retiré", async () => {
    vi.mocked(trouverPartagePublic).mockResolvedValue(null);
    await expect(DoublagePartagePage({ params: params() })).rejects.toThrow("NEXT_NOT_FOUND");
    const meta = await generateMetadata({ params: params() });
    expect(meta.title).toMatch(/indisponible/i);
  });
});
