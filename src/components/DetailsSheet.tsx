import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Token } from '@/data/types';
import { CASE_AR, FORM_AR, GENDER_AR, PERSON_AR, POS_AR, headword } from '@/lib/grammar';
import { say } from '@/lib/speech';
import { ARTICLE, C, END, F, START } from '@/theme';

const PART_AR = { prefix: 'بادئة', stem: 'جذر', ending: 'نهاية' } as const;

function Row({ label, value, latin }: { label: string; value: string; latin?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={[s.rowValue, latin && s.latin]}>{value}</Text>
    </View>
  );
}

/** Bottom sheet with everything we know about one word in this sentence. */
export function DetailsSheet({ token, particle, onClose }: { token: Token | null; particle?: Token; onClose: () => void }) {
  if (!token) return null;
  const parts = token.parts ?? [{ s: token.t, role: 'stem' as const }];
  const roles = [...new Set(parts.map(p => p.role))];
  const shown = particle ? `${token.t} … ${particle.t}` : token.t;
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.grabber} />
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.pos}>{POS_AR[token.pos]}</Text>
          <View style={s.word}>
            {parts.map((p, k) => (
              <Text key={k} style={[s.part, { color: C[p.role] }]}>{p.s}</Text>
            ))}
            {particle && <Text style={[s.part, { color: C.prefix }]}>{' … '}{particle.t}</Text>}
          </View>
          {parts.length > 1 && (
            <View style={s.key}>
              {roles.map(r => (
                <View key={r} style={s.keyItem}>
                  <View style={[s.dot, { backgroundColor: C[r] }]} />
                  <Text style={s.keyLabel}>{PART_AR[r]}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={s.meaning}>{token.ar}</Text>

          <View style={s.table}>
            <Row label="الصيغة المعجمية" value={headword(token)} latin />
            {token.contraction && <Row label="اختصار" value={`${token.t} = ${token.contraction.join(' + ')}`} latin />}
            {token.pos === 'NOUN' && token.gender && (
              <Row label="الجنس" value={`${GENDER_AR[token.gender]} · ${ARTICLE[token.gender]}`} />
            )}
            {token.pos === 'NOUN' && (
              <Row label="الجمع" value={token.plural ? `die ${token.plural}` : '—'} latin={!!token.plural} />
            )}
            {token.case && <Row label="الحالة في هذه الجملة" value={CASE_AR[token.case]} />}
            {token.form && !token.sep && <Row label="الصيغة" value={FORM_AR[token.form]} />}
            {token.person && token.pos === 'VERB' && <Row label="الضمير" value={PERSON_AR[token.person]} />}
            {particle && <Row label="فعل منفصل" value={shown} latin />}
          </View>

          {token.note && <Text style={s.note}>{token.note}</Text>}

          <View style={s.buttons}>
            <Pressable style={[s.btn, s.ghost]} onPress={() => say(headword(token))}>
              <Text style={s.ghostLabel}>🔊 استمع</Text>
            </Pressable>
            <Pressable style={[s.btn, s.ghost]} onPress={() => say(headword(token), true)}>
              <Text style={s.ghostLabel}>🐢 ببطء</Text>
            </Pressable>
            <Pressable style={[s.btn, s.solid]} onPress={onClose}>
              <Text style={s.solidLabel}>إغلاق</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.35)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, maxHeight: '85%',
    backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, direction: 'rtl',
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 10 },
  body: { padding: 24, paddingBottom: 36, gap: 14 },
  pos: {
    alignSelf: 'flex-start', fontFamily: F.arSemi, fontSize: 13, color: C.accent,
    backgroundColor: C.accentSoft, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, overflow: 'hidden',
  },
  word: { flexDirection: 'row', direction: 'ltr', alignSelf: 'flex-start', flexWrap: 'wrap' },
  part: { fontFamily: F.deBold, fontSize: 38 },
  key: { flexDirection: 'row', gap: 16 },
  keyItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  keyLabel: { fontFamily: F.ar, fontSize: 13, color: C.muted },
  meaning: { fontFamily: F.arBold, fontSize: 24, color: C.text, textAlign: START },
  table: { backgroundColor: C.surface, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 6 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line,
  },
  rowLabel: { fontFamily: F.ar, fontSize: 14, color: C.muted, textAlign: START },
  rowValue: { fontFamily: F.arSemi, fontSize: 15, color: C.text, flexShrink: 1, textAlign: END },
  latin: { fontFamily: F.deBold, writingDirection: 'ltr' },
  note: { fontFamily: F.ar, fontSize: 15, lineHeight: 26, color: C.text, textAlign: START },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 6 },
  btn: { flex: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ghost: { backgroundColor: C.surface },
  solid: { backgroundColor: C.accent },
  ghostLabel: { fontFamily: F.arSemi, fontSize: 15, color: C.text },
  solidLabel: { fontFamily: F.arSemi, fontSize: 15, color: '#fff' },
});
