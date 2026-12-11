// Thème de nuit de l'espace administrateur : surfaces, couleurs des données et des statuts.
// Couleurs des données vérifiées pour le daltonisme : or, indigo, turquoise, gris pour « Autres ».
export const NIGHT = { gold: '#f6c768', indigo: '#8a7cf1', teal: '#2dd4bf', coral: '#ef8f5b', other: '#6b6890', good: '#34d399', bad: '#fb7185' };
export const NIGHT_INK = { muted: 'rgba(245,244,255,0.45)', grid: 'rgba(255,255,255,0.07)', axis: 'rgba(255,255,255,0.16)', surface: '#100e2a' };
export const NIGHT_CARD = 'night-card relative min-w-0 overflow-hidden rounded-[1.35rem] bg-[#100e2a]/90 ring-1 ring-white/[0.07] shadow-[0_30px_60px_-45px_rgba(0,0,0,0.95)]';

// Pastilles de statut des commandes sur fond de nuit (mêmes teintes que le tableau de bord des marchands)
export const NIGHT_CHIP = {
  PENDING: 'bg-amber-400/10 text-amber-200 ring-amber-400/25',
  PREPARING: 'bg-sky-400/10 text-sky-200 ring-sky-400/25',
  IN_TRANSIT: 'bg-violet-400/15 text-violet-200 ring-violet-400/30',
  DELIVERED: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  CANCELLED: 'bg-white/[0.06] text-white/60 ring-white/15',
  DISPUTED: 'bg-red-400/10 text-red-300 ring-red-400/25',
};

// Teintes des forfaits éclaircies pour le fond de nuit (la carte garde les couleurs de ses marqueurs)
export const NIGHT_PLAN = { debutant: '#6aa8f0', pro: '#a99cf7', premium: '#f2915f' };

// Carte de chaleur (une seule teinte, du plus sombre au plus clair)
export const HEAT = ['#231f4d', '#342d7b', '#4c41aa', '#7163e2', '#aea3ff'];
