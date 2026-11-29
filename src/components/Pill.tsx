import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, F } from '@/theme';

export type PillItem = { label: string; onPress: () => void; active?: boolean; latin?: boolean };

/** Dark floating pill toolbar with segmented buttons. */
export function Pill({ items }: { items: PillItem[] }) {
  return (
    <View style={s.pill}>
      {items.map((it, k) => (
        <View key={it.label} style={s.row}>
          {k > 0 && <View style={s.sep} />}
          <Pressable onPress={it.onPress} hitSlop={6} style={[s.btn, it.active && s.active]}>
            <Text style={[s.label, it.latin && s.latin, it.active && s.activeLabel]}>{it.label}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.pill, borderRadius: 999,
    paddingHorizontal: 6, paddingVertical: 6,
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  sep: { width: 1, height: 18, backgroundColor: '#3A3F45', marginHorizontal: 2 },
  btn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  active: { backgroundColor: C.accent },
  label: { color: C.pillText, fontFamily: F.arSemi, fontSize: 14 },
  latin: { fontFamily: F.deBold },
  activeLabel: { color: '#fff' },
});
