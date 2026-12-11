// Fiche « Infos et contact » d'une boutique (bas de la page boutique) : coordonnées, réseaux sociaux,
// rayons et moyens de paiement. Mêmes informations que l'onglet « Infos et contact » de la vitrine du site.
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { categoryIcon, categoryToneIndex } from '../lib/categories';
import { MOBILE_CHANNELS, DEPOSIT_PERCENT } from '../lib/shared';
import { depositAvailable } from '../lib/order';
import { COLORS, RADIUS, SHADOW, SOFT, sheet } from '../theme';
import { onColor } from '../lib/format';
import OperatorBadge from './OperatorBadge';

// Pastilles des réseaux, aux couleurs des marques
const LOOKS = {
  whatsappChannel: { icon: 'logo-whatsapp', bg: '#25D366', fg: '#fff' },
  facebook: { icon: 'logo-facebook', bg: '#1877F2', fg: '#fff' },
  instagram: { icon: 'logo-instagram', gradient: ['#f59e0b', '#ec4899', '#9333ea'], fg: '#fff' },
  tiktok: { icon: 'logo-tiktok', bg: '#111111', fg: '#fff' },
  snapchat: { icon: 'logo-snapchat', bg: '#FFFC00', fg: '#111' },
  youtube: { icon: 'logo-youtube', bg: '#FF0000', fg: '#fff' },
  x: { icon: 'logo-x', bg: '#111111', fg: '#fff' },
  linkedin: { icon: 'logo-linkedin', bg: '#0A66C2', fg: '#fff' },
  telegram: { icon: 'paper-plane', bg: '#26A5E4', fg: '#fff' },
  website: { icon: 'globe-outline', bg: '#334155', fg: '#fff' },
};

export function SocialBadge({ network, size = 40 }) {
  const look = LOOKS[network] || LOOKS.website;
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.3), alignItems: 'center', justifyContent: 'center' };
  const icon = <Ionicons name={look.icon} size={Math.round(size * 0.5)} color={look.fg} />;
  return look.gradient
    ? <LinearGradient colors={look.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}>{icon}</LinearGradient>
    : <View style={[box, { backgroundColor: look.bg }]}>{icon}</View>;
}

// Ouvre un lien (WhatsApp, appel, e-mail, carte, réseau) ; prévient si le téléphone ne sait pas l'ouvrir.
export const openLink = (url) => Linking.openURL(url).catch(() => Alert.alert('Lien impossible à ouvrir', 'Aucune application de ce téléphone ne peut ouvrir ce lien.'));

