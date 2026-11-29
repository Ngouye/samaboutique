// Vitrines rapides : la boutique et ses produits arrivent en une seule requête, restent en mémoire
// (et dans la session du navigateur) et peuvent être préparés avant le clic, dès que le doigt se pose.
// Revenir sur une vitrine déjà vue l'affiche tout de suite ; elle se met à jour en arrière-plan.
import { supabase } from '../supabaseClient';

const MERCHANT_COLUMNS = 'id, shop_name, phone_number, email, address, logo_url, banner_url, description, theme_color, layout_style, social_links, delivery_zones';
const FRESH_MS = 60 * 1000; // en dessous, inutile de redemander la vitrine
const SESSION_PREFIX = 'sb_vitrine_';
const memory = new Map(); // nom (minuscules) → { at, merchant, products }
const inflight = new Map();

const keyOf = (name) => String(name || '').trim().toLowerCase();
const byNewest = (a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0);

function remember(key, entry) {
  memory.set(key, entry);
  try { sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(entry)); } catch { /* mémoire du navigateur pleine ou indisponible */ }
}

// Vitrine déjà chargée pendant cette visite (ou null).
export function cachedShop(name) {
  const key = keyOf(name);
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = sessionStorage.getItem(SESSION_PREFIX + key);
    if (raw) {
      const entry = JSON.parse(raw);
      if (entry?.merchant) { memory.set(key, entry); return entry; }
    }
  } catch { /* mémoire du navigateur indisponible */ }
  return null;
}

export const isFresh = (entry) => Boolean(entry && Date.now() - entry.at < FRESH_MS);

// Charge une vitrine : { merchant, products } (merchant null si la boutique n'existe pas).
// Lève une erreur en cas de problème réseau. Deux appels simultanés partagent la même requête.
export function loadShop(name) {
  const key = keyOf(name);
  if (inflight.has(key)) return inflight.get(key);
  const request = (async () => {
    // Vitrine ouverte par un lien : réponse déjà demandée au tout début du chargement (public/vitrine-rapide.js)
    const early = typeof window !== 'undefined' ? window.__vitrine : null;
    if (early && early.name === key) {
      window.__vitrine = null;
      const row = await early.request;
      if (row?.id && Array.isArray(row.products)) {
        const { products, ...merchant } = row;
        const entry = { at: Date.now(), merchant, products: [...products].sort(byNewest) };
        remember(key, entry);
        return entry;
      }
    }
    let { data, error } = await supabase
      .from('merchants')
      .select(`${MERCHANT_COLUMNS}, products(*)`)
      .ilike('shop_name', String(name || '').trim())
      .single();
    if (error?.code === 'PGRST116') return { at: Date.now(), merchant: null, products: [] }; // boutique introuvable
    if (error && error.code !== 'PGRST200') throw error;
    if (error || !Array.isArray(data?.products)) {
      // Lien boutique → produits indisponible : deux requêtes, comme avant.
      if (error) {
        ({ data, error } = await supabase.from('merchants').select(MERCHANT_COLUMNS).ilike('shop_name', String(name || '').trim()).single());
        if (error?.code === 'PGRST116') return { at: Date.now(), merchant: null, products: [] };
        if (error) throw error;
      }
      const { data: products, error: pError } = await supabase.from('products').select('*').eq('merchant_id', data.id);
      if (pError) throw pError;
      data = { ...data, products: products || [] };
    }
    const { products, ...merchant } = data;
    const entry = { at: Date.now(), merchant, products: [...products].sort(byNewest) };
    remember(key, entry);
    return entry;
  })();
  inflight.set(key, request);
  request.finally(() => inflight.delete(key)).catch(() => {});
  return request;
}

// Prépare une vitrine avant le clic (survol, doigt posé, carte visible). Sans effet si elle est récente.
export function prefetchShop(name) {
  if (!name || isFresh(cachedShop(name))) return;
  loadShop(name).catch(() => { /* on réessaiera à l'ouverture */ });
}
