import * as Speech from 'expo-speech';
import { Linking, Platform } from 'react-native';
import { pickGermanVoice } from './voice.ts';

// Asking only for language 'de-DE' lets Android fall back to the default (often English) voice
// when no German one is installed. So we pick an installed German voice explicitly.
let voice: string | null = null;
const missing = new Set<() => void>();

async function germanVoice(): Promise<string | null> {
  if (voice) return voice;
  voice = pickGermanVoice(await Speech.getAvailableVoicesAsync().catch(() => []))?.identifier ?? null;
  return voice; // not cached when missing: found as soon as the user installs one
}

/** German voice of the phone; slow = 0.7 for learners. */
export async function say(text: string, slow = false) {
  Speech.stop();
  const id = await germanVoice();
  if (!id) missing.forEach(cb => cb());
  Speech.speak(text, { language: 'de-DE', voice: id ?? undefined, rate: slow ? 0.7 : 0.95 });
}

export const stopSpeaking = () => Speech.stop();

/** Called when speech had no German voice to use. Returns an unsubscribe function. */
export function onMissingGermanVoice(cb: () => void) {
  missing.add(cb);
  return () => { missing.delete(cb); };
}

/** Opens the phone's text-to-speech settings, where German voice data can be installed. */
export async function openVoiceSettings() {
  if (Platform.OS !== 'android') return Linking.openSettings();
  try {
    await Linking.sendIntent('com.android.settings.TTS_SETTINGS');
  } catch {
    await Linking.openSettings();
  }
}
