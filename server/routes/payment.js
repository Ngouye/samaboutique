import express from 'express';
import axios from 'axios';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { DEFAULT_DELIVERY_ZONES } from '../lib/deliveryZones.js';
import { reportError, reportWarning } from '../lib/monitoring.js';
import { depositFor } from '../lib/deposit.js';

// Produit visible par les clients : publié, ou programmé et l'heure est arrivée (même règle que la base).
const isProductLive = (p, now = Date.now()) =>
  !p.visibility || p.visibility === 'published' || (p.visibility === 'scheduled' && Boolean(p.publish_at) && Date.parse(p.publish_at) <= now);

dotenv.config();

const router = express.Router();

// Client Supabase avec la Service Role Key (droits d'admin) : ne jamais l'exposer au navigateur.
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const PAYDUNYA_MASTER_KEY = process.env.PAYDUNYA_MASTER_KEY;
const PAYDUNYA_PRIVATE_KEY = process.env.PAYDUNYA_PRIVATE_KEY;
const PAYDUNYA_TOKEN = process.env.PAYDUNYA_TOKEN;
const PAYDUNYA_API_URL = process.env.PAYDUNYA_API_URL || 'https://app.paydunya.com/api/v1';

const paydunyaHeaders = {
  'PAYDUNYA-MASTER-KEY': PAYDUNYA_MASTER_KEY,
  'PAYDUNYA-PRIVATE-KEY': PAYDUNYA_PRIVATE_KEY,
  'PAYDUNYA-TOKEN': PAYDUNYA_TOKEN,
  'Content-Type': 'application/json'
};

// PayDunya signe ses notifications (IPN) avec le SHA-512 de la clé principale.
const EXPECTED_IPN_HASH = crypto.createHash('sha512').update(PAYDUNYA_MASTER_KEY || '').digest('hex');

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const MAX_QUANTITY = 100;

