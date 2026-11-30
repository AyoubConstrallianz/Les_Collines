-- ════════════════════════════════════════════════════════════════
-- 70 — XSPORT (lot 5) : cardio, objectifs de la semaine, séries, badges, points, classement
--   Les badges et les points sont calculés DANS LA BASE à partir des vraies données
--   (séances, records, pesées, repas…) : impossible de tricher au classement.
--   Le classement est facultatif : seuls les adhérents qui l'activent y figurent,
--   avec leur prénom et l'initiale du nom, leurs points et leur nombre de séances.
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 à 69. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Activités (cardio, cours collectifs, sport dehors) ──
CREATE TABLE IF NOT EXISTS public.xs_activites (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date        date NOT NULL,
  type        text NOT NULL CHECK (length(type) BETWEEN 1 AND 40),
  duree_min   smallint NOT NULL CHECK (duree_min BETWEEN 1 AND 600),
  distance_km numeric(6,2) CHECK (distance_km IS NULL OR distance_km BETWEEN 0 AND 300),
  intensite   text NOT NULL CHECK (intensite IN ('facile', 'moyenne', 'intense')),
  kcal        numeric(6,1) NOT NULL CHECK (kcal BETWEEN 0 AND 4000),
  note        text CHECK (note IS NULL OR length(note) <= 200),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xs_activites_user_date ON public.xs_activites (user_id, date DESC);

-- ── Objectifs de la semaine choisis par l'adhérent (vide = automatique) ──
CREATE TABLE IF NOT EXISTS public.xs_objectifs_semaine (
  user_id         uuid PRIMARY KEY REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  seances         smallint CHECK (seances IS NULL OR seances BETWEEN 1 AND 14),
  cardio_min      smallint CHECK (cardio_min IS NULL OR cardio_min BETWEEN 10 AND 2000),
  jours_nutrition smallint CHECK (jours_nutrition IS NULL OR jours_nutrition BETWEEN 1 AND 7),
  jours_eau       smallint CHECK (jours_eau IS NULL OR jours_eau BETWEEN 1 AND 7),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- ── Catalogue des badges (lu par l'application ; les noms sont traduits dans l'application) ──
CREATE TABLE IF NOT EXISTS public.xs_badges_catalogue (
  id        text PRIMARY KEY,
  metrique  text NOT NULL,
  seuil     numeric NOT NULL,
  points    smallint NOT NULL,
  ordre     smallint NOT NULL
);

-- ── Badges obtenus ──
CREATE TABLE IF NOT EXISTS public.xs_badges (
  user_id   uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  badge     text NOT NULL REFERENCES public.xs_badges_catalogue(id) ON DELETE CASCADE,
  obtenu_le timestamptz NOT NULL DEFAULT now(),
  vu        boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, badge)
);

-- ── Participation au classement (facultative) ──
CREATE TABLE IF NOT EXISTS public.xs_classement_participants (
  user_id uuid PRIMARY KEY REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  depuis  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.xs_badges_catalogue (id, metrique, seuil, points, ordre) VALUES
  ('profil_complet',      'profil_complet',       1,     10,  1),
  ('premiere_seance',     'seances_total',        1,     10,  2),
  ('seances_10',          'seances_total',        10,    25,  3),
  ('seances_25',          'seances_total',        25,    50,  4),
  ('seances_50',          'seances_total',        50,    100, 5),
  ('seances_100',         'seances_total',        100,   200, 6),
  ('seances_250',         'seances_total',        250,   400, 7),
  ('premier_programme',   'programmes_total',     1,     10,  8),
  ('premier_record',      'records_total',        1,     15,  9),
  ('records_10',          'records_total',        10,    50,  10),
  ('records_50',          'records_total',        50,    150, 11),
  ('tonne_1',             'volume_total',         1000,  15,  12),
  ('tonnes_10',           'volume_total',         10000, 50,  13),
  ('tonnes_100',          'volume_total',         100000, 200, 14),
  ('semaines_4',          'semaines_max',         4,     50,  15),
  ('semaines_12',         'semaines_max',         12,    150, 16),
  ('semaines_26',         'semaines_max',         26,    300, 17),
  ('mois_12',             'mois_seances_max',     12,    75,  18),
  ('mois_20',             'mois_seances_max',     20,    150, 19),
  ('cardio_5h',           'cardio_minutes_total', 300,   25,  20),
  ('cardio_20h',          'cardio_minutes_total', 1200,  75,  21),
  ('cardio_50h',          'cardio_minutes_total', 3000,  200, 22),
  ('distance_5',          'distance_max',         5,     25,  23),
  ('distance_10',         'distance_max',         10,    50,  24),
  ('distance_21',         'distance_max',         21.1,  150, 25),
  ('distance_100',        'distance_totale',      100,   75,  26),
  ('touche_a_tout',       'activites_types',      5,     25,  27),
  ('nutrition_7',         'nutrition_jours_max',  7,     25,  28),
  ('nutrition_30',        'nutrition_jours_max',  30,    100, 29),
  ('eau_7',               'eau_jours_total',      7,     15,  30),
  ('eau_30',              'eau_jours_total',      30,    50,  31),
  ('premiere_pesee',      'pesees_total',         1,     5,   32),
  ('pesees_10',           'pesees_total',         10,    25,  33),
  ('premieres_mesures',   'mensurations_total',   1,     10,  34),
  ('premiere_photo',      'photos_total',         1,     10,  35),
  ('objectif_poids',      'objectif_poids',       1,     200, 36)
ON CONFLICT (id) DO UPDATE SET metrique = EXCLUDED.metrique, seuil = EXCLUDED.seuil, points = EXCLUDED.points, ordre = EXCLUDED.ordre;

-- ── Sécurité ──
ALTER TABLE public.xs_activites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_objectifs_semaine ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_badges_catalogue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_classement_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_activites_select" ON public.xs_activites;
CREATE POLICY "xs_activites_select" ON public.xs_activites FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_objectifs_semaine_select" ON public.xs_objectifs_semaine;
CREATE POLICY "xs_objectifs_semaine_select" ON public.xs_objectifs_semaine FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_badges_catalogue_select" ON public.xs_badges_catalogue;
CREATE POLICY "xs_badges_catalogue_select" ON public.xs_badges_catalogue FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "xs_badges_select" ON public.xs_badges;
CREATE POLICY "xs_badges_select" ON public.xs_badges FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_classement_participants_select" ON public.xs_classement_participants;
CREATE POLICY "xs_classement_participants_select" ON public.xs_classement_participants FOR SELECT USING (user_id = auth.uid());

-- ── Activités : ajout et suppression ──
CREATE OR REPLACE FUNCTION public.xs_ajouter_activite(p jsonb)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id bigint;
  v_min int := (p->>'duree_min')::int;
  v_kcal numeric := (p->>'kcal')::numeric;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok((p->>'date')::date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
  -- Plafond réaliste : 20 kcal par minute au maximum
  IF v_min IS NULL OR v_min NOT BETWEEN 1 AND 600 OR v_kcal IS NULL OR v_kcal < 0 OR v_kcal > v_min * 20 THEN
    RAISE EXCEPTION 'Activité invalide.';
  END IF;
  INSERT INTO public.xs_activites (user_id, date, type, duree_min, distance_km, intensite, kcal, note)
  VALUES (auth.uid(), (p->>'date')::date, left(p->>'type', 40), v_min, round(nullif(p->>'distance_km', '')::numeric, 2),
          p->>'intensite', round(v_kcal, 1), nullif(left(trim(coalesce(p->>'note', '')), 200), ''))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_activite(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_activites WHERE id = p_id AND user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_maj_objectifs_semaine(p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  INSERT INTO public.xs_objectifs_semaine AS o (user_id, seances, cardio_min, jours_nutrition, jours_eau, updated_at)
  VALUES (auth.uid(), nullif(p->>'seances', '')::smallint, nullif(p->>'cardio_min', '')::smallint,
          nullif(p->>'jours_nutrition', '')::smallint, nullif(p->>'jours_eau', '')::smallint, now())
  ON CONFLICT (user_id) DO UPDATE SET seances = EXCLUDED.seances, cardio_min = EXCLUDED.cardio_min,
    jours_nutrition = EXCLUDED.jours_nutrition, jours_eau = EXCLUDED.jours_eau, updated_at = now();
END;
$$;

-- ── Statistiques d'un adhérent (base de calcul des badges, séries et points) ──
CREATE OR REPLACE FUNCTION public.xs_stats(p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz      constant text := 'Africa/Casablanca';
  cardio  constant text[] := ARRAY['tapis_course', 'marche_inclinee', 'velo', 'rameur', 'elliptique', 'stepper'];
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
                                 AND v_prof.poids_initial <> v_prof.poids_cible
                                 AND ((v_prof.poids_initial > v_prof.poids_cible AND v_prof.poids_actuel <= v_prof.poids_cible)
                                   OR (v_prof.poids_initial < v_prof.poids_cible AND v_prof.poids_actuel >= v_prof.poids_cible))
                               THEN 1 ELSE 0 END,
    'eau_jours_total',    (SELECT count(*) FROM public.xs_eau WHERE user_id = p_user AND verres >= v_eau_obj),
    'nutrition_jours_total', (SELECT count(DISTINCT date) FROM public.xs_repas WHERE user_id = p_user),
    'objectif_seances_semaine', v_cible
  );

  -- Cardio : activités + exercices cardio des séances
  s := s || jsonb_build_object(
    'cardio_minutes_total', (SELECT coalesce(sum(duree_min), 0) FROM public.xs_activites WHERE user_id = p_user)
                          + (SELECT coalesce(sum(duree_s), 0) / 60 FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (cardio)),
    'distance_max',    greatest((SELECT coalesce(max(distance_km), 0) FROM public.xs_activites WHERE user_id = p_user),
                                (SELECT coalesce(max(distance_km), 0) FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (cardio))),
    'distance_totale', (SELECT coalesce(sum(distance_km), 0) FROM public.xs_activites WHERE user_id = p_user)
                     + (SELECT coalesce(sum(distance_km), 0) FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (cardio))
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

-- ── Points : actions réelles + badges ──
CREATE OR REPLACE FUNCTION public.xs_points(p_user uuid, p_depuis date DEFAULT NULL)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
      10 * (SELECT count(*) FROM public.xs_seances WHERE user_id = p_user AND (p_depuis IS NULL OR (debut AT TIME ZONE 'Africa/Casablanca')::date >= p_depuis))
    + 15 * (SELECT count(*) FROM public.xs_series WHERE user_id = p_user AND record AND (p_depuis IS NULL OR date >= p_depuis))
    +  5 * (SELECT count(*) FROM public.xs_activites WHERE user_id = p_user AND (p_depuis IS NULL OR date >= p_depuis))
    +  3 * (SELECT count(DISTINCT date) FROM public.xs_repas WHERE user_id = p_user AND (p_depuis IS NULL OR date >= p_depuis))
    +  2 * (SELECT count(*) FROM public.xs_pesees WHERE user_id = p_user AND (p_depuis IS NULL OR date >= p_depuis))
    + (SELECT coalesce(sum(c.points), 0) FROM public.xs_badges b JOIN public.xs_badges_catalogue c ON c.id = b.badge
       WHERE b.user_id = p_user AND (p_depuis IS NULL OR (b.obtenu_le AT TIME ZONE 'Africa/Casablanca')::date >= p_depuis))
  )::int;
$$;

-- ── Ma progression : statistiques, objectifs de la semaine, badges, points (attribue les nouveaux badges) ──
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

CREATE OR REPLACE FUNCTION public.xs_badges_vus()
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.xs_badges SET vu = true WHERE user_id = auth.uid() AND NOT vu;
$$;

-- ── Classement (facultatif, réciproque : il faut y participer pour le voir) ──
CREATE OR REPLACE FUNCTION public.xs_participer_classement(p_oui boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF p_oui THEN
    INSERT INTO public.xs_classement_participants (user_id) VALUES (auth.uid()) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.xs_classement_participants WHERE user_id = auth.uid();
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_classement(p_periode text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_depuis date := CASE WHEN p_periode = 'mois' THEN date_trunc('month', now() AT TIME ZONE 'Africa/Casablanca')::date END;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.xs_classement_participants WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Classement réservé aux participants.';
  END IF;
  RETURN coalesce((
    WITH t AS (
      SELECT p.user_id,
             trim(cl.prenom) || ' ' || upper(left(trim(cl.nom), 1)) || '.' AS nom,
             public.xs_points(p.user_id, v_depuis) AS points,
             (SELECT count(*) FROM public.xs_seances s WHERE s.user_id = p.user_id
               AND (v_depuis IS NULL OR (s.debut AT TIME ZONE 'Africa/Casablanca')::date >= v_depuis)) AS seances
      FROM public.xs_classement_participants p
      JOIN public.xs_comptes c ON c.user_id = p.user_id AND c.statut = 'actif'
      JOIN public.clients cl ON cl.id = c.client_id),
    r AS (SELECT *, rank() OVER (ORDER BY points DESC, seances DESC) AS rang FROM t)
    SELECT jsonb_agg(jsonb_build_object('rang', rang, 'nom', nom, 'points', points, 'seances', seances, 'moi', user_id = auth.uid()) ORDER BY rang, nom)
    FROM r WHERE rang <= 50 OR user_id = auth.uid()), '[]'::jsonb);
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_stats(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_points(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ajouter_activite(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_activite(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_maj_objectifs_semaine(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_progression() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_badges_vus() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_participer_classement(boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_classement(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_ajouter_activite(jsonb), public.xs_supprimer_activite(bigint), public.xs_maj_objectifs_semaine(jsonb),
  public.xs_progression(), public.xs_badges_vus(), public.xs_participer_classement(boolean), public.xs_classement(text)
  TO authenticated;
GRANT SELECT ON public.xs_activites, public.xs_objectifs_semaine, public.xs_badges_catalogue, public.xs_badges, public.xs_classement_participants TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'xs_activites' AS table_creee, count(*) AS lignes FROM public.xs_activites
UNION ALL SELECT 'xs_objectifs_semaine', count(*) FROM public.xs_objectifs_semaine
UNION ALL SELECT 'xs_badges_catalogue (36 attendus)', count(*) FROM public.xs_badges_catalogue
UNION ALL SELECT 'xs_badges', count(*) FROM public.xs_badges
UNION ALL SELECT 'xs_classement_participants', count(*) FROM public.xs_classement_participants;
