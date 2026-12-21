-- ════════════════════════════════════════════════════════════════
-- 79 — Délai de grâce réglable (Accès & Portes)
--   Le nombre de jours pendant lesquels un client garde l'accès aux portes
--   après la fin de son abonnement n'est plus fixé à 5 : il se règle dans
--   Gestion → Accès & Portes (entre 0 et 60 jours, 5 par défaut).
--   Utilisé par : la liste des personnes autorisées sur les portes (script 47),
--   la date de fin écrite sur les appareils autonomes (script 78),
--   le statut « délai de grâce » de l'application XSPORT (script 72).
--   Les fonctions déjà en place sont modifiées sur place (le reste ne change pas).
-- Prérequis : scripts 43 à 78. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Réglage (5 jours, comme avant) ──
INSERT INTO public.parametres (cle, valeur) VALUES ('acces_delai_grace', '5')
ON CONFLICT (cle) DO NOTHING;

-- ── Valeur en cours ──
CREATE OR REPLACE FUNCTION public.acces_delai_grace()
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT least(60, greatest(0, valeur::int)) FROM public.parametres
     WHERE cle = 'acces_delai_grace' AND trim(valeur) ~ '^[0-9]+$'),
    5)
$$;

-- ── Réglage depuis Accès & Portes ──
CREATE OR REPLACE FUNCTION public.acces_regler_grace(p_jours INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_perm('acces', 'ecrire') THEN RAISE EXCEPTION 'Droit « Accès & Portes » (écriture) nécessaire.'; END IF;
  IF p_jours IS NULL OR p_jours < 0 OR p_jours > 60 THEN
    RAISE EXCEPTION 'Délai de grâce invalide (entre 0 et 60 jours).';
  END IF;
  INSERT INTO public.parametres (cle, valeur, updated_at) VALUES ('acces_delai_grace', p_jours::text, now())
  ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur, updated_at = now();
  -- Les appareils recalculent leur liste (ajouts / retraits) au prochain passage
  UPDATE public.acces_appareils SET synchro_demandee = true WHERE actif AND NOT synchro_demandee;
END;
$$;

-- ── Remplace le « + 5 » écrit en dur dans les fonctions en place ──
DO $$
DECLARE
  v_def TEXT;
  v_new TEXT;
  r     RECORD;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('acces_autorises',  ') + 5 >= ',          ') + public.acces_delai_grace() >= '),
      ('acces_fin_client', ')) + 5, ',           ')) + public.acces_delai_grace(), '),
      ('xs_moi',           'v_fin + 5 >= v_auj', 'v_fin + public.acces_delai_grace() >= v_auj')
    ) AS t(fn, ancien, nouveau)
  LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = r.fn;
    IF v_def IS NULL THEN RAISE EXCEPTION 'Fonction % introuvable (exécutez d''abord les scripts 47, 72 et 78).', r.fn; END IF;

    IF position(r.nouveau IN v_def) > 0 THEN
      RAISE NOTICE '% : déjà à jour', r.fn;
      CONTINUE;
    END IF;
    IF position(r.ancien IN v_def) = 0 THEN
      RAISE EXCEPTION 'Fonction % : texte « % » introuvable, rien n''a été modifié.', r.fn, r.ancien;
    END IF;
    v_new := replace(v_def, r.ancien, r.nouveau);

    -- XSPORT : l'application reçoit aussi le nombre de jours (texte « accès jusqu'au … »)
    IF r.fn = 'xs_moi' THEN
      IF position('jsonb_build_object(''statut'', v_statut)' IN v_new) = 0 THEN
        RAISE EXCEPTION 'Fonction xs_moi : texte « jsonb_build_object(''statut'', v_statut) » introuvable, rien n''a été modifié.';
      END IF;
      v_new := replace(v_new, 'jsonb_build_object(''statut'', v_statut)',
                              'jsonb_build_object(''statut'', v_statut, ''grace_jours'', public.acces_delai_grace())');
    END IF;

    EXECUTE v_new;
    RAISE NOTICE '% : corrigée', r.fn;
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.acces_delai_grace() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acces_delai_grace() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.acces_regler_grace(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acces_regler_grace(INT) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification (les 3 lignes doivent dire « oui ») ──
SELECT p.proname AS fonction,
       CASE WHEN pg_get_functiondef(p.oid) LIKE '%acces_delai_grace()%' THEN 'oui' ELSE 'NON' END AS delai_reglable
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('acces_autorises', 'acces_fin_client', 'xs_moi')
UNION ALL
SELECT 'Délai de grâce actuel (jours)', public.acces_delai_grace()::text;