// Commande passée depuis l'application mobile : après le paiement, PayDunya renvoie vers une page du site
// (/retour-app) qui rouvre l'application. Seules les adresses d'application sont acceptées
// (samaboutik://… pour l'application installée, exp://… pour les tests avec Expo Go) : jamais un site extérieur.
export const APP_RETURN_URL = /^(samaboutik|exps?):\/\/[^\s"'<>]{1,300}$/i;

// Opérateurs proposés au client -> identifiants des canaux PayDunya (documentation PayDunya,
// « Opérateurs Mobile Money disponibles »). Même liste côté site : src/utils/payments.js.
export const MOBILE_CHANNELS = {
  wave: 'wave-senegal',
  orange_money: 'orange-money-senegal',
  free_money: 'free-money-senegal',
  wizall: 'wizall-senegal',
};

// L'acompte du paiement à la livraison n'est proposé qu'une fois acompte_livraison.sql exécuté
// (sinon la base enregistrerait la commande comme un simple paiement à la livraison).
// Une fois la réponse positive, elle est gardée en mémoire (plus aucune vérification ensuite).
let depositReady = false;
async function depositSupported() {
  if (depositReady) return true;
  const { error } = await supabase.rpc('order_deposit', { p_total: 0 });
  if (error && error.code !== 'PGRST202') throw error; // base injoignable : erreur normale
  depositReady = !error;
  return depositReady;
}

// Route 1: Créer une demande de paiement (Checkout)
// Le montant n'est JAMAIS pris chez le client : il est recalculé à partir des prix en base.
// mode 'deposit' : paiement à la livraison, le client paie en ligne un acompte de 10 % ; sinon paiement complet.
router.post('/create', async (req, res) => {
  try {
    const { orderDetails } = req.body || {};
    const items = orderDetails?.cartItems;
    const isDeposit = orderDetails?.mode === 'deposit';

    if (!orderDetails?.merchant_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Commande invalide' });
    }
    if (!orderDetails.name || !orderDetails.phone || !orderDetails.address || !orderDetails.zone) {
      return res.status(400).json({ success: false, error: 'Coordonnées incomplètes' });
    }
    for (const item of items) {
      if (!item?.product_id || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) {
        return res.status(400).json({ success: false, error: 'Article invalide dans le panier' });
      }
    }
    // Opérateur choisi par le client (facultatif : sans choix, PayDunya les propose tous)
    const channel = orderDetails.channel ?? null;
    if (channel !== null && !Object.hasOwn(MOBILE_CHANNELS, channel)) {
      return res.status(400).json({ success: false, error: 'Moyen de paiement invalide' });
    }
    if (isDeposit && !(await depositSupported())) {
      // Le site passe alors la commande à la livraison, sans acompte.
      return res.status(409).json({ success: false, code: 'DEPOSIT_UNAVAILABLE', error: "L'acompte en ligne n'est pas encore disponible." });
    }

    const { data: merchant, error: merchantError } = await supabase
      .from('merchants')
      .select('id, shop_name, delivery_zones')
      .eq('id', orderDetails.merchant_id)
      .single();
    if (merchantError || !merchant) {
      return res.status(404).json({ success: false, error: 'Boutique introuvable' });
    }

    const productIds = [...new Set(items.map((i) => i.product_id))];
    // Toutes les colonnes : « visibility » n'existe qu'une fois produits_brouillons.sql exécuté.
    const { data: products, error: productsError } = await supabase
      .from('products')
      .select('*')
      .eq('merchant_id', merchant.id)
      .in('id', productIds);
    if (productsError || !products || products.length !== productIds.length) {
      return res.status(400).json({ success: false, error: 'Produit introuvable pour cette boutique' });
    }
    // Brouillon ou mise en ligne programmée plus tard : le produit n'est pas en vente.
    const offSale = products.find((p) => !isProductLive(p));
    if (offSale) {
      return res.status(400).json({ success: false, error: `Désolé, « ${offSale.name} » n'est plus en vente. Retirez-le du panier pour continuer.` });
    }

    const byId = new Map(products.map((p) => [p.id, p]));
    const cartItems = items.map((item) => {
      const product = byId.get(item.product_id);
      // Le libellé peut contenir la variante choisie, jamais le nom d'un autre produit.
      const name = typeof item.name === 'string' && item.name.startsWith(product.name) ? item.name.slice(0, 200) : product.name;
      return { product_id: product.id, name, price: product.price_fcfa, quantity: item.quantity };
    });

    const zones = Array.isArray(merchant.delivery_zones) && merchant.delivery_zones.length ? merchant.delivery_zones : DEFAULT_DELIVERY_ZONES;
    const zone = zones.find((z) => z.active && z.name === orderDetails.zone);
    if (!zone) {
      return res.status(400).json({ success: false, error: 'Zone de livraison invalide' });
    }

    const totalAmount = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0) + Number(zone.price);

    // 1. Sauvegarder la commande en statut 'PENDING' (le code PIN est tiré avec un générateur sûr)
    const orderRow = {
      merchant_id: merchant.id,
      customer_name: String(orderDetails.name).slice(0, 120),
      customer_phone: String(orderDetails.phone).slice(0, 40),
      customer_address: String(orderDetails.address).slice(0, 600),
      delivery_zone: zone.name,
      total_amount_fcfa: totalAmount,
      cart_items: cartItems,
      delivery_pin: crypto.randomInt(1000, 10000).toString(),
      payment_method: isDeposit ? 'DEPOSIT' : 'MOBILE_MONEY',
      status: 'PENDING',
      payment_status: 'PENDING',
      // Recalculé par la base (acompte_livraison.sql) : même formule.
      ...(isDeposit ? { payment_deposit_amount: depositFor(totalAmount) } : {}),
      ...(channel ? { payment_channel: channel } : {}),
    };
    let { data: order, error: orderError } = await supabase.from('orders').insert([orderRow]).select().single();
    if (orderError?.code === 'PGRST204' && channel) {
      // Colonne payment_channel absente tant que paiements_et_ia.sql n'est pas exécuté : on enregistre sans.
      const { payment_channel: _ignored, ...withoutChannel } = orderRow;
      ({ data: order, error: orderError } = await supabase.from('orders').insert([withoutChannel]).select().single());
    }

    // Refus expliqué par la base (produit épuisé, quantité au-delà du stock…) : message montré au client.
    if (orderError?.code === 'P0001' && orderError.message) {
      return res.status(409).json({ success: false, error: orderError.message });
    }
    if (orderError) throw orderError;

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim();
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000';
    const shopPath = `${frontendUrl}/boutique/${encodeURIComponent(merchant.shop_name)}`;
    const appReturn = typeof orderDetails.appReturnUrl === 'string' && APP_RETURN_URL.test(orderDetails.appReturnUrl) ? orderDetails.appReturnUrl : null;
    const appBack = (statut) => `${frontendUrl}/retour-app?statut=${statut}&commande=${order.id}&to=${encodeURIComponent(appReturn)}`;

    // 2. Facture PayDunya : le montant est celui enregistré en base (recalculé par le trigger SQL si installé)
    const amountDue = isDeposit ? Number(order.payment_deposit_amount) || depositFor(order.total_amount_fcfa) : order.total_amount_fcfa;
    const paydunyaPayload = {
      invoice: {
        total_amount: amountDue,
        description: isDeposit
          ? `Acompte de 10 % · commande sur ${merchant.shop_name} (reste à payer à la livraison : ${order.total_amount_fcfa - amountDue} FCFA)`
          : `Commande sur ${merchant.shop_name}`,
        // La page PayDunya s'ouvre directement sur l'opérateur choisi par le client
        ...(channel ? { channels: [MOBILE_CHANNELS[channel]] } : {}),
      },
      store: {
        name: 'Jaay ak Jënd',
        logo_url: `${frontendUrl}/brand/jaay-ak-jend-symbole.png`,
        website_url: frontendUrl
      },
      custom_data: {
        type: isDeposit ? 'deposit' : 'order',
        order_id: order.id
      },
      actions: {
        cancel_url: appReturn ? appBack('annule') : `${shopPath}?payment=cancel`,
        return_url: appReturn ? appBack('paye') : `${shopPath}?payment=success&orderId=${order.id}`,
        callback_url: `${backendUrl}/api/payments/webhook`
      }
    };

    const response = await axios.post(`${PAYDUNYA_API_URL}/checkout-invoice/create`, paydunyaPayload, { headers: paydunyaHeaders });

    if (response.data.response_code === '00') {
      res.json({
        success: true,
        paymentUrl: response.data.response_text,
        token: response.data.token,
        orderId: order.id,
        amount: amountDue,
      });
    } else {
      res.status(400).json({ success: false, error: "Échec de création de la facture PayDunya" });
    }

  } catch (error) {
    reportError(error, 'Création du paiement');
    res.status(500).json({ success: false, error: "Erreur lors de l'initialisation du paiement" });
  }
});

