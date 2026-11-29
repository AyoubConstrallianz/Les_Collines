import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';

// storageKey propre à XSPORT : la session adhérent ne se mélange jamais avec celle de /management (même domaine)
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storageKey: 'xsport-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
