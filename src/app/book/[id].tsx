import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PagedReader } from '@/components/PagedReader';
import { loadPage, setLastPage, useBook } from '@/lib/books';
import { C, F } from '@/theme';

export default function Book() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  if (book === undefined) return <View style={s.screen} />;
  if (!book) return <Text style={s.missing}>الكتاب غير موجود</Text>;
  return (
    <PagedReader id={book.id} title={book.title} pages={book.pages} start={book.last}
      load={n => loadPage(book, n)} onPage={n => setLastPage(book.id, n)} loadingLabel="جارٍ تحليل الصفحة…" />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  missing: { fontFamily: F.ar, fontSize: 18, textAlign: 'center', marginTop: 80 },
});
