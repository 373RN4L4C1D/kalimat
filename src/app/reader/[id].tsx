import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { ReaderView } from '@/components/ReaderView';
import { useText } from '@/lib/ownTexts';
import { C, F } from '@/theme';

export default function Reader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const text = useText(id);
  if (text === undefined) return <View style={s.screen} />;
  if (!text) return <Text style={s.missing}>النص غير موجود</Text>;
  return (
    <ReaderView title={text.title} subtitle={text.titleAr} sentences={text.sentences}
      chips={text.id.startsWith('own-') ? [] : [{ label: text.categoryAr }, { label: text.level, level: true }]} />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  missing: { fontFamily: F.ar, fontSize: 18, textAlign: 'center', marginTop: 80 },
});
