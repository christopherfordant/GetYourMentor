# Démo recruteur — préflight Stripe Checkout test (28 novembre 2026)

## Résultat

Le candidat local propose un parcours séparé et navigable : entrée démo → session sportive → liste et fiche d’un coach fictif → choix du créneau → réservation acceptée par la règle de démonstration → récapitulatif → Checkout Stripe hébergé en test → retour vérifié côté serveur. Le site ne collecte pas de numéro de carte et n’envoie aucune notification Telegram.

La confirmation persistée reste limitée à une session sportive et à sa réservation dans le Supabase de démonstration existant. Le statut payé n’est écrit qu’après lecture serveur d’une Checkout Session Stripe `cs_test_*` correspondant au propriétaire, à la réservation, au montant et à la devise, avec `livemode=false`. Les scénarios locaux utilisent des réponses Stripe et Supabase simulées : ils ne prouvent pas une transaction de test réelle.

## Cible publique vérifiée en lecture seule

Cible déclarée : `https://getyourmentor-demo-20261014.netlify.app/`.

- `GET /api/health` : HTTP 200, `mode=demo`, `ready=true`, `checks.supabase=false`, `checks.stripe=false`. Le JSON public observé n’expose pas les champs `demoStripeTest` ou `recruiterDemo` du candidat local.
- `GET /demo` : HTTP 404.
- Aucun déploiement ni changement de variable n’a été effectué dans ce lot.

`ready=true` décrit l’état général déclaré par l’ancien runtime public ; il ne signifie pas que le parcours recruteur est disponible. Le signal pertinent reste `supabase=false` et `/demo` en 404.

## Contrôles locaux exécutés

- `npx playwright test tests/demo-booking.spec.ts tests/demo-stripe-checkout.spec.ts tests/health.spec.ts --workers=1 --reporter=line` : **24/24 réussis**, Chromium bureau et mobile. Les tests interceptent les API ; aucune session Stripe réelle n’a été créée.
- `npm run check:types` : réussi.
- `npm run build` : réussi ; les routes `/demo`, `/demo/coaches`, `/demo/coaches/[fixtureKey]`, `/demo/reservation`, `/demo/reservations/[reservationId]`, `/demo/paiement`, `/demo/retour-paiement` et les routes API de paiement apparaissent dans le build.
- `npm run check:client-secret-boundary` : réussi, aucun marqueur de secret serveur dans `.next/static`.
- `npm run check:production-safety` : réussi après correction de l’attente du smoke test SSR. Le récapitulatif sans identifiant renvoie son cadre HTML sans fixture ; son erreur métier apparaît après hydratation, vérifiée séparément par Playwright desktop/mobile.

Les tests ne valident ni l’isolation Supabase live, ni l’appel à Stripe en mode test, ni le Checkout public hébergé.

## Préflight d’accès cloud

- Le connecteur Supabase a été proposé dans l’interface, mais aucune confirmation de connexion n’a été reçue pour cette reprise. Aucun accès Supabase n’a donc été utilisé.
- Aucun connecteur Netlify n’est disponible dans cette session ; aucune session CLI Netlify authentifiée n’est configurée dans ce worktree.
- Aucun secret n’a été lu, copié, affiché ou ajouté. La clé Stripe attendue par le code est `GYM_DEMO_STRIPE_TEST_SECRET_KEY`, strictement `sk_test_*`, côté serveur seulement et sous un contexte dédié à la démo.
- L’identité exacte du contexte de déploiement et la portée des variables de la branche ne sont pas établies ici. Ne pas pousser cette branche tant que le risque de déploiement automatique n’est pas vérifié.

## État Git

- Worktree : `C:\Users\cashe\Documents\GYM-production-readiness-20261122`.
- Branche locale : `demo/recruiter-stripe-test-flow-20261122`.
- HEAD de départ : `b551debca6b51c9948ed775f083a9f048948f7c8`, également présent sur `origin/demo/recruiter-supabase-adapter-20261112`.
- La branche dédiée n’existe pas encore sur `origin`; son upstream local pointe actuellement vers la branche de base historique. Aucun push n’a été effectué.

## Prochaine action

Confirmer dans Netlify le site, le dépôt/la branche et le contexte exact du branch deploy, sans modifier les paramètres. Après preuve d’isolation, fournir via le gestionnaire Netlify une clé Stripe de test dédiée à ce contexte et les variables Supabase de démonstration déjà prévues, toutes côté serveur. Puis déployer un aperçu de cette branche et tester un Checkout Stripe test réel (paiement, annulation, session expirée, rejeu), la persistance, la suppression individuelle et l’absence de mouvement financier. Garder `GYM-D1.10` bloqué jusqu’à ces preuves ; ne pas utiliser les variables Production du site ou d’un autre environnement.
