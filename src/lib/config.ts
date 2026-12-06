// Supabase project: analysis functions, Google sign-in, backup of own texts.
export const SUPABASE_URL = 'https://vojwmhzuxromftcqkxft.supabase.co';
// Public (publishable) key: safe in the app, access is limited by sign-in and row-level security.
// Injected at build time by CI from the Supabase project.
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const ANALYSE_URL = `${SUPABASE_URL}/functions/v1/analyse`;
export const EXTRACT_URL = `${SUPABASE_URL}/functions/v1/extract`;
