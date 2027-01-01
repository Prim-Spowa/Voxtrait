import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ErreurPage from "../error";
import PageIntrouvable from "../not-found";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/nav/TopBar", () => ({ TopBar: () => null }));

describe("écran d'erreur", () => {
  it("explique en français, sans détail technique", () => {
    render(<ErreurPage error={new Error("Can't reach database server at localhost:5433")} reset={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/momentanément indisponible/i);
    expect(document.body).not.toHaveTextContent(/database|5433/i);
  });

  it("« Réessayer » redemande le rendu serveur et réarme l'écran", async () => {
    const reset = vi.fn();
    render(<ErreurPage error={new Error("x")} reset={reset} />);
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

describe("page 404", () => {
  it("est en français et ramène à la bibliothèque", () => {
    render(<PageIntrouvable />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Page introuvable");
    expect(screen.getByRole("link", { name: /bibliothèque/i })).toHaveAttribute("href", "/bibliotheque");
  });
});
