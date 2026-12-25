-- ════════════════════════════════════════════════════════════════
-- 80 — Paiement par sport : chaque sport d'un client a sa propre période
--   Exemple : un client en Musculation depuis le 14/11 ajoute la Boxe le 25/12 et paie 400 DH :
--     Musculation 200 DH, période du 14/12 au 13/01 ; Boxe 200 DH, période du 25/12 au 24/01 ;
--     un seul reçu, encaissé le 25/12.
--
--   • paiements.sport         : sport payé par cette ligne (vide = tous les sports du client, comme avant)
--   • paiements.debut_periode : début de la période payée (vide = date du paiement, comme avant)
--     La date du paiement reste le jour où l'argent est encaissé (caisse du jour, n° de reçu).
--   • Portes : un client passe une porte seulement si un de ses sports de cette porte est payé
--     (Porte 1 = Musculation, Porte 2 = arts martiaux…). Les horaires des séances et la date de
--     fin écrite sur l'appareil ne tiennent compte que des sports payés de cette porte.
--     Délai de grâce inchangé (réglé dans Accès & Portes).
--   • XSPORT et écran des passages : période lue depuis le début de période.
--
--   Les paiements déjà enregistrés ne changent pas : leurs deux nouvelles colonnes restent vides,
--   donc ils couvrent tous les sports du client à partir de leur date, exactement comme avant.
--
-- Prérequis : scripts 43 à 79. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── 0. Contrôles avant toute modification (rien n'est changé si l'un d'eux échoue) ──
DO $$
DECLARE
  v_def TEXT;
BEGIN
  IF to_regprocedure('public.acces_delai_grace()') IS NULL THEN
    RAISE EXCEPTION 'Exécutez d''abord le script 79 (délai de grâce réglable).';
  END IF;
  SELECT pg_get_functiondef('public.acces_autonome_synchro(text)'::regprocedure) INTO v_def;
  IF position('public.acces_fin_client(r.pin);' IN v_def) = 0
     AND position('public.acces_fin_client(r.pin, v_porte);' IN v_def) = 0 THEN
    RAISE EXCEPTION 'acces_autonome_synchro : texte « public.acces_fin_client(r.pin); » introuvable, rien n''a été modifié.';
  END IF;
  SELECT pg_get_functiondef('public.ecran_passages(bigint)'::regprocedure) INTO v_def;
  IF position('jsonb_build_object(''date_paiement'', p.date_paiement, ''type'', p.type' IN v_def) = 0 THEN
    RAISE EXCEPTION 'ecran_passages : texte « jsonb_build_object(''date_paiement'', … ''type'', p.type » introuvable, rien n''a été modifié.';
  END IF;
END $$;

-- Nombre de personnes autorisées sur chaque porte AVANT le script (comparé à la fin)
DROP TABLE IF EXISTS pg_temp._acces_avant;
CREATE TEMP TABLE _acces_avant AS
SELECT 1 AS porte, count(*) AS n FROM public.acces_autorises(1)
UNION ALL
SELECT 2, count(*) FROM public.acces_autorises(2);

-- ── 1. Nouvelles colonnes ──
ALTER TABLE public.paiements ADD COLUMN IF NOT EXISTS sport TEXT;
ALTER TABLE public.paiements ADD COLUMN IF NOT EXISTS debut_periode DATE;
COMMENT ON COLUMN public.paiements.sport IS 'Sport payé par cette ligne ; vide = tous les sports du client';
COMMENT ON COLUMN public.paiements.debut_periode IS 'Début de la période payée ; vide = date du paiement';

-- ── 2. Ce sport du client est-il payé aujourd'hui (délai de grâce compris) ? ──
CREATE OR REPLACE FUNCTION public.acces_sport_couvert(p_client UUID, p_sport TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.paiements p
    WHERE p.client_id = p_client
      AND (p.sport IS NULL OR lower(trim(p.sport)) = lower(trim(p_sport)))
      AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
      AND coalesce(p.debut_periode, p.date_paiement::date) <= (now() AT TIME ZONE 'UTC')::date
      AND public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type)
          + public.acces_delai_grace() >= (now() AT TIME ZONE 'UTC')::date)
