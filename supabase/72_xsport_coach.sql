-- ════════════════════════════════════════════════════════════════
-- 72 — XSPORT (lot 6) : espace coach, messages, annonces de la salle
--   • Comptes coach : un compte XSPORT relié à la fiche employé du coach (invité depuis /xsport/admin).
--   • Lien automatique par discipline : le coach d'une discipline (Sports & Tarifs) suit les adhérents
--     XSPORT inscrits à cette discipline.
--   • Le coach voit séances, programmes, poids, mensurations, nutrition et progression de ses adhérents,
--     JAMAIS leurs photos de progression. L'adhérent peut arrêter ce partage dans son profil.
--   • Le coach peut créer un programme, commenter une séance, fixer les objectifs de la semaine.
--   • Messages privés adhérent ↔ coach (texte) et annonces de la salle à tous les comptes.
--   • Correctif : l'administrateur ne peut plus ouvrir les photos de progression (photos de profil seulement).
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 à 71. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Comptes : fiche employé du coach + partage avec le coach (adhérent) ──
ALTER TABLE public.xs_comptes ADD COLUMN IF NOT EXISTS employe_id uuid UNIQUE REFERENCES public.employes(id) ON DELETE CASCADE;
ALTER TABLE public.xs_comptes ADD COLUMN IF NOT EXISTS partage_coach boolean NOT NULL DEFAULT true;
ALTER TABLE public.xs_comptes DROP CONSTRAINT IF EXISTS xs_comptes_coach_employe;
ALTER TABLE public.xs_comptes ADD CONSTRAINT xs_comptes_coach_employe CHECK (role <> 'coach' OR employe_id IS NOT NULL);

-- Programme préparé par un coach ; objectifs de la semaine fixés par un coach
ALTER TABLE public.xs_programmes ADD COLUMN IF NOT EXISTS coach_id uuid REFERENCES public.xs_comptes(user_id) ON DELETE SET NULL;
ALTER TABLE public.xs_objectifs_semaine ADD COLUMN IF NOT EXISTS coach_id uuid REFERENCES public.xs_comptes(user_id) ON DELETE SET NULL;

