// Logo Jaay ak Jënd (« vendre et acheter » en wolof) : mêmes tracés et couleurs que le site
// (src/components/brand/Logo.jsx et src/utils/brand.js). Le J de la marque, coiffé du tréma doré du « ë » de Jënd.
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS, FONTS, sheet } from '../theme';

const MARK_J = 'M46.5 25.5V39.5A14.5 14.5 0 0 1 17.5 39.5';
const MARK_DOTS = [[28.5, 11], [46.5, 11]];

// onDark : J un peu plus clair, pour un fond sombre.
export function LogoMark({ size = 40, onDark = false }) {
  const ink = onDark ? ['#c3baff', '#8a7cf1', '#6a58e8'] : ['#8a7cf1', '#5b48e0', '#3b2fc9'];
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Jaay ak Jënd">
      <Defs>
        <LinearGradient id="jjInk" x1="16" y1="18" x2="48" y2="58" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={ink[0]} />
          <Stop offset="0.6" stopColor={ink[1]} />
          <Stop offset="1" stopColor={ink[2]} />
        </LinearGradient>
        <LinearGradient id="jjGold" x1="20" y1="3" x2="54" y2="18" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#fde68a" />
          <Stop offset="0.55" stopColor="#f6c768" />
          <Stop offset="1" stopColor="#ef8f5b" />
        </LinearGradient>
      </Defs>
      <Path d={MARK_J} fill="none" stroke="url(#jjInk)" strokeWidth={10.5} strokeLinecap="round" />
      {MARK_DOTS.map(([cx, cy]) => <Circle key={cx} cx={cx} cy={cy} r={5.8} fill="url(#jjGold)" />)}
    </Svg>
  );
}

// Nom de la marque : « Jaay », « ak » en italique doré, « Jënd » en indigo.
export function Wordmark({ size = 24, light = false, style }) {
  return (
    <Text style={[styles.text, { fontSize: size }, style]}>
      <Text style={{ color: light ? '#ffffff' : COLORS.ink }}>Jaay </Text>
      <Text style={{ fontFamily: FONTS.editorial, fontWeight: 'normal', letterSpacing: 0, color: light ? '#f6c768' : '#d48f2f' }}>ak</Text>
      <Text style={{ color: light ? '#cfcbfb' : COLORS.brand }}> Jënd</Text>
    </Text>
  );
}

// Symbole + nom. light : texte clair et pastille sombre derrière le symbole (sur une photo ou un dégradé chargé).
export default function Logo({ size = 40, textSize = 24, light = false }) {
  return (
    <View style={styles.row}>
      {light ? <View style={[styles.markBox, { width: size + 8, height: size + 8, borderRadius: (size + 8) / 3 }]}><LogoMark size={size} onDark /></View> : <LogoMark size={size} />}
      <Wordmark size={textSize} light={light} />
    </View>
  );
}

const styles = sheet({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markBox: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '900', letterSpacing: -0.8 },
});
