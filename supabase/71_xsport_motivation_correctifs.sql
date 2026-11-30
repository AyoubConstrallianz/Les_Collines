-- ════════════════════════════════════════════════════════════════
-- 71 — XSPORT (lot 5, correctifs) : badges plus justes, triche plus difficile
--   1. Les badges de distance ne comptent que les activités À PIED (course, marche, randonnée, tapis).
--   2. Vitesses impossibles refusées (ex. 21 km en 1 minute) ; elles ne comptent pas non plus dans les badges.
--   3. Un badge qui n'est plus mérité (activité supprimée…) est retiré ; sauf « objectif de poids atteint ».
--   4. « Objectif de poids atteint » demande un objectif d'au moins 2 kg.
-- Prérequis : script 70. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- Vitesse maximale plausible (km/h) selon l'activité ; NULL = pas de distance pour cette activité
CREATE OR REPLACE FUNCTION public.xs_vitesse_max(p_type text)
RETURNS numeric
LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_type IN ('course', 'tapis_course', 'marche', 'tapis_marche', 'randonnee', 'marche_inclinee') THEN 25
    WHEN p_type IN ('velo', 'velo_salle') THEN 70
    WHEN p_type = 'rameur' THEN 25
    WHEN p_type = 'natation' THEN 8
  END::numeric;
$$;

