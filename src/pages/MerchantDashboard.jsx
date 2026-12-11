import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Package, ShoppingBag, Store, X, QrCode, Truck, Users, UserPlus, Trash2, BellRing, BellOff, Search,
  Settings, CreditCard, ShieldCheck, Bell, Crown, Sparkles, Boxes, CircleCheck, CircleX, TriangleAlert, Coins,
  ImageOff, Pencil, Layers, Phone, MapPin, Smartphone, Bike, Car, ChevronDown, MessageCircle, CalendarDays,
  Check, Copy, ExternalLink, IdCard, TrendingUp, Rocket, Zap, Gem, LoaderCircle, Eye, Palette, ImagePlus, Upload,
  Mail, Wallet, Globe, Save, Download, Banknote, HandCoins, LocateFixed, House, ArrowUpRight, LayoutGrid, Minus,
  Navigation, Megaphone, Motorcycle, Moped, Bicycle, HouseFill, ShoppingBagFill, PackageFill,
  TruckFill, UsersFill, SettingsFill, CreditCardFill, LayoutGridFill, PanelLeft, Flame, SlidersHorizontal, Share2,
  Star, Images,
} from '../components/dashboard/icons';
import DashboardSearch from '../components/dashboard/DashboardSearch';
import { categoryIconOf, productPhotos } from '../utils/productLook';
import { nearestCity } from '../components/admin/geo';
import { parseOrderAddress, orderMapsUrl } from '../utils/orderAddress';
import LogoutDialog from '../components/LogoutDialog';
import { showFarewell, markLoggedOut } from '../utils/farewell';
import { getCurrentPosition, googleMapsUrl } from '../utils/geolocation';
import { friendlyError } from '../utils/networkErrors';
import { uploadShopImage, savingsMessage, thumbUrl, fallbackToFull } from '../utils/imageUpload';
import ThemePicker from '../components/dashboard/ThemePicker';
import { getShopTheme, isThemeId, DEFAULT_THEME_ID, PENDING_THEME_KEY } from '../components/shop/themes';
import { QRCodeSVG } from 'qrcode.react';
import { SHOP_CATEGORIES, CATEGORY_GROUPS, CATEGORY_FEATURES } from '../utils/categories';
import { SOCIAL_NETWORKS, socialUrl } from '../utils/socialNetworks';
import SocialBadge from '../components/shop/SocialBadge';
import { motion, AnimatePresence } from 'framer-motion';
import Overview from '../components/dashboard/Overview';
import { PageHeader, HeaderMeter, PrimaryButton, StatPill, EmptyState, Modal, FilePreview, Toggle, SectionCard, LogoutButton, DashboardSkeleton, rise, INPUT, LABEL, EASE } from '../components/dashboard/ui';
import { NIGHT_CARD as CARD, NIGHT_CHIP } from '../components/night/theme';
import { ORDER_STATUSES, statusMeta, timeAgo, dayLabel } from '../components/dashboard/status';
import { fmt } from '../components/dashboard/analytics';
import { TagsInput } from '../components/dashboard/TagsInput';
import { WhatsAppSettingsCard, DirectoryToggle } from '../components/dashboard/SmartSettings';
import LocationAssist from '../components/dashboard/LocationAssist';
import { PLAN_FEATURES } from '../utils/plans';
import { BRAND } from '../utils/brand';
import { paymentLabel, isDeposit, depositAmount, awaitingPayment } from '../utils/payments';
import { cashToCollect } from '../utils/delivery';
import OrderTimeline from '../components/dashboard/OrderTimeline';
import { whatsappNumber } from '../utils/phone';
import { PAYOUT_PROVIDERS, parsePayoutProviders, serializePayoutProviders } from '../utils/payout';
import InstallAppButton from '../components/InstallApp';
import { useAppManifest } from '../utils/installPrompt';
import AiProductAssistant, { AiTeaser } from '../components/dashboard/AiProductAssistant';
import ProductPoster from '../components/dashboard/ProductPoster';
import PublishDialog, { VisibilityPicker, VisibilityBadge } from '../components/dashboard/PublishDialog';
import { productState, visibilityPayload, visibilityChoice, defaultSchedule, scheduleError, toLocalInput, formatSchedule } from '../utils/productVisibility';
import { celebrate, useSpotlight } from '../utils/motion';
import RollingNumber from '../components/motion/RollingNumber';
import Logo from '../components/brand/Logo';

const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, staggerChildren: 0.1 } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.2 } }
};


// Horloge (hors du rendu) : moment des changements faits depuis ce tableau de bord.
const timestamp = () => Date.now();
// Même livreur malgré les majuscules ou les espaces (« mamadou » = « Mamadou »).
const nameKey = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
const sameDriver = (a, b) => Boolean(nameKey(a)) && nameKey(a) === nameKey(b);

// Barre latérale repliable (tablette et ordinateur). Grand écran : elle pousse la page, et le choix
// (affichée ou masquée) est mémorisé. Tablette : masquée par défaut, elle s'ouvre par-dessus la page ;
// la barre d'onglets du bas (comme sur téléphone) reste affichée jusqu'à 1280 px.
const WIDE_QUERY = '(min-width: 1280px)';
const SIDE_BUTTON = 'flex w-full items-center gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 [@media(max-height:860px)]:py-2 text-left text-[14px] font-medium text-white/90 ring-1 ring-white/[0.12] transition-colors hover:bg-white/[0.08] hover:text-white';
const SIDEBAR_KEY = 'samaboutik_sidebar';
const isWideScreen = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.(WIDE_QUERY).matches);
const sidebarWanted = () => {
  try { return localStorage.getItem(SIDEBAR_KEY) !== 'closed'; } catch { return true; }
};
// Photos d'un produit : la principale + les autres vues (dos, côtés, détails), 8 au plus.
const MAX_PHOTOS = 8;
const photoKey = () => Math.random().toString(36).slice(2);

