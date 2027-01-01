import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import DemandeRetraitPage from "../demande-retrait/page";

vi.mock("@/components/nav/TopBar", () => ({ TopBar: () => null }));

describe("/demande-retrait", () => {
  it("n'annonce aucun e-mail", async () => {
    const { container } = render(await DemandeRetraitPage({}));
    const texte = container.textContent ?? "";
    expect(texte).toContain("examinée par notre équipe");
    expect(texte).not.toMatch(/informé par|vous répondra|par e-?mail/i);
  });
});
