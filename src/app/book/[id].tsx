import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ReaderView } from '@/components/ReaderView';
import type { Sentence } from '@/data/types';
import { type BookMeta, loadPage, setLastPage, useBook } from '@/lib/books';
import { C, F } from '@/theme';

type PageState = { sentences?: Sentence[]; error?: string };

export default function Book() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  if (book === undefined) return <View style={s.screen} />;
  if (!book) return <Text style={s.missing}>الكتاب غير موجود</Text>;
  return <Pages book={book} />;
}

function Pages({ book }: { book: BookMeta }) {
  const [page, setPage] = useState(Math.min(book.last, book.pages - 1));
  const [state, setState] = useState<PageState>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({});
    setLastPage(book.id, page);
    loadPage(book, page).then(
      sentences => {
        if (alive) setState({ sentences });
        if (page + 1 < book.pages) loadPage(book, page + 1).catch(() => {}); // ready when the page is turned
      },
      e => alive && setState({ error: e instanceof Error ? e.message : String(e) }),
    );
    return () => { alive = false; };
  }, [book, page, attempt]);

  const go = (n: number) => setPage(Math.max(0, Math.min(book.pages - 1, n)));

  const footer = (
    <View style={s.footer}>
      {state.error ? (
        <View style={s.status}>
          <Text style={s.error}>تعذّر تحليل الصفحة: {state.error}</Text>
          <Pressable style={s.retry} onPress={() => setAttempt(a => a + 1)}>
            <Text style={s.retryLabel}>أعد المحاولة</Text>
          </Pressable>
        </View>
      ) : !state.sentences && (
        <View style={s.status}>
          <ActivityIndicator color={C.accent} />
          <Text style={s.hint}>جارٍ تحليل الصفحة…</Text>
        </View>
      )}
      <View style={s.nav}>
        <Pressable onPress={() => go(page - 1)} disabled={page === 0} hitSlop={10} style={page === 0 && s.off}>
          <Text style={s.navLabel}>→ السابقة</Text>
        </Pressable>
        <Text style={s.count}>{page + 1} / {book.pages}</Text>
        <Pressable onPress={() => go(page + 1)} disabled={page === book.pages - 1} hitSlop={10}
          style={page === book.pages - 1 && s.off}>
          <Text style={s.navLabel}>التالية ←</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <ReaderView title={book.title} subtitle={`صفحة ${page + 1} من ${book.pages}`}
      sentences={state.sentences ?? []} pageKey={page} footer={footer} />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  missing: { fontFamily: F.ar, fontSize: 18, textAlign: 'center', marginTop: 80 },
  footer: { gap: 18, marginTop: 8 },
  status: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  hint: { fontFamily: F.ar, fontSize: 14, color: C.muted },
  error: { fontFamily: F.ar, fontSize: 14, color: C.f, textAlign: 'center' },
  retry: { backgroundColor: C.accent, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 10 },
  retryLabel: { fontFamily: F.arSemi, fontSize: 15, color: '#fff' },
  nav: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line,
  },
  navLabel: { fontFamily: F.arSemi, fontSize: 16, color: C.accent, paddingVertical: 6 },
  count: { fontFamily: F.de, fontSize: 14, color: C.muted },
  off: { opacity: 0.3 },
});
