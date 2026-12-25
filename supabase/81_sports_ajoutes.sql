-- ════════════════════════════════════════════════════════════════
-- 81 — Sports ajoutés à un client : date d'ajout enregistrée dans la base
--   Quand on ajoute un sport à un client existant (ex. Boxe ajoutée le 25/12 à un client
--   en Musculation), le paiement propose ce sport à partir du jour de l'ajout, et non à la
--   suite de l'ancien abonnement. Jusqu'ici cette date n'était retenue que par le navigateur
--   qui avait modifié la fiche ; elle est maintenant connue de tous les postes.
--   Contenu : { "boxe": "2026-12-25" } (nom du sport en minuscules → date d'ajout).
--   Rien d'autre ne change.
-- Prérequis : script 80. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS sports_ajoutes JSONB NOT NULL DEFAULT '{}'::jsonb;
COMMENT ON COLUMN public.clients.sports_ajoutes IS 'Sports ajoutés à un client existant : nom en minuscules → date d''ajout (paiement par sport)';

NOTIFY pgrst, 'reload schema';

-- ── Vérification (doit dire « oui ») ──
SELECT 'Colonne sports_ajoutes ajoutée' AS controle,
       CASE WHEN count(*) = 1 THEN 'oui' ELSE 'NON' END AS resultat
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'clients' AND column_name = 'sports_ajoutes';
