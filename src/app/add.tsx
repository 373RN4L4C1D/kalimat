import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { analyseAndSave } from '@/lib/ownTexts';
import { C, F, START } from '@/theme';

const MAX = 4000;

export default function AddText() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true); setError(null);
    try {
      const t = await analyseAndSave(title.trim(), text.trim());
      router.replace(`/reader/${t.id}`);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
      setBusy(false);
    }
  }

  const ready = text.trim().length > 0 && text.length <= MAX && !busy;

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={s.iconBtn} disabled={busy}>
          <Text style={s.icon}>→</Text>
        </Pressable>
        <Text style={s.headerTitle}>نص جديد</Text>
        <View style={s.iconBtn} />
      </View>

      <ScrollView contentContainerStyle={[s.body, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>العنوان (اختياري)</Text>
        <TextInput style={[s.input, s.de]} value={title} onChangeText={setTitle} placeholder="z. B. Brief vom Jobcenter"
          placeholderTextColor={C.muted} editable={!busy} />

        <Text style={s.label}>النص الألماني</Text>
        <TextInput style={[s.input, s.de, s.area]} value={text} onChangeText={setText} multiline textAlignVertical="top"
          placeholder="Füge hier einen deutschen Text ein …" placeholderTextColor={C.muted} editable={!busy} />
        <Text style={[s.count, text.length > MAX && { color: C.f }]}>{text.length} / {MAX}</Text>

        {error && <Text style={s.error}>تعذّر التحليل: {error}</Text>}

        <Pressable style={[s.button, !ready && s.buttonOff]} onPress={submit} disabled={!ready}>
          {busy ? (
            <View style={s.busy}>
              <ActivityIndicator color="#fff" />
              <Text style={s.buttonLabel}>جارٍ التحليل… قد يستغرق دقيقة</Text>
            </View>
          ) : (
            <Text style={s.buttonLabel}>حلّل النص</Text>
          )}
        </Pressable>
        <Text style={s.hint}>يُحلَّل النص بالذكاء الاصطناعي، وقد تحتوي النتيجة على أخطاء.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line,
  },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 24, color: C.text },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: F.arBold, fontSize: 18, color: C.text },
  body: { padding: 20, gap: 10 },
  label: { fontFamily: F.arSemi, fontSize: 14, color: C.muted, textAlign: START },
  input: {
    backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12,
    fontSize: 17, color: C.text, marginBottom: 6,
  },
  de: { fontFamily: F.de, textAlign: 'left', writingDirection: 'ltr', direction: 'ltr' },
  area: { minHeight: 240 },
  count: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: START },
  error: { fontFamily: F.ar, fontSize: 14, color: C.f, textAlign: START },
  button: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  buttonOff: { opacity: 0.45 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  buttonLabel: { fontFamily: F.arSemi, fontSize: 16, color: '#fff' },
  hint: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 4 },
});
