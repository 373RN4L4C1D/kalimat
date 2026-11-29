import * as Speech from 'expo-speech';

/** German voice of the phone; slow = 0.7 for learners. */
export function say(text: string, slow = false) {
  Speech.stop();
  Speech.speak(text, { language: 'de-DE', rate: slow ? 0.7 : 0.95 });
}

export const stopSpeaking = () => Speech.stop();
