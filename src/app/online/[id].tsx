import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PagedReader } from '@/components/PagedReader';
import { findEntry, getOnlineLast, loadOnlinePage, type OnlineEntry, setOnlineLast } from '@/lib/online';
import { C, F } from '@/theme';

export default function OnlineText() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entry, setEntry] = useState<{ e: OnlineEntry; last: number } | null | undefined>(undefined);
  useEffect(() => {
    (async () => {
      const e = await findEntry(id);
      setEntry(e ? { e, last: await getOnlineLast(id) } : null);
    })();
  }, [id]);
  if (entry === undefined) return <View style={s.screen} />;
  if (!entry) return <Text style={s.missing}>النص غير موجود</Text>;
  const { e, last } = entry;
  return (
    <PagedReader id={e.id} title={e.title} pages={e.pages} start={last}
      load={n => loadOnlinePage(e, n)} onPage={n => setOnlineLast(e.id, n)} loadingLabel="جارٍ التحميل…"
      chips={[{ label: e.categoryAr }, { label: e.level, level: true }]} />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  missing: { fontFamily: F.ar, fontSize: 18, textAlign: 'center', marginTop: 80 },
});
