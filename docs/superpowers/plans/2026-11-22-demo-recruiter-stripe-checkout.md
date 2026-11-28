# Démonstration recruteur avec Stripe Checkout test — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Permettre à un recruteur de parcourir le site GetYourMentor, de réserver avec un coach fictif et d’ouvrir le Checkout Stripe hébergé en mode test.

**Architecture:** Le parcours recruteur reste isolé sur les APIs et données Supabase de démonstration existantes. Des routes distinctes rendent la découverte, le profil, la réservation acceptée en simulation et le récapitulatif ; le serveur crée une session Checkout test et vérifie le résultat Stripe au retour. Aucun flux Connect ou live.

**Tech Stack:** Next.js 15 App Router, TypeScript, API Stripe REST en test, Supabase demo, Playwright/Node tests existants.

**Spec:** `docs/DEMO_RECRUTEUR_STRIPE_TEST_2026-11-22.md`

## Global Constraints

- Aucune vraie carte, clé live, transaction réelle ou transfert.
- Les secrets Stripe et Supabase restent côté serveur et limités à l’environnement de démonstration.
- Les fixtures coach restent fictives et leur acceptation reste annoncée comme simulée.
- L’isolation des sessions, l’effacement individuel et le TTL existants sont préservés.
- Pas de migration Supabase distante ni de réglage Netlify sans identité de cible et secrets de démonstration confirmés.

## Review Focus

- Mauvaise clé ou objet Stripe Live : refus fermé avant création ou confirmation.
- Session de paiement réutilisée pour une autre réservation/testeur : contrôle strict des métadonnées et de l’ownership.
- Retour navigateur falsifié ou paiement annulé : aucun message « payé » sans lecture serveur du Checkout Session.
- Checkout expiré, répétition du clic ou réseau Stripe indisponible : résultat compréhensible, réservation conservée, création idempotente.
- Mobile/clavier et chemins d’accès directs : navigation sans perte de session ou de sélection.

---

### Task 1: Ajouter le contrat de Checkout test et ses tests ciblés

**Files:**
- Create: `gym-next/lib/demo-stripe-checkout.ts`
- Create: `gym-next/tests/demo-stripe-checkout.spec.ts`
- Reuse without changes: `gym-next/lib/demo-recruiter-booking.ts` (its owner-scoped list and confirmation RPC already cover this contract)

**Interfaces:**
- Produces `createDemoCheckoutSession(config, session, reservation, env, fetcher)` qui retourne seulement `{ checkoutUrl, sessionId }` après validation d’une réponse Stripe test.
- Produces `verifyDemoCheckoutSession(config, session, reservation, checkoutSessionId, env, fetcher)` qui retourne `pending | paid | expired` après vérification distante et contrôle strict du propriétaire, montant, devise et mode.

- [ ] Écrire les tests rouge pour clé live/absente, session non propriétaire, montant/devise/métadonnées incohérents, URL non Stripe, session test valide, idempotence et état annulé.
- [ ] Vérifier l’échec attendu avant d’implémenter.
- [x] Implémenter le contrat de configuration test, la création et la vérification serveur minimales.
- [x] Relancer les tests ciblés puis le contrôle de types. Les preuves de la phase RED initiale ne sont pas consignées dans le journal de reprise.

### Task 2: Séparer le parcours en pages du site

**Files:**
- Modify: `gym-next/app/demo/page.tsx`
- Create: `gym-next/app/demo/coaches/page.tsx`
- Create: `gym-next/app/demo/coaches/[fixtureKey]/page.tsx`
- Create: `gym-next/app/demo/reservations/[reservationId]/page.tsx`
- Reuse/modify: `gym-next/components/demo/DemoBooking.tsx`
- Reuse/modify: `gym-next/components/demo/DemoBooking.module.css`

- [x] Écrire/adapter les tests de parcours pour session, catalogue, sélection profil/créneau, acceptation simulée et redirection Checkout.
- [ ] Faire échouer ces tests sur le flux monolithique actuel.
- [x] Implémenter des pages distinctes avec liens, navigation clavier, retours d’erreur, état mobile et étiquette Démonstration.
- [x] Vérifier que l’effacement des données demeure accessible sans effacer les fixtures communes.

### Task 3: Raccorder le paiement de démo au Checkout test

**Files:**
- Modify: `gym-next/app/api/demo/payment/route.ts`
- Create: `gym-next/app/api/demo/payment/status/route.ts`
- Modify: `gym-next/components/demo/DemoFlow.tsx`
- Modify: `gym-next/app/api/health/route.ts`

- [x] Tester d’abord la création de session réservée à une réservation acceptée et à une session propriétaire.
- [x] Remplacer la confirmation simulée directe par une redirection Stripe test, ou afficher un état indisponible si les paramètres test manquent.
- [x] Vérifier au retour la session Stripe par API côté serveur ; ne jamais inférer `paid` depuis le seul paramètre de page.
- [x] Vérifier l’absence d’appel Stripe dans le navigateur et l’absence de clé dans les réponses/client bundle.
- [x] Exécuter tests ciblés, typecheck, contrôles de frontière secret et sécurité paiement.

### Task 4: Documenter, Kanban et préparer le déploiement sans l’effectuer à l’aveugle

**Files:**
- Modify: `tools/agentic-workbench/backlog.json`
- Modify: `docs/ETAT_REPRISE_COURANT.md`
- Create/update: `docs/DEMO_RECRUTEUR_STRIPE_TEST_2026-11-22.md`
- Create: `docs/DEMO_STRIPE_TEST_PREFLIGHT_2026-11-22.md`

- [x] Créer un ticket dédié, laissé bloqué jusqu’aux preuves distantes requises.
- [x] Valider que `/api/health` distingue la disponibilité du checkout test et le mode démo sans exposer les secrets.
- [ ] Comparer le candidat, les variables et la cible Netlify ; publier uniquement après confirmation explicite de la cible et des contextes test-only.
- [x] Documenter le blocage cloud si les outils/configurations sont indisponibles.

### État contrôlé — 28 novembre 2026

Les contrôles locaux couvrent les deux parcours visuels (desktop/mobile), les handlers et les réponses Stripe simulées. Aucun Checkout hébergé réel n’a été exécuté. La cible publique renvoie actuellement `/demo` en 404 avec `supabase=false` et `stripe=false`; aucun connecteur Netlify ou réglage cloud n’a été utilisé. Le ticket GYM-D1.10 reste bloqué et GYM-D1.9 dépend maintenant de ce ticket.

\n