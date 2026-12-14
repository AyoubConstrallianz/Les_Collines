-- ════════════════════════════════════════════════════════════════
-- 77 — Planning : autoriser l'ajout et la suppression d'une séance
--   Erreur corrigée : « new row violates row-level security policy for table "planning" »
--   en cliquant « Ajouter la séance ».
--   Même règle que la modification (script 58) : autorisé aux utilisateurs
--   qui ont « Écrire » (ajout) ou « Supprimer » (suppression) sur Planning,
--   et toujours au super admin.
--   Aucune donnée n'est modifiée.
-- À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

DROP POLICY IF EXISTS "planning_insert" ON public.planning;
CREATE POLICY "planning_insert" ON public.planning FOR INSERT
  WITH CHECK (public.has_perm('planning','ecrire'));

DROP POLICY IF EXISTS "planning_delete" ON public.planning;
CREATE POLICY "planning_delete" ON public.planning FOR DELETE
  USING (public.has_perm('planning','supprimer'));

NOTIFY pgrst, 'reload schema';

-- ── Vérification (lecture seule) : les règles de la table planning ──
SELECT policyname AS regle, cmd AS action, permissive AS type
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'planning'
ORDER BY cmd, policyname;
