// Shared secret between app and functions. Not in the repo: CI derives it from a GitHub secret
// and stores it as the Supabase secret APP_SECRET (see .github/workflows/supabase.yml).
const SECRET = Deno.env.get('APP_SECRET') ?? '';

export const authorised = (req: Request) => SECRET.length >= 32 && req.headers.get('x-app-secret') === SECRET;
