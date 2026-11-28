// Calculs de la vue d'ensemble de l'administration : activité jour par jour, heures de commande,
// montants des paniers, moyens de paiement et fil d'activité récente.
// Dakar est à l'heure UTC toute l'année : les jours et les heures sont lus en UTC, comme dans la base.
import { DAY, isOnline } from './adminData';
import { paymentLabel } from './payments';

const n = (v) => Number(v) || 0;
const t = (d) => Date.parse(d || '') || 0;
export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);

// Jours [début, aujourd'hui] remplis à partir des commandes (si disponibles) ou de la série de la plateforme.
// Chaque jour : commandes passées, commandes livrées, chiffre d'affaires livré, nouvelles boutiques.
export function dailyActivity({ orders = null, series = [], merchants = [], days, now = Date.now() }) {
  const map = new Map();
  const today = Date.parse(`${dayKey(now)}T00:00:00Z`);
  for (let i = days - 1; i >= 0; i -= 1) {
    const key = dayKey(today - i * DAY);
    map.set(key, { day: key, orders: 0, delivered: orders ? 0 : null, revenue: 0, newMerchants: 0 });
  }
  if (orders) {
    orders.forEach((o) => {
      const placed = map.get(dayKey(t(o.created_at)));
      if (placed) placed.orders += 1;
      if (o.status === 'DELIVERED') {
        const done = map.get(dayKey(t(o.delivered_at) || t(o.created_at)));
        if (done) { done.delivered += 1; done.revenue += n(o.total_amount_fcfa); }
      }
    });
  } else {
    series.forEach((s) => {
      const d = map.get(String(s.day).slice(0, 10));
      if (d) { d.orders = n(s.orders_count); d.revenue = n(s.delivered_revenue_fcfa); }
    });
  }
  merchants.forEach((m) => {
    const d = map.get(dayKey(t(m.created_at)));
    if (d) d.newMerchants += 1;
  });
  return [...map.values()];
}

const sumOf = (list, key) => list.reduce((s, d) => s + n(d[key]), 0);
const change = (cur, prev) => (prev ? (cur - prev) / prev : null);

