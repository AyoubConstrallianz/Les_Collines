-- ════════════════════════════════════════════════════════════════
-- 68 — XSPORT (lot 3) : programmes, séances d'entraînement, records, favoris
--   La bibliothèque d'exercices est livrée avec l'application (textes FR/AR/EN) ;
--   la base garde seulement l'identifiant de l'exercice (ex. « presse_cuisses »).
--   Chaque adhérent ne voit que ses propres programmes et séances.
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65, 66 et 67. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Programmes de l'adhérent (copie d'un modèle ou programme personnel) ──
CREATE TABLE IF NOT EXISTS public.xs_programmes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  nom        text NOT NULL CHECK (length(nom) BETWEEN 1 AND 60),
  modele     text CHECK (modele IS NULL OR length(modele) <= 40),
  contenu    jsonb NOT NULL,
  actif      boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS xs_programmes_un_actif ON public.xs_programmes (user_id) WHERE actif;

-- ── Séances terminées ──
CREATE TABLE IF NOT EXISTS public.xs_seances (
  id           uuid PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  programme_id uuid REFERENCES public.xs_programmes(id) ON DELETE SET NULL,
  jour         smallint CHECK (jour IS NULL OR jour BETWEEN 0 AND 6),
  nom          text NOT NULL CHECK (length(nom) BETWEEN 1 AND 80),
  debut        timestamptz NOT NULL,
  fin          timestamptz NOT NULL,
  duree_s      integer NOT NULL CHECK (duree_s BETWEEN 0 AND 43200),
  volume       numeric(10,1) NOT NULL DEFAULT 0,
  nb_series    smallint NOT NULL DEFAULT 0,
  ressenti     smallint CHECK (ressenti IS NULL OR ressenti BETWEEN 1 AND 5),
  note         text CHECK (note IS NULL OR length(note) <= 500),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xs_seances_user_debut ON public.xs_seances (user_id, debut DESC);

-- ── Séries réalisées (une ligne par série cochée) ──
CREATE TABLE IF NOT EXISTS public.xs_series (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  seance_id   uuid NOT NULL REFERENCES public.xs_seances(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  exercice    text NOT NULL CHECK (length(exercice) BETWEEN 1 AND 60),
  ordre       smallint NOT NULL,
  num         smallint NOT NULL,
  reps        smallint CHECK (reps IS NULL OR reps BETWEEN 0 AND 1000),
  kg          numeric(5,1) CHECK (kg IS NULL OR kg BETWEEN 0 AND 1000),
  duree_s     integer CHECK (duree_s IS NULL OR duree_s BETWEEN 0 AND 86400),
  distance_km numeric(6,2) CHECK (distance_km IS NULL OR distance_km BETWEEN 0 AND 500),
  record      boolean NOT NULL DEFAULT false,
  date        date NOT NULL
);
CREATE INDEX IF NOT EXISTS xs_series_user_exercice ON public.xs_series (user_id, exercice, date DESC);

-- ── Exercices favoris ──
CREATE TABLE IF NOT EXISTS public.xs_favoris (
  user_id  uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  exercice text NOT NULL CHECK (length(exercice) BETWEEN 1 AND 60),
  PRIMARY KEY (user_id, exercice)
);

-- ── Sécurité : chacun lit uniquement ses lignes ; écriture uniquement par les fonctions ci-dessous ──
ALTER TABLE public.xs_programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_seances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_favoris ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_programmes_select" ON public.xs_programmes;
CREATE POLICY "xs_programmes_select" ON public.xs_programmes FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_seances_select" ON public.xs_seances;
CREATE POLICY "xs_seances_select" ON public.xs_seances FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_series_select" ON public.xs_series;
CREATE POLICY "xs_series_select" ON public.xs_series FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_favoris_select" ON public.xs_favoris;
CREATE POLICY "xs_favoris_select" ON public.xs_favoris FOR SELECT USING (user_id = auth.uid());

-- ── Programme : création ou modification (contenu vérifié : 7 jours et 20 exercices par jour au plus) ──
CREATE OR REPLACE FUNCTION public.xs_sauver_programme(p_id uuid, p_nom text, p_modele text, p_contenu jsonb, p_activer boolean DEFAULT false)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id   uuid := p_id;
  v_jour jsonb;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF p_nom IS NULL OR length(trim(p_nom)) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Nom invalide.'; END IF;
  IF p_contenu IS NULL OR jsonb_typeof(p_contenu->'jours') <> 'array'
     OR jsonb_array_length(p_contenu->'jours') NOT BETWEEN 1 AND 7
     OR length(p_contenu::text) > 30000 THEN
    RAISE EXCEPTION 'Programme invalide.';
  END IF;
  FOR v_jour IN SELECT * FROM jsonb_array_elements(p_contenu->'jours') LOOP
    IF jsonb_typeof(v_jour->'exos') <> 'array' OR jsonb_array_length(v_jour->'exos') > 20 THEN
      RAISE EXCEPTION 'Programme invalide.';
    END IF;
  END LOOP;

  IF v_id IS NULL THEN
    IF (SELECT count(*) FROM public.xs_programmes WHERE user_id = auth.uid()) >= 30 THEN
      RAISE EXCEPTION 'Trop de programmes.';
    END IF;
    INSERT INTO public.xs_programmes (user_id, nom, modele, contenu)
    VALUES (auth.uid(), trim(p_nom), nullif(p_modele, ''), p_contenu)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_programmes SET nom = trim(p_nom), contenu = p_contenu, updated_at = now()
    WHERE id = v_id AND user_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'Programme introuvable.'; END IF;
  END IF;

  IF p_activer THEN
    UPDATE public.xs_programmes SET actif = false WHERE user_id = auth.uid() AND actif AND id <> v_id;
    UPDATE public.xs_programmes SET actif = true WHERE id = v_id;
  END IF;
  RETURN v_id;
END;
$$;

-- ── Programme suivi (un seul à la fois ; NULL = aucun) ──
CREATE OR REPLACE FUNCTION public.xs_activer_programme(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  UPDATE public.xs_programmes SET actif = false WHERE user_id = auth.uid() AND actif;
  IF p_id IS NOT NULL THEN
    UPDATE public.xs_programmes SET actif = true WHERE id = p_id AND user_id = auth.uid();
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_programme(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_programmes WHERE id = p_id AND user_id = auth.uid();
END;
$$;

-- ── Enregistrement d'une séance terminée, avec détection des records personnels ──
--   p = { id, nom, programme_id, jour, debut, fin, ressenti, note,
--         exos: [ { ex, series: [ { reps, kg, duree_s, distance_km } ] } ] }
--   Renvoyer deux fois la même séance (même id) ne crée pas de doublon.
CREATE OR REPLACE FUNCTION public.xs_enregistrer_seance(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id      uuid := (p->>'id')::uuid;
  v_debut   timestamptz := (p->>'debut')::timestamptz;
  v_fin     timestamptz := (p->>'fin')::timestamptz;
  v_date    date;
  v_prog    uuid := nullif(p->>'programme_id', '')::uuid;
  v_exo     jsonb;
  v_serie   jsonb;
  v_ordre   int := 0;
  v_num     int;
  v_nb      int := 0;
  v_ex      text;
  v_records jsonb := '[]'::jsonb;
  v_avant   numeric;
  v_apres   numeric;
  v_champ   text;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF v_id IS NULL OR v_debut IS NULL OR v_fin IS NULL OR v_fin < v_debut
     OR v_debut < now() - interval '30 days' OR v_fin > now() + interval '1 day' THEN
    RAISE EXCEPTION 'Séance invalide.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.xs_seances WHERE id = v_id) THEN
    IF EXISTS (SELECT 1 FROM public.xs_seances WHERE id = v_id AND user_id = auth.uid()) THEN
      RETURN jsonb_build_object('id', v_id, 'records', '[]'::jsonb, 'deja', true);
    END IF;
    RAISE EXCEPTION 'Séance invalide.';
  END IF;
  IF jsonb_typeof(p->'exos') <> 'array' OR jsonb_array_length(p->'exos') > 40 OR length(p::text) > 60000 THEN
    RAISE EXCEPTION 'Séance invalide.';
  END IF;
  IF v_prog IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.xs_programmes WHERE id = v_prog AND user_id = auth.uid()) THEN
    v_prog := NULL;
  END IF;
  v_date := (v_debut AT TIME ZONE 'Africa/Casablanca')::date;

  INSERT INTO public.xs_seances (id, user_id, programme_id, jour, nom, debut, fin, duree_s, ressenti, note)
  VALUES (v_id, auth.uid(), v_prog,
          CASE WHEN (p->>'jour') ~ '^[0-6]$' THEN (p->>'jour')::smallint END,
          left(coalesce(nullif(trim(p->>'nom'), ''), 'Séance'), 80),
          v_debut, v_fin, least(43200, extract(epoch FROM v_fin - v_debut)::int),
          CASE WHEN (p->>'ressenti') ~ '^[1-5]$' THEN (p->>'ressenti')::smallint END,
          nullif(left(trim(coalesce(p->>'note', '')), 500), ''));

  FOR v_exo IN SELECT * FROM jsonb_array_elements(p->'exos') LOOP
    v_ex := left(coalesce(v_exo->>'ex', ''), 60);
    IF v_ex = '' OR jsonb_typeof(v_exo->'series') <> 'array' OR jsonb_array_length(v_exo->'series') > 30 THEN
      RAISE EXCEPTION 'Séance invalide.';
    END IF;
    v_ordre := v_ordre + 1;
    v_num := 0;
    FOR v_serie IN SELECT * FROM jsonb_array_elements(v_exo->'series') LOOP
      v_num := v_num + 1;
      INSERT INTO public.xs_series (seance_id, user_id, exercice, ordre, num, reps, kg, duree_s, distance_km, date)
      VALUES (v_id, auth.uid(), v_ex, v_ordre, v_num,
              nullif(v_serie->>'reps', '')::smallint,
              round(nullif(v_serie->>'kg', '')::numeric, 1),
              nullif(v_serie->>'duree_s', '')::integer,
              round(nullif(v_serie->>'distance_km', '')::numeric, 2),
              v_date);
      v_nb := v_nb + 1;
    END LOOP;
  END LOOP;

  -- Records : charge (kg) si l'exercice est chargé, sinon répétitions, durée ou distance.
  -- Le tout premier enregistrement d'un exercice n'est pas compté comme record.
  FOR v_ex IN SELECT DISTINCT exercice FROM public.xs_series WHERE seance_id = v_id LOOP
    SELECT CASE WHEN bool_or(kg > 0) THEN 'kg' WHEN bool_or(reps > 0) THEN 'reps'
                WHEN bool_or(distance_km > 0) THEN 'distance_km' WHEN bool_or(duree_s > 0) THEN 'duree_s' END
      INTO v_champ FROM public.xs_series WHERE seance_id = v_id AND exercice = v_ex;
    CONTINUE WHEN v_champ IS NULL;
    EXECUTE format('SELECT max(%1$I)::numeric FROM public.xs_series WHERE user_id = $1 AND exercice = $2 AND seance_id <> $3 %2$s',
                   v_champ, CASE WHEN v_champ = 'reps' THEN 'AND coalesce(kg, 0) = 0' ELSE '' END)
      INTO v_avant USING auth.uid(), v_ex, v_id;
    EXECUTE format('SELECT max(%I)::numeric FROM public.xs_series WHERE seance_id = $1 AND exercice = $2', v_champ)
      INTO v_apres USING v_id, v_ex;
    IF v_avant IS NOT NULL AND v_apres > v_avant THEN
      EXECUTE format('UPDATE public.xs_series SET record = true WHERE id = (SELECT id FROM public.xs_series WHERE seance_id = $1 AND exercice = $2 ORDER BY %I DESC NULLS LAST, num LIMIT 1)', v_champ)
        USING v_id, v_ex;
      v_records := v_records || jsonb_build_object('ex', v_ex, 'type', v_champ, 'valeur', v_apres, 'avant', v_avant);
    END IF;
  END LOOP;

  UPDATE public.xs_seances SET
    nb_series = v_nb,
    volume = coalesce((SELECT sum(coalesce(reps, 0) * coalesce(kg, 0)) FROM public.xs_series WHERE seance_id = v_id), 0)
  WHERE id = v_id;

  RETURN jsonb_build_object('id', v_id, 'records', v_records);
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_seance(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_seances WHERE id = p_id AND user_id = auth.uid();
END;
$$;

-- ── Favori : ajoute ou retire ; renvoie true si l'exercice est maintenant en favori ──
CREATE OR REPLACE FUNCTION public.xs_basculer_favori(p_exercice text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF p_exercice IS NULL OR length(p_exercice) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Exercice invalide.'; END IF;
  DELETE FROM public.xs_favoris WHERE user_id = auth.uid() AND exercice = p_exercice;
  IF FOUND THEN RETURN false; END IF;
  IF (SELECT count(*) FROM public.xs_favoris WHERE user_id = auth.uid()) >= 300 THEN RAISE EXCEPTION 'Trop de favoris.'; END IF;
  INSERT INTO public.xs_favoris (user_id, exercice) VALUES (auth.uid(), p_exercice);
  RETURN true;
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_sauver_programme(uuid, text, text, jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_activer_programme(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_programme(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_enregistrer_seance(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_seance(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_basculer_favori(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_sauver_programme(uuid, text, text, jsonb, boolean), public.xs_activer_programme(uuid),
  public.xs_supprimer_programme(uuid), public.xs_enregistrer_seance(jsonb), public.xs_supprimer_seance(uuid),
  public.xs_basculer_favori(text)
  TO authenticated;
GRANT SELECT ON public.xs_programmes, public.xs_seances, public.xs_series, public.xs_favoris TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification : les 4 nouvelles tables ──
SELECT 'xs_programmes' AS table_creee, count(*) AS lignes FROM public.xs_programmes
UNION ALL SELECT 'xs_seances', count(*) FROM public.xs_seances
UNION ALL SELECT 'xs_series', count(*) FROM public.xs_series
UNION ALL SELECT 'xs_favoris', count(*) FROM public.xs_favoris;
