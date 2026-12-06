import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createBook } from '@/lib/books';
import { paginate } from '@/lib/paginate';
import { signInWithGoogle, signOut, useSession } from '@/lib/auth';
import { analyseAndSave, importFile } from '@/lib/ownTexts';
import { C, F, START } from '@/theme';

const MAX = 4000;

export default function AddText() {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState<{ name: string; text: string } | null>(null); // long import, kept out of the text box

  const long = file?.text ?? (text.length > MAX ? text : null); // too long for one analysis: read as a book
  const pages = useMemo(() => (long ? paginate(long).length : 0), [long]);
  const session = useSession();
  const [signing, setSigning] = useState(false);

  async function signIn() {
    setError(null); setSigning(true);
    try { await signInWithGoogle(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    setSigning(false);
  }

  async function pickFile() {
    setError(null); setReading(true);
    try {
      const picked = await importFile();
      if (picked) {
        if (picked.text.length > MAX) setFile(picked); else { setFile(null); setText(picked.text); }
        if (!title.trim()) setTitle(picked.name);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg === 'EMPTY' ? 'لا يحتوي الملف على نص قابل للقراءة (ربما صورة ممسوحة ضوئيًا).' : `تعذّرت قراءة الملف: ${msg}`);
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    setBusy(true); setError(null);
    try {
      if (long) {
        const id = await createBook(title.trim() || file?.name || 'كتاب', long);
        router.replace(`/book/${id}`);
      } else {
        const t = await analyseAndSave(title.trim(), text.trim());
        router.replace(`/reader/${t.id}`);
      }
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
      setBusy(false);
    }
  }

  const ready = (long !== null || text.trim().length > 0) && !busy;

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
        {session === null ? (
          <View style={s.login}>
            <Text style={s.loginText}>
              لتحليل نصوصك الخاصة، سجّلي الدخول مرة واحدة بحساب Google. تُحفظ نصوصك أيضًا بشكل خاص على الإنترنت، فلا تضيع إذا غيّرتِ هاتفك.
            </Text>
            <Pressable style={s.loginBtn} onPress={signIn} disabled={signing}>
              {signing ? <ActivityIndicator color="#fff" /> : <Text style={s.loginLabel}>تسجيل الدخول بحساب Google</Text>}
            </Pressable>
            {error && <Text style={s.error}>تعذّر ذلك: {error}</Text>}
          </View>
        ) : session && (
          <Text style={s.account} numberOfLines={1}>
            {session.user.email} · <Text style={s.signOut} onPress={() => signOut()}>تسجيل الخروج</Text>
          </Text>
        )}
        {session && (<>
        <Text style={s.label}>العنوان (اختياري)</Text>
        <TextInput style={[s.input, title ? s.de : s.ar]} value={title} onChangeText={setTitle}
          placeholder="مثلًا: رسالة من مكتب العمل" placeholderTextColor={C.muted} editable={!busy} />

        <Pressable style={s.import} onPress={pickFile} disabled={busy || reading}>
          {reading ? <ActivityIndicator color={C.accent} /> : <Text style={s.importLabel}>📄 استيراد ملف</Text>}
        </Pressable>
        <Text style={s.formats}>PDF · EPUB · DOCX · ODT · TXT · HTML</Text>

        {!file && (
          <View style={s.or}>
            <View style={s.orLine} />
            <Text style={s.orText}>أو</Text>
            <View style={s.orLine} />
          </View>
        )}

        {file ? (
          <View style={s.book}>
            <Text style={s.bookIcon}>📖</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.bookName} numberOfLines={2}>{file.name}</Text>
              <Text style={s.bookMeta}>عدد الصفحات: {pages}</Text>
            </View>
            <Pressable onPress={() => setFile(null)} hitSlop={12} disabled={busy}>
              <Text style={s.icon}>×</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={s.label}>الصق النص الألماني</Text>
            <TextInput style={[s.input, text ? s.de : s.ar, s.area]} value={text} onChangeText={setText} multiline
              textAlignVertical="top" placeholder="الصق النص هنا أو اكتبه…" placeholderTextColor={C.muted} editable={!busy} />
            <Text style={s.count}>{text.length} / {MAX}</Text>
          </>
        )}
        {long && <Text style={s.hint}>النص طويل، فيُفتح ككتاب: تُحلَّل كل صفحة عند قراءتها فقط.</Text>}

        {error && <Text style={s.error}>تعذّر ذلك: {error}</Text>}

        <Pressable style={[s.button, !ready && s.buttonOff]} onPress={submit} disabled={!ready}>
          {busy ? (
            <View style={s.busy}>
              <ActivityIndicator color="#fff" />
              <Text style={s.buttonLabel}>{long ? 'جارٍ التحضير…' : 'جارٍ التحليل… قد يستغرق دقيقة'}</Text>
            </View>
          ) : (
            <Text style={s.buttonLabel}>{long ? 'افتح ككتاب' : 'حلّل النص'}</Text>
          )}
        </Pressable>
        <Text style={s.hint}>يُحلَّل النص بالذكاء الاصطناعي، وقد تحتوي النتيجة على أخطاء.</Text>
        </>)}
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
  ar: { fontFamily: F.ar, textAlign: START },
  area: { minHeight: 240 },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 6 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.line },
  orText: { fontFamily: F.arSemi, fontSize: 15, color: C.muted },
  import: {
    borderWidth: 1.5, borderColor: C.accent, borderStyle: 'dashed', borderRadius: 16,
    paddingVertical: 14, alignItems: 'center', marginTop: 4,
  },
  importLabel: { fontFamily: F.arSemi, fontSize: 16, color: C.accent },
  formats: { fontFamily: F.de, fontSize: 12, color: C.muted, textAlign: 'center', marginBottom: 8 },
  book: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface,
    borderRadius: 16, padding: 16, marginTop: 4,
  },
  bookIcon: { fontSize: 28 },
  bookName: { fontFamily: F.deBold, fontSize: 17, color: C.text, textAlign: START, writingDirection: 'ltr' },
  bookMeta: { fontFamily: F.ar, fontSize: 13, color: C.muted, textAlign: START },
  count: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: START },
  login: { backgroundColor: C.surface, borderRadius: 18, padding: 18, gap: 14, marginTop: 4 },
  loginText: { fontFamily: F.ar, fontSize: 15, lineHeight: 25, color: C.text, textAlign: START },
  loginBtn: { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  loginLabel: { fontFamily: F.arSemi, fontSize: 16, color: '#fff' },
  account: { fontFamily: F.ar, fontSize: 13, color: C.muted, textAlign: START },
  signOut: { color: C.accent, textDecorationLine: 'underline' },
  error: { fontFamily: F.ar, fontSize: 14, color: C.f, textAlign: START },
  button: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  buttonOff: { opacity: 0.45 },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  buttonLabel: { fontFamily: F.arSemi, fontSize: 16, color: '#fff' },
  hint: { fontFamily: F.ar, fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 4 },
});
