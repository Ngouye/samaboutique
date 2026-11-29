// Logo d'un opérateur de paiement mobile (mêmes images que le site) ; les autres ont une pastille de couleur.
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { FONTS, sheet } from '../theme';

const LOGOS = {
  wave: require('../../assets/logos/wave.png'),
  orange_money: require('../../assets/logos/orange-money.svg'),
};

export default function OperatorBadge({ channel, size = 30 }) {
  const logo = LOGOS[channel.id];
  return logo ? (
    <View style={[styles.badge, { width: size, height: size }]}><Image source={logo} style={{ width: size - 6, height: size - 6 }} contentFit="contain" /></View>
  ) : (
    <View style={[styles.badge, { width: size, height: size, backgroundColor: channel.tint }]}>
      <Text style={{ color: channel.ink, fontSize: size * 0.34, fontFamily: FONTS.extrabold }}>{channel.monogram}</Text>
    </View>
  );
}

const styles = sheet({
  badge: { borderRadius: 9, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
});
