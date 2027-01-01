import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Badge } from "../Badge";
import { Button } from "../Button";
import { Card } from "../Card";
import { ClipCard } from "../ClipCard";
import { Input } from "../Input";
import { PageIndisponible } from "../PageIndisponible";
import { PasswordField } from "../PasswordField";
import { Select } from "../Select";
import { SideNav } from "../SideNav";

/** Contrat de la refonte : classes partagées et `className` ajouté, jamais substitué. */
describe("classes partagées des composants ui", () => {
  it("Button : variante, taille et className se cumulent", () => {
    render(
      <Button variant="secondary" size="lg" fullWidth className="stu-principal">
        Aller
      </Button>
    );
    expect(screen.getByRole("button")).toHaveClass(
      "btn",
      "btn--secondaire",
      "btn--lg",
      "btn--plein",
      "stu-principal"
    );
  });

  it("Button : désactivé, ne déclenche rien", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Aller
      </Button>
    );
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toBeDisabled();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("Card, Badge, Input, Select et SideNav transmettent className", () => {
    const { container } = render(
      <>
        <Card className="carte--affiche">x</Card>
        <Badge className="cat-badge">b</Badge>
        <Input value="" onChange={() => {}} label="Titre" className="frm-titre" />
        <Select value="a" onChange={() => {}} label="Type" options={[{ value: "a", label: "A" }]} className="frm-type" />
        <SideNav className="cat-filtres" />
      </>
    );
    expect(container.querySelector(".carte.carte--affiche")).toHaveTextContent("x");
    expect(screen.getByText("b")).toHaveClass("badge", "cat-badge");
    expect(container.querySelector(".champ.frm-titre")).toContainElement(screen.getByLabelText("Titre"));
    expect(container.querySelector(".champ.frm-type")).toContainElement(screen.getByLabelText("Type"));
    expect(screen.getByRole("navigation")).toHaveClass("filtres", "cat-filtres");
  });

  it("ClipCard : classe de survol seulement avec un lien", () => {
    const { container, rerender } = render(
      <ClipCard title="T" origin="FR" kind="Film" href="/extraits/1" className="cat-carte" />
    );
    const carte = () => container.querySelector("article");
    expect(carte()).toHaveClass("clip", "clip--lien", "cat-carte");
    expect(screen.getByText("doubler")).toHaveAttribute("aria-hidden", "true");
    rerender(<ClipCard title="T" origin="FR" kind="Film" />);
    expect(carte()).not.toHaveClass("clip--lien");
    expect(screen.queryByText("doubler")).not.toBeInTheDocument();
  });

  it("champs en erreur : reliés au message et marqués invalides", () => {
    render(
      <>
        <Input value="" onChange={() => {}} label="E-mail" error="Adresse obligatoire" />
        <PasswordField id="mdp" label="Mot de passe" value="" onChange={() => {}} error="Trop court" />
      </>
    );
    const mail = screen.getByLabelText("E-mail");
    expect(mail).toHaveAttribute("aria-invalid", "true");
    expect(mail).toHaveAccessibleDescription("Adresse obligatoire");
    expect(screen.getByLabelText("Mot de passe")).toHaveAccessibleDescription("Trop court");
    expect(screen.getByRole("alert")).toHaveTextContent("Trop court");
  });

  it("PageIndisponible : un seul bouton, qui relance, et le lien bibliothèque", async () => {
    const onReessayer = vi.fn();
    render(<PageIndisponible onReessayer={onReessayer} />);
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onReessayer).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Revenir à la bibliothèque" })).toHaveAttribute(
      "href",
      "/bibliotheque"
    );
  });
});
