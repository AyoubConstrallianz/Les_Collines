-- ════════════════════════════════════════════════════════════════
-- 67 — XSPORT (lot 2) : pesées, mensurations, photos de progression
--   Crée les tables xs_pesees, xs_mensurations et xs_photos et leurs fonctions.
--   Chaque adhérent ne voit que ses propres lignes ; personne d'autre (ni coach,
--   ni administrateur) ne lit ces données pour l'instant.
--   Le poids du profil suit automatiquement la dernière pesée.
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 et 66. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Pesées (une par jour au maximum) ──
CREATE TABLE IF NOT EXISTS public.xs_pesees (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date       date NOT NULL,
  poids      numeric(5,1) NOT NULL CHECK (poids BETWEEN 25 AND 350),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date)
);

-- ── Mensurations en cm (une série par jour au maximum) ──
CREATE TABLE IF NOT EXISTS public.xs_mensurations (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date         date NOT NULL,
  tour_taille  numeric(4,1) CHECK (tour_taille IS NULL OR tour_taille BETWEEN 10 AND 250),
  hanches      numeric(4,1) CHECK (hanches     IS NULL OR hanches     BETWEEN 10 AND 250),
  poitrine     numeric(4,1) CHECK (poitrine    IS NULL OR poitrine    BETWEEN 10 AND 250),
  bras         numeric(4,1) CHECK (bras        IS NULL OR bras        BETWEEN 10 AND 250),
  cuisse       numeric(4,1) CHECK (cuisse      IS NULL OR cuisse      BETWEEN 10 AND 250),
  mollet       numeric(4,1) CHECK (mollet      IS NULL OR mollet      BETWEEN 10 AND 250),
  cou          numeric(4,1) CHECK (cou         IS NULL OR cou         BETWEEN 10 AND 250),
  masse_grasse numeric(3,1) CHECK (masse_grasse IS NULL OR masse_grasse BETWEEN 3 AND 70),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date),
  CONSTRAINT xs_mensurations_non_vide CHECK (num_nonnulls(tour_taille, hanches, poitrine, bras, cuisse, mollet, cou, masse_grasse) > 0)
);

-- ── Photos de progression (une par jour et par angle) ; fichiers dans l'espace privé « xsport » ──
CREATE TABLE IF NOT EXISTS public.xs_photos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date       date NOT NULL,
  angle      text NOT NULL CHECK (angle IN ('face', 'profil', 'dos')),
  path       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, date, angle)
);

-- ── Sécurité : chacun lit uniquement ses lignes ; écriture uniquement par les fonctions ci-dessous ──
ALTER TABLE public.xs_pesees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_mensurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_photos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_pesees_select" ON public.xs_pesees;
CREATE POLICY "xs_pesees_select" ON public.xs_pesees FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_mensurations_select" ON public.xs_mensurations;
CREATE POLICY "xs_mensurations_select" ON public.xs_mensurations FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_photos_select" ON public.xs_photos;
CREATE POLICY "xs_photos_select" ON public.xs_photos FOR SELECT USING (user_id = auth.uid());

-- ── Date acceptée : depuis 2000, jusqu'à demain au plus (tolérance de fuseau horaire) ──
CREATE OR REPLACE FUNCTION public.xs_date_ok(p_date date)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
  SELECT p_date IS NOT NULL
     AND p_date >= DATE '2000-01-01'
     AND p_date <= (now() AT TIME ZONE 'Africa/Casablanca')::date + 1;
$$;

