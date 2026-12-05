import { router, useFocusEffect } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LIBRARY } from '@/data/library';
import { type BookMeta, deleteBook, useBooks } from '@/lib/books';
import { deleteOwnText, useOwnTexts } from '@/lib/ownTexts';
import { type OnlineEntry, useOnlineLibrary } from '@/lib/online';
import type { LibraryText } from '@/data/types';
import { C, F, START } from '@/theme';

type Item = { book?: BookMeta; text?: LibraryText; online?: OnlineEntry };

const ALL = 'الكل', MINE = 'نصوصي';

export default function Library() {
  const insets = useSafeAreaInsets();
  const [level, setLevel] = useState(ALL);
  const own = useOwnTexts();
  const books = useBooks();
  const online = useOnlineLibrary();
  useFocusEffect(own.reload);
  useFocusEffect(books.reload);
  useFocusEffect(online.reload);

  // the online library; the texts built into the app only until it has been loaded once
  const shared: Item[] = online.entries.length
    ? online.entries.map(o => ({ online: o }))
    : LIBRARY.map(text => ({ text }));
  const mine: Item[] = [...books.books.map(book => ({ book })), ...own.texts.map(text => ({ text }))];
  const levelOf = (i: Item) => i.online?.level ?? i.text?.level;
  const levels = [...new Set(shared.map(levelOf))].filter(Boolean).sort() as string[];
  const chips = [ALL, ...(mine.length ? [MINE] : []), ...levels];
  const items = level === ALL ? [...mine, ...shared] : level === MINE ? mine : shared.filter(i => levelOf(i) === level);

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
      keyExtractor={i => i.book?.id ?? i.online?.id ?? i.text!.id}
      contentContainerStyle={[s.list, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }]}
      ListHeaderComponent={
        <View style={s.header}>
          <Text style={s.brand}>كلمات</Text>
          <Text style={s.tagline}>اقرأ الألمانية كلمة بكلمة</Text>
          <Pressable style={s.add} onPress={() => router.push('/add')}>
            <Text style={s.addLabel}>＋ نص جديد</Text>
          </Pressable>
          <View style={s.chips}>
            {chips.map(l => (
              <Pressable key={l} onPress={() => setLevel(l)} style={[s.chip, level === l && s.chipOn]}>
                <Text style={[s.chipLabel, level === l && s.chipLabelOn]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      }
      ListEmptyComponent={online.state === 'offline' && !shared.length
        ? <Text style={s.meta}>لا يوجد اتصال بالإنترنت.</Text> : undefined}
      renderItem={({ item: { book, text, online: o } }) => o ? (
        <Pressable style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
          onPress={() => router.push(`/online/${o.id}`)}>
          <View style={s.cardTop}>
            <Text style={s.level}>{o.level}</Text>
            <Text style={s.category}>{o.categoryAr}</Text>
          </View>
          <Text style={s.title}>{o.title}</Text>
          <Text style={s.titleAr}>{o.titleAr}</Text>
          <Text style={s.meta}>
            {online.last[o.id] ? `صفحة ${online.last[o.id] + 1} من ${o.pages}` : `${o.pages} ${o.pages === 1 ? 'صفحة' : 'صفحات'}`}
          </Text>
        </Pressable>
      ) : book ? (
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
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