// Reversement automatique au marchand (95 % de la somme payée en ligne : commande complète ou acompte),
// appelé une seule fois par paiement.
async function payoutMerchant(order, paidAmount) {
  try {
    const { data: merchant, error: merchantError } = await supabase.from('merchants')
      .select('payout_phone_number, payout_provider')
      .eq('id', order.merchant_id)
      .single();

    if (merchantError) throw merchantError;

    if (!merchant.payout_phone_number) {
      console.warn("Aucun numéro de paiement renseigné par ce vendeur. Le transfert manuel sera nécessaire.");
      return;
    }

    const commission = Math.floor(paidAmount * 0.05);
    const payoutAmount = paidAmount - commission;

    console.log(`Lancement du transfert PayDunya de ${payoutAmount} FCFA vers le vendeur...`);

    const payoutResponse = await axios.post(`${PAYDUNYA_API_URL}/direct-pay/credit-account`, {
      account_alias: merchant.payout_phone_number,
      amount: payoutAmount
    }, { headers: paydunyaHeaders });

    if (payoutResponse.data && payoutResponse.data.response_code === '00') {
      console.log(`Transfert réussi vers le vendeur ! Transaction ID: ${payoutResponse.data.transaction_id}`);
    } else {
      reportWarning(`Reversement PayDunya refusé pour la commande ${order.id}`, { response_code: payoutResponse.data?.response_code });
    }
  } catch (payoutErr) {
    reportError(payoutErr, `Reversement au marchand (commande ${order.id})`);
  }
}

