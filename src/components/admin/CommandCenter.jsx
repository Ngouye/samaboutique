import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Wallet, ShoppingBag, Receipt, Store, UserRound, Truck, Star, Crown,
  MessageCircle, PackageX, MapPin, Clock, ChevronRight, CircleCheck, TriangleAlert, Eye, Globe, LayoutDashboard,
  CircleX, Banknote, Users, Package, Activity, Radio, Map as MapIcon,
} from 'lucide-react';
import { compact, fmt } from '../dashboard/analytics';
import { rise } from '../dashboard/ui';
import ShopsMap, { PLAN_META } from './ShopsMap';
import { productsSummary } from '../../utils/adminData';
import { NIGHT as C, NIGHT_CARD as PANEL } from '../night/theme';
import { NightPanel as Panel, Legend, RankList } from '../night/NightKit';
import { Kpi, FlowChart, Donut, GroupedColumns, HourHeatmap, HealthRow, Meter } from '../night/NightCharts';
import { dailyActivity, flowSummary, hourGrid, basketBuckets, paymentShares, activityFeed, timeAgo, WEEKDAYS } from '../../utils/adminOverview';

// Vue d'ensemble « salle de contrôle » : fond nuit, cartes vitrées, graphiques fins.
// Couleurs des données (vérifiées pour le daltonisme) : or, indigo, turquoise, et gris pour « Autres ».
const PERIODS = [7, 30, 90];

const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)} %`);
const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n > 1 ? many : one}`;

/* ------------------------------------------------------------------ */
/* Briques : panneau, tableau, infobulle                               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Chiffres clés                                                       */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Courbe d'activité (une ou deux séries, même unité)                  */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Anneau (moyens de paiement)                                         */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Colonnes groupées (montant des paniers)                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Carte de chaleur : heures de commande                               */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Colonne de droite : santé, offres, activité                         */
/* ------------------------------------------------------------------ */

const FEED = {
  order: { icon: ShoppingBag, color: C.indigo },
  delivered: { icon: Truck, color: C.teal },
  cancelled: { icon: CircleX, color: C.bad },
  shop: { icon: Store, color: C.gold },
  review: { icon: Star, color: C.gold },
  'bad-review': { icon: Star, color: C.bad },
  subscription: { icon: Crown, color: C.gold },
  failure: { icon: MessageCircle, color: C.bad },
};

