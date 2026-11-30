-- ════════════════════════════════════════════════════════════════
-- 75 — Contrôle d'accès : les appareils restent en protocole « acc »
--   Symptôme : salariés acceptés, clients refusés (code 23 « Pas de droit
--   sur cette porte ») même pendant leur séance.
--   Cause : après un redémarrage, un appareil peut se présenter sans
--   préciser son protocole ; il était alors noté « att » et le site ne lui
--   envoyait plus le droit d'ouvrir selon les horaires des séances.
--   Ce script :
--     1. remet les appareils des deux portes en « acc » et relance l'envoi
--        des droits (le site renvoie tout au prochain contact) ;
--     2. fait garder le protocole noté quand la requête ne le précise pas ;
--     3. affiche l'état avant correction (pour le diagnostic).
-- Prérequis : scripts 43 à 60. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Connexion : renvoie aussi le protocole noté ──
CREATE OR REPLACE FUNCTION public.acces_connexion(p_sn TEXT, p_ip TEXT, p_infos TEXT, p_protocole TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v RECORD;
BEGIN
  SELECT * INTO v FROM public.acces_appareils WHERE sn = p_sn AND actif;
  IF NOT FOUND THEN
    INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'connexion ' || coalesce(p_infos, ''), 'Appareil inconnu : refusé');
    RETURN NULL;
  END IF;
  UPDATE public.acces_appareils
  SET derniere_connexion = now(), ip = coalesce(p_ip, ip), infos = coalesce(nullif(p_infos, ''), infos),
      protocole = coalesce(nullif(p_protocole, ''), protocole), synchro_demandee = true
  WHERE sn = p_sn;
  IF coalesce(nullif(p_protocole, ''), v.protocole) = 'acc' THEN
    INSERT INTO public.acces_commandes (sn, commande)
    SELECT p_sn, q FROM unnest(ARRAY['DATA QUERY tablename=user,fielddesc=*,filter=*',
                                     'DATA QUERY tablename=biodata,fielddesc=*,filter=*']) AS q
    WHERE NOT EXISTS (SELECT 1 FROM public.acces_commandes c WHERE c.sn = p_sn AND c.commande = q AND c.termine_le IS NULL);
  END IF;
  RETURN jsonb_build_object('attlog', v.stamp_attlog, 'operlog', v.stamp_operlog,
                            'protocole', coalesce(nullif(p_protocole, ''), v.protocole));
END;
$$;
REVOKE ALL ON FUNCTION public.acces_connexion(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acces_connexion(TEXT, TEXT, TEXT, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';

-- ── Correction + état avant correction ──
WITH avant AS (
  SELECT sn, porte, protocole, derniere_connexion, derniere_bascule
  FROM public.acces_appareils
  WHERE actif AND porte IS NOT NULL
), maj AS (
  UPDATE public.acces_appareils a
  SET protocole = 'acc', synchro_demandee = true, derniere_bascule = NULL
  WHERE a.actif AND a.porte IS NOT NULL
  RETURNING a.sn
)
SELECT av.porte,
  av.sn AS appareil,
  coalesce(av.protocole, 'VIDE') AS protocole_avant,
  'acc' AS protocole_maintenant,
  to_char(av.derniere_connexion AT TIME ZONE 'Africa/Casablanca', 'DD/MM HH24:MI:SS') AS dernier_contact,
  coalesce(to_char(av.derniere_bascule AT TIME ZONE 'Africa/Casablanca', 'DD/MM HH24:MI:SS'), 'JAMAIS') AS derniere_maj_horaires,
  (SELECT count(*) FROM public.acces_journal j
    WHERE j.sn = av.sn AND j.requete LIKE '%getrequest%' AND j.le > now() - interval '1 hour') AS demandes_ordres_1h
FROM avant av
JOIN maj ON maj.sn = av.sn
ORDER BY av.porte;
