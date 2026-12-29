/**
 * Logique client-safe de l'inscription — ST 4.1 « Inscription » (US 4.1 :
 * créer un compte).
 *
 * Séparée de `lib/auth.ts` (orchestration serveur : hash du mot de passe,
 * unicité en base, création de session) pour pouvoir être importée depuis le
 * composant `"use client"` `RegisterForm` sans faire entrer de code serveur
 * (`node:crypto`, `@prisma/client`) dans le bundle navigateur — même
 * séparation que `doublageClient.ts` vs `doublage.ts` (ST 3.1) ou
 * `scriptClient.ts` vs `script.ts` (ST 1.3).
 *
 * Contient : la normalisation de l'e-mail, les règles de validation du format
 * e-mail et de robustesse du mot de passe (source de vérité unique,
 * partagée entre le formulaire et le endpoint `POST /api/auth/register`), et
 * le texte d'information RGPD affiché à la saisie.
 */

import { CGU_ACCEPTATION_REQUISE } from "@/lib/cgu";
import type { RoleUtilisateur } from "@/lib/authz";

/**
 * Statut d'un compte — miroir client-safe de l'enum Prisma
 * `StatutUtilisateur` (cf. `prisma/schema.prisma`). `ACTIF` à la création ;
 * `SUSPENDU` sera utilisé par la modération (ST 7.2, non développé).
 */
export type StatutUtilisateur = "ACTIF" | "SUSPENDU";

/** Émis sur `window` quand la session change sans rechargement de page. */
export const EVENEMENT_SESSION = "doublure:session";

/** Longueur maximale d'une adresse e-mail (RFC 5321 : 254 caractères). */
export const EMAIL_MAX_LENGTH = 254;

/**
 * Longueurs de mot de passe acceptées.
 * - min 12 : recommandation OWASP courante pour un mot de passe sans autre
 *   facteur ;
 * - max 128 : borne de sécurité — le hash (scrypt, cf. `lib/password.ts`)
 *   travaille sur l'entrée complète ; sans plafond, un mot de passe de
 *   plusieurs Mo transformerait chaque inscription en petit déni de service
 *   CPU.
 */
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Bornes des champs profil ajoutés à ST 4.1 (mise à jour de la story
 * technique) : « nom, prénom, âge » — découpage en tâches : « nom/prénom non
 * vides, âge entier dans une borne réaliste ».
 *
 * Âge : ST 12.5 tranche le point laissé ouvert par ST 4.1 (« âge minimum
 * d'inscription non défini — à trancher avec le porteur de projet »).
 *  - `AGE_MINIMUM_INSCRIPTION` (15 ans) est un seuil **légal** : âge du
 *    consentement numérique en France (RGPD art. 8, loi Informatique et
 *    Libertés art. 45). Il repose sur l'âge déclaré, sans justificatif, et
 *    ne s'applique qu'à l'inscription (les comptes existants ne sont pas
 *    réévalués à la connexion).
 *  - `AGE_MAX_REALISTE` reste une borne **technique** (âge humain plausible).
 *
 * Règle appliquée par `collectRegistrationErrors`, partagée par le formulaire
 * (`RegisterForm`) et par `POST /api/auth/register` (`registerUtilisateur`).
 */
export const NOM_MAX_LENGTH = 100;
export const AGE_MINIMUM_INSCRIPTION = 15;
export const AGE_MAX_REALISTE = 120;

/** Message affiché sous le champ âge quand l'âge déclaré est inférieur au minimum (ST 12.5). */
export const AGE_MINIMUM_MESSAGE = `Vous devez avoir au moins ${AGE_MINIMUM_INSCRIPTION} ans pour créer un compte.`;

/**
 * Validation de forme d'une adresse e-mail.
 *
 * Volontairement permissive (une seule `@`, un domaine avec au moins un
 * point, pas d'espace ni de caractère de contrôle) : la seule preuve fiable
 * qu'une adresse existe est l'envoi d'un e-mail de confirmation — hors
 * périmètre ST 4.1 (cf. notes de dev). Le but ici est d'écarter les saisies
 * manifestement erronées et les chaînes hostiles (retours à la ligne pour
 * injection d'en-têtes, etc.), pas de certifier l'adresse.
 */
const EMAIL_REGEX = /^[^\s@"'<>()[\]\\,;:]+@[^\s@"'<>()[\]\\,;:]+\.[^\s@"'<>()[\]\\,;:]{2,}$/;

