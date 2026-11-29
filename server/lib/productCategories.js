// Catégories de produits et caractéristiques de chacune : mêmes valeurs que src/utils/categories.js
// (le serveur est déployé seul, sans le dossier du site). Un test vérifie qu'elles restent identiques.
export const CATEGORY_FEATURES = {
  'Vêtements': ['Taille', 'Couleur', 'Matière', 'Genre'],
  'Chaussures': ['Pointure', 'Couleur', 'Matière', 'Genre'],
  'Sacs & Maroquinerie': ['Matière', 'Couleur', 'Dimensions'],
  'Montres & Bijoux': ['Matière', 'Couleur', 'Genre'],
  'Accessoires': ['Type', 'Couleur', 'Compatibilité'],
  'Tissus & Mercerie': ['Matière', 'Couleur', 'Longueur'],
  'Téléphones & Tablettes': ['Capacité de Stockage', 'RAM', 'Couleur', 'Taille Écran', 'Réseau (4G/5G)'],
  'Ordinateurs': ['Processeur', 'RAM', 'Stockage (SSD/HDD)', 'Taille Écran', 'Carte Graphique'],
  'Audio & Son': ['Type', 'Autonomie', 'Connexion'],
  'Jeux vidéo & Consoles': ['Plateforme', 'État', 'Garantie'],
  'Électroménager': ['Marque', 'Couleur', 'Puissance (Watts)'],
  'Énergie solaire & Éclairage': ['Puissance (Watts)', 'Capacité', 'Garantie'],
  'Beauté & Santé': ['Type de Peau/Cheveux', 'Contenance (ml)', 'Parfum'],
  'Parfums & Encens': ['Contenance', 'Senteur', 'Origine'],
  'Santé & Pharmacie': ['Contenance', 'Posologie', 'Âge'],
  'Épicerie': ['Poids', 'Origine', 'Marque'],
  'Fruits & Légumes': ['Poids', 'Origine'],
  'Boulangerie & Pâtisserie': ['Parts', 'Parfum', 'Allergènes'],
  'Plats & Restauration': ['Portion', 'Épices', 'Accompagnement'],
  'Boissons & Jus': ['Contenance', 'Goût', 'Sucre'],
  'Café & Thé': ['Poids', 'Origine', 'Mouture'],
  'Maison & Décoration': ['Matière', 'Couleur', 'Dimensions'],
  'Fleurs & Jardin': ['Variété', 'Taille', 'Entretien'],
  'Bricolage & Outillage': ['Marque', 'Puissance (Watts)', 'Garantie'],
  'Animaux': ['Animal', 'Poids', 'Âge'],
  'Bébé & Enfants': ['Âge', 'Taille', 'Couleur'],
  'Sport & Fitness': ['Taille', 'Poids', 'Couleur'],
  'Livres & Papeterie': ['Auteur', 'Niveau', 'Format'],
  'Artisanat & Art': ['Matière', 'Dimensions', 'Origine'],
  'Auto & Moto': ['Compatibilité', 'Marque', 'Garantie'],
  'Services': ['Durée', 'Zone', 'Délai'],
  'Autres': ['Détails']
};

export const CATEGORY_NAMES = Object.keys(CATEGORY_FEATURES);

