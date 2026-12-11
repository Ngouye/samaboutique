# Guide : les 3 nouvelles fonctionnalités de Jaay ak Jënd

1. **Notifications WhatsApp automatiques** : le marchand et le client sont prévenus à chaque étape d'une commande.
2. **« Boutiques près de moi »** : un annuaire public avec une carte, à l'adresse `/boutiques`.
3. **Suivi du livreur en direct** : le client voit le livreur avancer sur une carte, avec l'heure d'arrivée estimée.

---

## 1. Mise en route (dans cet ordre)

### Étape 1 — La base de données
Dans Supabase, ouvrez **SQL Editor** et exécutez `new_features.sql`. Les scripts `security_fixes.sql`, `security_fixes_2.sql` et `admin_locations.sql` doivent déjà avoir été exécutés.

> Si vous relancez un jour `admin_locations.sql`, relancez ensuite `new_features.sql`.
>
> Exécutez ensuite `security_fixes_3.sql`, `stock_et_annuaire.sql` (gestion du stock, WhatsApp et adresse dans l'annuaire) puis `paiements_et_ia.sql` (opérateur de paiement, compteur de l'assistant IA), `suivi_commande.sql` (suivi de commande quelle que soit l'écriture du numéro) `produits_brouillons.sql` (produits en brouillon, publication programmée) et `admin_complet.sql` (administration complète : commandes, clients, produits, livreurs, avis, paiements, système, changement d'offre, journal), puis `acompte_livraison.sql` (acompte de 10 % pour le paiement à la livraison, voir section 10) **après** avoir mis en ligne le nouveau site et le nouveau serveur. Si vous relancez `new_features.sql` ou `stock_et_annuaire.sql`, relancez ensuite les scripts qui les suivent, dans cet ordre.

### Étape 2 — Le serveur (dossier `server/`)
1. Ajoutez les variables ci-dessous chez votre hébergeur (Render, Railway…) ou dans `server/.env`.
2. Redéployez le serveur.

| Variable | Rôle | Obligatoire ? |
|---|---|---|
| `WHATSAPP_PROVIDER` | `meta` ou `ultramsg` (voir section 2) | Pour WhatsApp |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Si `meta` | Pour WhatsApp |
| `ULTRAMSG_INSTANCE_ID`, `ULTRAMSG_TOKEN` | Si `ultramsg` | Pour WhatsApp |
| `FRONTEND_URL` | Adresse du site (déjà utilisée) : sert aussi aux liens envoyés sur WhatsApp | Oui |
| `ANTHROPIC_API_KEY` | Assistant IA : rédaction des fiches produit (section 7) | Pour l'assistant |
| `PHOTOROOM_API_KEY` | Assistant IA : photos studio (section 7) | Pour l'assistant |

Ces clés restent **uniquement sur le serveur**. Ne les mettez jamais dans les variables Vercel du site.

Sans ces clés, les notifications WhatsApp sont simplement désactivées : le reste du site fonctionne normalement.

### Étape 3 — Le site
Redéployez le site (Vercel).

---

## 2. Notifications WhatsApp

### Messages envoyés

| Moment | Destinataire | Contenu |
|---|---|---|
| Nouvelle commande (paiement à la livraison) ou paiement Wave / OM confirmé | Marchand | Client, téléphone, adresse, articles, total |
| Même moment | Client | Confirmation, total, **code de livraison**, lien de suivi |
| Le livreur accepte la course | Client | Nom et numéro du livreur, lien pour le suivre en direct |
| Commande livrée | Client | Remerciement et lien vers la boutique |
| Commande annulée | Client | Information et numéro de la boutique |

Chaque marchand peut couper ses alertes ou celles de ses clients dans **Paramètres → Notifications WhatsApp**. Il y voit aussi l'historique de ses derniers messages.

### Fonctionnement
- La base place chaque message dans une file d'attente (table `notification_outbox`), puis le serveur l'envoie dans les secondes qui suivent.
- En cas d'échec, le serveur réessaie jusqu'à 5 fois (après 1, 5, 15 puis 60 minutes).
- Un message non envoyé au bout de 12 heures est abandonné.
- Un même numéro client ne reçoit pas plus de 6 messages par heure. Cela évite qu'un inconnu utilise la boutique pour harceler quelqu'un.
- Une panne de WhatsApp ne bloque **jamais** une commande.