/** Trim + minuscule : l'e-mail est l'identifiant du compte, comparé sans casse. */
export function normalizeEmail(email: string): string {
  return (email ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const value = (email ?? "").trim();
  if (value.length === 0 || value.length > EMAIL_MAX_LENGTH) return false;
  // Un `.` en fin de domaine ou deux points consécutifs passeraient la regex
  // ci-dessus : on les écarte explicitement.
  if (value.includes("..") || value.endsWith(".") || value.startsWith(".")) return false;
  // Point collé à l'arobase, d'un côté ou de l'autre (`a.@x`, `a@.x`).
  if (value.includes(".@") || value.includes("@.")) return false;
  return EMAIL_REGEX.test(value);
}

/**
 * Diagnostic de robustesse du mot de passe.
 *
 * Règle : longueur dans [12, 128] et au moins deux natures de caractères
 * parmi { minuscule, majuscule, chiffre, autre } — un compromis entre
 * robustesse réelle et frustration utilisateur (une phrase de passe longue
 * en minuscules reste acceptée si elle atteint la longueur, une suite courte
 * type « Azerty123 » est refusée sur la longueur).
 */
export function assessPasswordStrength(password: string): string | null {
  const value = password ?? "";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (value.length > PASSWORD_MAX_LENGTH) {
    return `Le mot de passe ne doit pas dépasser ${PASSWORD_MAX_LENGTH} caractères.`;
  }
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((re) => re.test(value)).length;
  if (classes < 2) {
    return "Le mot de passe doit combiner au moins deux types de caractères (minuscules, majuscules, chiffres ou symboles).";
  }
  return null;
}

/** Données saisies au formulaire d'inscription, avant envoi. */
export interface RegistrationInput {
  email: string;
  password: string;
  /**
   * Nom, prénom (ajoutés à la mise à jour de ST 4.1). Optionnels dans le type
   * pour rester tolérant à un corps de requête malformé — traités comme vides
   * (`collectRegistrationErrors` les rend alors obligatoires).
   */
  nom?: string;
  prenom?: string;
  /** Âge déclaré (entier), même raison d'optionalité que `nom`/`prenom`. */
  age?: number;
  /**
   * Acceptation des CGU (ST 4.3) — la case à cocher du formulaire. Obligatoire :
   * toute valeur autre que `true` bloque l'inscription (`collectRegistrationErrors`).
   * Optionnel dans le type pour rester tolérant à un corps de requête malformé
   * (traité comme non coché).
   */
  accepteCgu?: boolean;
}

/** Erreurs de validation par champ — consommé par `RegisterForm`. */
export interface RegistrationFieldErrors {
  email?: string;
  password?: string;
  /** Nom/prénom vides ou trop longs, âge hors borne réaliste (mise à jour ST 4.1). */
  nom?: string;
  prenom?: string;
  age?: string;
  /** Case CGU non cochée (ST 4.3). */
  cgu?: string;
}

/**
 * Valide un couple e-mail / mot de passe.
 *
 * Utilisée côté client (retour immédiat dans le formulaire) et côté serveur
 * (`registerUtilisateur` dans `lib/auth.ts`, avant tout accès base) — une
 * seule source de vérité, comme `validateScriptLigneInput` (ST 1.3) ou
 * `validateDoublageRequest` (ST 3.1).
 *
 * @returns un objet d'erreurs par champ ; `{}` si l'entrée est valide.
 */
export function collectRegistrationErrors(input: RegistrationInput): RegistrationFieldErrors {
  const errors: RegistrationFieldErrors = {};

  if (!input.email || !input.email.trim()) {
    errors.email = "L'adresse e-mail est requise.";
  } else if (!isValidEmail(input.email)) {
    errors.email = "Cette adresse e-mail n'est pas valide.";
  }

  if (!input.password) {
    errors.password = "Le mot de passe est requis.";
  } else {
    const weakness = assessPasswordStrength(input.password);
    if (weakness) errors.password = weakness;
  }

  // Mise à jour ST 4.1 — champs nom/prénom/âge, découpage en tâches :
  // « nom/prénom non vides, âge entier dans une borne réaliste ».
  const nom = (input.nom ?? "").trim();
  if (!nom) {
    errors.nom = "Le nom est requis.";
  } else if (nom.length > NOM_MAX_LENGTH) {
    errors.nom = `Le nom ne doit pas dépasser ${NOM_MAX_LENGTH} caractères.`;
  }

  const prenom = (input.prenom ?? "").trim();
  if (!prenom) {
    errors.prenom = "Le prénom est requis.";
  } else if (prenom.length > NOM_MAX_LENGTH) {
    errors.prenom = `Le prénom ne doit pas dépasser ${NOM_MAX_LENGTH} caractères.`;
  }

  if (input.age === undefined || input.age === null || Number.isNaN(input.age)) {
    errors.age = "L'âge est requis.";
  } else if (!Number.isInteger(input.age)) {
    errors.age = "L'âge doit être un nombre entier.";
  } else if (input.age < AGE_MINIMUM_INSCRIPTION) {
    errors.age = AGE_MINIMUM_MESSAGE;
  } else if (input.age > AGE_MAX_REALISTE) {
    errors.age = `L'âge doit être compris entre ${AGE_MINIMUM_INSCRIPTION} et ${AGE_MAX_REALISTE} ans.`;
  }

  // ST 4.3 — acceptation des CGU obligatoire à l'inscription (« Modale/étape
  // de validation obligatoire à l'inscription ou au premier import »).
  if (input.accepteCgu !== true) {
    errors.cgu = CGU_ACCEPTATION_REQUISE;
  }

  return errors;
}

/** `true` si `collectRegistrationErrors` n'a rien remonté. */
export function isRegistrationInputValid(input: RegistrationInput): boolean {
  return Object.keys(collectRegistrationErrors(input)).length === 0;
}

/**
 * Information RGPD affichée sous le formulaire (cf. ST 4.1, points
 * d'attention : « informer l'utilisateur de la finalité des données
 * collectées, en particulier nom/prénom/âge »). Le cahier des charges (§5)
 * laisse le détail RGPD « à préciser » : ce texte est un minimum de
 * transparence, à faire valider par le porteur de projet / un juriste avant
 * mise en production (signalé en notes de dev).
 */
export const RGPD_NOTICE =
  "Votre adresse e-mail, votre mot de passe (chiffré), votre nom, votre prénom et " +
  "votre âge sont conservés uniquement pour gérer votre compte et vous permettre " +
  "de vous reconnecter. Aucune donnée n'est transmise à des tiers à des fins " +
  "commerciales.";

/* -------------------------------------------------------------------------- */
/*  ST 4.2 — Connexion / déconnexion                                           */
/* -------------------------------------------------------------------------- */

/** Données saisies au formulaire de connexion, avant envoi. */
export interface LoginInput {
  email: string;
  password: string;
  /**
   * Case « Rester connecté » (mise à jour ST 4.2, découpage en tâches point 2).
   * Ne change que la durée de vie du cookie/jeton (`maxAge`, cf.
   * `resolveSessionTtlSeconds` dans `lib/session.shared.ts`), jamais la
   * validité des identifiants — optionnel, traité comme `false` par défaut
   * (décochée par défaut, cf. story).
   */
  rememberMe?: boolean;
}

/** Erreurs de validation par champ du formulaire de connexion. */
export interface LoginFieldErrors {
  email?: string;
  password?: string;
}

/**
 * Message générique d'échec de connexion.
 *
 * Volontairement **non spécifique** (ne dit pas si c'est l'e-mail ou le mot
 * de passe qui est faux) : éviter l'énumération de comptes — un attaquant ne
 * doit pas pouvoir déduire de la réponse qu'une adresse est enregistrée.
 * Le serveur (`authenticateUtilisateur`, `lib/auth.ts`) renvoie la même
 * erreur dans les deux cas.
 */
export const LOGIN_GENERIC_ERROR =
  "Adresse e-mail ou mot de passe incorrect.";

/**
 * Validation de forme du formulaire de connexion : uniquement la **présence**
 * des deux champs.
 *
 * Contrairement à l'inscription (`collectRegistrationErrors`), on ne vérifie
 * ni le format de l'e-mail ni la robustesse du mot de passe : les règles ont
 * pu changer depuis la création du compte, et un message « mot de passe trop
 * court » à la connexion divulguerait la politique tout en étant inutile. La
 * seule réponse en cas d'identifiants erronés est `LOGIN_GENERIC_ERROR`.
 *
 * @returns un objet d'erreurs par champ ; `{}` si les deux champs sont remplis.
 */
export function collectLoginErrors(input: LoginInput): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  if (!input.email || !input.email.trim()) {
    errors.email = "L'adresse e-mail est requise.";
  }
  if (!input.password) {
    errors.password = "Le mot de passe est requis.";
  }
  return errors;
}

/** Forme publique d'un compte renvoyée par l'API — jamais le hash du mot de passe. */
export interface UtilisateurPublic {
  id: string;
  email: string;
  statut: StatutUtilisateur;
  /**
   * ST 7.2 — rôle applicatif (`UTILISATEUR` par défaut). Exposé pour que la
   * navigation puisse afficher un lien « Modération » aux comptes habilités ;
   * le contrôle d'accès réel est refait côté serveur (`peutModerer`,
   * `src/lib/authz.ts`).
   */
  role: RoleUtilisateur;
  /** Nom, prénom et âge déclarés (mise à jour ST 4.1). */
  nom: string;
  prenom: string;
  age: number;
  /** Date de création ISO 8601. */
  dateCreation: string;
  /**
   * ST 4.3 — acceptation des CGU. `cguAccepteesLe` : horodatage ISO 8601 de
   * la dernière acceptation, `null` si jamais acceptées. `cguVersionAcceptee` :
   * version acceptée (`null` si aucune). Comparer via `aAccepteCguActuelles`
   * (`lib/cgu.ts`) plutôt que d'interpréter ces champs directement.
   */
  cguAccepteesLe: string | null;
  cguVersionAcceptee: string | null;
}