$$;

-- ── 3. Personnes autorisées sur une porte ──
CREATE OR REPLACE FUNCTION public.acces_autorises(p_porte INT)
RETURNS TABLE (pin TEXT, nom TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Clients : un de leurs sports de cette porte est payé (fin depuis moins que le délai de grâce)
  SELECT c.numero_adherent::text, public.acces_nom(c.prenom, c.nom)
  FROM public.clients c
  WHERE c.numero_adherent IS NOT NULL
    -- « Inactif » est mis automatiquement à la fin de l'abonnement : il garde l'accès pendant le délai de grâce
    AND coalesce(c.statut, 'Actif') <> 'Suspendu'
    AND EXISTS (
      SELECT 1
      FROM public.sports s
      JOIN public.paiements p
        ON p.client_id = c.id
       AND (p.sport IS NULL OR lower(trim(p.sport)) = lower(trim(s.nom)))
      WHERE (s.porte = p_porte OR s.porte = 0)
        AND (to_jsonb(c.sports) ? s.nom OR s.nom = c.sport)
        AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
        AND coalesce(p.debut_periode, p.date_paiement::date) <= (now() AT TIME ZONE 'UTC')::date
        AND public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type)
            + public.acces_delai_grace() >= (now() AT TIME ZONE 'UTC')::date)
  UNION
  -- Personnel actif : un coach passe par les portes de ses disciplines, les autres salariés par les deux
  SELECT e.numero_acces::text, public.acces_nom(e.prenom, e.nom)
  FROM public.employes e
  WHERE e.numero_acces IS NOT NULL
    AND e.actif IS DISTINCT FROM false
    AND (
      NOT EXISTS (SELECT 1 FROM public.sports s
                  WHERE lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, ''))))
      OR EXISTS (SELECT 1 FROM public.sports s
                 WHERE lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')))
                   AND (s.porte = p_porte OR s.porte = 0)))
$$;

