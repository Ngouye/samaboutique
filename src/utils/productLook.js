// Apparence des cartes produits de la vitrine : genre du produit (icône + libellé) et pastilles de couleur.
import {
  Flower, Plant, Bread, Cake, Coffee, Juice, BowlFood, Groceries, Carrot, PawPrint, Hammer, Wrench, SolarPanel,
  Lightbulb, Notebook, PuzzlePiece, PaintBrush, FirstAid, Scissors, SprayBottle, Handbag, Sunglasses, Headphones,
  Gamepad2, Dumbbell, Sofa, Shirt, Footprints, Gem, Sparkles, Smartphone, Laptop, Tag, Tv, Dress, LayoutGrid,
} from '../components/dashboard/icons';

const plain = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Mots du nom du produit → genre. L'ordre compte : la première règle qui correspond l'emporte.
const KINDS = [
  [['bouquet', 'fleur', 'tulipe', 'rosier', 'orchidee'], Flower, 'Fleurs'],
  [['plante', 'cactus', 'aloe', 'terreau', 'graines', 'jardin', 'arrosoir'], Plant, 'Jardin'],
  [['pain', 'baguette', 'croissant', 'viennoiserie', 'brioche'], Bread, 'Boulangerie'],
  [['gateau', 'tarte', 'cupcake', 'cookie', 'beignet', 'petits fours', 'verrine'], Cake, 'Pâtisserie'],
  [['jus', 'bissap', 'bouye', 'smoothie', 'tamarin', 'ditakh', 'the glace', 'gingembre piquant'], Juice, 'Boissons'],
  [['cafe', 'cappuccino', 'latte', 'the vert', 'attaya', 'kinkeliba', 'menthe sechee'], Coffee, 'Café & thé'],
  [['thieboudienne', 'yassa', 'mafe', 'burger', 'pizza', 'poulet', 'brochette', 'pastel', 'salade', 'bol de', 'thiakry'], BowlFood, 'Restauration'],
  [['parfum', 'encens', 'thiouraye', 'bakhour', 'oud', 'diffuseur', 'brume', 'musc'], SprayBottle, 'Parfums'],
  [['corbeille a', 'vase', 'masque decoratif', 'djembe', 'sculpture', 'statuette', 'panier tresse', 'tableau', 'tapis tisse', 'bougeoir', 'raphia'], PaintBrush, 'Artisanat'],
  [['mangue', 'pomme', 'banane', 'fruit', 'legume', 'avocat', 'mandarine'], Carrot, 'Fruits & légumes'],
  [['riz', 'huile', 'sucre', 'lait en poudre', 'pates', 'oignon', 'concentre', 'couscous', 'bouillon', 'epices', 'savon de menage'], Groceries, 'Épicerie'],
  [['croquette', 'chien', 'chat', 'litiere', 'laisse', 'griffoir', 'gamelle'], PawPrint, 'Animaux'],
  [['perceuse', 'marteau', 'clous', 'pince', 'echelle', 'outils', 'niveau a bulle', 'metre ruban', 'rouleau de peinture', 'gants de chantier'], Hammer, 'Bricolage'],
  [['pneu', 'batterie voiture', 'moteur', 'frein', 'chaine moto', 'retroviseur', 'bougie', 'housse de moto', 'casque moto', 'feu led', 'gants de moto'], Wrench, 'Auto & moto'],
  [['solaire', 'onduleur', 'regulateur', 'batterie gel'], SolarPanel, 'Énergie solaire'],
  [['lampe', 'ampoule', 'suspension', 'lampadaire', 'torche'], Lightbulb, 'Éclairage'],
  [['livre', 'cahier', 'roman', 'agenda', 'dictionnaire', 'manuel', 'feutre', 'calculatrice', 'fournitures', 'contes'], Notebook, 'Librairie'],
  [['peluche', 'jouet', 'biberon', 'poussette', 'puzzle', 'draisienne', 'body', 'robot', 'train en bois', 'langer', 'bebe'], PuzzlePiece, 'Enfants'],
  [['haltere', 'kettlebell', 'ballon', 'velo', 'tapis de sol', 'musculation', 'maillot', 'corde a sauter', 'elastique', 'gourde', 'barre olympique'], Dumbbell, 'Sport'],
  [['canape', 'fauteuil', 'chaise', 'tabouret', 'coussin', 'ilot', 'salon complet'], Sofa, 'Maison'],
  [['vitamine', 'premiers secours', 'thermometre', 'tensiometre', 'gel hydro', 'masques chirurg', 'creme solaire', 'oxymetre', 'anti-moustique'], FirstAid, 'Santé'],
  [['tissu', 'yards', 'bazin', 'lin naturel', 'voile de coton', 'bogolan', 'ganila', 'boutons', 'couture'], Scissors, 'Tissus & couture'],
  [['console', 'manette', 'gamer', 'jeu de', 'carte cadeau', 'clavier mecanique'], Gamepad2, 'Jeux vidéo'],
  [['casque', 'ecouteur', 'enceinte', 'barre de son', 'micro'], Headphones, 'Audio'],
  [['lunettes'], Sunglasses, 'Lunettes'],
  [['sac', 'pochette', 'portefeuille', 'porte-cartes', 'trousse', 'cabas', 'ceinture', 'panier en osier'], Handbag, 'Maroquinerie'],
];