function ContactRow({ icon, tint, fg = '#fff', label, value, action, onPress, last }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, !last && styles.rowLine, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${action} : ${value}`}>
      <View style={[styles.rowIcon, { backgroundColor: tint }]}><Ionicons name={icon} size={19} color={fg} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>{value}</Text>
      </View>
      <View style={[styles.rowAction, { backgroundColor: tint }]}><Text style={[styles.rowActionText, { color: fg }]}>{action}</Text></View>
    </Pressable>
  );
}

function Card({ icon, title, sub, tint = COLORS.brand, children }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={[styles.cardIcon, { backgroundColor: `${tint}26` }]}><Ionicons name={icon} size={18} color={tint} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          {sub ? <Text style={styles.cardSub}>{sub}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

export default function ShopInfo({ merchant, contact, socials, rayons, accent, onWhatsApp, onCategory }) {
  const [deposit, setDeposit] = useState(true);
  useEffect(() => { let on = true; depositAvailable().then((ok) => on && setDeposit(ok)); return () => { on = false; }; }, []);

  const rows = [
    contact.whatsapp && { key: 'wa', icon: 'logo-whatsapp', tint: '#25D366', label: 'WhatsApp', value: contact.phoneLabel, action: 'Écrire', onPress: onWhatsApp },
    contact.call && { key: 'tel', icon: 'call', tint: accent, fg: onColor(accent), label: 'Téléphone', value: contact.phoneLabel, action: 'Appeler', onPress: () => openLink(contact.call) },
    contact.mail && { key: 'mail', icon: 'mail', tint: '#0ea5e9', label: 'E-mail', value: contact.email, action: 'Écrire', onPress: () => openLink(contact.mail) },
    contact.address && { key: 'map', icon: 'location', tint: '#f59e0b', label: 'Adresse', value: contact.address, action: 'Itinéraire', onPress: () => openLink(contact.directions) },
  ].filter(Boolean);

  return (
    <View style={styles.wrap}>
      <View style={styles.titleRow}>
        <Ionicons name="information-circle-outline" size={20} color={COLORS.ink} />
        <Text style={styles.title}>Infos et contact</Text>
      </View>

      {rows.length ? (
        <Card tint={accent} icon="chatbubble-ellipses-outline" title="Coordonnées" sub="Réponse la plus rapide sur WhatsApp">
          {rows.map(({ key, ...r }, i) => <ContactRow key={key} {...r} last={i === rows.length - 1} />)}
        </Card>
      ) : null}

      {socials.length ? (
        <Card tint={accent} icon="share-social-outline" title="Suivez-nous" sub="Nouveautés, promotions et coulisses">
          <View style={{ gap: 8 }}>
            {socials.map((s) => (
              <Pressable key={s.key} onPress={() => openLink(s.url)} style={({ pressed }) => [styles.social, pressed && { opacity: 0.75 }]} accessibilityRole="link" accessibilityLabel={`${merchant.shop_name} sur ${s.label}`}>
                <SocialBadge network={s.key} size={40} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.socialLabel}>{s.label}</Text>
                  <Text style={styles.socialHandle} numberOfLines={1}>{s.handle}</Text>
                </View>
                <Ionicons name="open-outline" size={17} color={COLORS.faint} />
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {rayons.length ? (
        <Card tint={accent} icon="grid-outline" title="Nos rayons" sub={`${rayons.reduce((t, r) => t + r.count, 0)} articles rangés en ${rayons.length} rayon${rayons.length > 1 ? 's' : ''}`}>
          <View style={styles.rayons}>
            {rayons.map((r) => {
              const tone = SOFT[categoryToneIndex(r.name) % SOFT.length];
              return (
                <Pressable key={r.name} onPress={() => onCategory(r.name)} style={({ pressed }) => [styles.rayon, pressed && { opacity: 0.75 }]} accessibilityRole="button" accessibilityLabel={`Rayon ${r.name}, ${r.count} articles`}>
                  <View style={[styles.rayonIcon, { backgroundColor: tone.bg }]}><Ionicons name={categoryIcon(r.name)} size={18} color={tone.fg} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.rayonName} numberOfLines={1}>{r.name}</Text>
                    <Text style={styles.rayonCount}>{r.count} article{r.count > 1 ? 's' : ''}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}

      <Card tint={accent} icon="wallet-outline" title="Paiement" sub="Choisissez au moment de commander">
        <View style={styles.cash}>
          <View style={[styles.rowIcon, { backgroundColor: COLORS.goldSoft }]}><Ionicons name="cash-outline" size={19} color={COLORS.goldInk} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rayonName}>À la livraison</Text>
            <Text style={styles.rayonCount}>{deposit ? `Acompte de ${DEPOSIT_PERCENT} % en ligne, le reste au livreur` : 'En espèces, à la réception'}</Text>
          </View>
        </View>
        <Text style={styles.small}>PAIEMENT MOBILE</Text>
        <View style={styles.rayons}>
          {MOBILE_CHANNELS.map((c) => (
            <View key={c.id} style={styles.rayon}>
              <OperatorBadge channel={c} size={32} />
              <Text style={[styles.rayonName, { flex: 1 }]} numberOfLines={1}>{c.label}</Text>
            </View>
          ))}
        </View>
        <View style={styles.secure}>
          <Ionicons name="shield-checkmark-outline" size={15} color={COLORS.green} />
          <Text style={styles.secureText}>Paiement mobile sécurisé, confirmé en ligne</Text>
        </View>
      </Card>

      <Text style={styles.copy}>© {new Date().getFullYear()} {merchant.shop_name} · Propulsé par Jaay ak Jënd</Text>
    </View>
  );
}

const styles = sheet({
  wrap: { paddingHorizontal: 16, marginTop: 26, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 2 },
  title: { color: COLORS.ink, fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  card: { backgroundColor: COLORS.card, borderRadius: RADIUS.lg, padding: 14, ...SHADOW },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  cardIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: COLORS.brandSoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: COLORS.ink, fontSize: 15.5, fontWeight: '800' },
  cardSub: { color: COLORS.muted, fontSize: 12, marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: COLORS.faint, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  rowValue: { color: COLORS.ink, fontSize: 14.5, fontWeight: '800', marginTop: 1 },
  rowAction: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  rowActionText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  social: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.raised, borderRadius: RADIUS.md, padding: 9, paddingRight: 13 },
  socialLabel: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  socialHandle: { color: COLORS.muted, fontSize: 12, marginTop: 1 },
  rayons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rayon: { flexBasis: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.raised, borderRadius: RADIUS.md, padding: 9 },
  rayonIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rayonName: { color: COLORS.ink, fontSize: 13.5, fontWeight: '800' },
  rayonCount: { color: COLORS.muted, fontSize: 11.5, marginTop: 1 },
  cash: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.raised, borderRadius: RADIUS.md, padding: 9 },
  small: { color: COLORS.faint, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, marginTop: 14, marginBottom: 8 },
  secure: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  secureText: { color: COLORS.muted, fontSize: 12, fontWeight: '600' },
  copy: { color: COLORS.faint, fontSize: 11.5, textAlign: 'center', marginTop: 10 },
});
