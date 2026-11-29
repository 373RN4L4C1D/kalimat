import { Platform } from 'react-native';

export const C = {
  bg: '#FFFFFF',
  surface: '#F4F5F7',
  line: '#E5E7EB',
  text: '#111827',
  muted: '#6B7280',
  accent: '#0F9D6E',
  accentSoft: '#E3F5EE',
  pill: '#1F2328',
  pillText: '#FFFFFF',
  // articles by gender: learned once, used everywhere
  m: '#2563EB',
  f: '#DC2626',
  n: '#059669',
  // word parts
  prefix: '#C2410C',
  stem: '#111827',
  ending: '#0F9D6E',
};

export const F = {
  ar: 'IBMPlexSansArabic_400Regular',
  arBold: 'IBMPlexSansArabic_700Bold',
  arSemi: 'IBMPlexSansArabic_600SemiBold',
  de: 'Literata_400Regular',
  deBold: 'Literata_600SemiBold',
};

export const ARTICLE = { m: 'der', f: 'die', n: 'das' } as const;

// Inside the rtl UI, native platforms treat textAlign left/right as start/end; web does not.
export const START: 'left' | 'right' = Platform.OS === 'web' ? 'right' : 'left';
export const END: 'left' | 'right' = Platform.OS === 'web' ? 'left' : 'right';