// Catégories de la plateforme (utils/categories.js) → icône. Ordre : du plus précis au plus général.
const CATEGORY_ICONS = [
  [['chaussure'], Footprints], [['maroquinerie'], Handbag], [['bijou', 'montre'], Gem], [['tissu', 'mercerie'], Scissors],
  [['parfum', 'encens'], SprayBottle], [['pharmacie'], FirstAid], [['beaute', 'sante'], Sparkles], [['vetement'], Shirt],
  [['telephone', 'tablette'], Smartphone], [['ordinateur'], Laptop], [['audio'], Headphones], [['jeux video', 'console'], Gamepad2],
  [['electromenager'], Tv], [['solaire', 'eclairage'], SolarPanel], [['epicerie'], Groceries], [['fruits', 'legumes'], Carrot],
  [['boulangerie', 'patisserie'], Bread], [['plats', 'restauration'], BowlFood], [['boissons', 'jus'], Juice], [['cafe'], Coffee],
  [['maison', 'decoration'], Sofa], [['fleurs', 'jardin'], Flower], [['bricolage', 'outillage'], Hammer], [['animaux'], PawPrint],
  [['bebe', 'enfant'], PuzzlePiece], [['sport', 'fitness'], Dumbbell], [['livres', 'papeterie'], Notebook], [['artisanat'], PaintBrush],
  [['auto', 'moto'], Wrench], [['services'], Wrench], [['accessoire'], Sparkles], [['robe', 'boubou'], Dress],
];

// Icône d'une catégorie (barre des catégories, cartes) : catégorie connue, sinon mots du nom, sinon étiquette.
export function categoryIconOf(name) {
  if (name === 'Tous') return LayoutGrid;
  const c = plain(name);
  const known = CATEGORY_ICONS.find(([words]) => words.some((w) => c.includes(w)));
  if (known) return known[1];
  const kind = KINDS.find(([words]) => words.some((w) => c.includes(w)));
  return kind ? kind[1] : Tag;
}

// Genre d'un produit : sa catégorie, sauf « Autres » et « Accessoires », trop vagues, où l'on regarde son nom.
export function productKind(product) {
  const category = product?.category || 'Autres';
  const c = plain(category);
  const vague = c === 'autres' || c === 'autre' || c === 'accessoires';
  if (vague) {
    const name = plain(`${product?.name || ''} ${(product?.tags || []).join(' ')}`);
    const hit = KINDS.find(([words]) => words.some((w) => name.includes(w)));
    if (hit) return { Icon: hit[1], label: hit[2] };
  }
  const Icon = categoryIconOf(category);
  return { Icon, label: vague && Icon === Tag ? 'Divers' : category };
}

// Pastille d'une couleur à partir de son nom (« Bleu nuit », « Doré », « Multicolore »…) : code couleur,
// « multi » pour plusieurs couleurs, ou null si la couleur n'est pas reconnue.
const SWATCHES = [
  [/multi|imprime|wax|motif/, 'multi'],
  [/bleu marine|marine|bleu nuit/, '#1d2b5c'], [/bleu ciel|ciel|bleu clair/, '#7cc3ef'], [/turquoise|vert d.eau/, '#2cc4c0'], [/bleu/, '#2f6fe0'],
  [/noir/, '#141414'], [/blanc|nacre/, '#f4f4f2'], [/ivoire|creme|ecru/, '#efe3c8'], [/beige|nude|sable|naturel/, '#d6c09c'], [/camel|taupe/, '#c19a6b'],
  [/gris/, '#8a8a8f'], [/argent/, '#c3c7cf'], [/or rose/, '#e0a98f'], [/orange|corail|terracotta/, '#f08a24'], [/bordeaux/, '#7b1e2b'], [/\bdore\b|\bor\b/, '#d4af37'],
  [/jaune|moutarde/, '#f2c230'], [/rouge/, '#d7263d'], [/fuchsia/, '#d6338f'], [/rose/, '#ec7fa9'], [/violet|prune/, '#7d4cc9'], [/mauve|lilas/, '#b28dd6'],
  [/kaki|olive|sauge/, '#74783f'], [/vert|emeraude/, '#2f9e5b'], [/marron|chocolat|brun/, '#6b4226'], [/transparent/, '#e8eef3'],
];
export function swatchOf(name) {
  const n = plain(name);
  const hit = SWATCHES.find(([re]) => re.test(n));
  return hit ? hit[1] : null;
}

// Toutes les photos d'un produit, la principale d'abord, sans doublon (devant, dos, côtés, détails…)
export function productPhotos(product) {
  const v = product?.variants;
  return [...new Set([
    product?.image_url,
    ...(Array.isArray(product?.images) ? product.images : []),
    ...(v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.images) ? v.images : []),
  ].filter((url) => typeof url === 'string' && url))];
}