// Période affichée + période précédente de même durée, regroupée par semaine au-delà d'un mois.
export function flowSummary(daily, period) {
  const current = daily.slice(-period);
  const previous = daily.slice(-2 * period, -period);
  const size = period > 31 ? 7 : 1;
  const buckets = [];
  // Regroupement à partir du jour le plus récent : la dernière semaine est toujours complète
  for (let end = current.length; end > 0; end -= size) {
    const chunk = current.slice(Math.max(0, end - size), end);
    const first = new Date(`${chunk[0].day}T12:00:00Z`);
    const last = new Date(`${chunk[chunk.length - 1].day}T12:00:00Z`);
    const delivered = chunk.every((d) => d.delivered == null) ? null : sumOf(chunk, 'delivered');
    const revenue = sumOf(chunk, 'revenue');
    buckets.unshift({
      key: chunk[0].day,
      label: first.toLocaleDateString('fr-FR', period <= 7 ? { weekday: 'short', day: 'numeric', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      longLabel: size > 1
        ? `Du ${first.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })} au ${last.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`
        : first.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
      orders: sumOf(chunk, 'orders'),
      delivered,
      revenue,
      basket: delivered ? Math.round(revenue / delivered) : 0,
      newMerchants: sumOf(chunk, 'newMerchants'),
    });
  }
  const totals = (list) => {
    const delivered = list.every((d) => d.delivered == null) ? null : sumOf(list, 'delivered');
    const revenue = sumOf(list, 'revenue');
    return { orders: sumOf(list, 'orders'), delivered, revenue, basket: delivered ? Math.round(revenue / delivered) : null, newMerchants: sumOf(list, 'newMerchants') };
  };
  const cur = totals(current);
  const prev = totals(previous);
  return {
    buckets,
    ...cur,
    deltas: {
      revenue: change(cur.revenue, prev.revenue),
      orders: change(cur.orders, prev.orders),
      basket: cur.basket != null && prev.basket ? change(cur.basket, prev.basket) : null,
      newMerchants: change(cur.newMerchants, prev.newMerchants),
    },
  };
}

// Heures de commande : 7 jours de la semaine (lundi en premier) × 24 heures, sur la période.
export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export function hourGrid(orders, days, now = Date.now()) {
  const grid = WEEKDAYS.map(() => Array(24).fill(0));
  (orders || []).forEach((o) => {
    const ms = t(o.created_at);
    if (!ms || now - ms > days * DAY) return;
    const d = new Date(ms);
    grid[(d.getUTCDay() + 6) % 7][d.getUTCHours()] += 1;
  });
  let max = 0;
  let peak = null;
  grid.forEach((row, r) => row.forEach((v, h) => { if (v > max) { max = v; peak = { day: r, hour: h, value: v }; } }));
  return { grid, max, peak };
}

// Montants des paniers par tranche, séparés entre paiement à la livraison et paiement en ligne.
export const BASKET_RANGES = [
  { id: 'xs', label: '< 5 k', long: 'Moins de 5 000 F', max: 5000 },
  { id: 's', label: '5–10 k', long: '5 000 à 10 000 F', max: 10000 },
  { id: 'm', label: '10–25 k', long: '10 000 à 25 000 F', max: 25000 },
  { id: 'l', label: '25–50 k', long: '25 000 à 50 000 F', max: 50000 },
  { id: 'xl', label: '≥ 50 k', long: '50 000 F et plus', max: Infinity },
];
export function basketBuckets(orders) {
  const rows = BASKET_RANGES.map((r) => ({ ...r, cod: 0, online: 0 }));
  (orders || []).forEach((o) => {
    const amount = n(o.total_amount_fcfa);
    const row = rows.find((r) => amount < r.max);
    if (isOnline(o)) row.online += 1; else row.cod += 1;
  });
  return rows;
}

// Moyens de paiement : les 3 plus utilisés, le reste dans « Autres ».
export function paymentShares(orders, top = 3) {
  const counts = new Map();
  (orders || []).forEach((o) => { const l = paymentLabel(o); counts.set(l, (counts.get(l) || 0) + 1); });
  const sorted = [...counts.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top).reduce((s, x) => s + x.value, 0);
  return rest > 0 ? [...head, { label: 'Autres', value: rest, other: true }] : head;
}

// Fil d'activité : commandes, livraisons, inscriptions, avis, abonnements payés, messages en échec.
export function activityFeed({ orders = [], merchants = [], reviews = [], payments = [], failures = [] }, limit = 8) {
  const events = [];
  orders.slice(0, 40).forEach((o) => {
    events.push({ id: `o-${o.id}`, kind: 'order', at: t(o.created_at), title: 'Nouvelle commande', detail: o.shop_name, amount: n(o.total_amount_fcfa), ref: o.id });
    if (o.status === 'DELIVERED' && o.delivered_at) events.push({ id: `d-${o.id}`, kind: 'delivered', at: t(o.delivered_at), title: 'Commande livrée', detail: o.driver_name ? `${o.shop_name} · ${o.driver_name}` : o.shop_name, amount: n(o.total_amount_fcfa), ref: o.id });
    if (o.status === 'CANCELLED') events.push({ id: `c-${o.id}`, kind: 'cancelled', at: t(o.created_at), title: 'Commande annulée', detail: o.shop_name, ref: o.id });
  });
  merchants.forEach((m) => events.push({ id: `m-${m.id}`, kind: 'shop', at: t(m.created_at), title: 'Nouvelle boutique', detail: m.shop_name, ref: m.id }));
  reviews.slice(0, 20).forEach((r) => events.push({ id: `r-${r.id}`, kind: n(r.rating) <= 2 ? 'bad-review' : 'review', at: t(r.created_at), title: `Avis ${n(r.rating)}/5`, detail: r.product_name || r.shop_name }));
  payments.slice(0, 20).forEach((p) => events.push({ id: `p-${p.id || p.invoice_token}`, kind: 'subscription', at: t(p.created_at), title: 'Abonnement payé', detail: p.shop_name, amount: n(p.amount_fcfa) }));
  failures.forEach((f) => events.push({ id: `w-${f.id}`, kind: 'failure', at: t(f.created_at), title: 'Message WhatsApp en échec', detail: f.shop_name }));
  return events.filter((e) => e.at).sort((a, b) => b.at - a.at).slice(0, limit);
}

// « il y a 5 min », « il y a 3 h », « hier », « il y a 4 j »
export function timeAgo(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'hier' : `il y a ${d} j`;
}