// Route 2: Webhook PayDunya (IPN)
// On ne fait jamais confiance au contenu reçu : signature vérifiée, puis paiement reconfirmé auprès de PayDunya.
router.post('/webhook', async (req, res) => {
  try {
    // PayDunya envoie les données sous la clé `data` (formulaire ou JSON selon la configuration).
    const payload = req.body?.data || req.body || {};

    if (!PAYDUNYA_MASTER_KEY || !safeEqual(payload.hash, EXPECTED_IPN_HASH)) {
      console.warn("Webhook PayDunya rejeté : signature invalide.");
      return res.status(401).send('Signature invalide');
    }

    const token = payload.invoice?.token;
    if (!token) return res.status(400).send('Token de facture manquant');

    const { data: confirmed } = await axios.get(
      `${PAYDUNYA_API_URL}/checkout-invoice/confirm/${encodeURIComponent(token)}`,
      { headers: paydunyaHeaders }
    );

    if (confirmed?.response_code !== '00' || confirmed.status !== 'completed') {
      return res.status(200).send('Paiement non complété');
    }

    const orderId = confirmed.custom_data?.order_id || payload.custom_data?.order_id;
    if (!orderId) return res.status(400).send('Commande inconnue');

    // Toutes les colonnes : « payment_deposit_amount » n'existe qu'une fois acompte_livraison.sql exécuté.
    const { data: order, error: orderError } = await supabase.from('orders')
      .select('*')
      .eq('id', orderId)
      .single();
    if (orderError || !order) return res.status(404).send('Commande introuvable');

    // Acompte : seuls les 10 % sont payés en ligne, le livreur encaisse le reste.
    const isDeposit = order.payment_method === 'DEPOSIT';
    const expected = isDeposit ? Number(order.payment_deposit_amount) : Number(order.total_amount_fcfa);
    if (!expected || Number(confirmed.invoice?.total_amount) !== expected) {
      reportWarning(`Montant payé (${confirmed.invoice?.total_amount}) différent du montant attendu pour la commande ${order.id} (${expected}).`);
      let flag = supabase.from('orders').update({ payment_status: 'AMOUNT_MISMATCH' }).eq('id', order.id);
      if (isDeposit) flag = flag.eq('payment_status', 'PENDING'); // un acompte déjà payé reste payé
      await flag;
      return res.status(200).send('Montant incohérent');
    }

    // Transition idempotente : seule une commande encore en attente de paiement change d'état
    // (une notification rejouée ne déclenche donc jamais un second reversement).
    // Acompte payé : la commande reste « à traiter » pour la boutique, qui la prépare comme d'habitude
    // (d'où le filtre sur l'état du paiement, le statut ne changeant pas).
    let transition = supabase.from('orders')
      .update(isDeposit ? { payment_status: 'DEPOSIT_PAID' } : { status: 'PREPARING', payment_status: 'PAID' })
      .eq('id', order.id)
      .eq('status', 'PENDING');
    if (isDeposit) transition = transition.eq('payment_status', 'PENDING');
    const { data: updated, error: updateError } = await transition.select('id');
    if (updateError) throw updateError;

    if (!updated?.length) {
      return res.status(200).send('Déjà traité');
    }

    console.log(isDeposit ? `Acompte de la commande ${order.id} payé !` : `Commande ${order.id} validée et payée !`);
    await payoutMerchant(order, expected);

    res.status(200).send('Webhook reçu');
  } catch (error) {
    reportError(error, 'Webhook PayDunya');
    res.status(500).send("Erreur interne");
  }
});

export default router;
