# Maintenance de SamaBoutik : à faire et déjà fait

Mis à jour le 28 novembre 2026.

Ce fichier liste **tout ce qui reste à faire** et **tout ce qui est déjà fait** pour la **maintenance** : sauvegardes, surveillance, mises à jour, mise en ligne et pannes.
La sécurité est dans **`SECURITE_A_FAIRE_ET_FAIT.md`**, la montée en charge (scalabilité) dans **`SCALABILITE_A_FAIRE_ET_FAIT.md`**.
Cochez chaque case quand c'est fait : dans VS Code, remplacez `[ ]` par `[x]`.

> **Avant de taper quoi que ce soit dans Supabase, Vercel ou Northflank : désactivez la traduction automatique du navigateur.**
> Elle peut modifier des noms techniques sans prévenir. C'est déjà arrivé avec des variables sur Northflank.

---

## 1. À faire vous-même : réglages (environ 1 h 30)

### 1.1 Sauvegardes (10 min)

- [ ] Passez Supabase en **formule Pro** (environ 25 $/mois ; vérifiez le prix sur leur site). Vous aurez une sauvegarde chaque jour et le projet ne se mettra plus en pause après quelques jours sans visite.
- [ ] Le lendemain, vérifiez dans Supabase → Database → **Backups** qu'une sauvegarde apparaît.

### 1.2 Alertes d'erreurs avec Sentry (1 h)

- [ ] Créez le compte et branchez le site et le serveur : voir `GUIDE_FIABILITE.md`, section 1 (réglages `VITE_SENTRY_DSN` sur Vercel et `SENTRY_DSN` sur Northflank).
- [ ] Activez la double authentification sur le compte Sentry.
- [ ] Activez les alertes par email : vous êtes prévenu dès qu'une erreur touche des clients.

### 1.3 Être prévenu si le site ou le serveur tombe (15 min)

- [ ] Créez un compte gratuit sur un service de surveillance (par exemple UptimeRobot).
- [ ] Ajoutez deux contrôles toutes les 5 minutes : l'adresse de votre **site**, et `https://VOTRE-SERVEUR/health` (le serveur doit répondre `"status":"OK"`).
- [ ] Choisissez l'alerte par email ou par SMS.

### 1.4 Performance de la base (10 min)

- [ ] Supabase → **Advisors** → **Performance Advisor** : notez ce qui apparaît en rouge ou en orange et faites-le corriger.

### 1.5 Tests automatiques sur GitHub (5 min)

- [ ] Sur GitHub, onglet **Actions** : vérifiez qu'après chaque envoi de code, les tests et la compilation passent au vert.
- [ ] Si une coche rouge apparaît, ne mettez pas cette version en ligne.

---

## 2. Mise en ligne

### Ce qui attend d'être mis en ligne
- [ ] Si ce n'est pas déjà fait : exécuter la **dernière version** de `livraisons_suivi.sql` dans Supabase (SQL Editor → coller → Run).
- [ ] Mettre en ligne les dernières modifications :
  - page « Boutiques près de moi » modernisée (radar, fiches, carte) ;
  - page d'administration adaptée à la tablette (menu en icônes, tableaux qui deviennent des fiches) ;
  - vidéo de présentation et bouton « Voir la vidéo » sur l'accueil ;
  - correction de la barre de navigation de l'accueil.

### À chaque mise en ligne
- [ ] **Avant** : lancer `npm test`. Si un test échoue, ne pas déployer.
- [ ] **Si un script SQL accompagne la version** : l'exécuter dans Supabase dans l'ordre indiqué, **après** le redéploiement du serveur quand le guide le demande.
- [ ] **Après** : refaire la vérification de `A_FAIRE.md`, **étape 7** (commande, paiement test, livraison avec code PIN, connexion admin avec le code).

---

## 3. Déjà fait ✅

