// Préchargement des pages : le code d'une page est téléchargé pendant que l'utilisateur regarde la
// page précédente, pour que le clic l'ouvre sans attente. Chaque page n'est demandée qu'une fois.
const loaders = {
  shop: () => import('../pages/PublicShop'),
  directory: () => import('../pages/Directory'),
  dashboard: () => import('../pages/MerchantDashboard'),
  driver: () => import('../pages/DriverDashboard'),
  login: () => import('../pages/Login'),
  register: () => import('../pages/Register'),
};
const started = new Set();

export const whenIdle = (fn) => (typeof window !== 'undefined' && window.requestIdleCallback
  ? window.requestIdleCallback(fn, { timeout: 3000 })
  : setTimeout(fn, 1200));

export function prefetchPage(name) {
  if (started.has(name) || !loaders[name]) return;
  // Connexion lente ou économiseur de données : on ne télécharge que ce qui est demandé.
  const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
  if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;
  started.add(name);
  loaders[name]().catch(() => started.delete(name));
}

// Plusieurs pages, quand le téléphone ne fait rien d'autre.
export const prefetchWhenIdle = (...names) => whenIdle(() => names.forEach(prefetchPage));
