// Icône d'une catégorie de produits, d'après son nom (catégories de la plateforme et catégories libres).
// Ordre : du plus précis au plus général.
const RULES = [
  [/chaussure|basket|sandale|talon|botte/i, 'footsteps-outline'],
  [/maroquinerie|sac|sacs/i, 'bag-handle-outline'],
  [/tissu|mercerie|couture/i, 'cut-outline'],
  [/v[eê]tement|habit|mode|robe|costume|boubou|wax|pagne|chemise|t-shirt/i, 'shirt-outline'],
  [/bijou|montre/i, 'watch-outline'],
  [/parfum|encens/i, 'flask-outline'],
  [/pharma|sant[eé]/i, 'medkit-outline'],
  [/beaut|cosm|maquill|soin|cheveu/i, 'sparkles-outline'],
  [/audio|son|casque|[eé]couteur/i, 'headset-outline'],
  [/jeux vid[eé]o|console|gaming/i, 'game-controller-outline'],
  [/solaire|[eé]clairage/i, 'sunny-outline'],
  [/t[eé]l[eé]phone|tablette|informatique|ordinateur|tech/i, 'phone-portrait-outline'],
  [/[eé]lectrom[eé]nager/i, 'tv-outline'],
  [/boulang|p[aâ]tisserie|g[aâ]teau/i, 'cafe-outline'],
  [/caf[eé]|th[eé]/i, 'cafe-outline'],
  [/boisson|jus/i, 'beer-outline'],
  [/plat|restau|cuisine/i, 'restaurant-outline'],
  [/fruit|l[eé]gume|march[eé]/i, 'nutrition-outline'],
  [/[eé]picerie|aliment/i, 'basket-outline'],
  [/fleur|jardin|plante/i, 'flower-outline'],
  [/bricolage|outil/i, 'hammer-outline'],
  [/animal|animaux/i, 'paw-outline'],
  [/maison|d[eé]co|meuble|literie/i, 'home-outline'],
  [/enfant|b[eé]b[eé]|jouet/i, 'happy-outline'],
  [/sport|fitness/i, 'barbell-outline'],
  [/livre|papeterie|[eé]cole/i, 'book-outline'],
  [/artisanat|art/i, 'color-palette-outline'],
  [/auto|moto|voiture/i, 'car-outline'],
  [/service/i, 'construct-outline'],
  [/accessoire|lunette/i, 'watch-outline'],
];

export const categoryIcon = (name) => RULES.find(([re]) => re.test(String(name || '')))?.[1] || 'pricetag-outline';

// Couleur douce d'une catégorie (toujours la même pour un même nom) : index dans SOFT (theme.js).
export function categoryToneIndex(name) {
  const s = String(name || 'Autres');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 997;
  return h;
}

// Icône d'une caractéristique de produit (« Matière : Wax », « Origine : Sénégal »…).
const FEATURE_RULES = [
  [/mati[eè]re|tissu|composition/i, 'layers-outline'],
  [/couleur|teinte/i, 'color-palette-outline'],
  [/taille|pointure|dimension|longueur|largeur|hauteur/i, 'resize-outline'],
  [/marque|mod[eè]le|r[eé]f/i, 'pricetag-outline'],
  [/origine|fabriqu|provenance|pays/i, 'flag-outline'],
  [/poids|contenance|volume/i, 'scale-outline'],
  [/garantie/i, 'shield-checkmark-outline'],
  [/entretien|lavage/i, 'water-outline'],
  [/coupe|style|forme/i, 'cut-outline'],
  [/[eé]tat|neuf|occasion/i, 'ribbon-outline'],
  [/batterie|autonomie|[eé]cran|m[eé]moire|stockage/i, 'hardware-chip-outline'],
  [/parfum|odeur|senteur/i, 'flower-outline'],
];
export const featureIcon = (key) => FEATURE_RULES.find(([re]) => re.test(String(key || '')))?.[1] || 'information-circle-outline';
