import { productOptions } from './productOptions';

// Recherche de la vitrine, tolérante : sans accents ni majuscules (« epices » trouve « Épices »),
// sur le nom, les mots-clés, la catégorie et la description. Chaque mot tapé doit être trouvé quelque part.
export const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export function searchScore(product, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  const name = normalize(product?.name);
  const category = normalize(product?.category);
  const tags = (Array.isArray(product?.tags) ? product.tags : []).map(normalize);
  const description = normalize(product?.description);
  let score = 0;
  for (const w of words) {
    if (name.startsWith(w) || name.includes(` ${w}`)) score += 6; // début d'un mot du nom
    else if (name.includes(w)) score += 4;
    else if (tags.some((t) => t.includes(w))) score += 3;
    else if (category.includes(w)) score += 2;
    else if (description.includes(w)) score += 1;
    else return 0;
  }
  return score;
}

// Produits trouvés, les plus pertinents d'abord (ordre d'origine conservé à égalité).
export function searchProducts(products, query) {
  return products
    .map((p, i) => [p, searchScore(p, query), i])
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1] || a[2] - b[2])
    .map(([p]) => p);
}

// Tranches de prix proposées dans les filtres, arrondies (ex. « Moins de 7 500 F »).
export function priceBuckets(prices) {
  const sorted = prices.filter((n) => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (sorted.length < 3) return [];
  const round = (n) => (n >= 10000 ? Math.round(n / 5000) * 5000 : Math.round(n / 500) * 500);
  const low = round(sorted[Math.floor(sorted.length / 3)]);
  const high = round(sorted[Math.floor((2 * sorted.length) / 3)]);
  if (!(low > 0) || !(high > low)) return [];
  return [
    { id: 'low', label: `Moins de ${low.toLocaleString('fr-FR')} F`, min: null, max: low },
    { id: 'mid', label: `${low.toLocaleString('fr-FR')} – ${high.toLocaleString('fr-FR')} F`, min: low, max: high },
    { id: 'high', label: `Plus de ${high.toLocaleString('fr-FR')} F`, min: high, max: null },
  ];
}

// Filtres du catalogue (prix, disponibilité), en plus de la catégorie, des favoris et de la recherche.
export const NO_FILTERS = { minPrice: null, maxPrice: null, inStock: false, sizes: [], colors: [] };
export const activeFilterCount = (f) => ((f.minPrice != null || f.maxPrice != null) ? 1 : 0) + (f.inStock ? 1 : 0)
  + (f.sizes?.length ? 1 : 0) + (f.colors?.length ? 1 : 0);
export function matchesFilters(product, f) {
  const price = Number(product?.price_fcfa) || 0;
  if (f.minPrice != null && price < f.minPrice) return false;
  if (f.maxPrice != null && price > f.maxPrice) return false;
  if (f.inStock && typeof product?.stock === 'number' && product.stock <= 0) return false;
  // Tailles et couleurs : le produit doit proposer au moins une de celles choisies
  if (f.sizes?.length || f.colors?.length) {
    const o = productOptions(product);
    if (f.sizes?.length && !o.sizes.some((x) => f.sizes.some((w) => normalize(w) === normalize(x)))) return false;
    if (f.colors?.length && !o.colors.some((x) => f.colors.some((w) => normalize(w) === normalize(x)))) return false;
  }
  return true;
}

// Tailles et couleurs proposées dans un catalogue (filtres de la vitrine).
// Tailles dans l'ordre habituel (XS, S, M…, puis pointures et âges croissants), couleurs les plus fréquentes d'abord.
const SIZE_ORDER = ['xxs', 'xs', 's', 'm', 'l', 'xl', 'xxl', 'xxxl', '2xl', '3xl', '4xl', 'taille unique', 'unique'];
const sizeRank = (s) => {
  const k = normalize(s);
  const i = SIZE_ORDER.indexOf(k);
  if (i >= 0) return [0, i];
  const n = parseFloat(k.replace(',', '.'));
  return Number.isFinite(n) ? [1, n] : [2, 0];
};
export function catalogOptions(products, limit = 18) {
  const sizes = new Map();
  const colors = new Map();
  for (const p of products || []) {
    const o = productOptions(p);
    if (o.legacyList) continue; // anciennes listes libres : pas des tailles fiables
    for (const s of o.sizes) { const k = normalize(s); if (k && !sizes.has(k)) sizes.set(k, String(s).trim()); }
    for (const c of o.colors) { const k = normalize(c); if (k) colors.set(k, { label: colors.get(k)?.label || String(c).trim(), n: (colors.get(k)?.n || 0) + 1 }); }
  }
  return {
    sizes: [...sizes.values()].sort((a, b) => { const [ga, va] = sizeRank(a); const [gb, vb] = sizeRank(b); return ga - gb || va - vb || a.localeCompare(b, 'fr'); }).slice(0, limit),
    colors: [...colors.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'fr')).map((c) => c.label).slice(0, limit),
  };
}
