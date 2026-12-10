import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import RollingNumber from '../motion/RollingNumber';
import { BlurWords } from '../landing/Magic';
import { useTilt } from '../../utils/motion';
import {
  ArrowRight, ArrowUpRight, QrCode, Truck, Store, ShoppingBag, Plus, Share2, Check,
  AlertCircle, Users, Wallet, Package, Clock, PackageOpen, PackageX, TriangleAlert, HandCoins, CircleCheck,
  TrendingUp, WhatsApp,
} from './icons';
import { computeAnalytics, PERIODS, PAY_GROUPS, statusGroupOf, fmt, compact } from './analytics';
import { rise } from './ui';
import { NIGHT as C, NIGHT_CARD as PANEL } from '../night/theme';
import { NightPanel, Legend, RankList } from '../night/NightKit';
import { Kpi, FlowChart, Donut, HourHeatmap, MiniSpark } from '../night/NightCharts';
import { hourGrid, WEEKDAYS } from '../../utils/adminOverview';

// Accueil de la boutique, version « salle de contrôle » : fond de nuit, cartes vitrées, graphiques fins.
// Couleurs des données (vérifiées pour le daltonisme) : or, indigo, turquoise, gris.

const EASE = [0.16, 1, 0.3, 1];
const container = { initial: {}, animate: { transition: { staggerChildren: 0.06 } } };
const plural = (n, word) => `${word}${n > 1 ? 's' : ''}`;
const percent = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
// Statuts regroupés (À traiter, En cours, Livrées, Annulées) sur fond de nuit
const GROUP_COLOR = { todo: C.gold, progress: C.indigo, done: C.teal, failed: C.other };
// Moyens de paiement : une couleur fixe par moyen, quel que soit le nombre de courbes affichées.
const PAY_COLOR = { wave: C.teal, orange_money: C.gold, cash: C.indigo, other: C.other };

/* ------------------------------------------------------------------ */

// Tuile du bandeau d'accueil (À traiter, En livraison, Caisse du jour, tendance de la semaine).
function HeroTile({ icon: Icon, value, unit, label, sub, hot = false, spark, sparkColor, valueClass = '', onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl p-3.5 text-left ring-1 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 md:p-4 ${hot
        ? 'bg-[linear-gradient(150deg,rgba(246,199,104,0.2),rgba(246,199,104,0.04))] ring-[#f6c768]/45 shadow-[0_0_34px_-10px_rgba(246,199,104,0.55)]'
        : 'bg-white/[0.045] ring-white/10 hover:bg-white/[0.07] hover:ring-white/20'}`}
    >
      <span className="flex items-start justify-between gap-2">
        <Icon className={`h-5 w-5 shrink-0 ${hot ? 'text-[#f6c768]' : 'text-white/45'}`} />
        {hot && <span className="mt-1 h-2 w-2 rounded-full bg-[#f6c768] motion-safe:animate-ping" aria-hidden="true" />}
      </span>
      <span className={`mt-3 whitespace-nowrap font-figures text-[1.45rem] font-semibold leading-none tracking-tight tabular-nums min-[400px]:text-[1.6rem] md:text-[1.85rem] ${valueClass || 'text-white'}`}>
        {value}{unit && <span className="ml-1 text-xs font-semibold text-white/45 md:text-sm">{unit}</span>}
      </span>
      <span className="mt-1.5 text-[13px] font-semibold leading-tight text-white/80">{label}</span>
      <span className="mt-0.5 flex items-end justify-between gap-2">
        <span className="min-w-0 text-xs leading-snug text-white/45">{sub}</span>
        {spark && <span className="-mb-1 hidden w-[72px] shrink-0 min-[420px]:block"><MiniSpark values={spark} color={sparkColor} /></span>}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */

// Tâche de la section « À faire maintenant ».
const TASK_TONES = {
  amber: { dot: 'bg-amber-300', text: 'text-amber-200', ring: 'hover:ring-amber-300/40' },
  sky: { dot: 'bg-sky-300', text: 'text-sky-300', ring: 'hover:ring-sky-300/40' },
  violet: { dot: 'bg-violet-300', text: 'text-violet-200', ring: 'hover:ring-violet-300/40' },
  red: { dot: 'bg-rose-400', text: 'text-rose-300', ring: 'hover:ring-rose-300/40' },
  emerald: { dot: 'bg-emerald-300', text: 'text-emerald-300', ring: 'hover:ring-emerald-300/40' },
};

function TaskCard({ task }) {
  const tone = TASK_TONES[task.tone];
  const Icon = task.icon;
  const tilt = useTilt({ max: 6 });
  return (
    <motion.button
      type="button"
      onClick={task.go}
      whileTap={{ scale: 0.97 }}
      style={tilt.style}
      {...tilt.handlers}
      className={`${PANEL} group flex w-[78%] shrink-0 snap-start flex-col p-4 text-left transition-shadow @min-[440px]:w-auto md:p-5 ${tone.ring}`}
    >
      <span className={`flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] ${tone.text}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
        {task.kicker}
        <Icon className="ml-auto h-4 w-4 opacity-80" />
      </span>
      <span className="mt-3 font-figures text-4xl font-semibold leading-none tracking-tight text-white tabular-nums">
        <RollingNumber value={task.value} />{task.unit && <span className="ml-1 text-xl font-medium text-white/40">{task.unit}</span>}
      </span>
      <span className="mt-1.5 text-sm font-semibold text-white/90">{task.label}</span>
      <span className="mt-0.5 text-xs leading-relaxed text-white/50">{task.hint}</span>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-[#f9d784]">
        {task.action} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </span>
      {tilt.enabled && <span className="tilt-glare" aria-hidden="true" />}
    </motion.button>
  );
}

