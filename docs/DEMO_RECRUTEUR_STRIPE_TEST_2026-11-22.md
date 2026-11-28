# Parcours recruteur avec Checkout Stripe test

## Décision produit

Le site relié au portfolio sert à présenter le produit à des recruteurs. Il doit avoir une qualité de livraison production, mais le parcours public reste une démonstration : session sportive anonyme et temporaire, fixtures coach fictives, acceptation explicitement simulée, stockage sur le projet Supabase de démonstration et Checkout Stripe hébergé avec clés de test uniquement. Aucun paiement réel, virement Connect ou compte coach réel.

Le parcours ne doit pas être un formulaire unique qui prétend terminer toutes les étapes. Depuis l’accueil, le visiteur ouvre le parcours, démarre une session, parcourt les profils fictifs, choisit un créneau, voit le récapitulatif de la demande acceptée par le scénario, puis arrive sur la page Stripe Checkout en mode test. L’application ne recueille jamais les données de carte.

## Approches comparées

1. **Confirmation simulée dans l’application** : la solution actuelle est simple et isolée, mais ne montre pas l’étape de paiement hébergée demandée.
2. **Checkout test, sans preuve après retour** : permet de montrer Stripe, mais l’application ne peut pas annoncer qu’un paiement est réussi sur la seule base de l’URL de retour.
3. **Checkout test et vérification serveur du retour** (retenue) : Stripe héberge le formulaire ; un endpoint serveur récupère ensuite la Checkout Session avec la clé test et valide `livemode=false`, `status=complete`, `payment_status=paid`, la réservation, le propriétaire de session, le montant et la devise. Un webhook test pourra compléter le flux si la configuration dédiée le permet ; aucun résultat ne dépend du navigateur seul.

Les options 2 et 3 restent strictement en mode test. L’intégration ne doit jamais accepter une clé `sk_live_`, un objet `livemode=true`, une URL autre que `checkout.stripe.com`, ni utiliser un profil ou compte réel.

## Limites et exploitation

- Utiliser des clés Stripe test et une configuration de webhook test séparées des secrets de production. Les secrets résident uniquement dans les variables serveur du site démonstration ; aucun secret dans le dépôt ou le navigateur.
- Conserver les sessions, réservations et fixtures dans le projet Supabase dédié existant, avec l’isolation et l’effacement déjà testés. Le paiement de Stripe reste un objet de test.
- Marquer visiblement la démo sur toutes les étapes et avant la redirection Stripe ; indiquer les cartes de test officielles et rappeler de ne jamais saisir de vraie carte.
- Le contexte de déploiement primaire Netlify peut servir ce site public de démonstration uniquement si la cible est explicitement confirmée comme site recruteur et si ses variables sont exclusivement celles de la démo. La configuration inconnue d’un contexte ne doit pas être déduite du nom d’URL.
- Le retour Stripe ne doit pas effacer automatiquement la réservation ni l’historique de test. Le visiteur peut effacer lui-même sa session et ses données de démonstration.
- Le domaine public actuellement examiné sert encore `supabase=false`, `stripe=false`, et `/demo` retourne 404 ; cela ne sera réputé corrigé qu’après vérification du déploiement public et d’un parcours réel.

## Preuves et références

- Checkout hébergé et confirmation serveur/webhook : [Stripe — Checkout Sessions](https://docs.stripe.com/payments/checkout).
- Environnement test, cartes de test et interdiction des vraies cartes dans les essais : [Stripe — Testing](https://docs.stripe.com/testing).
- Portée des contextes Production, Deploy Preview et Branch Deploy : [Netlify — Deploy overview](https://docs.netlify.com/deploy/deploy-overview/) et [Netlify — Environment variables](https://docs.netlify.com/build/environment-variables/overview/).

## État d’implémentation — contrôle du 28 novembre 2026

Le candidat local possède maintenant les pages distinctes et l’intégration serveur Checkout test décrites ci-dessus. Les tests automatisés utilisent des doubles Supabase/Stripe et valident les états payé, en attente, expiré et les incohérences d’ownership/montant/devise. Ils n’établissent pas que la cible publique sert ce candidat ni qu’un secret de test est configuré.

La cible publique répond toujours `/demo` en 404 et son `/api/health` indique `supabase=false` et `stripe=false`. L’intégration demeure donc bloquée avant toute configuration ou publication distante. Le relevé détaillé des contrôles et de l’accès cloud est dans `docs/DEMO_STRIPE_TEST_PREFLIGHT_2026-11-28.md`.

\n