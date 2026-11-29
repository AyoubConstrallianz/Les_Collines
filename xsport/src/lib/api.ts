import { supabase } from './supabase';

/** Appel de l'API XSPORT du site (/api/xsport/...), avec le jeton de l'utilisateur connecté */
export async function appelApi<T = Record<string, unknown>>(chemin: string, corps: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (data.session) headers.Authorization = 'Bearer ' + data.session.access_token;
  let r: Response;
  try {
    r = await fetch('/api/xsport' + chemin, { method: 'POST', headers, body: JSON.stringify(corps) });
  } catch {
    throw new Error('reseau');
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((json && json.error) || 'erreur');
  return json as T;
}