-- ── Le profil suit les pesées : poids actuel = dernière pesée ; poids initial = première (s'il est vide) ──
CREATE OR REPLACE FUNCTION public.xs_sync_poids(p_user uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.xs_profils AS x (user_id, poids_actuel, poids_initial)
  SELECT p_user,
         (SELECT poids FROM public.xs_pesees WHERE user_id = p_user ORDER BY date DESC LIMIT 1),
         (SELECT poids FROM public.xs_pesees WHERE user_id = p_user ORDER BY date ASC LIMIT 1)
  WHERE EXISTS (SELECT 1 FROM public.xs_pesees WHERE user_id = p_user)
  ON CONFLICT (user_id) DO UPDATE SET
    poids_actuel  = EXCLUDED.poids_actuel,
    poids_initial = coalesce(x.poids_initial, EXCLUDED.poids_initial),
    updated_at    = now();
$$;

-- ── Ajouter ou corriger la pesée d'un jour ──
CREATE OR REPLACE FUNCTION public.xs_ajouter_pesee(p_date date, p_poids numeric)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok(p_date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
  IF p_poids IS NULL OR p_poids < 25 OR p_poids > 350 THEN RAISE EXCEPTION 'Poids invalide.'; END IF;
  INSERT INTO public.xs_pesees (user_id, date, poids) VALUES (auth.uid(), p_date, round(p_poids, 1))
  ON CONFLICT (user_id, date) DO UPDATE SET poids = EXCLUDED.poids;
  PERFORM public.xs_sync_poids(auth.uid());
  RETURN public.xs_moi();
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_pesee(p_id bigint)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_pesees WHERE id = p_id AND user_id = auth.uid();
  PERFORM public.xs_sync_poids(auth.uid());
  RETURN public.xs_moi();
END;
$$;

-- ── Ajouter ou corriger les mensurations d'un jour (les champs vides restent vides) ──
CREATE OR REPLACE FUNCTION public.xs_maj_mensuration(p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_date date := nullif(p->>'date', '')::date;
  v_tt numeric := nullif(p->>'tour_taille', '')::numeric;
  v_ha numeric := nullif(p->>'hanches', '')::numeric;
  v_po numeric := nullif(p->>'poitrine', '')::numeric;
  v_br numeric := nullif(p->>'bras', '')::numeric;
  v_cu numeric := nullif(p->>'cuisse', '')::numeric;
  v_mo numeric := nullif(p->>'mollet', '')::numeric;
  v_co numeric := nullif(p->>'cou', '')::numeric;
  v_mg numeric := nullif(p->>'masse_grasse', '')::numeric;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok(v_date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
  IF num_nonnulls(v_tt, v_ha, v_po, v_br, v_cu, v_mo, v_co, v_mg) = 0 THEN RAISE EXCEPTION 'Aucune mesure.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(ARRAY[v_tt, v_ha, v_po, v_br, v_cu, v_mo, v_co]) m WHERE m IS NOT NULL AND (m < 10 OR m > 250))
     OR (v_mg IS NOT NULL AND (v_mg < 3 OR v_mg > 70)) THEN
    RAISE EXCEPTION 'Mesure invalide.';
  END IF;
  INSERT INTO public.xs_mensurations (user_id, date, tour_taille, hanches, poitrine, bras, cuisse, mollet, cou, masse_grasse)
  VALUES (auth.uid(), v_date, round(v_tt, 1), round(v_ha, 1), round(v_po, 1), round(v_br, 1),
          round(v_cu, 1), round(v_mo, 1), round(v_co, 1), round(v_mg, 1))
  ON CONFLICT (user_id, date) DO UPDATE SET
    tour_taille = EXCLUDED.tour_taille, hanches = EXCLUDED.hanches, poitrine = EXCLUDED.poitrine,
    bras = EXCLUDED.bras, cuisse = EXCLUDED.cuisse, mollet = EXCLUDED.mollet, cou = EXCLUDED.cou,
    masse_grasse = EXCLUDED.masse_grasse;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_mensuration(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_mensurations WHERE id = p_id AND user_id = auth.uid();
END;
$$;

-- ── Photo de progression : renvoie l'ancien fichier remplacé (à effacer par l'application) ──
CREATE OR REPLACE FUNCTION public.xs_ajouter_photo(p_date date, p_angle text, p_path text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ancien text;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok(p_date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
  IF p_angle NOT IN ('face', 'profil', 'dos') THEN RAISE EXCEPTION 'Angle invalide.'; END IF;
  IF p_path IS NULL OR p_path NOT LIKE auth.uid()::text || '/progres-%' OR p_path LIKE '%..%' THEN
    RAISE EXCEPTION 'Chemin de photo invalide.';
  END IF;
  IF (SELECT count(*) FROM public.xs_photos WHERE user_id = auth.uid()) >= 600 THEN
    RAISE EXCEPTION 'Trop de photos.';
  END IF;
  SELECT path INTO v_ancien FROM public.xs_photos WHERE user_id = auth.uid() AND date = p_date AND angle = p_angle;
  INSERT INTO public.xs_photos (user_id, date, angle, path) VALUES (auth.uid(), p_date, p_angle, p_path)
  ON CONFLICT (user_id, date, angle) DO UPDATE SET path = EXCLUDED.path, created_at = now();
  RETURN CASE WHEN v_ancien IS DISTINCT FROM p_path THEN v_ancien END;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_photo(p_id bigint)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_path text;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_photos WHERE id = p_id AND user_id = auth.uid() RETURNING path INTO v_path;
  RETURN v_path;
END;
$$;

-- ── Profil (script 66) : changer le « poids actuel » dans le profil enregistre aussi la pesée du jour ──
CREATE OR REPLACE FUNCTION public.xs_maj_profil(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dn     date := nullif(p->>'date_naissance', '')::date;
  v_auj    date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  v_poids  numeric := nullif(p->>'poids_actuel', '')::numeric;
  v_dernier numeric;
BEGIN
  IF NOT public.xs_compte_actif() THEN
    RAISE EXCEPTION 'Compte XSPORT inactif.';
  END IF;
  IF v_dn IS NOT NULL AND (v_dn < DATE '1920-01-01' OR v_dn > v_auj - 3650) THEN
    RAISE EXCEPTION 'Date de naissance invalide.';
  END IF;
  INSERT INTO public.xs_profils AS x
    (user_id, telephone, date_naissance, sexe, taille_cm, poids_initial, poids_actuel, poids_cible, objectif, niveau, updated_at)
  VALUES (
    auth.uid(),
    nullif(trim(p->>'telephone'), ''),
    v_dn,
    nullif(p->>'sexe', ''),
    nullif(p->>'taille_cm', '')::numeric,
    nullif(p->>'poids_initial', '')::numeric,
    v_poids,
    nullif(p->>'poids_cible', '')::numeric,
    nullif(p->>'objectif', ''),
    nullif(p->>'niveau', ''),
    now())
  ON CONFLICT (user_id) DO UPDATE SET
    telephone = EXCLUDED.telephone, date_naissance = EXCLUDED.date_naissance, sexe = EXCLUDED.sexe,
    taille_cm = EXCLUDED.taille_cm, poids_initial = EXCLUDED.poids_initial, poids_actuel = EXCLUDED.poids_actuel,
    poids_cible = EXCLUDED.poids_cible, objectif = EXCLUDED.objectif, niveau = EXCLUDED.niveau, updated_at = now();

  IF v_poids IS NOT NULL THEN
    SELECT poids INTO v_dernier FROM public.xs_pesees WHERE user_id = auth.uid() ORDER BY date DESC LIMIT 1;
    IF v_dernier IS DISTINCT FROM round(v_poids, 1) THEN
      INSERT INTO public.xs_pesees (user_id, date, poids) VALUES (auth.uid(), v_auj, round(v_poids, 1))
      ON CONFLICT (user_id, date) DO UPDATE SET poids = EXCLUDED.poids;
      PERFORM public.xs_sync_poids(auth.uid());
    END IF;
  END IF;
  RETURN public.xs_moi();
END;
$$;

-- ── Reprise : le poids déjà saisi dans un profil devient la première pesée ──
INSERT INTO public.xs_pesees (user_id, date, poids)
SELECT x.user_id, (x.updated_at AT TIME ZONE 'Africa/Casablanca')::date, round(x.poids_actuel, 1)
FROM public.xs_profils x
WHERE x.poids_actuel IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.xs_pesees p WHERE p.user_id = x.user_id)
ON CONFLICT (user_id, date) DO NOTHING;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_sync_poids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_ajouter_pesee(date, numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_pesee(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_maj_mensuration(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_mensuration(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_ajouter_photo(date, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_photo(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_maj_profil(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_ajouter_pesee(date, numeric), public.xs_supprimer_pesee(bigint),
  public.xs_maj_mensuration(jsonb), public.xs_supprimer_mensuration(bigint),
  public.xs_ajouter_photo(date, text, text), public.xs_supprimer_photo(bigint),
  public.xs_maj_profil(jsonb)
  TO authenticated;
GRANT SELECT ON public.xs_pesees, public.xs_mensurations, public.xs_photos TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification : nombre de lignes dans chaque nouvelle table ──
SELECT 'xs_pesees' AS table_creee, count(*) AS lignes FROM public.xs_pesees
UNION ALL SELECT 'xs_mensurations', count(*) FROM public.xs_mensurations
UNION ALL SELECT 'xs_photos', count(*) FROM public.xs_photos;
