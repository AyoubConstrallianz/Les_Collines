-- ════════════════════════════════════════════════════════════════
-- 73 — XSPORT (lot 7) : machines et QR codes, photos et vidéos des exercices, défis de la salle,
--      tableau de bord du portail admin
--   • Machines : fiche (nom, zone, réglages, photo, exercices) + code unique imprimé en QR code.
--     Le scan par un adhérent connecté ouvre la fiche et compte un passage (statistiques).
--   • Photos des machines et des exercices : espace de fichiers « xsport-salle » (lecture publique,
--     écriture réservée au super_admin). Vidéos : lien YouTube « non répertorié » (identifiant seul).
--   • Défis : objectif sur une période ; progression calculée PAR LA BASE ; points si réussi ;
--     classement visible des seuls participants (prénom + initiale).
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 à 72. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Machines ──
CREATE TABLE IF NOT EXISTS public.xs_machines (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9]{6,12}$'),
  nom         text NOT NULL CHECK (length(nom) BETWEEN 1 AND 80),
  zone        text CHECK (zone IS NULL OR length(zone) <= 60),
  description text CHECK (description IS NULL OR length(description) <= 1500),
  photo_path  text CHECK (photo_path IS NULL OR length(photo_path) <= 300),
  exercices   text[] NOT NULL DEFAULT '{}' CHECK (cardinality(exercices) <= 20),
  actif       boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Passages (scans de QR code)
