import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ReaderView } from '@/components/ReaderView';
import type { Sentence } from '@/data/types';
import { C, F } from '@/theme';

type PageState = { sentences?: Sentence[]; error?: string };

type Props = {
  id: string;
  title: string;
  pages: number;
  start: number;
  load: (n: number) => Promise<Sentence[]>;
  onPage: (n: number) => void;
  loadingLabel: string;
  chips?: { label: string; level?: boolean }[];
};

/** A text in pages: loads the page being read and the next one in the background. */
export function PagedReader({ id, title, pages, start, load, onPage, loadingLabel, chips }: Props) {
  const [page, setPage] = useState(Math.min(start, pages - 1));
  const [state, setState] = useState<PageState>({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({});
    onPage(page);
    load(page).then(
      sentences => {
        if (alive) setState({ sentences });
        if (page + 1 < pages) load(page + 1).catch(() => {}); // ready when the page is turned
      },
      e => alive && setState({ error: e instanceof Error ? e.message : String(e) }),
    );
    return () => { alive = false; };
  }, [id, page, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (n: number) => setPage(Math.max(0, Math.min(pages - 1, n)));

  const footer = (
    <View style={s.footer}>
      {state.error ? (
        <View style={s.status}>
          <Text style={s.error}>
            {state.error === 'LOGIN' ? 'لتحليل هذه الصفحة سجّلي الدخول بحساب Google من شاشة «نص جديد».' : `تعذّر تحميل الصفحة: ${state.error}`}
          </Text>
          <Pressable style={s.retry} onPress={() => setAttempt(a => a + 1)}>
            <Text style={s.retryLabel}>أعد المحاولة</Text>
          </Pressable>
        </View>
      ) : !state.sentences && (
        <View style={s.status}>
          <ActivityIndicator color={C.accent} />
          <Text style={s.hint}>{loadingLabel}</Text>
        </View>
      )}
      <View style={s.nav}>
        <Pressable onPress={() => go(page - 1)} disabled={page === 0} hitSlop={10} style={page === 0 && s.off}>
          <Text style={s.navLabel}>→ السابقة</Text>
        </Pressable>
        <Text style={s.count}>{page + 1} / {pages}</Text>
        <Pressable onPress={() => go(page + 1)} disabled={page === pages - 1} hitSlop={10}
          style={page === pages - 1 && s.off}>
          <Text style={s.navLabel}>التالية ←</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <ReaderView title={title} subtitle={`صفحة ${page + 1} من ${pages}`} chips={page === 0 ? chips : undefined}
      sentences={state.sentences ?? []} pageKey={page} footer={footer} />
  );
}

const s = StyleSheet.create({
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
