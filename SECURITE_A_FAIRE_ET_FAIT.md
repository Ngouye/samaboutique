# Sécurité de SamaBoutik : à faire et déjà fait

Mis à jour le 28 novembre 2026.

Ce fichier liste **tout ce qui reste à faire** et **tout ce qui est déjà fait** pour la **sécurité** : comptes, réglages et protections du code.
La maintenance (sauvegardes, alertes d'erreurs, mise en ligne, pannes) est dans **`MAINTENANCE_A_FAIRE_ET_FAIT.md`**, la montée en charge dans **`SCALABILITE_A_FAIRE_ET_FAIT.md`**.
Cochez chaque case quand c'est fait : dans VS Code, remplacez `[ ]` par `[x]`.

> **Avant de taper quoi que ce soit dans Supabase, Vercel ou Northflank : désactivez la traduction automatique du navigateur.**
> Elle peut modifier des noms techniques sans prévenir. C'est déjà arrivé avec des variables sur Northflank.

---

## 1. À faire vous-même : comptes et réglages (environ 2 heures)

Aujourd'hui, le plus gros risque n'est pas dans le code : c'est qu'on vole l'un de vos comptes.

### 1.1 Double authentification sur tous les comptes (30 min)

Installez **Google Authenticator** ou **Microsoft Authenticator** sur votre téléphone, puis activez la double authentification sur :

- [ ] l'**email** qui sert à récupérer tous vos comptes (le plus important) ;
- [ ] **GitHub** : Settings → Password and authentication ;
- [ ] **Vercel** : Account Settings → Authentication ;
- [ ] **Supabase** : Account → Security ;
- [ ] **Northflank** : Account settings → Security ;
- [ ] **PayDunya** : paramètres du compte ;
- [ ] *(si vous l'utilisez)* **Sentry**.

Gardez les **codes de secours** de chaque site sur papier, ailleurs que dans votre téléphone.

### 1.2 Remplacer la clé secrète de Supabase (25 min)

- [ ] Ouvrez Supabase → Project Settings → **API Keys**.
  - **Si vous voyez des « secret keys »** : créez-en une nouvelle et notez-la. Faites les étapes ci-dessous, puis supprimez l'ancienne.
  - **Si vous n'avez que les anciennes clés `anon` et `service_role`** : pour changer la `service_role`, il faut régénérer le « JWT secret », et la clé `anon` change alors aussi. Mettez-la à jour sur **Vercel** (`VITE_SUPABASE_ANON_KEY`, puis redéployez le site) et dans l'**application mobile** (`EXPO_PUBLIC_SUPABASE_ANON_KEY`, puis reconstruisez l'application).
- [ ] Mettez la nouvelle clé sur **Northflank**, dans la variable `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Mettez-la aussi dans `server/.env` sur votre ordinateur.
- [ ] Redéployez le serveur, puis ouvrez `https://VOTRE-SERVEUR/health` : vous devez lire `"status":"OK"`.

### 1.3 Mots de passe des comptes administrateurs (5 min)

- [ ] Changez le mot de passe de **chaque** compte administrateur : au moins 12 caractères, et jamais réutilisé ailleurs.
- [ ] Ne l'envoyez jamais par message, email ou conversation.

### 1.4 Réglages de connexion dans Supabase (10 min)

Allez dans Supabase → **Authentication**.

- [ ] Mots de passe : longueur minimale de **8** caractères.
- [ ] Emails : confirmation **activée**.
- [ ] Multi-Factor : **TOTP** (code à 6 chiffres) activé.
- [ ] URL Configuration : seulement l'adresse de votre site, plus `localhost` si vous développez en local.

### 1.5 Code à 6 chiffres sur l'admin (5 min)

- [ ] Connectez-vous sur `/admin`, cliquez sur **Configurer maintenant**, scannez le QR code et saisissez le code.
- [ ] Vérifiez qu'à la connexion suivante, le code est bien demandé.

### 1.6 Serveur Northflank (5 min)

- [ ] `FRONTEND_URL` contient **uniquement** l'adresse de votre site (plusieurs adresses : séparées par des virgules). Pas de `localhost` en production.
- [ ] Les clés **PayDunya**, **WhatsApp** et **IA** ne se trouvent **que** sur Northflank. Jamais dans le code, jamais sur Vercel.
- [ ] Node **20.19 ou plus récent**.

### 1.7 GitHub (5 min)

- [ ] Le dépôt est **privé** : Settings → General → Danger Zone → visibilité.
- [ ] Les **alertes Dependabot** sont activées (Settings → Code security). GitHub vous préviendra si une bibliothèque utilisée devient dangereuse.

### 1.8 Contrôle automatique de Supabase (10 min)

- [ ] Supabase → **Advisors** → **Security Advisor** : notez ce qui apparaît en rouge ou en orange et faites-le corriger.

### 1.9 Facultatif, quand vous voulez (environ 1 h)

- [ ] **Captcha anti-robots (Cloudflare Turnstile)** : voir `GUIDE_SECURITE.md`, étape 6.

---

## 2. Corrections du code repérées lors de la vérification (à faire, puis à valider)

Ces points sont dans le code. Ils seront corrigés et testés avant toute mise en ligne.

- [ ] **Une boutique suspendue peut encore vendre (prioritaire).** Aujourd'hui, la suspension la retire seulement de l'annuaire : sa vitrine reste ouverte, et ses commandes et paiements fonctionnent encore.
  → Bloquer la vitrine, les nouvelles commandes et les paiements d'une boutique suspendue (base de données et serveur de paiement).
- [ ] **Anciens scripts SQL dangereux s'ils sont relancés.** Certaines fonctions sont écrites dans plusieurs fichiers : celle des courses du livreur l'est dans 5. Les plus anciens, comme `setup_driver.sql`, n'ont pas les protections actuelles. En exécuter un par erreur remplacerait la version sécurisée.
  → Les ranger dans un dossier « archives, ne pas exécuter », et garder une liste claire des scripts en vigueur.
- [ ] **Dossier des photos sans limite.** Il accepte n'importe quel type de fichier, de n'importe quelle taille.
  → Le limiter aux images JPEG, PNG et WebP de 5 Mo maximum (petit script SQL à exécuter dans Supabase).
- [ ] **Règles de sécurité du site trop larges.** Le site a le droit de contacter n'importe quelle adresse `https`.
  → Les limiter à Supabase, au serveur et aux fonds de carte, et ajouter une protection contre les formulaires piégés. Vérifier ensuite que la carte, les paiements et la vidéo fonctionnent toujours.
- [ ] **Application mobile** : 3 alertes de gravité moyenne dans un outil de construction (pas dans l'application installée par les clients).
  → Mettre les dépendances à jour.
- [ ] **Script de contrôle mensuel** : vérifie en une fois que toutes les tables sont protégées et que toutes les fonctions sensibles sont verrouillées.

---

## 3. Déjà fait ✅

Tout ceci est prêt dans le code. Les protections de la base ne s'appliquent qu'une fois les scripts SQL de `A_FAIRE.md` (étape 4) exécutés dans Supabase.

### Base de données (Supabase)
- ✅ Les **15 tables** sont protégées ligne par ligne (RLS) : chaque boutique ne voit que ses propres données.
- ✅ L'administration est réservée aux comptes admin, et ses données exigent la connexion avec le code à 6 chiffres.
- ✅ Les actions de l'admin (changement d'offre, suspension, suppression d'avis) sont enregistrées dans un journal.
- ✅ Le suivi de commande, la connexion des livreurs et le code PIN de livraison sont protégés contre les essais en rafale (blocage temporaire après plusieurs échecs).
- ✅ Les codes de connexion des livreurs sont stockés **chiffrés** (jamais en clair).
- ✅ Un commerçant ne peut pas lever lui-même la suspension de sa boutique.

### Paiements (PayDunya)
- ✅ Chaque notification de paiement est vérifiée par **signature**, puis **reconfirmée auprès de PayDunya**, et son **montant est contrôlé**.
- ✅ Le prix est **toujours recalculé par le serveur** à partir de la base, jamais pris dans le navigateur du client.
- ✅ Création de paiement limitée : 10 essais par 10 minutes et par adresse IP.

### Serveur (Northflank)
- ✅ En-têtes de sécurité (helmet).
- ✅ Limite générale de requêtes (300 par 15 minutes et par adresse IP).
- ✅ Seul votre site peut appeler le serveur (liste des adresses autorisées).
- ✅ Taille des données reçues limitée, et contenu vérifié avant traitement.
- ✅ Assistant IA réservé aux commerçants connectés, avec un quota par boutique et par forfait.

### Site (Vercel)
- ✅ HTTPS forcé (2 ans, sous-domaines compris).
- ✅ Le site ne peut pas être affiché à l'intérieur d'un autre site (protection contre les faux sites).
- ✅ Règles de contenu : les scripts ne viennent que de votre site et du captcha Cloudflare.
- ✅ Caméra, micro et paiement du navigateur bloqués ; position autorisée seulement pour votre site.
- ✅ Aucun code dangereux injecté dans les pages. Les textes des boutiques affichés sur la carte sont nettoyés.
- ✅ Connexion de l'admin avec double authentification (code à 6 chiffres), active une fois l'étape 1.5 faite.

### Code et outils
- ✅ Aucun mot de passe ni clé secrète écrit dans le code. Les fichiers `.env` sont exclus de GitHub ; `.env.production` ne contient que des adresses publiques.
- ✅ Les scripts d'administration (`create_admin.js`…) lisent leurs clés dans `server/.env`, jamais dans le code.
- ✅ Dépendances du **site** et du **serveur** : **aucune faille connue** (vérifié le 28 novembre 2026).
- ✅ Tests automatiques de sécurité, qui passent tous : données privées fermées, administration sous code à 6 chiffres, prix et paiements falsifiés rejetés, essais au hasard bloqués.

---

## 4. Contrôles de sécurité réguliers

| Quand | Durée | Quoi faire |
|---|---|---|
| Chaque mois | 20 min | Supabase → Advisors → **Security Advisor** ; alertes **Dependabot** sur GitHub ; script de contrôle mensuel (section 2) |
| Tous les 3 mois | 30 min | Revoir qui a accès à chaque compte (GitHub, Vercel, Supabase, Northflank, PayDunya) et retirer les accès inutiles ; vérifier que la double authentification est toujours active partout |
| À chaque nouvel admin ou départ | 10 min | Créer ou retirer le compte, et changer les mots de passe partagés |

Le reste de l'entretien régulier (sauvegardes, mises à jour, erreurs) est dans `MAINTENANCE_A_FAIRE_ET_FAIT.md`.

---

## 5. En cas de problème de sécurité

- **Une clé a pu fuiter** (envoyée par message, visible sur une capture, dépôt rendu public) : la remplacer tout de suite (voir 1.2 pour Supabase ; même principe pour PayDunya, WhatsApp et IA), puis redéployer le serveur.
- **Une boutique frauduleuse** : Admin → Boutiques → ouvrir la fiche → **Suspendre**. Tant que la correction de la section 2 n'est pas en ligne, la suspension la retire seulement de l'annuaire : sa vitrine et ses ventes continuent. En attendant, prévenez aussi PayDunya si des paiements sont en jeu.
- **Un compte admin suspect** (connexion inconnue) : changer son mot de passe, puis se déconnecter « partout » depuis le bouton de déconnexion. Vérifier le journal dans Admin → Système et journal.
- **Le site ou le serveur est saturé** (beaucoup de requêtes d'un coup) : les limites du serveur bloquent automatiquement les abus. Si cela dure, activer le captcha Turnstile (1.9) et regarder Sentry.
