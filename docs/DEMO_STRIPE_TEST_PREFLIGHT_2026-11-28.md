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
- Aucune clé Stripe dédiée à la démo n’a été ajoutée. La variable `GYM_DEMO_STRIPE_TEST_SECRET_KEY` accepte `sk_test_*` ou une clé restreinte `rk_test_*`, côté serveur seulement et sous un contexte dédié à la démo.
- L’identité exacte du contexte de déploiement et la portée des variables de la branche ne sont pas établies ici. Ne pas pousser cette branche tant que le risque de déploiement automatique n’est pas vérifié.

## État Git

- Worktree : `C:\Users\cashe\Documents\GYM-production-readiness-20261122`.
- Branche locale : `demo/recruiter-stripe-test-flow-20261122`.
- HEAD de départ : `b551debca6b51c9948ed775f083a9f048948f7c8`, également présent sur `origin/demo/recruiter-supabase-adapter-20261112`.
- La branche dédiée n’existe pas encore sur `origin`; son upstream local pointe actuellement vers la branche de base historique. Aucun push n’a été effectué.

## Mise à jour — 28 novembre 2026, contrôle Netlify en lecture seule

- Le tableau de bord confirme le site `getyourmentor-demo-20261014`, ID `86e0379e-4d1a-4cf0-936c-1439397354f4`, dans l’équipe `christopherfordant1`. Les publications sont faites par CLI, sans connexion Git ; le CLI et sa configuration locale existent. Aucun jeton n’a été affiché.
- L’aperçu actif est un `branch-deploy` `6b02bbc39bdf1a5ff9df7a76`, source `b551debca6b51c9948ed775f083a9f048948f7c8`, alias de branche `gym-demo-preview-20261117`.
- Sur cet alias : `/demo` HTTP 200 ; `/api/health` HTTP 200, `checks.supabase=true`, `demoStateStorage=true`, `recruiterDemo.status=ready`, `checks.stripe=false`. Ce déploiement sert encore l’ancien candidat et n’expose pas `checks.demoStripeTest`.
- Sur le domaine principal : `/demo` HTTP 404 ; `/api/health` retourne encore l’ancien JSON avec `checks.supabase=false` et `checks.stripe=false`.
- Au contrôle initial, la liste des variables Netlify n’incluait pas `GYM_DEMO_STRIPE_TEST_SECRET_KEY` et Stripe exigeait une connexion. Aucun secret, variable ou déploiement n’avait alors été modifié.
- Correctif local du préflight : ajout d’une allowlist exacte pour accepter la variable dédiée `GYM_DEMO_STRIPE_TEST_SECRET_KEY` comme secret de démo et continuer à rejeter `STRIPE_SECRET_KEY`. Tests Python : 13/13 réussis ; `py_compile` réussi. Cela ne prouve pas que la clé existe ni qu’un Checkout fonctionne.

### Blocage et reprise

L’aperçu public et Supabase fonctionnent, mais Stripe test n’est pas configuré. Il faut une session connectée au tableau Stripe en mode test, puis créer ou désigner une vraie clé `sk_test_*` utilisable pour Checkout. Ne pas transmettre cette clé dans le chat. Après saisie sécurisée dans Netlify sur le contexte branch deploy `gym-demo-preview-20261117`, relancer le préflight, publier le candidat sur cet alias, puis vérifier `checks.demoStripeTest=true` et un Checkout Stripe test réel. Le domaine principal reste inchangé tant que cette recette isolée n’est pas validée.

### Mise à jour — 29 novembre 2026

- Stripe est ouvert sur le compte en mode test. Une clé restreinte `rk_test_*` a été créée avec le droit d’écriture Checkout Sessions uniquement (aucun droit Connect). La première clé créée a été expirée après que son affichage a été capturé par un outil ; une seconde clé a été transférée directement, sans l’afficher, puis ajoutée au site Netlify.
- `GYM_DEMO_STRIPE_TEST_SECRET_KEY` est maintenant enregistrée comme variable secrète avec une valeur limitée à l’override de branche `gym-demo-preview-20261117`. Production, Deploy Previews, autres branches et développement local n’ont pas de valeur pour cette variable. La valeur du secret n’est pas incluse dans ce rapport.
- Les tests ciblés exécutés avant la configuration cloud sont Playwright 26/26 (desktop/mobile), Python 13/13, `py_compile` et `git diff --check` réussis. Le build/publication et la recette Checkout hébergée restent à faire.
- Le premier préflight après configuration a détecté une référence à un module non importé dans `deploy-isolated-demo.py`. L’import a été corrigé ; les 13 tests Python et `py_compile` repassent. Le préflight complet doit encore être relancé depuis le commit corrigé.
- Le domaine principal n’a pas été modifié : `/demo` y répond toujours 404. La suite demeure strictement limitée à l’alias isolé.

## Prochaine action

