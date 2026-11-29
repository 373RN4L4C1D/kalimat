import { StatusBar } from 'expo-status-bar';
import { I18nManager, StyleSheet, Text, View } from 'react-native';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>كلمات</Text>
      <Text style={styles.subtitle}>Kalimat · v0.1.0</Text>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 48, fontWeight: '700', color: '#0F9D6E' },
  subtitle: { marginTop: 8, fontSize: 16, color: '#6B7280' },
});