### Option A — API officielle de Meta (recommandée)
C'est la solution officielle : aucun risque de blocage du numéro.

1. Créez un compte sur business.facebook.com, puis une application WhatsApp sur developers.facebook.com.
2. Ajoutez un numéro dédié à Jaay ak Jënd. Récupérez son **Phone number ID** et un **jeton permanent** (utilisateur système).
3. Créez les 5 modèles ci-dessous dans WhatsApp Manager (catégorie **Utilitaire**, langue **Français**). Utilisez exactement les noms et l'ordre des variables indiqués, puis attendez leur validation par Meta.
4. Renseignez `WHATSAPP_PROVIDER=meta`, `WHATSAPP_TOKEN=…` et `WHATSAPP_PHONE_NUMBER_ID=…`.

**`samaboutik_nouvelle_commande`**
```
🛍️ Nouvelle commande sur {{1}} ! Réf. #{{2}}
Client : {{3}} ({{4}})
Articles : {{5}}
Total : {{6}} — {{7}}
Livraison : {{8}}
Gérez-la depuis votre tableau de bord Jaay ak Jënd.
```

**`samaboutik_commande_confirmee`**
```
Bonjour {{1}} 👋 Votre commande #{{2}} chez {{3}} est bien reçue ✅
Total : {{4}} ({{5}})
🔐 Votre code de livraison : {{6}}. Donnez-le au livreur seulement quand vous avez reçu votre colis.
Suivre ma commande : {{7}}
Jërëjëf !
```

**`samaboutik_commande_en_route`**
```
🛵 Votre commande #{{1}} de {{2}} est en route !
Livreur : {{3}}
Suivez-le en direct : {{4}}
🔐 Préparez votre code : {{5}}. À tout de suite !
```

**`samaboutik_commande_livree`**
```
✅ Commande #{{1}} livrée ! Merci d'avoir choisi {{2}} 🙏
Donnez votre avis : {{3}}
Jërëjëf, ba beneen yoon !
```

**`samaboutik_commande_annulee`**
```
❌ Votre commande #{{1}} chez {{2}} a été annulée.
Pour toute question, contactez la boutique : {{3}}. Merci de votre compréhension.
```

Réglages facultatifs :
- `WHATSAPP_TEMPLATE_LANG` : `fr` par défaut.
- `WHATSAPP_TEMPLATE_PREFIX` : `samaboutik_` par défaut.
- `WHATSAPP_GRAPH_VERSION` : `v23.0` par défaut.

### Option B — UltraMsg (plus rapide à démarrer)
UltraMsg relie un numéro WhatsApp ordinaire au serveur par QR code. Les messages partent en texte libre, sans validation de modèles.

1. Créez une instance sur ultramsg.com et scannez le QR code avec le téléphone de Jaay ak Jënd.
2. Renseignez `WHATSAPP_PROVIDER=ultramsg`, `ULTRAMSG_INSTANCE_ID=…` et `ULTRAMSG_TOKEN=…`.

⚠️ Ce n'est pas l'API officielle : WhatsApp peut bloquer un numéro qui envoie beaucoup de messages. Utilisez un numéro dédié et passez à Meta quand le volume grandit.

---

## 3. Annuaire « Boutiques près de moi »

- **Page publique** : `/boutiques`, avec un lien « Boutiques » dans le menu de la page d'accueil.
- **Recherche** : par nom, catégorie ou ville. Le bouton **« Autour de moi »** classe les boutiques de la plus proche à la plus éloignée.
- **Quelles boutiques apparaissent** : seules celles qui l'ont **accepté**, qui sont localisées, qui ont au moins un produit et qui ne sont pas suspendues. On ne montre ni le numéro de téléphone ni les informations de paiement.
- **Comment une boutique s'inscrit** :
  - à l'inscription, une case cochée par défaut apparaît dès que la boutique est localisée ;
  - plus tard, dans **Paramètres → Localisation → « Apparaître dans Boutiques près de moi »**.
  - Les boutiques déjà existantes n'y figurent pas tant que leur marchand ne l'a pas activé.
