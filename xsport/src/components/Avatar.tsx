import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { initiales } from '../lib/utils';

// Photo de profil privée : lue par un lien signé valable 1 heure ; sinon les initiales.
const cache = new Map<string, { url: string; expire: number }>();

export function useUrlPhoto(chemin: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => {
    const c = chemin ? cache.get(chemin) : null;
    return c && c.expire > Date.now() ? c.url : null;
  });
  useEffect(() => {
    let actif = true;
    if (!chemin) {
      setUrl(null);
      return;
    }
    const c = cache.get(chemin);
    if (c && c.expire > Date.now()) {
      setUrl(c.url);
      return;
    }
    supabase.storage.from('xsport').createSignedUrl(chemin, 3600).then(({ data }) => {
      if (!actif || !data?.signedUrl) return;
      cache.set(chemin, { url: data.signedUrl, expire: Date.now() + 50 * 60 * 1000 });
      setUrl(data.signedUrl);
    });
    return () => {
      actif = false;
    };
  }, [chemin]);
  return url;
}

export function Avatar({ chemin, prenom, nom, taille = 56 }: { chemin?: string | null; prenom?: string; nom?: string; taille?: number }) {
  const url = useUrlPhoto(chemin);
  return (
    <div className="avatar" style={{ width: taille, height: taille, fontSize: taille * 0.36 }}>
      {url ? <img src={url} alt="" /> : <span>{initiales(prenom, nom)}</span>}
    </div>
  );
}
