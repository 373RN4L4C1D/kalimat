import { router } from 'expo-router';
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DetailsSheet } from '@/components/DetailsSheet';
import { Pill } from '@/components/Pill';
import { WordCard } from '@/components/WordCard';
import type { Sentence, Token } from '@/data/types';
import { genderOf } from '@/lib/grammar';
import { onMissingGermanVoice, openVoiceSettings, say, stopSpeaking } from '@/lib/speech';
import { C, F, START } from '@/theme';

const SIZES = [18, 21, 25];
type Sel = { s: number; i: number } | null;

type Props = {
  title: string;
  subtitle: string;
  chips?: { label: string; level?: boolean }[];
  sentences: Sentence[];
  pageKey?: string | number;  // a new page: clear the selection, scroll to the top
  footer?: ReactNode;         // shown below the text (page navigation)
};

/** The reading screen: tappable words, word card, details, translation, colours, size, audio. */
export function ReaderView({ title, subtitle, chips = [], sentences, pageKey, footer }: Props) {
  const insets = useSafeAreaInsets();
  const [sel, setSel] = useState<Sel>(null);
  const [details, setDetails] = useState(false);
  const [translate, setTranslate] = useState(false);
  const [colours, setColours] = useState(true);
  const [size, setSize] = useState(1);
  const [fav, setFav] = useState(false);

  const scroll = useRef<ScrollViewInstance>(null);
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => onMissingGermanVoice(() => setNoVoice(true)), []);

  useEffect(() => () => { stopSpeaking(); }, []);
  useEffect(() => {
    setSel(null); setDetails(false); stopSpeaking();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pageKey]);

  const token = sel ? sentences[sel.s]?.tokens[sel.i] ?? null : null;
  // a separable verb and its particle are one word: select both, show the verb
  const [main, particle] = useMemo(() => {
    if (!token || !sel) return [null, undefined];
    const toks = sentences[sel.s].tokens;
    if (token.sepOf !== undefined) return [toks[token.sepOf], token];
    if (token.sepPart !== undefined) return [token, toks[token.sepPart]];
    return [token, undefined];
  }, [token, sel, sentences]);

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
          <Text style={s.title} numberOfLines={1}>{title}</Text>
          <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text>
        </View>
        <Pressable onPress={() => setFav(f => !f)} hitSlop={12} style={s.iconBtn}>
          <Text style={[s.icon, fav && { color: C.f }]}>{fav ? '♥' : '♡'}</Text>
        </Pressable>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 220 }]} onScrollBeginDrag={() => setSel(null)}>
        {chips.length > 0 && (
          <View style={s.chips}>
            {chips.map(c => <Text key={c.label} style={[s.chip, c.level && s.levelChip]}>{c.label}</Text>)}
          </View>
        )}

        {translate ? (
          sentences.map((sent, si) => (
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
          <View>
            {sentences.map((sent, si) => (
              <Text key={si} style={[s.de, { fontSize, lineHeight: fontSize * 1.6 }, si > 0 && sent.para && { marginTop: fontSize * 0.9 }]}>
                {renderSentence(sent, si)}
              </Text>
            ))}
          </View>
        )}

        {colours && sentences.length > 0 && (
          <View style={s.legend}>
            {(['m', 'f', 'n'] as const).map(g => (
              <Text key={g} style={[s.legendItem, { color: C[g] }]}>{{ m: 'der', f: 'die', n: 'das' }[g]}</Text>
            ))}
          </View>
        )}

        {footer}
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: insets.bottom + 16 }]} pointerEvents="box-none">
        {noVoice && (
          <View style={s.voice}>
            <Text style={s.voiceText}>لا يوجد صوت ألماني على الهاتف، لذلك يُقرأ النص بلكنة أخرى. ثبّت اللغة الألمانية في إعدادات تحويل النص إلى كلام.</Text>
            <View style={s.voiceRow}>
              <Pressable onPress={() => { setNoVoice(false); openVoiceSettings(); }} style={s.voiceBtn}>
                <Text style={s.voiceBtnLabel}>فتح الإعدادات</Text>
              </Pressable>
              <Pressable onPress={() => setNoVoice(false)} hitSlop={10}>
                <Text style={s.voiceLater}>لاحقًا</Text>
              </Pressable>
            </View>
          </View>
        )}
        {main && (
          <View style={s.cardWrap}>
            <WordCard token={particle ? { ...main, t: `${main.t} … ${particle.t}` } : main}
              onDetails={() => setDetails(true)} onClose={() => setSel(null)} />
          </View>
        )}
        <View style={s.pills}>
          <Pill items={[
            { label: '▶', onPress: () => say(sentences.map(x => x.text).join(' ')) },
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
  voice: { backgroundColor: C.text, borderRadius: 18, padding: 16, gap: 12 },
  voiceText: { fontFamily: F.ar, fontSize: 15, lineHeight: 24, color: '#fff', textAlign: START },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  voiceBtn: { backgroundColor: C.accent, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 9 },
  voiceBtnLabel: { fontFamily: F.arSemi, fontSize: 15, color: '#fff' },
  voiceLater: { fontFamily: F.ar, fontSize: 15, color: '#fff', opacity: 0.8 },
  pills: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
