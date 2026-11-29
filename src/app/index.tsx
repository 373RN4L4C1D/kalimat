import { router, useFocusEffect } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIBRARY } from '@/data/library';
import { type BookMeta, deleteBook, useBooks } from '@/lib/books';
import { deleteOwnText, useOwnTexts } from '@/lib/ownTexts';
import type { LibraryText } from '@/data/types';
import { C, F, START } from '@/theme';

type Item = { book?: BookMeta; text?: LibraryText };

const LEVELS = ['الكل', 'نصوصي', 'A1', 'A2'] as const;

export default function Library() {
  const insets = useSafeAreaInsets();
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('الكل');
  const own = useOwnTexts();
  const books = useBooks();
  useFocusEffect(own.reload);
  useFocusEffect(books.reload);
  const all: Item[] = [...books.books.map(book => ({ book })), ...[...own.texts, ...LIBRARY].map(text => ({ text }))];
  const items = all.filter(({ text }) =>
    level === 'الكل' || (level === 'نصوصي' ? !text || text.id.startsWith('own-') : !!text && !text.id.startsWith('own-') && text.level === level));

  const remove = (item: Item) => {
    const title = item.book?.title ?? item.text!.title;
    Alert.alert('حذف', `هل تريد حذف «${title}»؟`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        if (item.book) { await deleteBook(item.book.id); books.reload(); }
        else { await deleteOwnText(item.text!.id); own.reload(); }
      } },
    ]);
  };

  return (
    <FlatList
      data={items}
      keyExtractor={i => i.book?.id ?? i.text!.id}
      contentContainerStyle={[s.list, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}
      ListHeaderComponent={
        <View style={s.header}>
          <Text style={s.brand}>كلمات</Text>
          <Text style={s.tagline}>اقرأ الألمانية كلمة بكلمة</Text>
          <Pressable style={s.add} onPress={() => router.push('/add')}>
            <Text style={s.addLabel}>＋ نص جديد</Text>
          </Pressable>
          <View style={s.chips}>
            {LEVELS.map(l => (
              <Pressable key={l} onPress={() => setLevel(l)} style={[s.chip, level === l && s.chipOn]}>
                <Text style={[s.chipLabel, level === l && s.chipLabelOn]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      }
      renderItem={({ item: { book, text } }) => book ? (
        <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/book/${book.id}`)} onLongPress={() => remove({ book })}>
          <View style={s.cardTop}>
            <Text style={s.category}>📖 كتاب</Text>
          </View>
          <Text style={s.title}>{book.title}</Text>
          <Text style={s.meta}>صفحة {book.last + 1} من {book.pages}</Text>
        </Pressable>
      ) : (
        <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/reader/${text!.id}`)}
          onLongPress={text!.id.startsWith('own-') ? () => remove({ text }) : undefined}>
          <View style={s.cardTop}>
            {!text!.id.startsWith('own-') && <Text style={s.level}>{text!.level}</Text>}
            <Text style={s.category}>{text!.categoryAr}</Text>
          </View>
          <Text style={s.title}>{text!.title}</Text>
          <Text style={s.titleAr}>{text!.titleAr}</Text>
          <Text style={s.meta}>{text!.sentences.length} جمل</Text>
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 20, gap: 14 },
  header: { gap: 6, marginBottom: 10 },
  brand: { fontFamily: F.arBold, fontSize: 40, color: C.accent, textAlign: START },
  tagline: { fontFamily: F.ar, fontSize: 16, color: C.muted, textAlign: START },
  add: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 14 },
  addLabel: { fontFamily: F.arSemi, fontSize: 16, color: '#fff' },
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
  title: { fontFamily: F.deBold, fontSize: 22, color: C.text, textAlign: START, writingDirection: 'ltr' },
  titleAr: { fontFamily: F.ar, fontSize: 15, color: C.muted, textAlign: START },
  meta: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: START, marginTop: 4 },
});