-- ── 4. Personnes qui peuvent ouvrir EN CE MOMENT (horaires des séances des sports payés) ──
CREATE OR REPLACE FUNCTION public.acces_ouverts(p_porte INT)
RETURNS TABLE (pin TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_maint  TIMESTAMP := now() AT TIME ZONE 'UTC';
  v_heure  TIME;
  v_jour   TEXT;
  v_avant  INTERVAL;
  v_fin    INTERVAL;
BEGIN
  v_heure := v_maint::time;
  v_jour  := (ARRAY['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'])[extract(isodow FROM v_maint)::int];
  v_avant := make_interval(mins => coalesce((SELECT nullif(valeur, '')::int FROM public.parametres WHERE cle = 'acces_avant_min'), 15));
  v_fin   := make_interval(mins => coalesce((SELECT nullif(valeur, '')::int FROM public.parametres WHERE cle = 'acces_fin_min'), 30));
  RETURN QUERY
  SELECT a.pin FROM public.acces_autorises(p_porte) a
  WHERE
    -- Personnel (pas un N° d'adhérent) : toujours
    NOT EXISTS (SELECT 1 FROM public.clients c WHERE c.numero_adherent::text = a.pin)
    -- Client : un de ses sports payés de cette porte est sans séance au planning, ou en séance maintenant
    OR EXISTS (
      SELECT 1
      FROM public.clients c
      JOIN public.sports s ON (s.porte = p_porte OR s.porte = 0) AND (to_jsonb(c.sports) ? s.nom OR s.nom = c.sport)
      WHERE c.numero_adherent::text = a.pin
        AND public.acces_sport_couvert(c.id, s.nom)
        AND (
          NOT EXISTS (SELECT 1 FROM public.planning pl WHERE lower(trim(pl.sport)) = lower(trim(s.nom)))
          OR EXISTS (
            SELECT 1 FROM public.planning pl
            WHERE lower(trim(pl.sport)) = lower(trim(s.nom))
              AND pl.jour = v_jour
              AND v_heure >= pl.heure_debut::time - v_avant
              AND v_heure <  pl.heure_fin::time - v_fin)));
END;
$$;

-- ── 5. Plage horaire d'un adhérent sur une porte (portes autonomes) : sports payés seulement ──
CREATE OR REPLACE FUNCTION public.acces_plage_id(p_pin TEXT, p_porte INT)
RETURNS SMALLINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cle   TEXT;
  v_libre BOOLEAN;
  v_id    SMALLINT;
BEGIN
  SELECT bool_or(NOT EXISTS (SELECT 1 FROM public.planning pl WHERE lower(trim(pl.sport)) = lower(trim(s.nom)))),
         string_agg(DISTINCT lower(trim(s.nom)), '|' ORDER BY lower(trim(s.nom)))
  INTO v_libre, v_cle
  FROM public.clients c
  JOIN public.sports s ON (s.porte = p_porte OR s.porte = 0) AND (to_jsonb(c.sports) ? s.nom OR s.nom = c.sport)
  WHERE c.numero_adherent::text = p_pin
    AND public.acces_sport_couvert(c.id, s.nom);
  -- Personnel, ou une discipline sans séance au Planning : 24h/24 (comme avant)
  IF v_cle IS NULL OR v_libre THEN RETURN 1; END IF;
  SELECT id INTO v_id FROM public.acces_plages WHERE cle = v_cle;
  IF v_id IS NULL THEN
    SELECT min(g)::smallint INTO v_id FROM generate_series(2, 49) g
    WHERE NOT EXISTS (SELECT 1 FROM public.acces_plages p WHERE p.id = g);
    IF v_id IS NULL THEN RETURN NULL; END IF;     -- plus de place : reste géré par le site
    INSERT INTO public.acces_plages (id, cle, commande) VALUES (v_id, v_cle, public.acces_plage_texte(v_id, v_cle))
    ON CONFLICT (cle) DO NOTHING;
    SELECT id INTO v_id FROM public.acces_plages WHERE cle = v_cle;
  END IF;
  RETURN v_id;
END;
$$;

-- ── 6. Date de fin écrite sur l'appareil (AAAAMMJJ) ──
-- Tous sports confondus (comme avant ; gardée pour compatibilité)
CREATE OR REPLACE FUNCTION public.acces_fin_client(p_pin TEXT)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_char(max(public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type))
                 + public.acces_delai_grace(), 'YYYYMMDD')::int
  FROM public.clients c
  JOIN public.paiements p ON p.client_id = c.id
  WHERE c.numero_adherent::text = p_pin
    AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
    AND coalesce(p.debut_periode, p.date_paiement::date) <= (now() AT TIME ZONE 'UTC')::date
$$;

-- Sur une porte : seulement les paiements des sports de cette porte (ou de tous les sports)
CREATE OR REPLACE FUNCTION public.acces_fin_client(p_pin TEXT, p_porte INT)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_char(max(public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type))
                 + public.acces_delai_grace(), 'YYYYMMDD')::int
  FROM public.clients c
  JOIN public.paiements p ON p.client_id = c.id
  WHERE c.numero_adherent::text = p_pin
    AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
    AND coalesce(p.debut_periode, p.date_paiement::date) <= (now() AT TIME ZONE 'UTC')::date
    AND (p.sport IS NULL OR EXISTS (
          SELECT 1 FROM public.sports s
          WHERE lower(trim(s.nom)) = lower(trim(p.sport))
            AND (s.porte = p_porte OR s.porte = 0)))
$$;

-- ── 7. Fonctions en place modifiées sur place (le reste ne change pas) ──
DO $$
DECLARE
  v_def TEXT;
  v_new TEXT;
  r     RECORD;