/* ------------------------------------------------------------------ */

// Premiers pas d'une nouvelle boutique : calculés à partir de ses données, masquables.
function useStartSteps({ merchant, products, driverCount, ordersCount, inDirectory, onNavigate, onAddProduct, onShare }) {
  const storageKey = `sb_demarrage_masque_${merchant?.id}`;
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(storageKey) === '1'; } catch { return false; }
  });
  const steps = [
    { id: 'logo', done: Boolean(merchant?.logo_url), label: 'Ajouter votre logo', hint: 'Il s’affiche en haut de votre vitrine.', action: 'Ajouter', go: () => onNavigate('settings') },
    { id: 'description', done: (merchant?.description || '').trim().length >= 20, label: 'Présenter votre boutique', hint: 'Quelques mots sur ce que vous vendez.', action: 'Écrire', go: () => onNavigate('settings') },
    { id: 'products', done: products.length >= 3, label: `Ajouter 3 produits (${Math.min(products.length, 3)}/3)`, hint: 'Une belle photo et un prix suffisent.', action: 'Ajouter', go: onAddProduct },
    { id: 'driver', done: driverCount > 0, label: 'Ajouter un livreur', hint: 'Il reçoit vos courses sur son téléphone.', action: 'Ajouter', go: () => onNavigate('team') },
    { id: 'directory', done: Boolean(inDirectory), label: 'Apparaître dans « Boutiques près de moi »', hint: 'Paramètres : localisez votre boutique, puis cochez la case. Il faut aussi au moins un produit.', action: 'Activer', go: () => onNavigate('settings') },
    { id: 'order', done: ordersCount > 0, label: 'Recevoir votre première commande', hint: 'Partagez votre vitrine sur WhatsApp et dans votre statut.', action: 'Partager', go: onShare },
  ];
  const done = steps.filter((s) => s.done).length;
  const hide = () => {
    try { localStorage.setItem(storageKey, '1'); } catch { /* stockage indisponible */ }
    setHidden(true);
  };
  return { steps, done, visible: !hidden && done < steps.length, hide };
}

