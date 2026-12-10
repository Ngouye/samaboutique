// Recherche de l'en-tête du tableau de bord marchand : commandes (client, téléphone, numéro, zone)
// et produits (nom, catégorie, mots-clés). Sans accents ni majuscules.
import { normalize } from './searchText';

const digits = (s) => String(s || '').replace(/\D/g, '');

export function matchOrders(orders, query) {
  const q = normalize(query).replace(/^#/, '');
  if (q.length < 2) return [];
  const qDigits = digits(q);
  return orders.filter((o) => (
    normalize(o.customer_name).includes(q)
    || (qDigits.length >= 3 && digits(o.customer_phone).includes(qDigits))
    || (q.length >= 3 && String(o.id).toLowerCase().startsWith(q))
    || normalize(o.delivery_zone).includes(q)
  ));
}

export function matchProducts(products, query) {
  const q = normalize(query);
  if (q.length < 2) return [];
  return products.filter((p) => normalize(`${p.name} ${p.category || ''} ${(p.tags || []).join(' ')}`).includes(q));
}