- **Argument de vente** : les boutiques **Pro et Premium** apparaissent « À la une », en premier, avec une couronne.

---

## 4. Suivi du livreur en direct

1. **Côté livreur** : dès qu'il accepte une course, sa page affiche « Le client vous suit en direct ».
   - La position est envoyée toutes les 8 secondes environ, ou plus tôt s'il a bougé de plus de 25 m.
   - L'écran reste allumé si le téléphone le permet.
   - **Il doit garder la page ouverte** : les navigateurs coupent le GPS en arrière-plan.
2. **Côté client** : dans « Suivre ma commande », une carte montre le livreur qui se déplace en douceur, son trajet, l'adresse de livraison (si le client a partagé sa position GPS à la commande), la distance et l'heure d'arrivée estimée. La carte se met à jour toutes les 6 secondes.
3. **Lien WhatsApp** : le lien reçu par le client ouvre directement le suivi avec son numéro déjà rempli. Il n'a plus qu'à saisir son code.
4. **Confidentialité** :
   - la position n'est visible que pendant la course ;
   - seul le livreur assigné peut l'envoyer ;
   - elle est effacée au bout de 2 jours ;
   - le marchand peut voir la position de ses propres livreurs.

---

## 5. Mots-clés des produits

Dans la fiche produit, le marchand peut ajouter des **mots-clés** (par exemple : boubou, tabaski, bazin). La recherche de la vitrine les utilise en plus du nom du produit.

---

## 6. Fichiers ajoutés ou modifiés

- **Base de données** : `new_features.sql`
- **Serveur** :
  - `server/lib/whatsapp.js`, `notificationMessages.js`, `notificationWorker.js`, `supabase.js`, `catalog.js`
  - `server/index.js`
- **Site — nouvelle page** : `src/pages/Directory.jsx`
- **Site — composants** :
  - `src/components/directory/DirectoryMap.jsx`
  - `src/components/shop/LiveDeliveryMap.jsx`
  - `src/components/driver/LiveLocationShare.jsx`
  - `src/components/dashboard/SmartSettings.jsx`, `TagsInput.jsx`
- **Site — pages modifiées** : `PublicShop.jsx`, `DriverDashboard.jsx`, `MerchantDashboard.jsx`, `Register.jsx`, `Landing.jsx`, `App.jsx`, `AuthContext.jsx`, `index.css`

---

## 7. Assistant IA des fiches produit

Dans la fiche d'un produit (ajout ou modification), un encadré **Assistant IA** apparaît dès qu'il y a une photo.

