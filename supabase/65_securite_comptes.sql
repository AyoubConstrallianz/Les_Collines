-- ════════════════════════════════════════════════════════════════
-- 65 — Sécurité des comptes (audit du 28/11/2026, préparation XSPORT)
--   Corrige les failles trouvées par l'audit :
--   1. Un compte connecté pouvait changer son propre rôle (ex. employé → super_admin).
--   2. Un compte connecté sans profil pouvait se créer un profil avec n'importe quel rôle.
--   3. Un compte désactivé gardait ses droits dans la base (seule l'application le bloquait).
--   4. Un rôle quelconque pouvait être demandé à l'inscription ; un nouveau super_admin
--      est désormais créé désactivé (à activer dans Utilisateurs).
--   5. Tout compte connecté pouvait lire, remplacer ou supprimer tous les fichiers.
--   6. Paramètres, planning, sports… lisibles par tout compte connecté → personnel seulement.
--   Prépare XSPORT : un compte adhérent n'aura jamais de profil de gestion.
--   Aucune donnée n'est supprimée ni modifiée.
-- À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Personnel actif ? (profil existant et actif) ──
CREATE OR REPLACE FUNCTION public.est_personnel()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profils WHERE id = auth.uid() AND actif);
$$;

-- ── Rôle : seulement si le compte est actif ──
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profils WHERE id = auth.uid() AND actif;
$$;

-- ── Droits : un compte désactivé ou sans profil n'a plus aucun droit ──
CREATE OR REPLACE FUNCTION public.has_perm(p_module text, p_action text)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_role TEXT;
  v_perm RECORD;
BEGIN
  SELECT role INTO v_role FROM public.profils WHERE id = auth.uid() AND actif;
  IF v_role IS NULL THEN RETURN false; END IF;
  IF v_role = 'super_admin' THEN RETURN true; END IF;

  SELECT * INTO v_perm FROM public.habilitations
  WHERE user_id = auth.uid() AND module = p_module;
  IF NOT FOUND THEN RETURN false; END IF;

  RETURN CASE p_action
    WHEN 'lire'      THEN v_perm.peut_lire
    WHEN 'ecrire'    THEN v_perm.peut_ecrire
    WHEN 'supprimer' THEN v_perm.peut_supprimer
    ELSE false
  END;
END;
$function$;

-- ── Création d'un compte : profil de gestion sauf pour les adhérents XSPORT ──
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role TEXT := NEW.raw_user_meta_data->>'role';
BEGIN
  -- Adhérent XSPORT : marque posée uniquement par le serveur (app_metadata) → aucun profil de gestion
  IF NEW.raw_app_meta_data ? 'xsport_role' THEN
    RETURN NEW;
  END IF;
  IF v_role IS NULL OR v_role NOT IN ('super_admin', 'gerant', 'receptionniste', 'employe') THEN
    v_role := 'employe';
  END IF;
  INSERT INTO public.profils (id, nom, prenom, role, actif)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nom', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'prenom', ''),
    v_role,
    v_role <> 'super_admin'        -- nouveau super_admin : créé désactivé, à activer dans Utilisateurs
  )
  ON CONFLICT (id) DO UPDATE SET
    nom    = EXCLUDED.nom,
    prenom = EXCLUDED.prenom,
    role   = EXCLUDED.role;
  RETURN NEW;
END;
$function$;

-- ── Seul un super_admin actif (ou le serveur) peut changer un rôle ou activer/désactiver un compte ──
CREATE OR REPLACE FUNCTION public.proteger_role_profil()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.profils a
                     WHERE a.id = auth.uid() AND a.role = 'super_admin' AND a.actif) THEN
    NEW.role  := OLD.role;
    NEW.actif := OLD.actif;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_proteger_role_profil ON public.profils;
CREATE TRIGGER trg_proteger_role_profil
  BEFORE UPDATE ON public.profils
  FOR EACH ROW EXECUTE FUNCTION public.proteger_role_profil();

-- ── Création de profil depuis l'application : super_admin seulement ──
DROP POLICY IF EXISTS "profils_insert" ON public.profils;
CREATE POLICY "profils_insert" ON public.profils FOR INSERT
  WITH CHECK (public.get_my_role() = 'super_admin');

-- ── Lecture réservée au personnel (au lieu de « tout compte connecté ») ──
DROP POLICY IF EXISTS "parametres_select" ON public.parametres;
CREATE POLICY "parametres_select" ON public.parametres FOR SELECT USING (public.est_personnel());

DROP POLICY IF EXISTS "planning_select" ON public.planning;
CREATE POLICY "planning_select" ON public.planning FOR SELECT USING (public.est_personnel());

DROP POLICY IF EXISTS "entretien_select" ON public.planning_entretien;
CREATE POLICY "entretien_select" ON public.planning_entretien FOR SELECT USING (public.est_personnel());

DROP POLICY IF EXISTS "sports_select" ON public.sports;
CREATE POLICY "sports_select" ON public.sports FOR SELECT USING (public.est_personnel());

DROP POLICY IF EXISTS "sports_coachs_select" ON public.sports_coachs;
CREATE POLICY "sports_coachs_select" ON public.sports_coachs FOR SELECT USING (public.est_personnel());

DROP POLICY IF EXISTS "audit_insert" ON public.audit_log;
CREATE POLICY "audit_insert" ON public.audit_log FOR INSERT WITH CHECK (public.est_personnel());

-- ── Fichiers (bucket « documents ») : personnel seulement ──
DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS "allow_authenticated flreew_0" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "allow_authenticated flreew_1" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "allow_authenticated flreew_2" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "allow_authenticated flreew_3" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "documents_personnel_lire" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "documents_personnel_ajouter" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "documents_personnel_modifier" ON storage.objects';
  EXECUTE 'DROP POLICY IF EXISTS "documents_personnel_supprimer" ON storage.objects';
  EXECUTE $p$CREATE POLICY "documents_personnel_lire" ON storage.objects FOR SELECT TO authenticated
           USING (bucket_id = 'documents' AND public.est_personnel())$p$;
  EXECUTE $p$CREATE POLICY "documents_personnel_ajouter" ON storage.objects FOR INSERT TO authenticated
           WITH CHECK (bucket_id = 'documents' AND public.est_personnel())$p$;
  EXECUTE $p$CREATE POLICY "documents_personnel_modifier" ON storage.objects FOR UPDATE TO authenticated
           USING (bucket_id = 'documents' AND public.est_personnel())
           WITH CHECK (bucket_id = 'documents' AND public.est_personnel())$p$;
  EXECUTE $p$CREATE POLICY "documents_personnel_supprimer" ON storage.objects FOR DELETE TO authenticated
           USING (bucket_id = 'documents' AND public.est_personnel())$p$;
  RAISE NOTICE 'Fichiers : droits réservés au personnel.';
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'ATTENTION : droits des fichiers non modifiés (droit insuffisant).';
END $$;

NOTIFY pgrst, 'reload schema';

-- ── À vérifier par toi : reconnais-tu chaque compte de cette liste ? ──
SELECT u.email,
       u.created_at::date      AS cree_le,
       u.last_sign_in_at::date AS derniere_connexion,
       (u.email_confirmed_at IS NOT NULL) AS email_confirme,
       coalesce(p.role, '⚠ AUCUN PROFIL') AS role,
       p.actif
FROM auth.users u
LEFT JOIN public.profils p ON p.id = u.id
ORDER BY u.created_at;