Confirmer dans Netlify le site, le dépôt/la branche et le contexte exact du branch deploy, sans modifier les paramètres. Après preuve d’isolation, fournir via le gestionnaire Netlify une clé Stripe de test dédiée à ce contexte et les variables Supabase de démonstration déjà prévues, toutes côté serveur. Puis déployer un aperçu de cette branche et tester un Checkout Stripe test réel (paiement, annulation, session expirée, rejeu), la persistance, la suppression individuelle et l’absence de mouvement financier. Garder `GYM-D1.10` bloqué jusqu’à ces preuves ; ne pas utiliser les variables Production du site ou d’un autre environnement.


## Choix de clé pour l’aperçu

Une clé restreinte Stripe en mode test est préférable à la clé standard du compte. Le code accepte désormais `rk_test_*` en plus de `sk_test_*`, mais refuse toujours les clés live. Pour cette intégration, limiter les droits à Checkout Sessions en lecture et écriture, et ajouter `GYM_DEMO_STRIPE_TEST_SECRET_KEY` uniquement au contexte serveur de l’aperçu. Le secret standard du compte n’est pas utilisé. Source : documentation officielle Stripe sur les clés API et les clés restreintes, consultée le 28 novembre 2026.


## Mise a jour - 29 novembre 2026 : apercu public teste

- Le preflight Netlify complet et le build ont reussi. Build local Next.js 15.5.27 et Netlify Next runtime 5.16.0 ; avertissements CSS Autoprefixer existants, sans echec. Controle client/serveur : aucun marqueur de secret dans `.next/static`.
- Publication uniquement sur l'alias de branche `gym-demo-preview-20261117` du site `getyourmentor-demo-20261014`, deploy `6b0b6690fc26a1c6985bbaa8`, candidat `164a301099edc1dc2643ff4271a8e96ab8bec431`. Aucun deploiement Production et aucun changement sur l'ancien site.
- Apres rechargement public : `/demo` HTTP 200 ; `/api/health` HTTP 200, `mode=demo`, `checks.supabase=true`, `checks.demoStripeTest=true`, `checks.stripe=false` (attendu car la cle live est absente), `recruiterDemo.status=ready`.
- Parcours public execute : session anonyme fictive, coach Tennis, choix du creneau, reservation automatiquement acceptee par la regle de demonstration, Checkout Stripe heberge en mode test pour 40 EUR, retour serveur confirme par l'interface avec la mention qu'aucun paiement reel n'a ete effectue. La session de test a ete effacee dans l'interface ; celle-ci confirme l'effacement et conserve les profils fictifs partages.
- Le secret Stripe restreint utilise est limite a Checkout Sessions en ecriture (aucun droit Connect), et a l'override de branche `gym-demo-preview-20261117`. Les valeurs de demonstration en Production restent vides. La cible principale repond toujours `/demo` 404 et `/api/health` `checks.supabase=false`, `checks.stripe=false`.
- Incident de secret : une cle standard de test (`sk_test_*`) de l'interface Stripe a ete incluse dans une sortie d'outil. Elle n'est pas utilisee par l'application et n'a pas ete revoquee, pour eviter d'interrompre une autre integration sans autorisation. Le proprietaire doit la faire tourner dans Stripe. Les cles restreintes precedentes ont ete expirees ; aucune valeur de cle n'est consignee ici.
- Un second Checkout test a ete ouvert puis annule avec le lien de retour Stripe. L'interface a confirme qu'aucun paiement n'etait confirme et que la reservation restait disponible ; la session a ensuite ete effacee. Aucun paiement reel n'a eu lieu.
- Reverification du tableau Stripe le 29 novembre : la page API en mode test affiche encore « Vérifiez votre connexion », avec des demandes de confirmation de l'adresse e-mail et des informations de l'entreprise. Aucun bouton de vérification personnelle n'a été actionné pendant ce contrôle. Ce point n'empêche pas de constater le Checkout test déjà exécuté, mais doit être réglé par le titulaire avant de nouvelles opérations sensibles sur le compte.
- Contrôles locaux relances le 29 novembre : `npm run check:types` reussi ; 18 tests ciblant les routes demo et Stripe Checkout reussis sur les projets Playwright desktop et mobile. Ils couvrent notamment la cle restreinte, le refus des cles live/objets livemode, l'appartenance, le montant/devise, les retours pending/expired et l'idempotency key. Les trois tests UI necessitant le serveur local n'ont pas ete inclus dans cette relance : le port 3001 etait reserve par le serveur Playwright de VS Code et aucun processus utilisateur n'a ete arrete. Ces tests locaux ne remplacent pas les controles live restant a faire.
- Autorisation utilisateur recue le 29 novembre pour configurer les seules variables de demonstration du contexte Production du site cible. Aucune variable Production n'a encore ete modifiee : les secrets du contexte branche sont proteges par Netlify Secrets Controller et ne sont pas relisibles via UI/CLI/API ; la nouvelle valeur de production devra donc provenir d'une cle dediee creee dans le projet Supabase de demonstration et d'une cle Stripe test restreinte. La session Supabase de ce navigateur demande une connexion et Stripe affiche encore « Vérifiez votre connexion » ainsi que les confirmations du titulaire. Ne pas reutiliser ni elargir les secrets de l'apercu.
- Recette restante avant cloture GYM-D1.10 : expiration, rejeu, persistance apres reconnexion et isolation entre testeurs. GYM-D1.9 reste non publie sur le domaine principal.
