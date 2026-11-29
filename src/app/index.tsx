import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIBRARY } from '@/data/library';
import { C, F } from '@/theme';

const LEVELS = ['الكل', 'A1', 'A2'] as const;

export default function Library() {
  const insets = useSafeAreaInsets();
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('الكل');
  const texts = LIBRARY.filter(t => level === 'الكل' || t.level === level);

  return (
    <FlatList
      data={texts}
      keyExtractor={t => t.id}
      contentContainerStyle={[s.list, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}
      ListHeaderComponent={
        <View style={s.header}>
          <Text style={s.brand}>كلمات</Text>
          <Text style={s.tagline}>اقرأ الألمانية كلمة بكلمة</Text>
          <View style={s.chips}>
            {LEVELS.map(l => (
              <Pressable key={l} onPress={() => setLevel(l)} style={[s.chip, level === l && s.chipOn]}>
                <Text style={[s.chipLabel, level === l && s.chipLabelOn]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]} onPress={() => router.push(`/reader/${item.id}`)}>
          <View style={s.cardTop}>
            <Text style={s.level}>{item.level}</Text>
            <Text style={s.category}>{item.categoryAr}</Text>
          </View>
          <Text style={s.title}>{item.title}</Text>
          <Text style={s.titleAr}>{item.titleAr}</Text>
          <Text style={s.meta}>{item.sentences.length} جمل</Text>
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 20, gap: 14 },
  header: { gap: 6, marginBottom: 10 },
  brand: { fontFamily: F.arBold, fontSize: 40, color: C.accent, textAlign: 'right' },
  tagline: { fontFamily: F.ar, fontSize: 16, color: C.muted, textAlign: 'right' },
  chips: { flexDirection: 'row', gap: 8, marginTop: 14 },
  chip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, backgroundColor: C.surface },
  chipOn: { backgroundColor: C.pill },
  chipLabel: { fontFamily: F.arSemi, fontSize: 14, color: C.text },
  chipLabelOn: { color: '#fff' },
  card: { backgroundColor: C.surface, borderRadius: 22, padding: 18, gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  level: {
    fontFamily: F.deBold, fontSize: 12, color: C.accent, backgroundColor: C.accentSoft,
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden',
  },
  category: { fontFamily: F.ar, fontSize: 13, color: C.muted },
  title: { fontFamily: F.deBold, fontSize: 22, color: C.text, textAlign: 'right', writingDirection: 'ltr' },
  titleAr: { fontFamily: F.ar, fontSize: 15, color: C.muted, textAlign: 'right' },
  meta: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: 'right', marginTop: 4 },
});
