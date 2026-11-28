# Scalabilité de SamaBoutik : à faire et déjà fait

Mis à jour le 28 novembre 2026.

La **scalabilité**, c'est la capacité de la plateforme à grandir sans ralentir ni se tromper : plus de boutiques, plus de commandes, plus de visiteurs et plus de livraisons en même temps. C'est aussi sa capacité à **tenir pendant des années** (section 6).
Ce fichier liste **tout ce qui reste à faire** et **tout ce qui est déjà fait**.
La sécurité est dans `SECURITE_A_FAIRE_ET_FAIT.md`, la maintenance dans `MAINTENANCE_A_FAIRE_ET_FAIT.md`.
Cochez chaque case quand c'est fait : dans VS Code, remplacez `[ ]` par `[x]`.

> **Avant de taper quoi que ce soit dans Supabase, Vercel ou Northflank : désactivez la traduction automatique du navigateur.**

---

## 1. Où en est la plateforme aujourd'hui

| Partie | Rôle | Capacité |
|---|---|---|
| **Site (Vercel)** | Pages, images, vidéo | ✅ Grandit tout seul : les pages sont servies depuis des serveurs partout dans le monde. |
| **Base de données (Supabase)** | Boutiques, produits, commandes, livraisons | ⚠️ **C'est le point à surveiller.** Toutes les pages l'interrogent. Les corrections de la section 3 réduisent fortement son travail. |
| **Serveur (Northflank)** | Paiements, WhatsApp, assistant IA | ✅ Léger. Il suffit pour démarrer ; une deuxième copie demande une petite correction (section 3, point 7). |
| **Photos (Supabase Storage)** | Images des produits | ✅ Allégées avant l'envoi. Surveiller l'espace utilisé. |
| **WhatsApp** | Notifications | ⚠️ Le nombre de messages par jour dépend de votre compte (section 2.4). |

### Quand agir (repères indicatifs)

| Étape | Ce qu'il faut avoir fait |
|---|---|
| **Avant les vrais clients** | Corrections 1, 2 et 3 de la section 3 ; formules payantes Supabase et Vercel (section 2) |
| **Vers 50 boutiques actives ou 200 commandes par jour** | Corrections 4 et 5 ; suivi mensuel de la section 5 |
| **Vers 500 boutiques ou 1 000 commandes par jour** | Corrections 6 et 7 ; base Supabase plus puissante (section 2.1) ; deux copies du serveur |
| **Sur plusieurs années** | Section 6 : nom de domaine, nettoyage automatique des données, versions à jour, base de test |

---

## 2. À faire vous-même : abonnements et réglages (environ 1 heure)

### 2.1 Supabase (15 min)
- [ ] Passer en **formule Pro** (voir `MAINTENANCE_A_FAIRE_ET_FAIT.md`, 1.1). Elle apporte plus de capacité, des sauvegardes et la fin des mises en pause.
- [ ] Une fois par mois, regarder la page **Usage** : taille de la base, espace des photos, trafic sortant. Au-delà de 80 % d'une limite, agir.
- [ ] Quand la base ralentit (Performance Advisor, pages lentes), augmenter la puissance : Project Settings → **Compute and Disk**. Le changement se fait en quelques minutes.

### 2.2 Vercel (10 min)
- [ ] Vérifier la formule. La formule gratuite (Hobby) est prévue pour un **usage personnel, non commercial**. Pour une plateforme qui vend, passez en **Pro** (environ 20 $/mois ; vérifiez le prix sur leur site).
- [ ] Une fois par mois : Vercel → **Usage**, en particulier la bande passante. La vidéo de présentation pèse 9,3 Mo par lecture (elle ne se charge que si le visiteur clique dessus).

### 2.3 Northflank (15 min)
- [ ] Vérifier que le service a assez de mémoire et de processeur : onglet **Metrics**. S'il dépasse souvent 70 %, prendre une taille au-dessus.
- [ ] Activer le **contrôle de santé** sur l'adresse `/health`, avec redémarrage automatique si le serveur ne répond plus.