### Fiabilité
- ✅ **254 tests automatiques**, qui passent tous : inscription, commande, livraison, paiement, avis, sécurité, affichage. Ils tournent sur une base de test, sans jamais toucher à la vraie.
- ✅ Les tests et la compilation se lancent **automatiquement sur GitHub** à chaque envoi de code (`.github/workflows/tests.yml`).
- ✅ Le serveur a une adresse de contrôle, `/health`, qui dit s'il fonctionne.
- ✅ Les notifications WhatsApp qui échouent sont **renvoyées automatiquement** (après 1, 5, 15 puis 60 minutes, jusqu'à 5 essais). Les échecs restants sont visibles dans Admin → Système et journal.
- ✅ Surveillance des erreurs prête dans le site et le serveur (Sentry). Il ne manque que la clé (1.2).

### Coupures internet
- ✅ Un bandeau prévient quand la connexion tombe, puis quand elle revient.
- ✅ Les messages d'erreur réseau sont clairs (« Connexion internet perdue… ») au lieu d'un message technique.
- ✅ Si le serveur de paiement ne répond pas, le client voit un message et peut payer à la livraison.
- ✅ Sans connexion, une page « Pas de connexion internet » remplace l'erreur du navigateur.
- ✅ Après une mise en ligne, la page se recharge **une seule fois** pour prendre la nouvelle version. Rien de périmé ne reste en mémoire.

### Suivi de l'activité (admin)
- ✅ Onglet « **À surveiller** » : commandes en attente depuis plus de 24 h, abonnements qui expirent, WhatsApp en échec, avis négatifs, ruptures de stock, boutiques non localisées.
- ✅ **Export CSV** de chaque onglet (boutiques, commandes, clients, produits, livreurs, paiements, avis).
- ✅ Journal des actions de l'administration (changements d'offre, suspensions, suppressions d'avis).

### Documentation
- ✅ Guides existants : `A_FAIRE.md` (mise en route), `DEPLOIEMENT.md`, `GUIDE_VERCEL.md`, `GUIDE_NORTHFLANK.md`, `GUIDE_PAYDUNYA.md`, `GUIDE_FIABILITE.md`, `GUIDE_NOUVELLES_FONCTIONNALITES.md`.

---

## 4. Entretien régulier

| Quand | Durée | Quoi faire |
|---|---|---|
| Chaque semaine | 15 min | Admin → onglet « À surveiller » ; Admin → Système (WhatsApp en échec) ; erreurs Sentry |
| Chaque mois | 30 à 45 min | Supabase → Advisors → **Performance Advisor** ; vérifier qu'une sauvegarde récente existe ; mettre à jour les dépendances (site, serveur, application mobile), puis `npm test` ; regarder l'espace utilisé dans Supabase (base et photos) |
| Tous les 3 mois | 1 h | **Restaurer une sauvegarde** sur un projet de test pour vérifier qu'elle marche ; relire ce fichier et cocher ce qui est fait |
| À chaque mise en ligne | 15 min | Section 2 : `npm test` avant, vérification de l'étape 7 de `A_FAIRE.md` après |

Les contrôles de sécurité réguliers sont dans `SECURITE_A_FAIRE_ET_FAIT.md`, section 4, et le suivi de la croissance dans `SCALABILITE_A_FAIRE_ET_FAIT.md`, section 5.

---

## 5. En cas de panne

- **Le site affiche une erreur après une mise en ligne** : Vercel → Deployments → choisissez la version précédente → **Instant Rollback**. Le site revient en une minute. Corrigez ensuite tranquillement.
- **Le serveur ne répond plus** (`/health` en erreur, paiements en ligne indisponibles) : Northflank → le service → **Logs** pour voir l'erreur, puis redémarrez-le.
  - Vérifiez que les variables n'ont pas été modifiées, notamment par la traduction automatique du navigateur.
  - Si la panne vient d'une nouvelle version, redéployez la version précédente.
  - En attendant, les clients peuvent toujours payer à la livraison.
- **Supabase est en pause ou très lent** : sur la formule gratuite, ouvrez le projet et cliquez sur **Restore project**. La formule Pro (1.1) évite ces pauses.
- **Une donnée a été supprimée par erreur** : restaurez la sauvegarde de la veille (Supabase → Database → Backups). Attention : tout ce qui a été fait depuis cette sauvegarde est perdu. Cela suppose la formule Pro (1.1).
- **Beaucoup de messages WhatsApp en échec** : Admin → Système et journal pour voir la raison. Une clé WhatsApp expirée se remplace sur Northflank, suivie d'un redémarrage du serveur.
- **Le site devient lent avec beaucoup de commandes** : voir `SCALABILITE_A_FAIRE_ET_FAIT.md`. Supabase → Advisors → Performance Advisor indique aussi les requêtes trop lentes.