BEGIN
  -- Portes autonomes : date de fin de la porte de l'appareil
  SELECT pg_get_functiondef('public.acces_autonome_synchro(text)'::regprocedure) INTO v_def;
  IF position('public.acces_fin_client(r.pin);' IN v_def) > 0 THEN
    EXECUTE replace(v_def, 'public.acces_fin_client(r.pin);', 'public.acces_fin_client(r.pin, v_porte);');
    RAISE NOTICE 'acces_autonome_synchro : corrigée';
  ELSE
    RAISE NOTICE 'acces_autonome_synchro : déjà à jour';
  END IF;

  -- Écran des passages : l'écran reçoit aussi le sport et le début de période
  SELECT pg_get_functiondef('public.ecran_passages(bigint)'::regprocedure) INTO v_def;
  IF position('''debut_periode'', p.debut_periode' IN v_def) = 0 THEN
    EXECUTE replace(v_def,
      'jsonb_build_object(''date_paiement'', p.date_paiement, ''type'', p.type',
      'jsonb_build_object(''date_paiement'', p.date_paiement, ''type'', p.type, ''debut_periode'', p.debut_periode, ''sport'', p.sport');
    RAISE NOTICE 'ecran_passages : corrigée';
  ELSE
    RAISE NOTICE 'ecran_passages : déjà à jour';
  END IF;

  -- XSPORT et autres : la période commence au début de période (ou à la date du paiement)
  FOR r IN
    SELECT p.oid, p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prokind = 'f'
      AND (pg_get_functiondef(p.oid) LIKE '%acces_fin_couverture(p.date_paiement::date, p.type)%'
           OR pg_get_functiondef(p.oid) LIKE '%p.date_paiement::date AS debut%')
  LOOP
    v_new := replace(replace(pg_get_functiondef(r.oid),
      'acces_fin_couverture(p.date_paiement::date, p.type)',
      'acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type)'),
      'p.date_paiement::date AS debut',
      'coalesce(p.debut_periode, p.date_paiement::date) AS debut');
    EXECUTE v_new;
    RAISE NOTICE '% : corrigée', r.proname;
  END LOOP;
END $$;

-- ── 8. Droits ──
REVOKE ALL ON FUNCTION public.acces_sport_couvert(UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_fin_client(TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acces_sport_couvert(UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_fin_client(TEXT, INT) TO service_role;

-- Les appareils recalculent leur liste au prochain passage
UPDATE public.acces_appareils SET synchro_demandee = true WHERE actif AND NOT synchro_demandee;

NOTIFY pgrst, 'reload schema';

-- ── Vérification (toutes les lignes doivent dire « oui ») ──
SELECT 'Colonnes sport et debut_periode ajoutées' AS controle,
       CASE WHEN count(*) = 2 THEN 'oui' ELSE 'NON' END AS resultat
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'paiements' AND column_name IN ('sport', 'debut_periode')
UNION ALL
SELECT 'Porte ' || a.porte || ' : ' || a.n || ' personnes autorisées avant, ' || x.n || ' après (identique)',
       CASE WHEN a.n = x.n THEN 'oui' ELSE 'NON' END
FROM _acces_avant a
JOIN (SELECT 1 AS porte, count(*) AS n FROM public.acces_autorises(1)
      UNION ALL
      SELECT 2, count(*) FROM public.acces_autorises(2)) x ON x.porte = a.porte
UNION ALL
SELECT 'Fonctions qui lisent encore la date du paiement comme début (doit être 0) : ' || count(*),
       CASE WHEN count(*) = 0 THEN 'oui' ELSE 'NON' END
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prokind = 'f'
  AND pg_get_functiondef(p.oid) LIKE '%acces_fin_couverture(p.date_paiement::date, p.type)%'
UNION ALL
SELECT 'Portes autonomes : date de fin par porte',
       CASE WHEN pg_get_functiondef('public.acces_autonome_synchro(text)'::regprocedure)
                 LIKE '%acces_fin_client(r.pin, v_porte)%' THEN 'oui' ELSE 'NON' END;