### 2.4 WhatsApp (15 min)
- [ ] Si vous utilisez l'API officielle de Meta : **faire vérifier votre entreprise** dans Meta Business. Un nouveau numéro ne peut envoyer qu'un nombre limité de messages par jour, et la limite monte avec la vérification et la qualité des messages.
- [ ] Surveiller les échecs dans Admin → Système et journal.

### 2.5 Assistant IA (5 min)
- [ ] Dans la console de votre fournisseur d'IA, vérifier les limites de votre compte (nombre de demandes par minute) et le budget mensuel. Les quotas par forfait de SamaBoutik protègent déjà contre les abus.

---

## 3. Corrections du code (à faire, puis à valider)

Elles seront testées avec des centaines de commandes simulées avant toute mise en ligne, sans toucher à la vraie base.

- [ ] **1. Au-delà de 1 000 lignes, les chiffres deviennent faux (prioritaire).** Supabase coupe toute réponse à 1 000 lignes sans prévenir. Aujourd'hui :
  - le tableau de bord d'une boutique charge **toutes** ses commandes et tous ses produits d'un coup ;
  - l'admin charge les commandes **de l'année de toute la plateforme** ;
  - la vitrine charge **tous** les produits de la boutique.

  → Charger par pages (les plus récents d'abord, « voir plus ») et faire calculer les totaux (chiffre d'affaires, bilan du jour, statistiques) par la base.
- [ ] **2. Index manquants** (ils accélèrent les recherches) : commandes et produits triés par date, avis d'un produit dans la vitrine, commandes par date pour l'admin.
  → Script SQL à exécuter dans Supabase.
- [ ] **3. Rechargements trop fréquents.** Chaque tableau de bord ouvert recharge tout (produits, commandes, livreurs) toutes les 30 secondes et à chaque nouvelle commande. Avec 100 boutiques connectées, la base travaille beaucoup pour rien.
  → Ne mettre à jour que la commande qui a changé, et garder la vérification toutes les 30 secondes seulement si le temps réel est coupé.
- [ ] **4. Statistiques de l'admin calculées par la base.** Aujourd'hui, le navigateur de l'admin reçoit une année de commandes pour faire ses calculs.
  → La base renvoie directement les totaux par jour, par statut et par moyen de paiement.
- [ ] **5. Grands catalogues dans la vitrine.** Une boutique de plusieurs centaines de produits charge tout d'un coup, ce qui est lent sur un téléphone en 3G.
  → Afficher les 48 premiers produits, puis la suite au fil du défilement.
- [ ] **6. Suivi de livraison en direct.** Le téléphone du client redemande la position du livreur toutes les 6 secondes. Avec des centaines de livraisons en même temps, cela fait beaucoup de demandes.
  → La position est envoyée au client seulement quand elle change (temps réel).
- [ ] **7. Serveur en plusieurs copies.** Les limites anti-abus (nombre de requêtes) sont gardées dans la mémoire de chaque copie du serveur : avec deux copies, chacune compte de son côté.
  → Les garder dans la base, pour qu'elles restent justes quel que soit le nombre de copies.

---

## 4. Déjà fait ✅

### Site
- ✅ Servi par Vercel depuis des serveurs répartis dans le monde : le nombre de visiteurs n'est pas un problème.
- ✅ Les pages sont découpées : chaque visiteur ne télécharge que la page qu'il ouvre.
- ✅ Images, logos, polices et vidéos gardés en mémoire par les navigateurs (règle de cache dans `vercel.json`).
- ✅ La vidéo de présentation ne se télécharge que si le visiteur clique dessus.
- ✅ Les photos des produits sont **allégées** avant l'envoi (« Photo allégée : … »).