-- ── Liens coach ↔ adhérent (calculés : disciplines de l'adhérent × coach de chaque discipline) ──
CREATE OR REPLACE FUNCTION public.xs_liens()
RETURNS TABLE (coach uuid, adherent uuid, sport text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT xc.user_id, xa.user_id, s.nom
  FROM public.xs_comptes xc
  JOIN public.employes e ON e.id = xc.employe_id AND e.actif IS DISTINCT FROM false
  JOIN public.sports s ON lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')))
  JOIN public.clients cl ON (to_jsonb(cl.sports) ? s.nom OR s.nom = cl.sport)
                         AND coalesce(cl.statut, 'Actif') NOT IN ('Inactif', 'Suspendu')
  JOIN public.xs_comptes xa ON xa.client_id = cl.id AND xa.role = 'adherent' AND xa.statut = 'actif'
  WHERE xc.role = 'coach' AND xc.statut = 'actif';
$$;

-- Personnes avec qui l'utilisateur connecté peut échanger (coach → ses adhérents ; adhérent → ses coachs)
CREATE OR REPLACE FUNCTION public.xs_contacts()
RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(array_agg(DISTINCT x), '{}') FROM (
    SELECT adherent AS x FROM public.xs_liens() WHERE coach = auth.uid()
    UNION SELECT coach FROM public.xs_liens() WHERE adherent = auth.uid()) t;
$$;

-- Adhérents dont le coach connecté peut lire les données (partage non désactivé)
CREATE OR REPLACE FUNCTION public.xs_adherents_visibles()
RETURNS uuid[]
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v uuid[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.xs_comptes WHERE user_id = auth.uid() AND role = 'coach' AND statut = 'actif') THEN
    RETURN '{}';
  END IF;
  SELECT coalesce(array_agg(DISTINCT l.adherent), '{}') INTO v
  FROM public.xs_liens() l JOIN public.xs_comptes a ON a.user_id = l.adherent AND a.partage_coach
  WHERE l.coach = auth.uid();
  RETURN v;
END;
$$;

-- ── Lecture par le coach (jamais xs_photos, xs_favoris, xs_aliments_*) ──
DROP POLICY IF EXISTS "xs_profils_select" ON public.xs_profils;
CREATE POLICY "xs_profils_select" ON public.xs_profils FOR SELECT
  USING (user_id = auth.uid() OR public.get_my_role() = 'super_admin' OR user_id = ANY (coalesce((SELECT public.xs_adherents_visibles()), '{}'::uuid[])));
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['xs_pesees', 'xs_mensurations', 'xs_programmes', 'xs_seances', 'xs_series', 'xs_nutrition_reglages',
                           'xs_repas', 'xs_eau', 'xs_activites', 'xs_objectifs_semaine', 'xs_badges'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (user_id = auth.uid() OR user_id = ANY (coalesce((SELECT public.xs_adherents_visibles()), ''{}''::uuid[])))',
                   t || '_select', t);
  END LOOP;
END $$;

-- ── Photos : chacun son dossier ; photos de PROFIL visibles par son coach / ses adhérents et l'administrateur.
--    Les photos de progression restent visibles par l'adhérent seul. ──
DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS "xsport_lire" ON storage.objects';
  EXECUTE $p$CREATE POLICY "xsport_lire" ON storage.objects FOR SELECT TO authenticated
           USING (bucket_id = 'xsport' AND (
             (storage.foldername(name))[1] = auth.uid()::text
             OR (storage.filename(name) LIKE 'avatar-%' AND (
                   public.get_my_role() = 'super_admin'
                   OR (storage.foldername(name))[1] = ANY ((SELECT public.xs_contacts())::text[])))))$p$;
  RAISE NOTICE 'Photos XSPORT : règles mises à jour.';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ATTENTION : règles des photos non modifiées (droit insuffisant).';
END $$;

-- ── Messages privés adhérent ↔ coach ──
CREATE TABLE IF NOT EXISTS public.xs_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  adherent   uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  coach      uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  auteur     uuid NOT NULL,
  texte      text NOT NULL CHECK (length(texte) BETWEEN 1 AND 2000),
  seance_id  uuid REFERENCES public.xs_seances(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  lu_le      timestamptz,
  CHECK (auteur = adherent OR auteur = coach)
);
CREATE INDEX IF NOT EXISTS xs_messages_conv ON public.xs_messages (adherent, coach, created_at DESC);
CREATE INDEX IF NOT EXISTS xs_messages_coach ON public.xs_messages (coach, created_at DESC);
CREATE INDEX IF NOT EXISTS xs_messages_seance ON public.xs_messages (seance_id) WHERE seance_id IS NOT NULL;
ALTER TABLE public.xs_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_messages_select" ON public.xs_messages;
CREATE POLICY "xs_messages_select" ON public.xs_messages FOR SELECT USING (auth.uid() = adherent OR auth.uid() = coach);

-- Nouveaux messages reçus en direct dans l'application
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'xs_messages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.xs_messages;
  END IF;
EXCEPTION WHEN undefined_object THEN
  RAISE NOTICE 'Publication « supabase_realtime » absente : les messages arriveront par rafraîchissement.';
END $$;

-- ── Annonces de la salle ──
CREATE TABLE IF NOT EXISTS public.xs_annonces (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titre      text NOT NULL CHECK (length(titre) BETWEEN 1 AND 100),
  texte      text NOT NULL CHECK (length(texte) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  auteur     uuid
);
CREATE TABLE IF NOT EXISTS public.xs_annonces_vues (
  user_id uuid PRIMARY KEY REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  vu_le   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.xs_annonces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_annonces_vues ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_annonces_select" ON public.xs_annonces;
CREATE POLICY "xs_annonces_select" ON public.xs_annonces FOR SELECT
  USING (public.xs_compte_actif() OR public.get_my_role() = 'super_admin');
DROP POLICY IF EXISTS "xs_annonces_vues_select" ON public.xs_annonces_vues;
CREATE POLICY "xs_annonces_vues_select" ON public.xs_annonces_vues FOR SELECT USING (user_id = auth.uid());

-- ════════════════════════════════════════════════════════════════
-- Fonctions
-- ════════════════════════════════════════════════════════════════

-- Coach actif connecté ?
CREATE OR REPLACE FUNCTION public.xs_est_coach()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.xs_comptes WHERE user_id = auth.uid() AND role = 'coach' AND statut = 'actif');
$$;

-- ── Tout ce que l'application affiche pour l'utilisateur connecté (adhérent ou coach) ──
CREATE OR REPLACE FUNCTION public.xs_moi()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_c      public.xs_comptes;
  v_cl     public.clients;
  v_e      public.employes;
  v_p      public.xs_profils;
  v_abo    jsonb;
  v_fin    date;
  v_auj    date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
  v_statut text;
  v_admin  boolean := coalesce(public.get_my_role() = 'super_admin', false);
BEGIN
  SELECT * INTO v_c FROM public.xs_comptes WHERE user_id = auth.uid();
  IF NOT FOUND THEN
    RETURN jsonb_build_object('admin', v_admin, 'compte', NULL);
  END IF;
  IF v_c.statut = 'suspendu' THEN
    RETURN jsonb_build_object('admin', v_admin, 'compte', jsonb_build_object('statut', 'suspendu', 'langue', v_c.langue, 'role', v_c.role));
  END IF;
  SELECT * INTO v_p FROM public.xs_profils WHERE user_id = auth.uid();

  IF v_c.role = 'coach' THEN
    SELECT * INTO v_e FROM public.employes WHERE id = v_c.employe_id;
    RETURN jsonb_build_object(
      'admin', v_admin,
      'compte', jsonb_build_object(
        'statut', v_c.statut, 'langue', v_c.langue, 'email', v_c.email, 'role', 'coach',
        'consentement_le', v_c.consentement_le, 'active_le', v_c.active_le),
      'coach', jsonb_build_object(
        'prenom', v_e.prenom, 'nom', v_e.nom,
        'sports', coalesce((SELECT jsonb_agg(s.nom ORDER BY s.nom) FROM public.sports s
                            WHERE lower(trim(s.coach)) = lower(trim(coalesce(v_e.prenom, '') || ' ' || coalesce(v_e.nom, '')))), '[]'::jsonb)),
      'profil', CASE WHEN v_p.user_id IS NULL THEN NULL ELSE jsonb_build_object('photo_path', v_p.photo_path) END);
  END IF;

  SELECT * INTO v_cl FROM public.clients WHERE id = v_c.client_id;
  v_abo := public.xs_abonnement(v_c.client_id);
  v_fin := (v_abo->>'fin')::date;
  v_statut := CASE
    WHEN v_cl.statut = 'Suspendu' THEN 'suspendu'
    WHEN v_fin IS NULL            THEN 'aucun'
    WHEN v_fin >= v_auj           THEN 'actif'
    WHEN v_fin + 5 >= v_auj       THEN 'grace'
    ELSE 'expire'
  END;

  RETURN jsonb_build_object(
    'admin', v_admin,
    'compte', jsonb_build_object(
      'statut', v_c.statut, 'langue', v_c.langue, 'email', v_c.email, 'role', 'adherent',
      'consentement_le', v_c.consentement_le, 'active_le', v_c.active_le, 'partage_coach', v_c.partage_coach),
    'client', jsonb_build_object(
      'prenom', v_cl.prenom, 'nom', v_cl.nom, 'numero_adherent', v_cl.numero_adherent,
      'telephone', v_cl.telephone, 'date_naissance', v_cl.date_naissance, 'sexe', v_cl.sexe,
      'date_inscription', v_cl.date_inscription,
      'sports', coalesce(v_cl.sports, to_jsonb(v_cl.sport))),
    'profil', CASE WHEN v_p.user_id IS NULL THEN NULL ELSE to_jsonb(v_p) - 'user_id' END,
    'abonnement', v_abo || jsonb_build_object('statut', v_statut));
END;
$$;

-- ── Adhérent : partager ou non ses données avec son coach ──
CREATE OR REPLACE FUNCTION public.xs_partage_coach(p_oui boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  UPDATE public.xs_comptes SET partage_coach = coalesce(p_oui, true) WHERE user_id = auth.uid() AND role = 'adherent';
END;
$$;

-- ── Adhérent : ses coachs ──
CREATE OR REPLACE FUNCTION public.xs_mes_coachs()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'user_id', c.user_id, 'prenom', e.prenom, 'nom', e.nom, 'photo_path', p.photo_path, 'sports', l.sports,
           'non_lus', (SELECT count(*) FROM public.xs_messages m
                       WHERE m.adherent = auth.uid() AND m.coach = c.user_id AND m.auteur = c.user_id AND m.lu_le IS NULL))
         ORDER BY e.prenom), '[]'::jsonb)
  FROM (SELECT coach, jsonb_agg(sport ORDER BY sport) AS sports FROM public.xs_liens() WHERE adherent = auth.uid() GROUP BY coach) l
  JOIN public.xs_comptes c ON c.user_id = l.coach
  JOIN public.employes e ON e.id = c.employe_id
  LEFT JOIN public.xs_profils p ON p.user_id = c.user_id;
$$;

-- ── Coach : ses adhérents ──
CREATE OR REPLACE FUNCTION public.xs_coach_adherents()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz constant text := 'Africa/Casablanca';
  v_lundi date := date_trunc('week', now() AT TIME ZONE tz)::date;
BEGIN
  IF NOT public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux coachs.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'user_id', a.user_id, 'prenom', cl.prenom, 'nom', cl.nom, 'numero', cl.numero_adherent,
      'sports', l.sports, 'partage', a.partage_coach,
      'photo_path', p.photo_path,
      'objectif', CASE WHEN a.partage_coach THEN p.objectif END,
      'niveau', CASE WHEN a.partage_coach THEN p.niveau END,
      'derniere_seance', CASE WHEN a.partage_coach THEN (SELECT max(debut) FROM public.xs_seances s WHERE s.user_id = a.user_id) END,
      'seances_semaine', CASE WHEN a.partage_coach THEN (SELECT count(*) FROM public.xs_seances s
                                                         WHERE s.user_id = a.user_id AND (s.debut AT TIME ZONE tz)::date >= v_lundi) END,
      'non_lus', (SELECT count(*) FROM public.xs_messages m
                  WHERE m.coach = auth.uid() AND m.adherent = a.user_id AND m.auteur = a.user_id AND m.lu_le IS NULL))
      ORDER BY cl.prenom, cl.nom)
    FROM (SELECT adherent, jsonb_agg(sport ORDER BY sport) AS sports FROM public.xs_liens() WHERE coach = auth.uid() GROUP BY adherent) l
    JOIN public.xs_comptes a ON a.user_id = l.adherent
    JOIN public.clients cl ON cl.id = a.client_id
    LEFT JOIN public.xs_profils p ON p.user_id = a.user_id), '[]'::jsonb);