function StartChecklist({ steps, done, onHide, onWhatsApp }) {
  const next = steps.find((s) => !s.done);
  const pct = Math.round((done / steps.length) * 100);
  return (
    <motion.section variants={rise} aria-labelledby="start-title" className={`${PANEL} flex flex-col p-5 md:p-6`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="start-title" className="text-lg font-bold text-white md:text-xl">Bien démarrer</h2>
          <p className="mt-0.5 text-sm text-white/55">{done} étape{done > 1 ? 's' : ''} sur {steps.length} complétée{done > 1 ? 's' : ''} · <span className="font-semibold text-white/80">{pct} %</span></p>
        </div>
        <button type="button" onClick={onHide} className="min-h-9 shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white">
          Masquer
        </button>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.08]" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Progression">
        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: EASE }} className="h-full rounded-full bg-gradient-to-r from-[#7c6cf0] via-[#c39bf0] to-[#f6c768] shadow-[0_0_14px_rgba(246,199,104,0.45)]" />
      </div>
      <ol className="mt-3">
        {steps.map((s) => (
          <li key={s.id} className="flex min-h-11 items-center gap-3 py-1.5">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${s.done ? 'border-[#8a7cf1] bg-[#8a7cf1]/20 text-[#d9d3ff] shadow-[0_0_12px_-2px_rgba(138,124,241,0.7)]' : 'border-white/25'}`}>
              {s.done && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm font-semibold ${s.done ? 'text-white/60' : 'text-white'}`}>{s.label}</span>
              {s === next && <span className="block text-xs leading-snug text-white/50">{s.hint}</span>}
            </span>
            {!s.done && (
              <button type="button" onClick={s.go} className={`inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${s === next ? 'btn-gold' : 'bg-white/[0.07] text-white ring-1 ring-white/15 hover:bg-white/[0.12]'}`}>
                {s.action} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {/* Partage WhatsApp : le premier réflexe pour trouver des clients */}
      <div className="mt-auto pt-3">
        <div className="flex flex-col gap-3 rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/10 sm:flex-row sm:items-center">
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25d366] text-white shadow-[0_10px_24px_-10px_rgba(37,211,102,0.8)]"><WhatsApp className="h-6 w-6" /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-white">Partager votre boutique sur WhatsApp</span>
              <span className="block text-xs leading-snug text-white/55">Envoyez le lien de votre vitrine à vos clients et dans votre statut.</span>
            </span>
          </span>
          <button type="button" onClick={onWhatsApp} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 transition-colors hover:bg-white/[0.14]">
            <Share2 className="h-4 w-4" /> Partager sur WhatsApp
          </button>
        </div>
      </div>
    </motion.section>
  );
}

/* ------------------------------------------------------------------ */

export default function Overview({
  merchant, orders, products, driverBalances, today, shopUrl, inDirectory,
  onNavigate, onOpenQR, onSelectDriver, onAddProduct, onShare,
}) {
  const [period, setPeriod] = useState(30);
  const [metric, setMetric] = useState('pay');
  // Le ticket de caisse « s'imprime » à la première ouverture de l'accueil dans la visite, pas à chaque fois.
  const [printReceipt] = useState(() => {
    try { return !sessionStorage.getItem('sb_ticket_imprime'); } catch { return true; }
  });
  const [now] = useState(() => new Date());
  useEffect(() => {
    try { sessionStorage.setItem('sb_ticket_imprime', '1'); } catch { /* stockage indisponible */ }
  }, []);
  const a = useMemo(() => computeAnalytics(orders, products, period), [orders, products, period]);
  // Courbe « Aperçu des performances » : points regroupés (5 j sur un mois, 15 j sur trois mois)
  // pour lire la tendance plutôt que les pics d'une seule journée.
  const chartBucket = period <= 7 ? 1 : period <= 31 ? 5 : 15;
  const chart = useMemo(() => computeAnalytics(orders, products, period, undefined, { bucketDays: chartBucket }), [orders, products, period, chartBucket]);
  // La semaine en cours (tuiles du bandeau) : caisse d'hier, tendance des commandes.
  const week = useMemo(() => computeAnalytics(orders, products, 7), [orders, products]);
  const heat = useMemo(() => hourGrid(orders, period, now.getTime()), [orders, period, now]);
  const periodLabel = `${period} j`;
  const count = (status) => orders.filter((o) => o.status === status).length;
  const pending = count('PENDING');
  const preparing = count('PREPARING');
  const inTransit = count('IN_TRANSIT');
  const outOfStock = products.filter((p) => p.stock <= 0).length;
  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
  const toCollect = driverBalances.reduce((sum, d) => sum + Math.max(0, d.aReverser), 0);
  const rangeText = `du ${new Date(a.range.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} au ${new Date(a.range.end - 1).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
  const hour = now.getHours();
  // Trait d'union insécable : « après-midi » ne se coupe jamais en fin de ligne.
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après‑midi' : 'Bonsoir';
  const yesterdayCash = week.series.length > 1 ? week.series[week.series.length - 2].revenue : 0;
  const trend = week.ordersDelta;

  const start = useStartSteps({
    merchant, products, driverCount: driverBalances.length, ordersCount: orders.length, inDirectory, onNavigate, onAddProduct, onShare,
  });
  const shareOnWhatsApp = () => {
    const text = `Découvrez ma boutique ${merchant?.shop_name || ''} : commandez en ligne, payez à la livraison, par Wave, Orange Money, Free Money ou Wizall. ${shopUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  const tasks = [
    pending > 0 && {
      id: 'pending', tone: 'amber', icon: Clock, kicker: 'Nouvelles', value: pending, label: `${plural(pending, 'commande')} à traiter`,
      hint: 'Acceptez-les pour lancer la préparation.', action: 'Traiter', go: () => onNavigate('orders', { status: 'PENDING' }),
    },
    preparing > 0 && {
      id: 'preparing', tone: 'sky', icon: PackageOpen, kicker: 'En cours', value: preparing, label: 'en préparation',
      hint: 'À remettre à un livreur une fois prêtes.', action: 'Voir', go: () => onNavigate('orders', { status: 'PREPARING' }),
    },
    inTransit > 0 && {
      id: 'transit', tone: 'violet', icon: Truck, kicker: 'Sur la route', value: inTransit, label: 'en livraison',
      hint: 'Le client attend son colis.', action: 'Suivre', go: () => onNavigate('orders', { status: 'IN_TRANSIT' }),
    },
    outOfStock > 0 && {
      id: 'out', tone: 'red', icon: PackageX, kicker: 'Rupture', value: outOfStock, label: `${plural(outOfStock, 'produit')} épuisé${outOfStock > 1 ? 's' : ''}`,
      hint: 'Vos clients ne peuvent plus les commander.', action: 'Réapprovisionner', go: () => onNavigate('products', { productFilter: 'OUT' }),
    },
    lowStock > 0 && {
      id: 'low', tone: 'amber', icon: TriangleAlert, kicker: 'Stock faible', value: lowStock, label: `${plural(lowStock, 'produit')} presque épuisé${lowStock > 1 ? 's' : ''}`,
      hint: '5 pièces ou moins en stock.', action: 'Voir les produits', go: () => onNavigate('products', { productFilter: 'LOW' }),
    },
    toCollect > 0 && {
      id: 'collect', tone: 'emerald', icon: HandCoins, kicker: 'Livreurs', value: toCollect, unit: 'F', label: 'à récupérer auprès des livreurs',
      hint: 'Espèces encaissées aujourd’hui, frais de course déduits.', action: 'Voir l’équipe', go: () => onNavigate('team'),
    },
  ].filter(Boolean);

  // Grand titre du bandeau : toujours fidèle aux chiffres de la boutique.
  const growing = (week.revenueDelta ?? 0) > 0 || (trend ?? 0) > 0;
  const headline = orders.length === 0
    ? 'Votre boutique est prête à vendre.'
    : growing ? 'Votre boutique grandit cette semaine.'
      : pending > 0 ? 'Vos clients vous attendent.'
        : tasks.length > 0 ? 'Quelques points à surveiller.' : 'Tout est à jour aujourd’hui.';
  const summary = [
    pending > 0 ? `${pending} ${plural(pending, 'commande')} en attente de traitement` : 'Aucune commande en attente',
    trend ? { text: `Activité en ${trend > 0 ? 'hausse' : 'baisse'} de `, value: percent(trend), up: trend > 0 } : null,
  ].filter(Boolean);

  const quickActions = [
    { label: 'Ajouter un produit', short: 'Produit', icon: Plus, onClick: onAddProduct, primary: true },
    { label: 'Ma vitrine', icon: Store, href: shopUrl, external: true },
    { label: 'Partager ma vitrine', short: 'Partager', mid: 'Partager', icon: Share2, onClick: onShare },
    { label: 'QR code boutique', short: 'QR code', mid: 'QR code', icon: QrCode, onClick: onOpenQR },
  ];

  const payShown = PAY_GROUPS.filter((g) => g.id !== 'other' || a.payTotals.payOther > 0);
  const metrics = [
    { id: 'pay', label: 'Par paiement', series: payShown.map((g) => ({ key: g.key, label: g.label, color: PAY_COLOR[g.id], total: a.payTotals[g.key] })), format: (v) => `${fmt(v)} F` },
    { id: 'revenue', label: "Chiffre d'affaires", series: [{ key: 'revenue', label: "Chiffre d'affaires", color: C.gold, total: a.revenue }], format: (v) => `${fmt(v)} F` },
    { id: 'orders', label: 'Commandes', series: [{ key: 'orders', label: 'Reçues', color: C.indigo }, { key: 'delivered', label: 'Livrées', color: C.teal }], format: (v) => fmt(v) },
  ];
  const chosen = metrics.find((m) => m.id === metric) || metrics[0];
  const statusSegments = a.statusBreakdown.map((g) => ({ label: g.label, value: g.value, color: GROUP_COLOR[g.id] || C.other }));
  const vs = `vs ${periodLabel} préc.`;

  const performance = (
    <NightPanel
      title="Aperçu des performances"
      dot={C.gold}
      subtitle={`${rangeText} · ${chartBucket === 1 ? 'par jour' : `par tranche de ${chartBucket} jours`}`}
      right={(
        <div className="flex rounded-full bg-white/[0.05] p-0.5 ring-1 ring-white/10" role="group" aria-label="Période">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`relative min-h-7 rounded-full px-2.5 text-[11px] font-bold transition-colors ${period === p.id ? 'text-[#1a1033]' : 'text-white/50 hover:text-white'}`}
            >
              {period === p.id && (
                <motion.span layoutId="period-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#f9d784] to-[#f3b562]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
              )}
              <span className="relative">{p.id} j</span>
            </button>
          ))}
        </div>
      )}
      table={{
        columns: [
          { key: 'longLabel', label: 'Période' },
          ...chosen.series.map((s) => ({ key: s.key, label: s.label, align: 'right', format: chosen.format })),
        ],
        rows: chart.series,
      }}
      className="flex flex-col"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex rounded-xl bg-white/[0.04] p-0.5 ring-1 ring-white/10" role="group" aria-label="Indicateur">
          {metrics.map((m) => (
            <button key={m.id} type="button" aria-pressed={chosen.id === m.id} onClick={() => setMetric(m.id)} className={`min-h-8 rounded-[10px] px-3 text-xs font-bold transition-colors ${chosen.id === m.id ? 'bg-white/[0.12] text-white' : 'text-white/45 hover:text-white'}`}>
              {m.label}
            </button>
          ))}
        </div>
        <Legend items={chosen.series.map((s) => ({ ...s, label: s.total != null ? `${s.label} · ${compact(s.total)} F` : s.label }))} />
      </div>
      <div className="mt-auto">
        <FlowChart data={chart.series} series={chosen.series} format={chosen.format} animationKey={`${chosen.id}-${period}`} tall={start.visible} />
      </div>
    </NightPanel>
  );

  const statusPanel = (
    <NightPanel
      title="Statut des commandes"
      dot={C.indigo}
      subtitle={`${a.ordersCount} ${plural(a.ordersCount, 'commande')} · ${periodLabel}`}
      table={{ columns: [{ key: 'label', label: 'Statut' }, { key: 'value', label: 'Commandes', align: 'right' }], rows: statusSegments }}
    >
      {a.ordersCount ? <Donut segments={statusSegments} centerLabel="Commandes" /> : <p className="py-12 text-center text-sm text-white/45">Aucune commande sur la période.</p>}
    </NightPanel>
  );

  return (
    <motion.div variants={container} initial="initial" animate="animate" className="@container mx-auto flex max-w-[1240px] flex-col gap-6 md:gap-8">
      {/* Bandeau d'accueil : bordure dorée et violette, la journée en un coup d'œil */}
      <motion.section variants={rise} className="relative rounded-[2rem] bg-[linear-gradient(125deg,rgba(246,199,104,0.75),rgba(246,199,104,0.12)_32%,rgba(138,124,241,0.18)_62%,rgba(138,124,241,0.7))] p-px shadow-[0_0_70px_-28px_rgba(246,199,104,0.55),0_40px_80px_-40px_rgba(0,0,0,0.9)]">
        <div className="relative isolate overflow-hidden rounded-[calc(2rem-1px)] bg-[#0f0d28] p-5 text-white md:p-8">
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
            <div className="absolute inset-0 bg-[radial-gradient(55%_85%_at_0%_0%,rgba(246,199,104,0.16),transparent_70%),radial-gradient(60%_90%_at_100%_100%,rgba(106,88,232,0.42),transparent_70%)]" />
            <div className="absolute inset-0 bg-[linear-gradient(rgba(174,166,247,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(174,166,247,0.07)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:linear-gradient(to_left,black,transparent_75%)]" />
            <div className="hero-grain absolute inset-0 opacity-[0.07] mix-blend-overlay" />
          </div>

          <div className="flex flex-col gap-6 @min-[1080px]:flex-row @min-[1080px]:items-stretch @min-[1080px]:justify-between">
            <div className="flex min-w-0 flex-col">
              <p className="text-base font-semibold text-white/85 md:text-lg">{greeting}, {merchant?.shop_name || 'Marchand'}</p>
              <h1 className="mt-2 text-balance font-ledger text-[2rem] leading-[1.04] min-[400px]:text-[2.25rem] tracking-[-0.01em] text-[#f6c768] [text-shadow:0_0_40px_rgba(246,199,104,0.35)] md:text-[3.2rem]">
                <BlurWords text={headline} delay={0.1} />
              </h1>
              <p className="mt-3 text-[15px] text-white/65 md:text-base">
                {summary.map((part, i) => (
                  <span key={i}>
                    {i > 0 && <span className="mx-2 text-white/30">·</span>}
                    {typeof part === 'string' ? part : <>{part.text}<span className={`font-bold ${part.up ? 'text-emerald-300' : 'text-rose-300'}`}>{part.value}</span></>}
                  </span>
                ))}
              </p>

              {/* Actions rapides : icônes sur téléphone, boutons à partir de la tablette */}
              <div className="mt-6 grid grid-cols-4 gap-2 sm:flex sm:flex-wrap sm:gap-2.5 @min-[1080px]:mt-auto @min-[1080px]:pt-7">
                {quickActions.map((q) => {
                  const Tag = q.href ? 'a' : 'button';
                  const linkProps = q.href ? { href: q.href, target: '_blank', rel: 'noreferrer' } : { type: 'button', onClick: q.onClick };
                  return (
                    <Tag
                      key={q.label}
                      {...linkProps}
                      className={`group flex flex-col items-center gap-1.5 text-center sm:flex-row sm:gap-2 sm:rounded-xl sm:px-4 sm:py-2.5 sm:text-sm sm:font-bold sm:transition-all ${q.primary ? 'sm:btn-gold' : 'sm:bg-white/[0.06] sm:text-white sm:ring-1 sm:ring-white/15 sm:hover:bg-white/[0.12]'}`}
                    >
                      <span className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-transform group-active:scale-95 sm:h-auto sm:w-auto sm:rounded-none sm:bg-transparent sm:shadow-none sm:ring-0 ${q.primary ? 'max-sm:btn-gold' : 'bg-white/[0.08] text-white ring-1 ring-white/15 sm:bg-transparent'}`}>
                        <q.icon className="h-5 w-5 sm:h-4 sm:w-4" />
                      </span>
                      {/* Libellés : courts sur téléphone, moyens quand les chiffres sont à côté, complets sinon */}
                      <span className="whitespace-nowrap text-[11px] font-semibold leading-tight text-white/70 sm:text-sm sm:font-bold sm:text-inherit">
                        <span className="sm:hidden">{q.short || q.label}</span>
                        <span className="hidden sm:inline @min-[1200px]:hidden">{q.mid || q.label}</span>
                        <span className="hidden @min-[1200px]:inline">{q.label}</span>
                      </span>
                      {q.external && <ArrowUpRight className="hidden h-3.5 w-3.5 text-white/50 sm:block" />}
                    </Tag>
                  );
                })}
              </div>
            </div>

            {/* La journée en quatre chiffres */}
            <div className="grid grid-cols-2 gap-2.5 @min-[640px]:grid-cols-4 @min-[1080px]:w-[440px] @min-[1080px]:shrink-0 @min-[1080px]:grid-cols-2">
              <HeroTile
                icon={Clock}
                value={<RollingNumber value={pending} />}
                label="À traiter"
                sub={pending > 0 ? 'Action requise' : 'Rien en attente'}
                hot={pending > 0}
                onClick={() => onNavigate('orders', { status: 'PENDING' })}
              />
              <HeroTile
                icon={Truck}
                value={<RollingNumber value={inTransit} />}
                label="En livraison"
                sub={inTransit > 0 ? `${plural(inTransit, 'Livreur')} en route` : 'Aucune course en cours'}
                onClick={() => onNavigate('orders', { status: 'IN_TRANSIT' })}
              />
              <HeroTile
                icon={Wallet}
                value={<RollingNumber value={today.totalEnbaisse} />}
                unit="FCFA"
                label="Caisse du jour"
                sub={`Hier : ${fmt(yesterdayCash)} F`}
                spark={week.series.map((s) => s.revenue)}
                sparkColor={C.indigo}
                onClick={() => onNavigate('drivers')}
              />
              <HeroTile
                icon={TrendingUp}
                value={trend == null ? week.ordersCount : percent(trend)}
                valueClass={trend == null || trend === 0 ? '' : trend > 0 ? 'text-emerald-300' : 'text-rose-300'}
                label={trend == null ? `${plural(week.ordersCount, 'Commande')} · 7 jours` : 'Commandes · 7 jours'}
                sub={trend == null ? 'Pas encore de comparaison' : `${week.ordersCount} cette semaine`}
                spark={week.series.map((s) => s.orders)}
                sparkColor={C.gold}
                onClick={() => onNavigate('orders')}
              />
            </div>
          </div>
        </div>
      </motion.section>

      {merchant?.subscription_status === 'expired' && (
        <motion.div variants={rise} className="flex flex-col gap-4 rounded-2xl bg-rose-400/10 p-5 ring-1 ring-rose-400/30 sm:flex-row sm:items-center">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-400/15 text-rose-300"><AlertCircle className="h-5 w-5" /></span>
          <div className="flex-1">
            <h3 className="font-bold text-rose-100">Abonnement expiré</h3>
            <p className="mt-0.5 text-sm text-rose-200/80">Votre boutique est actuellement fermée au public. Renouvelez votre abonnement pour la rouvrir.</p>
          </div>
          <button type="button" onClick={() => onNavigate('billing')} className="btn-gold rounded-full px-5 py-2.5 text-sm font-extrabold">Renouveler</button>
        </motion.div>
      )}

      {/* Premiers pas + courbe des ventes (sinon : courbe + statuts) */}
      <div className="grid grid-cols-1 gap-5 @min-[900px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {start.visible ? (
          <StartChecklist steps={start.steps} done={start.done} onHide={start.hide} onWhatsApp={shareOnWhatsApp} />
        ) : statusPanel}
        {performance}
      </div>

      {/* Indicateurs de la période */}
      <section aria-labelledby="perf-title" className="flex flex-col gap-4">
        <motion.div variants={rise} className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="perf-title" className="font-ledger text-2xl text-white md:text-[1.75rem]">Vos ventes</h2>
            <p className="text-sm text-white/50">{period} derniers jours, {rangeText}</p>
          </div>
        </motion.div>
        <div className="grid grid-cols-1 gap-4 @min-[520px]:grid-cols-2 @min-[960px]:grid-cols-4">
          <Kpi label="CA livré" value={fmt(a.revenue)} unit="F" color={C.gold} icon={Wallet} spark={a.spark.map((s) => s.revenue)} delta={a.revenueDelta} deltaLabel={vs} />
          <Kpi label="Commandes" value={fmt(a.ordersCount)} color={C.indigo} icon={ShoppingBag} spark={a.spark.map((s) => s.orders)} delta={a.ordersDelta} deltaLabel={vs} onClick={() => onNavigate('orders')} />
          <Kpi label="Panier moyen" value={fmt(a.avgBasket)} unit="F" color={C.teal} icon={Package} spark={a.spark.map((s) => (s.delivered ? s.revenue / s.delivered : 0))} delta={a.avgBasketDelta} deltaLabel={vs} />
          <Kpi label="Taux de livraison" value={`${Math.round(a.deliveryRate * 100)}`} unit="%" color={C.coral} icon={Truck} spark={a.spark.map((s) => (s.orders ? s.delivered / s.orders : 0))} delta={a.deliveryRateDelta} points deltaLabel={vs} />
        </div>
      </section>

      {/* À faire maintenant + caisse du jour */}
      <div className="grid grid-cols-1 gap-6 @min-[900px]:grid-cols-[minmax(0,1fr)_330px] @min-[900px]:items-start">
        <motion.section variants={rise} aria-labelledby="todo-title" className="@container min-w-0">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="todo-title" className="font-ledger text-2xl text-white md:text-[1.75rem]">À faire maintenant</h2>
            {tasks.length > 0 && <span className="text-sm font-semibold text-white/50">{tasks.length} point{tasks.length > 1 ? 's' : ''}</span>}
          </div>
          {tasks.length === 0 ? (
            <div className={`${PANEL} flex items-center gap-4 p-5`}>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/25"><CircleCheck className="h-6 w-6" /></span>
              <div>
                <p className="font-bold text-white">Rien à traiter pour le moment</p>
                <p className="text-sm text-white/55">Aucune commande en attente, aucun produit en rupture. Partagez votre vitrine pour attirer de nouveaux clients.</p>
              </div>
            </div>
          ) : (
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 @min-[440px]:mx-0 @min-[440px]:grid @min-[440px]:grid-cols-2 @min-[440px]:overflow-visible @min-[440px]:px-0 @min-[440px]:pb-0 @min-[700px]:grid-cols-3">
              {tasks.map((t) => <TaskCard key={t.id} task={t} />)}
            </div>
          )}
        </motion.section>

        {/* Ticket de caisse du jour : il sort de la fente de l'imprimante (une fois par visite) */}
        <motion.section variants={rise} aria-label="Caisse du jour" className="relative @min-[900px]:mt-[2.6rem]">
          <div aria-hidden="true" className="relative z-10 h-3.5 rounded-full bg-gradient-to-b from-[#2a2560] to-[#0a0920] shadow-[0_8px_14px_-8px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
            <span className="absolute inset-x-6 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-black/60" />
            <span className="absolute right-3 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
          </div>
          <div className="-mt-2 overflow-hidden px-3 pt-2">
            <motion.div
              initial={printReceipt ? { y: '-100%' } : false}
              animate={{ y: '0%' }}
              transition={{ duration: 1.5, delay: 0.35, ease: [0.3, 0.9, 0.35, 1] }}
              className="[filter:drop-shadow(0_18px_30px_rgba(0,0,0,0.55))]"
            >
              <div className="receipt-edge bg-[#fbfaf6] px-5 pb-9 pt-5">
                <div className="flex items-center justify-between font-figures text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-400">
                  <span>Caisse du jour</span>
                  <span>{now.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span>
                </div>
                <p className="mt-4 font-figures text-[2.6rem] font-semibold leading-none tracking-tight text-ink">
                  <RollingNumber value={today.totalEnbaisse} /><span className="ml-1.5 text-lg font-medium text-stone-400">F</span>
                </p>
                <p className="mt-1.5 text-xs text-stone-500">Commandes livrées aujourd’hui</p>
                <div className="my-4 border-t border-dashed border-stone-300" />
                <dl className="space-y-2.5 font-figures text-sm tabular-nums">
                  <div className="flex justify-between gap-3">
                    <dt className="font-sans text-stone-500">Frais de livraison</dt>
                    <dd className="text-stone-700">− <RollingNumber value={today.partLivreur} /> F</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-base">
                    <dt className="font-sans font-bold text-ink">Votre part</dt>
                    <dd className="font-semibold text-brand-700"><RollingNumber value={today.partMarchand} /> F</dd>
                  </div>
                </dl>
                <div className="my-4 border-t border-dashed border-stone-300" />
                <p className="text-center font-figures text-[10px] font-semibold uppercase tracking-[0.35em] text-stone-400">Jërëjëf · Merci</p>
              </div>
            </motion.div>
          </div>
        </motion.section>
      </div>

      {/* Heures de commande + statuts (quand les premiers pas occupent la place des statuts) */}
      <div className={`grid grid-cols-1 gap-5 ${start.visible ? '@min-[900px]:grid-cols-[minmax(0,1fr)_320px] @min-[900px]:items-start' : ''}`}>
        <NightPanel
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
          <p className="mt-3 text-xs text-white/45">Publiez vos nouveautés et vos statuts WhatsApp juste avant vos heures de pointe.</p>
        </NightPanel>
        {start.visible && statusPanel}
      </div>

      {/* Commandes récentes, meilleurs produits, équipe */}
      <div className="grid grid-cols-1 gap-5 @min-[760px]:grid-cols-2 @min-[1100px]:grid-cols-3">
        <NightPanel
          title="Commandes récentes"
          dot={C.indigo}
          subtitle="Les 6 dernières reçues"
          right={<button type="button" onClick={() => onNavigate('orders')} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-white/[0.06] px-3 text-xs font-bold text-white ring-1 ring-white/10 hover:bg-white/10">Tout voir <ArrowRight className="h-3.5 w-3.5" /></button>}
        >
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 py-12 text-center">
              <ShoppingBag className="mx-auto mb-3 h-9 w-9 text-white/25" />
              <p className="text-sm text-white/55">Aucune commande pour le moment.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {orders.slice(0, 6).map((o) => {
                const g = statusGroupOf(o.status);
                return (
                  <li key={o.id}>
                    <button type="button" onClick={() => onNavigate('orders')} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-white/[0.04]">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8a7cf1]/30 to-[#4f3fe0]/20 text-sm font-bold text-white ring-1 ring-white/10">
                        {(o.customer_name || '?').charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-white">{o.customer_name}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-white/50">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: GROUP_COLOR[g.id] || C.other }} />
                          <span className="truncate">{g.label} · {new Date(o.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                        </span>
                      </span>
                      <span className="shrink-0 font-figures font-semibold text-white tabular-nums">{fmt(o.total_amount_fcfa)} F</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </NightPanel>

        <NightPanel
          title="Meilleurs produits"
          dot={C.gold}
          subtitle="Classés par chiffre généré"
          table={{
            columns: [
              { key: 'name', label: 'Produit' },
              { key: 'quantity', label: 'Vendus', align: 'right' },
              { key: 'revenue', label: 'Chiffre', align: 'right', format: (v) => `${fmt(v)} F` },
            ],
            rows: a.topProducts,
          }}
        >
          <RankList
            items={a.topProducts.map((p, i) => ({ key: `${i}-${p.name}`, label: p.name, value: p.revenue, quantity: p.quantity }))}
            color={C.gold}
            format={(v) => `${compact(v)} F`}
            detail={(p) => `${p.quantity} ${plural(p.quantity, 'vendu')}`}
            empty="Aucune vente sur la période."
            onPick={() => onNavigate('products')}
          />
        </NightPanel>

        <NightPanel
          title="Mon équipe"
          dot={C.teal}
          subtitle="Solde des livreurs aujourd'hui"
          className="@min-[760px]:col-span-2 @min-[1100px]:col-span-1"
          right={<button type="button" onClick={() => onNavigate('team')} className="inline-flex min-h-8 items-center rounded-full bg-white/[0.06] px-3 text-xs font-bold text-white ring-1 ring-white/10 hover:bg-white/10">Gérer</button>}
        >
          <div className="flex flex-col gap-1">
            {driverBalances.slice(0, 6).map((d) => (
              <button key={d.id} type="button" onClick={() => onSelectDriver(d)} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-white/[0.04]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f6c768]/15 text-sm font-bold text-[#f9d784] ring-1 ring-[#f6c768]/25">
                  {d.full_name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">{d.full_name}</span>
                  <span className="block text-xs text-white/50">{d.count} course{d.count > 1 ? 's' : ''} · {d.vehicle_type}</span>
                </span>
                <span className="text-right">
                  <span className={`block font-figures text-sm font-semibold tabular-nums ${d.aReverser < 0 ? 'text-rose-300' : 'text-white'}`}>
                    {d.aReverser < 0 ? '−' : '+'}{fmt(Math.abs(d.aReverser))} F
                  </span>
                  <span className="block text-[11px] text-white/40">{d.aReverser < 0 ? 'vous lui devez' : 'à vous reverser'}</span>
                </span>
              </button>
            ))}
            {driverBalances.length === 0 && (
              <div className="py-10 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-white/25" />
                <p className="text-sm text-white/55">Aucun livreur dans l'équipe.</p>
                <button type="button" onClick={() => onNavigate('team')} className="mt-3 text-sm font-bold text-[#f9d784]">Ajouter un livreur</button>
              </div>
            )}
          </div>
          <a href={shopUrl} target="_blank" rel="noreferrer" className="mt-4 flex items-center justify-between rounded-xl bg-white/[0.05] px-4 py-3 text-sm font-semibold text-white/80 ring-1 ring-white/10 transition-colors hover:bg-white/10 hover:text-white">
            Voir ma boutique en ligne <ArrowUpRight className="h-4 w-4" />
          </a>
        </NightPanel>
      </div>
    </motion.div>
  );
}
