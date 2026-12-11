import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import StoreStories from '../components/StoreStories';
import { getShopTheme, themeStyle } from '../components/shop/themes';
import { thumbUrl, fallbackToFull } from '../utils/imageUpload';
import { friendlyError, isOffline, NETWORK_MESSAGE } from '../utils/networkErrors';
import { whatsappNumber, canonicalPhone, cleanPin } from '../utils/phone';
import { isLive } from '../utils/productVisibility';
import { cachedShop, isFresh, loadShop } from '../utils/shopCache';
import { productKind, categoryIconOf, swatchOf, productPhotos } from '../utils/productLook';
import StatusScreen from '../components/StatusScreen';
import { PAYMENT_CHOICES, MOBILE_CHANNELS, isMobileChannel, depositFor, isDeposit, depositAmount, depositPaid, DEPOSIT_PERCENT } from '../utils/payments';
import { COMMANDES_API } from '../utils/apiUrls';
import { productOptions, needsChoice } from '../utils/productOptions';
import { searchScore, matchesFilters, activeFilterCount, NO_FILTERS, catalogOptions } from '../utils/searchText';
import FilterSidebar from '../components/shop/FilterSidebar';
import SearchOverlay from '../components/shop/SearchOverlay';
import FilterSheet from '../components/shop/FilterSheet';
import ProductGallery from '../components/shop/ProductGallery';
import DeliverySheet from '../components/shop/DeliverySheet';
import { ShopAbout, ShopFooter } from '../components/shop/ShopInfo';
import { shopContact } from '../utils/shopContact';
import { shopSocials } from '../utils/socialNetworks';
import MyOrders from '../components/shop/MyOrders';
// Icônes Phosphor duotone, communes à toute la plateforme (générées par scripts/dashboard-icons.mjs).
import {
  Package, Search, Store, Heart, Star, Plus, Minus, X, ArrowRight, ChevronRight, Phone, ShoppingBag,
  Truck, Eye, Smartphone,
  Sparkles, ClipboardCheck, PackageOpen, Bike,
  PartyPopper, Info, Lock, ShieldCheck, LocateFixed, House, Flame, Check, CircleCheck, CircleX, TriangleAlert,
  LoaderCircle, User, Send, ChevronDown, Palette, WifiOff, RotateCw, HeartFill, Share2, History,
  WhatsApp, SlidersHorizontal, Banknote, Wallet, Images, Medal, Ruler, HandCoins,
} from '../components/dashboard/icons';

// Nom de boutique de l'adresse, lisible même si l'adresse contient un « % » isolé.
const safeDecode = (s) => { try { return decodeURIComponent(s || ''); } catch { return s || ''; } };

const DEFAULT_DELIVERY_ZONES = [
  { id: 'dk-plateau', name: 'Dakar Plateau / Médina', price: 1000, active: true },
  { id: 'dk-almadies', name: 'Almadies / Ngor / Ouakam', price: 1500, active: true },
  { id: 'dk-mermoz', name: 'Mermoz / Sacré-Cœur / Point E', price: 1500, active: true },
  { id: 'dk-yoff', name: 'Yoff / Parcelles Assainies', price: 2000, active: true },
  { id: 'dk-pikine', name: 'Pikine / Guédiawaye', price: 2500, active: true },
  { id: 'dk-rufisque', name: 'Rufisque / Keur Massar / Diamniadio', price: 3000, active: true },
  { id: 'dk-sebi', name: 'Sébikotane / Pout', price: 3500, active: false },
  { id: 'rg-thies', name: 'Thiès (Région)', price: 3000, active: false },
  { id: 'rg-mbour', name: 'Mbour / Saly', price: 3000, active: false },
  { id: 'rg-sl', name: 'Saint-Louis (Région)', price: 4000, active: false },
  { id: 'rg-zg', name: 'Ziguinchor (Région)', price: 4000, active: false },
  { id: 'rg-diourbel', name: 'Diourbel / Touba / Mbacké', price: 3500, active: false },
  { id: 'rg-kaolack', name: 'Kaolack (Région)', price: 3500, active: false },
  { id: 'rg-louga', name: 'Louga (Région)', price: 3500, active: false },
  { id: 'rg-fatick', name: 'Fatick (Région)', price: 3500, active: false },
  { id: 'rg-tambacounda', name: 'Tambacounda (Région)', price: 4500, active: false },
  { id: 'rg-kolda', name: 'Kolda (Région)', price: 4500, active: false }
];

// Chargés seulement quand on en a besoin : la carte pendant une livraison, les confettis après une commande.
const LiveDeliveryMap = lazy(() => import('../components/shop/LiveDeliveryMap'));

const EASE = [0.16, 1, 0.3, 1];
const fmt = (n) => Math.round(n || 0).toLocaleString('fr-FR');

const SORTS = [
  { id: 'newest', label: 'Nouveautés' },
  { id: 'price_asc', label: 'Prix ↑', full: 'Prix croissant' },
  { id: 'price_desc', label: 'Prix ↓', full: 'Prix décroissant' },
];
const RATING_SORT = { id: 'rating', label: 'Mieux notés' };
const ratingText = (avg) => avg.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const priceRangeLabel = ({ minPrice, maxPrice }) => (
  minPrice != null && maxPrice != null ? `${fmt(minPrice)} – ${fmt(maxPrice)} F`
    : minPrice != null ? `Dès ${fmt(minPrice)} F` : `Jusqu’à ${fmt(maxPrice)} F`
);

const TRACK_STEPS = [
  { id: 'PENDING', label: 'Reçue', sub: 'Confirmation', icon: ClipboardCheck },
  { id: 'PREPARING', label: 'Préparation', sub: 'Emballage', icon: PackageOpen },
  { id: 'IN_TRANSIT', label: 'En route', sub: 'Vers vous', icon: Bike },
  { id: 'DELIVERED', label: 'Livrée', sub: 'Terminé', icon: PartyPopper },
];

// Icône adaptée au nom de la catégorie.
// Icône d'une catégorie (barre des catégories, rangées, recherche) : même règle que les cartes produits.
const categoryIcon = (cat) => categoryIconOf(cat);

// Quantité d'un produit déjà dans le panier, toutes tailles et couleurs confondues.
const quantityInCart = (cart, productId) => Object.values(cart).reduce((n, item) => n + (item.product.id === productId ? item.quantity : 0), 0);
const stockLeft = (product) => (typeof product.stock === 'number' ? product.stock : Infinity);
const stockMessage = (product) => (product.stock <= 0 ? `${product.name} est épuisé` : `Plus que ${product.stock} en stock pour ${product.name}`);


// Mémoire de ce navigateur seulement (panier, favoris, produits vus, coordonnées si le client le demande).
const store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage bloqué (navigation privée) */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* stockage bloqué */ } },
};
const CLIENT_KEY = 'samaboutik_client';

// Lien direct vers un produit (?produit=…), en gardant les autres paramètres de l'adresse.
function setProductParam(id) {
  const url = new URL(window.location.href);
  if ((url.searchParams.get('produit') || null) === (id || null)) return;
  if (id) url.searchParams.set('produit', id); else url.searchParams.delete('produit');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

// Partage : menu natif du téléphone (WhatsApp, Facebook…), sinon copie du lien.
async function shareLink({ title, text, url }, onCopied) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); onCopied?.(); } catch { window.prompt('Copiez ce lien :', url); }
}

/* ------------------------------------------------------------------ */
/* Petits composants                                                   */
/* ------------------------------------------------------------------ */

// Position donnée par l'appelant (« absolute … » sur une photo) : pas de « relative » ici, il l'emporterait.
function FavoriteButton({ active, onToggle, className = '' }) {
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-md backdrop-blur ${className}`}
      aria-label={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      aria-pressed={active}
    >
      <motion.span key={active ? 'on' : 'off'} initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }}>
        {active ? <HeartFill className="h-4 w-4 text-rose-500" /> : <Heart className="h-4 w-4 text-slate-500" />}
      </motion.span>
    </motion.button>
  );
}

// Couleurs proposées : 4 pastilles au plus, puis « +2 ».
function Swatches({ colors }) {
  const shown = colors.slice(0, 4);
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Couleurs : ${colors.join(', ')}`}>
      <Palette className="h-3.5 w-3.5" aria-hidden="true" />
      {shown.map((c) => {
        const hex = swatchOf(c);
        return (
          <span
            key={c}
            title={c}
            className="h-3 w-3 rounded-full ring-1 ring-black/10"
            style={{ background: hex === 'multi' ? 'conic-gradient(#f472b6, #f6c768, #2dd4bf, #8a7cf1, #f472b6)' : hex || 'var(--shop-fill-2, #ddd)' }}
          />
        );
      })}
      {colors.length > shown.length && <span>+{colors.length - shown.length}</span>}
    </span>
  );
}

function ShopProductCard({ product, isNew, isFavorite, justAdded, onOpen, onAdd, onToggleFavorite, choose = false, rating = null }) {
  const out = typeof product.stock === 'number' && product.stock <= 0;
  const low = !out && typeof product.stock === 'number' && product.stock <= 5;
  const kind = productKind(product);
  const opts = productOptions(product);
  const allPhotos = productPhotos(product);
  const photos = allPhotos.length;
  const second = allPhotos[1];
  const loved = !out && rating?.count >= 3 && rating.avg >= 4.5;
  const glass = 'sh-pill inline-flex items-center gap-1 bg-black/45 px-2 py-1 text-[11px] font-bold text-white ring-1 ring-white/20 backdrop-blur-md';
  const badge = 'sh-pill inline-flex items-center gap-1 px-2 py-[3px] text-[10.5px] font-extrabold shadow-md md:px-2.5 md:py-1 md:text-[11px]';

  return (
    <div className="sh-reveal group h-full">
      <div onClick={onOpen} className="sh-pcard sh-card-hover relative flex h-full cursor-pointer flex-col">
        <div className={`${product.image_url ? 'sh-photo' : 'sh-fill'} sh-pcard-photo relative aspect-[4/5] shrink-0 overflow-hidden`}>
          {product.image_url ? (
            <>
              <img src={thumbUrl(product.image_url)} onError={fallbackToFull(product.image_url)} alt={product.name} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-[transform,opacity] duration-700 group-hover:scale-[1.06] ${second ? 'md:group-hover:opacity-0' : ''} ${out ? 'grayscale' : ''}`} />
              {/* Ordinateur : au survol, la photo suivante (dos, côté…) remplace la principale */}
              {second && (
                <img src={thumbUrl(second)} onError={fallbackToFull(second)} alt="" aria-hidden="true" loading="lazy" decoding="async" className={`absolute inset-0 hidden h-full w-full scale-[1.06] object-cover opacity-0 transition-[transform,opacity] duration-700 group-hover:scale-100 group-hover:opacity-100 md:block ${out ? 'grayscale' : ''}`} />
              )}
            </>
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="theme-soft theme-text sh-r-md flex h-20 w-20 items-center justify-center">
                <kind.Icon className="h-9 w-9" />
              </span>
            </div>
          )}
          {/* Voile du bas : les pastilles restent lisibles sur toutes les photos */}
          {product.image_url && (rating?.count > 0 || photos > 1) && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/50 to-transparent" aria-hidden="true" />}

          <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5 md:left-3 md:top-3">
            {isNew && !out && (
              <span className={`${badge} theme-gradient`}>
                <Sparkles className="h-3 w-3" /> Nouveau
              </span>
            )}
            {loved && (
              <span className={`${badge} bg-gradient-to-r from-amber-200 to-amber-400 text-slate-900`}>
                <Medal className="h-3 w-3" /> Coup de cœur
              </span>
            )}
            {low && (
              <span className={`${badge} bg-amber-400 text-slate-900`}>
                <Flame className="h-3 w-3" /> Plus que {product.stock}
              </span>
            )}
            {out && (
              <span className={`${badge} bg-slate-900/85 text-white`}>
                <CircleX className="h-3 w-3" /> Épuisé
              </span>
            )}
          </div>
          <FavoriteButton active={isFavorite} onToggle={onToggleFavorite} className="absolute right-2.5 top-2.5 md:right-3 md:top-3" />

          {/* Note et nombre de photos, en verre sur la photo */}
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center gap-1.5 transition-opacity md:inset-x-3 md:bottom-3 md:group-hover:opacity-0">
            {rating?.count > 0 && (
              <span className={glass} aria-label={`Noté ${ratingText(rating.avg)} sur 5 (${rating.count} avis)`}>
                <Star className="h-3 w-3 text-amber-300" /> {rating.avg.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} <span className="font-semibold text-white/70">({rating.count})</span>
              </span>
            )}
            {photos > 1 && (
              <span className={glass} aria-label={`${photos} photos`}>
                <Images className="h-3 w-3" /> {photos}
              </span>
            )}
          </div>
          <span className="sh-r-sm absolute inset-x-3 bottom-3 hidden translate-y-3 items-center justify-center gap-2 bg-white/95 py-2.5 text-sm font-bold text-slate-900 opacity-0 shadow-lg backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 md:flex">
            <Eye className="h-4 w-4" /> Aperçu rapide
          </span>
        </div>

        <div className="flex flex-1 flex-col px-2 pb-1.5 pt-3 md:px-2.5 md:pb-2 md:pt-3.5">
          {/* Genre du produit */}
          <span className="sh-kicker flex min-w-0 items-center gap-1.5 !text-[10px] md:!text-[10.5px]">
            <kind.Icon className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{kind.label}</span>
          </span>
          <h4 className="sh-ink mt-1.5 line-clamp-2 text-[13.5px] font-bold leading-snug md:text-[15px]">{product.name}</h4>

          {/* Tailles et couleurs */}
          {(opts.sizes.length > 1 || opts.colors.length > 0) && (
            <div className="sh-muted mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
              {opts.sizes.length > 1 && (
                <span className="inline-flex items-center gap-1"><Ruler className="h-3.5 w-3.5" /> {opts.sizes.length} {opts.legacyList ? 'options' : 'tailles'}</span>
              )}
              {opts.colors.length > 0 && <Swatches colors={opts.colors} />}
            </div>
          )}

          <div className="mt-auto flex items-end justify-between gap-2 pt-3">
            <p className="sh-ink min-w-0 text-[15px] font-extrabold leading-none tracking-tight md:text-lg">
              {fmt(product.price_fcfa)} <span className="sh-faint text-[10.5px] font-bold tracking-normal md:text-[11px]">FCFA</span>
            </p>
            <motion.button
              whileTap={{ scale: 0.85 }}
              disabled={out}
              onClick={(e) => { e.stopPropagation(); onAdd(e); }}
              className={`sh-pill relative flex h-9 w-9 shrink-0 items-center justify-center shadow-md transition-[transform,background-color] duration-300 disabled:cursor-not-allowed disabled:opacity-40 md:h-10 md:w-10 md:group-hover:scale-110 ${justAdded ? 'bg-emerald-500 text-white' : 'theme-gradient theme-glow'}`}
              aria-label={choose ? `Choisir la taille ou la couleur de ${product.name}` : `Ajouter ${product.name} au panier`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {justAdded ? (
                  <motion.span key="ok" initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }}>
                    <Check className="h-5 w-5" strokeWidth={3} />
                  </motion.span>
                ) : (
                  <motion.span key="add" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                    {choose ? <SlidersHorizontal className="h-[18px] w-[18px]" /> : <Plus className="h-5 w-5" strokeWidth={2.5} />}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MiniProduct({ product, onOpen, small = false }) {
  return (
    <button type="button" onClick={onOpen} className={`sh-card sh-card-hover group shrink-0 overflow-hidden text-left ${small ? 'w-32' : 'w-36 md:w-44'}`}>
      <span className={`${product.image_url ? 'sh-photo' : 'sh-fill'} block aspect-square overflow-hidden`}>
        {product.image_url ? (
          <img src={thumbUrl(product.image_url)} onError={fallbackToFull(product.image_url)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <span className="theme-text flex h-full items-center justify-center">{React.createElement(categoryIcon(product.category || 'Autres'), { className: 'h-8 w-8' })}</span>
        )}
      </span>
      <span className="block p-2.5">
        <span className="sh-ink block truncate text-xs font-bold">{product.name}</span>
        <span className="theme-text block text-sm font-extrabold">{fmt(product.price_fcfa)} F</span>
      </span>
    </button>
  );
}

// Rangée de produits qui défile sur le côté (« Nouveautés », « Les mieux notés »).
function ProductRail({ id, icon: Icon, title, subtitle, items, ratingOf, onOpen, onAdd }) {
  if (items.length < 3) return null;
  return (
    <section className="mb-8 md:mb-12" aria-labelledby={id}>
      <div className="mb-4">
        {subtitle && <p className="sh-kicker flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" /> {subtitle}</p>}
        <h2 id={id} className="sh-display sh-ink mt-1 text-xl md:text-2xl">{title}</h2>
      </div>
      <div className="scrollbar-hide -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-4 pt-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:gap-4 md:px-0">
        {items.map((p) => {
          const r = ratingOf(p);
          const out = typeof p.stock === 'number' && p.stock <= 0;
          return (
            <div key={p.id} className="sh-card sh-card-hover group relative w-[44%] shrink-0 snap-start overflow-hidden sm:w-52 lg:w-56">
              <button type="button" onClick={() => onOpen(p)} className="block w-full text-left">
                <span className={`${p.image_url ? 'sh-photo' : 'sh-fill'} relative block aspect-[4/5] overflow-hidden`}>
                  {p.image_url ? (
                    <img src={thumbUrl(p.image_url)} onError={fallbackToFull(p.image_url)} alt={p.name} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${out ? 'grayscale' : ''}`} />
                  ) : (
                    <span className="theme-text flex h-full items-center justify-center">{React.createElement(categoryIcon(p.category || 'Autres'), { className: 'h-9 w-9', strokeWidth: 1.6 })}</span>
                  )}
                </span>
                <span className="block p-3 pr-14">
                  <span className="sh-ink line-clamp-1 text-sm font-bold">{p.name}</span>
                  {r.count > 0 && (
                    <span className="sh-muted mt-0.5 flex items-center gap-1 text-[11px] font-bold"><Star className="h-3 w-3 text-amber-400" /> {ratingText(r.avg)} <span className="sh-faint font-semibold">({r.count})</span></span>
                  )}
                  <span className="sh-ink mt-1 block font-extrabold">{fmt(p.price_fcfa)} <span className="sh-faint text-[11px] font-semibold">FCFA</span></span>
                </span>
              </button>
              <button type="button" disabled={out} onClick={(e) => onAdd(p, e)} className="theme-gradient sh-r-sm absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center transition-transform active:scale-90 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Ajouter ${p.name} au panier`}>
                <Plus className="h-4 w-4" strokeWidth={2.6} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// Grands catalogues : les produits suivants s'affichent quand on approche du bas de la liste.
function LoadMore({ remaining, onMore }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) onMore(); }, { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [onMore]);
  return (
    <div ref={ref} className="mt-8 flex justify-center">
      <button type="button" onClick={onMore} className="sh-surface sh-border sh-ink sh-r-md px-6 py-3 text-sm font-bold">
        Afficher plus de produits ({remaining})
      </button>
    </div>
  );
}

