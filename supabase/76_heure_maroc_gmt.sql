-- ════════════════════════════════════════════════════════════════
-- 76 — Heure du Maroc : GMT depuis le 20/09/2026 (décret 2.26.530)
--   La base calculait l'heure du Maroc avec « Africa/Casablanca », qui donne
--   encore GMT+1 (données de fuseaux de Supabase pas à jour) : la base
--   avait 1 heure d'avance. Conséquence : les portes s'ouvraient et se
--   fermaient 1 heure trop tôt (clients refusés pendant leur séance).
--   Ce script remplace « Africa/Casablanca » par « UTC » (= heure du Maroc)
--   dans toutes les fonctions de la base (portes, abonnements, XSPORT…).
--   Les droits d'exécution des fonctions sont conservés.
-- À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

DO $$
DECLARE
  r   RECORD;
  v_n INT := 0;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND CASE WHEN p.prokind = 'f' THEN pg_get_functiondef(p.oid) LIKE '%Africa/Casablanca%' ELSE false END
  LOOP
    EXECUTE replace(pg_get_functiondef(r.oid), '''Africa/Casablanca''', '''UTC''');
    v_n := v_n + 1;
    RAISE NOTICE 'Fonction corrigée : %', r.proname;
  END LOOP;
  RAISE NOTICE '% fonction(s) corrigée(s)', v_n;
END $$;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'Heure du Maroc selon la base (doit être l''heure de votre montre)' AS controle,
       to_char(now() AT TIME ZONE 'UTC', 'DD/MM/YYYY HH24:MI') AS resultat
UNION ALL
SELECT 'Fonctions encore en GMT+1 (doit être 0)',
       count(*)::text
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND CASE WHEN p.prokind = 'f' THEN pg_get_functiondef(p.oid) LIKE '%Africa/Casablanca%' ELSE false END;