export default function MerchantDashboard() {
  const { user, merchant, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('analytics');

  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  // Après le premier chargement, les rafraîchissements (temps réel) gardent l'affichage en place.
  const [hasLoaded, setHasLoaded] = useState(false);

  // Modal State
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [newProduct, setNewProduct] = useState({ name: '', description: '', price_fcfa: '', stock: '', category: 'Vêtements', features: {}, tags: [], image: null, mainUrl: null, extra: [], visibility: 'published', publish_at: '' });
  const [uploading, setUploading] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  useAppManifest('/manifest-commercant.webmanifest'); // installée, l'application s'ouvre sur le tableau de bord
  useSpotlight(); // lueur qui suit la souris sur les cartes
  const [wideScreen, setWideScreen] = useState(isWideScreen);
  const [sidebarOpen, setSidebarOpen] = useState(() => isWideScreen() && sidebarWanted());
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE_QUERY);
    if (!mq) return undefined;
    // Rotation de la tablette, fenêtre agrandie ou réduite
    const onChange = (e) => { setWideScreen(e.matches); setSidebarOpen(e.matches && sidebarWanted()); };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  useEffect(() => {
    if (wideScreen || !sidebarOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wideScreen, sidebarOpen]);
  const toggleSidebar = () => {
    const next = !sidebarOpen;
    setSidebarOpen(next);
    if (wideScreen) {
      try { localStorage.setItem(SIDEBAR_KEY, next ? 'open' : 'closed'); } catch { /* mémoire du navigateur indisponible */ }
    }
  };
  const [showQRModal, setShowQRModal] = useState(false);

  // Team (Drivers) State
  const [team, setTeam] = useState([]);
  const [showDriverModal, setShowDriverModal] = useState(false);
  const [newDriver, setNewDriver] = useState({ full_name: '', phone_number: '', vehicle_type: 'Moto', cni_number: '' });
  const [selectedDriverForStats, setSelectedDriverForStats] = useState(null);

  // Audio Notifications & Settings
  const [soundEnabled, setSoundEnabled] = useState(false);
  // Temps réel des commandes : 'connecting' | 'live' | 'polling' (vérification toutes les 30 s), et réseau.
  const [liveStatus, setLiveStatus] = useState('connecting');
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  const [mobileSearch, setMobileSearch] = useState(false);
  const audioContextRef = useRef(null);

  // Réassort rapide : numéro du dernier clic par produit (les réponses peuvent arriver dans le désordre).
  const stockSeq = useRef({});
  // Commande dont le détail est déplié
  const [expandedOrder, setExpandedOrder] = useState(null);
  // Produit dont on crée l'affiche (statut WhatsApp, publication)
  const [posterProduct, setPosterProduct] = useState(null);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimer = useRef(null);
  const [toastMs, setToastMs] = useState(3000); // durée d'affichage (barre du temps restant)
  const showToast = (msg, ms = 3000) => {
    setToastMs(ms);
    setToastMessage(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), ms);
  };

  const playNotificationSound = () => {
    if (!soundEnabled || !audioContextRef.current) return;
    try {
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.log("Erreur audio", e);
    }
  };

  const fetchDataRef = useRef(() => {});
  const driverEventRef = useRef(() => {});
  const [timelineKey, setTimelineKey] = useState(0);

  // Commandes arrivées pendant que la page est ouverte (mises en lumière quelques secondes)
  const knownOrderIds = useRef(null);
  const [freshOrderIds, setFreshOrderIds] = useState([]);
  useEffect(() => {
    if (!hasLoaded) return undefined;
    const ids = orders.map((o) => o.id);
    if (knownOrderIds.current === null) {
      knownOrderIds.current = new Set(ids);
      return undefined;
    }
    const arrived = orders.filter((o) => !knownOrderIds.current.has(o.id));
    ids.forEach((id) => knownOrderIds.current.add(id));
    if (arrived.length === 0) return undefined;
    playNotificationSound();
    setFreshOrderIds((list) => [...list, ...arrived.map((o) => o.id)]);
    const first = arrived[0];
    showToast(arrived.length > 1
      ? `${arrived.length} nouvelles commandes !`
      : `Nouvelle commande : ${first.customer_name} · ${fmt(first.total_amount_fcfa)} F`, 6000);
    const timer = setTimeout(() => setFreshOrderIds((list) => list.filter((id) => !arrived.some((o) => o.id === id))), 6000);
    return () => clearTimeout(timer);
  }, [orders, hasLoaded]);

  // Search & Filters for Orders
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [visibilityFilter, setVisibilityFilter] = useState('ALL'); // 'ALL' | 'live' | 'draft' | 'scheduled'
  // Brouillons et publication programmée : disponibles une fois produits_brouillons.sql exécuté (colonne « visibility »).
  const [draftsSupported, setDraftsSupported] = useState(false);
  const [publishTarget, setPublishTarget] = useState(null);
  const [scheduleTouched, setScheduleTouched] = useState(false);
  // Position de la boutique (visible uniquement par le marchand et l'administrateur)
  const [shopLocation, setShopLocation] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locateIssue, setLocateIssue] = useState(null);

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

  // Settings State
  const [settingsForm, setSettingsForm] = useState({
    shop_name: '',
    phone_number: '',
    description: '',
    theme_color: '#059669',
    email: '',
    address: '',
    logo_url: '',
    logoFile: null,
    banner_url: '',
    bannerFile: null,
    layout_style: DEFAULT_THEME_ID,
    social: {}, // réseaux sociaux : { facebook, instagram, tiktok, snapchat, youtube, x, linkedin, telegram, website… }
    payout_providers: ['WAVE'],
    payout_phone_number: '',
    delivery_zones: [],
    isSaving: false
  });

  // Initialize Settings Form when merchant loads
  useEffect(() => {
    if (merchant) {
      setSettingsForm({
        shop_name: merchant.shop_name || '',
        phone_number: merchant.phone_number || '',
        description: merchant.description || '',
        theme_color: merchant.theme_color || '#ff6b00',
        email: merchant.email || '',
        address: merchant.address || '',
        logo_url: merchant.logo_url || '',
        logoFile: null,
        banner_url: merchant.banner_url || '',
        bannerFile: null,
        layout_style: getShopTheme(merchant.layout_style).id,
        social: { ...(merchant.social_links || {}) },
        payout_providers: parsePayoutProviders(merchant.payout_provider).length ? parsePayoutProviders(merchant.payout_provider) : ['WAVE'],
        payout_phone_number: merchant.payout_phone_number || '',
        delivery_zones: merchant.delivery_zones || DEFAULT_DELIVERY_ZONES,
        isSaving: false
      });

      // Thème choisi sur la page d'accueil avant l'inscription : appliqué une seule fois,
      // si la boutique n'a pas encore de thème.
      let pendingTheme = null;
      try { pendingTheme = localStorage.getItem(PENDING_THEME_KEY); } catch { /* stockage indisponible */ }
      if (pendingTheme) {
        try { localStorage.removeItem(PENDING_THEME_KEY); } catch { /* idem */ }
        if (isThemeId(pendingTheme) && !isThemeId(merchant.layout_style)) {
          const theme = getShopTheme(pendingTheme);
          supabase.from('merchants').update({ layout_style: theme.id, theme_color: theme.accent }).eq('id', merchant.id).then(({ error }) => {
            if (!error) setSettingsForm((prev) => ({ ...prev, layout_style: theme.id, theme_color: theme.accent }));
          });
        }
      }

      // Force Billing tab if expired
      if (merchant.subscription_status === 'expired') {
        setActiveTab('billing');
      }
    }
  }, [merchant]);

  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const handlePaySubscription = async (plan) => {
    setIsProcessingPayment(true);
    try {
      // VRAIE LOGIQUE PAYDUNYA (Activée !)
      const { data, error: invokeError } = await supabase.functions.invoke('paydunya-checkout', {
        body: { merchantId: user.id, email: user.email, shopName: merchant.shop_name, plan: plan }
      });

      if (invokeError) {
        throw invokeError;
      }

      if (!data.success) {
        throw new Error(data.error || "Erreur inconnue renvoyée par PayDunya");
      }

      if (data && data.invoice_url) {
        // Redirige vers la page sécurisée de PayDunya
        window.location.href = data.invoice_url;
      } else {
        alert("Erreur de communication avec PayDunya. Veuillez réessayer.");
      }
    } catch (err) {
      console.error("Erreur de paiement PayDunya:", err);
      alert(`Paiement impossible : ${friendlyError(err, 'impossible de contacter PayDunya. Réessayez.')}`);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  useEffect(() => {
    if (merchant) {
      const params = new URLSearchParams(window.location.search);
      const checkoutPlan = params.get('checkout');
      if (checkoutPlan === 'pro' || checkoutPlan === 'premium') {
        // Nettoyer l'URL
        window.history.replaceState({}, document.title, window.location.pathname);
        setActiveTab('billing');
        handlePaySubscription(checkoutPlan);
      }
    }
  }, [merchant]);


  const enableSound = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    audioContextRef.current.resume().then(() => {
      setSoundEnabled(true);
      playNotificationSound();
    });
  };

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    // Vérification du retour PayDunya
    const params = new URLSearchParams(window.location.search);
    let paymentPoll = null;
    if (params.get('payment') === 'success') {
      // L'abonnement est activé uniquement par le webhook PayDunya (côté serveur), jamais par le navigateur.
      // On attend ici que l'activation soit visible, puis on recharge le profil.
      const plan = params.get('plan') || 'pro';
      window.history.replaceState({}, document.title, window.location.pathname);
      fetchData();
      showToast('Paiement reçu ! Activation de votre forfait en cours…');
      let attempts = 0;
      paymentPoll = setInterval(async () => {
        attempts += 1;
        const { data } = await supabase.rpc('get_my_merchant');
        if (data?.subscription_status === 'active' && data?.subscription_plan === plan) {
          clearInterval(paymentPoll);
          window.location.reload(); // Pour recharger le contexte `merchant`
        } else if (attempts >= 10) {
          clearInterval(paymentPoll);
          showToast('Paiement en cours de validation. Actualisez la page dans quelques instants.');
        }
      }, 3000);
    } else {
      fetchData();
    }

    // Subscribe to real-time orders (l'état de la connexion s'affiche dans l'en-tête)
    const ordersSubscription = supabase.channel('custom-all-channel')
      // Le son et l'annonce « Nouvelle commande » viennent de l'arrivée de la commande dans la liste :
      // une commande payée en ligne n'y entre qu'une fois le paiement (ou l'acompte) confirmé.
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `merchant_id=eq.${user.id}` }, () => {
        fetchDataRef.current({ quiet: true });
      })
      // Problème signalé par un livreur (livraisons_suivi.sql) : alerte immédiate.
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'order_events', filter: `merchant_id=eq.${user.id}` }, (payload) => {
        driverEventRef.current(payload.new);
      })
      .subscribe((status) => {
        setLiveStatus(status === 'SUBSCRIBED' ? 'live' : status === 'CLOSED' ? 'connecting' : 'polling');
      });

    // Au cas où le temps réel ne passe pas (réseau, option non activée) : vérification toutes les 30 secondes.
    const ordersPoll = setInterval(() => {
      if (document.visibilityState === 'visible') fetchDataRef.current({ quiet: true });
    }, 30000);

    return () => {
      if (paymentPoll) clearInterval(paymentPoll);
      clearInterval(ordersPoll);
      supabase.removeChannel(ordersSubscription);
    };
  }, [user, navigate]);

  // Annonce les changements faits par les livreurs depuis le dernier chargement.
  const knownStatuses = useRef(null);
  const selfUpdates = useRef(new Map()); // commandes modifiées ici même (pas d'annonce en double)
  const announceDriverChanges = (list) => {
    const previous = knownStatuses.current;
    knownStatuses.current = new Map(list.map((o) => [o.id, { status: o.status, driver: o.driver_name }]));
    if (!previous) return;
    const messages = [];
    list.forEach((o) => {
      const before = previous.get(o.id);
      if (!before || before.status === o.status) return;
      if (timestamp() - (selfUpdates.current.get(o.id) || 0) < 15000) return;
      if (o.status === 'IN_TRANSIT' && o.driver_name) messages.push(`🛵 ${o.driver_name} a pris la course de ${o.customer_name}`);
      else if (o.status === 'DELIVERED') messages.push(`✅ Commande de ${o.customer_name} livrée${before.driver ? ` par ${before.driver}` : ''}`);
      else if (before.status === 'IN_TRANSIT' && o.status === 'PREPARING') messages.push(`↩️ La course de ${o.customer_name} est de nouveau disponible pour vos livreurs`);
    });
    if (messages.length) {
      playNotificationSound();
      showToast(messages.length > 1 ? `${messages[0]} (+${messages.length - 1})` : messages[0], 6000);
    }
  };

  const fetchData = async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    if (user) {
      // Les quatre lectures partent en même temps au lieu de s'attendre l'une l'autre.
      const [
        { data: prodData },
        { data: ordData },
        { data: teamData, error: teamError },
        { data: locationData },
      ] = await Promise.all([
        supabase.from('products').select('*').eq('merchant_id', user.id).order('created_at', { ascending: false }),
        supabase.from('orders').select('*').eq('merchant_id', user.id).order('created_at', { ascending: false }),
        supabase.from('drivers').select('*').eq('merchant_id', user.id).order('created_at', { ascending: false }),
        supabase.from('merchant_locations').select('*').eq('merchant_id', user.id).maybeSingle(),
      ]);

      if (prodData) setProducts(prodData);
      if (prodData?.length) setDraftsSupported('visibility' in prodData[0]);
      else if (prodData) {
        const { error: visibilityError } = await supabase.from('products').select('visibility').eq('merchant_id', user.id).limit(1);
        setDraftsSupported(!visibilityError);
      }
      // Commandes dont le paiement en ligne ou l'acompte n'est pas encore confirmé : pas encore à traiter.
      if (ordData) {
        const visible = ordData.filter((o) => !awaitingPayment(o));
        announceDriverChanges(visible);
        setOrders(visible);
        setTimelineKey((k) => k + 1);
      }
      if (teamData) setTeam(teamData);
      else if (teamError && teamError.code !== '42P01') console.error(teamError); // Ignore if table doesn't exist yet
      setShopLocation(locationData || null);
    }
    setLoading(false);
    setHasLoaded(true);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    // Réseaux sociaux : liens complets ou noms d'utilisateur ; un lien non reconnu n'est pas enregistré
    const badSocial = SOCIAL_NETWORKS.find((n) => String(settingsForm.social?.[n.key] || '').trim() && !socialUrl(n.key, settingsForm.social[n.key]));
    if (badSocial) {
      showToast(`Lien ${badSocial.label} non reconnu : collez l'adresse de votre page ou votre nom d'utilisateur.`);
      return;
    }
    setSettingsForm(prev => ({ ...prev, isSaving: true }));
    try {
      let finalLogoUrl = settingsForm.logo_url;
      let finalBannerUrl = settingsForm.banner_url;

      if (settingsForm.logoFile) {
        const logo = await uploadShopImage(user.id, settingsForm.logoFile, { prefix: 'logo_', maxSize: 512, keepTransparency: true });
        finalLogoUrl = logo.url;
      }

      if (settingsForm.bannerFile) {
        const banner = await uploadShopImage(user.id, settingsForm.bannerFile, { prefix: 'banner_', maxSize: 1920 });
        finalBannerUrl = banner.url;
      }

      const { error } = await supabase.from('merchants').update({
        shop_name: settingsForm.shop_name,
        phone_number: settingsForm.phone_number,
        description: settingsForm.description,
        theme_color: settingsForm.theme_color,
        email: settingsForm.email,
        address: settingsForm.address,
        logo_url: finalLogoUrl,
        banner_url: finalBannerUrl,
        layout_style: settingsForm.layout_style,
        payout_provider: serializePayoutProviders(settingsForm.payout_providers),
        payout_phone_number: settingsForm.payout_phone_number,
        social_links: Object.fromEntries(SOCIAL_NETWORKS
          .map((n) => [n.key, socialUrl(n.key, settingsForm.social?.[n.key])])
          .filter(([, url]) => url)),
        delivery_zones: settingsForm.delivery_zones
      }).eq('id', user.id);

      if (error) throw error;
      showToast("Paramètres enregistrés avec succès !");
    } catch (err) {
      console.error(err);
      showToast(friendlyError(err, "Erreur lors de l'enregistrement des paramètres."));
    }
    setSettingsForm(prev => ({ ...prev, isSaving: false }));
  };

  // Déconnexion : confirmation d'abord, puis écran d'au revoir pendant le retour à la page de connexion.
  const [logoutOpen, setLogoutOpen] = useState(false);
  const handleLogout = () => { setIsMobileMenuOpen(false); setLogoutOpen(true); };
  const confirmLogout = async ({ everywhere }) => {
    const name = merchant?.shop_name || '';
    showFarewell({ name });
    const { error } = await logout({ everywhere });
    markLoggedOut({ name, everywhere, partial: Boolean(error && everywhere) });
    navigate('/login', { replace: true });
  };

  // Photo principale : la première photo choisie. Les suivantes (si plusieurs sont choisies) vont dans « Autres vues ».
  const handleImageUpload = (e) => {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    setNewProduct((prev) => ({
      ...prev,
      image: files[0],
      extra: [...(prev.extra || []), ...files.slice(1).map((file) => ({ key: photoKey(), file }))].slice(0, MAX_PHOTOS - 1),
    }));
  };
  // Autres vues du produit : dos, côtés, détails…
  const addExtraPhotos = (e) => {
    const files = [...(e.target.files || [])].filter((f) => f.type.startsWith('image/'));
    e.target.value = '';
    if (!files.length) return;
    const room = MAX_PHOTOS - 1 - (newProduct.extra?.length || 0) + (newProduct.image || newProduct.mainUrl ? 0 : 1);
    if (files.length > room) showToast(`${MAX_PHOTOS} photos au plus par produit : les dernières n'ont pas été ajoutées`);
    setNewProduct((prev) => {
      const extra = [...(prev.extra || []), ...files.map((file) => ({ key: photoKey(), file }))];
      // Pas encore de photo principale : la première vue ajoutée le devient
      if (!prev.image && !prev.mainUrl) {
        const [first, ...rest] = extra;
        return first.file ? { ...prev, image: first.file, extra: rest.slice(0, MAX_PHOTOS - 1) } : { ...prev, mainUrl: first.url, extra: rest.slice(0, MAX_PHOTOS - 1) };
      }
      return { ...prev, extra: extra.slice(0, MAX_PHOTOS - 1) };
    });
  };
  const removeExtraPhoto = (key) => setNewProduct((prev) => ({ ...prev, extra: prev.extra.filter((ph) => ph.key !== key) }));
  // Une autre vue devient la photo principale ; l'ancienne principale prend sa place dans les vues.
  const makeMainPhoto = (key) => setNewProduct((prev) => {
    const chosen = prev.extra.find((ph) => ph.key === key);
    if (!chosen) return prev;
    const oldMain = prev.image ? { key: photoKey(), file: prev.image } : prev.mainUrl ? { key: photoKey(), url: prev.mainUrl } : null;
    return {
      ...prev,
      image: chosen.file || null,
      mainUrl: chosen.url || null,
      extra: prev.extra.map((ph) => (ph.key === key ? oldMain : ph)).filter(Boolean),
    };
  });

  const submitProduct = async (e) => {
    e.preventDefault();

    // VERIFICATION DES LIMITES (Seulement pour la création)
    if (!editingProductId && merchant?.subscription_plan === 'debutant' && products.length >= 10) {
      alert("Vous avez atteint la limite de 10 produits du forfait Débutant. Veuillez passer au forfait Pro ou Premium pour ajouter plus de produits.");
      setActiveTab('billing');
      setShowProductModal(false);
      return;
    }

    // Mise en ligne programmée : l'heure doit être à venir
    if (draftsSupported && newProduct.visibility === 'scheduled' && scheduleError(newProduct.publish_at)) {
      setScheduleTouched(true);
      return;
    }

    setUploading(true);
    try {
      // Photos : la principale et les autres vues (dos, côtés, détails), envoyées en même temps
      const extra = newProduct.extra || [];
      const photoOptions = { maxSize: 1400, thumbSize: 480 };
      const [mainUpload, ...extraUploads] = await Promise.all([
        newProduct.image ? uploadShopImage(user.id, newProduct.image, photoOptions) : null,
        ...extra.map((ph) => (ph.file ? uploadShopImage(user.id, ph.file, photoOptions) : null)),
      ]);
      const uploads = [mainUpload, ...extraUploads].filter(Boolean);
      if (uploads.length) {
        const saved = savingsMessage({ before: uploads.reduce((n, u) => n + u.before, 0), after: uploads.reduce((n, u) => n + u.after, 0) });
        if (saved) showToast(uploads.length > 1 ? saved.replace('Photo allégée', `${uploads.length} photos allégées`) : saved);
      }
      const image_url = mainUpload?.url || newProduct.mainUrl || null;
      const images = extra.map((ph, i) => ph.url || extraUploads[i]?.url).filter(Boolean);

      let variantsArray = null;
      if (newProduct.features && Object.keys(newProduct.features).length > 0) {
        variantsArray = Object.entries(newProduct.features)
          .filter(([_, val]) => val && val.trim() !== '')
          .map(([key, val]) => `${key}: ${val.trim()}`);
        if (variantsArray.length === 0) variantsArray = null;
      }

      const productData = {
        name: newProduct.name,
        description: newProduct.description,
        price_fcfa: parseInt(newProduct.price_fcfa),
        stock: parseInt(newProduct.stock),
        category: newProduct.category || null,
        variants: variantsArray,
      };
      // Mots-clés (colonne ajoutée par new_features.sql) : envoyés seulement s'il y en a.
      if (newProduct.tags?.length || products.find((p) => p.id === editingProductId)?.tags?.length) {
        productData.tags = newProduct.tags || [];
      }

      if (image_url) {
        productData.image_url = image_url;
      }
      const previous = products.find((p) => p.id === editingProductId);
      // Autres vues : envoyées s'il y en a, ou pour retirer celles d'avant
      if (images.length || previous?.images?.length) productData.images = images;
      if (draftsSupported) Object.assign(productData, visibilityPayload(newProduct.visibility || 'published', newProduct.publish_at, previous));

      let saved = null;
      if (editingProductId) {
        const { data, error } = await supabase.from('products').update(productData).eq('id', editingProductId).select().single();
        if (error) throw error;
        saved = data;
      } else {
        const { data, error } = await supabase.from('products').insert([{
          merchant_id: user.id,
          ...productData
        }]).select().single();
        if (error) throw error;
        saved = data;
      }
      // Affiché tout de suite dans la liste (la base a renvoyé le produit enregistré)
      if (saved) setProducts((list) => [saved, ...list.filter((p) => p.id !== saved.id)].sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0)));

      const savedAs = draftsSupported ? newProduct.visibility : 'published';
      showToast(savedAs === 'draft'
        ? 'Brouillon enregistré : invisible pour vos clients'
        : savedAs === 'scheduled'
          ? `Mise en ligne programmée le ${formatSchedule(newProduct.publish_at)}`
          : editingProductId ? 'Produit enregistré' : 'Produit publié sur votre vitrine');
      setScheduleTouched(false);
      setShowProductModal(false);
      setEditingProductId(null);
      setNewProduct({ name: '', description: '', price_fcfa: '', stock: '', category: 'Vêtements', features: {}, tags: [], image: null, mainUrl: null, extra: [], visibility: 'published', publish_at: '' });
      fetchData();
    } catch (error) {
      alert(friendlyError(error, "Le produit n'a pas pu être enregistré. Réessayez."));
    } finally {
      setUploading(false);
    }
  };

  const saveVisibility = async (product, payload) => {
    const { error } = await supabase.from('products').update(payload).eq('id', product.id);
    if (error) {
      showToast(friendlyError(error, "La visibilité du produit n'a pas pu être changée."));
      return false;
    }
    setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, ...payload } : p)));
    showToast(payload.visibility === 'published'
      ? `« ${product.name} » est en ligne`
      : payload.visibility === 'scheduled'
        ? `« ${product.name} » sera en ligne le ${formatSchedule(payload.publish_at)}`
        : `« ${product.name} » est passé en brouillon`);
    return true;
  };

  const publishReadyDrafts = async (ready) => {
    if (!ready.length) return;
    if (!window.confirm(`Publier ${ready.length > 1 ? `ces ${ready.length} brouillons` : 'ce brouillon'} maintenant ? Ils seront visibles par vos clients.`)) return;
    const payload = { visibility: 'published', publish_at: null, published_at: new Date().toISOString() };
    const ids = new Set(ready.map((p) => p.id));
    const { error } = await supabase.from('products').update(payload).in('id', [...ids]);
    if (error) {
      showToast(friendlyError(error, "Les produits n'ont pas pu être publiés."));
      return;
    }
    setProducts((list) => list.map((p) => (ids.has(p.id) ? { ...p, ...payload } : p)));
    showToast(ready.length > 1 ? `${ready.length} produits publiés sur votre vitrine` : 'Produit publié sur votre vitrine');
  };

  const deleteProduct = async (id) => {
    if (!window.confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) return;
    const before = products;
    setProducts((list) => list.filter((p) => p.id !== id)); // retiré tout de suite
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      showToast('Produit supprimé');
    } catch (err) {
      setProducts(before);
      alert(friendlyError(err, "Le produit n'a pas pu être supprimé. Réessayez."));
    }
  };

  const submitDriver = async (e) => {
    e.preventDefault();
    if (!newDriver.full_name) return;

    // VERIFICATION DES LIMITES
    if (merchant?.subscription_plan === 'debutant' && team.length >= 1) {
      alert("Le forfait Débutant est limité à 1 livreur. Passez au forfait Pro ou Premium pour agrandir votre équipe.");
      setActiveTab('billing');
      setShowDriverModal(false);
      return;
    }
    if (merchant?.subscription_plan === 'pro' && team.length >= 5) {
      alert("Le forfait Pro est limité à 5 livreurs. Passez au forfait Premium pour une équipe illimitée.");
      setActiveTab('billing');
      setShowDriverModal(false);
      return;
    }

    try {
      const { data: added, error } = await supabase.from('drivers').insert([{
        merchant_id: user.id,
        full_name: newDriver.full_name,
        phone_number: newDriver.phone_number,
        vehicle_type: newDriver.vehicle_type,
        cni_number: newDriver.cni_number
      }]).select().single();
      if (error) throw error;
      setShowDriverModal(false);
      setNewDriver({ full_name: '', phone_number: '', vehicle_type: 'Moto', cni_number: '' });
      if (added) setTeam((list) => [added, ...list.filter((d) => d.id !== added.id)]);
      else fetchData();
    } catch (err) {
      alert(friendlyError(err, "Le livreur n'a pas pu être ajouté. Réessayez."));
    }
  };

  const deleteDriver = async (id) => {
    if (!window.confirm("Supprimer ce livreur ?")) return;
    const before = team;
    setTeam((list) => list.filter((d) => d.id !== id)); // retiré tout de suite
    try {
      const { error } = await supabase.from('drivers').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      setTeam(before);
      alert(friendlyError(err, "Le livreur n'a pas pu être supprimé. Réessayez."));
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    const order = orders.find((o) => o.id === orderId);
    if (order && order.status !== newStatus) {
      const paidOnline = order.payment_status === 'PAID' ? order.total_amount_fcfa : order.payment_status === 'DEPOSIT_PAID' ? depositAmount(order) : 0;
      let question = null;
      if (newStatus === 'CANCELLED') {
        question = `Annuler la commande de ${order.customer_name} ?\n\nLe client sera prévenu et le stock sera rendu.`
          + (paidOnline ? `\n\n⚠️ Le client a déjà payé ${fmt(paidOnline)} F en ligne : pensez à le rembourser.` : '');
      } else if (newStatus === 'DELIVERED') {
        const cash = cashToCollect(order);
        question = `Marquer la commande de ${order.customer_name} comme livrée, sans le code secret du client ?\n\nConfirmez que le client a bien reçu son colis${cash ? ` et payé ${fmt(cash)} F` : ''}.`;
      } else if (order.status === 'IN_TRANSIT' && order.driver_name && ['PENDING', 'PREPARING'].includes(newStatus)) {
        question = `${order.driver_name} est en train de livrer cette commande.\n\nLa retirer à ce livreur et la remettre « ${statusMeta(newStatus).label} » ?`;
      } else if (newStatus === 'IN_TRANSIT' && !order.driver_name) {
        question = 'Passer cette commande « En livraison » sans livreur ?\n\nVous la livrerez vous-même, puis vous la marquerez « Livrée » ici. Vos livreurs ne la verront plus.';
      }
      if (question && !window.confirm(question)) return false;
    }
    selfUpdates.current.set(orderId, timestamp());
    // Affiché tout de suite ; la base confirme ensuite (sinon, retour à l'état précédent).
    const before = orders.find((o) => o.id === orderId);
    const local = { status: newStatus, ...(newStatus === 'DELIVERED' && !before?.delivered_at ? { delivered_at: new Date().toISOString() } : {}) };
    setOrders((list) => list.map((o) => (o.id === orderId ? { ...o, ...local } : o)));
    const { error } = await supabase.from('orders').update({ status: newStatus }).eq('id', orderId);
    if (error) {
      if (before) setOrders((list) => list.map((o) => (o.id === orderId ? before : o)));
      alert(friendlyError(error, "Le statut n'a pas pu être mis à jour. Réessayez."));
      return false;
    }
    fetchData(); // en arrière-plan : livreur, montants et notifications à jour
    return true;
  };

  // Les abonnements (temps réel, vérification régulière) appellent toujours la version à jour de ces fonctions.
  useEffect(() => {
    fetchDataRef.current = fetchData;
    driverEventRef.current = (event) => {
      if (event?.kind !== 'driver_issue') return;
      const order = orders.find((o) => o.id === event.order_id);
      playNotificationSound();
      showToast(`⚠️ ${event.actor_name}${order ? ` (commande de ${order.customer_name})` : ''} : ${event.message}`, 9000);
      setTimelineKey((k) => k + 1);
    };
  });

  // « Accepter la commande » : pluie de confettis depuis le bouton, puis message de confirmation.
  const acceptOrder = async (order, button) => {
    if (await updateOrderStatus(order.id, 'PREPARING')) {
      celebrate(button);
      showToast(`Commande de ${order.customer_name} acceptée : à préparer.`);
    }
  };

  const generateWhatsAppMessage = (order) => {
    let statusText = "";
    switch(order.status) {
      case 'PREPARING': statusText = "est en cours de préparation"; break;
      case 'IN_TRANSIT': statusText = "est en route vers vous (préparez votre PIN)"; break;
      case 'DELIVERED': statusText = "a été livrée avec succès"; break;
      case 'CANCELLED': statusText = "a été annulée"; break;
      default: statusText = "a bien été enregistrée"; break;
    }

    const shopUrl = `${window.location.origin}/boutique/${encodeURIComponent(merchant?.shop_name || '')}`;

    const text = `Bonjour ${order.customer_name},

📦 Votre commande N° ${order.id.slice(0,6).toUpperCase()} chez *${merchant?.shop_name}* ${statusText}.

💳 Total: ${order.total_amount_fcfa.toLocaleString('fr-FR')} FCFA${isDeposit(order) ? ` (acompte de ${depositAmount(order).toLocaleString('fr-FR')} FCFA payé, reste ${cashToCollect(order).toLocaleString('fr-FR')} FCFA à la livraison)` : ''}
📍 Suivez votre commande en direct ici : ${shopUrl}

Merci de votre confiance ! 🙏`;
    return `https://wa.me/${order.customer_phone.replace(/\+/g,'')}?text=${encodeURIComponent(text)}`;
  };

  const getShopUrl = () => {
    return `${window.location.origin}/boutique/${encodeURIComponent(merchant?.shop_name || '')}`;
  };

  const getDriverUrl = () => {
    return `${window.location.origin}/livreur/${encodeURIComponent(merchant?.shop_name || '')}`;
  };

  const handleDriverLinkCopy = async () => {
    try {
      await navigator.clipboard.writeText(getDriverUrl());
      showToast('Lien livreur copié : envoyez-le à vos livreurs.');
    } catch {
      window.prompt('Copiez ce lien et envoyez-le à vos livreurs :', getDriverUrl());
    }
  };

  // Partage de la vitrine : menu de partage du téléphone (WhatsApp, statut, SMS…), sinon WhatsApp.
  const shareShop = async () => {
    const url = getShopUrl();
    const text = `Découvrez ma boutique ${merchant?.shop_name || ''} : commandez en ligne, payez à la livraison, par Wave, Orange Money, Free Money ou Wizall.`;
    if (navigator.share) {
      try { await navigator.share({ title: merchant?.shop_name, text, url }); } catch { /* partage annulé */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener,noreferrer');
  };

  // Réassort rapide (+1 / −1) sans ouvrir la fiche produit. La base applique un changement relatif
  // (adjust_product_stock) : une vente passée au même moment n'est pas écrasée.
  const adjustStock = async (product, delta) => {
    const seq = (stockSeq.current[product.id] || 0) + 1;
    stockSeq.current[product.id] = seq;
    const nextLocal = (stock) => (delta > 0 ? stock + delta : Math.max(stock + delta, Math.min(stock, 0)));
    setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, stock: nextLocal(p.stock) } : p)));

    let { data, error } = await supabase.rpc('adjust_product_stock', { p_product_id: product.id, p_delta: delta });
    if (error?.code === 'PGRST202') {
      // Fonction absente tant que stock_et_annuaire.sql n'est pas exécuté : mise à jour directe.
      data = nextLocal(product.stock);
      ({ error } = await supabase.from('products').update({ stock: data }).eq('id', product.id));
    }
    if (stockSeq.current[product.id] !== seq) return; // un clic plus récent fera foi
    if (error) {
      showToast("Le stock n'a pas pu être modifié. Réessayez.");
      fetchData();
      return;
    }
    if (typeof data === 'number') setProducts((list) => list.map((p) => (p.id === product.id ? { ...p, stock: data } : p)));
  };

  const today = new Date().toDateString();
  const deliveredToday = orders.filter(o => o.status === 'DELIVERED' && new Date(o.delivered_at || o.created_at).toDateString() === today);

  let totalEnbaisse = 0;
  let partLivreur = 0;
  let partMarchand = 0;

  deliveredToday.forEach(order => {
    totalEnbaisse += order.total_amount_fcfa;
    const cartTotal = order.cart_items?.reduce((acc, item) => acc + (item.price * item.quantity), 0) || 0;
    const deliveryFee = order.total_amount_fcfa - cartTotal;

    if (order.driver_name) {
      partMarchand += cartTotal;
      partLivreur += deliveryFee;
    } else {
      // Merchant managed it themselves, they get everything
      partMarchand += order.total_amount_fcfa;
    }
  });

  const driverBalances = team.map(driver => {
    let dEnbaisse = 0;
    let dPartLivreur = 0;
    let aReverser = 0;
    let count = 0;

    deliveredToday.forEach(order => {
      if (sameDriver(order.driver_name, driver.full_name)) {
        count++;
        const cartTotal = order.cart_items?.reduce((acc, item) => acc + (item.price * item.quantity), 0) || 0;
        const deliveryFee = order.total_amount_fcfa - cartTotal;
        const collectedCash = cashToCollect(order);

        dEnbaisse += collectedCash;
        dPartLivreur += deliveryFee;
        aReverser += (collectedCash - deliveryFee);
      }
    });

    return { ...driver, dEnbaisse, dPartLivreur, aReverser, count };
  });

  const stats = {
    revenue: orders.filter(o => o.status === 'DELIVERED').reduce((acc, o) => acc + o.total_amount_fcfa, 0),
    pending: orders.filter(o => o.status === 'PENDING').length,
    totalProducts: products.length
  };

  // --- Aides d'affichage des onglets ---
  // Enregistre une position (GPS ou saisie à la main). Renvoie true si c'est fait.
  const saveShopLocation = async (position) => {
    const accuracy = position.accuracy ? Math.round(position.accuracy) : null;
    const { error } = await supabase.rpc('set_merchant_location', {
      p_latitude: position.lat,
      p_longitude: position.lng,
      p_accuracy_m: accuracy,
    });
    if (error) {
      showToast(friendlyError(error, "Impossible d'enregistrer la position."));
      return false;
    }
    setShopLocation((prev) => ({ ...prev, latitude: position.lat, longitude: position.lng, accuracy_m: accuracy, updated_at: new Date().toISOString() }));
    setLocateIssue(null);
    showToast('Position de la boutique enregistrée !');
    return true;
  };

  const updateShopLocation = async () => {
    setLocating(true);
    setLocateIssue(null);
    try {
      await saveShopLocation(await getCurrentPosition());
    } catch (err) {
      setLocateIssue(err.reason || 'unavailable');
      showToast(err.reason === 'denied'
        ? 'Localisation bloquée : suivez les étapes affichées sous le bouton.'
        : err.message || 'Impossible de trouver votre position.');
    } finally {
      setLocating(false);
    }
  };

  const openNewProduct = () => {
    setEditingProductId(null);
    setNewProduct({ name: '', description: '', price_fcfa: '', stock: '', category: 'Vêtements', features: {}, tags: [], image: null, mainUrl: null, extra: [], visibility: 'published', publish_at: '' });
    setShowProductModal(true);
  };

  const openEditProduct = (p) => {
    setEditingProductId(p.id);
    const existingFeatures = {};
    if (Array.isArray(p.variants)) {
      // Format actuel : ["Taille: M", "Couleur: Bleu"]
      p.variants.forEach(v => {
        if (typeof v === 'string' && v.includes(':')) {
          const parts = v.split(':');
          existingFeatures[parts[0].trim()] = parts.slice(1).join(':').trim();
        }
      });
    } else if (p.variants && typeof p.variants === 'object') {
      // Ancien format (add_advanced_features.sql) : { sizes: [...], colors: [...] }
      if (p.variants.sizes?.length) existingFeatures.Taille = p.variants.sizes.join(', ');
      if (p.variants.colors?.length) existingFeatures.Couleur = p.variants.colors.join(', ');
    }
    setNewProduct({
      name: p.name,
      description: p.description,
      price_fcfa: p.price_fcfa,
      stock: p.stock,
      category: p.category || 'Vêtements',
      features: existingFeatures,
      tags: Array.isArray(p.tags) ? p.tags : [],
      image: null,
      mainUrl: p.image_url || null,
      extra: productPhotos(p).filter((url) => url !== p.image_url).slice(0, MAX_PHOTOS - 1).map((url) => ({ key: photoKey(), url })),
      visibility: visibilityChoice(p),
      publish_at: p.visibility === 'scheduled' && p.publish_at ? toLocalInput(p.publish_at) : '',
    });
    setScheduleTouched(false);
    setShowProductModal(true);
  };

  const productStats = {
    inStock: products.filter((p) => p.stock > 5).length,
    low: products.filter((p) => p.stock > 0 && p.stock <= 5).length,
    out: products.filter((p) => p.stock <= 0).length,
    value: products.reduce((acc, p) => acc + (p.price_fcfa || 0) * Math.max(0, p.stock || 0), 0),
  };
  // Jauge de stock des cartes : relative au produit le mieux fourni (au moins 10 pièces).
  const stockScale = Math.max(10, ...products.map((p) => Number(p.stock) || 0));

  const visibleProducts = products.filter((p) => {
    const matchesSearch = `${p.name} ${p.category || ''}`.toLowerCase().includes(productSearch.toLowerCase());
    const matchesStock = productFilter === 'ALL'
      || (productFilter === 'IN_STOCK' && p.stock > 5)
      || (productFilter === 'LOW' && p.stock > 0 && p.stock <= 5)
      || (productFilter === 'OUT' && p.stock <= 0);
    const matchesVisibility = visibilityFilter === 'ALL' || productState(p) === visibilityFilter;
    return matchesSearch && matchesStock && matchesVisibility;
  });
  const visibilityCounts = products.reduce((acc, p) => ({ ...acc, [productState(p)]: (acc[productState(p)] || 0) + 1 }), { live: 0, draft: 0, scheduled: 0 });
  const draftProducts = products.filter((p) => productState(p) === 'draft');
  const readyDrafts = draftProducts.filter((p) => p.image_url && Number(p.price_fcfa) > 0);

  const orderQuery = searchQuery.trim().toLowerCase();
  const filteredOrders = orders.filter(o =>
    (statusFilter === 'ALL' || o.status === statusFilter) &&
    ((o.customer_name || '').toLowerCase().includes(orderQuery) ||
     (o.customer_phone || '').replace(/\s/g, '').includes(orderQuery.replace(/\s/g, '')) ||
     (orderQuery.replace('#', '').length >= 3 && o.id.toLowerCase().startsWith(orderQuery.replace('#', ''))))
  );
  // Commandes regroupées par jour (la liste arrive déjà triée de la plus récente à la plus ancienne).
  const orderGroups = filteredOrders.reduce((groups, o) => {
    const label = dayLabel(o.created_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.orders.push(o);
    else groups.push({ label, orders: [o] });
    return groups;
  }, []);

  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');

  const getDriverDayStats = (driver) => {
    // Livrées aujourd'hui (date de livraison, pas de commande), comme sur la carte du livreur.
    const driverDeliveries = deliveredToday.filter((o) => sameDriver(o.driver_name, driver.full_name));

    let dTotalEnbaisse = 0;
    let dPartLivreur = 0;
    let aReverser = 0;

    driverDeliveries.forEach(order => {
      const cartTotal = order.cart_items?.reduce((acc, item) => acc + (item.price * item.quantity), 0) || 0;
      const deliveryFee = order.total_amount_fcfa - cartTotal;
      const collectedCash = cashToCollect(order);

      dTotalEnbaisse += collectedCash;
      dPartLivreur += deliveryFee;
      aReverser += (collectedCash - deliveryFee);
    });

    return { driverDeliveries, dTotalEnbaisse, dPartLivreur, aReverser };
  };
  const driverDayStats = selectedDriverForStats ? getDriverDayStats(selectedDriverForStats) : null;

  const vehicleIcon = (type) => ({ moto: Motorcycle, scooter: Moped, 'vélo': Bicycle, velo: Bicycle, voiture: Car, autre: Truck }[String(type || '').toLowerCase()] || Bike);

  const copyShopLink = () => {
    navigator.clipboard.writeText(getShopUrl());
    showToast('Lien de la vitrine copié !');
  };

  const downloadQR = () => {
    const svg = document.getElementById('shop-qr');
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `qr-${merchant?.shop_name || 'boutique'}.svg`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const PLAN_LABELS = { debutant: 'Débutant', pro: 'Pro', premium: 'Premium' };
  const planId = merchant?.subscription_plan || 'debutant';

  const NAV_SECTIONS = [
    {
      title: 'Au quotidien',
      items: [
        { id: 'analytics', label: 'Accueil', crumb: 'Tableau de bord', icon: House, iconOn: HouseFill },
        { id: 'orders', label: 'Commandes', icon: ShoppingBag, iconOn: ShoppingBagFill, badge: stats.pending },
        { id: 'products', label: 'Produits', crumb: 'Catalogue produits', icon: Package, iconOn: PackageFill },
        { id: 'drivers', label: 'Livraisons', icon: Truck, iconOn: TruckFill },
        { id: 'team', label: 'Équipe', icon: Users, iconOn: UsersFill },
      ],
    },
    {
      title: 'Boutique',
      items: [
        { id: 'settings', label: 'Paramètres', icon: Settings, iconOn: SettingsFill },
        { id: 'billing', label: 'Facturation', icon: CreditCard, iconOn: CreditCardFill },
      ],
    },
  ];
  const currentNav = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.id === activeTab);
  // Ligne « date · ville » de l'en-tête (ville la plus proche de la position enregistrée de la boutique).
  const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const shopCity = shopLocation?.latitude != null ? nearestCity(shopLocation.latitude, shopLocation.longitude) : null;
  const placeLabel = shopCity && shopCity !== 'Autre zone' ? `${shopCity}, Sénégal` : shopCity ? 'Sénégal' : null;
  const liveLook = !online
    ? { dot: 'bg-rose-400', text: 'text-rose-300', ring: 'border-rose-400/30 bg-rose-400/10', title: 'Hors ligne', detail: 'Pas de connexion' }
    : liveStatus === 'live'
      ? { dot: 'bg-emerald-400', text: 'text-emerald-300', ring: 'border-emerald-400/30 bg-emerald-400/[0.08]', title: 'Temps réel', detail: 'Connecté', ping: true }
      : liveStatus === 'polling'
        ? { dot: 'bg-amber-300', text: 'text-amber-200', ring: 'border-amber-300/30 bg-amber-300/[0.08]', title: 'Mise à jour', detail: 'Toutes les 30 s' }
        : { dot: 'bg-white/50', text: 'text-white/70', ring: 'border-white/10 bg-white/[0.05]', title: 'Temps réel', detail: 'Connexion…' };
  // Recherche de l'en-tête : ouvre la commande ou le produit choisi.
  const pickSearchOrder = (order) => {
    setStatusFilter('ALL');
    setSearchQuery(`#${String(order.id).slice(0, 8)}`);
    setExpandedOrder(order.id);
    openTab('orders');
  };
  const pickSearchProduct = (product) => {
    setProductFilter('ALL');
    setVisibilityFilter('ALL');
    setProductSearch(product.name);
    openTab('products');
  };
  const searchAll = (query, kind) => {
    if (kind === 'products') {
      setProductFilter('ALL');
      setVisibilityFilter('ALL');
      setProductSearch(query);
      openTab('products');
    } else {
      setStatusFilter('ALL');
      setSearchQuery(query);
      openTab('orders');
    }
  };
  const searchProps = { orders, products, onPickOrder: pickSearchOrder, onPickProduct: pickSearchProduct, onSeeAll: searchAll };
  // Téléphone : 4 onglets principaux en bas de l'écran, le reste dans « Plus ».
  const MOBILE_TABS = [
    { id: 'analytics', label: 'Accueil', icon: House, iconOn: HouseFill },
    { id: 'orders', label: 'Commandes', icon: ShoppingBag, iconOn: ShoppingBagFill, badge: stats.pending },
    { id: 'products', label: 'Produits', icon: Package, iconOn: PackageFill },
    { id: 'drivers', label: 'Livraisons', icon: Truck, iconOn: TruckFill },
    { id: 'more', label: 'Plus', icon: LayoutGrid, iconOn: LayoutGridFill },
  ];
  const inMoreTabs = ['team', 'settings', 'billing'].includes(activeTab);

  // Ouvre un onglet, éventuellement filtré (ex. commandes « À traiter », produits en rupture).
  const openTab = (id, { status, productFilter: filter } = {}) => {
    if (status) setStatusFilter(status);
    if (filter) setProductFilter(filter);
    setActiveTab(id);
    setIsMobileMenuOpen(false);
    if (!wideScreen) setSidebarOpen(false); // tablette : le menu se referme après un choix
    window.scrollTo(0, 0);
  };

  if (!merchant) return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#07061a]">
      <div className="mb-4 h-10 w-10 animate-spin rounded-full border-[3px] border-brand-600/20 border-t-brand-600"></div>
      <p className="font-medium text-white/55">Chargement du tableau de bord…</p>
    </div>
  );

  const shopInitial = merchant.shop_name?.charAt(0).toUpperCase() || 'M';
  const shopAvatar = (size) => (merchant.logo_url ? (
    <img src={merchant.logo_url} alt="" className={`${size} shrink-0 rounded-full bg-white object-contain p-0.5 ring-1 ring-white/10`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-[#8a7cf1]/20 font-bold text-[#d9d3ff]`}>{shopInitial}</span>
  ));
  const planChip = (
    <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${planId === 'debutant' ? 'bg-white/[0.07] text-white/65' : 'bg-amber-400/15 text-amber-200'}`}>
      {planId !== 'debutant' && <Crown className="h-3 w-3" />} Forfait {PLAN_LABELS[planId] || planId}
    </span>
  );
  const toggleSound = soundEnabled ? () => setSoundEnabled(false) : enableSound;

  // Barre latérale (ordinateur et tablette), style « nuit de Dakar ». Tout défile d'un bloc si l'écran
  // est petit : le menu n'est jamais écrasé dans une petite zone.
  const sidebar = (
    <div className="relative isolate flex h-full flex-col overflow-y-auto overscroll-contain bg-[#0c0a24] text-white [scrollbar-width:thin]">
      {/* Lumières et grain */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-600/35 blur-[80px]" />
        <div className="absolute -bottom-28 -right-20 h-64 w-64 rounded-full bg-amber-400/10 blur-[80px]" />
        <div className="hero-grain absolute inset-0 opacity-[0.06] mix-blend-overlay" />
      </div>

      {/* Marque */}
      <div className="flex items-center gap-2.5 pb-4 pl-5 pr-3 pt-5">
        <Logo variant="dark" markClassName="h-9 w-9" textClassName="text-lg" />
        <button
          type="button"
          onClick={toggleSidebar}
          className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Masquer le menu"
          title="Masquer le menu"
        >
          <PanelLeft className="h-[18px] w-[18px]" />
        </button>
      </div>

      {/* Boutique : carte bordée d'or, forfait et passage au Pro */}
      <div className="mx-3 rounded-2xl bg-[linear-gradient(135deg,rgba(246,199,104,0.55),rgba(246,199,104,0.08)_45%,rgba(138,124,241,0.35))] p-px shadow-[0_0_30px_-14px_rgba(246,199,104,0.6)]">
        <div className="flex items-center gap-3 rounded-[calc(1rem-1px)] bg-[#141137]/95 p-2.5 backdrop-blur">
          {shopAvatar('h-11 w-11 text-base')}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight text-white">{merchant.shop_name}</p>
            <p className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold ${planId === 'debutant' ? 'text-white/50' : 'text-[#f6c768]'}`}>
              {planId !== 'debutant' && <Crown className="h-3 w-3" />} Forfait {PLAN_LABELS[planId] || planId}
            </p>
            {planId === 'debutant' && (
              <button type="button" onClick={() => openTab('billing')} className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#f6c768] transition-colors hover:text-[#fbe3a6]">
                Passer au Pro <ArrowUpRight className="h-3 w-3" />
              </button>
            )}
          </div>
          <a
            href={getShopUrl()}
            target="_blank"
            rel="noreferrer"
            title="Voir ma vitrine"
            aria-label="Voir ma vitrine"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/80 ring-1 ring-white/15 transition-colors hover:bg-white/[0.14] hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Menu */}
      <nav className="mt-6 space-y-6 px-3 [@media(max-height:860px)]:mt-4 [@media(max-height:860px)]:space-y-4" aria-label="Navigation du tableau de bord">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.18em] text-white/35">{section.title}</p>
            <div className="space-y-0.5">
              {section.items.map(({ id, label, icon, iconOn, badge }) => {
                const active = activeTab === id;
                const Icon = active ? iconOn : icon; // page ouverte : icône pleine
                return (
                  <button
                    key={id}
                    onClick={() => openTab(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition-colors [@media(max-height:860px)]:py-2 ${active ? 'text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#8a7cf1]/[0.22] to-[#8a7cf1]/[0.06] ring-1 ring-[#a99cf7]/60 shadow-[0_0_22px_-6px_rgba(138,124,241,0.75)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      >
                        <span className="absolute -left-3 inset-y-1.5 w-[3px] rounded-r-full bg-gradient-to-b from-[#f9d784] to-[#ef8f5b] shadow-[0_0_12px_rgba(246,199,104,0.8)]" />
                      </motion.span>
                    )}
                    <Icon className={`relative h-[18px] w-[18px] shrink-0 ${active ? 'text-[#f6c768]' : 'text-white/40 group-hover:text-white/70'}`} />
                    <span className="relative flex-1 text-left">{label}</span>
                    {badge > 0 && (
                      <span className="btn-gold relative min-w-[22px] rounded-full px-1.5 py-0.5 text-center text-[11px] font-extrabold">{badge}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bas de barre : toujours en bas quand il y a de la place, à la suite sinon */}
      <div className="mt-auto px-3 pb-4 pt-6 [@media(max-height:860px)]:pt-3">
        <div className="space-y-2 border-t border-white/10 pt-4 [@media(max-height:860px)]:pt-3">
          <InstallAppButton variant="side" />
          <button type="button" onClick={shareShop} className={SIDE_BUTTON}>
            <Share2 className="h-[18px] w-[18px] shrink-0 text-white/70" /> Partager ma vitrine
          </button>
          <button type="button" onClick={handleDriverLinkCopy} className={SIDE_BUTTON}>
            <Truck className="h-[18px] w-[18px] shrink-0 text-white/70" /> Lien livreur
          </button>
        </div>
        <LogoutButton tone="plain" onClick={handleLogout} detail={user?.email} avatar={shopAvatar('h-9 w-9 text-sm')} className="mt-4 [@media(max-height:860px)]:mt-3" />
      </div>
    </div>
  );

  return (
    <div className="isolate min-h-screen bg-[#07061a] font-sans text-white selection:bg-[#6a58e8]/40">
      {/* Fond : halos de nuit qui dérivent lentement, grille qui s'efface */}
      <div className="dash-ambient" aria-hidden="true">
        <span className="dash-orb dash-orb-1" />
        <span className="dash-orb dash-orb-2" />
        <span className="dash-orb dash-orb-3" />
        <span className="dash-grid" />
      </div>

      {/* Message de confirmation (au-dessus de la barre d'onglets sur téléphone) : vitré, avec le temps restant */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-[100] flex justify-center px-4 xl:inset-x-auto xl:bottom-6 xl:right-6">
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key={toastMessage}
              initial={{ opacity: 0, y: 24, scale: 0.96, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 16, scale: 0.97, filter: 'blur(4px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="pointer-events-auto relative flex max-w-md items-center gap-3 overflow-hidden rounded-2xl bg-[#16133c] py-3 pl-3 pr-5 text-sm font-semibold text-white shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)] ring-1 ring-white/[0.12] backdrop-blur-xl"
              role="status"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#8a7cf1] to-[#5b48dc] shadow-[0_0_18px_-2px_rgba(138,124,241,0.8)]">
                <Bell className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 leading-snug">{toastMessage}</span>
              <motion.span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-[#f9d784] via-[#c39bf0] to-[#8a7cf1]"
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: toastMs / 1000, ease: 'linear' }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Barre latérale (ordinateur et tablette) : masquable entièrement à gauche */}
      <AnimatePresence>
        {sidebarOpen && !wideScreen && (
          <motion.div
            key="sidebar-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-40 hidden bg-ink/30 backdrop-blur-[2px] md:block"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <aside
        className={`fixed inset-y-0 left-0 hidden w-[252px] transition-transform duration-300 ease-out md:block ${wideScreen ? 'z-30' : 'z-50'} ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} ${sidebarOpen && !wideScreen ? 'shadow-2xl' : ''}`}
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen}
      >
        {sidebar}
        <span className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-white/[0.02] via-white/[0.12] to-white/[0.02]" aria-hidden="true" />
      </aside>

      {/* Téléphone : barre d'onglets en bas de l'écran */}
      <nav aria-label="Navigation principale" className="fixed inset-x-3 bottom-[calc(0.6rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-[1.6rem] bg-[#100e2a]/85 px-1 text-white shadow-[0_24px_50px_-14px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.09)] backdrop-blur-xl xl:hidden">
        <span className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" aria-hidden="true" />
        <div className="grid grid-cols-5">
          {MOBILE_TABS.map(({ id, label, icon, iconOn, badge }) => {
            const active = id === 'more' ? (isMobileMenuOpen || inMoreTabs) : (activeTab === id && !isMobileMenuOpen);
            const Icon = active ? iconOn : icon; // onglet ouvert : icône pleine
            const onClick = () => (id === 'more' ? setIsMobileMenuOpen(true) : openTab(id));
            return (
              <button key={id} type="button" onClick={onClick} aria-current={active ? 'page' : undefined} className="flex flex-col items-center gap-0.5 pb-2 pt-2 text-[11px] font-semibold">
                <span className="relative flex h-8 w-14 items-center justify-center">
                  {active && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-white/[0.12] ring-1 ring-white/15" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <Icon className={`relative h-5 w-5 ${active ? 'text-[#f6c768]' : 'text-white/45'}`} />
                  {badge > 0 && (
                    <span className="btn-gold absolute -top-0.5 right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold ring-2 ring-[#0c0a24]">{badge}</span>
                  )}
                </span>
                <span className={active ? 'text-white' : 'text-white/50'}>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Téléphone : panneau « Plus » */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-ink/35 xl:hidden"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Plus d'options"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 340, damping: 34 }}
              className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[88vh] max-w-xl overflow-y-auto rounded-t-[1.75rem] bg-[#100e2a] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 ring-1 ring-white/10 xl:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="mx-auto block h-1 w-10 rounded-full bg-white/20" />
              </div>
              <div className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-white/10">
                {shopAvatar('h-11 w-11 text-lg')}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-white">{merchant.shop_name}</p>
                  {planChip}
                </div>
                <a href={getShopUrl()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-white/[0.05] px-3 py-2 text-xs font-bold text-white/85">
                  Vitrine <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: 'Équipe', icon: Users, onClick: () => openTab('team'), active: activeTab === 'team' },
                  { label: 'Paramètres', icon: Settings, onClick: () => openTab('settings'), active: activeTab === 'settings' },
                  { label: 'Facturation', icon: CreditCard, onClick: () => openTab('billing'), active: activeTab === 'billing' },
                  { label: 'QR code', icon: QrCode, onClick: () => { setShowQRModal(true); setIsMobileMenuOpen(false); } },
                  { label: 'Lien livreur', icon: Truck, onClick: () => { handleDriverLinkCopy(); setIsMobileMenuOpen(false); } },
                  { label: soundEnabled ? 'Son activé' : 'Son coupé', icon: soundEnabled ? BellRing : BellOff, onClick: toggleSound, active: soundEnabled },
                ].map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    onClick={t.onClick}
                    className={`flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-xs font-semibold ring-1 transition-colors ${t.active ? 'bg-[#8a7cf1]/15 text-[#d9d3ff] ring-[#8a7cf1]/35' : 'bg-white/[0.05] text-white/85 ring-white/10'}`}
                  >
                    <t.icon className={`h-5 w-5 ${t.active ? 'text-[#b3a8ff]' : 'text-white'}`} />
                    {t.label}
                  </button>
                ))}
              </div>

              {planId === 'debutant' && (
                <button onClick={() => openTab('billing')} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-amber-400/10 p-4 text-left ring-1 ring-amber-400/25">
                  <Sparkles className="h-5 w-5 shrink-0 text-amber-200" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-amber-100">Passez au forfait Pro</span>
                    <span className="block text-xs text-amber-200/70">Produits illimités et jusqu'à 5 livreurs.</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-amber-200" />
                </button>
              )}

              <InstallAppButton variant="glass" className="mt-3 w-full" />
              <LogoutButton tone="dark" onClick={handleLogout} detail={user?.email} className="mt-3 p-2.5" />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className={`transition-[padding] duration-300 ease-out ${sidebarOpen && wideScreen ? 'md:pl-[252px]' : ''}`}>
        {/* En-tête */}
        {/* En-tête : collé en haut sur téléphone, barre vitrée flottante à partir de la tablette */}
        <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07061a]/80 backdrop-blur-xl md:border-0 md:bg-transparent md:px-8 md:pt-3 md:backdrop-blur-none">
          <div className="relative mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-2.5 md:rounded-2xl md:bg-[#0e0c27]/75 md:px-3 md:py-2 md:shadow-[0_18px_44px_-22px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.085)] md:backdrop-blur-xl">
            <span className="pointer-events-none absolute inset-x-12 top-0 hidden h-px bg-gradient-to-r from-transparent via-white/25 to-transparent md:block" aria-hidden="true" />
            <span className="md:hidden">{shopAvatar('h-9 w-9 text-sm')}</span>
            <button
              type="button"
              onClick={toggleSidebar}
              className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors md:flex ${sidebarOpen ? 'border-white/10 bg-white/[0.05] text-white/55 hover:text-white' : 'border-[#8a7cf1]/35 bg-[#8a7cf1]/15 text-[#c9c1ff] hover:bg-[#8a7cf1]/25'}`}
              aria-label={sidebarOpen ? 'Masquer le menu' : 'Afficher le menu'}
              aria-expanded={sidebarOpen}
              title={sidebarOpen ? 'Masquer le menu' : 'Afficher le menu'}
            >
              <PanelLeft className="h-[18px] w-[18px]" />
            </button>
            <div className="min-w-0 flex-1 lg:max-w-[320px] lg:flex-none">
              <p className="flex min-w-0 items-baseline gap-1.5 truncate">
                <span className="truncate text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">{merchant.shop_name}</span>
                <span className="hidden text-white/25 md:inline">/</span>
                <span className="hidden truncate text-sm font-bold text-white md:inline">{currentNav?.crumb || currentNav?.label}</span>
              </p>
              <p className="truncate text-sm font-bold text-white md:hidden">{currentNav?.label}</p>
              <p className="hidden truncate text-xs text-white/50 first-letter:uppercase md:block">
                <span className="first-letter:uppercase">{todayLabel}</span>{placeLabel && <> · {placeLabel}</>}
              </p>
            </div>
            <DashboardSearch {...searchProps} hotkey className="ml-2 mr-auto hidden min-w-[220px] max-w-[440px] flex-1 lg:block" />
            <button
              type="button"
              onClick={() => setMobileSearch((v) => !v)}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors lg:hidden ${mobileSearch ? 'border-[#8a7cf1]/50 bg-[#8a7cf1]/15 text-[#d9d3ff]' : 'border-white/10 bg-white/[0.05] text-white/65 hover:border-white/25'}`}
              aria-label={mobileSearch ? 'Fermer la recherche' : 'Rechercher une commande ou un produit'}
              aria-expanded={mobileSearch}
            >
              {mobileSearch ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
            </button>
            <button
              onClick={toggleSound}
              className={`flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-xl border px-2.5 py-2 text-sm font-semibold transition-colors md:px-3.5 ${soundEnabled ? 'border-[#f6c768]/45 bg-[#f6c768]/10 text-[#f9d784] shadow-[0_0_20px_-8px_rgba(246,199,104,0.7)]' : 'border-white/10 bg-white/[0.05] text-white/65 hover:border-white/25'}`}
              title="Son des nouvelles commandes"
              aria-label={soundEnabled ? 'Couper le son des nouvelles commandes' : 'Activer le son des nouvelles commandes'}
            >
              {soundEnabled ? <BellRing className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              <span className="hidden 2xl:inline">{soundEnabled ? 'Son activé' : 'Son coupé'}</span>
            </button>
            <span
              className={`hidden shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 md:flex ${liveLook.ring}`}
              title={liveStatus === 'polling' ? 'Le temps réel ne répond pas : les commandes sont vérifiées toutes les 30 secondes.' : undefined}
              role="status"
            >
              <span className="relative flex h-2 w-2">
                {liveLook.ping && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:hidden ${liveLook.dot}`} />}
                <span className={`relative inline-flex h-2 w-2 rounded-full ${liveLook.dot}`} />
              </span>
              <span className="leading-tight">
                <span className="block text-[10px] font-semibold text-white/50">{liveLook.title}</span>
                <span className={`block text-xs font-bold ${liveLook.text}`}>{liveLook.detail}</span>
              </span>
            </span>
            <button onClick={() => openTab('orders', { status: 'PENDING' })} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/65 transition-colors hover:border-white/25" aria-label={`${stats.pending} commande(s) à traiter`}>
              <Bell className="h-[18px] w-[18px]" />
              {stats.pending > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white ring-2 ring-[#0c0a24]">
                  {stats.pending}
                </span>
              )}
            </button>
            <div className="hidden shrink-0 items-center gap-3 border-l border-white/10 pl-3 min-[1400px]:flex">
              <div className="text-right">
                <p className="max-w-[170px] truncate text-sm font-bold text-white">{merchant.shop_name}</p>
                <p className="max-w-[170px] truncate text-[11px] text-white/55">{user?.email}</p>
              </div>
              {shopAvatar('h-9 w-9 text-sm')}
            </div>
          </div>
          {/* Téléphone et tablette : la recherche se déplie sous l'en-tête */}
          <AnimatePresence initial={false}>
            {mobileSearch && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="lg:hidden"
              >
                <div className="px-4 pb-3 md:mx-auto md:max-w-[1240px] md:px-0 md:pb-0 md:pt-2">
                  <div className="md:rounded-2xl md:bg-[#0e0c27]/90 md:p-2 md:shadow-[0_18px_44px_-22px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.085)] md:backdrop-blur-xl">
                    <DashboardSearch {...searchProps} autoFocus onClose={() => setMobileSearch(false)} />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <main className="px-4 pb-28 pt-6 md:px-8 md:pt-8 xl:pb-12">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="w-full h-full"
            >
        {loading && !hasLoaded ? (
          <DashboardSkeleton />
        ) : activeTab === 'analytics' ? (
          <Overview
            merchant={merchant}
            orders={orders}
            products={products}
            driverBalances={driverBalances}
            today={{ totalEnbaisse, partLivreur, partMarchand }}
            shopUrl={getShopUrl()}
            inDirectory={Boolean(shopLocation?.is_public)}
            onNavigate={openTab}
            onAddProduct={openNewProduct}
            onOpenQR={() => setShowQRModal(true)}
            onShare={shareShop}
            onSelectDriver={setSelectedDriverForStats}
          />
        ) : activeTab === 'products' ? (
          <div className="@container mx-auto max-w-7xl">
            <PageHeader title="Produits" subtitle="Gérez votre catalogue, vos prix et vos niveaux de stock en temps réel.">
              {planId === 'debutant' && <HeaderMeter label="Forfait Débutant" value={`${products.length} / 10 produits`} ratio={products.length / 10} />}
              <PrimaryButton tone="gold" onClick={openNewProduct}>
                <Plus className="h-5 w-5" /> Ajouter un produit
              </PrimaryButton>
            </PageHeader>

            <AiTeaser onTry={openNewProduct} />

            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatPill icon={Boxes} label="Tous les produits" value={products.length} tone="violet" active={productFilter === 'ALL'} onClick={() => setProductFilter('ALL')} />
              <StatPill icon={CircleCheck} label="Bien en stock" value={productStats.inStock} tone="success" active={productFilter === 'IN_STOCK'} onClick={() => setProductFilter('IN_STOCK')} />
              <StatPill icon={TriangleAlert} label="Stock faible (≤ 5)" value={productStats.low} tone="amber" active={productFilter === 'LOW'} onClick={() => setProductFilter('LOW')} />
              <StatPill icon={CircleX} label="En rupture" value={productStats.out} tone="red" active={productFilter === 'OUT'} onClick={() => setProductFilter('OUT')} />
            </div>

            {draftsSupported && products.length > 0 && (
              <div className="mb-4 space-y-3">
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0" role="tablist" aria-label="Visibilité des produits">
                  {[
                    { id: 'ALL', label: 'Tous', count: products.length },
                    { id: 'live', label: 'En ligne', count: visibilityCounts.live, icon: Globe, tint: 'text-emerald-300' },
                    { id: 'draft', label: 'Brouillons', count: visibilityCounts.draft, icon: Pencil, tint: 'text-white/55' },
                    { id: 'scheduled', label: 'Programmés', count: visibilityCounts.scheduled, icon: CalendarDays, tint: 'text-[#b3a8ff]' },
                  ].map((t) => {
                    const active = visibilityFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setVisibilityFilter(t.id)}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active ? 'bg-[#6a58e8] text-white shadow-[0_10px_24px_-10px_rgba(106,88,232,0.9)]' : 'border border-white/10 bg-white/[0.05] text-white/70 hover:border-white/25'}`}
                      >
                        {t.icon && <t.icon className={`h-4 w-4 ${active ? 'text-white' : t.tint}`} />}
                        {t.label}
                        <span className={`min-w-5 rounded-full px-1.5 text-center font-figures text-xs ${active ? 'bg-white/20 text-white' : 'bg-white/[0.07] text-white/55'}`}>{t.count}</span>
                      </button>
                    );
                  })}
                </div>
                {draftProducts.length > 0 && visibilityFilter !== 'draft' && (
                  <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 sm:flex-row sm:items-center">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-white/65"><Pencil className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white">{draftProducts.length} brouillon{draftProducts.length > 1 ? 's' : ''} en attente</p>
                      <p className="text-[13px] text-white/55">Invisible{draftProducts.length > 1 ? 's' : ''} pour vos clients tant que vous ne les publiez pas.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setVisibilityFilter('draft')} className="rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-sm font-bold text-white/80 hover:border-white/30">Voir les brouillons</button>
                      {readyDrafts.length > 0 && (
                        <PrimaryButton type="button" onClick={() => publishReadyDrafts(readyDrafts)} className="py-2">
                          <Eye className="h-4 w-4" /> Publier {readyDrafts.length > 1 ? `les ${readyDrafts.length} prêts` : 'le brouillon prêt'}
                        </PrimaryButton>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <motion.div variants={rise} className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <SlidersHorizontal className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/45" />
                <input
                  type="search"
                  aria-label="Filtrer les produits"
                  placeholder="Filtrer par nom ou catégorie…"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className={`${INPUT} pl-12`}
                />
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-[#f6c768]/25 bg-[linear-gradient(120deg,rgba(246,199,104,0.12),rgba(246,199,104,0.03))] px-4 py-3 text-sm">
                <Coins className="h-4 w-4 shrink-0 text-[#f6c768]" />
                <span className="text-white/60">Valeur totale du stock :</span>
                <span className="whitespace-nowrap font-figures font-semibold text-white tabular-nums">{fmt(productStats.value)} <span className="text-xs text-white/50">FCFA</span></span>
              </div>
            </motion.div>

            {products.length === 0 ? (
              <EmptyState
                icon={Package}
                title="Votre catalogue est vide"
                text="Ajoutez votre premier produit : il apparaîtra instantanément sur votre vitrine."
                action={<PrimaryButton onClick={openNewProduct}><Plus className="h-5 w-5" /> Ajouter un produit</PrimaryButton>}
              />
            ) : visibleProducts.length === 0 ? (
              <EmptyState
                icon={Search}
                title={visibilityFilter === 'draft' ? 'Aucun brouillon' : visibilityFilter === 'scheduled' ? 'Aucune mise en ligne programmée' : 'Aucun résultat'}
                text={visibilityFilter === 'draft' ? 'Choisissez « Brouillon » en ajoutant un produit pour le préparer sans le montrer.' : 'Essayez un autre mot-clé ou un autre filtre.'}
              />
            ) : (
              <motion.div layout className="grid grid-cols-2 gap-3 md:gap-4 @min-[700px]:grid-cols-3 @min-[1000px]:grid-cols-4">
                <AnimatePresence mode="popLayout">
                  {visibleProducts.map((p, i) => {
                    const tone = p.stock <= 0
                      ? { label: 'Rupture', icon: CircleX, badge: 'bg-red-500/90 text-white', fill: 'from-rose-500 to-red-500', text: 'text-rose-300' }
                      : p.stock <= 5
                        ? { label: `Plus que ${p.stock}`, icon: Flame, badge: 'bg-gradient-to-r from-[#f9b54c] to-[#f08a3c] text-[#1a1033]', fill: 'from-[#f9d784] to-[#f08a3c]', text: 'text-amber-200' }
                        : { label: `${p.stock} en stock`, icon: CircleCheck, badge: 'bg-[#0c0a24]/75 ring-1 ring-white/15 backdrop-blur text-emerald-300', fill: 'from-emerald-400 to-teal-300', text: 'text-white/70' };
                    const ToneIcon = tone.icon;
                    const CategoryIcon = categoryIconOf(p.category);
                    const level = p.stock > 0 ? Math.max(0.06, Math.min(1, p.stock / stockScale)) : 0;
                    return (
                      <motion.article
                        layout
                        key={p.id}
                        initial={{ opacity: 0, y: 24, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: Math.min(i, 12) * 0.04, duration: 0.5, ease: EASE } }}
                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                        className={`${CARD} @container/card group flex flex-col transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_-28px_rgba(138,124,241,0.55)] hover:ring-white/20`}
                      >
                        <div className="relative aspect-square overflow-hidden bg-white/[0.06] sm:aspect-[4/3]">
                          {p.image_url ? (
                            <img src={thumbUrl(p.image_url)} onError={fallbackToFull(p.image_url)} alt={p.name} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 ${productState(p) === 'live' ? '' : 'opacity-60 saturate-50'}`} />
                          ) : (
                            <div className="flex h-full items-center justify-center">
                              <ImageOff className="h-10 w-10 text-white/25" />
                            </div>
                          )}
                          <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#100e2a]/70 to-transparent" aria-hidden="true" />
                          {productPhotos(p).length > 1 && (
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#0c0a24]/75 px-2 py-0.5 text-[11px] font-bold text-white/90 ring-1 ring-white/15 backdrop-blur sm:bottom-3 sm:right-3" title={`${productPhotos(p).length} photos`}>
                              <Images className="h-3.5 w-3.5" /> {productPhotos(p).length}
                            </span>
                          )}
                          {/* Carte étroite : l'étiquette du stock passe en bas, pour ne pas toucher les boutons */}
                          <span className={`absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold shadow-md backdrop-blur @min-[260px]/card:bottom-auto @min-[260px]/card:left-3 @min-[260px]/card:top-3 @min-[260px]/card:px-2.5 @min-[260px]/card:py-1 @min-[260px]/card:text-xs ${tone.badge}`}>
                            <ToneIcon className="h-3.5 w-3.5" /> {tone.label}
                          </span>
                          <div className="absolute right-2 top-2 flex gap-1.5 sm:right-3 sm:top-3">
                            <button onClick={() => setPosterProduct(p)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0c0a24]/75 ring-1 ring-white/15 backdrop-blur text-white/85 shadow-md transition-colors hover:text-[#c9c1ff]" aria-label={`Créer une affiche pour ${p.name}`} title="Créer une affiche">
                              <Megaphone className="h-4 w-4" />
                            </button>
                            <button onClick={() => openEditProduct(p)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0c0a24]/75 ring-1 ring-white/15 backdrop-blur text-white/85 shadow-md transition-colors hover:text-[#c9c1ff]" aria-label={`Modifier ${p.name}`} title="Modifier">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => deleteProduct(p.id)} className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0c0a24]/75 ring-1 ring-white/15 backdrop-blur text-white/85 shadow-md transition-colors hover:text-red-300" aria-label={`Supprimer ${p.name}`} title="Supprimer">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-1 flex-col p-3 sm:p-4">
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/50">
                              <CategoryIcon className="h-3.5 w-3.5 shrink-0 text-[#b3a8ff]" /> <span className="truncate">{p.category || 'Sans catégorie'}</span>
                            </span>
                            {draftsSupported && (
                              <button type="button" onClick={() => setPublishTarget(p)} aria-label={`Visibilité de ${p.name}`} title="Changer la visibilité" className="rounded-full transition-opacity hover:opacity-80">
                                <VisibilityBadge product={p} />
                              </button>
                            )}
                          </div>
                          <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-white sm:line-clamp-1 sm:text-base">{p.name}</h3>
                          {p.description && <p className="mt-1 hidden text-[13px] leading-relaxed text-white/50 sm:line-clamp-2">{p.description}</p>}
                          <div className="mt-auto pt-3">
                            <p className="font-figures text-lg font-semibold tracking-tight text-white tabular-nums sm:text-[1.4rem]">
                              {fmt(p.price_fcfa)} <span className="text-xs font-medium text-white/45">FCFA</span>
                            </p>
                            {draftsSupported && productState(p) !== 'live' && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={() => setPublishTarget(p)}
                                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#6a58e8] px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0]"
                              >
                                <Eye className="h-4 w-4" /> {productState(p) === 'scheduled' ? 'Publier maintenant' : 'Publier'}
                              </motion.button>
                            )}
                            {/* Réassort rapide : jauge du stock (par rapport au produit le mieux fourni) */}
                            <div className="mt-3 flex items-center gap-2">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.88 }}
                                onClick={() => adjustStock(p, -1)}
                                disabled={p.stock <= 0}
                                aria-label={`Retirer une pièce du stock de ${p.name}`}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.05] text-white ring-1 ring-white/12 transition-colors hover:ring-white/30 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Minus className="h-4 w-4" />
                              </motion.button>
                              <span className="min-w-0 flex-1" aria-live="polite">
                                <span className="block h-1.5 overflow-hidden rounded-full bg-white/10">
                                  <motion.span
                                    className={`block h-full rounded-full bg-gradient-to-r ${tone.fill}`}
                                    initial={false}
                                    animate={{ width: `${level * 100}%` }}
                                    transition={{ duration: 0.5, ease: EASE }}
                                  />
                                </span>
                                <span className={`mt-1 block truncate text-center text-[11px] font-semibold ${tone.text}`}>
                                  <span className="font-figures tabular-nums"><RollingNumber value={p.stock} format={(n) => String(n)} /></span> en stock
                                </span>
                              </span>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.88 }}
                                onClick={() => adjustStock(p, 1)}
                                aria-label={`Ajouter une pièce au stock de ${p.name}`}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6a58e8] text-white shadow-[0_8px_18px_-8px_rgba(106,88,232,0.9)] transition-colors hover:bg-[#7a69f0]"
                              >
                                <Plus className="h-4 w-4" />
                              </motion.button>
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        ) : activeTab === 'orders' ? (
          <div className="mx-auto max-w-[1240px]">
            <PageHeader title="Commandes" subtitle="Acceptez les nouvelles commandes et suivez leur livraison." />

            {/* Filtres par statut (avec compteurs) */}
            <motion.div variants={rise} className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
              {[{ id: 'ALL', label: 'Toutes', icon: Layers }, ...ORDER_STATUSES].map((s) => {
                const count = s.id === 'ALL' ? orders.length : orders.filter((o) => o.status === s.id).length;
                const active = statusFilter === s.id;
                const Icon = s.icon;
                return (
                  <button
                    key={s.id}
                    onClick={() => setStatusFilter(s.id)}
                    aria-pressed={active}
                    className={`relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${active ? 'text-[#1a1033]' : 'bg-white/[0.05] text-white/65 ring-1 ring-white/10 hover:text-white hover:ring-white/25'}`}
                  >
                    {active && <motion.span layoutId="order-filter" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#f9d784] to-[#f3b562] shadow-[0_10px_24px_-12px_rgba(246,199,104,0.75)]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                    <Icon className="relative h-4 w-4" />
                    <span className="relative">{s.label}</span>
                    <span className={`relative rounded-full px-1.5 font-figures text-xs font-semibold tabular-nums ${active ? 'bg-[#1a1033]/15 text-[#1a1033]' : 'text-white/45'}`}>{count}</span>
                  </button>
                );
              })}
            </motion.div>

            <motion.div variants={rise} className="relative mb-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/45" />
              <input
                type="search"
                placeholder="Client, téléphone ou n° de commande…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`${INPUT} pl-12`}
                aria-label="Rechercher une commande"
              />
            </motion.div>

            {orders.length === 0 ? (
              <EmptyState icon={ShoppingBag} title="Aucune commande" text="Partagez le lien de votre vitrine : vos futures commandes s'afficheront ici en direct." />
            ) : filteredOrders.length === 0 ? (
              <EmptyState icon={Search} title="Aucune commande ne correspond" text="Changez de statut ou de mot-clé." />
            ) : (
              <motion.div layout className="grid grid-cols-1 gap-3 md:gap-4 xl:grid-cols-2">
                <AnimatePresence mode="popLayout">
                  {orderGroups.flatMap((group) => [
                    <motion.h2
                      layout
                      key={`jour-${group.label}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="col-span-full mt-3 flex items-baseline justify-between gap-3 first:mt-0"
                    >
                      <span className="inline-block font-ledger text-xl text-white first-letter:uppercase md:text-2xl">{group.label}</span>
                      <span className="text-xs font-semibold text-white/55">
                        {group.orders.length} commande{group.orders.length > 1 ? 's' : ''} · <span className="font-figures tabular-nums">{fmt(group.orders.reduce((sum, o) => sum + (o.total_amount_fcfa || 0), 0))} F</span>
                      </span>
                    </motion.h2>,
                    ...group.orders.map((order) => {
                    const i = filteredOrders.indexOf(order);
                    const meta = statusMeta(order.status);
                    const StatusIcon = meta.icon;
                    const { address, coords } = parseOrderAddress(order.customer_address);
                    const open = expandedOrder === order.id;
                    const subtotal = (order.cart_items || []).reduce((sum, it) => sum + (it.price || 0) * (it.quantity || 0), 0);
                    // Étape suivante proposée en grand : seulement l'acceptation. La suite est faite par le
                    // livreur dans son application (prise de la course, puis validation avec le code PIN du client).
                    const hint = order.status === 'PREPARING'
                      ? 'Visible par vos livreurs : le premier disponible prend la course.'
                      : order.status === 'IN_TRANSIT'
                        ? `${order.driver_name || 'Le livreur'} valide la livraison avec le code PIN du client.`
                        : order.status === 'DELIVERED'
                          ? `Livrée ${timeAgo(order.delivered_at || order.created_at)}.`
                          : null;
                    return (
                      <motion.article
                        layout
                        key={order.id}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.035, duration: 0.4, ease: EASE } }}
                        exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2 } }}
                        className={`${CARD} flex flex-col p-4 md:p-5 ${order.status === 'PENDING' ? '!ring-amber-400/45' : ''} ${freshOrderIds.includes(order.id) ? 'fresh-order' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ring-1 ${NIGHT_CHIP[meta.id] || meta.chip}`}>
                                <StatusIcon className="h-3.5 w-3.5" /> {meta.label}
                              </span>
                              <span className="text-white/45">{timeAgo(order.created_at)}</span>
                              <span className="font-mono text-white/45">#{order.id.slice(0, 6).toUpperCase()}</span>
                            </p>
                            <h3 className="mt-2 truncate text-lg font-bold text-white">{order.customer_name}</h3>
                          </div>
                          <p className="shrink-0 font-figures text-2xl font-semibold leading-none tracking-tight text-white tabular-nums">
                            {fmt(order.total_amount_fcfa)}<span className="ml-1 text-xs font-medium text-white/45">F</span>
                          </p>
                        </div>

                        {order.cart_items?.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedOrder(open ? null : order.id)}
                            aria-expanded={open}
                            className="mt-1 flex min-h-10 w-full items-center justify-between gap-3 rounded-lg py-1.5 text-left text-sm text-white/85"
                          >
                            <span className={open ? '' : 'line-clamp-2'}>{order.cart_items.map((it) => `${it.quantity}× ${it.name}`).join(' · ')}</span>
                            <span className="inline-flex shrink-0 items-center gap-0.5 pt-0.5 text-xs font-bold text-[#b3a8ff]">
                              {open ? 'Masquer' : 'Détails'} <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
                            </span>
                          </button>
                        )}
                        <AnimatePresence initial={false}>
                          {open && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25, ease: EASE }}
                              className="overflow-hidden"
                            >
                              <div className="mt-3 rounded-xl bg-white/[0.03] p-3.5 ring-1 ring-white/[0.06]">
                                <ul className="space-y-1.5 text-sm">
                                  {order.cart_items.map((it, idx) => (
                                    <li key={idx} className="flex justify-between gap-3">
                                      <span className="min-w-0 text-white/85">
                                        <span className="font-figures font-semibold tabular-nums">{it.quantity}×</span> {it.name}
                                        <span className="text-white/45"> · {fmt(it.price)} F</span>
                                      </span>
                                      <span className="shrink-0 font-figures text-white tabular-nums">{fmt((it.price || 0) * (it.quantity || 0))} F</span>
                                    </li>
                                  ))}
                                </ul>
                                <dl className="mt-3 space-y-1 border-t border-dashed border-white/20 pt-3 text-sm">
                                  <div className="flex justify-between gap-3"><dt className="text-white/55">Articles</dt><dd className="font-figures tabular-nums">{fmt(subtotal)} F</dd></div>
                                  <div className="flex justify-between gap-3"><dt className="min-w-0 truncate text-white/55">Livraison · {order.delivery_zone}</dt><dd className="shrink-0 font-figures tabular-nums">{fmt(Math.max(0, (order.total_amount_fcfa || 0) - subtotal))} F</dd></div>
                                  <div className="flex justify-between gap-3 font-bold text-white"><dt>Total</dt><dd className="font-figures tabular-nums">{fmt(order.total_amount_fcfa)} F</dd></div>
                                  {isDeposit(order) && (
                                    <>
                                      <div className="flex justify-between gap-3 text-emerald-300"><dt>Acompte payé en ligne</dt><dd className="font-figures tabular-nums">− {fmt(depositAmount(order))} F</dd></div>
                                      <div className="flex justify-between gap-3 font-bold text-white"><dt>Reste à encaisser</dt><dd className="font-figures tabular-nums">{fmt(cashToCollect(order))} F</dd></div>
                                    </>
                                  )}
                                </dl>
                                <p className="mt-2 text-xs text-white/55">
                                  Passée le {new Date(order.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à {new Date(order.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                                </p>
                                <OrderTimeline orderId={order.id} refreshKey={timelineKey} />
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="mt-3 space-y-2 text-sm">
                          <a href={`tel:${order.customer_phone}`} className="inline-flex min-h-9 items-center gap-1.5 font-medium text-white/85 underline decoration-white/30 underline-offset-4 hover:text-[#c9c1ff]">
                            <Phone className="h-3.5 w-3.5" /> {order.customer_phone}
                          </a>
                          <div className="flex items-start gap-2">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/45" />
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-2 text-white/85">{address || 'Adresse non précisée'}</span>
                              <span className="block text-xs text-white/55">{order.delivery_zone}{coords ? ' · position GPS partagée' : ''}</span>
                            </span>
                            <a
                              href={orderMapsUrl(order)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-sky-400/10 px-3 py-1.5 text-xs font-bold text-sky-200 ring-1 ring-sky-400/25 transition-colors hover:bg-sky-400/15"
                            >
                              <Navigation className="h-3 w-3" /> Itinéraire
                            </a>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {order.delivery_pin && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/10 px-2 py-0.5 text-xs font-bold text-amber-200 ring-1 ring-amber-400/25"><ShieldCheck className="h-3 w-3" /> PIN {order.delivery_pin}</span>
                          )}
                          {order.payment_method === 'ON_DELIVERY' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-white/80"><Banknote className="h-3 w-3" /> À la livraison</span>
                          )}
                          {order.payment_method === 'MOBILE_MONEY' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-400/10 px-2 py-0.5 text-xs font-semibold text-sky-300"><Smartphone className="h-3 w-3" /> {paymentLabel(order)}</span>
                          )}
                          {order.payment_method === 'DEPOSIT' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400/10 px-2 py-0.5 text-xs font-semibold text-emerald-300"><CreditCard className="h-3 w-3" /> Acompte payé {fmt(depositAmount(order))} F · reste {fmt(cashToCollect(order))} F</span>
                          )}
                          {order.payment_method === 'FULL_UPFRONT' && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-400/10 px-2 py-0.5 text-xs font-semibold text-emerald-300"><CircleCheck className="h-3 w-3" /> Intégral payé</span>
                          )}
                          {order.driver_name && order.status === 'IN_TRANSIT' && (() => {
                            const courier = team.find((d) => sameDriver(d.full_name, order.driver_name));
                            const wa = whatsappNumber(courier?.phone_number);
                            return (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-md bg-violet-400/15 px-2 py-0.5 text-xs font-semibold text-violet-200"><Bike className="h-3 w-3" /> {order.driver_name}</span>
                                {courier?.phone_number && (
                                  <a href={`tel:${courier.phone_number}`} className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-0.5 text-xs font-bold text-violet-200 ring-1 ring-violet-400/25 hover:bg-violet-400/15" aria-label={`Appeler ${order.driver_name}`}>
                                    <Phone className="h-3 w-3" /> Appeler le livreur
                                  </a>
                                )}
                                {wa && (
                                  <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour ${order.driver_name}, au sujet de la commande de ${order.customer_name} (n° ${order.id.slice(0, 6).toUpperCase()}) :`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-0.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/25 hover:bg-emerald-400/10" aria-label={`Écrire à ${order.driver_name} sur WhatsApp`}>
                                    <MessageCircle className="h-3 w-3" /> WhatsApp
                                  </a>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        <div className="mt-auto pt-4">
                          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                            {order.status === 'PENDING' ? (
                              <motion.button
                                whileTap={{ scale: 0.97 }}
                                onClick={(e) => acceptOrder(order, e.currentTarget)}
                                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#6a58e8] px-5 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0]"
                              >
                                <Check className="h-4 w-4" /> Accepter la commande
                              </motion.button>
                            ) : (
                              <p className="min-w-0 flex-1 text-sm text-white/55">{hint}</p>
                            )}
                            <a
                              href={generateWhatsAppMessage(order)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Écrire à ${order.customer_name} sur WhatsApp`}
                              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-bold text-white transition-colors hover:bg-[#1fb957]"
                            >
                              <MessageCircle className="h-4 w-4" /> <span className="hidden sm:inline">WhatsApp</span>
                            </a>
                            <div className="relative">
                              <select
                                value={order.status}
                                onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                                className="min-h-11 cursor-pointer appearance-none rounded-full bg-white/[0.05] py-2 pl-4 pr-9 text-base font-semibold [color-scheme:dark] md:text-sm text-white/85 ring-1 ring-white/15 outline-none transition-shadow hover:ring-white/30 focus:ring-2 focus:ring-brand-600"
                                aria-label="Changer le statut de la commande"
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s.id} value={s.id}>{s.label}</option>
                                ))}
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })])}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        ) : activeTab === 'drivers' ? (
          <div className="mx-auto max-w-5xl">
            <PageHeader title="Livraisons" subtitle="Tout ce qui a été livré : produits, client, livreur, heure et code PIN validé." />

            <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatPill icon={Truck} label="Livraisons effectuées" value={deliveredOrders.length} tone="violet" />
              <StatPill icon={Coins} label="Montant encaissé" value={`${fmt(deliveredOrders.reduce((acc, o) => acc + (o.total_amount_fcfa || 0), 0))} F`} tone="emerald" />
              <StatPill icon={Users} label="Livreurs mobilisés" value={new Set(deliveredOrders.map((o) => o.driver_name).filter(Boolean)).size} tone="sky" />
              <StatPill icon={CalendarDays} label="Livrées aujourd'hui" value={deliveredOrders.filter((o) => new Date(o.delivered_at || o.created_at).toDateString() === today).length} tone="amber" />
            </div>

            {deliveredOrders.length === 0 ? (
              <EmptyState icon={Truck} title="Historique vide" text="Aucune livraison n'a encore été validée. Elles apparaîtront ici dès que vos livreurs saisiront le code PIN." />
            ) : (
              <div className="relative">
                <div className="absolute bottom-6 left-[1.35rem] top-6 w-px bg-gradient-to-b from-brand-300 via-[#e8e5dc] to-transparent" />
                {deliveredOrders.map((order, i) => {
                  const when = new Date(order.delivered_at || order.created_at);
                  return (
                    <motion.div
                      key={order.id}
                      initial={{ opacity: 0, x: -24 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i, 10) * 0.05, duration: 0.5, ease: EASE }}
                      className="relative mb-4 pl-14"
                    >
                      <span className="absolute left-2 top-6 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-white ring-4 ring-[#0c0a24]">
                        <Check className="h-4 w-4" strokeWidth={3} />
                      </span>
                      <div className={`${CARD} p-4 transition-shadow hover:ring-white/20 md:p-5`}>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.06] text-lg font-bold text-white">
                              {order.driver_name ? order.driver_name.charAt(0).toUpperCase() : '?'}
                            </span>
                            <div>
                              <p className="font-bold text-white">{order.driver_name || 'Livreur inconnu'}</p>
                              <p className="flex items-center gap-1 text-xs text-white/55"><Bike className="h-3 w-3" /> Livreur assigné</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-sm font-semibold text-white/85">{when.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                              <p className="text-xs text-white/45">{when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
                            </div>
                            <span className="flex flex-col items-center rounded-xl bg-emerald-400/10 px-3 py-1.5 ring-1 ring-emerald-400/25">
                              <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-emerald-300"><ShieldCheck className="h-3 w-3" /> PIN validé</span>
                              <span className="font-mono text-sm font-extrabold text-emerald-200">{order.delivery_pin || '---'}</span>
                            </span>
                          </div>
                        </div>
                        <div className="mt-4 flex flex-col gap-4 border-t border-white/[0.06] pt-4 lg:flex-row lg:items-end lg:justify-between">
                          <div className="flex flex-wrap gap-2">
                            {order.cart_items?.map((item, idx) => (
                              <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1 text-sm text-white/85 ring-1 ring-white/10">
                                <span className="rounded-md bg-white/[0.05] px-1.5 text-xs font-extrabold text-[#b3a8ff] shadow-sm">{item.quantity}×</span>
                                {item.name}
                              </span>
                            ))}
                          </div>
                          <div className="flex shrink-0 items-center gap-3 lg:flex-col lg:items-end lg:gap-1">
                            <span className="inline-flex items-center gap-1.5 text-sm text-white/70"><span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> {order.customer_name}</span>
                            <span className="font-figures text-lg font-semibold text-white tabular-nums">{fmt(order.total_amount_fcfa)} <span className="font-sans text-xs font-medium text-white/45">FCFA encaissés</span></span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'team' ? (
          <div className="mx-auto max-w-7xl">
            <PageHeader title="Équipe" subtitle="Vos livreurs, leurs courses et leur solde du jour.">
              {(planId === 'debutant' || planId === 'pro') && (
                <HeaderMeter label={`Forfait ${PLAN_LABELS[planId]}`} value={`${team.length} / ${planId === 'debutant' ? 1 : 5} livreur${planId === 'pro' ? 's' : ''}`} ratio={team.length / (planId === 'debutant' ? 1 : 5)} />
              )}
              <PrimaryButton tone="gold" onClick={() => setShowDriverModal(true)}>
                <UserPlus className="h-5 w-5" /> Ajouter un livreur
              </PrimaryButton>
            </PageHeader>

            {/* Lien de l'application livreur */}
            <motion.div variants={rise} className="mb-8 rounded-2xl border border-[#8a7cf1]/30 bg-[#8a7cf1]/10 p-5 md:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.05] text-[#b3a8ff] ring-1 ring-[#8a7cf1]/35"><Smartphone className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white">Application livreur</p>
                  <p className="mt-0.5 text-sm text-white/65">Envoyez ce lien à vos livreurs : ils se connectent avec leur téléphone et leur numéro de CNI.</p>
                  <p className="mt-2 truncate font-mono text-xs text-[#c9c1ff]">{getDriverUrl()}</p>
                </div>
                <div className="flex gap-2">
                  <motion.button whileTap={{ scale: 0.95 }} onClick={handleDriverLinkCopy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#6a58e8] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0] md:flex-none">
                    <Copy className="h-4 w-4" /> Copier le lien
                  </motion.button>
                  <a href={getDriverUrl()} target="_blank" rel="noreferrer" className="inline-flex items-center rounded-full border border-[#8a7cf1]/35 bg-white/[0.05] px-3.5 py-3 text-[#c9c1ff] transition-colors hover:border-[#8a7cf1]/50" aria-label="Ouvrir l'application livreur">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </motion.div>

            {team.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Aucun livreur"
                text="Ajoutez votre premier livreur pour lui confier des courses et suivre son solde."
                action={<PrimaryButton onClick={() => setShowDriverModal(true)}><UserPlus className="h-5 w-5" /> Ajouter un livreur</PrimaryButton>}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {team.map((driver, i) => {
                  const balance = driverBalances.find((b) => b.id === driver.id) || { count: 0, aReverser: 0 };
                  const VehicleIcon = vehicleIcon(driver.vehicle_type);
                  return (
                    <motion.article
                      key={driver.id}
                      initial={{ opacity: 0, y: 24, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: Math.min(i, 9) * 0.06, duration: 0.5, ease: EASE }}
                      className={`${CARD} group overflow-hidden transition-colors hover:border-white/25`}
                    >
                      <div className="relative h-20 overflow-hidden bg-white/[0.06]">
                        <div className="absolute inset-0 bg-[radial-gradient(color-mix(in_srgb,_var(--color-ink)_9%,_transparent)_1px,transparent_1px)] [background-size:14px_14px]" />
                        <button onClick={() => deleteDriver(driver.id)} className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#0c0a24]/75 ring-1 ring-white/15 backdrop-blur text-white/55 ring-1 ring-white/10 transition-colors hover:bg-red-600 hover:text-white" aria-label={`Supprimer ${driver.full_name}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="px-6 pb-6">
                        <div className="-mt-9 mb-3 flex items-end justify-between">
                          <span className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full bg-white/[0.05] font-ledger text-4xl text-[#c9c1ff] shadow-sm ring-4 ring-white">
                            {driver.full_name.charAt(0).toUpperCase()}
                            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#6a58e8] text-white ring-2 ring-white">
                              <VehicleIcon className="h-3.5 w-3.5" />
                            </span>
                          </span>
                          <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-200 ring-1 ring-amber-400/25">{driver.vehicle_type}</span>
                        </div>
                        <h3 className="text-xl font-bold text-white">{driver.full_name}</h3>
                        <div className="mt-3 space-y-2 text-sm">
                          <a href={driver.phone_number ? `tel:${driver.phone_number}` : undefined} className="flex min-h-9 items-center gap-2 text-white/70 hover:text-[#c9c1ff]">
                            <Phone className="h-4 w-4 text-white/45" /> {driver.phone_number || '---'}
                          </a>
                          <p className="flex items-center gap-2 text-white/70">
                            <IdCard className="h-4 w-4 text-white/45" /> {driver.cni_number || 'CNI non renseignée'}
                          </p>
                        </div>
                        <div className="mt-5 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-white/[0.05] p-3">
                            <p className="text-xs text-white/55">Courses aujourd'hui</p>
                            <p className="font-figures text-lg font-semibold text-white tabular-nums">{balance.count}</p>
                          </div>
                          <div className="rounded-xl bg-white/[0.05] p-3">
                            <p className="text-xs text-white/55">{balance.aReverser < 0 ? 'Vous lui devez' : 'À vous reverser'}</p>
                            <p className={`font-figures text-lg font-semibold tabular-nums ${balance.aReverser < 0 ? 'text-red-300' : 'text-white'}`}>{fmt(Math.abs(balance.aReverser))} F</p>
                          </div>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          onClick={() => setSelectedDriverForStats(driver)}
                          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#6a58e8] py-3 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0]"
                        >
                          <TrendingUp className="h-4 w-4" /> Bilan du jour
                        </motion.button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'settings' ? (
          <div className="mx-auto max-w-4xl">
            <PageHeader title="Paramètres" subtitle="Les informations et l’apparence de votre vitrine.">
              <a href={getShopUrl()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] px-4 py-2.5 text-sm font-bold text-white ring-1 ring-white/15 transition-colors hover:bg-white/15">
                <Eye className="h-4 w-4 text-[#f6c768]" /> Voir la vitrine
              </a>
            </PageHeader>

            <form onSubmit={handleSaveSettings} className="space-y-6">
              <SectionCard icon={Store} gradient="emerald" title="Identité" subtitle="Les informations principales de votre boutique">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className={LABEL}>Nom de la boutique</label>
                    <input type="text" value={settingsForm.shop_name} onChange={(e) => setSettingsForm({ ...settingsForm, shop_name: e.target.value })} className={INPUT} placeholder="Ma Super Boutique" required />
                  </div>
                  <div>
                    <label className={LABEL}>Téléphone (WhatsApp)</label>
                    <input type="tel" value={settingsForm.phone_number} onChange={(e) => setSettingsForm({ ...settingsForm, phone_number: e.target.value })} className={INPUT} placeholder="+221 77..." required />
                  </div>
                </div>
                <div className="mt-5">
                  <label className={LABEL}>Description de la boutique</label>
                  <textarea rows={4} value={settingsForm.description} onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })} className={`${INPUT} resize-none`} placeholder="Ex : La meilleure boutique de vêtements de Dakar. Livraison rapide et paiement à la livraison." />
                </div>
              </SectionCard>

              <SectionCard icon={Palette} gradient="violet" title="Apparence de la vitrine" subtitle="Thème, bannière et couleur principale">
                <label className={LABEL}>Thème de la vitrine</label>
                <p className="-mt-1 mb-3 text-xs text-white/55">Chaque thème a ses couleurs, sa police et une photo de bannière (utilisée si vous n'importez pas la vôtre). « Aperçu » ouvre votre vitrine avec ce thème, sans rien enregistrer.</p>
                <div className="mb-6">
                  <ThemePicker
                    value={settingsForm.layout_style}
                    shopUrl={merchant?.shop_name ? getShopUrl() : null}
                    onChange={(t) => setSettingsForm({ ...settingsForm, layout_style: t.id, theme_color: t.accent })}
                  />
                </div>

                <label className={LABEL}>Bannière d'accueil</label>
                {settingsForm.banner_url && !settingsForm.bannerFile ? (
                  <div className="group relative mb-6 overflow-hidden rounded-2xl">
                    <img src={settingsForm.banner_url} alt="Bannière" className="h-44 w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <button type="button" onClick={() => setSettingsForm({ ...settingsForm, banner_url: '', bannerFile: null })} className="absolute right-3 top-3 rounded-full bg-red-500 p-2 text-white shadow-lg transition-colors hover:bg-red-600" title="Supprimer la bannière">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <label className="group relative mb-6 flex h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.03] transition-colors hover:border-brand-500 hover:bg-[#8a7cf1]/10">
                    {settingsForm.bannerFile ? (
                      <FilePreview file={settingsForm.bannerFile} className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <>
                        <motion.span whileHover={{ scale: 1.1, rotate: -6 }}><ImagePlus className="mb-2 h-8 w-8 text-white/45 transition-colors group-hover:text-[#c9c1ff]" /></motion.span>
                        <p className="text-sm font-semibold text-white/70">Cliquez pour importer une bannière</p>
                        <p className="text-xs text-white/45">Format paysage recommandé (ex : 1920 × 1080 px)</p>
                      </>
                    )}
                    <input type="file" accept="image/*" onChange={(e) => setSettingsForm({ ...settingsForm, bannerFile: e.target.files[0] })} className="hidden" />
                  </label>
                )}

                <label className={LABEL}>Couleur principale</label>
                <p className="-mt-1 mb-3 text-xs text-white/55">Proposée par le thème. Vous pouvez la remplacer par la couleur de votre marque.</p>
                <div className="flex flex-wrap items-center gap-3">
                  {[...new Set([getShopTheme(settingsForm.layout_style).accent, '#059669', '#0ea5e9', '#6366f1', '#db2777', '#f97316', '#ca8a04', '#0f172a'])].map((c) => (
                    <motion.button
                      type="button"
                      key={c}
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setSettingsForm({ ...settingsForm, theme_color: c })}
                      className={`h-10 w-10 rounded-full shadow-md ring-offset-2 transition-shadow ${settingsForm.theme_color?.toLowerCase() === c ? 'ring-2 ring-slate-900' : ''}`}
                      style={{ background: c }}
                      aria-label={`Couleur ${c}`}
                    />
                  ))}
                  <label className="relative h-10 w-10 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)] shadow-md" title="Couleur personnalisée">
                    <input type="color" value={settingsForm.theme_color} onChange={(e) => setSettingsForm({ ...settingsForm, theme_color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                  </label>
                  <input type="text" value={settingsForm.theme_color} onChange={(e) => setSettingsForm({ ...settingsForm, theme_color: e.target.value })} className={`${INPUT} w-32 font-mono`} aria-label="Code couleur" />
                  <span className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-md" style={{ background: settingsForm.theme_color }}>
                    <ShoppingBag className="h-4 w-4" /> Aperçu du bouton
                  </span>
                </div>
              </SectionCard>

              <SectionCard icon={Mail} gradient="sky" title="Contact" subtitle="Affichés sur votre vitrine">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className={LABEL}>Email de contact</label>
                    <input type="email" value={settingsForm.email} onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })} className={INPUT} placeholder="contact@maboutique.com" />
                  </div>
                  <div>
                    <label className={LABEL}>Adresse physique</label>
                    <input type="text" value={settingsForm.address} onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })} className={INPUT} placeholder="Dakar, Sénégal" />
                  </div>
                </div>
              </SectionCard>

              <SectionCard icon={MapPin} gradient="rose" title="Localisation de la boutique" subtitle="Visible par vous et l'équipe Jaay ak Jënd, et sur la carte publique seulement si vous l'activez">
                {shopLocation ? (
                  <div className="grid gap-5 md:grid-cols-[1.4fr_1fr]">
                    <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
                      <iframe
                        title="Position de la boutique"
                        className="h-56 w-full"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${shopLocation.longitude - 0.008}%2C${shopLocation.latitude - 0.005}%2C${shopLocation.longitude + 0.008}%2C${shopLocation.latitude + 0.005}&layer=mapnik&marker=${shopLocation.latitude}%2C${shopLocation.longitude}`}
                      />
                    </div>
                    <div className="flex flex-col gap-3">
                      <div className="rounded-2xl bg-emerald-400/10 p-4 ring-1 ring-emerald-400/25">
                        <p className="flex items-center gap-2 text-sm font-bold text-emerald-200"><CircleCheck className="h-4 w-4" /> Boutique localisée</p>
                        <p className="mt-1 font-mono text-xs text-emerald-200/70">{shopLocation.latitude.toFixed(5)}, {shopLocation.longitude.toFixed(5)}</p>
                        {shopLocation.accuracy_m > 0 && <p className="text-xs text-emerald-200/70">Précision ± {shopLocation.accuracy_m} m</p>}
                        <p className="mt-1 text-xs text-emerald-200/60">Mise à jour le {new Date(shopLocation.updated_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                      </div>
                      <a href={googleMapsUrl(shopLocation.latitude, shopLocation.longitude)} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] py-3 text-sm font-bold text-white/85 transition-colors hover:bg-white/[0.05]">
                        <ExternalLink className="h-4 w-4" /> Ouvrir dans Google Maps
                      </a>
                      <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={updateShopLocation} disabled={locating} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#6a58e8] py-3 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0] disabled:opacity-60">
                        {locating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Mettre à jour ma position
                      </motion.button>
                    </div>
                    <div className="md:col-span-2">
                      <LocationAssist issue={locateIssue} locating={locating} onRetry={updateShopLocation} onSave={saveShopLocation} />
                    </div>
                    <div className="md:col-span-2">
                      <DirectoryToggle location={shopLocation} onChange={setShopLocation} showToast={showToast} />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-white/10 px-6 py-8 text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-200 ring-1 ring-inset ring-amber-600/20">
                      <MapPin className="h-7 w-7" />
                    </span>
                    <div>
                      <p className="font-bold text-white">Votre boutique n'est pas encore localisée</p>
                      <p className="mt-1 text-sm text-white/55">Rendez-vous dans votre boutique, puis appuyez sur le bouton : votre téléphone donnera la position exacte.</p>
                    </div>
                    <PrimaryButton type="button" onClick={updateShopLocation} disabled={locating}>
                      {locating ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />} Localiser ma boutique
                    </PrimaryButton>
                    <div className="w-full max-w-lg">
                      <LocationAssist proactive issue={locateIssue} locating={locating} onRetry={updateShopLocation} onSave={saveShopLocation} />
                    </div>
                  </div>
                )}
              </SectionCard>

              <WhatsAppSettingsCard merchant={merchant} userId={user?.id} showToast={showToast} />

              <SectionCard icon={Wallet} gradient="amber" title="Réception des paiements" subtitle="Les comptes qui reçoivent l'argent de vos ventes">
                {(() => {
                  const chosen = settingsForm.payout_providers || [];
                  const allChosen = chosen.length === PAYOUT_PROVIDERS.length;
                  // Plusieurs comptes possibles ; il en reste toujours au moins un de coché.
                  const toggle = (id) => {
                    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
                    if (next.length === 0) { showToast('Gardez au moins un compte pour recevoir vos paiements.'); return; }
                    setSettingsForm({ ...settingsForm, payout_providers: parsePayoutProviders(next.join(',')) });
                  };
                  return (
                    <>
                      <div className="mb-1.5 flex items-end justify-between gap-3">
                        <span className={`${LABEL} !mb-0`} id="payout-label">Comptes de réception <span className="font-normal text-white/55">(cochez tous ceux que vous avez)</span></span>
                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, payout_providers: allChosen ? [chosen[0] || 'WAVE'] : PAYOUT_PROVIDERS.map((p) => p.id) })}
                          className="shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-400/10"
                        >
                          {allChosen ? 'Garder un seul' : 'Tout cocher'}
                        </button>
                      </div>
                      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-labelledby="payout-label">
                        {PAYOUT_PROVIDERS.map((p) => {
                          const active = chosen.includes(p.id);
                          return (
                            <motion.button
                              type="button"
                              key={p.id}
                              role="checkbox"
                              aria-checked={active}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => toggle(p.id)}
                              className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left font-bold transition-colors ${active ? 'border-amber-500 bg-amber-400/10 text-white' : 'border-white/10 bg-white/[0.05] text-white/70 hover:border-white/25'}`}
                            >
                              <span className={`h-3 w-3 rounded-full ${p.color}`} />
                              <span className="flex-1">{p.label}</span>
                              <span className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-colors ${active ? 'border-amber-500 bg-amber-500 text-white' : 'border-white/20 bg-white/[0.05]'}`}>
                                {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}
                <label className={LABEL}>Numéro de téléphone (le même pour les comptes cochés)</label>
                <input type="tel" value={settingsForm.payout_phone_number} onChange={(e) => setSettingsForm({ ...settingsForm, payout_phone_number: e.target.value })} className={INPUT} placeholder="Ex : 77 123 45 67" />
                <p className="mt-2 text-xs text-white/55">Vous recevez l'argent de vos ventes payées en ligne sur ce numéro (moins la commission de 5 %).</p>
              </SectionCard>

              <SectionCard icon={ImagePlus} gradient="rose" title="Logo de la boutique" subtitle="Format carré recommandé, idéalement un PNG à fond transparent">
                <div className="flex flex-wrap items-center gap-5">
                  <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-white/[0.05] shadow-inner">
                    {settingsForm.logoFile ? (
                      <FilePreview file={settingsForm.logoFile} className="h-full w-full object-contain" />
                    ) : settingsForm.logo_url ? (
                      <img src={settingsForm.logo_url} alt="Logo" className="h-full w-full object-contain" />
                    ) : (
                      <Store className="h-8 w-8 text-white/30" />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-[#6a58e8] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0]">
                      <Upload className="h-4 w-4" /> Importer un logo
                      <input type="file" accept="image/*" onChange={(e) => setSettingsForm({ ...settingsForm, logoFile: e.target.files[0] })} className="hidden" />
                    </label>
                    {(settingsForm.logo_url || settingsForm.logoFile) && (
                      <button type="button" onClick={() => setSettingsForm({ ...settingsForm, logo_url: '', logoFile: null })} className="inline-flex items-center gap-2 rounded-2xl border border-red-400/30 px-4 py-3 text-sm font-bold text-red-300 transition-colors hover:bg-red-400/15">
                        <Trash2 className="h-4 w-4" /> Supprimer
                      </button>
                    )}
                  </div>
                </div>
              </SectionCard>

              <SectionCard icon={Globe} gradient="slate" title="Réseaux sociaux" subtitle="Affichés sur votre vitrine et dans l'application : collez le lien ou votre nom d'utilisateur (@…)">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {SOCIAL_NETWORKS.map((n) => {
                    const value = settingsForm.social?.[n.key] || '';
                    const invalid = value.trim() && !socialUrl(n.key, value);
                    return (
                      <div key={n.key}>
                        <div className="flex items-center gap-3">
                          <SocialBadge network={n.key} className="h-11 w-11 rounded-xl" />
                          <input
                            type="text"
                            inputMode="url"
                            value={value}
                            onChange={(e) => setSettingsForm({ ...settingsForm, social: { ...settingsForm.social, [n.key]: e.target.value } })}
                            placeholder={n.placeholder}
                            className={`${INPUT} ${invalid ? '!border-rose-400/60' : ''}`}
                            aria-label={n.label}
                            aria-invalid={Boolean(invalid)}
                          />
                        </div>
                        {invalid && <p className="ml-14 mt-1 text-xs font-semibold text-rose-300">Lien {n.label} non reconnu</p>}
                      </div>
                    );
                  })}
                </div>
              </SectionCard>

              <SectionCard icon={Truck} gradient="emerald" title="Zones et frais de livraison" subtitle={`${settingsForm.delivery_zones?.filter((z) => z.active).length || 0} zone(s) active(s) — activez celles où vous livrez`}>
                <div className="grid max-h-[440px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2">
                  {settingsForm.delivery_zones?.map((zone, index) => (
                    <div key={zone.id} className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${zone.active ? 'border-[#8a7cf1]/35 bg-[#8a7cf1]/10' : 'border-white/10 bg-white/[0.05]'}`}>
                      <Toggle
                        checked={zone.active}
                        label={zone.name}
                        onChange={(checked) => {
                          const newZones = [...settingsForm.delivery_zones];
                          newZones[index] = { ...zone, active: checked };
                          setSettingsForm({ ...settingsForm, delivery_zones: newZones });
                        }}
                      />
                      <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${zone.active ? 'text-white' : 'text-white/55'}`}>{zone.name}</span>
                      {zone.active && (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={zone.price}
                            onChange={(e) => {
                              const newZones = [...settingsForm.delivery_zones];
                              newZones[index] = { ...zone, price: parseInt(e.target.value) || 0 };
                              setSettingsForm({ ...settingsForm, delivery_zones: newZones });
                            }}
                            className="w-20 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-right text-sm font-semibold outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                            aria-label={`Prix pour ${zone.name}`}
                          />
                          <span className="text-xs font-bold text-white/55">F</span>
                        </div>
                      )}
                      {zone.id.startsWith('custom-') && (
                        <button
                          type="button"
                          onClick={() => setSettingsForm({ ...settingsForm, delivery_zones: settingsForm.delivery_zones.filter((_z, i) => i !== index) })}
                          className="rounded-lg p-1.5 text-red-400 transition-colors hover:bg-red-400/15 hover:text-red-300"
                          aria-label={`Supprimer ${zone.name}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <input
                    type="text"
                    id="newZoneName"
                    placeholder="Ajouter une zone personnalisée (ex : Thiès - Mbour)"
                    className={INPUT}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (e.target.value.trim()) {
                          setSettingsForm({
                            ...settingsForm,
                            delivery_zones: [...settingsForm.delivery_zones, { id: 'custom-' + Date.now(), name: e.target.value.trim(), price: 1000, active: true }],
                          });
                          e.target.value = '';
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const input = document.getElementById('newZoneName');
                      if (input.value.trim()) {
                        setSettingsForm({
                          ...settingsForm,
                          delivery_zones: [...settingsForm.delivery_zones, { id: 'custom-' + Date.now(), name: input.value.trim(), price: 1000, active: true }],
                        });
                        input.value = '';
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#8a7cf1]/15 px-4 text-sm font-bold text-[#b3a8ff] ring-1 ring-[#8a7cf1]/35 transition-colors hover:bg-[#8a7cf1]/25"
                  >
                    <Plus className="h-4 w-4" /> Ajouter
                  </button>
                </div>
              </SectionCard>

              {/* Barre d'enregistrement collante */}
              <motion.div variants={rise} className="sticky bottom-24 z-10 xl:bottom-4">
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#100e2a]/90 p-3 pl-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.3)] backdrop-blur-xl">
                  <p className="hidden items-center gap-2 text-sm text-white/55 sm:flex"><Sparkles className="h-4 w-4 text-[#b3a8ff]" /> Les changements s'appliquent à votre vitrine dès l'enregistrement.</p>
                  <PrimaryButton type="submit" disabled={settingsForm.isSaving} className="w-full sm:w-auto">
                    {settingsForm.isSaving ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Enregistrement...</> : <><Save className="h-4 w-4" /> Enregistrer les paramètres</>}
                  </PrimaryButton>
                </div>
              </motion.div>
            </form>
          </div>
        ) : activeTab === 'billing' ? (
          <div className="mx-auto max-w-[1100px]">
            <PageHeader title="Facturation" subtitle="Votre forfait et les forfaits disponibles." />

            <motion.div variants={rise} className={`${CARD} mb-8 flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6`}>
              <div className="flex items-center gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-400/10 text-amber-200 ring-1 ring-amber-400/25"><Crown className="h-6 w-6" /></span>
                <div>
                  <p className="text-sm text-white/55">Votre forfait actuel</p>
                  <p className="font-ledger text-3xl leading-tight text-white">{PLAN_LABELS[planId] || planId}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {merchant?.subscription_status === 'expired' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-400/10 px-3 py-1.5 text-sm font-bold text-red-300 ring-1 ring-red-400/25"><CircleX className="h-4 w-4" /> Expiré</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1.5 text-sm font-bold text-emerald-200 ring-1 ring-emerald-400/25"><CircleCheck className="h-4 w-4" /> Actif</span>
                )}
                {merchant?.subscription_end_date && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5 text-sm text-white/65 ring-1 ring-white/10">
                    <CalendarDays className="h-4 w-4" /> Jusqu'au {new Date(merchant.subscription_end_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                )}
              </div>
            </motion.div>

            <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 md:gap-5">
              {[
                { id: 'debutant', name: 'Débutant', price: '0', desc: 'Pour lancer votre première boutique', icon: Rocket, features: PLAN_FEATURES.debutant },
                { id: 'pro', name: 'Pro', price: '5 000', desc: 'Pour les marchands réguliers', icon: Zap, popular: true, features: PLAN_FEATURES.pro },
                { id: 'premium', name: 'Premium', price: '15 000', desc: 'Pour les grandes boutiques', icon: Gem, features: PLAN_FEATURES.premium },
              ].map((plan, i) => {
                const current = planId === plan.id;
                const highlight = plan.popular;
                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 + i * 0.08, duration: 0.5, ease: EASE }}
                    className={`relative flex h-full flex-col rounded-2xl border p-6 md:p-7 ${current ? 'border-[#8a7cf1] bg-white/[0.05] ring-1 ring-[#8a7cf1]' : highlight ? 'border-[#8a7cf1]/45 bg-[#8a7cf1]/10' : 'border-white/10 bg-white/[0.05]'}`}
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <span className={`flex h-11 w-11 items-center justify-center rounded-full ring-1 ${highlight ? 'bg-white/[0.05] text-[#b3a8ff] ring-[#8a7cf1]/35' : 'bg-white/[0.05] text-white ring-white/10'}`}>
                        <plan.icon className="h-5 w-5" />
                      </span>
                      {current ? (
                        <span className="rounded-full bg-[#6a58e8] px-3 py-1 text-xs font-bold text-white">Votre forfait</span>
                      ) : highlight ? (
                        <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-100">Le plus choisi</span>
                      ) : null}
                    </div>
                    <h3 className="font-ledger text-3xl leading-tight text-white">{plan.name}</h3>
                    <p className="mt-1 text-sm text-white/55">{plan.desc}</p>
                    <p className="my-6 flex items-baseline gap-2">
                      <span className="font-figures text-5xl font-semibold tracking-tight text-white tabular-nums">{plan.price}</span>
                      <span className="text-sm font-semibold text-white/55">FCFA / mois</span>
                    </p>
                    <ul className="mb-8 flex-1 space-y-3">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-3 text-sm font-medium text-white/85">
                          <span className={`mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${highlight ? 'bg-brand-600 text-white' : 'bg-[#8a7cf1]/15 text-[#b3a8ff]'}`}>
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                          {f}
                        </li>
                      ))}
                    </ul>
                    {plan.id === 'debutant' ? (
                      <button disabled className="w-full cursor-not-allowed rounded-full bg-white/[0.06] py-3.5 text-sm font-bold text-white/55">
                        {current ? 'Forfait actuel' : 'Gratuit à vie'}
                      </button>
                    ) : (
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handlePaySubscription(plan.id)}
                        disabled={current || isProcessingPayment}
                        className={`w-full rounded-full py-3.5 text-sm font-bold transition-colors disabled:cursor-not-allowed ${
                          current
                            ? 'bg-white/[0.06] text-white/55'
                            : highlight
                              ? 'bg-brand-600 text-white hover:bg-brand-700'
                              : 'bg-[#6a58e8] text-white hover:bg-[#7a69f0]'
                        }`}
                      >
                        {isProcessingPayment
                          ? <span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" /> Patientez…</span>
                          : current ? 'Forfait actuel' : `Passer au forfait ${plan.name}`}
                      </motion.button>
                    )}
                  </motion.div>
                );
              })}
            </div>

            <motion.p variants={rise} className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-white/55">
              <ShieldCheck className="h-4 w-4 text-[#b3a8ff]" /> Paiements sécurisés par PayDunya (Wave, Orange Money, carte bancaire)
            </motion.p>
          </div>
        ) : null}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Modale produit */}
      <Modal
        open={showProductModal}
        onClose={() => setShowProductModal(false)}
        icon={editingProductId ? Pencil : Package}
        gradient="emerald"
        title={editingProductId ? 'Modifier le produit' : 'Nouveau produit'}
        subtitle={draftsSupported && newProduct.visibility === 'draft'
          ? 'Enregistré sans être montré à vos clients'
          : draftsSupported && newProduct.visibility === 'scheduled'
            ? 'Mis en ligne automatiquement à l’heure choisie'
            : 'Les changements apparaissent aussitôt sur votre vitrine'}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setShowProductModal(false)} className="rounded-2xl px-6 py-3 font-bold text-white/55 transition-colors hover:bg-white/10">Annuler</button>
            <PrimaryButton type="submit" form="product-form" disabled={uploading}>
              {uploading ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Enregistrement...</> : (() => {
                const original = editingProductId ? visibilityChoice(products.find((x) => x.id === editingProductId)) : null;
                const choice = draftsSupported ? newProduct.visibility : 'published';
                const label = editingProductId && choice === original && choice !== 'scheduled'
                  ? 'Enregistrer'
                  : choice === 'draft' ? 'Enregistrer en brouillon' : choice === 'scheduled' ? 'Programmer la mise en ligne' : editingProductId ? 'Enregistrer et publier' : 'Publier le produit';
                const Icon = choice === 'draft' ? Pencil : choice === 'scheduled' ? CalendarDays : Check;
                return <><Icon className="h-4 w-4" /> {label}</>;
              })()}
            </PrimaryButton>
          </div>
        }
      >
        <form id="product-form" onSubmit={submitProduct} className="space-y-5">
          {/* Photo principale : celle des cartes de la vitrine */}
          <label className="group relative flex h-44 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-white/10 bg-white/[0.03] transition-colors hover:border-brand-400 hover:bg-[#8a7cf1]/10">
            {newProduct.image ? (
              <FilePreview file={newProduct.image} className="absolute inset-0 h-full w-full object-cover" />
            ) : newProduct.mainUrl ? (
              <img src={newProduct.mainUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <>
                <ImagePlus className="mb-2 h-9 w-9 text-white/45 transition-colors group-hover:text-[#c9c1ff]" />
                <p className="text-sm font-semibold text-white/70">Cliquez pour importer vos photos</p>
                <p className="text-xs text-white/45">Une ou plusieurs · JPG, PNG ou WebP</p>
              </>
            )}
            {(newProduct.image || newProduct.mainUrl) && (
              <>
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#0c0a24]/75 px-2.5 py-1 text-[11px] font-bold text-[#f6c768] ring-1 ring-white/15 backdrop-blur">
                  <Star className="h-3.5 w-3.5" /> Photo principale
                </span>
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-[#0c0a24]/75 px-3 py-1.5 text-xs font-bold text-white/85 shadow ring-1 ring-white/15 backdrop-blur">
                  <Upload className="h-3.5 w-3.5" /> Changer la photo
                </span>
              </>
            )}
            <input type="file" accept="image/*" multiple onChange={handleImageUpload} className="hidden" />
          </label>

          {/* Autres vues : dos, côtés, détails… le client voit tout le produit */}
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="text-sm font-bold text-white/80">Autres vues <span className="font-normal text-white/45">(dos, côtés, détails)</span></p>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-white/45">{(newProduct.image || newProduct.mainUrl ? 1 : 0) + (newProduct.extra?.length || 0)} / {MAX_PHOTOS} photos</span>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
              {(newProduct.extra || []).map((ph, i) => (
                <div key={ph.key} className="group relative aspect-square overflow-hidden rounded-xl bg-white/[0.03] ring-1 ring-white/10">
                  {ph.file
                    ? <FilePreview file={ph.file} className="h-full w-full object-cover" />
                    : <img src={thumbUrl(ph.url)} onError={fallbackToFull(ph.url)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-[#0c0a24]/80 px-1.5 py-0.5 text-[10px] font-bold text-white/85">{i + 2}</span>
                  <button type="button" onClick={() => removeExtraPhoto(ph.key)} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#0c0a24]/85 text-white/85 ring-1 ring-white/15 transition-colors hover:text-rose-300" aria-label={`Retirer la vue ${i + 2}`} title="Retirer">
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => makeMainPhoto(ph.key)} className="absolute bottom-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#0c0a24]/85 text-white/70 ring-1 ring-white/15 transition-colors hover:text-[#f6c768]" aria-label={`Mettre la vue ${i + 2} en photo principale`} title="Mettre en photo principale">
                    <Star className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {(newProduct.extra?.length || 0) < MAX_PHOTOS - 1 && (
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-white/10 bg-white/[0.03] text-white/55 transition-colors hover:border-brand-400 hover:text-[#c9c1ff]">
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-[11px] font-bold">Ajouter</span>
                  <input type="file" accept="image/*" multiple onChange={addExtraPhotos} className="hidden" aria-label="Ajouter d'autres vues du produit" />
                </label>
              )}
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-white/45">
              <Images className="mt-px h-3.5 w-3.5 shrink-0" /> Montrez le produit sous tous ses angles : devant, dos, côtés et détails. Vos clients les font défiler et zooment dessus.
            </p>
          </div>

          <AiProductAssistant
            imageSource={newProduct.image || newProduct.mainUrl || null}
            onSheet={(sheet) => setNewProduct((prev) => ({
              ...prev,
              name: sheet.name || prev.name,
              description: sheet.description || prev.description,
              category: sheet.category || prev.category,
              features: { ...sheet.features },
              tags: [...new Set([...(prev.tags || []), ...sheet.tags])].slice(0, 12),
            }))}
            onStudioPhoto={(file) => setNewProduct((prev) => ({ ...prev, image: file }))}
          />

          <div>
            <label className={LABEL}>Nom du produit</label>
            <input required type="text" placeholder="Ex : Chemise en lin" className={INPUT} value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} />
          </div>
          <div>
            <label className={LABEL}>Description</label>
            <textarea rows="3" placeholder="Détails du produit..." className={`${INPUT} resize-none`} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} />
          </div>
          <div>
            <label className={LABEL}>Mots-clés <span className="font-normal text-white/45">(aident vos clients à trouver le produit)</span></label>
            <TagsInput value={newProduct.tags || []} onChange={(tags) => setNewProduct((prev) => ({ ...prev, tags }))} />
          </div>
          <div>
            <label className={LABEL}>Catégorie</label>
            <div className="relative">
              <select className={`${INPUT} cursor-pointer appearance-none pr-10`} value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value, features: {} })}>
                {CATEGORY_GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {SHOP_CATEGORIES.filter((cat) => cat.group === group).map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            </div>
          </div>

          {(CATEGORY_FEATURES[newProduct.category] || []).length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden rounded-2xl border border-[#8a7cf1]/20 bg-[#8a7cf1]/10 p-5">
              <h4 className="mb-4 flex items-center gap-2 text-sm font-bold text-[#d9d3ff]">
                <Sparkles className="h-4 w-4 text-[#a99cf7]" /> Caractéristiques spécifiques (optionnel)
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(CATEGORY_FEATURES[newProduct.category] || []).map((feature) => (
                  <div key={feature}>
                    <label className="mb-1 block text-xs font-bold text-white/85">{feature}</label>
                    <input
                      type="text"
                      placeholder="Valeur..."
                      className="w-full rounded-lg border border-white/10 bg-white/[0.05] px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-500/20"
                      value={newProduct.features[feature] || ''}
                      onChange={(e) => setNewProduct({ ...newProduct, features: { ...newProduct.features, [feature]: e.target.value } })}
                    />
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Prix (FCFA)</label>
              <input required type="number" min="0" placeholder="0" className={INPUT} value={newProduct.price_fcfa} onChange={(e) => setNewProduct({ ...newProduct, price_fcfa: e.target.value })} />
            </div>
            <div>
              <label className={LABEL}>Stock</label>
              <input required type="number" min="0" placeholder="10" className={INPUT} value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} />
            </div>
          </div>

          {draftsSupported && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <VisibilityPicker
                value={newProduct.visibility || 'published'}
                schedule={newProduct.publish_at}
                onChange={(v) => { setScheduleTouched(false); setNewProduct((prev) => ({ ...prev, visibility: v, publish_at: v === 'scheduled' && !prev.publish_at ? defaultSchedule() : prev.publish_at })); }}
                onScheduleChange={(v) => { setScheduleTouched(true); setNewProduct((prev) => ({ ...prev, publish_at: v })); }}
                error={scheduleTouched && newProduct.visibility === 'scheduled' ? scheduleError(newProduct.publish_at) : ''}
              />
            </div>
          )}
        </form>
      </Modal>

      {publishTarget && (
        <PublishDialog
          key={publishTarget.id}
          product={publishTarget}
          onClose={() => setPublishTarget(null)}
          onSave={saveVisibility}
          onEdit={(p) => { setPublishTarget(null); openEditProduct(p); }}
        />
      )}

      {/* Affiche produit (statut WhatsApp, publication) */}
      <ProductPoster product={posterProduct} merchant={merchant} shopUrl={getShopUrl()} onClose={() => setPosterProduct(null)} />

      <AnimatePresence>
        {logoutOpen && (
          <LogoutDialog
            key="logout"
            tone="dark"
            name={merchant?.shop_name}
            detail={user?.email}
            avatarUrl={merchant?.logo_url}
            consequence="Votre boutique reste en ligne et continue de recevoir des commandes. Reconnectez-vous pour les traiter."
            allowEverywhere
            onCancel={() => setLogoutOpen(false)}
            onConfirm={confirmLogout}
          />
        )}
      </AnimatePresence>

      {/* Modale QR code */}
      <Modal open={showQRModal} onClose={() => setShowQRModal(false)} icon={QrCode} gradient="slate" title="Votre QR code" subtitle="Scannez-le pour ouvrir votre vitrine" maxWidth="max-w-sm">
        <div className="flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.8, rotate: -6, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 16, delay: 0.1 }}
            className="mb-5 rounded-[2rem]"
          >
            <div className="rounded-[2rem] bg-white p-5 shadow-[0_20px_50px_-16px_rgba(0,0,0,0.7)]">
              <QRCodeSVG id="shop-qr" value={getShopUrl()} size={200} fgColor={BRAND.night} />
            </div>
          </motion.div>
          <p className="mb-5 max-w-full truncate rounded-xl bg-white/[0.04] px-3 py-2 font-mono text-xs text-white/55">{getShopUrl()}</p>
          <div className="grid w-full grid-cols-2 gap-2">
            <button onClick={copyShopLink} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.07] py-3 text-sm font-bold text-white/85 transition-colors hover:bg-white/15">
              <Copy className="h-4 w-4" /> Copier le lien
            </button>
            <button onClick={downloadQR} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#6a58e8] py-3 text-sm font-bold text-white transition-colors hover:bg-[#7a69f0]">
              <Download className="h-4 w-4" /> Télécharger
            </button>
          </div>
        </div>
      </Modal>

      {/* Modale nouveau livreur */}
      <Modal
        open={showDriverModal}
        onClose={() => setShowDriverModal(false)}
        icon={UserPlus}
        gradient="amber"
        title="Nouveau livreur"
        subtitle="Il pourra se connecter à l'application livreur"
        footer={
          <PrimaryButton type="submit" form="driver-form" className="w-full">
            <Check className="h-4 w-4" /> Enregistrer le livreur
          </PrimaryButton>
        }
      >
        <form id="driver-form" onSubmit={submitDriver} className="space-y-5">
          <div>
            <label className={LABEL}>Nom complet</label>
            <input required type="text" placeholder="Ex : Mamadou Diallo" className={INPUT} value={newDriver.full_name} onChange={(e) => setNewDriver({ ...newDriver, full_name: e.target.value })} />
          </div>
          <div>
            <label className={LABEL}>Numéro de téléphone</label>
            <input required type="text" placeholder="Ex : 77 123 45 67" className={INPUT} value={newDriver.phone_number} onChange={(e) => setNewDriver({ ...newDriver, phone_number: e.target.value })} />
          </div>
          <div>
            <label className={LABEL}>Type de véhicule</label>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {['Moto', 'Scooter', 'Voiture', 'Vélo', 'Autre'].map((v) => {
                const Icon = vehicleIcon(v);
                const active = newDriver.vehicle_type === v;
                return (
                  <motion.button
                    type="button"
                    key={v}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setNewDriver({ ...newDriver, vehicle_type: v })}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 py-3 text-xs font-bold transition-colors ${active ? 'border-amber-500 bg-amber-400/10 text-amber-200' : 'border-white/10 text-white/55 hover:border-white/25'}`}
                  >
                    <Icon className="h-5 w-5" /> {v}
                  </motion.button>
                );
              })}
            </div>
          </div>
          <div>
            <label className={LABEL}>Numéro de CNI / pièce d'identité</label>
            <input type="text" placeholder="Optionnel" className={INPUT} value={newDriver.cni_number} onChange={(e) => setNewDriver({ ...newDriver, cni_number: e.target.value })} />
          </div>
        </form>
      </Modal>

      {/* Modale bilan livreur */}
      <Modal
        open={!!selectedDriverForStats}
        onClose={() => setSelectedDriverForStats(null)}
        icon={TrendingUp}
        gradient="violet"
        title="Bilan du jour"
        subtitle={selectedDriverForStats?.full_name}
        maxWidth="max-w-2xl"
        footer={
          <button onClick={() => setSelectedDriverForStats(null)} className="w-full rounded-2xl bg-[#6a58e8] py-3.5 font-bold text-white transition-colors hover:bg-[#7a69f0]">
            Fermer le bilan
          </button>
        }
      >
        {driverDayStats && (
          <>
            <div className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-white/[0.04] p-5 text-center">
                <Banknote className="mx-auto mb-2 h-5 w-5 text-white/45" />
                <p className="text-xs font-semibold text-white/55">Encaissé (cash)</p>
                <p className="mt-1 text-2xl font-extrabold text-white">{fmt(driverDayStats.dTotalEnbaisse)} <span className="text-sm text-white/45">F</span></p>
              </div>
              <div className="rounded-2xl bg-amber-400/10 p-5 text-center">
                <Bike className="mx-auto mb-2 h-5 w-5 text-amber-500" />
                <p className="text-xs font-semibold text-amber-200">Sa part (frais)</p>
                <p className="mt-1 text-2xl font-extrabold text-amber-200">{fmt(driverDayStats.dPartLivreur)} <span className="text-sm opacity-60">F</span></p>
              </div>
              <div className={`relative overflow-hidden rounded-2xl p-5 text-center ${driverDayStats.aReverser < 0 ? 'bg-red-400/10' : 'bg-[#8a7cf1]/15'}`}>
                <HandCoins className={`mx-auto mb-2 h-5 w-5 ${driverDayStats.aReverser < 0 ? 'text-red-300' : 'text-[#b3a8ff]'}`} />
                <p className={`text-xs font-semibold ${driverDayStats.aReverser < 0 ? 'text-red-300' : 'text-[#b3a8ff]'}`}>
                  {driverDayStats.aReverser < 0 ? 'Vous lui devez' : 'Il doit vous verser'}
                </p>
                <p className={`mt-1 text-3xl font-extrabold ${driverDayStats.aReverser < 0 ? 'text-red-300' : 'text-[#b3a8ff]'}`}>
                  {fmt(Math.abs(driverDayStats.aReverser))} <span className="text-sm opacity-60">F</span>
                </p>
              </div>
            </div>

            <h3 className="mb-4 flex items-center gap-2 font-bold text-white">
              <Package className="h-5 w-5 text-white/45" /> Courses du jour ({driverDayStats.driverDeliveries.length})
            </h3>
            {driverDayStats.driverDeliveries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-white/55">
                Ce livreur n'a validé aucune livraison aujourd'hui.
              </div>
            ) : (
              <div className="space-y-2">
                {driverDayStats.driverDeliveries.map((o, i) => (
                  <motion.div
                    key={o.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.06] p-4 transition-colors hover:border-[#8a7cf1]/40"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{o.customer_name}</p>
                      <p className="flex items-center gap-1 text-xs text-white/55"><MapPin className="h-3 w-3" /> {o.delivery_zone}</p>
                    </div>
                    <p className="font-extrabold text-white">{fmt(o.total_amount_fcfa)} <span className="text-xs font-normal text-white/45">FCFA</span></p>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
