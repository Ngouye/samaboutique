// Réseaux sociaux d'une boutique (colonne merchants.social_links, objet { clé: lien }).
// Le commerçant peut coller un lien complet ou seulement son nom d'utilisateur (« @awa.couture »).
// Seuls les liens web (http/https) sont gardés : un lien « javascript: » ne peut jamais être affiché.
export const SOCIAL_NETWORKS = [
  { key: 'whatsappChannel', label: 'Chaîne WhatsApp', base: 'https://whatsapp.com/channel/', placeholder: 'https://whatsapp.com/channel/…' },
  { key: 'facebook', label: 'Facebook', base: 'https://www.facebook.com/', placeholder: 'facebook.com/votre-page ou @votre-page' },
  { key: 'instagram', label: 'Instagram', base: 'https://www.instagram.com/', placeholder: 'instagram.com/… ou @votre_compte' },
  { key: 'tiktok', label: 'TikTok', base: 'https://www.tiktok.com/@', placeholder: 'tiktok.com/@… ou @votre_compte' },
  { key: 'snapchat', label: 'Snapchat', base: 'https://www.snapchat.com/add/', placeholder: 'snapchat.com/add/… ou @votre_compte' },
  { key: 'youtube', label: 'YouTube', base: 'https://www.youtube.com/@', placeholder: 'youtube.com/@… ou @votre_chaine' },
  { key: 'x', label: 'X (Twitter)', base: 'https://x.com/', placeholder: 'x.com/… ou @votre_compte' },
  { key: 'linkedin', label: 'LinkedIn', base: 'https://www.linkedin.com/company/', placeholder: 'linkedin.com/company/…' },
  { key: 'telegram', label: 'Telegram', base: 'https://t.me/', placeholder: 't.me/… ou @votre_compte' },
  { key: 'website', label: 'Site web', base: 'https://', placeholder: 'https://votre-site.sn' },
];

// Lien utilisable (https) à partir de ce qu'a saisi le commerçant, ou null.
export function socialUrl(key, value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const network = SOCIAL_NETWORKS.find((n) => n.key === key);
  let url = raw;
  if (/^https?:\/\//i.test(raw)) url = raw;
  else if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(raw)) url = `https://${raw}`; // « instagram.com/… », « monsite.sn »
  else if (network && /^@?[\w.\-]{2,60}$/.test(raw)) url = network.base + raw.replace(/^@/, '');
  else return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
  } catch {
    return null;
  }
}

// Nom affiché sous le logo du réseau : « @awa.couture », « monsite.sn », « Rejoindre la chaîne ».
export function socialHandle(key, url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (key === 'website') return host + (parsed.pathname.length > 1 ? parsed.pathname.replace(/\/$/, '') : '');
    if (key === 'whatsappChannel') return 'Rejoindre la chaîne';
    const parts = parsed.pathname.split('/').filter(Boolean).filter((p) => !['company', 'in', 'add', 'channel', 'c', 'user'].includes(p));
    const name = decodeURIComponent(parts[0] || '').replace(/^@/, '');
    return name ? `@${name}` : host;
  } catch {
    return '';
  }
}

// Réseaux renseignés d'une boutique, dans l'ordre de la liste : [{ key, label, url, handle }]
export function shopSocials(links) {
  return SOCIAL_NETWORKS
    .map((n) => {
      const url = socialUrl(n.key, links?.[n.key]);
      return { key: n.key, label: n.label, url, handle: url ? socialHandle(n.key, url) : '' };
    })
    .filter((n) => n.url);
}