function ShopMark({ merchant, size = 'h-12 w-12 text-lg' }) {
  return merchant.logo_url ? (
    <img src={merchant.logo_url} alt="" className={`${size} shrink-0 rounded-2xl bg-white object-cover ring-1 ring-white/20`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8a7cf1] to-[#4f3fe0] font-extrabold text-white`}>
      {(merchant.shop_name || '?').charAt(0).toUpperCase()}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Vue d'ensemble                                                      */
/* ------------------------------------------------------------------ */

export default function CommandCenter({
  merchants, series, scoped, scopeMerchant, health, missing, period, onPeriod, loadedAt, a, ov,
  onTab, onOpenMerchant, onOpenOrder, onScopeAll, shopUrl,
}) {
  const [metric, setMetric] = useState('revenue');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const hasOrders = !missing.includes('orders');
  const platform = !scopeMerchant;
  const ordersIn = useMemo(() => (hasOrders ? scoped.orders.filter((o) => loadedAt - Date.parse(o.created_at) <= period * 86400000) : []), [hasOrders, scoped.orders, loadedAt, period]);

  const flow = useMemo(() => flowSummary(dailyActivity({
    orders: hasOrders ? scoped.orders : null,
    series: platform ? series : [],
    merchants: platform ? merchants : [],
    days: period * 2,
    now: loadedAt,
  }), period), [hasOrders, scoped.orders, platform, series, merchants, period, loadedAt]);

  const heat = useMemo(() => hourGrid(scoped.orders, period, loadedAt), [scoped.orders, period, loadedAt]);
  const baskets = useMemo(() => basketBuckets(ordersIn), [ordersIn]);
  const payments = useMemo(() => paymentShares(ordersIn).map((s, i) => ({ ...s, color: s.other ? C.other : [C.gold, C.indigo, C.teal][i] })), [ordersIn]);
  const ps = useMemo(() => productsSummary(scoped.products, loadedAt), [scoped.products, loadedAt]);
  const feed = useMemo(() => activityFeed({
    orders: scoped.orders,
    merchants: platform ? merchants : [],
    reviews: scoped.reviews,
    payments: scoped.payments,
    failures: (health?.whatsapp?.recent_failures || []).filter((f) => platform || f.shop_name === scopeMerchant.shop_name),
  }, 8), [scoped, merchants, platform, health, scopeMerchant]);

  const metrics = [
    { id: 'revenue', label: "Chiffre d'affaires", series: [{ key: 'revenue', label: 'CA livré', color: C.gold }], format: (v) => `${fmt(v)} F` },
    { id: 'orders', label: 'Commandes', series: [{ key: 'orders', label: 'Passées', color: C.indigo }, ...(flow.delivered != null ? [{ key: 'delivered', label: 'Livrées', color: C.teal }] : [])], format: (v) => fmt(v) },
    ...(platform ? [{ id: 'shops', label: 'Inscriptions', series: [{ key: 'newMerchants', label: 'Nouvelles boutiques', color: C.indigo }], format: (v) => fmt(v) }] : []),
  ];
  const chosen = metrics.find((x) => x.id === metric) || metrics[0];
  const sparkOf = (key) => flow.buckets.slice(-14).map((b) => Number(b[key]) || 0);
  const vsLabel = `vs ${period} j préc.`;

  const watch = [
    { n: ov.late.length, label: 'commande(s) en attente depuis plus de 24 h', tab: 'orders', icon: Clock, color: C.gold },
    { n: (platform ? a.expiringSoon : a.expiringSoon.filter((m) => m.id === scopeMerchant.id)).length, label: 'abonnement(s) expirent dans 7 jours', tab: 'billing', icon: Crown, color: C.gold },
    { n: ov.waFailed, label: 'message(s) WhatsApp en échec', tab: 'system', icon: MessageCircle, color: C.bad },
    { n: ov.negative.length, label: 'avis négatif(s) en 30 jours', tab: 'reviews', icon: Star, color: C.bad },
    { n: ov.outOfStock, label: 'produit(s) en rupture de stock', tab: 'products', icon: PackageX, color: C.other },
    { n: platform ? merchants.length - a.located.length : (scopeMerchant.latitude == null ? 1 : 0), label: 'boutique(s) non localisée(s)', tab: 'merchants', icon: MapPin, color: C.other },
  ].filter((w) => w.n > 0);

  const plan = scopeMerchant ? (PLAN_META[scopeMerchant.subscription_plan] ? scopeMerchant.subscription_plan : 'debutant') : null;
  const planColors = { debutant: C.other, pro: C.indigo, premium: C.gold };
  const delivered = ov.os.delivered;
  const cancelled = ov.os.byStatus.CANCELLED || 0;

  return (
    <div className="@container space-y-5">
      {/* Bandeau du haut : plateforme ou boutique choisie, fraîcheur des données, période */}
      <motion.section variants={rise} className={`${PANEL} isolate p-4 sm:p-5`}>
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50%_120%_at_100%_0%,rgba(106,88,232,0.35),transparent_70%),radial-gradient(40%_90%_at_0%_100%,rgba(246,199,104,0.10),transparent_70%)]" aria-hidden="true" />
        <div className="flex flex-col gap-4 @min-[760px]:flex-row @min-[760px]:items-center @min-[760px]:justify-between">
          {scopeMerchant ? (
            <div className="flex min-w-0 items-center gap-3.5">
              <ShopMark merchant={scopeMerchant} />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#f9d784]/80">Boutique sélectionnée</p>
                <h2 className="truncate text-2xl font-extrabold tracking-[-0.02em] text-white">{scopeMerchant.shop_name}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-white/60">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: planColors[plan] }} />Forfait {PLAN_META[plan].label}</span>
                  {scopeMerchant.is_suspended
                    ? <span className="inline-flex items-center gap-1 text-rose-300"><CircleX className="h-3.5 w-3.5" /> Suspendue</span>
                    : <span className="inline-flex items-center gap-1 text-emerald-300"><CircleCheck className="h-3.5 w-3.5" /> Active</span>}
                </p>
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/50">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>
                En direct · mis à jour {timeAgo(loadedAt, now)}
              </p>
              <h2 className="mt-1.5 text-[1.7rem] font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-[2rem]">
                Plateforme <span className="font-editorial text-sunrise pr-1">Jaay ak Jënd</span>
              </h2>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {scopeMerchant && (
              <>
                <button type="button" onClick={() => onOpenMerchant(scopeMerchant.id)} className="btn-gold inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-extrabold"><Eye className="h-4 w-4" /> Fiche</button>
                <a href={shopUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/[0.06] px-4 text-sm font-semibold text-white ring-1 ring-white/12 hover:bg-white/10"><Globe className="h-4 w-4" /> Vitrine</a>
                <button type="button" onClick={onScopeAll} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/[0.06] px-4 text-sm font-semibold text-white ring-1 ring-white/12 hover:bg-white/10"><LayoutDashboard className="h-4 w-4" /> Toute la plateforme</button>
              </>
            )}
            <div className="flex rounded-full bg-white/[0.05] p-1 ring-1 ring-white/10" role="group" aria-label="Période">
              {PERIODS.map((p) => (
                <button key={p} type="button" onClick={() => onPeriod(p)} aria-pressed={period === p} className={`relative min-h-8 rounded-full px-3.5 text-xs font-bold transition-colors ${period === p ? 'text-[#1a1033]' : 'text-white/55 hover:text-white'}`}>
                  {period === p && <motion.span layoutId="cc-period" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#f9d784] to-[#f3b562] shadow-[0_8px_20px_-8px_rgba(246,199,104,0.8)]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  <span className="relative">{p} jours</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Repères rapides */}
        <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.06] @min-[560px]:grid-cols-3 @min-[1100px]:grid-cols-6">
          {(platform ? [
            { l: 'Boutiques', v: fmt(merchants.length), icon: Store },
            { l: 'Localisées', v: fmt(a.located.length), icon: MapPin },
            { l: 'Forfaits payants', v: fmt(a.paid.length), icon: Crown },
            { l: 'Revenu mensuel', v: `${compact(a.mrr)} F`, icon: Banknote },
            { l: 'Clients', v: fmt(ov.cs.total), icon: Users },
            { l: 'Abonnements (30 j)', v: `${compact(ov.pay.last30)} F`, icon: Wallet },
          ] : [
            { l: 'Produits', v: fmt(Number(scopeMerchant.products_count)), icon: Package },
            { l: 'Commandes', v: fmt(Number(scopeMerchant.orders_count)), icon: ShoppingBag },
            { l: 'Livrées', v: fmt(Number(scopeMerchant.delivered_count)), icon: Truck },
            { l: 'CA livré total', v: `${compact(Number(scopeMerchant.revenue_fcfa))} F`, icon: Wallet },
            { l: 'Clients', v: fmt(ov.cs.total), icon: Users },
            { l: 'Livreurs', v: fmt(scoped.drivers.length), icon: Activity },
          ]).map((x) => (
            <div key={x.l} className="min-w-0 bg-[#0e0c26] px-3.5 py-3">
              <dt className="flex items-start gap-1.5 text-[10.5px] font-bold uppercase leading-tight tracking-[0.08em] text-white/45 sm:tracking-[0.1em]"><x.icon className="h-3.5 w-3.5 shrink-0 text-[#f6c768]" />{x.l}</dt>
              <dd className="font-figures mt-1 truncate text-xl font-bold text-white">{x.v}</dd>
            </div>
          ))}
        </dl>
      </motion.section>

      {missing.length > 0 && (
        <motion.p variants={rise} className="flex items-start gap-3 rounded-2xl bg-[#f6c768]/10 p-4 text-sm font-semibold text-[#f9d784] ring-1 ring-[#f6c768]/25">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" /> Commandes, clients, produits, livreurs, avis et système : exécutez admin_complet.sql dans Supabase pour afficher toutes les données.
        </motion.p>
      )}

      <div className="grid grid-cols-1 gap-5 @min-[1240px]:grid-cols-[minmax(0,1fr)_330px] @min-[1240px]:items-start">
        {/* Colonne principale : chiffres clés et courbe */}
        <div className="@container min-w-0 space-y-5 @min-[1240px]:col-start-1 @min-[1240px]:row-start-1">
          <div className="grid grid-cols-1 gap-4 @min-[520px]:grid-cols-2 @min-[900px]:grid-cols-4">
            <Kpi label="CA livré" value={compact(flow.revenue)} unit="FCFA" color={C.gold} icon={Wallet} spark={sparkOf('revenue')} delta={flow.deltas.revenue} deltaLabel={vsLabel} />
            <Kpi label="Commandes" value={fmt(flow.orders)} color={C.indigo} icon={ShoppingBag} spark={sparkOf('orders')} delta={flow.deltas.orders} deltaLabel={vsLabel} />
            {flow.basket != null
              ? <Kpi label="Panier moyen" value={fmt(flow.basket)} unit="F" color={C.teal} icon={Receipt} spark={sparkOf('basket')} delta={flow.deltas.basket} deltaLabel={vsLabel} />
              : <Kpi label="Taux de livraison" value={pct(ov.os.deliveryRate)} color={C.teal} icon={Truck} hint="livrées sur livrées + annulées" />}
            {platform
              ? <Kpi label="Nouvelles boutiques" value={fmt(flow.newMerchants)} color={C.coral} icon={Store} spark={sparkOf('newMerchants')} delta={flow.deltas.newMerchants} deltaLabel={vsLabel} />
              : <Kpi label="Clients" value={fmt(ov.cs.total)} color={C.coral} icon={UserRound} hint={`${plural(ov.cs.repeat, 'fidèle')} · ${ov.cs.newLast30} nouveau${ov.cs.newLast30 > 1 ? 'x' : ''} en 30 j`} />}
          </div>

          <div className="grid grid-cols-1 gap-5 @min-[880px]:grid-cols-[minmax(0,1fr)_300px]">
            <Panel
              title="Activité"
              dot={chosen.series[0].color}
              subtitle={`${period > 31 ? 'Par semaine' : 'Par jour'} · ${period} derniers jours`}
              right={(
                <div className="flex rounded-full bg-white/[0.05] p-0.5 ring-1 ring-white/10" role="group" aria-label="Indicateur">
                  {metrics.map((x) => (
                    <button key={x.id} type="button" aria-pressed={chosen.id === x.id} onClick={() => setMetric(x.id)} className={`min-h-7 rounded-full px-2.5 text-[11px] font-bold transition-colors ${chosen.id === x.id ? 'bg-white/[0.12] text-white' : 'text-white/45 hover:text-white'}`}>
                      {x.label}
                    </button>
                  ))}
                </div>
              )}
              table={{
                columns: [
                  { key: 'longLabel', label: 'Période' },
                  { key: 'revenue', label: 'CA livré', align: 'right', format: (v) => `${fmt(v)} F` },
                  { key: 'orders', label: 'Commandes', align: 'right' },
                  ...(flow.delivered != null ? [{ key: 'delivered', label: 'Livrées', align: 'right' }] : []),
                  ...(platform ? [{ key: 'newMerchants', label: 'Inscriptions', align: 'right' }] : []),
                ],
                rows: flow.buckets,
              }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <Legend items={chosen.series} />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/25"><Radio className="h-3 w-3" /> En direct</span>
              </div>
              <FlowChart data={flow.buckets} series={chosen.series} format={chosen.format} animationKey={`${chosen.id}-${period}-${scopeMerchant?.id || 'all'}`} />
            </Panel>

            <Panel
              title="Moyens de paiement"
              dot={C.indigo}
              subtitle={`${plural(ordersIn.length, 'commande')} · ${period} j`}
              table={{ columns: [{ key: 'label', label: 'Paiement' }, { key: 'value', label: 'Commandes', align: 'right' }], rows: payments }}
            >
              {payments.length ? <Donut segments={payments} centerLabel="Commandes" /> : <p className="py-12 text-center text-sm text-white/45">Aucune commande sur la période.</p>}
            </Panel>
          </div>
        </div>

        {/* Colonne de droite (grand écran) ; ailleurs, juste après la courbe d'activité */}
        <aside className="-mb-5 min-w-0 gap-5 *:mb-5 *:break-inside-avoid @min-[640px]:columns-2 @min-[1240px]:col-start-2 @min-[1240px]:row-span-2 @min-[1240px]:row-start-1 @min-[1240px]:columns-1">
          <Panel title="Santé" dot={C.teal} subtitle={platform ? 'Plateforme' : 'Boutique'}>
            <ul className="space-y-2">
              <HealthRow label="Taux de livraison" detail={`${plural(delivered, 'livrée')} · ${plural(cancelled, 'annulée')}`} value={ov.os.deliveryRate} color={C.teal} />
              <HealthRow label="Paiement en ligne" detail="Part des commandes payées par mobile" value={ov.os.count ? ov.os.onlineShare : null} color={C.indigo} judge={false} />
              {platform
                ? <HealthRow label="Boutiques localisées" detail={`${a.located.length} sur ${merchants.length}`} value={merchants.length ? a.located.length / merchants.length : null} color={C.gold} />
                : <HealthRow label="Produits en ligne" detail={`${ps.live} sur ${ps.total}`} value={ps.total ? ps.live / ps.total : null} color={C.gold} />}
              <HealthRow label="Clients fidèles" detail="Au moins 2 commandes" value={ov.cs.total ? ov.cs.repeatRate : null} color={C.coral} judge={false} />
            </ul>
          </Panel>

          <Panel title="À surveiller" dot={watch.length ? C.bad : C.good} right={watch.length ? <span className="rounded-full bg-rose-400/15 px-2 py-0.5 text-[11px] font-extrabold text-rose-200 ring-1 ring-rose-400/30">{watch.length}</span> : null}>
            {watch.length === 0 ? (
              <p className="flex items-center gap-2 rounded-2xl bg-emerald-400/10 p-3.5 text-sm font-semibold text-emerald-200 ring-1 ring-emerald-400/20"><CircleCheck className="h-4 w-4" /> Tout est en ordre.</p>
            ) : (
              <ul className="space-y-1">
                {watch.map((w) => (
                  <li key={w.label}>
                    <button type="button" onClick={() => onTab(w.tab)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/[0.05]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${w.color}1f`, color: w.color }}><w.icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1 text-sm text-white/75"><strong className="font-figures text-white">{w.n}</strong> {w.label}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-white/30" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {platform ? (
            <Panel title="Forfaits" dot={C.gold} subtitle={`${compact(a.mrr)} F de revenu mensuel`}>
              <ul className="space-y-3.5">
                {a.planBreakdown.map((p) => (
                  <Meter key={p.id} label={p.label} value={p.value} total={merchants.length} color={planColors[p.id] || C.other} right={`${fmt(p.value)} · ${merchants.length ? Math.round((p.value / merchants.length) * 100) : 0} %`} />
                ))}
              </ul>
            </Panel>
          ) : (
            <Panel title="Catalogue" dot={C.gold} subtitle={plural(ps.total, 'produit')}>
              <ul className="space-y-3.5">
                <Meter label="En ligne" value={ps.live} total={ps.total} color={C.teal} />
                <Meter label="Brouillons" value={ps.draft} total={ps.total} color={C.other} />
                <Meter label="Programmés" value={ps.scheduled} total={ps.total} color={C.indigo} />
                <Meter label="En rupture de stock" value={ps.outOfStock} total={ps.total} color={C.bad} />
              </ul>
            </Panel>
          )}

          <Panel title="Activité récente" dot={C.indigo}>
            {feed.length === 0 ? (
              <p className="py-8 text-center text-sm text-white/45">Rien de nouveau pour le moment.</p>
            ) : (
              <ol className="relative space-y-1 before:absolute before:bottom-3 before:left-[17px] before:top-3 before:w-px before:bg-white/[0.08]">
                {feed.map((e) => {
                  const kind = FEED[e.kind];
                  const open = e.kind === 'shop' ? () => onOpenMerchant(e.ref)
                    : ['order', 'delivered', 'cancelled'].includes(e.kind) ? () => onOpenOrder(e.ref)
                      : () => onTab({ review: 'reviews', 'bad-review': 'reviews', subscription: 'billing', failure: 'system' }[e.kind]);
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={open} className="relative flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition hover:bg-white/[0.05]">
                        <span className="relative flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-lg ring-4 ring-[#100e2a]" style={{ background: `${kind.color}26`, color: kind.color }}>
                          <kind.icon className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-white">{e.title}</span>
                          <span className="block truncate text-[11px] text-white/45">{timeAgo(e.at, now)}{e.detail ? ` · ${e.detail}` : ''}</span>
                        </span>
                        {e.amount ? <span className="font-figures shrink-0 text-xs font-bold text-white/80">{compact(e.amount)} F</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        </aside>

        {/* Colonne principale : détail */}
        <div className="@container min-w-0 space-y-5 @min-[1240px]:col-start-1 @min-[1240px]:row-start-2">
          {hasOrders && (
            <div className="grid grid-cols-1 gap-5 @min-[640px]:grid-cols-2">
              <Panel
                title="Montant des paniers"
                dot={C.gold}
                subtitle={`Commandes par tranche · ${period} j`}
                table={{ columns: [{ key: 'long', label: 'Tranche' }, { key: 'cod', label: 'À la livraison', align: 'right' }, { key: 'online', label: 'Payé en ligne', align: 'right' }], rows: baskets }}
              >
                <div className="mb-2"><Legend items={[{ label: 'À la livraison', color: C.indigo }, { label: 'Payé en ligne', color: C.gold }]} /></div>
                <GroupedColumns rows={baskets} series={[{ key: 'cod', label: 'À la livraison', color: C.indigo }, { key: 'online', label: 'Payé en ligne', color: C.gold }]} animationKey={`${period}-${scopeMerchant?.id || 'all'}`} />
              </Panel>
              <Panel
                title="Heures de commande"
                dot={C.indigo}
                subtitle={heat.peak ? `Pic : ${WEEKDAYS[heat.peak.day].toLowerCase()} vers ${heat.peak.hour} h` : `${period} derniers jours`}
                table={{
                  columns: [{ key: 'day', label: 'Jour' }, { key: 'a', label: '0 h – 6 h', align: 'right' }, { key: 'b', label: '6 h – 12 h', align: 'right' }, { key: 'c', label: '12 h – 18 h', align: 'right' }, { key: 'd', label: '18 h – 24 h', align: 'right' }],
                  rows: heat.grid.map((row, r) => {
                    const part = (from) => row.slice(from, from + 6).reduce((x, y) => x + y, 0);
                    return { key: WEEKDAYS[r], day: WEEKDAYS[r], a: part(0), b: part(6), c: part(12), d: part(18) };
                  }),
                }}
              >
                <HourHeatmap grid={heat.grid} max={heat.max} />
              </Panel>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 @min-[640px]:grid-cols-2">
            {hasOrders && (
              <Panel title="Commandes par statut" dot={C.indigo} subtitle={`${plural(ov.os.count, 'commande')} · ${period} j`}>
                <RankList
                  items={ov.statusBars}
                  color={C.indigo}
                  format={(v) => fmt(v)}
                  detail={(b) => `${Math.round((b.value / Math.max(1, ov.os.count)) * 100)} %`}
                  empty="Aucune commande sur la période."
                  onPick={() => onTab('orders')}
                />
              </Panel>
            )}
            {platform ? (
              <Panel title="Meilleures boutiques" dot={C.gold} subtitle="CA livré depuis l'inscription">
                <RankList items={a.top.map((t) => ({ ...t, key: t.id }))} color={C.gold} format={(v) => `${compact(v)} F`} detail={(t) => plural(t.orders, 'livraison')} empty="Aucune vente livrée pour le moment." onPick={(t) => t.id && onOpenMerchant(t.id)} />
              </Panel>
            ) : (
              <Panel title="Produits les plus vendus" dot={C.gold} subtitle="Unités vendues">
                <RankList items={ps.topSold} color={C.gold} format={(v) => fmt(v)} detail={(p) => `${compact(p.revenue)} F`} empty="Aucun produit vendu pour le moment." onPick={() => onTab('products')} />
              </Panel>
            )}
          </div>

          {platform && (
            <Panel
              title="Carte des boutiques"
              dot={C.teal}
              subtitle={`${a.located.length} localisée${a.located.length > 1 ? 's' : ''} sur ${merchants.length}`}
              right={<button type="button" onClick={() => onTab('map')} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-white/[0.06] px-3 text-xs font-bold text-white ring-1 ring-white/10 hover:bg-white/10"><MapIcon className="h-3.5 w-3.5" /> Plein écran</button>}
            >
              <div className="grid grid-cols-1 gap-5 @min-[900px]:grid-cols-[minmax(0,1fr)_240px]">
                <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
                  <ShopsMap merchants={merchants} height={340} onOpenDetails={(m) => onOpenMerchant(m.id)} />
                </div>
                <div>
                  <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-white/40">Boutiques par ville</p>
                  <RankList items={a.cities.slice(0, 6)} color={C.teal} format={(v) => fmt(v)} empty="Aucune boutique localisée." />
                </div>
              </div>
            </Panel>
          )}
        </div>

      </div>
    </div>
  );
}