END;
$$;

-- ── Progression d'un adhérent (même calcul que « Ma progression », sans attribuer de badge) ──
CREATE OR REPLACE FUNCTION public.xs_progression_de(p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats jsonb := public.xs_stats(p_user);
  v_obj   public.xs_objectifs_semaine;
  v_coach text;
BEGIN
  SELECT * INTO v_obj FROM public.xs_objectifs_semaine WHERE user_id = p_user;
  SELECT e.prenom INTO v_coach FROM public.xs_comptes c JOIN public.employes e ON e.id = c.employe_id WHERE c.user_id = v_obj.coach_id;
  RETURN jsonb_build_object(
    'stats', v_stats,
    'objectifs', jsonb_build_object(
      'seances', (v_stats->>'objectif_seances_semaine')::int,
      'cardio_min', coalesce(v_obj.cardio_min, 150),
      'jours_nutrition', coalesce(v_obj.jours_nutrition, 5),
      'jours_eau', coalesce(v_obj.jours_eau, 5),
      'personnalises', v_obj.user_id IS NOT NULL,
      'coach', v_coach),
    'badges', coalesce((SELECT jsonb_agg(jsonb_build_object('id', badge, 'obtenu_le', obtenu_le, 'vu', vu) ORDER BY obtenu_le)
                        FROM public.xs_badges WHERE user_id = p_user), '[]'::jsonb),
    'points', public.xs_points(p_user),
    'points_mois', public.xs_points(p_user, date_trunc('month', now() AT TIME ZONE 'Africa/Casablanca')::date),
    'classement', EXISTS (SELECT 1 FROM public.xs_classement_participants WHERE user_id = p_user));
END;
$$;

-- Ma progression (adhérent) : retire / attribue les badges puis renvoie la progression (avec le coach des objectifs)
CREATE OR REPLACE FUNCTION public.xs_progression()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats jsonb;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  v_stats := public.xs_stats(auth.uid());
  -- Badges qui ne sont plus mérités (données supprimées) : retirés, sauf l'objectif de poids, acquis une fois pour toutes
  DELETE FROM public.xs_badges b USING public.xs_badges_catalogue c
  WHERE b.user_id = auth.uid() AND c.id = b.badge AND c.metrique <> 'objectif_poids'
    AND coalesce((v_stats->>c.metrique)::numeric, 0) < c.seuil;
  INSERT INTO public.xs_badges (user_id, badge)
  SELECT auth.uid(), c.id FROM public.xs_badges_catalogue c
  WHERE coalesce((v_stats->>c.metrique)::numeric, 0) >= c.seuil
  ON CONFLICT (user_id, badge) DO NOTHING;
  RETURN public.xs_progression_de(auth.uid());
END;
$$;

-- Objectifs de la semaine choisis par l'adhérent : ils remplacent ceux du coach
CREATE OR REPLACE FUNCTION public.xs_maj_objectifs_semaine(p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  INSERT INTO public.xs_objectifs_semaine AS o (user_id, seances, cardio_min, jours_nutrition, jours_eau, coach_id, updated_at)
  VALUES (auth.uid(), nullif(p->>'seances', '')::smallint, nullif(p->>'cardio_min', '')::smallint,
          nullif(p->>'jours_nutrition', '')::smallint, nullif(p->>'jours_eau', '')::smallint, NULL, now())
  ON CONFLICT (user_id) DO UPDATE SET seances = EXCLUDED.seances, cardio_min = EXCLUDED.cardio_min,
    jours_nutrition = EXCLUDED.jours_nutrition, jours_eau = EXCLUDED.jours_eau, coach_id = NULL, updated_at = now();
END;
$$;

-- ── Coach : fiche d'un adhérent (identité ; progression si le partage est actif) ──
CREATE OR REPLACE FUNCTION public.xs_coach_fiche(p_adherent uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_a  public.xs_comptes;
  v_cl public.clients;
BEGIN
  IF NOT public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux coachs.'; END IF;
  IF NOT p_adherent = ANY (public.xs_contacts()) THEN RAISE EXCEPTION 'Adhérent non suivi.'; END IF;
  SELECT * INTO v_a FROM public.xs_comptes WHERE user_id = p_adherent;
  SELECT * INTO v_cl FROM public.clients WHERE id = v_a.client_id;
  RETURN jsonb_build_object(
    'user_id', p_adherent, 'prenom', v_cl.prenom, 'nom', v_cl.nom, 'numero', v_cl.numero_adherent,
    'date_naissance', v_cl.date_naissance, 'sexe', v_cl.sexe,
    'sports', (SELECT jsonb_agg(sport ORDER BY sport) FROM public.xs_liens() WHERE coach = auth.uid() AND adherent = p_adherent),
    'partage', v_a.partage_coach,
    'progression', CASE WHEN v_a.partage_coach THEN public.xs_progression_de(p_adherent) END);
END;
$$;

-- ── Coach : programme pour un adhérent (mêmes contrôles que pour l'adhérent) ──
CREATE OR REPLACE FUNCTION public.xs_coach_sauver_programme(p_adherent uuid, p_id uuid, p_nom text, p_contenu jsonb, p_activer boolean DEFAULT false)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id   uuid := p_id;
  v_jour jsonb;
BEGIN
  IF NOT public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux coachs.'; END IF;
  IF NOT p_adherent = ANY (public.xs_contacts()) THEN RAISE EXCEPTION 'Adhérent non suivi.'; END IF;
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
    IF (SELECT count(*) FROM public.xs_programmes WHERE user_id = p_adherent) >= 30 THEN
      RAISE EXCEPTION 'Trop de programmes.';
    END IF;
    INSERT INTO public.xs_programmes (user_id, nom, modele, contenu, coach_id)
    VALUES (p_adherent, trim(p_nom), NULL, p_contenu, auth.uid())
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_programmes SET nom = trim(p_nom), contenu = p_contenu, updated_at = now()
    WHERE id = v_id AND user_id = p_adherent AND coach_id = auth.uid();
    IF NOT FOUND THEN RAISE EXCEPTION 'Programme introuvable.'; END IF;
  END IF;

  IF p_activer THEN
    UPDATE public.xs_programmes SET actif = false WHERE user_id = p_adherent AND actif AND id <> v_id;
    UPDATE public.xs_programmes SET actif = true WHERE id = v_id;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_coach_supprimer_programme(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux coachs.'; END IF;
  DELETE FROM public.xs_programmes WHERE id = p_id AND coach_id = auth.uid() AND user_id = ANY (public.xs_contacts());
END;
$$;

-- ── Coach : objectifs de la semaine d'un adhérent ──
CREATE OR REPLACE FUNCTION public.xs_coach_objectifs(p_adherent uuid, p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux coachs.'; END IF;
  IF NOT p_adherent = ANY (public.xs_contacts()) THEN RAISE EXCEPTION 'Adhérent non suivi.'; END IF;
  INSERT INTO public.xs_objectifs_semaine AS o (user_id, seances, cardio_min, jours_nutrition, jours_eau, coach_id, updated_at)
  VALUES (p_adherent, nullif(p->>'seances', '')::smallint, nullif(p->>'cardio_min', '')::smallint,
          nullif(p->>'jours_nutrition', '')::smallint, nullif(p->>'jours_eau', '')::smallint, auth.uid(), now())
  ON CONFLICT (user_id) DO UPDATE SET seances = EXCLUDED.seances, cardio_min = EXCLUDED.cardio_min,
    jours_nutrition = EXCLUDED.jours_nutrition, jours_eau = EXCLUDED.jours_eau, coach_id = auth.uid(), updated_at = now();
END;
$$;

-- ── Messages ──
CREATE OR REPLACE FUNCTION public.xs_envoyer_message(p_avec uuid, p_texte text, p_seance uuid DEFAULT NULL)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coach    boolean := public.xs_est_coach();
  v_adherent uuid;
  v_coach_id uuid;
  v_texte    text := trim(coalesce(p_texte, ''));
  v_id       bigint;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF length(v_texte) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Message vide ou trop long.'; END IF;
  IF NOT p_avec = ANY (public.xs_contacts()) THEN RAISE EXCEPTION 'Destinataire non autorisé.'; END IF;
  IF (SELECT count(*) FROM public.xs_messages WHERE auteur = auth.uid() AND created_at > now() - interval '5 minutes') >= 30 THEN
    RAISE EXCEPTION 'Trop de messages, patientez quelques minutes.';
  END IF;
  IF v_coach THEN v_adherent := p_avec; v_coach_id := auth.uid();
  ELSE v_adherent := auth.uid(); v_coach_id := p_avec;
  END IF;
  IF p_seance IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.xs_seances WHERE id = p_seance AND user_id = v_adherent) THEN
    RAISE EXCEPTION 'Séance introuvable.';
  END IF;
  INSERT INTO public.xs_messages (adherent, coach, auteur, texte, seance_id)
  VALUES (v_adherent, v_coach_id, auth.uid(), v_texte, p_seance)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_messages_lus(p_avec uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.xs_messages SET lu_le = now()
  WHERE lu_le IS NULL AND auteur = p_avec AND auteur <> auth.uid()
    AND ((adherent = auth.uid() AND coach = p_avec) OR (coach = auth.uid() AND adherent = p_avec));
$$;

-- Liste des discussions : contacts actuels + anciennes discussions
CREATE OR REPLACE FUNCTION public.xs_conversations()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_coach boolean := public.xs_est_coach();
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  RETURN coalesce((
    WITH autres AS (
      SELECT unnest(public.xs_contacts()) AS avec
      UNION SELECT CASE WHEN v_coach THEN adherent ELSE coach END FROM public.xs_messages
            WHERE (v_coach AND coach = auth.uid()) OR (NOT v_coach AND adherent = auth.uid())),
    d AS (
      SELECT a.avec,
             (SELECT m FROM public.xs_messages m
              WHERE (v_coach AND m.coach = auth.uid() AND m.adherent = a.avec) OR (NOT v_coach AND m.adherent = auth.uid() AND m.coach = a.avec)
              ORDER BY m.created_at DESC LIMIT 1) AS dernier
      FROM autres a)
    SELECT jsonb_agg(jsonb_build_object(
      'avec', d.avec,
      'prenom', coalesce(cl.prenom, e.prenom), 'nom', coalesce(cl.nom, e.nom),
      'photo_path', p.photo_path,
      'actif', d.avec = ANY (public.xs_contacts()),
      'dernier_texte', (d.dernier).texte, 'dernier_le', (d.dernier).created_at, 'dernier_de_moi', (d.dernier).auteur = auth.uid(),
      'non_lus', (SELECT count(*) FROM public.xs_messages m
                  WHERE m.auteur = d.avec AND m.lu_le IS NULL AND (m.adherent = auth.uid() OR m.coach = auth.uid())))
      ORDER BY (d.dernier).created_at DESC NULLS LAST, coalesce(cl.prenom, e.prenom))
    FROM d
    JOIN public.xs_comptes x ON x.user_id = d.avec
    LEFT JOIN public.clients cl ON cl.id = x.client_id
    LEFT JOIN public.employes e ON e.id = x.employe_id
    LEFT JOIN public.xs_profils p ON p.user_id = d.avec), '[]'::jsonb);
END;
$$;

-- Compteurs pour les pastilles : messages non lus, annonces non vues
CREATE OR REPLACE FUNCTION public.xs_notifications()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'messages', (SELECT count(*) FROM public.xs_messages
                 WHERE lu_le IS NULL AND auteur <> auth.uid() AND (adherent = auth.uid() OR coach = auth.uid())),
    'annonces', (SELECT count(*) FROM public.xs_annonces a
                 WHERE a.created_at > coalesce((SELECT vu_le FROM public.xs_annonces_vues WHERE user_id = auth.uid()),
                                               (SELECT coalesce(active_le, created_at) FROM public.xs_comptes WHERE user_id = auth.uid()))));
$$;

CREATE OR REPLACE FUNCTION public.xs_annonces_vues_maj()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RETURN; END IF;
  INSERT INTO public.xs_annonces_vues (user_id, vu_le) VALUES (auth.uid(), now())
  ON CONFLICT (user_id) DO UPDATE SET vu_le = now();
END;
$$;

-- ── Portail admin : annonces ──
CREATE OR REPLACE FUNCTION public.xs_admin_annonce(p_titre text, p_texte text)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id bigint;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  IF length(trim(coalesce(p_titre, ''))) NOT BETWEEN 1 AND 100 OR length(trim(coalesce(p_texte, ''))) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Titre ou texte invalide.';
  END IF;
  INSERT INTO public.xs_annonces (titre, texte, auteur) VALUES (trim(p_titre), trim(p_texte), auth.uid()) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_admin_supprimer_annonce(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  DELETE FROM public.xs_annonces WHERE id = p_id;
END;
$$;

-- ── Portail admin : coachs (employés au poste « Coach » ou encadrant une discipline) ──
CREATE OR REPLACE FUNCTION public.xs_admin_coachs()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'employe_id', e.id, 'prenom', e.prenom, 'nom', e.nom, 'poste', e.poste, 'actif', e.actif IS DISTINCT FROM false,
      'sports', coalesce((SELECT jsonb_agg(s.nom ORDER BY s.nom) FROM public.sports s
                          WHERE lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')))), '[]'::jsonb),
      'adherents', (SELECT count(DISTINCT l.adherent) FROM public.xs_liens() l WHERE l.coach = x.user_id),
      'xs_statut', x.statut, 'xs_email', x.email, 'invite_le', x.invite_le, 'active_le', x.active_le)
      ORDER BY e.prenom, e.nom)
    FROM public.employes e
    LEFT JOIN public.xs_comptes x ON x.employe_id = e.id
    WHERE x.user_id IS NOT NULL
       OR (e.actif IS DISTINCT FROM false AND (
             lower(coalesce(e.poste, '')) LIKE '%coach%'
             OR EXISTS (SELECT 1 FROM public.sports s
                        WHERE lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, ''))))))), '[]'::jsonb);
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_liens() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_progression_de(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_contacts() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_adherents_visibles() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_est_coach() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_partage_coach(boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_mes_coachs() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_coach_adherents() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_coach_fiche(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_coach_sauver_programme(uuid, uuid, text, jsonb, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_coach_supprimer_programme(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_coach_objectifs(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_envoyer_message(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_messages_lus(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_conversations() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_notifications() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_annonces_vues_maj() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_annonce(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_supprimer_annonce(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_coachs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_contacts(), public.xs_adherents_visibles(), public.xs_est_coach(), public.xs_partage_coach(boolean),
  public.xs_mes_coachs(), public.xs_coach_adherents(), public.xs_coach_fiche(uuid),
  public.xs_coach_sauver_programme(uuid, uuid, text, jsonb, boolean), public.xs_coach_supprimer_programme(uuid),
  public.xs_coach_objectifs(uuid, jsonb), public.xs_envoyer_message(uuid, text, uuid), public.xs_messages_lus(uuid),
  public.xs_conversations(), public.xs_notifications(), public.xs_annonces_vues_maj(),
  public.xs_admin_annonce(text, text), public.xs_admin_supprimer_annonce(bigint), public.xs_admin_coachs()
  TO authenticated;
GRANT SELECT ON public.xs_messages, public.xs_annonces, public.xs_annonces_vues TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'xs_messages' AS element, count(*)::text AS valeur FROM public.xs_messages
UNION ALL SELECT 'xs_annonces', count(*)::text FROM public.xs_annonces
UNION ALL SELECT 'coachs proposés dans le portail', jsonb_array_length(coalesce((
  SELECT jsonb_agg(1) FROM public.employes e WHERE e.actif IS DISTINCT FROM false AND (lower(coalesce(e.poste, '')) LIKE '%coach%'
    OR EXISTS (SELECT 1 FROM public.sports s WHERE lower(trim(s.coach)) = lower(trim(coalesce(e.prenom, '') || ' ' || coalesce(e.nom, '')))))), '[]'::jsonb))::text
UNION ALL SELECT 'messages en direct (realtime)', CASE WHEN EXISTS (SELECT 1 FROM pg_publication_tables
  WHERE pubname = 'supabase_realtime' AND tablename = 'xs_messages') THEN 'oui' ELSE 'non' END;
