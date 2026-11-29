-- ════════════════════════════════════════════════════════════════
-- 66 — XSPORT (lot 1) : comptes adhérents, profils, abonnement, photos
--   Crée les tables xs_comptes et xs_profils, les fonctions lues par l'application
--   /xsport et l'espace de fichiers privé « xsport » (photos de profil).
--   Aucune table de la gestion n'est modifiée.
-- Prérequis : script 65. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Comptes XSPORT (un par adhérent invité) ──
CREATE TABLE IF NOT EXISTS public.xs_comptes (
  user_id              uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id            uuid UNIQUE REFERENCES public.clients(id) ON DELETE CASCADE,
  role                 text NOT NULL DEFAULT 'adherent' CHECK (role IN ('adherent', 'coach')),
  statut               text NOT NULL DEFAULT 'invite' CHECK (statut IN ('invite', 'actif', 'suspendu')),
  email                text NOT NULL,
  langue               text NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'ar', 'en')),
  invite_le            timestamptz,
  invite_par           uuid,
  active_le            timestamptz,
  consentement_le      timestamptz,
  consentement_version text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT xs_comptes_adherent_client CHECK (role <> 'adherent' OR client_id IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS xs_comptes_email_unique ON public.xs_comptes (lower(email));

-- ── Profil sportif (rempli par l'adhérent) ──
CREATE TABLE IF NOT EXISTS public.xs_profils (
  user_id        uuid PRIMARY KEY REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  photo_path     text,
  telephone      text CHECK (telephone IS NULL OR length(telephone) <= 30),
  date_naissance date,
  sexe           text CHECK (sexe IS NULL OR sexe IN ('F', 'H')),
  taille_cm      numeric(4,1) CHECK (taille_cm IS NULL OR taille_cm BETWEEN 100 AND 250),
  poids_initial  numeric(5,1) CHECK (poids_initial IS NULL OR poids_initial BETWEEN 25 AND 350),
  poids_actuel   numeric(5,1) CHECK (poids_actuel IS NULL OR poids_actuel BETWEEN 25 AND 350),
  poids_cible    numeric(5,1) CHECK (poids_cible IS NULL OR poids_cible BETWEEN 25 AND 350),
  objectif       text CHECK (objectif IS NULL OR objectif IN ('perte_poids', 'prise_masse', 'force', 'endurance', 'raffermir', 'maintien', 'condition')),
  niveau         text CHECK (niveau IS NULL OR niveau IN ('debutant', 'intermediaire', 'avance')),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- ── Sécurité : lecture de ses propres lignes (ou super_admin) ; écriture uniquement par les fonctions ci-dessous ──
ALTER TABLE public.xs_comptes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_profils ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_comptes_select" ON public.xs_comptes;
CREATE POLICY "xs_comptes_select" ON public.xs_comptes FOR SELECT
  USING (user_id = auth.uid() OR public.get_my_role() = 'super_admin');
DROP POLICY IF EXISTS "xs_profils_select" ON public.xs_profils;
CREATE POLICY "xs_profils_select" ON public.xs_profils FOR SELECT
  USING (user_id = auth.uid() OR public.get_my_role() = 'super_admin');

-- ── Compte XSPORT actif ? ──
CREATE OR REPLACE FUNCTION public.xs_compte_actif()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.xs_comptes WHERE user_id = auth.uid() AND statut = 'actif');
$$;

-- ── Abonnement d'un client : même calcul que l'ouverture des portes (scripts 43 et 47) ──
CREATE OR REPLACE FUNCTION public.xs_abonnement(p_client uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH auj AS (SELECT (now() AT TIME ZONE 'Africa/Casablanca')::date AS d),
  abos AS (
    SELECT p.date_paiement::date AS debut, p.type,
           public.acces_fin_couverture(p.date_paiement::date, p.type) AS fin
    FROM public.paiements p
    WHERE p.client_id = p_client
      AND p.date_paiement IS NOT NULL
      AND p.type IN ('Mensualité', 'Trimestriel', 'Semestriel', 'Annuel')
  ),
  courant AS (
    SELECT a.* FROM abos a, auj
    WHERE a.debut <= auj.d
    ORDER BY a.fin DESC NULLS LAST, a.debut DESC
    LIMIT 1
  )
  SELECT jsonb_build_object(
    'type', c.type,
    'debut', c.debut,
    'fin', c.fin,
    'jours_restants', CASE WHEN c.fin IS NULL THEN NULL ELSE c.fin - (SELECT d FROM auj) END,
    'historique', coalesce((SELECT jsonb_agg(jsonb_build_object('type', a.type, 'debut', a.debut, 'fin', a.fin)
                                             ORDER BY a.debut DESC) FROM abos a), '[]'::jsonb))
  FROM (SELECT 1) x LEFT JOIN courant c ON true;
$$;

-- ── Tout ce que l'application affiche pour l'utilisateur connecté ──
CREATE OR REPLACE FUNCTION public.xs_moi()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_c      public.xs_comptes;
  v_cl     public.clients;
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
    RETURN jsonb_build_object('admin', v_admin, 'compte', jsonb_build_object('statut', 'suspendu', 'langue', v_c.langue));
  END IF;

  SELECT * INTO v_cl FROM public.clients WHERE id = v_c.client_id;
  SELECT * INTO v_p FROM public.xs_profils WHERE user_id = auth.uid();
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
      'statut', v_c.statut, 'langue', v_c.langue, 'email', v_c.email,
      'consentement_le', v_c.consentement_le, 'active_le', v_c.active_le),
    'client', jsonb_build_object(
      'prenom', v_cl.prenom, 'nom', v_cl.nom, 'numero_adherent', v_cl.numero_adherent,
      'telephone', v_cl.telephone, 'date_naissance', v_cl.date_naissance, 'sexe', v_cl.sexe,
      'date_inscription', v_cl.date_inscription,
      'sports', coalesce(v_cl.sports, to_jsonb(v_cl.sport))),
    'profil', CASE WHEN v_p.user_id IS NULL THEN NULL ELSE to_jsonb(v_p) - 'user_id' END,
    'abonnement', v_abo || jsonb_build_object('statut', v_statut));
END;
$$;

-- ── Activation : mot de passe choisi + consentement donné ──
CREATE OR REPLACE FUNCTION public.xs_activer(p_version text, p_langue text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.xs_comptes
  SET statut = 'actif',
      active_le = coalesce(active_le, now()),
      consentement_le = now(),
      consentement_version = left(coalesce(p_version, ''), 40),
      langue = CASE WHEN p_langue IN ('fr', 'ar', 'en') THEN p_langue ELSE langue END
  WHERE user_id = auth.uid() AND statut IN ('invite', 'actif');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Compte XSPORT introuvable ou suspendu.';
  END IF;
  INSERT INTO public.xs_profils (user_id) VALUES (auth.uid()) ON CONFLICT (user_id) DO NOTHING;
  RETURN public.xs_moi();
END;
$$;

-- ── Langue préférée ──
CREATE OR REPLACE FUNCTION public.xs_langue(p_langue text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.xs_comptes SET langue = p_langue
  WHERE user_id = auth.uid() AND p_langue IN ('fr', 'ar', 'en');
$$;

-- ── Modification du profil (toutes les valeurs sont vérifiées ici) ──
CREATE OR REPLACE FUNCTION public.xs_maj_profil(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dn  date := nullif(p->>'date_naissance', '')::date;
  v_auj date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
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
    nullif(p->>'poids_actuel', '')::numeric,
    nullif(p->>'poids_cible', '')::numeric,
    nullif(p->>'objectif', ''),
    nullif(p->>'niveau', ''),
    now())
  ON CONFLICT (user_id) DO UPDATE SET
    telephone = EXCLUDED.telephone, date_naissance = EXCLUDED.date_naissance, sexe = EXCLUDED.sexe,
    taille_cm = EXCLUDED.taille_cm, poids_initial = EXCLUDED.poids_initial, poids_actuel = EXCLUDED.poids_actuel,
    poids_cible = EXCLUDED.poids_cible, objectif = EXCLUDED.objectif, niveau = EXCLUDED.niveau, updated_at = now();
  RETURN public.xs_moi();
END;
$$;

-- ── Photo de profil (le fichier doit être dans le dossier de l'utilisateur) ──
CREATE OR REPLACE FUNCTION public.xs_maj_photo(p_path text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN
    RAISE EXCEPTION 'Compte XSPORT inactif.';
  END IF;
  IF p_path IS NOT NULL AND p_path NOT LIKE auth.uid()::text || '/%' THEN
    RAISE EXCEPTION 'Chemin de photo invalide.';
  END IF;
  INSERT INTO public.xs_profils (user_id, photo_path) VALUES (auth.uid(), p_path)
  ON CONFLICT (user_id) DO UPDATE SET photo_path = EXCLUDED.photo_path, updated_at = now();
  RETURN public.xs_moi();
END;
$$;

-- ── Portail admin : tous les clients avec leur état XSPORT (super_admin seulement) ──
CREATE OR REPLACE FUNCTION public.xs_admin_liste()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_auj date := (now() AT TIME ZONE 'Africa/Casablanca')::date;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Réservé au super administrateur.';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'client_id', c.id, 'numero', c.numero_adherent, 'prenom', c.prenom, 'nom', c.nom,
      'telephone', c.telephone, 'email_fiche', c.email, 'statut_client', c.statut,
      'abo_fin', (SELECT max(public.acces_fin_couverture(p.date_paiement::date, p.type))
                  FROM public.paiements p
                  WHERE p.client_id = c.id AND p.date_paiement::date <= v_auj
                    AND p.type IN ('Mensualité', 'Trimestriel', 'Semestriel', 'Annuel')),
      'xs_statut', x.statut, 'xs_email', x.email, 'xs_langue', x.langue,
      'invite_le', x.invite_le, 'active_le', x.active_le)
      ORDER BY c.numero_adherent DESC NULLS LAST)
    FROM public.clients c
    LEFT JOIN public.xs_comptes x ON x.client_id = c.id), '[]'::jsonb);
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_abonnement(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.xs_compte_actif() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_moi() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_activer(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_langue(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_maj_profil(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_maj_photo(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_liste() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_compte_actif(), public.xs_moi(), public.xs_activer(text, text),
  public.xs_langue(text), public.xs_maj_profil(jsonb), public.xs_maj_photo(text), public.xs_admin_liste()
  TO authenticated;

-- ── Espace de fichiers privé « xsport » : chaque adhérent n'accède qu'à son dossier ──
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('xsport', 'xsport', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS "xsport_lire" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "xsport_ajouter" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "xsport_modifier" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "xsport_supprimer" ON storage.objects';
  EXECUTE $p$CREATE POLICY "xsport_lire" ON storage.objects FOR SELECT TO authenticated
           USING (bucket_id = 'xsport' AND ((storage.foldername(name))[1] = auth.uid()::text
                                            OR public.get_my_role() = 'super_admin'))$p$;
  EXECUTE $p$CREATE POLICY "xsport_ajouter" ON storage.objects FOR INSERT TO authenticated
           WITH CHECK (bucket_id = 'xsport' AND (storage.foldername(name))[1] = auth.uid()::text
                       AND public.xs_compte_actif())$p$;
  EXECUTE $p$CREATE POLICY "xsport_modifier" ON storage.objects FOR UPDATE TO authenticated
           USING (bucket_id = 'xsport' AND (storage.foldername(name))[1] = auth.uid()::text)
           WITH CHECK (bucket_id = 'xsport' AND (storage.foldername(name))[1] = auth.uid()::text
                       AND public.xs_compte_actif())$p$;
  EXECUTE $p$CREATE POLICY "xsport_supprimer" ON storage.objects FOR DELETE TO authenticated
           USING (bucket_id = 'xsport' AND (storage.foldername(name))[1] = auth.uid()::text)$p$;
  RAISE NOTICE 'Photos XSPORT : espace privé prêt.';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ATTENTION : droits des photos non créés (droit insuffisant).';
END $$;

NOTIFY pgrst, 'reload schema';
