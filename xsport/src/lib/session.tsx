import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Moi } from './types';
import i18n from '../i18n';

interface EtatSession {
  session: Session | null;
  moi: Moi | null;
  pret: boolean;          // la session a été lue au démarrage
  chargementMoi: boolean;
  erreurMoi: string | null;
  rafraichir: () => Promise<Moi | null>;
  definirMoi: (m: Moi) => void;
  deconnecter: () => Promise<void>;
}

const Contexte = createContext<EtatSession | null>(null);

export function FournisseurSession({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [moi, setMoi] = useState<Moi | null>(null);
  const [pret, setPret] = useState(false);
  const [chargementMoi, setChargementMoi] = useState(false);
  const [erreurMoi, setErreurMoi] = useState<string | null>(null);
  const utilisateur = useRef<string | null>(null);

  const rafraichir = useCallback(async (): Promise<Moi | null> => {
    setChargementMoi(true);
    setErreurMoi(null);
    const { data, error } = await supabase.rpc('xs_moi');
    setChargementMoi(false);
    if (error) {
      setErreurMoi(error.message || 'erreur');
      return null;
    }
    const m = data as Moi;
    setMoi(m);
    // Première ouverture sur un appareil : la langue enregistrée du compte s'applique
    try {
      if (m.compte?.langue && !localStorage.getItem('xs-lang')) i18n.changeLanguage(m.compte.langue);
    } catch {
      /* stockage indisponible */
    }
    return m;
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setPret(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s);
      setPret(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Recharge les données à chaque changement d'utilisateur
  useEffect(() => {
    const id = session?.user?.id || null;
    if (id === utilisateur.current) return;
    utilisateur.current = id;
    setMoi(null);
    if (id) rafraichir();
  }, [session, rafraichir]);

  const deconnecter = useCallback(async () => {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    setMoi(null);
  }, []);

  return (
    <Contexte.Provider value={{ session, moi, pret, chargementMoi, erreurMoi, rafraichir, definirMoi: setMoi, deconnecter }}>
      {children}
    </Contexte.Provider>
  );
}

export function useSession(): EtatSession {
  const c = useContext(Contexte);
  if (!c) throw new Error('useSession hors FournisseurSession');
  return c;
}