### Base de données
- ✅ Le site et le serveur passent par l'API de Supabase, sans connexion directe à la base : pas de limite de connexions à gérer.
- ✅ Les prix et les totaux des commandes sont calculés dans la base.
- ✅ Le temps réel est filtré par boutique : chaque commerçant ne reçoit que ses propres commandes.
- ✅ La position du livreur est envoyée au plus toutes les 8 secondes (plus tôt s'il a bougé de 25 m, toutes les 20 secondes s'il est arrêté). Elle **remplace** la précédente au lieu de s'accumuler : une seule ligne par livraison.
- ✅ L'annuaire des boutiques renvoie au plus 2 000 boutiques par demande.
- ✅ Index déjà en place : commandes par boutique et par statut, produits par boutique et visibilité, historique des commandes, file des notifications.

### Serveur
- ✅ La file des messages WhatsApp fonctionne même avec plusieurs copies du serveur : un message ne part jamais deux fois.
- ✅ Les messages en échec sont renvoyés automatiquement (jusqu'à 5 essais).
- ✅ Limites anti-abus sur les paiements et sur toutes les requêtes, quotas de l'assistant IA par forfait.
- ✅ Taille des données reçues limitée.

### Contrôle
- ✅ 254 tests automatiques, lancés à chaque envoi de code sur GitHub.

---

## 5. Suivi de la croissance (chaque mois, 30 min)

| Où regarder | Quoi | Quand agir |
|---|---|---|
| Supabase → **Usage** | Taille de la base, photos, trafic | Au-delà de 80 % d'une limite |
| Supabase → **Advisors → Performance Advisor** | Requêtes lentes, index conseillés | Dès qu'un point rouge apparaît |
| Supabase → **Reports** | Charge de la base (processeur, mémoire) | Si elle dépasse souvent 70 % : base plus puissante (2.1) |
| Vercel → **Usage** | Bande passante, nombre de visites | Au-delà de 80 % de la formule |
| Northflank → **Metrics** | Processeur et mémoire du serveur | Si souvent au-dessus de 70 % : taille au-dessus, ou deuxième copie (après la correction 7) |
| Admin → **Vue d'ensemble** | Boutiques, commandes par jour | Comparer aux repères de la section 1 |
| Admin → **Système et journal** | Messages WhatsApp en échec | Si les échecs augmentent : limites WhatsApp (2.4) |

---

## 6. Tenir à long terme (plusieurs années)

Les sections précédentes permettent de grandir. Celle-ci évite qu'avec le temps la plateforme devienne fragile, chère ou difficile à faire évoluer.

### 6.1 À faire vous-même

**Votre propre nom de domaine (le plus important, 1 h)**
- [ ] Acheter un nom à vous (par exemple `samaboutik.sn` ou `samaboutik.com`), avec **renouvellement automatique**.
- [ ] Le brancher sur Vercel (Settings → Domains), et garder l'ancienne adresse en redirection.
- [ ] Mettre la nouvelle adresse partout : `FRONTEND_URL` sur Northflank, Supabase → Authentication → URL Configuration, adresses de retour PayDunya.

*Pourquoi :* le site vit aujourd'hui sur `samaboutik-nine.vercel.app`, une adresse prêtée par Vercel. Les commerçants impriment des affiches avec des QR codes et partagent leurs liens : plus vous attendez, plus il y a de liens à faire suivre en cas de changement.

**Ne jamais perdre l'accès à vos comptes (30 min)**
- [ ] Ajouter une **deuxième personne de confiance** comme administrateur sur les comptes vitaux : nom de domaine, Vercel, Supabase, Northflank, PayDunya, GitHub.
- [ ] Ranger dans un endroit sûr la liste des comptes, des codes de secours et l'ordre des opérations (guides du projet).

**Garder les coûts sous contrôle (15 min)**
- [ ] Activer les **limites de dépenses** : Supabase (*Spend cap*) et Vercel (*Spend Management*).
- [ ] Noter chaque mois le coût total (Supabase, Vercel, Northflank, WhatsApp, IA, domaine) et le comparer aux abonnements encaissés (Admin → Abonnements et offres).

**Une base de test (30 min)**
- [ ] Créer un **deuxième projet Supabase**, gratuit, réservé aux essais. Chaque nouveau script SQL y est exécuté et testé avant d'aller sur la vraie base.

**Supprimer ce qui ne sert plus (10 min)**
- [ ] Supabase → **Edge Functions** : si `paydunya-checkout` et `paydunya-webhook` y sont déployées, les supprimer. Les paiements passent par le serveur Northflank. Deux circuits de paiement en parallèle, c'est deux fois plus de choses à surveiller.

### 6.2 Corrections du code pour le long terme (à faire, puis à valider)

- [ ] **Des données s'accumulent sans fin.** Les traces anti-abus (`security_attempts`) et l'historique des messages WhatsApp (`notification_outbox`) ne sont jamais nettoyés.
  → Nettoyage automatique : traces anti-abus de plus de 30 jours, messages envoyés de plus de 6 mois. Les positions des livreurs (2 jours) et les sessions expirées sont déjà nettoyées.
- [ ] **Les photos supprimées restent stockées.** Supprimer un produit, ou changer sa photo, laisse l'ancienne image dans le stockage. L'espace utilisé (et donc le coût) grossit pour rien.
  → Supprimer la photo en même temps que le produit, et faire un nettoyage des photos orphelines existantes.
- [ ] **L'adresse du site est écrite en dur** à plusieurs endroits : image de partage sur les réseaux, QR code de l'accueil, carte de l'application mobile.
  → Une seule adresse à régler, pour que le passage au nouveau nom de domaine (6.1) se fasse sans oubli.
- [ ] **Une trentaine de scripts SQL à la racine du projet**, dont plusieurs redéfinissent les mêmes fonctions.
  → Un dossier unique de scripts **numérotés dans l'ordre**, qui décrit exactement l'état de la base. Cela permet de recréer la base de test (6.1) en une fois. Les anciens scripts vont aux archives (voir aussi `SECURITE_A_FAIRE_ET_FAIT.md`, section 2).
- [ ] **Version de Node du serveur** : le serveur tourne sur Node 22, qui ne sera plus suivi (plus de correctifs de sécurité) fin **avril 2027**.
  → Passer à Node 24 avant cette date, tests à l'appui.

### 6.3 Déjà fait ✅
- ✅ Les positions des livreurs de plus de 2 jours et les sessions de livreurs expirées sont supprimées automatiquement.
- ✅ Bibliothèques récentes : React 19, Vite, Express 5, Expo 58.
- ✅ Serveur emballé dans un conteneur (`server/Dockerfile`) : il peut changer d'hébergeur sans réécriture.
- ✅ 254 tests automatiques : chaque évolution future est vérifiée sur tous les parcours (commande, paiement, livraison, sécurité).
- ✅ Guides écrits pour chaque partie (mise en route, Vercel, Northflank, PayDunya, fiabilité, sécurité) : quelqu'un d'autre peut reprendre le projet.
- ✅ Export CSV de toutes les données depuis l'admin : vous n'êtes jamais prisonnier d'un outil.

### 6.4 Calendrier sur l'année

| Quand | Quoi faire |
|---|---|
| Chaque année | Mettre à jour **Expo** (l'application mobile) : Google Play et l'App Store exigent régulièrement des versions récentes pour accepter les mises à jour. |
| Chaque année | Mettre à jour les grandes bibliothèques (React, Vite, Express), sur la base de test d'abord, puis `npm test`. |
| Chaque année | Vérifier le renouvellement du **nom de domaine** et des abonnements (Supabase, Vercel, Northflank). |
| Avant avril 2027 | Passer le serveur de Node 22 à **Node 24**. |
| Quand la base dépasse plusieurs millions de commandes | Ranger les commandes de plus de 2 ans dans une table d'archives, consultable depuis l'admin. |