const PAGE_SIZE = 24;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function PublicShop() {
  const { shopName } = useParams();
  // Vitrine déjà vue ou préparée avant le clic : affichée tout de suite, mise à jour en arrière-plan.
  const [merchant, setMerchant] = useState(() => cachedShop(safeDecode(shopName))?.merchant || null);
  const [products, setProducts] = useState(() => (cachedShop(safeDecode(shopName))?.products || []).filter((p) => isLive(p)));
  const [loading, setLoading] = useState(() => !cachedShop(safeDecode(shopName))?.merchant);
  // Aperçu d'un thème depuis le tableau de bord (?theme=minuit), sans rien enregistrer.
  const [previewThemeId] = useState(() => new URLSearchParams(window.location.search).get('theme'));

  // E-commerce States
  const [cart, setCart] = useState({});
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [justAdded, setJustAdded] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Tous');
  const [searchPlaceholder, setSearchPlaceholder] = useState("Rechercher un produit...");

  // Effet machine à écrire pour la recherche
  useEffect(() => {
    const texts = ["Rechercher des articles...", "Rechercher par catégorie...", "Rechercher une nouveauté..."];
    let i = 0;
    const interval = setInterval(() => {
      i = (i + 1) % texts.length;
      setSearchPlaceholder(texts[i]);
    }, 3000);
    return () => clearInterval(interval);
  }, []);
  const [sortBy, setSortBy] = useState('newest'); // newest, price_asc, price_desc
  const [moreProducts, setMoreProducts] = useState({ key: '', count: PAGE_SIZE });

  // UI States
  const [selectedProduct, setSelectedProduct] = useState(null); // Quick View Modal
  const [quickViewSize, setQuickViewSize] = useState(null);
  const [quickViewColor, setQuickViewColor] = useState(null);
  const [quickQty, setQuickQty] = useState(1); // quantité choisie dans la fiche produit

  const [productReviews, setProductReviews] = useState([]);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewData, setReviewData] = useState({ rating: 5, comment: '', customer_name: '', product_id: null });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const [loadError, setLoadError] = useState(false); // boutique non chargée à cause du réseau (≠ introuvable)
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [ratings, setRatings] = useState({ byId: {}, shop: null }); // notes des clients, par produit et pour la boutique
  const [footerInView, setFooterInView] = useState(false); // pied de page visible : le bouton WhatsApp flottant s'efface
  const [flyer, setFlyer] = useState(null); // photo qui « vole » vers le panier
  const flyerCount = useRef(0);
  const [myOrders, setMyOrders] = useState(() => store.get(`orders_${shopName}`, []));
  const [orderStatuses, setOrderStatuses] = useState({});
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeFilters = useCallback(() => setFilterOpen(false), []);
  const closeDelivery = useCallback(() => setDeliveryOpen(false), []);
  const [activeTab, setActiveTab] = useState('home'); // home, profile, order-tracking
  const [recentIds, setRecentIds] = useState(() => store.get(`recent_${shopName}`, []));
  const [rememberClient, setRememberClient] = useState(() => Boolean(store.get(CLIENT_KEY, null)));
  const cartRestored = useRef(false);
  const clientPrefilled = useRef(false);
  const linkedProductId = useRef(new URLSearchParams(window.location.search).get('produit')); // lien direct ?produit=…
  const sheetRef = useRef(null); // fiche produit : défile en entier sur téléphone
  const detailRef = useRef(null); // colonne de détails de la fiche (ordinateur)

  // Order & Checkout States
  const [checkoutData, setCheckoutData] = useState({ name: '', phone: '', address: '', zone: '', paymentMethod: 'ON_DELIVERY', gpsLocation: null });
  const [orderFinalized, setOrderFinalized] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentStatusMessage, setPaymentStatusMessage] = useState(null);
  // Paiement à la livraison : acompte de 10 % payé en ligne (acompte_livraison.sql). null = pas encore vérifié.
  const [depositMode, setDepositMode] = useState(null);
  const [depositChannel, setDepositChannel] = useState(MOBILE_CHANNELS[0].id);

  // Tracking States
  const [trackPhone, setTrackPhone] = useState('');
  const [trackPin, setTrackPin] = useState('');
  const [trackResult, setTrackResult] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  // Suivi en direct : la table des commandes n'est plus lisible publiquement,
  // on redemande le statut avec le téléphone et le PIN déjà validés :
  // toutes les 6 s quand le livreur est en route (position sur la carte), sinon toutes les 20 s.
  const trackQueryRef = useRef(null);
  const inTransit = trackResult?.status === 'IN_TRANSIT';
  useEffect(() => {
    if (!trackResult?.id || !trackQueryRef.current) return undefined;
    const interval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      const { data } = await supabase.rpc('track_order', {
        p_phone: trackQueryRef.current.phone,
        p_pin: trackQueryRef.current.pin
      });
      if (data?.ok) setTrackResult(data.order);
    }, inTransit ? 6000 : 20000);
    return () => clearInterval(interval);
  }, [trackResult?.id, inTransit]);

  useEffect(() => {
    fetchShopData();
    setFavorites(store.get(`favs_${shopName}`, []));

    // PayDunya Return
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') {
      const orderId = params.get('orderId');
      store.remove(`cart_${shopName}`); // commande payée : on ne rouvre pas l'ancien panier
      if (orderId) {
        setPaymentStatusMessage("Paiement réussi ! Votre commande est validée.");
        fetchOrderData(orderId);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.get('payment') === 'cancel') {
      setPaymentStatusMessage("Paiement annulé. Votre commande n'a pas été confirmée.");
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (params.has('suivi')) {
      // Lien du message WhatsApp : ouvre le suivi avec le numéro déjà rempli.
      setTrackPhone(params.get('suivi') || '');
      setActiveTab('order-tracking');
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, [shopName]);

  useEffect(() => {
    if (selectedProduct) {
      const options = productOptions(selectedProduct);
      setQuickViewSize(options.sizes[0] || null);
      setQuickViewColor(options.colors[0] || null);
      setQuickQty(1);

      const fetchReviews = async () => {
         const { data } = await supabase.from('reviews').select('id, product_id, rating, comment, customer_name, verified, created_at').eq('product_id', selectedProduct.id).order('created_at', { ascending: false });
         if (data) setProductReviews(data);
      };
      fetchReviews();

      // Lien direct partageable, produits vus récemment, retour en haut de la fiche
      setProductParam(selectedProduct.id);
      setRecentIds((prev) => {
        const next = [selectedProduct.id, ...prev.filter((id) => id !== selectedProduct.id)].slice(0, 12);
        store.set(`recent_${shopName}`, next);
        return next;
      });
      sheetRef.current?.scrollTo({ top: 0 });
      detailRef.current?.scrollTo({ top: 0 });
    } else {
      setProductParam(null);
    }
  }, [selectedProduct, shopName]);

  // Thème de la vitrine : choisi par le marchand (colonne layout_style), ou aperçu demandé dans l'adresse.
  const theme = getShopTheme(previewThemeId || merchant?.layout_style);
  const accent = previewThemeId ? theme.accent : (merchant?.theme_color || theme.accent);

  // Célébration quand la commande est validée
  useEffect(() => {
    if (!orderFinalized?.id) return;
    import('canvas-confetti').then(({ default: confetti }) => {
      confetti({ particleCount: 150, spread: 85, origin: { y: 0.55 }, colors: [accent, '#fbbf24', '#f472b6', '#ffffff'] });
    });
  }, [orderFinalized?.id, accent]);

  // Notes des clients (avis publiés) : moyenne par produit et pour toute la boutique.
  useEffect(() => {
    if (!products.length) return undefined;
    let alive = true;
    supabase.from('reviews').select('product_id, rating').in('product_id', products.slice(0, 200).map((p) => p.id)).then(({ data }) => {
      if (!alive || !Array.isArray(data)) return;
      const byId = {};
      let sum = 0;
      for (const r of data) {
        const entry = byId[r.product_id] || (byId[r.product_id] = { sum: 0, count: 0 });
        entry.sum += Number(r.rating) || 0;
        entry.count += 1;
        sum += Number(r.rating) || 0;
      }
      for (const entry of Object.values(byId)) entry.avg = entry.sum / entry.count;
      setRatings({ byId, shop: data.length ? { avg: sum / data.length, count: data.length } : null });
    });
    return () => { alive = false; };
  }, [products]);

  // Touche « / » : ouvre la recherche (ordinateur).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Commande validée : rangée dans « Mes commandes » si le client a demandé à être reconnu sur ce téléphone.
  useEffect(() => {
    const o = orderFinalized;
    if (!o?.id || !o.delivery_pin || !o.customer_phone || !store.get(CLIENT_KEY, null)) return;
    setMyOrders((prev) => {
      if (prev.some((x) => x.id === o.id)) return prev;
      const items = (o.cart_items || []).reduce((n, it) => n + (Number(it.quantity) || 0), 0);
      const next = [{ id: o.id, pin: o.delivery_pin, phone: o.customer_phone, total: o.total_amount_fcfa, at: o.created_at || new Date().toISOString(), items }, ...prev].slice(0, 10);
      store.set(`orders_${shopName}`, next);
      return next;
    });
  }, [orderFinalized, shopName]);

  // Mes commandes : état du moment, demandé avec le téléphone et le code de chaque commande.
  useEffect(() => {
    if (activeTab !== 'order-tracking' || !myOrders.length) return undefined;
    let alive = true;
    Promise.all(myOrders.slice(0, 5).map((o) => supabase.rpc('track_order', { p_phone: o.phone, p_pin: o.pin })
      .then(({ data }) => [o.id, data?.ok ? data.order?.status : null], () => [o.id, null])))
      .then((pairs) => { if (alive) setOrderStatuses(Object.fromEntries(pairs.filter(([, st]) => st))); });
    return () => { alive = false; };
  }, [activeTab, myOrders]);

  // Titre de l'onglet : le produit ouvert, sinon la boutique.
  useEffect(() => {
    if (!merchant) return;
    document.title = selectedProduct ? `${selectedProduct.name} · ${merchant.shop_name}` : `${merchant.shop_name} - Boutique en ligne`;
  }, [selectedProduct, merchant]);

  // Lien direct ?produit=… (produit partagé) : sa fiche s'ouvre une fois le catalogue chargé.
  useEffect(() => {
    if (loading || !linkedProductId.current) return;
    const linked = products.find((p) => p.id === linkedProductId.current);
    linkedProductId.current = null;
    if (linked) setSelectedProduct(linked);
  }, [loading, products]);

  // Panier gardé dans ce navigateur : on le retrouve en revenant (prix et stock du jour).
  useEffect(() => {
    if (cartRestored.current || loading || !products.length) return;
    cartRestored.current = true;
    const saved = store.get(`cart_${shopName}`, []);
    const byId = new Map(products.map((p) => [p.id, p]));
    const next = {};
    for (const line of Array.isArray(saved) ? saved : []) {
      const product = byId.get(line?.id);
      if (!product || !(line.quantity > 0)) continue;
      const room = stockLeft(product) - quantityInCart(next, product.id);
      if (room <= 0) continue;
      next[line.key] = { product, variant: line.variant || '', quantity: Math.min(line.quantity, room) };
    }
    if (Object.keys(next).length) setCart((prev) => (Object.keys(prev).length ? prev : next));
  }, [loading, products, shopName]);
  useEffect(() => {
    if (!cartRestored.current) return;
    store.set(`cart_${shopName}`, Object.entries(cart).map(([key, item]) => ({ key, id: item.product.id, variant: item.variant, quantity: item.quantity })));
  }, [cart, shopName]);

  // Données lisibles par Google (boutique et produits) et description de la page.
  useEffect(() => {
    if (!merchant) return undefined;
    const url = `${window.location.origin}/boutique/${encodeURIComponent(merchant.shop_name)}`;
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Store',
      name: merchant.shop_name,
      description: merchant.description || undefined,
      url,
      telephone: merchant.phone_number || undefined,
      image: merchant.logo_url || merchant.banner_url || undefined,
      address: merchant.address ? { '@type': 'PostalAddress', streetAddress: merchant.address, addressCountry: 'SN' } : undefined,
      makesOffer: products.slice(0, 30).map((p) => ({
        '@type': 'Offer',
        price: p.price_fcfa,
        priceCurrency: 'XOF',
        availability: `https://schema.org/${typeof p.stock === 'number' && p.stock <= 0 ? 'OutOfStock' : 'InStock'}`,
        url: `${url}?produit=${p.id}`,
        itemOffered: { '@type': 'Product', name: p.name, description: p.description || undefined, image: p.image_url || undefined, category: p.category || undefined },
      })),
    };
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    document.head.appendChild(script);
    const meta = document.querySelector('meta[name="description"]');
    const previous = meta?.getAttribute('content');
    meta?.setAttribute('content', (merchant.description || `${merchant.shop_name} : boutique en ligne, livraison et paiement mobile au Sénégal.`).slice(0, 160));
    return () => {
      script.remove();
      if (meta && previous != null) meta.setAttribute('content', previous);
    };
  }, [merchant, products]);

  const fetchOrderData = async (orderId) => {
    const { data } = await supabase.rpc('get_order_receipt', { p_order_id: orderId });
    if (data) {
      if (isDeposit(data)) {
        const balance = Math.max(0, (data.total_amount_fcfa || 0) - depositAmount(data));
        setPaymentStatusMessage(`Paiement de l'acompte réussi ! Votre commande est confirmée : vous paierez les ${fmt(balance)} F restants au livreur.`);
      }
      setOrderFinalized(data);
      setCart({});
      setIsCartOpen(true);
    }
  };

  const fetchShopData = async () => {
    const name = safeDecode(shopName);
    const cached = cachedShop(name);
    if (cached?.merchant) {
      setMerchant(cached.merchant);
      setProducts(cached.products.filter((p) => isLive(p)));
      setLoading(false);
      document.title = `${cached.merchant.shop_name} - Boutique en ligne`;
      if (isFresh(cached)) return; // chargée il y a moins d'une minute
    } else {
      setLoading(true);
    }
    setLoadError(false);
    try {
      // Une seule requête : la boutique et ses produits (brouillons et produits programmés restent cachés).
      const fresh = await loadShop(name);
      if (fresh.merchant) {
        setMerchant(fresh.merchant);
        setProducts(fresh.products.filter((p) => isLive(p)));
        document.title = `${fresh.merchant.shop_name} - Boutique en ligne`;
      } else if (!cached?.merchant) {
        document.title = 'Boutique introuvable · Jaay ak Jënd';
      }
    } catch {
      // Réseau : on garde la vitrine déjà affichée ; sinon, écran « boutique indisponible ».
      if (!cached?.merchant) {
        setLoadError(true);
        document.title = 'Boutique indisponible · Jaay ak Jënd';
      }
    }
    setLoading(false);
  };

  const toggleFavorite = (productId) => {
    setFavorites(prev => {
      const newFavs = prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId];
      store.set(`favs_${shopName}`, newFavs);
      return newFavs;
    });
  };

  // warn : avertissement (ex. stock atteint) plutôt que confirmation.
  const showToast = (message, { warn = false, cart: toCart = false } = {}) => {
    setToastMessage({ text: message, warn, cart: toCart });
    setTimeout(() => setToastMessage(null), 3000);
  };

  const addToCart = (product, size = null, color = null, { openCart = true, quantity = 1 } = {}) => {
    let variantDesc = '';
    if (size) variantDesc += size;
    if (size && color) variantDesc += ' - ';
    if (color) variantDesc += color;

    const cartKey = variantDesc ? `${product.id}-${variantDesc}` : product.id;

    // Le panier ne dépasse pas le stock (la base refuse de toute façon une commande au-delà).
    const room = stockLeft(product) - quantityInCart(cart, product.id);
    if (room <= 0) {
      showToast(stockMessage(product), { warn: true });
      return false;
    }
    const added = Math.max(1, Math.min(quantity, room));

    setCart(prev => ({
      ...prev,
      [cartKey]: {
        product,
        variant: variantDesc,
        quantity: (prev[cartKey]?.quantity || 0) + added
      }
    }));

    if (added < quantity) showToast(stockMessage(product), { warn: true });
    else showToast(added > 1 ? `${added} × ${product.name} ajoutés au panier` : `${product.name} ajouté au panier`, { cart: true });
    if (openCart) setIsCartOpen(true);
    if (selectedProduct) setSelectedProduct(null);
    return true;
  };

  // Ajout depuis la grille : le visiteur continue ses achats (le panier ne s'ouvre pas).
  // Produit à tailles ou couleurs : on ouvre sa fiche pour choisir.
  // Le produit « vole » jusqu'au panier (sauf si le visiteur préfère moins d'animations).
  const flyToCart = (product, button) => {
    if (!product.image_url || !button || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const target = [...document.querySelectorAll('[data-cart-target]')].find((el) => el.offsetParent !== null);
    const source = button.closest('.group')?.querySelector('img') || button;
    if (!target) return;
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    setFlyer({
      key: (flyerCount.current += 1),
      src: thumbUrl(product.image_url),
      from: { x: from.left + from.width / 2 - 28, y: from.top + from.height / 2 - 28 },
      to: { x: to.left + to.width / 2 - 28, y: to.top + to.height / 2 - 28 },
    });
  };

  const quickAdd = (product, event) => {
    if (needsChoice(product)) { setSelectedProduct(product); return; }
    if (!addToCart(product, null, null, { openCart: false })) return;
    flyToCart(product, event?.currentTarget);
    navigator.vibrate?.(12);
    setJustAdded(product.id);
    setTimeout(() => setJustAdded((id) => (id === product.id ? null : id)), 1400);
  };

  const updateQuantity = (cartKey, delta) => {
    const item = cart[cartKey];
    if (item && delta > 0 && quantityInCart(cart, item.product.id) + delta > stockLeft(item.product)) {
      showToast(stockMessage(item.product), { warn: true });
      return;
    }
    setCart(prev => {
      const newCart = { ...prev };
      if (!newCart[cartKey]) return prev;

      newCart[cartKey] = { ...newCart[cartKey], quantity: newCart[cartKey].quantity + delta };
      if (newCart[cartKey].quantity <= 0) {
        delete newCart[cartKey];
      }
      return newCart;
    });
  };

  const getCartTotal = () => Object.values(cart).reduce((t, item) => t + (item.product.price_fcfa * item.quantity), 0);
  const activeZones = merchant?.delivery_zones?.length
    ? merchant.delivery_zones.filter(z => z.active)
    : DEFAULT_DELIVERY_ZONES.filter(z => z.active);

  useEffect(() => {
    if (merchant && activeZones.length > 0 && !checkoutData.zone) {
      setCheckoutData(prev => ({ ...prev, zone: activeZones[0].name }));
    }
  }, [merchant, activeZones, checkoutData.zone]);

  // Pied de page à l'écran : il a ses propres boutons de contact, le bouton flottant ne le cache plus.
  useEffect(() => {
    const el = document.getElementById('pied-de-page');
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting), { rootMargin: '0px 0px -60px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [merchant]);

  const getDeliveryPrice = () => activeZones.find(z => z.name === checkoutData.zone)?.price || 0;
  // À la livraison : acompte en ligne, sauf tant que la base ne le gère pas (paiement classique).
  const depositOn = depositMode !== false;
  const useDeposit = checkoutData.paymentMethod === 'ON_DELIVERY' && depositOn;
  const orderTotal = getCartTotal() + getDeliveryPrice();
  const depositDue = depositFor(orderTotal);
  const cartItemsCount = Object.values(cart).reduce((acc, item) => acc + item.quantity, 0);
  const contactDone = Boolean(checkoutData.name.trim() && checkoutData.phone.replace(/\D/g, '').length >= 7 && checkoutData.address.trim() && checkoutData.zone);
  const checkoutSteps = [
    { label: 'Articles', done: cartItemsCount > 0 },
    { label: 'Coordonnées', done: contactDone },
    { label: 'Paiement', done: contactDone && Boolean(checkoutData.paymentMethod) },
  ];

  // Coordonnées mémorisées (si le client l'a demandé) : remplies à la première ouverture du panier.
  useEffect(() => {
    if (!isCartOpen || clientPrefilled.current || !activeZones.length) return;
    clientPrefilled.current = true;
    const saved = store.get(CLIENT_KEY, null);
    if (!saved) return;
    setCheckoutData((prev) => (prev.name || prev.phone || prev.address ? prev : {
      ...prev,
      name: saved.name || '',
      phone: saved.phone || '',
      address: saved.address || '',
      zone: activeZones.some((z) => z.name === saved.zone) ? saved.zone : prev.zone,
    }));
  }, [isCartOpen, activeZones]);

  // L'acompte n'est demandé qu'une fois acompte_livraison.sql installé : vérifié à la première ouverture du panier.
  useEffect(() => {
    if (!isCartOpen || depositMode !== null) return undefined;
    let alive = true;
    supabase.rpc('order_deposit', { p_total: 0 }).then(({ error }) => {
      if (!alive) return;
      if (!error) setDepositMode(true);
      else if (error.code === 'PGRST202') setDepositMode(false); // fonction absente : script pas encore exécuté
    }, () => {});
    return () => { alive = false; };
  }, [isCartOpen, depositMode]);

  const submitOrder = async (e) => {
    e.preventDefault();
    if (Object.keys(cart).length === 0) return;

    setIsSubmitting(true);
    if (rememberClient) store.set(CLIENT_KEY, { name: checkoutData.name, phone: checkoutData.phone, address: checkoutData.address, zone: checkoutData.zone });
    try {
      const cartItemsArray = Object.values(cart).map(item => ({
        product_id: item.product.id,
        name: item.variant ? `${item.product.name} (${item.variant})` : item.product.name,
        price: item.product.price_fcfa,
        quantity: item.quantity
      }));

      const fullAddress = checkoutData.address + (checkoutData.gpsLocation ? ' || GPS: ' + checkoutData.gpsLocation : '');
      // Paiement à la livraison sans acompte (tant que acompte_livraison.sql n'est pas installé).
      const placeOnDelivery = async () => {
        const pinCode = String(crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000);
        const { data, error } = await supabase.rpc('place_order', {
          p_merchant_id: merchant.id,
          p_customer_name: checkoutData.name,
          p_customer_phone: canonicalPhone(checkoutData.phone),
          p_customer_address: fullAddress,
          p_delivery_zone: checkoutData.zone,
          p_cart_items: cartItemsArray,
          p_delivery_pin: pinCode
        });

        if (error) throw error;

        setOrderFinalized(data);
        setCart({});
      };

      if (isMobileChannel(checkoutData.paymentMethod) || useDeposit) {
        const apiUrl = COMMANDES_API;
        // Serveur de paiement injoignable alors qu'internet fonctionne.
        const paymentDown = useDeposit
          ? "Le paiement de l'acompte est momentanément indisponible. Réessayez dans un instant."
          : "Le paiement en ligne est momentanément indisponible. Réessayez dans un instant ou choisissez le paiement à la livraison.";
        const response = await fetch(`${apiUrl}/api/payments/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderDetails: {
              merchant_id: merchant.id,
              name: checkoutData.name,
              phone: canonicalPhone(checkoutData.phone),
              address: fullAddress,
              zone: checkoutData.zone,
              cartItems: cartItemsArray,
              // wave, orange_money, free_money ou wizall ; à la livraison : opérateur choisi pour l'acompte
              channel: useDeposit ? depositChannel : checkoutData.paymentMethod,
              ...(useDeposit ? { mode: 'deposit' } : {}),
            }
          })
        }).catch(() => { throw new Error(isOffline() ? NETWORK_MESSAGE : paymentDown); });

        const result = await response.json().catch(() => ({}));

        if (result.success && result.paymentUrl) {
          window.location.href = result.paymentUrl;
        } else if (useDeposit && result.code === 'DEPOSIT_UNAVAILABLE') {
          setDepositMode(false);
          await placeOnDelivery();
        } else {
          throw new Error(result.error || paymentDown);
        }
      } else {
        await placeOnDelivery();
      }
    } catch (err) {
      console.error(err);
      alert(friendlyError(err, "La commande n'a pas pu être validée. Réessayez dans un instant."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppCheckoutLink = () => {
    if (!orderFinalized || !merchant) return '#';
    let text = `👋 Bonjour ${merchant.shop_name},\n\n🛒 Je viens de passer une commande (Réf: *${orderFinalized.id.slice(0,6)}*).\n`;
    text += `\n📦 *Produits :*\n`;
    orderFinalized.cart_items.forEach(item => {
      text += `- ${item.quantity}x ${item.name} (${item.price} FCFA)\n`;
    });
    const itemsTotal = orderFinalized.cart_items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    text += `\n🚚 *Livraison :* ${orderFinalized.delivery_zone} (${Math.max(0, orderFinalized.total_amount_fcfa - itemsTotal)} FCFA)\n`;
    if (isDeposit(orderFinalized)) {
      const deposit = depositAmount(orderFinalized);
      text += `💰 *Total :* ${orderFinalized.total_amount_fcfa} FCFA\n`;
      text += `✅ *Acompte payé en ligne :* ${deposit} FCFA\n`;
      text += `💵 *Reste à payer à la livraison :* *${orderFinalized.total_amount_fcfa - deposit} FCFA*\n\n`;
    } else {
      text += `💰 *Total à payer :* *${orderFinalized.total_amount_fcfa} FCFA*\n\n`;
    }
    text += `📍 *Mes coordonnées :*\n👤 Nom: ${orderFinalized.customer_name}\n📞 Tél: ${orderFinalized.customer_phone}\n🏠 Adresse: ${orderFinalized.customer_address}\n\n`;
    text += `🔐 *Code Secret de Livraison :* ${orderFinalized.delivery_pin}`;
    return `https://wa.me/${whatsappNumber(merchant.phone_number)}?text=${encodeURIComponent(text)}`;
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewData.product_id) return;
    setReviewSubmitting(true);
    try {
      const { data: result, error } = await supabase.rpc('submit_review', {
        p_product_id: reviewData.product_id,
        p_rating: reviewData.rating,
        p_comment: reviewData.comment,
        p_customer_name: reviewData.customer_name || 'Client anonyme',
        p_order_id: orderFinalized?.id || null
      });
      if (error) throw error;
      if (!result?.ok) {
        alert(result?.error || "Erreur lors de l'envoi de l'avis");
        return;
      }
      showToast("Merci pour votre avis !");
      setReviewModalOpen(false);
      setReviewData({ rating: 5, comment: '', customer_name: '', product_id: null });
    } catch (err) {
      console.error(err);
      alert(friendlyError(err, "Erreur lors de l'envoi de l'avis"));
    } finally {
      setReviewSubmitting(false);
    }
  };

  const runTrack = async (phoneValue, pinValue) => {
    setTrackError('');
    setTrackResult(null);
    if (!phoneValue || !pinValue) {
      setTrackError('Veuillez remplir tous les champs');
      return;
    }
    setTrackLoading(true);
    try {
      const typed = String(phoneValue).trim();
      const pin = cleanPin(pinValue);
      let query = { phone: canonicalPhone(typed), pin };
      let { data, error } = await supabase.rpc('track_order', { p_phone: query.phone, p_pin: pin });
      // Commandes passées avant l'harmonisation des numéros : enregistrées tel que tapé.
      // Inutile si la base compare déjà toutes les écritures du numéro (suivi_commande.sql).
      if (!error && !data?.ok && !data?.tolerant && query.phone !== typed && !/tentatives/i.test(data?.error || '')) {
        query = { phone: typed, pin };
        ({ data, error } = await supabase.rpc('track_order', { p_phone: typed, p_pin: pin }));
      }

      if (error) setTrackError(friendlyError(error, 'Erreur de connexion'));
      else if (!data?.ok) {
        setTrackError(/tentatives/i.test(data?.error || '')
          ? data.error
          : 'Commande introuvable. Vérifiez le numéro donné lors de la commande et le code PIN à 4 chiffres reçu à la validation.');
      } else {
        trackQueryRef.current = query;
        setTrackResult(data.order);
      }
    } catch (err) {
      setTrackError(friendlyError(err, 'Erreur de connexion'));
    }
    setTrackLoading(false);
  };
  const handleTrackOrder = (e) => { e.preventDefault(); runTrack(trackPhone, trackPin); };
  const trackSavedOrder = (o) => { setTrackPhone(o.phone); setTrackPin(o.pin); runTrack(o.phone, o.pin); };
  const removeSavedOrder = (id) => setMyOrders((prev) => { const next = prev.filter((o) => o.id !== id); store.set(`orders_${shopName}`, next); return next; });

  // Navigation
  const goHome = () => { setActiveTab('home'); setShowFavoritesOnly(false); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const goToCatalog = () => {
    setActiveTab('home');
    setTimeout(() => document.getElementById('shop-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };
  const openTab = (tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggleFavoritesView = () => { setShowFavoritesOnly((v) => !v); goToCatalog(); };
  const trackFinalizedOrder = () => {
    const { customer_phone: phone, delivery_pin: pin } = orderFinalized;
    setTrackPhone(phone);
    setTrackPin(pin);
    setOrderFinalized(null);
    setIsCartOpen(false);
    openTab('order-tracking');
    runTrack(phone, pin);
  };

  // Filtrage
  const categories = ['Tous', ...new Set(products.map(p => p.category || 'Autres'))];
  const categoryCounts = categories.filter((c) => c !== 'Tous').map((name) => ({ name, count: products.filter((p) => (p.category || 'Autres') === name).length }));
  const matchesView = (p, f) => searchScore(p, searchQuery) > 0
    && (selectedCategory === 'Tous' || (p.category || 'Autres') === selectedCategory)
    && (!showFavoritesOnly || favorites.includes(p.id))
    && matchesFilters(p, f);
  let processedProducts = products.filter((p) => matchesView(p, filters));
  const filterCount = activeFilterCount(filters);
  const catalogOpts = catalogOptions(products); // tailles et couleurs proposées dans les filtres
  const countInCategory = (cat) => (cat === 'Tous' ? products.length : products.filter((p) => (p.category || 'Autres') === cat).length);
  const sorts = ratings.shop ? [...SORTS, RATING_SORT] : SORTS;
  const ratingOf = (p) => ratings.byId[p.id] || { avg: 0, count: 0 };

  if (sortBy === 'price_asc') processedProducts.sort((a,b) => a.price_fcfa - b.price_fcfa);
  if (sortBy === 'price_desc') processedProducts.sort((a,b) => b.price_fcfa - a.price_fcfa);
  if (sortBy === 'rating') processedProducts.sort((a, b) => ratingOf(b).avg - ratingOf(a).avg || ratingOf(b).count - ratingOf(a).count);

  // Recherche plein écran
  const showSearchResults = (q) => { setSearchQuery(q); setSelectedCategory('Tous'); setShowFavoritesOnly(false); setSearchOpen(false); goToCatalog(); };
  const pickCategory = (cat) => { setSearchQuery(''); setSelectedCategory(cat); setShowFavoritesOnly(false); setSearchOpen(false); goToCatalog(); };
  const openFromSearch = (p) => { setSearchOpen(false); setSelectedProduct(p); };
  const resetCatalog = () => { setSearchQuery(''); setSelectedCategory('Tous'); setShowFavoritesOnly(false); setFilters(NO_FILTERS); };

  // Catalogue affiché par tranches de 24 (la suite arrive en approchant du bas)
  const viewKey = [selectedCategory, searchQuery, sortBy, showFavoritesOnly, JSON.stringify(filters)].join('|');
  const limit = moreProducts.key === viewKey ? moreProducts.count : PAGE_SIZE;
  const showMore = () => setMoreProducts({ key: viewKey, count: limit + PAGE_SIZE });
  const browsing = !searchQuery && selectedCategory === 'Tous' && !showFavoritesOnly && !filterCount;
  const newestRail = products.length >= 8 ? products.slice(0, 10) : [];
  const ratedRail = products.length >= 8
    ? products.filter((p) => ratingOf(p).count > 0).sort((a, b) => ratingOf(b).avg - ratingOf(a).avg || ratingOf(b).count - ratingOf(a).count).slice(0, 10)
    : [];
  const newestIds = products.slice(0, 3).map((p) => p.id);
  const featured = products.filter((p) => p.image_url).slice(0, 3);
  const reviewAverage = productReviews.length ? productReviews.reduce((acc, r) => acc + (r.rating || 0), 0) / productReviews.length : 0;
  const gallery = selectedProduct ? productPhotos(selectedProduct) : [];
  const selectedOut = selectedProduct && typeof selectedProduct.stock === 'number' && selectedProduct.stock <= 0;

  if (!merchant && !loading) {
    if (loadError) return (
      <StatusScreen
        icon={WifiOff}
        kicker="Connexion"
        title="Boutique momentanément indisponible"
        actions={[
          { label: 'Réessayer', icon: RotateCw, onClick: fetchShopData, primary: true },
          { to: '/', label: 'Retour à l’accueil', icon: House },
        ]}
      >
        {isOffline()
          ? 'Vous semblez hors ligne. Vérifiez votre connexion internet, puis réessayez.'
          : 'La boutique n’a pas pu se charger. Réessayez dans un instant.'}
      </StatusScreen>
    );
    const askedName = safeDecode(shopName);
    return (
      <StatusScreen
        icon={Store}
        kicker="Boutique introuvable"
        title={<>Aucune boutique « {askedName.length > 40 ? `${askedName.slice(0, 39)}…` : askedName} »</>}
        actions={[
          { to: '/boutiques', label: 'Chercher dans l’annuaire', icon: Search, primary: true },
          { to: '/', label: 'Retour à l’accueil', icon: House },
        ]}
        footer={<>Vous êtes commerçant ? <Link to="/register">Créez votre boutique gratuitement</Link></>}
      >
        Le lien est peut-être mal écrit, ou la boutique a changé de nom. Vérifiez le lien reçu, ou cherchez-la dans l’annuaire.
      </StatusScreen>
    );
  }

  // Infos et contact (onglet dédié et pied de page)
  const contact = shopContact(merchant);
  const socials = shopSocials(merchant?.social_links);
  const rayons = categories.slice(1)
    .map((name) => ({ name, count: products.filter((p) => (p.category || 'Autres') === name).length }))
    .sort((a, b) => b.count - a.count);
  const copyText = async (text, message) => {
    try { await navigator.clipboard.writeText(text); showToast(message); } catch { window.prompt('Copiez :', text); }
  };
  const paymentOk = paymentStatusMessage?.includes('réussi');
  // Bannière du marchand, sinon la photo d'ambiance du thème.
  const heroImage = merchant?.banner_url ? { src: merchant.banner_url } : theme.banner;

  // Partage de la boutique ou d'un produit (le lien ouvre directement sa fiche).
  const shopUrl = `${window.location.origin}/boutique/${encodeURIComponent(merchant?.shop_name || safeDecode(shopName))}`;
  const productUrl = (p) => `${shopUrl}?produit=${p.id}`;
  const shareShop = () => shareLink(
    { title: merchant.shop_name, text: `Découvrez ${merchant.shop_name} : commandez en ligne, livraison et paiement mobile.`, url: shopUrl },
    () => showToast('Lien de la boutique copié'),
  );
  const shareProduct = (p) => shareLink(
    { title: p.name, text: `${p.name} · ${fmt(p.price_fcfa)} FCFA chez ${merchant.shop_name}`, url: productUrl(p) },
    () => showToast('Lien du produit copié'),
  );
  const askOnWhatsApp = (p) => `https://wa.me/${whatsappNumber(merchant.phone_number)}?text=${encodeURIComponent(`Bonjour ${merchant.shop_name}, j'ai une question sur « ${p.name} » (${fmt(p.price_fcfa)} FCFA) : ${productUrl(p)}`)}`;
  const recentProducts = recentIds.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  const clearRecent = () => { setRecentIds([]); store.remove(`recent_${shopName}`); };
  const sameCategory = (p) => (p.category || 'Autres') === (selectedProduct?.category || 'Autres');
  const similarProducts = selectedProduct
    ? products.filter((p) => p.id !== selectedProduct.id).sort((a, b) => Number(sameCategory(b)) - Number(sameCategory(a))).slice(0, 8)
    : [];
  const selectedOptions = productOptions(selectedProduct);

  return (
    <MotionConfig reducedMotion="user">
    <div
      className="shop-root relative min-h-screen pb-28 font-sans md:pb-0"
      data-shop-theme={theme.id}
      data-shop-tone={theme.light ? 'light' : 'dark'}
      style={themeStyle(theme, accent)}
    >

      {/* TOAST */}
      <AnimatePresence>
        {toastMessage && (
          <motion.button
            initial={{ y: 100, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 100, opacity: 0 }}
            onClick={() => toastMessage.cart && setIsCartOpen(true)}
            className="fixed bottom-28 left-1/2 z-[100] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-slate-900/95 px-5 py-3.5 text-white shadow-2xl backdrop-blur-2xl md:bottom-8"
          >
            {toastMessage.warn
              ? <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-900"><TriangleAlert className="h-4 w-4" strokeWidth={2.5} /></span>
              : <span className="theme-gradient flex h-7 w-7 items-center justify-center rounded-full"><Check className="h-4 w-4" strokeWidth={3} /></span>}
            <span className="text-sm font-bold">{toastMessage.text}</span>
            {toastMessage.cart && !isCartOpen && <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-white/60">Voir <ChevronRight className="h-3.5 w-3.5" /></span>}
          </motion.button>
        )}
      </AnimatePresence>

      {/* PRODUIT QUI VOLE VERS LE PANIER */}
      <AnimatePresence>
        {flyer && (
          <motion.img
            key={flyer.key}
            src={flyer.src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-[110] h-14 w-14 rounded-full object-cover shadow-2xl ring-4 ring-white"
            initial={{ x: flyer.from.x, y: flyer.from.y, scale: 1.4, opacity: 0 }}
            animate={{ x: [flyer.from.x, (flyer.from.x + flyer.to.x) / 2, flyer.to.x], y: [flyer.from.y, Math.min(flyer.from.y, flyer.to.y) - 140, flyer.to.y], scale: [1.4, 1, 0.35], opacity: [1, 1, 0.5] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.45, 0, 0.2, 1] }}
            onAnimationComplete={() => setFlyer(null)}
          />
        )}
      </AnimatePresence>

      {/* RECHERCHE, FILTRES, LIVRAISON */}
      <AnimatePresence>
        {searchOpen && (
          <SearchOverlay
            key="search"
            initialQuery={searchQuery}
            products={products}
            categories={categoryCounts}
            recentKey={`searches_${shopName}`}
            categoryIcon={categoryIcon}
            onClose={closeSearch}
            onOpenProduct={openFromSearch}
            onShowResults={showSearchResults}
            onPickCategory={pickCategory}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {filterOpen && (
          <FilterSheet
            key="filters"
            filters={filters}
            sortBy={sortBy}
            sorts={sorts}
            prices={products.map((p) => p.price_fcfa)}
            options={catalogOpts}
            countFor={(f) => products.filter((p) => matchesView(p, f)).length}
            onApply={(f, sort) => { setFilters(f); setSortBy(sort); setFilterOpen(false); }}
            onClose={closeFilters}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {deliveryOpen && <DeliverySheet key="delivery" zones={activeZones} onClose={closeDelivery} />}
      </AnimatePresence>

      {/* APERÇU D'UN THÈME (lien envoyé depuis le tableau de bord) */}
      {previewThemeId && (
        <div className="theme-gradient flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-bold">
          <Palette className="h-4 w-4 shrink-0" /> Aperçu du thème « {theme.name} » : rien n'est enregistré.
        </div>
      )}

      {/* BANDEAU DU HAUT : services de la boutique (fixe, sans défilement) */}
      <div className="sh-panel px-4 py-2 text-[11px] font-semibold sm:text-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-center divide-x divide-white/15 overflow-hidden whitespace-nowrap">
          <span className="flex items-center gap-1.5 px-3 sm:px-5"><Truck className="theme-text h-3.5 w-3.5" /> {activeZones.length ? `Livraison dans ${activeZones.length} zone${activeZones.length > 1 ? 's' : ''}` : 'Livraison à domicile'}</span>
          <span className="hidden items-center gap-1.5 px-5 sm:flex"><Smartphone className="theme-text h-3.5 w-3.5" /> Wave, Orange Money, Free Money, Wizall</span>
          <span className="hidden items-center gap-1.5 px-5 md:flex"><HandCoins className="theme-text h-3.5 w-3.5" /> Paiement à la livraison</span>
          <span className="flex items-center gap-1.5 px-3 sm:px-5"><ShieldCheck className="theme-text h-3.5 w-3.5" /> Code PIN sécurisé</span>
        </div>
      </div>

      {/* EN-TÊTE */}
      <header className="sh-header sticky top-0 z-50 border-b backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <button onClick={goHome} className="group flex min-w-0 items-center gap-3 text-left">
            {merchant?.logo_url ? (
              <span className="sh-border sh-r-sm h-11 w-11 shrink-0 overflow-hidden bg-white">
                <img src={merchant.logo_url} alt={merchant.shop_name} decoding="async" className="h-full w-full object-cover" />
              </span>
            ) : (
              <span className="theme-gradient sh-r-sm flex h-11 w-11 shrink-0 items-center justify-center">
                <Store className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0">
              <span className="sh-display sh-ink block truncate text-lg md:text-xl">{merchant?.shop_name || 'Boutique'}</span>
              <span className="sh-muted flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                Boutique en ligne
              </span>
            </span>
          </button>

          <button type="button" onClick={() => setSearchOpen(true)} className="sh-search relative mx-auto hidden max-w-xl flex-1 items-center py-3 pl-12 pr-3 text-left text-sm font-medium lg:flex" aria-label="Rechercher un produit">
            <Search className="sh-faint pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2" />
            <span className={`truncate ${searchQuery ? 'sh-ink' : 'sh-faint'}`}>{searchQuery || searchPlaceholder}</span>
            <kbd className="sh-fill sh-muted ml-auto hidden shrink-0 rounded-md px-2 py-0.5 font-sans text-[11px] font-bold lg:block" aria-hidden="true">/</kbd>
          </button>

          <div className="ml-auto hidden shrink-0 items-center gap-1 md:flex">
            <button type="button" onClick={() => setSearchOpen(true)} className="sh-muted sh-hover sh-r-sm p-2.5 lg:hidden" aria-label="Rechercher un produit" title="Rechercher">
              <Search className="h-5 w-5" />
            </button>
            <button onClick={() => openTab('order-tracking')} aria-label="Suivre ma commande" title="Suivre ma commande" className={`sh-r-sm flex items-center gap-2 p-2.5 text-sm font-semibold transition-colors lg:px-3 lg:py-2 ${activeTab === 'order-tracking' ? 'theme-soft theme-text' : 'sh-muted sh-hover'}`}>
              <Package className="h-5 w-5 lg:h-4 lg:w-4" /> <span className="hidden lg:inline">Suivi</span>
            </button>
            <button onClick={() => openTab('profile')} aria-label="Infos et contact" title="Infos et contact" className={`sh-r-sm flex items-center gap-2 p-2.5 text-sm font-semibold transition-colors lg:px-3 lg:py-2 ${activeTab === 'profile' ? 'theme-soft theme-text' : 'sh-muted sh-hover'}`}>
              <Info className="h-5 w-5 lg:h-4 lg:w-4" /> <span className="hidden lg:inline">Contact</span>
            </button>
            <button onClick={toggleFavoritesView} className="sh-muted sh-hover sh-r-sm relative p-2.5" aria-label="Mes favoris">
              {showFavoritesOnly ? <HeartFill className="h-5 w-5 text-rose-500" /> : <Heart className="h-5 w-5" />}
              {favorites.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{favorites.length}</span>}
            </button>
            <Link to={`/livreur/${encodeURIComponent(shopName)}`} className="sh-muted sh-hover sh-r-sm p-2.5" title="Accès livreur" aria-label="Accès livreur">
              <Bike className="h-5 w-5" />
            </Link>
            <motion.button data-cart-target whileTap={{ scale: 0.95 }} onClick={() => setIsCartOpen(true)} className="theme-gradient theme-glow sh-r-md ml-2 flex items-center gap-2 px-3 py-2.5 text-sm font-bold lg:px-4" aria-label="Panier">
              <ShoppingBag className="h-5 w-5" /> <span className="hidden lg:inline">Panier</span>
              <motion.span key={cartItemsCount} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 15 }} className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/25 px-1.5 text-xs">
                {cartItemsCount}
              </motion.span>
            </motion.button>
          </div>

          <div className="ml-auto flex items-center gap-2 md:hidden">
            <button onClick={() => setSearchOpen(true)} className="sh-fill sh-ink-2 sh-r-sm p-2.5" aria-label="Rechercher un produit">
              <Search className="h-5 w-5" />
            </button>
            <Link to={`/livreur/${encodeURIComponent(shopName)}`} className="sh-fill sh-ink-2 sh-r-sm p-2.5" aria-label="Accès livreur" title="Accès livreur">
              <Bike className="h-5 w-5" />
            </Link>
            {merchant?.phone_number && (
              <a href={`https://wa.me/${whatsappNumber(merchant.phone_number)}`} target="_blank" rel="noreferrer" className="sh-r-sm flex items-center justify-center bg-[#25D366] p-2.5 text-white shadow-md shadow-green-600/25" aria-label="Contacter le vendeur sur WhatsApp">
                <WhatsApp className="h-5 w-5" />
              </a>
            )}
          </div>
        </div>

      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 md:pt-10 lg:px-8">
        {/* Retour de paiement */}
        <AnimatePresence>
          {paymentStatusMessage && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className={`mb-6 flex items-center gap-3 rounded-2xl px-5 py-4 text-sm font-semibold ${paymentOk ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'}`}
            >
              {paymentOk ? <CircleCheck className="h-5 w-5 shrink-0" /> : <TriangleAlert className="h-5 w-5 shrink-0" />}
              <span className="flex-1">{paymentStatusMessage}</span>
              <button onClick={() => setPaymentStatusMessage(null)} className="rounded-lg p-1 hover:bg-black/5" aria-label="Fermer"><X className="h-4 w-4" /></button>
            </motion.div>
          )}
        </AnimatePresence>

        {activeTab === 'home' && (
          <>
            {/* HÉROS : photo de la boutique, logo, nom, note et informations utiles, plus compact sur téléphone */}
            {loading ? (
              <div className="sh-fill sh-r-lg mb-8 h-[360px] animate-pulse md:mb-12 md:h-[460px]" />
            ) : (
              <section className="sh-hero sh-r-lg relative mb-8 overflow-hidden md:mb-12">
                <img
                  src={heroImage.src}
                  srcSet={heroImage.srcSet}
                  sizes={heroImage.srcSet ? '(min-width: 1280px) 1216px, 100vw' : undefined}
                  alt=""
                  fetchPriority="high"
                  decoding="async"
                  className="sh-hero-photo ken-burns absolute inset-0 h-full w-full object-cover"
                />
                <div className="sh-hero-overlay absolute inset-0" />
                {/* Lueur aux couleurs de la boutique et grain photo */}
                <div className="sh-hero-fx absolute -inset-[10%]" aria-hidden="true" />
                <div className="hero-grain pointer-events-none absolute inset-0 opacity-[0.08] mix-blend-overlay" aria-hidden="true" />

                <div className={`relative grid min-h-[440px] items-end gap-10 p-4 min-[380px]:p-5 sm:p-7 md:min-h-[520px] md:p-12 lg:items-center ${featured.length ? 'lg:grid-cols-[1.08fr_1fr]' : ''}`}>
                  <div className="sh-rise min-w-0">
                    <div className="mb-5 flex items-center gap-3 md:mb-7">
                      {merchant?.logo_url ? (
                        <span className="sh-r-md h-14 w-14 shrink-0 overflow-hidden bg-white shadow-lg ring-2 ring-white/40">
                          <img src={merchant.logo_url} alt="" decoding="async" className="h-full w-full object-cover" />
                        </span>
                      ) : (
                        <span className="theme-gradient sh-r-md flex h-14 w-14 shrink-0 items-center justify-center shadow-lg ring-2 ring-white/30">
                          <Store className="h-6 w-6" />
                        </span>
                      )}
                      <span className="sh-hero-chip sh-pill inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-widest backdrop-blur">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.25)]" />
                        Ouvert · {products.length} article{products.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <h1 className="sh-display mb-4 break-words text-[2.6rem] leading-[1] sm:text-6xl md:mb-5 md:text-7xl xl:text-[5.25rem]">
                      {merchant?.shop_name}
                    </h1>
                    <p className="sh-hero-muted mb-7 line-clamp-2 max-w-xl text-base leading-relaxed md:mb-9 md:line-clamp-3 md:text-xl">
                      {merchant?.description || 'Découvrez notre sélection de produits, livrés chez vous.'}
                    </p>
                    <div className="flex gap-2 min-[380px]:gap-2.5 md:gap-3">
                      <button type="button" onClick={goToCatalog} className="sh-hero-cta sh-r-md group inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap px-3.5 py-3.5 min-[380px]:px-4 text-[15px] font-bold shadow-[0_18px_40px_-16px_rgba(0,0,0,0.55)] transition-transform hover:-translate-y-0.5 active:scale-[0.98] sm:flex-none md:px-8 md:py-4 md:text-base">
                        Voir les produits <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                      </button>
                      <button type="button" onClick={() => openTab('order-tracking')} className="sh-hero-chip sh-r-md inline-flex items-center gap-2 px-3 py-3.5 font-semibold backdrop-blur transition-opacity hover:opacity-90 min-[380px]:px-4 md:px-6 md:py-4" aria-label="Suivre ma commande">
                        <Package className="h-5 w-5" /> <span className="hidden sm:inline lg:hidden xl:inline">Suivre ma commande</span>
                      </button>
                      {/* Très petits écrans : le partage reste dans le pied de page */}
                      <button type="button" onClick={shareShop} className="sh-hero-chip sh-r-md hidden min-[360px]:inline-flex items-center justify-center px-3 py-3.5 backdrop-blur transition-opacity hover:opacity-90 min-[380px]:px-4 md:py-4" aria-label="Partager la boutique" title="Partager la boutique">
                        <Share2 className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Repères de confiance : une barre en verre */}
                    {(() => {
                      const stats = [
                        ratings.shop && { icon: Star, star: true, value: `${ratingText(ratings.shop.avg)}/5`, label: `${ratings.shop.count} avis` },
                        { icon: Truck, value: activeZones.length ? `${activeZones.length} zone${activeZones.length > 1 ? 's' : ''}` : 'À domicile', label: 'de livraison', onClick: activeZones.length ? () => setDeliveryOpen(true) : null },
                        { icon: HandCoins, value: 'Paiement', label: 'à la livraison' },
                        { icon: ShieldCheck, value: 'Code PIN', label: 'colis sécurisé' },
                      ].filter(Boolean);
                      return (
                        <div className={`sh-hero-chip sh-r-sm mt-6 grid overflow-hidden backdrop-blur-md md:mt-9 ${stats.length > 3 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3'}`}>
                          {stats.map((st, i) => {
                            const body = (
                              <>
                                {/* Téléphone : icône au-dessus, pour laisser toute la largeur au texte */}
                                <span className="flex flex-col items-start gap-1 md:flex-row md:items-center md:gap-1.5">
                                  <st.icon className={`h-4 w-4 shrink-0 ${st.star ? 'text-amber-400' : 'theme-text'}`} />
                                  <span className="flex min-w-0 max-w-full items-center gap-1 text-[13px] font-extrabold md:text-[15px]">
                                    <span className="truncate">{st.value}</span>
                                    {st.onClick && <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                                  </span>
                                </span>
                                <span className="sh-hero-muted mt-0.5 block truncate text-[11px] font-semibold md:text-xs">{st.label}</span>
                              </>
                            );
                            const cls = `min-w-0 px-2.5 py-3 text-left sm:px-3 md:px-4 md:py-3.5 ${i > 0 ? 'border-l border-[color:var(--hero-chip-line)]' : ''} ${i === 3 ? 'hidden sm:block' : ''}`;
                            return st.onClick
                              ? <button key={st.value} type="button" onClick={st.onClick} className={`${cls} transition-colors hover:bg-white/[0.06]`}>{body}</button>
                              : <div key={st.value} className={cls}>{body}</div>;
                          })}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Produits vedettes (grand écran) : une grande photo et deux plus petites */}
                  {featured.length > 0 && (
                    <div className={`relative hidden h-[460px] gap-4 lg:grid ${featured.length > 1 ? 'grid-cols-[1.25fr_1fr] grid-rows-2' : 'grid-cols-1'}`}>
                      {featured.map((p, i) => {
                        const big = i === 0 || featured.length === 2;
                        return (
                          <motion.button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedProduct(p)}
                            initial={{ opacity: 0, y: 40, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ delay: 0.25 + i * 0.12, duration: 0.9, ease: EASE }}
                            className={`sh-photo sh-r-lg group relative overflow-hidden text-left shadow-[0_40px_80px_-30px_rgba(0,0,0,0.75)] ring-1 ring-white/15 ${big ? 'row-span-2' : ''}`}
                          >
                            <img src={thumbUrl(p.image_url)} onError={fallbackToFull(p.image_url)} alt={p.name} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                            {i === 0 && (
                              <span className="sh-pill absolute left-3 top-3 inline-flex items-center gap-1 bg-white/90 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-900 shadow-md backdrop-blur">
                                <Sparkles className="h-3 w-3" /> Vedette
                              </span>
                            )}
                            <span className={`sh-r-sm absolute inset-x-3 bottom-3 flex items-center gap-3 bg-black/45 text-white ring-1 ring-white/15 backdrop-blur-md ${big ? 'p-3 pl-4' : 'p-2 pl-3'}`}>
                              <span className="min-w-0 flex-1">
                                <span className={`block truncate font-bold ${big ? 'text-[15px]' : 'text-[13px]'}`}>{p.name}</span>
                                <span className={`block font-extrabold text-white/85 ${big ? 'text-sm' : 'text-xs'}`}>{fmt(p.price_fcfa)} FCFA</span>
                              </span>
                              <span className={`sh-r-sm flex shrink-0 items-center justify-center bg-white text-slate-900 transition-transform group-hover:translate-x-0.5 ${big ? 'h-10 w-10' : 'h-8 w-8'}`}>
                                <ArrowRight className="h-4 w-4" />
                              </span>
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* STORIES */}
            {products.some((p) => p.image_url) && (
              <section className="mb-8 md:mb-12">
                <div className="mb-4">
                  <p className="sh-kicker">À la une</p>
                  <h2 className="sh-display sh-ink mt-1 text-xl md:text-2xl">En ce moment</h2>
                </div>
                <StoreStories products={products} onProductClick={(p) => setSelectedProduct(p)} />
              </section>
            )}

            {/* VUS RÉCEMMENT */}
            {!loading && recentProducts.length >= 2 && (
              <section className="mb-8 md:mb-12" aria-label="Vus récemment">
                <div className="mb-4 flex items-end gap-2">
                  <div>
                    <p className="sh-kicker flex items-center gap-1.5"><History className="h-3.5 w-3.5" /> Votre visite</p>
                    <h2 className="sh-display sh-ink mt-1 text-xl md:text-2xl">Vus récemment</h2>
                  </div>
                  <button type="button" onClick={clearRecent} className="sh-muted ml-auto min-h-9 px-2 text-xs font-semibold hover:underline">Effacer</button>
                </div>
                <div className="scrollbar-hide -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
                  {recentProducts.map((p) => <MiniProduct key={p.id} product={p} onOpen={() => setSelectedProduct(p)} />)}
                </div>
              </section>
            )}

            {/* RANGÉES : nouveautés et produits les mieux notés (grands catalogues) */}
            {!loading && browsing && (
              <>
                <ProductRail id="rail-new" icon={Sparkles} title="Nouveautés" subtitle="Les derniers arrivés en boutique" items={newestRail} ratingOf={ratingOf} onOpen={setSelectedProduct} onAdd={quickAdd} />
                <ProductRail id="rail-rated" icon={Star} title="Les mieux notés" subtitle="Choisis par les clients" items={ratedRail} ratingOf={ratingOf} onOpen={setSelectedProduct} onAdd={quickAdd} />
              </>
            )}

            {/* CATALOGUE */}
            <section id="shop-grid" className="scroll-mt-[8.5rem] md:scroll-mt-24">
              {/* Catégories : barre collée sous l'en-tête pendant le défilement (téléphone) */}
              <div className="sh-catbar mb-5 md:mb-6 lg:hidden">
                <div className="scrollbar-hide flex gap-1.5 overflow-x-auto md:flex-wrap md:gap-3">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    const count = countInCategory(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={active}
                        aria-label={`${cat === 'Tous' ? 'Tous les produits' : cat}, ${count} article${count > 1 ? 's' : ''}`}
                        className="group flex w-[4.4rem] shrink-0 flex-col items-center gap-1.5 md:w-[5.5rem]"
                      >
                        <span className={`relative flex h-14 w-14 items-center justify-center rounded-full transition-all duration-300 md:h-16 md:w-16 ${active ? 'theme-gradient theme-glow' : 'theme-soft theme-text group-hover:-translate-y-0.5 group-active:scale-95'}`}>
                          {React.createElement(categoryIcon(cat), { className: 'h-6 w-6 transition-transform duration-300 group-hover:scale-110 md:h-7 md:w-7' })}
                          <span className={`absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold shadow-sm ${active ? 'bg-white text-slate-900' : 'sh-invert'}`}>{count}</span>
                        </span>
                        <span className={`line-clamp-2 text-center text-[11px] font-bold leading-tight md:text-xs ${active ? 'theme-text' : 'sh-ink-2'}`}>{cat === 'Tous' ? 'Tout' : cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:flex lg:items-start lg:gap-8">
              <FilterSidebar
                categories={categories}
                countOf={countInCategory}
                selectedCategory={selectedCategory}
                onCategory={(cat) => { setSelectedCategory(cat); setShowFavoritesOnly(false); }}
                filters={filters}
                onFilters={setFilters}
                prices={products.map((p) => Number(p.price_fcfa) || 0)}
                options={catalogOpts}
                resultCount={processedProducts.length}
                onReset={resetCatalog}
              />
              <div className="min-w-0 flex-1">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 md:mb-6">
                <div className="min-w-0">
                  <p className="sh-kicker mb-1">{showFavoritesOnly ? 'Votre sélection' : selectedCategory === 'Tous' ? 'Catalogue' : 'Rayon'}</p>
                  <h2 className="sh-display sh-ink text-2xl md:text-3xl">
                    {showFavoritesOnly ? 'Mes favoris' : selectedCategory === 'Tous' ? 'Tous les produits' : selectedCategory}
                  </h2>
                  <p className="sh-muted text-sm">
                    {processedProducts.length} article{processedProducts.length > 1 ? 's' : ''}{searchQuery && ` pour « ${searchQuery} »`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFavoritesOnly((v) => !v)}
                    aria-pressed={showFavoritesOnly}
                    className={`sh-r-md flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-sm font-bold transition-colors active:scale-[0.97] ${showFavoritesOnly ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30' : 'sh-surface sh-border sh-muted'}`}
                    aria-label="Mes favoris"
                  >
                    {showFavoritesOnly ? <HeartFill className="h-4 w-4" /> : <Heart className="h-4 w-4" />} <span className="hidden sm:inline">Favoris</span>
                    {favorites.length > 0 && <span className={`rounded-full px-1.5 text-xs ${showFavoritesOnly ? 'bg-white/25' : 'bg-rose-50 text-rose-600'}`}>{favorites.length}</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(true)}
                    className={`sh-r-md flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-sm font-bold transition-colors active:scale-[0.97] lg:hidden ${filterCount ? 'theme-gradient' : 'sh-surface sh-border sh-muted'}`}
                  >
                    <SlidersHorizontal className="h-4 w-4" /> <span className="md:hidden">Trier et filtrer</span><span className="hidden md:inline">Filtres</span>
                    {filterCount > 0 && <span className="rounded-full bg-white/25 px-1.5 text-xs">{filterCount}</span>}
                  </button>
                  <div className="sh-surface sh-border sh-r-md hidden shrink-0 p-1 md:flex" role="group" aria-label="Trier">
                    {sorts.map((s) => (
                      <button key={s.id} type="button" onClick={() => setSortBy(s.id)} aria-pressed={sortBy === s.id} className={`sh-r-sm relative min-h-9 whitespace-nowrap px-3 py-1.5 text-sm font-semibold transition-colors ${sortBy === s.id ? 'text-[color:var(--shop-bg)]' : 'sh-muted hover:text-[color:var(--shop-ink)]'}`}>
                        {sortBy === s.id && <span className="sh-invert sh-r-sm absolute inset-0" />}
                        <span className="relative">{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(searchQuery || filterCount > 0) && (
                <div className="-mt-2 mb-6 flex flex-wrap gap-2">
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery('')} className="theme-soft theme-text sh-r-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold" aria-label={`Effacer la recherche « ${searchQuery} »`}>
                      <Search className="h-3.5 w-3.5" /> « {searchQuery} » <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {(filters.minPrice != null || filters.maxPrice != null) && (
                    <button type="button" onClick={() => setFilters((f) => ({ ...f, minPrice: null, maxPrice: null }))} className="theme-soft theme-text sh-r-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold" aria-label="Retirer le filtre de prix">
                      {priceRangeLabel(filters)} <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {filters.sizes.map((s) => (
                    <button key={`t-${s}`} type="button" onClick={() => setFilters((f) => ({ ...f, sizes: f.sizes.filter((x) => x !== s) }))} className="theme-soft theme-text sh-r-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold" aria-label={`Retirer la taille ${s}`}>
                      Taille {s} <X className="h-3.5 w-3.5" />
                    </button>
                  ))}
                  {filters.colors.map((c) => (
                    <button key={`c-${c}`} type="button" onClick={() => setFilters((f) => ({ ...f, colors: f.colors.filter((x) => x !== c) }))} className="theme-soft theme-text sh-r-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold" aria-label={`Retirer la couleur ${c}`}>
                      {c} <X className="h-3.5 w-3.5" />
                    </button>
                  ))}
                  {filters.inStock && (
                    <button type="button" onClick={() => setFilters((f) => ({ ...f, inStock: false }))} className="theme-soft theme-text sh-r-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold" aria-label="Retirer le filtre « en stock »">
                      En stock <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:gap-5">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="sh-card overflow-hidden">
                      <div className="sh-fill aspect-[4/5] animate-pulse" />
                      <div className="space-y-2 p-4">
                        <div className="sh-fill h-3 w-1/3 animate-pulse rounded-full" />
                        <div className="sh-fill h-4 w-2/3 animate-pulse rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : processedProducts.length > 0 ? (
                <>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-6 lg:gap-5">
                    {processedProducts.slice(0, limit).map((p) => (
                      <ShopProductCard
                        key={p.id}
                        product={p}
                        isNew={newestIds.includes(p.id)}
                        isFavorite={favorites.includes(p.id)}
                        justAdded={justAdded === p.id}
                        onOpen={() => setSelectedProduct(p)}
                        onAdd={(e) => quickAdd(p, e)}
                        rating={ratings.byId[p.id]}
                        choose={needsChoice(p)}
                        onToggleFavorite={() => toggleFavorite(p.id)}
                      />
                    ))}
                  </div>
                  {processedProducts.length > limit && <LoadMore remaining={processedProducts.length - limit} onMore={showMore} />}
                </>
              ) : (
                <div className="sh-card px-6 py-20 text-center">
                  <span className="theme-soft theme-text sh-r-md mx-auto mb-6 flex h-20 w-20 items-center justify-center">
                    {showFavoritesOnly ? <Heart className="h-9 w-9" /> : <Search className="h-9 w-9" />}
                  </span>
                  <h3 className="sh-display sh-ink mb-2 text-xl">{showFavoritesOnly ? 'Aucun favori pour le moment' : 'Aucun produit trouvé'}</h3>
                  <p className="sh-muted mb-6">{showFavoritesOnly ? 'Touchez le cœur d\'un produit pour le retrouver ici.' : 'Essayez de modifier vos filtres ou votre recherche.'}</p>
                  <button onClick={resetCatalog} className="sh-invert sh-r-md px-6 py-3 text-sm font-bold">
                    Voir tous les produits
                  </button>
                </div>
              )}
              </div>
              </div>
            </section>

            {/* POURQUOI NOUS : bande compacte qui défile sur téléphone */}
            {!loading && (
              <section className="sh-defer sh-card mt-12 grid grid-cols-1 divide-y divide-[color:var(--shop-line)] overflow-hidden sm:grid-cols-3 sm:divide-x sm:divide-y-0 md:mt-14" aria-label="Nos engagements">
                {[
                  { icon: Truck, title: 'Livraison rapide', text: `${activeZones.length} zone${activeZones.length > 1 ? 's' : ''} desservie${activeZones.length > 1 ? 's' : ''}` },
                  { icon: ShieldCheck, title: 'Code PIN à la livraison', text: 'Votre colis n\'est remis qu\'à vous' },
                  { icon: HandCoins, title: 'Payez à la réception', text: 'Ou par Wave, Orange Money…' },
                ].map((f) => (
                  <div key={f.title} className="flex items-center gap-3.5 px-4 py-4 md:px-6 md:py-5">
                    <span className="theme-gradient theme-glow sh-r-sm flex h-11 w-11 shrink-0 items-center justify-center"><f.icon className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <span className="sh-ink block text-sm font-bold">{f.title}</span>
                      <span className="sh-muted block text-xs">{f.text}</span>
                    </span>
                  </div>
                ))}
              </section>
            )}
          </>
        )}

        {/* SUIVI DE COMMANDE */}
        {activeTab === 'order-tracking' && (
          <div className="mx-auto max-w-3xl py-2 md:py-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ ease: EASE, duration: 0.6 }} className="sh-panel sh-r-lg relative overflow-hidden p-7 md:p-10">
              <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-40 blur-3xl" style={{ background: 'var(--shop)' }} aria-hidden="true" />
              <div className="relative">
                <span className="theme-gradient sh-r-sm mb-5 flex h-14 w-14 items-center justify-center shadow-lg">
                  <Package className="h-7 w-7" />
                </span>
                <h2 className="sh-display text-3xl">Suivre ma commande</h2>
                <p className="mt-2 text-white/70">Entrez le téléphone utilisé et le code PIN reçu après votre commande.</p>
                <form onSubmit={handleTrackOrder} className="mt-8 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                    <input type="tel" placeholder="Téléphone" aria-label="Téléphone" value={trackPhone} onChange={e => setTrackPhone(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/10 py-4 pl-11 pr-4 font-medium text-white outline-none placeholder:text-white/40 focus:border-white/30 focus:bg-white/15" required />
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                    <input type="text" placeholder="Code PIN" aria-label="Code PIN" value={trackPin} onChange={e => setTrackPin(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/10 py-4 pl-11 pr-4 font-extrabold uppercase tracking-[0.3em] text-white outline-none placeholder:font-medium placeholder:tracking-normal placeholder:text-white/40 focus:border-white/30 focus:bg-white/15" required />
                  </div>
                  <motion.button whileTap={{ scale: 0.97 }} type="submit" disabled={trackLoading} className="theme-gradient sh-r-md flex items-center justify-center gap-2 px-6 py-4 font-bold disabled:opacity-60">
                    {trackLoading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />} Suivre
                  </motion.button>
                </form>
                <AnimatePresence>
                  {trackError && (
                    <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 flex items-center gap-2 rounded-xl bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-200">
                      <TriangleAlert className="h-4 w-4" /> {trackError}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>

            <MyOrders orders={myOrders} statuses={orderStatuses} onTrack={trackSavedOrder} onRemove={removeSavedOrder} />

            {trackResult && (() => {
              const stepIndex = TRACK_STEPS.findIndex((s) => s.id === trackResult.status);
              return (
                <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ ease: EASE, duration: 0.6 }} className="sh-card mt-6 p-6 md:p-8">
                  <div className="sh-line mb-8 flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row sm:items-center">
                    <div>
                      <p className="sh-faint text-xs font-bold uppercase tracking-widest">Commande n°</p>
                      <p className="sh-ink font-mono text-xl font-extrabold tracking-widest">{trackResult.id.split('-')[0].toUpperCase()}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="sh-faint text-xs font-bold uppercase tracking-widest">Montant total</p>
                      <p className="theme-text text-2xl font-extrabold">{fmt(trackResult.total_amount_fcfa)} FCFA</p>
                      {isDeposit(trackResult) && (
                        <p className="sh-muted mt-1 text-xs font-semibold">
                          {depositPaid(trackResult)
                            ? `Acompte payé ${fmt(depositAmount(trackResult))} F · reste ${fmt(trackResult.total_amount_fcfa - depositAmount(trackResult))} F au livreur`
                            : `Acompte de ${fmt(depositAmount(trackResult))} F en attente de paiement`}
                        </p>
                      )}
                    </div>
                  </div>

                  {trackResult.status === 'CANCELLED' ? (
                    <div className="py-6 text-center">
                      <span className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10"><CircleX className="h-10 w-10 text-red-500" /></span>
                      <h4 className="sh-ink mb-2 text-xl font-extrabold">Commande annulée</h4>
                      <p className="sh-muted">Votre commande a été annulée. Contactez la boutique pour plus de détails.</p>
                    </div>
                  ) : trackResult.status === 'DISPUTED' ? (
                    <div className="py-6 text-center">
                      <span className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/10"><TriangleAlert className="h-10 w-10 text-amber-500" /></span>
                      <h4 className="sh-ink mb-2 text-xl font-extrabold">Commande en litige</h4>
                      <p className="sh-muted">La boutique examine votre commande. Contactez-la sur WhatsApp si besoin.</p>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="sh-fill-2 absolute left-[12.5%] right-[12.5%] top-6 h-1.5 rounded-full sm:top-7">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${(Math.max(0, stepIndex) / (TRACK_STEPS.length - 1)) * 100}%` }} transition={{ duration: 1.2, ease: EASE }} className="theme-gradient h-full rounded-full" />
                      </div>
                      <div className="relative grid grid-cols-4 gap-1 sm:gap-2">
                        {TRACK_STEPS.map((s, i) => {
                          const done = i <= stepIndex;
                          const current = i === stepIndex;
                          return (
                            <motion.div key={s.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.12 }} className="flex flex-col items-center text-center">
                              <span className="relative flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14">
                                {current && trackResult.status !== 'DELIVERED' && <span className="theme-bg sh-r-sm absolute inset-0 animate-ping opacity-25" />}
                                <span className={`sh-r-sm relative flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14 ${done ? 'theme-gradient' : 'sh-fill sh-faint'}`}>
                                  <s.icon className="h-5 w-5 sm:h-6 sm:w-6" />
                                </span>
                              </span>
                              <span className={`mt-2.5 text-[11px] font-extrabold leading-tight sm:text-xs sm:uppercase sm:tracking-wider md:text-sm ${done ? 'sh-ink' : 'sh-faint'}`}>{s.label}</span>
                              <span className="sh-muted hidden text-xs md:block">{s.sub}</span>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {trackResult.status === 'IN_TRANSIT' && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="sh-panel sh-r-md mt-8 flex flex-col gap-5 overflow-hidden p-6 sm:flex-row sm:items-center">
                      {trackResult.driver_name && (
                        <div className="flex flex-1 items-center gap-4">
                          <span className="sh-r-sm relative flex h-14 w-14 shrink-0 items-center justify-center bg-white/10 text-xl font-extrabold">
                            {trackResult.driver_name.charAt(0)}
                            <span className="theme-gradient absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full ring-2 ring-[color:var(--shop-panel)]">
                              <Bike className="h-3.5 w-3.5" />
                            </span>
                          </span>
                          <div>
                            <p className="text-xs text-white/60">Votre livreur est en route</p>
                            <p className="text-lg font-extrabold">{trackResult.driver_name}</p>
                            {trackResult.driver_phone && (
                              <a href={`tel:${trackResult.driver_phone}`} className="theme-text mt-1 inline-flex items-center gap-1.5 text-sm font-bold hover:underline">
                                <Phone className="h-4 w-4" /> Appeler le livreur
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="rounded-2xl border border-dashed border-white/25 px-5 py-3 text-center">
                        <p className="flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-white/60"><Lock className="h-3 w-3" /> Préparez ce code</p>
                        <p className="font-mono text-3xl font-extrabold tracking-[0.35em]">{trackResult.delivery_pin}</p>
                      </div>
                    </motion.div>
                  )}

                  {trackResult.status === 'IN_TRANSIT' && (
                    <Suspense fallback={<div className="sh-fill sh-r-md mt-6 h-72 animate-pulse" />}>
                      <LiveDeliveryMap position={trackResult.driver_position} address={trackResult.customer_address} themeColor={accent} />
                    </Suspense>
                  )}

                  {trackResult.status === 'DELIVERED' && (
                    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mt-8 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200">
                      <PartyPopper className="h-6 w-6 shrink-0" />
                      <p className="text-sm font-semibold">Commande livrée. Merci pour votre confiance !</p>
                    </motion.div>
                  )}

                  {trackResult.cart_items?.length > 0 && (
                    <div className="sh-line mt-8 border-t pt-6">
                      <p className="sh-faint mb-3 text-xs font-bold uppercase tracking-widest">Articles</p>
                      <div className="flex flex-wrap gap-2">
                        {trackResult.cart_items.map((it, idx) => (
                          <span key={idx} className="sh-fill sh-border sh-ink-2 sh-r-sm inline-flex items-center gap-2 px-3 py-1.5 text-sm">
                            <span className="theme-text font-extrabold">{it.quantity}×</span> {it.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })()}
          </div>
        )}

        {/* INFOS ET CONTACT */}
        {activeTab === 'profile' && (
          <ShopAbout
            merchant={merchant}
            contact={contact}
            socials={socials}
            heroImage={heroImage}
            rating={ratings.shop}
            productCount={products.length}
            rayons={rayons}
            zones={activeZones}
            depositOn={depositOn}
            onCategory={pickCategory}
            onDelivery={() => setDeliveryOpen(true)}
            onShare={shareShop}
            onCopy={copyText}
          />
        )}
      </main>

      {/* PIED DE PAGE */}
      <ShopFooter
        merchant={merchant}
        contact={contact}
        socials={socials}
        rating={ratings.shop}
        rayons={rayons}
        zones={activeZones}
        onCatalog={goToCatalog}
        onCategory={pickCategory}
        onTab={openTab}
        onCart={() => setIsCartOpen(true)}
        onDelivery={() => setDeliveryOpen(true)}
        onShare={shareShop}
        driverHref={`/livreur/${encodeURIComponent(shopName)}`}
      />

      {/* PANIER */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] bg-slate-950/50 backdrop-blur-sm" onClick={() => setIsCartOpen(false)} />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 260 }}
              className="sh-bg sh-ink fixed right-0 top-0 z-[60] flex h-full w-full max-w-md flex-col shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="Panier"
            >
              <div className="theme-gradient relative overflow-hidden p-5">
                <div className="relative flex items-center gap-3">
                  <span className="sh-r-sm flex h-11 w-11 items-center justify-center bg-white/20">
                    <ShoppingBag className="h-5 w-5" />
                  </span>
                  <div className="flex-1">
                    <h2 className="sh-display text-xl">{orderFinalized ? 'Commande confirmée' : 'Mon panier'}</h2>
                    {!orderFinalized && <p className="text-sm opacity-80">{cartItemsCount} article{cartItemsCount > 1 ? 's' : ''}</p>}
                  </div>
                  <motion.button whileHover={{ rotate: 90 }} onClick={() => setIsCartOpen(false)} className="rounded-full bg-white/20 p-2" aria-label="Fermer le panier">
                    <X className="h-5 w-5" />
                  </motion.button>
                </div>
              </div>

              {Object.keys(cart).length === 0 && !orderFinalized ? (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <span className="theme-soft theme-text sh-r-lg mb-6 flex h-24 w-24 items-center justify-center">
                    <ShoppingBag className="h-11 w-11" />
                  </span>
                  <p className="text-lg font-bold">Votre panier est vide</p>
                  <p className="sh-muted mt-1 text-sm">Ajoutez vos coups de cœur pour commander.</p>
                  <button onClick={() => { setIsCartOpen(false); goToCatalog(); }} className="theme-gradient theme-glow sh-r-md mt-6 px-6 py-3 text-sm font-bold">
                    Découvrir les produits
                  </button>
                </div>
              ) : orderFinalized ? (
                <div className="flex-1 overflow-y-auto p-6">
                  <div className="sh-card p-7 text-center">
                    <motion.span initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} className="theme-gradient theme-glow relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full">
                      <Check className="relative h-10 w-10" strokeWidth={3} />
                    </motion.span>
                    <h3 className="sh-display text-2xl">Commande validée !</h3>
                    <p className="sh-muted mt-2">Numéro de suivi</p>
                    <p className="font-mono text-xl font-extrabold tracking-widest">{orderFinalized.id.split('-')[0].toUpperCase()}</p>
                    <div className="theme-soft sh-r-md mt-6 border-2 border-dashed p-5" style={{ borderColor: 'color-mix(in srgb, var(--shop) 35%, transparent)' }}>
                      <p className="sh-muted flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-widest"><Lock className="h-3.5 w-3.5" /> Code secret de livraison</p>
                      <p className="theme-text mt-1 font-mono text-4xl font-extrabold tracking-[0.35em]">{orderFinalized.delivery_pin}</p>
                      <p className="sh-muted mt-2 text-xs">Donnez ce code au livreur à la réception de votre colis.</p>
                    </div>
                    {isDeposit(orderFinalized) && (
                      <dl className="sh-surface sh-line sh-r-md mt-4 space-y-2 border p-4 text-left text-sm">
                        <div className="flex justify-between gap-3"><dt className="sh-muted">Total de la commande</dt><dd className="sh-ink font-figures font-semibold tabular-nums">{fmt(orderFinalized.total_amount_fcfa)} F</dd></div>
                        <div className="flex justify-between gap-3">
                          <dt className="sh-muted flex items-center gap-1.5"><CircleCheck className="theme-text h-4 w-4 shrink-0" /> {depositPaid(orderFinalized) ? 'Acompte payé' : 'Acompte (en cours de confirmation)'}</dt>
                          <dd className="sh-ink font-figures font-semibold tabular-nums">− {fmt(depositAmount(orderFinalized))} F</dd>
                        </div>
                        <div className="sh-line flex items-baseline justify-between gap-3 border-t pt-2">
                          <dt className="sh-ink flex items-center gap-1.5 font-bold"><Banknote className="h-4 w-4 shrink-0" /> À payer au livreur</dt>
                          <dd className="theme-text font-figures text-lg font-extrabold tabular-nums">{fmt(orderFinalized.total_amount_fcfa - depositAmount(orderFinalized))} F</dd>
                        </div>
                      </dl>
                    )}
                    <div className="mt-6 space-y-2.5">
                      {(orderFinalized.payment_method === 'ON_DELIVERY' || isDeposit(orderFinalized)) && (
                        <a href={getWhatsAppCheckoutLink()} target="_blank" rel="noreferrer" className="sh-r-md flex w-full items-center justify-center gap-2 bg-[#25D366] py-4 font-bold text-white shadow-lg shadow-green-500/25 transition-colors hover:bg-[#1DA851]">
                          <Send className="h-5 w-5" /> Confirmer sur WhatsApp
                        </a>
                      )}
                      <button onClick={trackFinalizedOrder} className="sh-invert sh-r-md flex w-full items-center justify-center gap-2 py-4 font-bold">
                        <Package className="h-5 w-5" /> Suivre ma commande
                      </button>
                      <button onClick={() => { setOrderFinalized(null); setIsCartOpen(false); }} className="sh-muted sh-hover sh-r-md w-full py-3 font-semibold">
                        Fermer
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={submitOrder} className="flex min-h-0 flex-1 flex-col">
                  <div className="flex-1 space-y-6 overflow-y-auto p-5 scrollbar-hide">
                    {/* Progression : articles, coordonnées, paiement */}
                    <ol className="grid grid-cols-3 gap-2" aria-label="Étapes de la commande">
                      {checkoutSteps.map((step, i) => (
                        <li key={step.label} className="flex flex-col gap-1.5" aria-current={!step.done && (i === 0 || checkoutSteps[i - 1].done) ? 'step' : undefined}>
                          <span className={`h-1.5 rounded-full transition-colors duration-500 ${step.done ? 'theme-gradient' : 'sh-fill'}`} />
                          <span className={`flex items-center gap-1 text-[11px] font-bold ${step.done ? 'theme-text' : 'sh-muted'}`}>
                            {step.done ? <CircleCheck className="h-3.5 w-3.5" /> : <span className="sh-line flex h-3.5 w-3.5 items-center justify-center rounded-full border text-[9px]">{i + 1}</span>}
                            {step.label}
                          </span>
                        </li>
                      ))}
                    </ol>

                    <div className="space-y-3">
                      <AnimatePresence initial={false}>
                        {Object.entries(cart).map(([key, item]) => (
                          <motion.div
                            key={key}
                            initial={{ opacity: 0, x: 40 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }}
                            className="sh-surface sh-border sh-r-md flex gap-3 p-3"
                          >
                            <div className="sh-fill sh-r-sm h-20 w-20 shrink-0 overflow-hidden">
                              {item.product.image_url ? (
                                <img src={thumbUrl(item.product.image_url)} onError={fallbackToFull(item.product.image_url)} alt={item.product.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                              ) : (
                                <Package className="sh-faint h-full w-full p-5" />
                              )}
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col justify-between">
                              <div>
                                <h4 className="line-clamp-1 text-sm font-bold">{item.product.name}</h4>
                                {item.variant && <p className="sh-muted mt-0.5 text-xs">{item.variant}</p>}
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-extrabold">{fmt(item.product.price_fcfa * item.quantity)} F</span>
                                <div className="sh-fill flex items-center gap-1 rounded-full p-1">
                                  <motion.button type="button" whileTap={{ scale: 0.8 }} onClick={() => updateQuantity(key, -1)} className="sh-surface flex h-9 w-9 items-center justify-center rounded-full shadow-sm" aria-label="Retirer un"><Minus className="h-3.5 w-3.5" /></motion.button>
                                  <motion.span key={item.quantity} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="w-6 text-center text-sm font-bold">{item.quantity}</motion.span>
                                  <motion.button type="button" whileTap={{ scale: 0.8 }} onClick={() => updateQuantity(key, 1)} className="theme-gradient flex h-9 w-9 items-center justify-center rounded-full" aria-label="Ajouter un"><Plus className="h-3.5 w-3.5" /></motion.button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>

                    <div className="sh-surface sh-border sh-r-md space-y-4 p-4">
                      <p className="flex items-center gap-2 text-sm font-bold"><User className="theme-text h-4 w-4" /> Vos coordonnées</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="checkout-name" className="shop-label">Nom complet</label>
                          <input id="checkout-name" type="text" placeholder="Ex : Fatou Diop" required autoComplete="name" value={checkoutData.name} onChange={e => setCheckoutData({...checkoutData, name: e.target.value})} className="shop-input" />
                        </div>
                        <div>
                          <label htmlFor="checkout-phone" className="shop-label">Téléphone (WhatsApp)</label>
                          <input id="checkout-phone" type="tel" inputMode="tel" placeholder="77 123 45 67" required autoComplete="tel" value={checkoutData.phone} onChange={e => setCheckoutData({...checkoutData, phone: e.target.value})} className="shop-input" />
                        </div>
                      </div>
                      <div>
                      <label htmlFor="checkout-address" className="shop-label">Adresse de livraison</label>
                      <div className="flex gap-2">
                        <input id="checkout-address" type="text" placeholder="Quartier, rue, point de repère" required autoComplete="street-address" value={checkoutData.address} onChange={e => setCheckoutData({...checkoutData, address: e.target.value})} className="shop-input min-w-0 flex-1" />
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            if ('geolocation' in navigator) {
                              navigator.geolocation.getCurrentPosition((position) => {
                                const lat = position.coords.latitude;
                                const lng = position.coords.longitude;
                                setCheckoutData({...checkoutData, gpsLocation: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`});
                              }, () => {
                                alert("Impossible d'obtenir votre position. Veuillez vérifier vos permissions GPS.");
                              });
                            } else {
                              alert("La géolocalisation n'est pas supportée par votre navigateur.");
                            }
                          }}
                          className={`flex w-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${checkoutData.gpsLocation ? 'border-emerald-300 bg-emerald-50 text-emerald-600' : 'sh-line sh-surface sh-muted sh-hover'}`}
                          title="Ajouter ma position GPS exacte"
                          aria-label="Ajouter ma position GPS"
                        >
                          {checkoutData.gpsLocation ? <Check className="h-5 w-5" /> : <LocateFixed className="h-5 w-5" />}
                        </motion.button>
                      </div>
                      {checkoutData.gpsLocation
                        ? <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><CircleCheck className="h-3.5 w-3.5" /> Position GPS ajoutée : le livreur vous trouvera plus vite</p>
                        : <p className="sh-muted mt-1.5 text-xs">Astuce : touchez le bouton de localisation pour partager votre position exacte.</p>}
                      </div>
                      <div>
                        <label htmlFor="checkout-zone" className="shop-label">Zone de livraison</label>
                        <div className="relative">
                          <Truck className="sh-faint pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                          <select id="checkout-zone" value={checkoutData.zone} onChange={e => setCheckoutData({...checkoutData, zone: e.target.value})} className="shop-input cursor-pointer appearance-none !pl-10 !pr-10">
                            {activeZones.map(z => <option key={z.name} value={z.name}>{z.name} — {z.price} F</option>)}
                          </select>
                          <ChevronDown className="sh-faint pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
                        </div>
                      </div>
                      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed">
                        <input
                          type="checkbox"
                          checked={rememberClient}
                          onChange={(e) => {
                            setRememberClient(e.target.checked);
                            if (!e.target.checked) { store.remove(CLIENT_KEY); store.remove(`orders_${shopName}`); setMyOrders([]); }
                          }}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[color:var(--shop)]"
                        />
                        <span className="sh-muted"><span className="sh-ink font-bold">Se souvenir de moi sur ce téléphone</span> : vos coordonnées seront déjà remplies et vos commandes retrouvées dans « Suivi ». Tout reste sur cet appareil.</span>
                      </label>
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="mb-2 text-sm font-bold">Mode de paiement</legend>
                      <div className="grid grid-cols-2 gap-2">
                        {PAYMENT_CHOICES.map((m) => {
                          const active = checkoutData.paymentMethod === m.id;
                          return (
                            <label key={m.id} className={`relative flex cursor-pointer items-center gap-2.5 rounded-2xl p-3 ring-2 transition-all ${m.id === 'ON_DELIVERY' ? 'col-span-2' : ''} ${active ? 'theme-soft ring-[color:var(--shop)]' : 'sh-surface ring-[color:var(--shop-line)] hover:ring-[color:var(--shop-faint)]'}`}>
                              <input type="radio" name="payment" value={m.id} checked={active} onChange={() => setCheckoutData({...checkoutData, paymentMethod: m.id})} className="sr-only" />
                              {active && <span className="theme-gradient absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full"><Check className="h-3 w-3" strokeWidth={3} /></span>}
                              {m.id === 'ON_DELIVERY' ? (
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'theme-text' : 'sh-faint'}`}><Truck className="h-6 w-6" /></span>
                              ) : m.logo ? (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 ring-1 ring-black/5"><img src={m.logo} alt="" className="max-h-full max-w-full object-contain" /></span>
                              ) : (
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold tracking-tight" style={{ background: m.tint, color: m.ink }} aria-hidden="true">{m.monogram}</span>
                              )}
                              <span className="min-w-0 pr-5">
                                <span className="block text-sm font-bold leading-tight [overflow-wrap:anywhere]">{m.label}</span>
                                <span className="sh-muted block text-[11px]">{m.id === 'ON_DELIVERY' && depositOn ? m.depositSub : m.sub}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {useDeposit && (
                        <div className="sh-surface sh-line sh-r-md mt-1 space-y-3 border p-3.5">
                          <p className="sh-muted flex items-start gap-2 text-xs leading-relaxed">
                            <ShieldCheck className="theme-text mt-0.5 h-4 w-4 shrink-0" />
                            <span><span className="sh-ink font-bold">Acompte de {DEPOSIT_PERCENT} % pour confirmer la commande.</span> Vous payez le reste au livreur, à la réception du colis.</span>
                          </p>
                          <dl className="grid grid-cols-2 gap-2">
                            <div className="theme-soft sh-r-sm px-3 py-2.5">
                              <dt className="sh-muted flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide"><Wallet className="h-3.5 w-3.5" /> Maintenant</dt>
                              <dd className="theme-text mt-0.5 font-figures text-lg font-extrabold tabular-nums">{fmt(depositDue)} F</dd>
                            </div>
                            <div className="sh-fill sh-r-sm px-3 py-2.5">
                              <dt className="sh-muted flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide"><Banknote className="h-3.5 w-3.5" /> Au livreur</dt>
                              <dd className="sh-ink mt-0.5 font-figures text-lg font-extrabold tabular-nums">{fmt(orderTotal - depositDue)} F</dd>
                            </div>
                          </dl>
                          <div role="radiogroup" aria-label="Payer l'acompte avec">
                            <p className="mb-1.5 text-xs font-bold">Payer l'acompte avec</p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {MOBILE_CHANNELS.map((c) => {
                                const on = depositChannel === c.id;
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={on}
                                    onClick={() => setDepositChannel(c.id)}
                                    className={`flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-left ring-2 transition-all ${on ? 'theme-soft ring-[color:var(--shop)]' : 'sh-surface ring-[color:var(--shop-line)] hover:ring-[color:var(--shop-faint)]'}`}
                                  >
                                    {c.logo
                                      ? <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-0.5 ring-1 ring-black/5"><img src={c.logo} alt="" className="max-h-full max-w-full object-contain" /></span>
                                      : <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold" style={{ background: c.tint, color: c.ink }} aria-hidden="true">{c.monogram}</span>}
                                    <span className="min-w-0 truncate text-xs font-bold">{c.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                      {(isMobileChannel(checkoutData.paymentMethod) || useDeposit) && (
                        <p className="sh-muted flex items-start gap-1.5 pt-1 text-xs">
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          Vous serez redirigé vers la page sécurisée {MOBILE_CHANNELS.find((c) => c.id === (useDeposit ? depositChannel : checkoutData.paymentMethod))?.label} (PayDunya) pour payer{useDeposit ? " l'acompte" : ''}, puis ramené ici.
                        </p>
                      )}
                    </fieldset>
                  </div>

                  <div className="sh-surface sh-line border-t p-5 shadow-[0_-10px_40px_rgba(0,0,0,0.06)]">
                    <div className="mb-4 space-y-1.5 text-sm">
                      <div className="sh-muted flex justify-between"><span>Sous-total</span><span className="sh-ink font-semibold">{fmt(getCartTotal())} F</span></div>
                      <div className="sh-muted flex justify-between"><span className="truncate pr-4">Livraison · {checkoutData.zone}</span><span className="sh-ink shrink-0 font-semibold">{fmt(getDeliveryPrice())} F</span></div>
                      {useDeposit && (
                        <>
                          <div className="sh-muted flex justify-between"><span>Total</span><span className="sh-ink font-semibold">{fmt(orderTotal)} F</span></div>
                          <div className="sh-muted flex justify-between"><span>Reste à payer au livreur</span><span className="sh-ink font-semibold">{fmt(orderTotal - depositDue)} F</span></div>
                        </>
                      )}
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={isSubmitting}
                      className="theme-gradient theme-glow sh-r-md flex w-full items-center justify-between px-5 py-4 font-bold disabled:opacity-60"
                    >
                      <span className="flex items-center gap-2">
                        {isSubmitting ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Lock className="h-5 w-5" />}
                        {isSubmitting ? 'Traitement...' : useDeposit ? "Payer l'acompte" : 'Commander'}
                      </span>
                      <span className="flex items-center gap-1 text-lg font-extrabold">{fmt(useDeposit ? depositDue : orderTotal)} F <ChevronRight className="h-5 w-5" /></span>
                    </motion.button>
                  </div>
                </form>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* APERÇU RAPIDE */}
      <AnimatePresence>
        {selectedProduct && !isCartOpen && (
          <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" onClick={() => setSelectedProduct(null)} />
            <motion.div
              initial={{ opacity: 0, y: 80, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 60, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              ref={sheetRef}
              className="sh-surface sh-ink relative flex max-h-[94vh] supports-[height:100dvh]:max-h-[94dvh] w-full max-w-5xl flex-col overflow-y-auto overscroll-contain rounded-t-[var(--shop-r-lg)] shadow-2xl scrollbar-hide sm:rounded-[var(--shop-r-lg)] lg:flex-row lg:overflow-hidden"
              role="dialog"
              aria-modal="true"
              aria-label={selectedProduct.name}
            >
              <motion.button whileHover={{ rotate: 90 }} onClick={() => setSelectedProduct(null)} className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md backdrop-blur" aria-label="Fermer">
                <X className="h-5 w-5" />
              </motion.button>

              <div className="sh-fill relative flex w-full shrink-0 flex-col items-center justify-center gap-3 p-4 md:p-8 lg:w-1/2 lg:gap-4 lg:p-10">
                <ProductGallery key={selectedProduct.id} images={gallery} alt={selectedProduct.name} />
              </div>

              <div ref={detailRef} className="flex w-full flex-col p-6 pb-0 scrollbar-hide md:p-8 md:pb-0 lg:w-1/2 lg:overflow-y-auto lg:p-10 lg:pb-0">
                <span className="theme-soft theme-text mb-3 inline-flex w-max items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold">
                  {React.createElement(categoryIcon(selectedProduct.category || 'Autres'), { className: 'h-3.5 w-3.5' })} {selectedProduct.category || 'Standard'}
                </span>
                <h3 className="sh-display text-3xl leading-tight">{selectedProduct.name}</h3>
                <div className="mt-3 flex items-center gap-2 text-sm">
                  {productReviews.length > 0 ? (
                    <>
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-4 w-4 ${s <= Math.round(reviewAverage) ? 'fill-amber-400 text-amber-400' : 'sh-faint'}`} />)}
                      </div>
                      <span className="font-bold">{reviewAverage.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}</span>
                      <span className="sh-muted">({productReviews.length} avis)</span>
                    </>
                  ) : (
                    <span className="sh-muted">Pas encore d'avis</span>
                  )}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="theme-text text-4xl font-extrabold tracking-tight">{fmt(selectedProduct.price_fcfa)} <span className="text-lg">FCFA</span></p>
                  {!selectedOut && (
                    <div className="sh-border sh-r-md flex items-center" role="group" aria-label="Quantité">
                      <button type="button" onClick={() => setQuickQty((q) => Math.max(1, q - 1))} disabled={quickQty <= 1} className="flex h-11 w-11 items-center justify-center disabled:opacity-35" aria-label="Un de moins"><Minus className="h-4 w-4" /></button>
                      <span className="w-8 text-center text-lg font-extrabold tabular-nums" aria-live="polite">{quickQty}</span>
                      <button type="button" onClick={() => setQuickQty((q) => Math.min(Math.max(1, stockLeft(selectedProduct) - quantityInCart(cart, selectedProduct.id)), q + 1))} disabled={quickQty >= stockLeft(selectedProduct) - quantityInCart(cart, selectedProduct.id)} className="flex h-11 w-11 items-center justify-center disabled:opacity-35" aria-label="Un de plus"><Plus className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>
                {typeof selectedProduct.stock === 'number' && (
                  <p className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${selectedOut ? 'sh-muted' : selectedProduct.stock <= 5 ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {selectedOut ? <CircleX className="h-4 w-4" /> : selectedProduct.stock <= 5 ? <Flame className="h-4 w-4" /> : <CircleCheck className="h-4 w-4" />}
                    {selectedOut ? 'Épuisé pour le moment' : selectedProduct.stock <= 5 ? `Plus que ${selectedProduct.stock} en stock` : 'En stock'}
                  </p>
                )}
                {activeZones.length > 0 && (
                  <div className="sh-fill sh-r-md mt-5 flex items-center gap-3 p-3.5">
                    <span className="theme-soft theme-text sh-r-sm flex h-12 w-12 shrink-0 items-center justify-center"><Truck className="h-6 w-6" /></span>
                    <span className="min-w-0">
                      <span className="sh-ink block text-sm font-bold">Livraison dans {activeZones.length} zone{activeZones.length > 1 ? 's' : ''} · dès {fmt(Math.min(...activeZones.map((z) => Number(z.price) || 0)))} F</span>
                      <span className="sh-muted block text-xs">Payez à la réception{depositOn ? ' (acompte de 10 % en ligne)' : ''} ou par Wave, Orange Money, Free Money, Wizall</span>
                    </span>
                  </div>
                )}
                <p className="sh-muted mt-6 leading-relaxed">{selectedProduct.description || 'Aucune description disponible pour ce produit.'}</p>

                {selectedOptions.features.length > 0 && (
                  <dl className="sh-fill sh-r-md mt-6 grid grid-cols-2 gap-x-4 gap-y-3 p-4 text-sm">
                    {selectedOptions.features.map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="sh-muted text-xs font-semibold">{k}</dt>
                        <dd className="sh-ink font-bold [overflow-wrap:anywhere]">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                {(selectedOptions.sizes.length > 0 || selectedOptions.colors.length > 0) && (
                  <div className="mt-6 space-y-5">
                    {selectedOptions.sizes.length > 0 && (
                      <div>
                        <p className="mb-2.5 text-sm font-bold">{selectedOptions.legacyList ? 'Option' : 'Taille'}</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedOptions.sizes.map(s => (
                            <motion.button whileTap={{ scale: 0.92 }} key={s} onClick={() => setQuickViewSize(s)} aria-pressed={quickViewSize === s} className={`sh-r-sm min-w-12 px-4 py-2 text-sm font-bold transition-all ${quickViewSize === s ? 'theme-gradient' : 'sh-chip'}`}>
                              {s}
                            </motion.button>
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedOptions.colors.length > 0 && (
                      <div>
                        <p className="mb-2.5 text-sm font-bold">Couleur</p>
                        <div className="flex flex-wrap gap-2">
                          {selectedOptions.colors.map(c => (
                            <motion.button whileTap={{ scale: 0.92 }} key={c} onClick={() => setQuickViewColor(c)} aria-pressed={quickViewColor === c} className={`sh-r-sm inline-flex items-center gap-2 py-2 pl-2.5 pr-4 text-sm font-bold transition-all ${quickViewColor === c ? 'theme-gradient' : 'sh-chip'}`}>
                              <span className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: swatchOf(c) || 'conic-gradient(#ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444)' }} aria-hidden="true" />
                              {c}
                            </motion.button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-6 grid grid-cols-3 gap-2 text-center">
                  {[
                    { icon: Truck, t: 'Livraison rapide', s: 'Suivie en direct' },
                    { icon: Lock, t: 'Code PIN', s: 'Remis à vous seul' },
                    { icon: Smartphone, t: 'Paiement mobile', s: 'Ou à la livraison' },
                  ].map((b) => (
                    <span key={b.t} className="sh-fill sh-r-md flex flex-col items-center gap-1 px-1 py-3">
                      <span className="theme-soft theme-text flex h-10 w-10 items-center justify-center rounded-full"><b.icon className="h-5 w-5" /></span>
                      <span className="sh-ink mt-1 text-[11px] font-bold leading-tight">{b.t}</span>
                      <span className="sh-muted text-[10px] leading-tight">{b.s}</span>
                    </span>
                  ))}
                </div>

                {merchant?.phone_number && (
                  <a href={askOnWhatsApp(selectedProduct)} target="_blank" rel="noreferrer" className="sh-muted mt-4 inline-flex min-h-9 items-center gap-2 text-sm font-semibold hover:underline">
                    <WhatsApp className="h-4 w-4 text-[#25D366]" /> Une question sur ce produit ? Écrivez-nous
                  </a>
                )}

                <button onClick={() => { setSelectedProduct(null); setReviewData({...reviewData, product_id: selectedProduct.id}); setReviewModalOpen(true); }} className="sh-chip sh-r-md group mt-6 flex w-full items-center justify-between p-4 text-left">
                  <span className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><Star className="h-5 w-5 fill-amber-400" /></span>
                    <span>
                      <span className="sh-ink block text-sm font-bold">{productReviews.length} avis client{productReviews.length > 1 ? 's' : ''}</span>
                      <span className="sh-muted block text-xs">Lire les avis ou donner le vôtre</span>
                    </span>
                  </span>
                  <ChevronRight className="sh-faint h-5 w-5 transition-transform group-hover:translate-x-1" />
                </button>

                {similarProducts.length > 0 && (
                  <section className="mt-8" aria-label="Vous aimerez aussi">
                    <p className="mb-3 text-sm font-bold">Vous aimerez aussi</p>
                    <div className="scrollbar-hide -mx-6 flex gap-3 overflow-x-auto px-6 pb-1 md:-mx-8 md:px-8 lg:-mx-10 lg:px-10">
                      {similarProducts.map((p) => <MiniProduct key={p.id} product={p} onOpen={() => setSelectedProduct(p)} small />)}
                    </div>
                  </section>
                )}

                {/* Barre d'achat : reste visible en bas de la fiche */}
                <div className="sh-surface sh-line sticky bottom-0 z-10 -mx-6 mt-auto flex gap-2.5 border-t px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:-mx-8 md:gap-3 md:px-8 md:pb-6 md:pt-4 lg:-mx-10 lg:px-10">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={selectedOut}
                    onClick={() => addToCart(selectedProduct, quickViewSize, quickViewColor, { quantity: quickQty })}
                    className="theme-gradient theme-glow sh-r-md flex min-w-0 flex-1 items-center justify-center gap-2 py-4 font-bold disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <ShoppingBag className="h-5 w-5 shrink-0" /> <span className="truncate">{selectedOut ? 'Épuisé' : `Ajouter${quickQty > 1 ? ` ${quickQty}` : ''} · ${fmt(selectedProduct.price_fcfa * quickQty)} F`}</span>
                  </motion.button>
                  <FavoriteButton active={favorites.includes(selectedProduct.id)} onToggle={() => toggleFavorite(selectedProduct.id)} className="sh-border !h-14 !w-14 shrink-0 !rounded-2xl" />
                  <motion.button whileTap={{ scale: 0.9 }} onClick={() => shareProduct(selectedProduct)} className="sh-border sh-surface flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" aria-label="Partager ce produit">
                    <Share2 className="h-5 w-5" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AVIS */}
      <AnimatePresence>
        {reviewModalOpen && (
          <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" onClick={() => setReviewModalOpen(false)} />
            <motion.div initial={{ opacity: 0, y: 60, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 40 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} className="sh-surface sh-ink relative w-full max-w-md rounded-t-[var(--shop-r-lg)] p-7 shadow-2xl sm:rounded-[var(--shop-r-lg)]" role="dialog" aria-modal="true" aria-label="Avis clients">
              <motion.button whileHover={{ rotate: 90 }} onClick={() => setReviewModalOpen(false)} className="sh-fill absolute right-4 top-4 rounded-full p-2" aria-label="Fermer"><X className="h-4 w-4" /></motion.button>
              <div className="mb-6 flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-white shadow-lg shadow-amber-500/30"><Star className="h-6 w-6 fill-white" /></span>
                <h3 className="sh-display text-2xl">Avis clients</h3>
              </div>

              <form onSubmit={submitReview} className="sh-fill sh-r-md mb-6 p-5">
                <p className="sh-ink-2 mb-3 text-sm font-bold">Votre note</p>
                <div className="mb-4 flex gap-1.5">
                  {[1,2,3,4,5].map(star => (
                    <motion.button type="button" key={star} whileHover={{ scale: 1.2 }} whileTap={{ scale: 0.9 }} onClick={() => setReviewData({...reviewData, rating: star})} aria-label={`${star} étoile${star > 1 ? 's' : ''}`}>
                      <Star className={`h-9 w-9 transition-colors ${star <= reviewData.rating ? 'fill-amber-400 text-amber-400' : 'sh-faint'}`} />
                    </motion.button>
                  ))}
                </div>
                <label htmlFor="review-name" className="shop-label">Votre prénom <span className="sh-faint font-normal">(facultatif)</span></label>
                <input id="review-name" type="text" placeholder="Ex : Awa" maxLength={80} value={reviewData.customer_name} onChange={e => setReviewData({...reviewData, customer_name: e.target.value})} className="shop-input mb-3" />
                <label htmlFor="review-comment" className="shop-label">Votre avis</label>
                <textarea id="review-comment" placeholder="Qualité, livraison, accueil…" required minLength={3} maxLength={1000} value={reviewData.comment} onChange={e => setReviewData({...reviewData, comment: e.target.value})} className="shop-input mb-4 h-28 resize-none" />
                <motion.button whileTap={{ scale: 0.97 }} type="submit" disabled={reviewSubmitting} className="theme-gradient sh-r-md flex w-full items-center justify-center gap-2 py-3 font-bold disabled:opacity-50">
                  {reviewSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Envoyer
                </motion.button>
              </form>

              <div className="max-h-64 space-y-3 overflow-y-auto scrollbar-hide">
                {productReviews.length === 0 ? (
                  <p className="sh-muted py-4 text-center text-sm">Soyez le premier à donner votre avis !</p>
                ) : (
                  productReviews.map((rev, i) => (
                    <motion.div key={rev.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="sh-border sh-r-md flex gap-3 p-3">
                      <span className="theme-soft theme-text flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold">{(rev.customer_name || '?').charAt(0).toUpperCase()}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-sm font-bold">{rev.customer_name}</span>
                            {rev.verified && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                <CircleCheck className="h-3 w-3" /> Achat vérifié
                              </span>
                            )}
                          </span>
                          <div className="flex shrink-0">
                            {[...Array(5)].map((_, s) => <Star key={s} className={`h-3 w-3 ${s < rev.rating ? 'fill-amber-400 text-amber-400' : 'sh-faint'}`} />)}
                          </div>
                        </div>
                        <p className="sh-muted mt-0.5 text-sm">{rev.comment}</p>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BOUTON WHATSAPP FLOTTANT */}
      <AnimatePresence>
      {merchant?.phone_number && !footerInView && (
        <motion.a
          key="whatsapp-flottant"
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 380, damping: 24 }}
          whileHover={{ scale: 1.08 }}
          href={`https://wa.me/${whatsappNumber(merchant.phone_number)}`}
          target="_blank"
          rel="noreferrer"
          className="group fixed bottom-6 right-6 z-[45] hidden h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-green-600/30 md:flex"
          aria-label="Contacter le vendeur sur WhatsApp"
        >
          <img src="/logos/whatsapp.svg" alt="" className="h-6 w-6 brightness-0 invert md:h-7 md:w-7" />
          <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold opacity-0 transition-opacity group-hover:opacity-100 md:block">
            Besoin d'aide ?
          </span>
        </motion.a>
      )}
      </AnimatePresence>

      {/* NAVIGATION MOBILE */}
      <nav className="fixed inset-x-3 bottom-3 z-50 md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Navigation de la boutique">
        <div className="sh-header sh-r-lg flex items-end justify-around border px-2 pb-2 pt-2 shadow-[0_20px_40px_-12px_rgba(15,23,42,0.35)] backdrop-blur-xl">
          {[
            { id: 'home', label: 'Accueil', icon: House, onClick: goHome, active: activeTab === 'home' && !showFavoritesOnly },
            { id: 'fav', label: 'Favoris', icon: Heart, iconOn: HeartFill, onClick: toggleFavoritesView, active: activeTab === 'home' && showFavoritesOnly, badge: favorites.length },
            { id: 'cart' },
            { id: 'track', label: 'Suivi', icon: Package, onClick: () => openTab('order-tracking'), active: activeTab === 'order-tracking' },
            { id: 'profile', label: 'Boutique', icon: Store, onClick: () => openTab('profile'), active: activeTab === 'profile' },
          ].map((item) => item.id === 'cart' ? (
            <motion.button key="cart" data-cart-target whileTap={{ scale: 0.9 }} onClick={() => setIsCartOpen(true)} className="theme-gradient sh-ring-bg sh-r-md relative -mt-8 flex h-16 w-16 flex-col items-center justify-center" aria-label="Panier">
              <ShoppingBag className="h-6 w-6" />
              <span className="text-[11px] font-bold">Panier</span>
              {cartItemsCount > 0 && (
                <motion.span key={cartItemsCount} initial={{ scale: 1.8 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-extrabold text-white ring-2 ring-white">
                  {cartItemsCount}
                </motion.span>
              )}
            </motion.button>
          ) : (
            <button key={item.id} onClick={item.onClick} className="relative flex w-14 flex-col items-center gap-0.5 py-1" aria-current={item.active ? 'page' : undefined}>
              {item.active && <span className="theme-soft sh-r-sm absolute inset-0" />}
              <span className="relative">
                {React.createElement(item.active && item.iconOn ? item.iconOn : item.icon, { className: `h-5 w-5 ${item.active ? 'theme-text' : 'sh-muted'}` })}
                {item.badge > 0 && <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-rose-500" />}
              </span>
              <span className={`relative text-[11px] font-bold ${item.active ? 'sh-ink' : 'sh-muted'}`}>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
    </MotionConfig>
  );
}
