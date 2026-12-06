// Who is calling? Either a signed-in user of the app (Supabase Auth token, Google sign-in) or CI
// (APP_SECRET, derived from a GitHub secret, never in the repo). Everyone else is refused.
const SECRET = Deno.env.get('APP_SECRET') ?? '';
const URL_ = Deno.env.get('SUPABASE_URL')!;

export type Caller = { kind: 'user'; id: string } | { kind: 'ci' };

export async function caller(req: Request): Promise<Caller | null> {
  if (SECRET.length >= 32 && req.headers.get('x-app-secret') === SECRET) return { kind: 'ci' };
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const apikey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const res = await fetch(`${URL_}/auth/v1/user`, { headers: { authorization: auth, apikey } });
  if (!res.ok) return null;
  const user = await res.json().catch(() => null);
  return user?.id ? { kind: 'user', id: user.id } : null;
}

export const CORS_HEADERS = 'authorization, apikey, x-client-info, content-type, x-app-secret';
