import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Token } from '@/data/types';
import { headword } from '@/lib/grammar';
import { say } from '@/lib/speech';
import { C, F, START } from '@/theme';

/** Small card for the tapped word: German word, Arabic meaning, Listen, Details. */
export function WordCard({ token, onDetails, onClose }: { token: Token; onDetails: () => void; onClose: () => void }) {
  return (
    <View style={s.card}>
      <Pressable onPress={onClose} hitSlop={10} style={s.close}>
        <Text style={s.closeX}>×</Text>
      </Pressable>
      <Text style={s.de}>{headword(token)}</Text>
      <Text style={s.ar}>{token.ar}</Text>
      <View style={s.row}>
        <Pressable style={[s.btn, s.ghost]} onPress={() => say(token.t)}>
          <Text style={s.ghostLabel}>🔊 استمع</Text>
        </Pressable>
        <Pressable style={[s.btn, s.solid]} onPress={onDetails}>
          <Text style={s.solidLabel}>التفاصيل</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.bg, borderRadius: 20, padding: 18, gap: 6,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 8,
    borderWidth: 1, borderColor: C.line,
  },
  close: { position: 'absolute', top: 8, left: 12, zIndex: 1 },
  closeX: { fontSize: 24, color: C.muted },
  de: { fontFamily: F.deBold, fontSize: 24, color: C.accent, textAlign: START, writingDirection: 'ltr' },
  ar: { fontFamily: F.arSemi, fontSize: 20, color: C.text, textAlign: START },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: { flex: 1, borderRadius: 14, paddingVertical: 11, alignItems: 'center' },
  ghost: { backgroundColor: C.surface },
  solid: { backgroundColor: C.accent },
  ghostLabel: { fontFamily: F.arSemi, fontSize: 15, color: C.text },
  solidLabel: { fontFamily: F.arSemi, fontSize: 15, color: '#fff' },
});