CREATE TABLE IF NOT EXISTS public.xs_scans (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  machine_id uuid NOT NULL REFERENCES public.xs_machines(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  le         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xs_scans_machine_le ON public.xs_scans (machine_id, le DESC);
CREATE INDEX IF NOT EXISTS xs_scans_user_le ON public.xs_scans (user_id, le DESC);

-- ── Photos et vidéos des exercices (remplacent la silhouette quand elles existent) ──
CREATE TABLE IF NOT EXISTS public.xs_exercices_medias (
  exercice   text PRIMARY KEY CHECK (exercice ~ '^[a-z0-9_]{1,60}$'),
  photo_path text CHECK (photo_path IS NULL OR length(photo_path) <= 300),
  youtube    text CHECK (youtube IS NULL OR youtube ~ '^[A-Za-z0-9_-]{11}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Défis de la salle ──
CREATE TABLE IF NOT EXISTS public.xs_defis (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  titre       text NOT NULL CHECK (length(titre) BETWEEN 1 AND 80),
  description text CHECK (description IS NULL OR length(description) <= 600),
  metrique    text NOT NULL CHECK (metrique IN ('seances', 'jours_actifs', 'cardio_min', 'activites', 'jours_nutrition', 'volume_kg')),
  cible       numeric NOT NULL CHECK (cible > 0 AND cible <= 10000000),
  debut       date NOT NULL,
  fin         date NOT NULL,
  points      smallint NOT NULL DEFAULT 50 CHECK (points BETWEEN 0 AND 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (fin >= debut AND fin - debut <= 366)
);
CREATE TABLE IF NOT EXISTS public.xs_defis_participants (
  defi_id    bigint NOT NULL REFERENCES public.xs_defis(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  inscrit_le timestamptz NOT NULL DEFAULT now(),
  reussi_le  timestamptz,
  PRIMARY KEY (defi_id, user_id)
);
CREATE INDEX IF NOT EXISTS xs_defis_participants_user ON public.xs_defis_participants (user_id);

-- ── Sécurité : lecture ; toutes les écritures passent par les fonctions ──
ALTER TABLE public.xs_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_exercices_medias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_defis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_defis_participants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_machines_select" ON public.xs_machines;
CREATE POLICY "xs_machines_select" ON public.xs_machines FOR SELECT USING (public.xs_compte_actif() OR public.get_my_role() = 'super_admin');
DROP POLICY IF EXISTS "xs_scans_select" ON public.xs_scans;
CREATE POLICY "xs_scans_select" ON public.xs_scans FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_exercices_medias_select" ON public.xs_exercices_medias;
CREATE POLICY "xs_exercices_medias_select" ON public.xs_exercices_medias FOR SELECT USING (public.xs_compte_actif() OR public.get_my_role() = 'super_admin');
DROP POLICY IF EXISTS "xs_defis_select" ON public.xs_defis;
CREATE POLICY "xs_defis_select" ON public.xs_defis FOR SELECT USING (public.xs_compte_actif() OR public.get_my_role() = 'super_admin');
DROP POLICY IF EXISTS "xs_defis_participants_select" ON public.xs_defis_participants;
CREATE POLICY "xs_defis_participants_select" ON public.xs_defis_participants FOR SELECT USING (user_id = auth.uid());

-- ── Espace de fichiers « xsport-salle » : photos des machines et des exercices (pas de données personnelles) ──
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('xsport-salle', 'xsport-salle', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;
DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS "xsport_salle_ajouter" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "xsport_salle_modifier" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "xsport_salle_supprimer" ON storage.objects';
  EXECUTE $p$CREATE POLICY "xsport_salle_ajouter" ON storage.objects FOR INSERT TO authenticated
           WITH CHECK (bucket_id = 'xsport-salle' AND public.get_my_role() = 'super_admin')$p$;
  EXECUTE $p$CREATE POLICY "xsport_salle_modifier" ON storage.objects FOR UPDATE TO authenticated
           USING (bucket_id = 'xsport-salle' AND public.get_my_role() = 'super_admin')
           WITH CHECK (bucket_id = 'xsport-salle' AND public.get_my_role() = 'super_admin')$p$;
  EXECUTE $p$CREATE POLICY "xsport_salle_supprimer" ON storage.objects FOR DELETE TO authenticated
           USING (bucket_id = 'xsport-salle' AND public.get_my_role() = 'super_admin')$p$;
  RAISE NOTICE 'Photos de la salle : espace prêt.';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ATTENTION : droits des photos de la salle non créés (droit insuffisant).';
END $$;

-- ════════════════════════════════════════════════════════════════
-- Machines
-- ════════════════════════════════════════════════════════════════

-- Adhérent : scan d'un QR code → fiche de la machine (un passage compté par demi-heure)
CREATE OR REPLACE FUNCTION public.xs_scanner_machine(p_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v public.xs_machines;
BEGIN
  IF NOT public.xs_compte_actif() AND public.get_my_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Compte XSPORT inactif.';
  END IF;
  SELECT * INTO v FROM public.xs_machines WHERE code = lower(trim(coalesce(p_code, ''))) AND actif;
  IF NOT FOUND THEN RAISE EXCEPTION 'Machine introuvable.'; END IF;
  IF public.xs_compte_actif() AND NOT EXISTS (
       SELECT 1 FROM public.xs_scans WHERE machine_id = v.id AND user_id = auth.uid() AND le > now() - interval '30 minutes') THEN
    INSERT INTO public.xs_scans (machine_id, user_id) VALUES (v.id, auth.uid());
  END IF;
  RETURN to_jsonb(v) - 'created_at';
END;
$$;

-- Admin : création / modification (le code du QR est créé une fois et ne change plus)
CREATE OR REPLACE FUNCTION public.xs_admin_sauver_machine(p jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id   uuid := nullif(p->>'id', '')::uuid;
  v_exos text[] := coalesce((SELECT array_agg(x) FROM jsonb_array_elements_text(coalesce(p->'exercices', '[]'::jsonb)) x), '{}');
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_exos) x WHERE x !~ '^[a-z0-9_]{1,60}$') THEN RAISE EXCEPTION 'Exercice invalide.'; END IF;
  IF p->>'photo_path' IS NOT NULL AND p->>'photo_path' !~ '^machines/[A-Za-z0-9_.-]+$' THEN RAISE EXCEPTION 'Photo invalide.'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.xs_machines (code, nom, zone, description, photo_path, exercices, actif)
    VALUES (substr(md5(random()::text || clock_timestamp()::text), 1, 8), trim(p->>'nom'), nullif(trim(coalesce(p->>'zone', '')), ''),
            nullif(trim(coalesce(p->>'description', '')), ''), p->>'photo_path', v_exos, coalesce((p->>'actif')::boolean, true))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_machines SET nom = trim(p->>'nom'), zone = nullif(trim(coalesce(p->>'zone', '')), ''),
      description = nullif(trim(coalesce(p->>'description', '')), ''), photo_path = p->>'photo_path',
      exercices = v_exos, actif = coalesce((p->>'actif')::boolean, true), updated_at = now()
    WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Machine introuvable.'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_admin_supprimer_machine(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  DELETE FROM public.xs_machines WHERE id = p_id;
END;
$$;

-- Admin : photo et vidéo d'un exercice (les deux vides = retour à la silhouette)
CREATE OR REPLACE FUNCTION public.xs_admin_media_exercice(p_exercice text, p_photo text, p_youtube text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  IF p_exercice !~ '^[a-z0-9_]{1,60}$' THEN RAISE EXCEPTION 'Exercice invalide.'; END IF;
  IF p_photo IS NOT NULL AND p_photo !~ '^exercices/[A-Za-z0-9_.-]+$' THEN RAISE EXCEPTION 'Photo invalide.'; END IF;
  IF p_youtube IS NOT NULL AND p_youtube !~ '^[A-Za-z0-9_-]{11}$' THEN RAISE EXCEPTION 'Lien YouTube invalide.'; END IF;
  IF p_photo IS NULL AND p_youtube IS NULL THEN
    DELETE FROM public.xs_exercices_medias WHERE exercice = p_exercice;
  ELSE
    INSERT INTO public.xs_exercices_medias (exercice, photo_path, youtube, updated_at) VALUES (p_exercice, p_photo, p_youtube, now())
    ON CONFLICT (exercice) DO UPDATE SET photo_path = EXCLUDED.photo_path, youtube = EXCLUDED.youtube, updated_at = now();
  END IF;
END;
$$;

-- ════════════════════════════════════════════════════════════════
-- Défis
-- ════════════════════════════════════════════════════════════════

-- Valeur atteinte par un adhérent sur la période du défi (calculée à partir des vraies données)
CREATE OR REPLACE FUNCTION public.xs_defi_valeur(p_defi bigint, p_user uuid)
RETURNS numeric
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz     constant text := 'Africa/Casablanca';
  cardio constant text[] := ARRAY['tapis_course', 'marche_inclinee', 'velo', 'rameur', 'elliptique', 'stepper'];
  d      public.xs_defis;
BEGIN
  SELECT * INTO d FROM public.xs_defis WHERE id = p_defi;
  IF NOT FOUND THEN RETURN 0; END IF;
  RETURN CASE d.metrique
    WHEN 'seances' THEN (SELECT count(*) FROM public.xs_seances WHERE user_id = p_user AND (debut AT TIME ZONE tz)::date BETWEEN d.debut AND d.fin)
    WHEN 'jours_actifs' THEN (SELECT count(*) FROM (
        SELECT (debut AT TIME ZONE tz)::date FROM public.xs_seances WHERE user_id = p_user AND (debut AT TIME ZONE tz)::date BETWEEN d.debut AND d.fin
        UNION SELECT date FROM public.xs_activites WHERE user_id = p_user AND date BETWEEN d.debut AND d.fin) j)
    WHEN 'cardio_min' THEN (SELECT coalesce(sum(duree_min), 0) FROM public.xs_activites WHERE user_id = p_user AND date BETWEEN d.debut AND d.fin)
                         + (SELECT coalesce(sum(duree_s), 0) / 60 FROM public.xs_series WHERE user_id = p_user AND exercice = ANY (cardio) AND date BETWEEN d.debut AND d.fin)
    WHEN 'activites' THEN (SELECT count(*) FROM public.xs_activites WHERE user_id = p_user AND date BETWEEN d.debut AND d.fin)
    WHEN 'jours_nutrition' THEN (SELECT count(DISTINCT date) FROM public.xs_repas WHERE user_id = p_user AND date BETWEEN d.debut AND d.fin)
    WHEN 'volume_kg' THEN (SELECT coalesce(sum(volume), 0) FROM public.xs_seances WHERE user_id = p_user AND (debut AT TIME ZONE tz)::date BETWEEN d.debut AND d.fin)
    ELSE 0 END;
END;
$$;

-- Met à jour les défis réussis d'un adhérent (un défi n'est réussi que tant que les données le prouvent)
CREATE OR REPLACE FUNCTION public.xs_defis_maj(p_user uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.xs_defis_participants p
  SET reussi_le = CASE WHEN public.xs_defi_valeur(d.id, p.user_id) >= d.cible THEN coalesce(p.reussi_le, now()) END
  FROM public.xs_defis d
  WHERE d.id = p.defi_id AND p.user_id = p_user;
$$;

-- Adhérent : défis en cours, à venir et terminés depuis moins de 30 jours
CREATE OR REPLACE FUNCTION public.xs_defis()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auj date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  PERFORM public.xs_defis_maj(auth.uid());
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', d.id, 'titre', d.titre, 'description', d.description, 'metrique', d.metrique, 'cible', d.cible,
      'debut', d.debut, 'fin', d.fin, 'points', d.points,
      'etat', CASE WHEN v_auj < d.debut THEN 'a_venir' WHEN v_auj > d.fin THEN 'termine' ELSE 'en_cours' END,
      'participe', p.user_id IS NOT NULL, 'reussi_le', p.reussi_le,
      'valeur', CASE WHEN v_auj >= d.debut THEN public.xs_defi_valeur(d.id, auth.uid()) ELSE 0 END,
      'participants', (SELECT count(*) FROM public.xs_defis_participants x WHERE x.defi_id = d.id))
      ORDER BY (v_auj > d.fin), d.fin, d.id)
    FROM public.xs_defis d
    LEFT JOIN public.xs_defis_participants p ON p.defi_id = d.id AND p.user_id = auth.uid()
    WHERE d.fin >= v_auj - 30), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_defi_participer(p_id bigint, p_oui boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() OR public.xs_est_coach() THEN RAISE EXCEPTION 'Réservé aux adhérents.'; END IF;
  IF p_oui THEN
    IF NOT EXISTS (SELECT 1 FROM public.xs_defis WHERE id = p_id AND fin >= (now() AT TIME ZONE 'Africa/Casablanca')::date) THEN
      RAISE EXCEPTION 'Défi terminé ou introuvable.';
    END IF;
    INSERT INTO public.xs_defis_participants (defi_id, user_id) VALUES (p_id, auth.uid()) ON CONFLICT DO NOTHING;
    PERFORM public.xs_defis_maj(auth.uid());
  ELSE
    DELETE FROM public.xs_defis_participants WHERE defi_id = p_id AND user_id = auth.uid();
  END IF;
END;
$$;

-- Classement d'un défi : visible des seuls participants (prénom + initiale, valeur)
CREATE OR REPLACE FUNCTION public.xs_defi_classement(p_id bigint)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.xs_defis_participants WHERE defi_id = p_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Classement réservé aux participants.';
  END IF;
  RETURN coalesce((
    WITH t AS (
      SELECT p.user_id, trim(cl.prenom) || ' ' || upper(left(trim(cl.nom), 1)) || '.' AS nom,
             public.xs_defi_valeur(p_id, p.user_id) AS valeur, p.reussi_le IS NOT NULL AS reussi
      FROM public.xs_defis_participants p
      JOIN public.xs_comptes c ON c.user_id = p.user_id AND c.statut = 'actif'
      JOIN public.clients cl ON cl.id = c.client_id
      WHERE p.defi_id = p_id),
    r AS (SELECT *, rank() OVER (ORDER BY valeur DESC) AS rang FROM t)
    SELECT jsonb_agg(jsonb_build_object('rang', rang, 'nom', nom, 'valeur', valeur, 'reussi', reussi, 'moi', user_id = auth.uid()) ORDER BY rang, nom)
    FROM r WHERE rang <= 50 OR user_id = auth.uid()), '[]'::jsonb);
END;
$$;

-- Points : actions réelles + badges + défis réussis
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
    + (SELECT coalesce(sum(d.points), 0) FROM public.xs_defis_participants p JOIN public.xs_defis d ON d.id = p.defi_id
       WHERE p.user_id = p_user AND p.reussi_le IS NOT NULL AND (p_depuis IS NULL OR (p.reussi_le AT TIME ZONE 'Africa/Casablanca')::date >= p_depuis))
  )::int;
$$;

-- Ma progression : met aussi à jour les défis réussis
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
  PERFORM public.xs_defis_maj(auth.uid());
  RETURN public.xs_progression_de(auth.uid());
END;
$$;

-- Admin : défis
CREATE OR REPLACE FUNCTION public.xs_admin_sauver_defi(p jsonb)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id bigint := nullif(p->>'id', '')::bigint;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.xs_defis (titre, description, metrique, cible, debut, fin, points)
    VALUES (trim(p->>'titre'), nullif(trim(coalesce(p->>'description', '')), ''), p->>'metrique', (p->>'cible')::numeric,
            (p->>'debut')::date, (p->>'fin')::date, coalesce((p->>'points')::smallint, 50))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_defis SET titre = trim(p->>'titre'), description = nullif(trim(coalesce(p->>'description', '')), ''),
      metrique = p->>'metrique', cible = (p->>'cible')::numeric, debut = (p->>'debut')::date, fin = (p->>'fin')::date,
      points = coalesce((p->>'points')::smallint, 50)
    WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Défi introuvable.'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_admin_supprimer_defi(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  DELETE FROM public.xs_defis WHERE id = p_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_admin_defis()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(to_jsonb(d) || jsonb_build_object(
      'participants', (SELECT count(*) FROM public.xs_defis_participants p WHERE p.defi_id = d.id),
      'reussis', (SELECT count(*) FROM public.xs_defis_participants p WHERE p.defi_id = d.id AND p.reussi_le IS NOT NULL))
      ORDER BY d.fin DESC, d.id DESC)
    FROM public.xs_defis d), '[]'::jsonb);
END;
$$;

-- ════════════════════════════════════════════════════════════════
-- Tableau de bord du portail admin (chiffres globaux, aucune donnée individuelle)
-- ════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.xs_admin_stats()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz    constant text := 'Africa/Casablanca';
  v_auj date := (now() AT TIME ZONE tz)::date;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  RETURN jsonb_build_object(
    'adherents_actifs', (SELECT count(*) FROM public.xs_comptes WHERE role = 'adherent' AND statut = 'actif'),
    'adherents_invites', (SELECT count(*) FROM public.xs_comptes WHERE role = 'adherent' AND statut = 'invite'),
    'coachs_actifs', (SELECT count(*) FROM public.xs_comptes WHERE role = 'coach' AND statut = 'actif'),
    'actifs_7j', (SELECT count(DISTINCT u) FROM (
        SELECT user_id AS u FROM public.xs_seances WHERE (debut AT TIME ZONE tz)::date > v_auj - 7
        UNION SELECT user_id FROM public.xs_activites WHERE date > v_auj - 7
        UNION SELECT user_id FROM public.xs_repas WHERE date > v_auj - 7) x),
    'seances_7j', (SELECT count(*) FROM public.xs_seances WHERE (debut AT TIME ZONE tz)::date > v_auj - 7),
    'seances_30j', (SELECT count(*) FROM public.xs_seances WHERE (debut AT TIME ZONE tz)::date > v_auj - 30),
    'activites_7j', (SELECT count(*) FROM public.xs_activites WHERE date > v_auj - 7),
    'repas_7j', (SELECT count(*) FROM (SELECT DISTINCT user_id, date FROM public.xs_repas WHERE date > v_auj - 7) x),
    'messages_7j', (SELECT count(*) FROM public.xs_messages WHERE created_at > now() - interval '7 days'),
    'scans_30j', (SELECT count(*) FROM public.xs_scans WHERE le > now() - interval '30 days'),
    'par_jour', (SELECT jsonb_agg(jsonb_build_object('date', j::date,
                   'seances', (SELECT count(*) FROM public.xs_seances WHERE (debut AT TIME ZONE tz)::date = j::date)) ORDER BY j)
                 FROM generate_series(v_auj - 13, v_auj, interval '1 day') j),
    'machines', coalesce((SELECT jsonb_agg(jsonb_build_object('nom', m.nom, 'scans', m.n) ORDER BY m.n DESC, m.nom) FROM (
        SELECT mc.nom, count(s.id) AS n FROM public.xs_machines mc
        LEFT JOIN public.xs_scans s ON s.machine_id = mc.id AND s.le > now() - interval '30 days'
        GROUP BY mc.id, mc.nom ORDER BY n DESC LIMIT 8) m), '[]'::jsonb),
    'defis', coalesce((SELECT jsonb_agg(jsonb_build_object('titre', d.titre, 'fin', d.fin,
        'participants', (SELECT count(*) FROM public.xs_defis_participants p WHERE p.defi_id = d.id),
        'reussis', (SELECT count(*) FROM public.xs_defis_participants p WHERE p.defi_id = d.id AND p.reussi_le IS NOT NULL)) ORDER BY d.fin)
        FROM public.xs_defis d WHERE v_auj BETWEEN d.debut AND d.fin), '[]'::jsonb));
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_defi_valeur(bigint, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_defis_maj(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_points(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_scanner_machine(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_sauver_machine(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_supprimer_machine(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_media_exercice(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_defis() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_defi_participer(bigint, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_defi_classement(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_sauver_defi(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_supprimer_defi(bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_defis() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_scanner_machine(text), public.xs_admin_sauver_machine(jsonb), public.xs_admin_supprimer_machine(uuid),
  public.xs_admin_media_exercice(text, text, text), public.xs_defis(), public.xs_defi_participer(bigint, boolean),
  public.xs_defi_classement(bigint), public.xs_admin_sauver_defi(jsonb), public.xs_admin_supprimer_defi(bigint),
  public.xs_admin_defis(), public.xs_admin_stats()
  TO authenticated;
GRANT SELECT ON public.xs_machines, public.xs_scans, public.xs_exercices_medias, public.xs_defis, public.xs_defis_participants TO authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'xs_machines' AS element, count(*)::text AS valeur FROM public.xs_machines
UNION ALL SELECT 'xs_exercices_medias', count(*)::text FROM public.xs_exercices_medias
UNION ALL SELECT 'xs_defis', count(*)::text FROM public.xs_defis
UNION ALL SELECT 'espace photos de la salle (public)', coalesce((SELECT public::text FROM storage.buckets WHERE id = 'xsport-salle'), 'absent');
