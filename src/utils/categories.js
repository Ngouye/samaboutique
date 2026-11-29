import {
  Shirt, Footprints, Smartphone, Laptop, Headphones, Watch, Tv, HeartPulse, MoreHorizontal, Handbag, SprayCan, Scissors,
  Gamepad2, ShoppingBasket, Apple, Croissant, UtensilsCrossed, CupSoda, Coffee, Sofa, Flower2, Baby, Dumbbell, BookOpen,
  Palette, Hammer, Wrench, PawPrint, Sun, Pill, Sparkles,
} from 'lucide-react';

// Catégories de produits de la plateforme, regroupées par rayon. Elles servent au formulaire produit des
// commerçants, aux filtres de « Boutiques près de moi », aux vitrines et à l'application.
// Les noms des 9 premières catégories ne changent pas (produits déjà enregistrés).
export const CATEGORY_GROUPS = ['Mode', 'High-tech', 'Beauté et santé', 'Alimentation', 'Maison', 'Loisirs', 'Autres'];

export const SHOP_CATEGORIES = [
  { id: 'vetements', name: 'Vêtements', group: 'Mode', icon: Shirt, color: 'from-pink-500 to-rose-500' },
  { id: 'chaussures', name: 'Chaussures', group: 'Mode', icon: Footprints, color: 'from-orange-500 to-amber-500' },
  { id: 'sacs', name: 'Sacs & Maroquinerie', group: 'Mode', icon: Handbag, color: 'from-amber-500 to-orange-600' },
  { id: 'montres', name: 'Montres & Bijoux', group: 'Mode', icon: Watch, color: 'from-emerald-500 to-teal-500' },
  { id: 'accessoires', name: 'Accessoires', group: 'Mode', icon: Sparkles, color: 'from-purple-500 to-fuchsia-500' },
  { id: 'tissus', name: 'Tissus & Mercerie', group: 'Mode', icon: Scissors, color: 'from-orange-500 to-red-500' },
  { id: 'telephones', name: 'Téléphones & Tablettes', group: 'High-tech', icon: Smartphone, color: 'from-blue-500 to-cyan-500' },
  { id: 'ordinateurs', name: 'Ordinateurs', group: 'High-tech', icon: Laptop, color: 'from-indigo-500 to-blue-600' },
  { id: 'audio', name: 'Audio & Son', group: 'High-tech', icon: Headphones, color: 'from-violet-500 to-indigo-500' },
  { id: 'jeux', name: 'Jeux vidéo & Consoles', group: 'High-tech', icon: Gamepad2, color: 'from-fuchsia-500 to-purple-600' },
  { id: 'electromenager', name: 'Électroménager', group: 'High-tech', icon: Tv, color: 'from-slate-500 to-gray-600' },
  { id: 'energie', name: 'Énergie solaire & Éclairage', group: 'High-tech', icon: Sun, color: 'from-amber-400 to-yellow-500' },
  { id: 'beaute', name: 'Beauté & Santé', group: 'Beauté et santé', icon: HeartPulse, color: 'from-rose-400 to-pink-600' },
  { id: 'parfums', name: 'Parfums & Encens', group: 'Beauté et santé', icon: SprayCan, color: 'from-amber-300 to-rose-400' },
  { id: 'sante', name: 'Santé & Pharmacie', group: 'Beauté et santé', icon: Pill, color: 'from-sky-500 to-cyan-500' },
  { id: 'epicerie', name: 'Épicerie', group: 'Alimentation', icon: ShoppingBasket, color: 'from-lime-500 to-green-600' },
  { id: 'fruits', name: 'Fruits & Légumes', group: 'Alimentation', icon: Apple, color: 'from-green-500 to-emerald-600' },
  { id: 'boulangerie', name: 'Boulangerie & Pâtisserie', group: 'Alimentation', icon: Croissant, color: 'from-amber-500 to-orange-500' },
  { id: 'plats', name: 'Plats & Restauration', group: 'Alimentation', icon: UtensilsCrossed, color: 'from-red-500 to-orange-500' },
  { id: 'boissons', name: 'Boissons & Jus', group: 'Alimentation', icon: CupSoda, color: 'from-pink-500 to-red-500' },
  { id: 'cafe', name: 'Café & Thé', group: 'Alimentation', icon: Coffee, color: 'from-amber-700 to-orange-800' },
  { id: 'maison', name: 'Maison & Décoration', group: 'Maison', icon: Sofa, color: 'from-teal-500 to-cyan-600' },
  { id: 'jardin', name: 'Fleurs & Jardin', group: 'Maison', icon: Flower2, color: 'from-green-400 to-lime-500' },
  { id: 'bricolage', name: 'Bricolage & Outillage', group: 'Maison', icon: Hammer, color: 'from-yellow-500 to-amber-600' },
  { id: 'animaux', name: 'Animaux', group: 'Maison', icon: PawPrint, color: 'from-orange-400 to-amber-500' },
  { id: 'enfants', name: 'Bébé & Enfants', group: 'Loisirs', icon: Baby, color: 'from-sky-400 to-blue-500' },
  { id: 'sport', name: 'Sport & Fitness', group: 'Loisirs', icon: Dumbbell, color: 'from-emerald-500 to-green-600' },
  { id: 'livres', name: 'Livres & Papeterie', group: 'Loisirs', icon: BookOpen, color: 'from-indigo-400 to-violet-500' },
  { id: 'artisanat', name: 'Artisanat & Art', group: 'Loisirs', icon: Palette, color: 'from-orange-600 to-red-600' },
  { id: 'auto', name: 'Auto & Moto', group: 'Autres', icon: Wrench, color: 'from-gray-600 to-slate-700' },
  { id: 'services', name: 'Services', group: 'Autres', icon: Wrench, color: 'from-blue-400 to-indigo-500' },
  { id: 'autre', name: 'Autres', group: 'Autres', icon: MoreHorizontal, color: 'from-gray-400 to-gray-500' },
];

export const getCategoryByName = (name) => {
  return SHOP_CATEGORIES.find(c => c.name === name) || SHOP_CATEGORIES.find(c => c.id === 'autre');
};

// Caractéristiques proposées dans le formulaire produit, selon la catégorie.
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
