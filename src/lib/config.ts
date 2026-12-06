// Backend for analysing the user's own texts (Supabase Edge Function).
export const ANALYSE_URL = 'https://vojwmhzuxromftcqkxft.supabase.co/functions/v1/analyse';
// Shared with the function so random visitors can't spend the API credit.
// Injected at build time (CI derives it from a GitHub secret); never committed.
export const APP_SECRET = process.env.EXPO_PUBLIC_APP_SECRET ?? '';
export const EXTRACT_URL = 'https://vojwmhzuxromftcqkxft.supabase.co/functions/v1/extract';
