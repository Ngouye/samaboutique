import { whatsappNumber, formatPhone, telHref } from './phone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Moyens de joindre une boutique (vitrine : onglet « Infos et contact », pied de page).
// Chaque lien vaut null quand l'information manque ou n'est pas utilisable.
export function shopContact(merchant) {
  const shop = merchant?.shop_name || 'la boutique';
  const phone = String(merchant?.phone_number || '').trim();
  const wa = phone ? whatsappNumber(phone) : '';
  const email = String(merchant?.email || '').trim();
  const address = String(merchant?.address || '').trim();
  const okEmail = EMAIL_RE.test(email);
  return {
    phone,
    phoneLabel: phone ? formatPhone(phone) : '',
    whatsapp: wa.length >= 8 ? `https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour ${shop}, `)}` : null,
    call: phone ? telHref(phone) : null,
    email: okEmail ? email : '',
    mail: okEmail ? `mailto:${email}?subject=${encodeURIComponent(`Question pour ${shop}`)}` : null,
    address,
    // Itinéraire Google Maps ; « Sénégal » ajouté pour ne pas tomber sur un quartier homonyme à l'étranger.
    directions: address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(/s[ée]n[ée]gal/i.test(address) ? address : `${address}, Sénégal`)}` : null,
  };
}
