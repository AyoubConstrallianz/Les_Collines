-- ════════════════════════════════════════════════════════════════
-- 83 — Moins d'écritures disque pour les pointeuses (budget disque de l'offre gratuite Supabase)
--   Chaque pointeuse demande ses commandes toutes les 30 s (acces_requete). Avant : 2 à 3 écritures à chaque
--   demande (heure de dernière connexion, heure des horaires). Maintenant : une seule écriture par minute environ :
--     • l'heure de dernière connexion n'est réécrite que si elle a plus de 45 s (ou si l'adresse IP change) ;
--     • quand les horaires sont recalculés (toutes les ~50 s), la même écriture met aussi la connexion à jour.
--   « En ligne » dans Accès & Portes (vu depuis moins de 2 min) reste juste.
--   Rien d'autre ne change : synchronisation, horaires, commandes envoyées aux appareils.
-- SQL Editor → New query → coller → Run
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.acces_requete(p_sn text, p_ip text, p_info text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v   RECORD;
  r   RECORD;
  txt TEXT := '';
  v_info TEXT := nullif(p_info, '');
  v_conn BOOLEAN;
BEGIN
  SELECT * INTO v FROM public.acces_appareils WHERE sn = p_sn AND actif;
  IF NOT FOUND THEN RETURN NULL; END IF;
  -- Dernière connexion : réécrite seulement si elle date de plus de 45 s, ou si l'IP / les infos changent
  v_conn := v.derniere_connexion IS NULL OR v.derniere_connexion < now() - interval '45 seconds'
            OR (p_ip IS NOT NULL AND p_ip IS DISTINCT FROM v.ip)
            OR (v_info IS NOT NULL AND v_info IS DISTINCT FROM v.infos);
  IF v.synchro_demandee OR v.derniere_synchro IS NULL OR v.derniere_synchro < now() - interval '10 minutes' THEN
    BEGIN
      PERFORM public.acces_synchroniser(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'synchro', 'ERREUR : ' || SQLERRM);
      UPDATE public.acces_appareils SET synchro_demandee = false, derniere_synchro = now() WHERE sn = p_sn;
    END;
    BEGIN
      PERFORM public.acces_autonome_synchro(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'autonome', 'ERREUR : ' || SQLERRM);
    END;
  END IF;
  IF v.derniere_bascule IS NULL OR v.derniere_bascule < now() - interval '50 seconds' THEN
    BEGIN
      PERFORM public.acces_basculer(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'horaires', 'ERREUR : ' || SQLERRM);
    END;
    -- Une seule écriture : heure des horaires + dernière connexion
    UPDATE public.acces_appareils
    SET derniere_bascule = now(), derniere_connexion = now(), ip = coalesce(p_ip, ip), infos = coalesce(v_info, infos)
    WHERE sn = p_sn;
  ELSIF v_conn THEN
    UPDATE public.acces_appareils
    SET derniere_connexion = now(), ip = coalesce(p_ip, ip), infos = coalesce(v_info, infos)
    WHERE sn = p_sn;
  END IF;
  UPDATE public.acces_commandes SET termine_le = now(), retour = -999
  WHERE sn = p_sn AND termine_le IS NULL AND tentatives >= 5;
  UPDATE public.acces_commandes SET termine_le = now(), retour = -998
  WHERE sn = p_sn AND termine_le IS NULL AND commande LIKE 'ENROLL%' AND cree_le < now() - interval '10 minutes';
  FOR r IN
    SELECT id, commande FROM public.acces_commandes
    WHERE sn = p_sn AND termine_le IS NULL
      AND (envoyee_le IS NULL OR (envoyee_le < now() - interval '3 minutes' AND commande NOT LIKE 'ENROLL%'))
    ORDER BY (commande LIKE 'ENROLL%') DESC, id
    LIMIT 25
  LOOP
    txt := txt || 'C:' || r.id || ':' || r.commande || E'\n';
    UPDATE public.acces_commandes SET envoyee_le = now(), tentatives = tentatives + 1 WHERE id = r.id;
  END LOOP;
  RETURN txt;
END;
$function$;

NOTIFY pgrst, 'reload schema';

-- ── Contrôle ──
SELECT 'Pointeuses : connexion réécrite au plus toutes les 45 s' AS controle,
       CASE WHEN pg_get_functiondef('public.acces_requete(text,text,text)'::regprocedure) LIKE '%45 seconds%' THEN 'oui' ELSE 'NON' END AS valeur
UNION ALL
SELECT 'Pointeuses vues depuis moins de 2 min', count(*)::text
  FROM public.acces_appareils WHERE actif AND derniere_connexion > now() - interval '2 minutes';