**Remplir la fiche avec l'IA.** L'IA (Claude, d'Anthropic) regarde la photo et propose :
- le nom ;
- une description de 2 à 4 phrases ;
- la catégorie ;
- les caractéristiques (taille, couleur, matière…) ;
- des mots-clés pour la recherche.

Le marchand peut ajouter une précision (« bazin riche », « taille 42 »…).

L'IA ne décrit que ce qu'elle voit : elle n'invente ni marque, ni prix, ni garantie. Le prix et le stock restent à saisir par le marchand, qui relit et corrige avant d'enregistrer. Si la photo ne montre pas un produit (floue, capture d'écran…), l'IA le dit et rien n'est rempli.

**Créer la photo studio.** Photoroom détoure le **vrai** produit et le pose sur un fond au choix :
- studio blanc ;
- marbre ;
- bois et plantes ;
- tissu wax.

Le produit n'est jamais redessiné : le client reçoit bien ce qu'il voit. Le marchand compare et choisit « Utiliser » ou « Garder l'originale ».

**Limites par mois** (comptées par le serveur, remises à zéro le 1er de chaque mois) :

| Forfait | Fiches IA | Photos studio |
|---|---|---|
| Débutant | 30 | 10 |
| Pro | 300 | 100 |
| Premium | 1000 | 300 |

Il y a aussi une limite par heure (40 fiches, 20 photos), contre les abus.

**Coûts approximatifs pour vous** :
- une fiche IA coûte environ 0,01 à 0,03 $ (Anthropic) ;
- une photo studio coûte environ 0,10 $ (Photoroom).

Pensez à fixer un plafond de dépenses dans les deux consoles.

**Mise en route** :
1. Créez une clé sur console.anthropic.com et une clé sur photoroom.com/api.
2. Ajoutez `ANTHROPIC_API_KEY` et `PHOTOROOM_API_KEY` sur le serveur, jamais dans Vercel.
3. Lancez `npm install` dans `server/`, puis redéployez le serveur.

On peut n'activer que l'une des deux fonctions : seule celle dont la clé est réglée apparaît.

---

## 8. Affiche pour WhatsApp

Sur chaque carte produit du tableau de bord, le bouton **Créer une affiche** (mégaphone) fabrique une image prête à publier :
- la photo, le nom et le prix ;
- les moyens de paiement ;
- l'adresse de la boutique et un **QR code**.

Deux formats sont proposés :
- **Statut** (9:16), pour le statut WhatsApp ;
- **Publication** (carré), pour Facebook et Instagram.

Sur téléphone, **Partager** ouvre directement WhatsApp avec l'image et le lien. Sur ordinateur, **Télécharger** enregistre l'image. L'affiche est créée dans le navigateur : elle ne coûte rien.

---

## 9. Choix du moyen de paiement

Au moment de commander, le client choisit :
- **À la livraison** (espèces au livreur) ;
- **Wave** ;
- **Orange Money** ;
- **Free Money** ;
- **Wizall Money**.

Pour un paiement mobile, la page sécurisée PayDunya s'ouvre directement sur l'opérateur choisi. L'opérateur est enregistré avec la commande : il s'affiche dans le tableau de bord du marchand et chez le livreur (« Déjà payé (Wave) »).

Ces quatre opérateurs doivent être activés dans le compte PayDunya.

Tant que `paiements_et_ia.sql` n'a pas été exécuté, le paiement fonctionne quand même, mais l'opérateur n'est pas enregistré.

**Fichiers** :
- `paiements_et_ia.sql` ;
- `server/routes/ai.js`, `server/lib/aiQuota.js`, `server/lib/productCategories.js`, `server/routes/payment.js` ;
- `src/components/dashboard/AiProductAssistant.jsx`, `ProductPoster.jsx` ;
- `src/utils/aiAssistant.js`, `src/utils/payments.js`.

## 10. Acompte de 10 % pour le paiement à la livraison

Quand le client choisit **À la livraison** :
1. il paie tout de suite **10 % du total** (articles + livraison) avec Wave, Orange Money, Free Money ou Wizall Money, sur la page sécurisée PayDunya ;
2. le livreur encaisse **le reste** en espèces à la livraison.

L'acompte est arrondi aux 5 F supérieurs, pour que le reste à payer soit un montant rendable en espèces. Exemple : pour 12 730 F, l'acompte est de 1 275 F et le livreur encaisse 11 455 F.

**Ce que voit chacun** :
- **Client** : le panier affiche « Maintenant » et « Au livreur », puis le bouton « Payer l'acompte ». Après le paiement, la confirmation, le message WhatsApp et le suivi indiquent l'acompte payé et le reste à payer.
- **Boutique** : la commande n'apparaît (avec le son et l'annonce « Nouvelle commande ») **qu'une fois l'acompte payé**. Le badge « Acompte payé … · reste … » et le détail de la commande indiquent ce que le livreur doit encaisser. Les commandes Wave / Orange Money non payées ne s'affichent plus non plus dans « À traiter ».
- **Livreur** : le montant à encaisser est le reste, avec la mention « Acompte de … déjà payé en ligne ».
- **Administration** : les espèces encaissées par les livreurs tiennent compte de l'acompte.

**Règles** :
- tant que l'acompte n'est pas payé, le stock n'est pas réservé (il est seulement vérifié) et personne n'est prévenu ;
- l'acompte est reversé à la boutique comme un paiement mobile : 95 % pour la boutique, 5 % de commission pour la plateforme ;
- si la boutique annule une commande dont l'acompte est payé, le stock est rendu ; le remboursement de l'acompte au client se fait à la main ;
- depuis la vitrine, une commande à la livraison **sans** acompte est refusée par la base.

**Mise en ligne, dans cet ordre** :
1. mettre en ligne le nouveau site (Vercel) et le nouveau serveur (Northflank, `api-commandes`) ;
2. exécuter `acompte_livraison.sql` dans l'éditeur SQL de Supabase.

Tant que le script n'est pas exécuté, le paiement à la livraison fonctionne comme avant, sans acompte.

**Fichiers** :
- `acompte_livraison.sql` (et `admin_complet.sql`, espèces des livreurs) ;
- `server/routes/payment.js`, `server/lib/deposit.js`, `server/lib/notificationMessages.js` ;
- `src/pages/PublicShop.jsx`, `src/pages/MerchantDashboard.jsx`, `src/pages/DriverDashboard.jsx`, `src/components/driver/DriverViews.jsx` ;
- `src/utils/payments.js`, `src/utils/delivery.js` ;
- tests : `tests/db/acompte.test.js`, `tests/server/payments.test.js`, `tests/server/notifications.test.js`, `tests/unit/payments.test.js`, `tests/unit/delivery.test.js`.

## 11. Commandes, livreurs et boutique : suivi et communication

**Ce qui change** :
- **Historique de chaque commande** : dans le détail d'une commande, la boutique voit qui a fait quoi et à quelle heure (commande passée, acompte ou paiement reçu, acceptée, prise par tel livreur, problème signalé, course rendue, livrée, annulée).
- **Livreur** : deux boutons sous « Glissez pour valider » :
  - « Signaler un problème » (client injoignable, adresse introuvable, client absent, colis abîmé, avec une précision facultative) : la boutique est prévenue tout de suite, le livreur garde la course ;
  - « Rendre la course » (avec la raison) : la course redevient disponible pour les autres livreurs, le client garde son code.
- **Livreur** : un bandeau « Connexion perdue » s'affiche quand les courses ne se mettent plus à jour, et disparaît dès que la connexion revient.
- **Boutique** : une alerte (avec son) quand un livreur prend une course, la livre, la rend ou signale un problème. Dans une commande en livraison, les boutons « Appeler le livreur » et « WhatsApp ».
- **Boutique** : une confirmation est demandée avant d'annuler une commande (avec un rappel de rembourser si le client a payé en ligne), de la marquer livrée sans le code du client, de la retirer à un livreur en route, ou de la passer « En livraison » sans livreur.
- **Boutique** : la liste des commandes se met à jour en temps réel, et en plus toutes les 30 secondes au cas où le temps réel ne passe pas.
- Quand la boutique remet une commande « En attente » ou « En préparation », le nom de l'ancien livreur est effacé.
- **Client (application mobile, écran « Suivi de commande »)** :
  - un bandeau rouge « Votre livreur essaie de vous joindre », avec le bouton « Appeler » le livreur, quand celui-ci signale « Client injoignable » ou « Client absent » ; un bandeau « Votre livreur cherche votre adresse » pour « Adresse introuvable » ;
  - un bandeau « Changement de livreur » quand la course est rendue ou reprise par la boutique (le code secret reste le même) ;
  - l'historique de la commande (passée, payée, acceptée, prise par tel livreur, livrée…). Le client ne voit jamais les messages des livreurs ni les raisons des courses rendues.

**Mise en ligne, dans cet ordre** :
1. mettre en ligne le nouveau site (Vercel) ;
2. exécuter `livraisons_suivi.sql` dans l'éditeur SQL de Supabase (le script peut être relancé sans risque ; il active aussi le temps réel sur les commandes).

Tant que le script n'est pas exécuté, le site et l'application fonctionnent comme avant : l'historique et les bandeaux ne s'affichent pas, et les deux nouveaux boutons du livreur répondent « Fonction pas encore disponible : appelez la boutique ».

**Fichiers** :
- `livraisons_suivi.sql` ;
- `src/pages/MerchantDashboard.jsx`, `src/pages/DriverDashboard.jsx`, `src/components/driver/DriverViews.jsx`, `src/components/dashboard/OrderTimeline.jsx` ;
- `src/utils/orderHistory.js` (partagé avec l'application), `mobile/app/suivi/[id].js`, `mobile/src/lib/myOrders.js`, `mobile/src/lib/shared.js` ;
- tests : `tests/db/livraisons.test.js`, `tests/unit/orderHistory.test.js`.
