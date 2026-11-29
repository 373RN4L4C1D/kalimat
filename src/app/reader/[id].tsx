import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetailsSheet } from '@/components/DetailsSheet';
import { Pill } from '@/components/Pill';
import { WordCard } from '@/components/WordCard';
import type { Sentence, Token } from '@/data/types';
import { genderOf } from '@/lib/grammar';
import { useText } from '@/lib/ownTexts';
import { say, stopSpeaking } from '@/lib/speech';
import { C, F, START } from '@/theme';

const SIZES = [18, 21, 25];
type Sel = { s: number; i: number } | null;

export default function Reader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const text = useText(id);
  const insets = useSafeAreaInsets();
  const [sel, setSel] = useState<Sel>(null);
  const [details, setDetails] = useState(false);
  const [translate, setTranslate] = useState(false);
  const [colours, setColours] = useState(true);
  const [size, setSize] = useState(1);
  const [fav, setFav] = useState(false);

  useEffect(() => () => { stopSpeaking(); }, []);

  const token = sel && text ? text.sentences[sel.s].tokens[sel.i] : null;
  // a separable verb and its particle are one word: select both, show the verb
  const [main, particle] = useMemo(() => {
    if (!token || !sel || !text) return [null, undefined];
    const toks = text.sentences[sel.s].tokens;
    if (token.sepOf !== undefined) return [toks[token.sepOf], token];
    if (token.sepPart !== undefined) return [token, toks[token.sepPart]];
    return [token, undefined];
  }, [token, sel, text]);

  if (text === undefined) return <View style={s.screen} />;
  if (!text) return <Text style={s.missing}>النص غير موجود</Text>;

  const isSelected = (si: number, t: Token) =>
    !!sel && sel.s === si && (sel.i === t.i || (main?.i === t.i || particle?.i === t.i));

  const fontSize = SIZES[size];
  const renderSentence = (sent: Sentence, si: number) =>
    sent.tokens.map((t, k) => {
      const space = k === 0 || t.pos === 'PUNCT' ? '' : ' ';
      if (t.pos === 'PUNCT') return <Fragment key={k}>{t.t}</Fragment>;
      const g = colours ? genderOf(t) : undefined;
      const on = isSelected(si, t);
      return (
        <Fragment key={k}>
          {space}
          <Text
            onPress={() => setSel(on ? null : { s: si, i: t.i })}
            style={[g && { color: C[g] }, on && s.selected]}
            suppressHighlighting
          >
            {t.t}
          </Text>
        </Fragment>
      );
    });

  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={s.iconBtn}>
          <Text style={s.icon}>→</Text>
        </Pressable>
        <View style={s.headerText}>
          <Text style={s.title} numberOfLines={1}>{text.title}</Text>
          <Text style={s.subtitle} numberOfLines={1}>{text.titleAr}</Text>
        </View>
        <Pressable onPress={() => setFav(f => !f)} hitSlop={12} style={s.iconBtn}>
          <Text style={[s.icon, fav && { color: C.f }]}>{fav ? '♥' : '♡'}</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 220 }]} onScrollBeginDrag={() => setSel(null)}>
        <View style={s.chips}>
          <Text style={s.chip}>{text.categoryAr}</Text>
          <Text style={[s.chip, s.levelChip]}>{text.level}</Text>
        </View>

        {translate ? (
          text.sentences.map((sent, si) => (
            <View key={si} style={s.block}>
              <View style={s.blockRow}>
                <Text style={[s.de, { fontSize, lineHeight: fontSize * 1.6 }]}>{renderSentence(sent, si)}</Text>
                <Pressable onPress={() => say(sent.text)} hitSlop={10}>
                  <Text style={s.play}>▶</Text>
                </Pressable>
              </View>
              <Text style={s.ar}>{sent.ar}</Text>
            </View>
          ))
        ) : (
          <Text style={[s.de, { fontSize, lineHeight: fontSize * 1.75 }]}>
            {text.sentences.map((sent, si) => (
              <Fragment key={si}>{si > 0 ? ' ' : ''}{renderSentence(sent, si)}</Fragment>
            ))}
          </Text>
        )}

        {colours && (
          <View style={s.legend}>
            {(['m', 'f', 'n'] as const).map(g => (
              <Text key={g} style={[s.legendItem, { color: C[g] }]}>{{ m: 'der', f: 'die', n: 'das' }[g]}</Text>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: insets.bottom + 16 }]} pointerEvents="box-none">
        {main && (
          <View style={s.cardWrap}>
            <WordCard token={particle ? { ...main, t: `${main.t} … ${particle.t}` } : main}
              onDetails={() => setDetails(true)} onClose={() => setSel(null)} />
          </View>
        )}
        <View style={s.pills}>
          <Pill items={[
            { label: '▶', onPress: () => say(text.sentences.map(x => x.text).join(' ')) },
            { label: '■', onPress: () => { stopSpeaking(); } },
          ]} />
          <Pill items={[
            { label: 'Aa', latin: true, onPress: () => setSize(v => (v + 1) % SIZES.length) },
            { label: 'ألوان', active: colours, onPress: () => setColours(v => !v) },
            { label: 'ترجمة', active: translate, onPress: () => setTranslate(v => !v) },
          ]} />
        </View>
      </View>

      {details && main && (
        <DetailsSheet token={main} particle={particle} onClose={() => setDetails(false)} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  missing: { fontFamily: F.ar, fontSize: 18, textAlign: 'center', marginTop: 80 },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24, color: C.text },
  headerText: { flex: 1, alignItems: 'center' },
  title: { fontFamily: F.deBold, fontSize: 19, color: C.text },
  subtitle: { fontFamily: F.ar, fontSize: 13, color: C.muted },
  body: { paddingHorizontal: 22, paddingTop: 18, gap: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    fontFamily: F.arSemi, fontSize: 13, color: C.text, backgroundColor: C.surface,
    paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, overflow: 'hidden',
  },
  levelChip: { fontFamily: F.deBold, color: C.accent, backgroundColor: C.accentSoft },
  de: { fontFamily: F.de, color: C.text, textAlign: 'left', writingDirection: 'ltr', direction: 'ltr', flexShrink: 1 },
  selected: { backgroundColor: C.accentSoft, color: C.accent },
  block: { gap: 6, paddingBottom: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  blockRow: { flexDirection: 'row', direction: 'ltr', alignItems: 'flex-start', gap: 10 },
  play: { fontSize: 14, color: C.accent, paddingTop: 8 },
  ar: { fontFamily: F.ar, fontSize: 16, lineHeight: 28, color: C.muted, textAlign: START },
  legend: { flexDirection: 'row', gap: 14, direction: 'ltr', marginTop: 4 },
  legendItem: { fontFamily: F.deBold, fontSize: 14 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, gap: 12 },
  cardWrap: {},
  pills: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
