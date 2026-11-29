-- ════════════════════════════════════════════════════════════════
-- 69 — XSPORT (lot 4) : nutrition (journal des repas, eau, aliments perso, objectifs)
--   La base d'aliments (Ciqual + plats marocains) est livrée avec l'application ;
--   chaque ligne du journal garde une copie des valeurs au moment de l'ajout.
--   Chaque adhérent ne voit que ses propres lignes.
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 à 68. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Réglages nutrition (objectifs personnalisés, mode Ramadan) ; vide = calcul automatique ──
CREATE TABLE IF NOT EXISTS public.xs_nutrition_reglages (
  user_id    uuid PRIMARY KEY REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  kcal       integer CHECK (kcal IS NULL OR kcal BETWEEN 800 AND 6000),
  proteines  integer CHECK (proteines IS NULL OR proteines BETWEEN 10 AND 400),
  glucides   integer CHECK (glucides IS NULL OR glucides BETWEEN 10 AND 900),
  lipides    integer CHECK (lipides IS NULL OR lipides BETWEEN 10 AND 300),
  eau_verres smallint CHECK (eau_verres IS NULL OR eau_verres BETWEEN 1 AND 30),
  ramadan    boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Aliments créés par l'adhérent (valeurs pour 100 g) ──
CREATE TABLE IF NOT EXISTS public.xs_aliments_perso (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  nom        text NOT NULL CHECK (length(nom) BETWEEN 1 AND 80),
  kcal       numeric(6,1) NOT NULL CHECK (kcal BETWEEN 0 AND 950),
  proteines  numeric(5,2) NOT NULL DEFAULT 0 CHECK (proteines BETWEEN 0 AND 100),
  glucides   numeric(5,2) NOT NULL DEFAULT 0 CHECK (glucides BETWEEN 0 AND 100),
  lipides    numeric(5,2) NOT NULL DEFAULT 0 CHECK (lipides BETWEEN 0 AND 100),
  fibres     numeric(5,2) NOT NULL DEFAULT 0 CHECK (fibres BETWEEN 0 AND 100),
  portion_g  numeric(6,1) CHECK (portion_g IS NULL OR portion_g BETWEEN 1 AND 3000),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Journal : une ligne par aliment mangé ──
CREATE TABLE IF NOT EXISTS public.xs_repas (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date       date NOT NULL,
  repas      text NOT NULL CHECK (repas IN ('matin', 'midi', 'gouter', 'soir')),
  aliment    text CHECK (aliment IS NULL OR length(aliment) <= 60),
  perso_id   uuid REFERENCES public.xs_aliments_perso(id) ON DELETE SET NULL,
  nom        text NOT NULL CHECK (length(nom) BETWEEN 1 AND 80),
  quantite_g numeric(6,1) NOT NULL CHECK (quantite_g BETWEEN 0.5 AND 3000),
  portion    text CHECK (portion IS NULL OR length(portion) <= 20),
  nb         numeric(5,2) CHECK (nb IS NULL OR nb BETWEEN 0.1 AND 50),
  kcal       numeric(7,1) NOT NULL CHECK (kcal BETWEEN 0 AND 10000),
  proteines  numeric(6,2) NOT NULL DEFAULT 0,
  glucides   numeric(6,2) NOT NULL DEFAULT 0,
  lipides    numeric(6,2) NOT NULL DEFAULT 0,
  fibres     numeric(6,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xs_repas_user_date ON public.xs_repas (user_id, date DESC);

-- ── Eau bue (verres de 250 ml) ──
CREATE TABLE IF NOT EXISTS public.xs_eau (
  user_id uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  date    date NOT NULL,
  verres  smallint NOT NULL CHECK (verres BETWEEN 0 AND 40),
  PRIMARY KEY (user_id, date)
);

-- ── Aliments favoris ──
CREATE TABLE IF NOT EXISTS public.xs_aliments_favoris (
  user_id uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  aliment text NOT NULL CHECK (length(aliment) BETWEEN 1 AND 60),
  PRIMARY KEY (user_id, aliment)
);

-- ── Sécurité : chacun lit uniquement ses lignes ; écriture uniquement par les fonctions ci-dessous ──
ALTER TABLE public.xs_nutrition_reglages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_aliments_perso ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_repas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_eau ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_aliments_favoris ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_nutrition_reglages_select" ON public.xs_nutrition_reglages;
CREATE POLICY "xs_nutrition_reglages_select" ON public.xs_nutrition_reglages FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_aliments_perso_select" ON public.xs_aliments_perso;
CREATE POLICY "xs_aliments_perso_select" ON public.xs_aliments_perso FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_repas_select" ON public.xs_repas;
CREATE POLICY "xs_repas_select" ON public.xs_repas FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_eau_select" ON public.xs_eau;
CREATE POLICY "xs_eau_select" ON public.xs_eau FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_aliments_favoris_select" ON public.xs_aliments_favoris;
CREATE POLICY "xs_aliments_favoris_select" ON public.xs_aliments_favoris FOR SELECT USING (user_id = auth.uid());

-- ── Ajouter des aliments au journal (un ou plusieurs : « copier le repas d'hier ») ──
--   p = [ { date, repas, aliment | perso_id, nom, quantite_g, portion, nb, kcal, proteines, glucides, lipides, fibres } ]
CREATE OR REPLACE FUNCTION public.xs_ajouter_repas(p jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_l    jsonb;
  v_nb   integer := 0;
  v_date date;
  v_g    numeric;
  v_perso uuid;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF jsonb_typeof(p) <> 'array' OR jsonb_array_length(p) NOT BETWEEN 1 AND 40 THEN RAISE EXCEPTION 'Repas invalide.'; END IF;
  FOR v_l IN SELECT * FROM jsonb_array_elements(p) LOOP
    v_date := (v_l->>'date')::date;
    v_g := (v_l->>'quantite_g')::numeric;
    IF NOT public.xs_date_ok(v_date) THEN RAISE EXCEPTION 'Date invalide.'; END IF;
    IF v_g IS NULL OR v_g < 0.5 OR v_g > 3000 THEN RAISE EXCEPTION 'Quantité invalide.'; END IF;
    -- Les valeurs ne peuvent pas dépasser ce qu'un aliment pur peut contenir pour cette quantité
    IF coalesce((v_l->>'kcal')::numeric, -1) NOT BETWEEN 0 AND v_g * 9.5
       OR coalesce((v_l->>'proteines')::numeric, 0) NOT BETWEEN 0 AND v_g
       OR coalesce((v_l->>'glucides')::numeric, 0) NOT BETWEEN 0 AND v_g
       OR coalesce((v_l->>'lipides')::numeric, 0) NOT BETWEEN 0 AND v_g
       OR coalesce((v_l->>'fibres')::numeric, 0) NOT BETWEEN 0 AND v_g THEN
      RAISE EXCEPTION 'Valeurs nutritionnelles invalides.';
    END IF;
    v_perso := nullif(v_l->>'perso_id', '')::uuid;
    IF v_perso IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.xs_aliments_perso WHERE id = v_perso AND user_id = auth.uid()) THEN
      v_perso := NULL;
    END IF;
    INSERT INTO public.xs_repas (user_id, date, repas, aliment, perso_id, nom, quantite_g, portion, nb, kcal, proteines, glucides, lipides, fibres)
    VALUES (auth.uid(), v_date, v_l->>'repas', nullif(left(v_l->>'aliment', 60), ''), v_perso,
            left(coalesce(nullif(trim(v_l->>'nom'), ''), '?'), 80), round(v_g, 1),
            nullif(left(v_l->>'portion', 20), ''), round(nullif(v_l->>'nb', '')::numeric, 2),
            round((v_l->>'kcal')::numeric, 1), round(coalesce((v_l->>'proteines')::numeric, 0), 2),
            round(coalesce((v_l->>'glucides')::numeric, 0), 2), round(coalesce((v_l->>'lipides')::numeric, 0), 2),
            round(coalesce((v_l->>'fibres')::numeric, 0), 2));
    v_nb := v_nb + 1;
  END LOOP;
  RETURN v_nb;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_repas(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_repas WHERE id = p_id AND user_id = auth.uid();
END;
$$;

-- ── Eau : nombre de verres bus ce jour-là ──
CREATE OR REPLACE FUNCTION public.xs_eau_jour(p_date date, p_verres integer)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT public.xs_date_ok(p_date) OR p_verres IS NULL OR p_verres NOT BETWEEN 0 AND 40 THEN RAISE EXCEPTION 'Valeur invalide.'; END IF;
  INSERT INTO public.xs_eau (user_id, date, verres) VALUES (auth.uid(), p_date, p_verres)
  ON CONFLICT (user_id, date) DO UPDATE SET verres = EXCLUDED.verres;
END;
$$;

-- ── Aliment personnel : création ou modification ──
CREATE OR REPLACE FUNCTION public.xs_sauver_aliment_perso(p jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid := nullif(p->>'id', '')::uuid;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF v_id IS NULL THEN
    IF (SELECT count(*) FROM public.xs_aliments_perso WHERE user_id = auth.uid()) >= 300 THEN RAISE EXCEPTION 'Trop d''aliments.'; END IF;
    INSERT INTO public.xs_aliments_perso (user_id, nom, kcal, proteines, glucides, lipides, fibres, portion_g)
    VALUES (auth.uid(), trim(p->>'nom'), (p->>'kcal')::numeric, coalesce((p->>'proteines')::numeric, 0),
            coalesce((p->>'glucides')::numeric, 0), coalesce((p->>'lipides')::numeric, 0), coalesce((p->>'fibres')::numeric, 0),
            nullif(p->>'portion_g', '')::numeric)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_aliments_perso SET nom = trim(p->>'nom'), kcal = (p->>'kcal')::numeric,
      proteines = coalesce((p->>'proteines')::numeric, 0), glucides = coalesce((p->>'glucides')::numeric, 0),
      lipides = coalesce((p->>'lipides')::numeric, 0), fibres = coalesce((p->>'fibres')::numeric, 0),
      portion_g = nullif(p->>'portion_g', '')::numeric
    WHERE id = v_id AND user_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'Aliment introuvable.'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_supprimer_aliment_perso(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  DELETE FROM public.xs_aliments_perso WHERE id = p_id AND user_id = auth.uid();
END;
$$;

-- ── Favori : ajoute ou retire ; renvoie true si l'aliment est maintenant en favori ──
CREATE OR REPLACE FUNCTION public.xs_basculer_aliment_favori(p_aliment text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF p_aliment IS NULL OR length(p_aliment) NOT BETWEEN 1 AND 60 THEN RAISE EXCEPTION 'Aliment invalide.'; END IF;
  DELETE FROM public.xs_aliments_favoris WHERE user_id = auth.uid() AND aliment = p_aliment;
  IF FOUND THEN RETURN false; END IF;
  IF (SELECT count(*) FROM public.xs_aliments_favoris WHERE user_id = auth.uid()) >= 300 THEN RAISE EXCEPTION 'Trop de favoris.'; END IF;
  INSERT INTO public.xs_aliments_favoris (user_id, aliment) VALUES (auth.uid(), p_aliment);
  RETURN true;
END;
$$;

-- ── Réglages : objectifs personnalisés (vides = calcul automatique) et mode Ramadan ──
CREATE OR REPLACE FUNCTION public.xs_reglages_nutrition(p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  INSERT INTO public.xs_nutrition_reglages AS r (user_id, kcal, proteines, glucides, lipides, eau_verres, ramadan, updated_at)
  VALUES (auth.uid(), nullif(p->>'kcal', '')::integer, nullif(p->>'proteines', '')::integer, nullif(p->>'glucides', '')::integer,
          nullif(p->>'lipides', '')::integer, nullif(p->>'eau_verres', '')::smallint, coalesce((p->>'ramadan')::boolean, false), now())
  ON CONFLICT (user_id) DO UPDATE SET
    kcal = EXCLUDED.kcal, proteines = EXCLUDED.proteines, glucides = EXCLUDED.glucides, lipides = EXCLUDED.lipides,
    eau_verres = EXCLUDED.eau_verres, ramadan = EXCLUDED.ramadan, updated_at = now();
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_ajouter_repas(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_repas(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_eau_jour(date, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_sauver_aliment_perso(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_supprimer_aliment_perso(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_basculer_aliment_favori(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_reglages_nutrition(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_ajouter_repas(jsonb), public.xs_supprimer_repas(bigint), public.xs_eau_jour(date, integer),
  public.xs_sauver_aliment_perso(jsonb), public.xs_supprimer_aliment_perso(uuid), public.xs_basculer_aliment_favori(text),
  public.xs_reglages_nutrition(jsonb)
  TO authenticated;
GRANT SELECT ON public.xs_nutrition_reglages, public.xs_aliments_perso, public.xs_repas, public.xs_eau, public.xs_aliments_favoris TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification : les 5 nouvelles tables ──
SELECT 'xs_nutrition_reglages' AS table_creee, count(*) AS lignes FROM public.xs_nutrition_reglages
UNION ALL SELECT 'xs_aliments_perso', count(*) FROM public.xs_aliments_perso
UNION ALL SELECT 'xs_repas', count(*) FROM public.xs_repas
UNION ALL SELECT 'xs_eau', count(*) FROM public.xs_eau
UNION ALL SELECT 'xs_aliments_favoris', count(*) FROM public.xs_aliments_favoris;
