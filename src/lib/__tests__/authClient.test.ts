import { describe, expect, it } from "vitest";
import {
  AGE_MAX_REALISTE,
  AGE_MINIMUM_INSCRIPTION,
  AGE_MINIMUM_MESSAGE,
  assessPasswordStrength,
  collectLoginErrors,
  collectRegistrationErrors,
  EMAIL_MAX_LENGTH,
  isRegistrationInputValid,
  isValidEmail,
  NOM_MAX_LENGTH,
  normalizeEmail,
  PASSWORD_MIN_LENGTH,
} from "../authClient";

// ST 4.1 — logique client-safe : normalisation e-mail, validation format
// e-mail + robustesse mot de passe (source de vérité partagée client/serveur).

describe("normalizeEmail", () => {
  it("retire les espaces et met en minuscules", () => {
    expect(normalizeEmail("  Alice.Martin@Example.COM ")).toBe("alice.martin@example.com");
  });
  it("gère une valeur vide", () => {
    expect(normalizeEmail("")).toBe("");
  });
});

describe("isValidEmail", () => {
  it("accepte une adresse ordinaire", () => {
    expect(isValidEmail("alice@example.com")).toBe(true);
    expect(isValidEmail("a.b-c+tag@sub.domain.fr")).toBe(true);
  });

  it("refuse les adresses manifestement invalides", () => {
    for (const bad of [
      "",
      "   ",
      "alice",
      "alice@",
      "@example.com",
      "alice@example",
      "alice@@example.com",
      "alice example@x.com",
      "alice@example..com",
      "alice@.example.com",
      "alice@example.com.",
    ]) {
      expect(isValidEmail(bad), bad).toBe(false);
    }
  });

  it("refuse une chaîne avec retour à la ligne (tentative d'injection d'en-tête)", () => {
    expect(isValidEmail("alice@example.com\nBcc: victim@x.com")).toBe(false);
    expect(isValidEmail("alice@example.com\r\nSubject: x")).toBe(false);
  });

  it("refuse une adresse trop longue", () => {
    const local = "a".repeat(EMAIL_MAX_LENGTH);
    expect(isValidEmail(`${local}@example.com`)).toBe(false);
  });
});

describe("assessPasswordStrength", () => {
  it("accepte un mot de passe long combinant plusieurs classes", () => {
    expect(assessPasswordStrength("Corr3ct-horse-battery")).toBeNull();
    expect(assessPasswordStrength("phrase de passe correcte 42")).toBeNull();
  });

  it("refuse un mot de passe trop court", () => {
    expect(assessPasswordStrength("Ab1cdef")).toMatch(new RegExp(String(PASSWORD_MIN_LENGTH)));
  });

  it("refuse un mot de passe trop long", () => {
    expect(assessPasswordStrength(`${"a".repeat(200)}B1`)).toMatch(/dépasser/);
  });

  it("refuse un mot de passe d'une seule classe de caractères", () => {
    expect(assessPasswordStrength("azertyuiopqsdf")).toMatch(/types de caractères/);
  });
});

describe("collectRegistrationErrors", () => {
  const ok = {
    email: "alice@example.com",
    password: "Corr3ct-horse-battery",
    nom: "Martin",
    prenom: "Alice",
    age: 28,
    accepteCgu: true,
  };

  it("ne remonte rien pour une entrée valide", () => {
    expect(collectRegistrationErrors(ok)).toEqual({});
    expect(isRegistrationInputValid(ok)).toBe(true);
  });

  it("exige l'acceptation des CGU (ST 4.3)", () => {
    expect(collectRegistrationErrors({ ...ok, accepteCgu: false }).cgu).toMatch(
      /conditions générales/i
    );
    expect(collectRegistrationErrors({ ...ok, accepteCgu: undefined }).cgu).toBeDefined();
    expect(isRegistrationInputValid({ ...ok, accepteCgu: false })).toBe(false);
  });

  it("exige un nom et un prénom non vides (mise à jour ST 4.1)", () => {
    expect(collectRegistrationErrors({ ...ok, nom: "" }).nom).toMatch(/requis/i);
    expect(collectRegistrationErrors({ ...ok, nom: "   " }).nom).toMatch(/requis/i);
    expect(collectRegistrationErrors({ ...ok, prenom: "" }).prenom).toMatch(/requis/i);
  });

  it("refuse un nom/prénom trop long", () => {
    const tropLong = "a".repeat(NOM_MAX_LENGTH + 1);
    expect(collectRegistrationErrors({ ...ok, nom: tropLong }).nom).toMatch(/dépasser/i);
    expect(collectRegistrationErrors({ ...ok, prenom: tropLong }).prenom).toMatch(/dépasser/i);
  });

  it("exige un âge entier dans une borne réaliste (mise à jour ST 4.1)", () => {
    expect(collectRegistrationErrors({ ...ok, age: undefined }).age).toMatch(/requis/i);
    expect(collectRegistrationErrors({ ...ok, age: NaN }).age).toMatch(/requis/i);
    expect(collectRegistrationErrors({ ...ok, age: 12.5 }).age).toMatch(/entier/i);
    expect(collectRegistrationErrors({ ...ok, age: AGE_MAX_REALISTE + 1 }).age).toMatch(
      /compris entre/i
    );
  });

  it("refuse un âge inférieur à 15 ans avec le message dédié (ST 12.5)", () => {
    expect(AGE_MINIMUM_INSCRIPTION).toBe(15);
    expect(collectRegistrationErrors({ ...ok, age: 14 }).age).toBe(
      "Vous devez avoir au moins 15 ans pour créer un compte."
    );
    expect(collectRegistrationErrors({ ...ok, age: 0 }).age).toBe(AGE_MINIMUM_MESSAGE);
  });

  it("accepte les bornes d'âge incluses (15 et 120 ans)", () => {
    expect(collectRegistrationErrors({ ...ok, age: 15 }).age).toBeUndefined();
    expect(collectRegistrationErrors({ ...ok, age: AGE_MAX_REALISTE }).age).toBeUndefined();
  });

  it("signale un e-mail manquant puis invalide", () => {
    expect(collectRegistrationErrors({ ...ok, email: "" }).email).toMatch(/requise/);
    expect(collectRegistrationErrors({ ...ok, email: "nope" }).email).toMatch(/valide/);
  });

  it("signale un mot de passe manquant puis faible", () => {
    expect(collectRegistrationErrors({ ...ok, password: "" }).password).toMatch(/requis/);
    expect(collectRegistrationErrors({ ...ok, password: "court1" }).password).toBeDefined();
  });

  it("peut remonter les deux champs à la fois", () => {
    const errors = collectRegistrationErrors({ email: "x", password: "y" });
    expect(errors.email).toBeDefined();
    expect(errors.password).toBeDefined();
  });
});

describe("collectLoginErrors (ST 4.2)", () => {
  it("ne vérifie que la présence des champs, pas leur forme", () => {
    // Un e-mail au format douteux et un mot de passe court passent : les
    // règles ont pu changer depuis la création du compte.
    expect(collectLoginErrors({ email: "ancien-format", password: "court" })).toEqual({});
  });

  it("signale un e-mail ou un mot de passe manquant", () => {
    expect(collectLoginErrors({ email: "  ", password: "x" }).email).toMatch(/requise/);
    expect(collectLoginErrors({ email: "a@b.co", password: "" }).password).toMatch(/requis/);
  });
});