CREATE OR REPLACE FUNCTION public.xs_ajouter_activite(p jsonb)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id bigint;
  v_min int := (p->>'duree_min')::int;
  v_kcal numeric := (p->>'kcal')::numeric;
  v_km numeric := round(nullif(p->>'distance_km', '')::numeric, 2);
  v_vmax numeric := public.xs_vitesse_max(p->>'type');
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok((p->>'date')::date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
  -- Plafond réaliste : 20 kcal par minute au maximum
  IF v_min IS NULL OR v_min NOT BETWEEN 1 AND 600 OR v_kcal IS NULL OR v_kcal < 0 OR v_kcal > v_min * 20 THEN
    RAISE EXCEPTION 'Activité invalide.';
  END IF;
  IF v_vmax IS NULL OR v_km = 0 THEN v_km := NULL; END IF;
  IF v_km IS NOT NULL AND (v_km < 0 OR v_km > 300 OR v_km / (v_min / 60.0) > v_vmax) THEN
    RAISE EXCEPTION 'Vitesse impossible.';
  END IF;
  INSERT INTO public.xs_activites (user_id, date, type, duree_min, distance_km, intensite, kcal, note)
  VALUES (auth.uid(), (p->>'date')::date, left(p->>'type', 40), v_min, v_km,
          p->>'intensite', round(v_kcal, 1), nullif(left(trim(coalesce(p->>'note', '')), 200), ''))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_stats(p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz      constant text := 'Africa/Casablanca';
  cardio  constant text[] := ARRAY['tapis_course', 'marche_inclinee', 'velo', 'rameur', 'elliptique', 'stepper'];
  a_pied  constant text[] := ARRAY['course', 'tapis_course', 'marche', 'tapis_marche', 'randonnee', 'marche_inclinee'];
  v_auj   date := (now() AT TIME ZONE tz)::date;
  v_lundi date := date_trunc('week', (now() AT TIME ZONE tz))::date;
  v_prof  public.xs_profils;
  v_obj   public.xs_objectifs_semaine;
  v_eau_obj int;
  v_cible int;
  s       jsonb := '{}'::jsonb;
  n       numeric;
BEGIN
  SELECT * INTO v_prof FROM public.xs_profils WHERE user_id = p_user;
  SELECT * INTO v_obj FROM public.xs_objectifs_semaine WHERE user_id = p_user;
  v_cible := coalesce(v_obj.seances, CASE v_prof.niveau WHEN 'avance' THEN 4 WHEN 'intermediaire' THEN 3 ELSE 2 END);
  SELECT coalesce(eau_verres, 8) INTO v_eau_obj FROM public.xs_nutrition_reglages WHERE user_id = p_user;
  v_eau_obj := coalesce(v_eau_obj, 8);

  s := s || jsonb_build_object(
    'seances_total',      (SELECT count(*) FROM public.xs_seances WHERE user_id = p_user),
    'records_total',      (SELECT count(*) FROM public.xs_series WHERE user_id = p_user AND record),
    'volume_total',       (SELECT coalesce(sum(volume), 0) FROM public.xs_seances WHERE user_id = p_user),
    'programmes_total',   (SELECT count(*) FROM public.xs_programmes WHERE user_id = p_user),
    'pesees_total',       (SELECT count(*) FROM public.xs_pesees WHERE user_id = p_user),
    'mensurations_total', (SELECT count(*) FROM public.xs_mensurations WHERE user_id = p_user),
    'photos_total',       (SELECT count(*) FROM public.xs_photos WHERE user_id = p_user),
    'activites_total',    (SELECT count(*) FROM public.xs_activites WHERE user_id = p_user),
    'activites_types',    (SELECT count(DISTINCT type) FROM public.xs_activites WHERE user_id = p_user),
    'profil_complet',     CASE WHEN v_prof.taille_cm IS NOT NULL AND v_prof.poids_actuel IS NOT NULL AND v_prof.objectif IS NOT NULL THEN 1 ELSE 0 END,
    'objectif_poids',     CASE WHEN v_prof.poids_cible IS NOT NULL AND v_prof.poids_initial IS NOT NULL AND v_prof.poids_actuel IS NOT NULL
                                 AND abs(v_prof.poids_initial - v_prof.poids_cible) >= 2
                                 AND ((v_prof.poids_initial > v_prof.poids_cible AND v_prof.poids_actuel <= v_prof.poids_cible)
                                   OR (v_prof.poids_initial < v_prof.poids_cible AND v_prof.poids_actuel >= v_prof.poids_cible))
                               THEN 1 ELSE 0 END,
    'eau_jours_total',    (SELECT count(*) FROM public.xs_eau WHERE user_id = p_user AND verres >= v_eau_obj),
    'nutrition_jours_total', (SELECT count(DISTINCT date) FROM public.xs_repas WHERE user_id = p_user),
    'objectif_seances_semaine', v_cible
  );

  -- Cardio : activités + exercices cardio des séances.
  -- Distances : à pied seulement, et seulement à une vitesse possible.
  s := s || jsonb_build_object(
    'cardio_minutes_total', (SELECT coalesce(sum(duree_min), 0) FROM public.xs_activites WHERE user_id = p_user)
                          + (SELECT coalesce(sum(duree_s), 0) / 60 FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (cardio)),
    'distance_max',    greatest(
        (SELECT coalesce(max(distance_km), 0) FROM public.xs_activites WHERE user_id = p_user AND type = ANY (a_pied)
           AND distance_km / (duree_min / 60.0) <= 25),
        (SELECT coalesce(max(distance_km), 0) FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (a_pied)
           AND duree_s > 0 AND distance_km / (duree_s / 3600.0) <= 25)),
    'distance_totale', (SELECT coalesce(sum(distance_km), 0) FROM public.xs_activites WHERE user_id = p_user AND type = ANY (a_pied)
                          AND distance_km / (duree_min / 60.0) <= 25)
                     + (SELECT coalesce(sum(distance_km), 0) FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (a_pied)
                          AND duree_s > 0 AND distance_km / (duree_s / 3600.0) <= 25)
  );

  -- Meilleur mois (nombre de séances dans un mois)
  SELECT coalesce(max(c), 0) INTO n FROM (
    SELECT count(*) c FROM public.xs_seances WHERE user_id = p_user GROUP BY date_trunc('month', debut AT TIME ZONE tz)) m;
  s := s || jsonb_build_object('mois_seances_max', n);

  -- Semaines d'affilée où l'objectif de séances est atteint (meilleure série et série en cours)
  s := s || (
    WITH semaines AS (
      SELECT date_trunc('week', debut AT TIME ZONE tz)::date AS lundi FROM public.xs_seances WHERE user_id = p_user
      GROUP BY 1 HAVING count(*) >= v_cible),
    ilots AS (SELECT lundi, lundi - (row_number() OVER (ORDER BY lundi) * 7)::int AS groupe FROM semaines),
    series AS (SELECT groupe, count(*) AS longueur, max(lundi) AS fin FROM ilots GROUP BY groupe)
    SELECT jsonb_build_object(
      'semaines_max', coalesce(max(longueur), 0),
      'semaines_actuelle', coalesce(max(longueur) FILTER (WHERE fin >= v_lundi - 7), 0))
    FROM series);

  -- Jours d'affilée avec au moins un repas noté (meilleure série et série en cours)
  s := s || (
    WITH jours AS (SELECT DISTINCT date FROM public.xs_repas WHERE user_id = p_user),
    ilots AS (SELECT date, date - row_number() OVER (ORDER BY date)::int AS groupe FROM jours),
    series AS (SELECT groupe, count(*) AS longueur, max(date) AS fin FROM ilots GROUP BY groupe)
    SELECT jsonb_build_object(
      'nutrition_jours_max', coalesce(max(longueur), 0),
      'nutrition_jours_actuelle', coalesce(max(longueur) FILTER (WHERE fin >= v_auj - 1), 0))
    FROM series);

  -- Cette semaine
  s := s || jsonb_build_object(
    'semaine_seances', (SELECT count(*) FROM public.xs_seances WHERE user_id = p_user AND (debut AT TIME ZONE tz)::date >= v_lundi),
    'semaine_cardio_min', (SELECT coalesce(sum(duree_min), 0) FROM public.xs_activites WHERE user_id = p_user AND date >= v_lundi)
                        + (SELECT coalesce(sum(duree_s), 0) / 60 FROM public.xs_series WHERE user_id = p_user AND date >= v_lundi AND exercice = ANY (cardio)),
    'semaine_jours_nutrition', (SELECT count(DISTINCT date) FROM public.xs_repas WHERE user_id = p_user AND date >= v_lundi),
    'semaine_jours_eau', (SELECT count(*) FROM public.xs_eau WHERE user_id = p_user AND date >= v_lundi AND verres >= v_eau_obj),
    'mois_seances', (SELECT count(*) FROM public.xs_seances WHERE user_id = p_user AND (debut AT TIME ZONE tz)::date >= date_trunc('month', now() AT TIME ZONE tz)::date)
  );
  RETURN s;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_progression()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats jsonb;
  v_obj   public.xs_objectifs_semaine;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  v_stats := public.xs_stats(auth.uid());
  -- Badges qui ne sont plus mérités (données supprimées) : retirés, sauf l'objectif de poids, acquis une fois pour toutes
  DELETE FROM public.xs_badges b USING public.xs_badges_catalogue c
  WHERE b.user_id = auth.uid() AND c.id = b.badge AND c.metrique <> 'objectif_poids'
    AND coalesce((v_stats->>c.metrique)::numeric, 0) < c.seuil;
  -- Nouveaux badges mérités
  INSERT INTO public.xs_badges (user_id, badge)
  SELECT auth.uid(), c.id FROM public.xs_badges_catalogue c
  WHERE coalesce((v_stats->>c.metrique)::numeric, 0) >= c.seuil
  ON CONFLICT (user_id, badge) DO NOTHING;
  SELECT * INTO v_obj FROM public.xs_objectifs_semaine WHERE user_id = auth.uid();
  RETURN jsonb_build_object(
    'stats', v_stats,
    'objectifs', jsonb_build_object(
      'seances', (v_stats->>'objectif_seances_semaine')::int,
      'cardio_min', coalesce(v_obj.cardio_min, 150),
      'jours_nutrition', coalesce(v_obj.jours_nutrition, 5),
      'jours_eau', coalesce(v_obj.jours_eau, 5),
      'personnalises', v_obj.user_id IS NOT NULL),
    'badges', coalesce((SELECT jsonb_agg(jsonb_build_object('id', badge, 'obtenu_le', obtenu_le, 'vu', vu) ORDER BY obtenu_le)
                        FROM public.xs_badges WHERE user_id = auth.uid()), '[]'::jsonb),
    'points', public.xs_points(auth.uid()),
    'points_mois', public.xs_points(auth.uid(), date_trunc('month', now() AT TIME ZONE 'Africa/Casablanca')::date),
    'classement', EXISTS (SELECT 1 FROM public.xs_classement_participants WHERE user_id = auth.uid()));
END;
$$;

-- Les droits des fonctions remplacées sont conservés ; la nouvelle fonction n'est utilisée que par la base
REVOKE ALL ON FUNCTION public.xs_vitesse_max(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_stats(uuid) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification (attendu : 25, 70, 8, vide) ──
SELECT public.xs_vitesse_max('course') AS course_kmh, public.xs_vitesse_max('velo') AS velo_kmh,
       public.xs_vitesse_max('natation') AS natation_kmh, public.xs_vitesse_max('yoga') AS yoga_sans_distance;
