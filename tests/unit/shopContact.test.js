import { describe, expect, it } from 'vitest';
import { shopContact } from '../../src/utils/shopContact';
import { shopSocials, socialHandle, socialUrl } from '../../src/utils/socialNetworks';

describe('coordonnées d’une boutique', () => {
  it('prépare WhatsApp, appel, e-mail et itinéraire', () => {
    const c = shopContact({ shop_name: 'Awa Couture', phone_number: '77 123 45 67', email: ' awa@exemple.sn ', address: 'Médina, Dakar' });
    expect(c.phoneLabel).toBe('77 123 45 67');
    expect(c.whatsapp).toBe(`https://wa.me/221771234567?text=${encodeURIComponent('Bonjour Awa Couture, ')}`);
    expect(c.call).toBe('tel:+221771234567');
    expect(c.email).toBe('awa@exemple.sn');
    expect(c.mail).toBe(`mailto:awa@exemple.sn?subject=${encodeURIComponent('Question pour Awa Couture')}`);
    expect(c.directions).toBe(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Médina, Dakar, Sénégal')}`);
  });

  it('n’ajoute pas « Sénégal » deux fois et ignore ce qui manque ou est invalide', () => {
    expect(shopContact({ address: 'Thiès, Sénégal' }).directions).toContain(encodeURIComponent('Thiès, Sénégal'));
    const c = shopContact({ shop_name: 'X', email: 'pas-un-email' });
    expect(c).toMatchObject({ whatsapp: null, call: null, mail: null, email: '', directions: null });
    expect(shopContact(null).whatsapp).toBeNull();
  });
});

describe('réseaux sociaux', () => {
  it('accepte un lien, un domaine ou un nom d’utilisateur', () => {
    expect(socialUrl('instagram', '@awa.couture')).toBe('https://www.instagram.com/awa.couture');
    expect(socialUrl('tiktok', 'awa_couture')).toBe('https://www.tiktok.com/@awa_couture');
    expect(socialUrl('facebook', 'facebook.com/awa')).toBe('https://facebook.com/awa');
    expect(socialUrl('website', 'https://awa.sn')).toBe('https://awa.sn/');
  });

  it('refuse les liens dangereux ou illisibles', () => {
    expect(socialUrl('facebook', 'javascript:alert(1)')).toBeNull();
    expect(socialUrl('instagram', 'data:text/html,x')).toBeNull();
    expect(socialUrl('instagram', 'un nom avec espaces')).toBeNull();
    expect(socialUrl('instagram', '')).toBeNull();
  });

  it('affiche un nom lisible sous chaque réseau', () => {
    expect(socialHandle('instagram', 'https://www.instagram.com/awa.couture/')).toBe('@awa.couture');
    expect(socialHandle('tiktok', 'https://www.tiktok.com/@awa')).toBe('@awa');
    expect(socialHandle('linkedin', 'https://www.linkedin.com/company/awa-couture')).toBe('@awa-couture');
    expect(socialHandle('website', 'https://www.awa.sn/')).toBe('awa.sn');
    expect(socialHandle('whatsappChannel', 'https://whatsapp.com/channel/0029Va')).toBe('Rejoindre la chaîne');
  });

  it('ne garde que les réseaux renseignés, dans l’ordre de la liste', () => {
    const list = shopSocials({ tiktok: '@awa', facebook: 'https://facebook.com/awa', snapchat: 'javascript:x', youtube: '' });
    expect(list.map((s) => s.key)).toEqual(['facebook', 'tiktok']);
    expect(list[1]).toMatchObject({ label: 'TikTok', url: 'https://www.tiktok.com/@awa', handle: '@awa' });
  });
});
