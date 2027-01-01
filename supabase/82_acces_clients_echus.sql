-- ════════════════════════════════════════════════════════════════
-- 82 — Clients échus : reconnus par les pointeuses, porte fermée, puis effacés
--   Avant : après le délai de grâce, le client était effacé des pointeuses (fiche + visage).
--   S'il revenait sans payer, l'appareil affichait « visage non reconnu » : impossible de savoir qui.
--   Maintenant :
--     • après le délai de grâce, le client RESTE sur la pointeuse (avec son visage) mais SANS le droit
--       d'ouvrir la porte : s'il se présente, la porte reste fermée et le site note son nom
--       avec le motif « Abonnement échu » (liste « Venus sans payer » dans Accès & Portes) ;
--     • 20 jours après la fin de son abonnement, il est effacé de la pointeuse (place des visages).
--       Ce nombre de jours se règle dans Accès & Portes (0 = effacé dès la fin du délai de grâce, comme avant).
--     • s'il repaie, il retrouve l'accès sans refaire son visage.
--   Un client « Suspendu » est effacé comme avant.
--   Chaque refus d'un client est noté avec son motif : « echu », « suspendu » ou « a_jour » (hors séance…),
--   et l'Écran client (2e écran) le reçoit pour afficher « Abonnement échu ».
-- Prérequis : scripts 43 à 81. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Réglage : 20 jours après la fin de l'abonnement ──
INSERT INTO public.parametres (cle, valeur) VALUES ('acces_garder_echus', '20')
ON CONFLICT (cle) DO NOTHING;

-- ── Motif d'un refus ──
ALTER TABLE public.acces_entrees ADD COLUMN IF NOT EXISTS motif TEXT;
CREATE INDEX IF NOT EXISTS acces_entrees_motif_idx ON public.acces_entrees (motif, date_heure) WHERE motif IS NOT NULL;

-- ── Valeur en cours ──
CREATE OR REPLACE FUNCTION public.acces_garder_echus()
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT least(90, greatest(0, valeur::int)) FROM public.parametres
     WHERE cle = 'acces_garder_echus' AND trim(valeur) ~ '^[0-9]+$'),
    20)
$$;

-- ── Réglage depuis Accès & Portes ──
CREATE OR REPLACE FUNCTION public.acces_regler_echus(p_jours INT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_perm('acces', 'ecrire') THEN RAISE EXCEPTION 'Droit « Accès & Portes » (écriture) nécessaire.'; END IF;
  IF p_jours IS NULL OR p_jours < 0 OR p_jours > 90 THEN
    RAISE EXCEPTION 'Nombre de jours invalide (entre 0 et 90).';
  END IF;
  INSERT INTO public.parametres (cle, valeur, updated_at) VALUES ('acces_garder_echus', p_jours::text, now())
  ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur, updated_at = now();
  UPDATE public.acces_appareils SET synchro_demandee = true WHERE actif AND NOT synchro_demandee;
END;
$$;

-- ── Clients échus gardés sur une porte : plus aucun sport payé de cette porte (délai de grâce passé),
--    mais la fin du dernier abonnement date de moins de N jours ──
CREATE OR REPLACE FUNCTION public.acces_echus(p_porte INT)
RETURNS TABLE (pin TEXT, nom TEXT, fin DATE)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.numero_adherent::text, public.acces_nom(c.prenom, c.nom),
         max(public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type))
  FROM public.clients c
  JOIN public.sports s
    ON (s.porte = p_porte OR s.porte = 0)
   AND (to_jsonb(c.sports) ? s.nom OR s.nom = c.sport)
  JOIN public.paiements p
    ON p.client_id = c.id
   AND (p.sport IS NULL OR lower(trim(p.sport)) = lower(trim(s.nom)))
  WHERE c.numero_adherent IS NOT NULL
    AND coalesce(c.statut, 'Actif') <> 'Suspendu'
    AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
    AND coalesce(p.debut_periode, p.date_paiement::date) <= (now() AT TIME ZONE 'UTC')::date
  GROUP BY c.id, c.numero_adherent, c.prenom, c.nom
  HAVING max(public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type))
           + public.acces_delai_grace() < (now() AT TIME ZONE 'UTC')::date
     AND max(public.acces_fin_couverture(coalesce(p.debut_periode, p.date_paiement::date), p.type))
           + public.acces_garder_echus() >= (now() AT TIME ZONE 'UTC')::date
$$;

-- ── Synchronisation d'un appareil (script 50) : + clients échus gardés sans droit d'ouvrir ──
CREATE OR REPLACE FUNCTION public.acces_synchroniser(p_sn TEXT)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_porte SMALLINT;
  v_acc   BOOLEAN;
  v_n     INT := 0;
  v_pins  TEXT[];
  v_cmd   TEXT;
  r       RECORD;
  v       RECORD;
  v_ouv   TEXT[];
  v_ouvert BOOLEAN;
BEGIN
  SELECT porte, coalesce(protocole, 'att') = 'acc' INTO v_porte, v_acc FROM public.acces_appareils WHERE sn = p_sn AND actif;
  UPDATE public.acces_appareils SET synchro_demandee = false, derniere_synchro = now() WHERE sn = p_sn;
  DELETE FROM public.acces_journal WHERE le < now() - interval '7 days';
  DELETE FROM public.acces_commandes WHERE termine_le < now() - interval '30 days';
  IF v_porte IS NULL THEN RETURN 0; END IF;
  v_ouv := ARRAY(SELECT o.pin FROM public.acces_ouverts(v_porte) o);

  -- Ajouts et mises à jour : personnes autorisées + clients échus gardés (appareils « acc » seulement :
  -- sur les autres, une personne présente ouvre la porte)
  FOR r IN
    SELECT a.pin, a.nom, a.echu, u.pin AS u_pin, u.nom AS u_nom, coalesce(u.pri, 0) AS u_pri, u.visage_maj,
           coalesce(u.autorise, false) AS u_autorise, u.plage AS u_plage,
           (SELECT vc.ligne FROM public.acces_visages vc WHERE vc.pin = a.pin AND vc.cle = 'CARTE') AS carte
    FROM (SELECT x.pin, x.nom, false AS echu FROM public.acces_autorises(v_porte) x
          UNION ALL
          SELECT x.pin, x.nom, true FROM public.acces_echus(v_porte) x WHERE v_acc) a
    LEFT JOIN public.acces_utilisateurs u ON u.sn = p_sn AND u.pin = a.pin
  LOOP
    IF r.u_pri > 0 THEN CONTINUE; END IF;   -- administrateur : fiche jamais modifiée (droit d'ouvrir : acces_basculer)
    v_cmd := NULL;
    v_ouvert := NOT r.echu AND r.pin = ANY (v_ouv);
    -- Client qui vient de passer « échu » : droit d'ouvrir retiré (fiche et visage gardés)
    IF r.echu AND r.u_pin IS NOT NULL AND (r.u_autorise OR r.u_plage IS NOT NULL) THEN
      INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, 'DATA DELETE userauthorize Pin=' || r.pin);
      UPDATE public.acces_utilisateurs
      SET autorise = false, plage = NULL, fin_envoyee = NULL, autonome_cmd = NULL
      WHERE sn = p_sn AND pin = r.pin;
      v_n := v_n + 1;
    END IF;
    IF r.u_pin IS NULL OR r.u_nom IS DISTINCT FROM r.nom THEN
      DELETE FROM public.acces_commandes WHERE sn = p_sn AND pin = r.pin AND envoyee_le IS NULL;
      IF v_acc THEN
        v_cmd := 'DATA UPDATE user CardNo=' || coalesce(r.carte, '') || E'\tPin=' || r.pin
                 || E'\tPassword=\tGroup=1\tStartTime=0\tEndTime=0\tName=' || r.nom || E'\tPrivilege=0';
        INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, v_cmd);
        -- Droit d'ouvrir : seulement pendant le créneau autorisé (sinon retiré ; jamais pour un client échu)
        v_cmd := CASE WHEN v_ouvert
                      THEN 'DATA UPDATE userauthorize Pin=' || r.pin || E'\tAuthorizeTimezoneId=1\tAuthorizeDoorId=1'
                      ELSE 'DATA DELETE userauthorize Pin=' || r.pin END;
        INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, v_cmd);
      ELSE
        v_cmd := 'DATA UPDATE USERINFO PIN=' || r.pin || E'\tName=' || r.nom || E'\tPri=0'
                 || CASE WHEN r.carte IS NOT NULL THEN E'\tCard=' || r.carte ELSE '' END;
        INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, v_cmd);
      END IF;
    END IF;
    FOR v IN
      SELECT vv.ligne FROM public.acces_visages vv
      WHERE vv.pin = r.pin AND vv.cle <> 'CARTE'
        AND (r.u_pin IS NULL OR vv.maj > coalesce(r.visage_maj, '-infinity'::timestamptz))
    LOOP
      v_cmd := 'DATA UPDATE ' || v.ligne;
      INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, v_cmd);
    END LOOP;
    IF v_cmd IS NOT NULL THEN
      INSERT INTO public.acces_utilisateurs (sn, pin, nom, pri, visage_maj, autorise) VALUES (p_sn, r.pin, r.nom, 0, now(), v_acc AND v_ouvert)
      ON CONFLICT (sn, pin) DO UPDATE SET nom = EXCLUDED.nom, visage_maj = now(), maj = now(),
        autorise = CASE WHEN r.u_pin IS NULL OR r.u_nom IS DISTINCT FROM r.nom THEN v_acc AND v_ouvert ELSE acces_utilisateurs.autorise END;
      v_n := v_n + 1;
    END IF;
  END LOOP;

  -- Retraits : toute personne (non administrateur) qui n'est plus autorisée ni gardée sur cette porte
  v_pins := ARRAY(SELECT a.pin FROM public.acces_autorises(v_porte) a
                  UNION
                  SELECT e.pin FROM public.acces_echus(v_porte) e WHERE v_acc);
  IF cardinality(v_pins) = 0
     AND (SELECT count(*) FROM public.acces_utilisateurs WHERE sn = p_sn AND pri = 0) > 3 THEN
    INSERT INTO public.acces_journal (sn, requete, reponse)
    VALUES (p_sn, 'synchro', 'Retraits annulés : aucune personne autorisée sur cette porte (vérifiez les portes des disciplines).');
    RETURN v_n;
  END IF;
  FOR r IN
    SELECT u.pin FROM public.acces_utilisateurs u
    WHERE u.sn = p_sn AND u.pri = 0 AND NOT (u.pin = ANY (v_pins))
  LOOP
    DELETE FROM public.acces_commandes WHERE sn = p_sn AND pin = r.pin AND envoyee_le IS NULL;
    IF v_acc THEN
      INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, 'DATA DELETE userauthorize Pin=' || r.pin);
      INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, 'DATA DELETE user Pin=' || r.pin);
    ELSE
      INSERT INTO public.acces_commandes (sn, pin, commande) VALUES (p_sn, r.pin, 'DATA DELETE USERINFO PIN=' || r.pin);
    END IF;
    DELETE FROM public.acces_utilisateurs WHERE sn = p_sn AND pin = r.pin;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

-- ── Motif noté à chaque refus d'un client (calculé au moment du passage) ──
CREATE OR REPLACE FUNCTION public.acces_entree_motif()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.motif IS NULL AND NEW.client_id IS NOT NULL AND NEW.porte IS NOT NULL
     AND NEW.statut BETWEEN 20 AND 199
     AND NEW.date_heure::date >= (now() AT TIME ZONE 'UTC')::date - 1 THEN
    NEW.motif := CASE
      WHEN EXISTS (SELECT 1 FROM public.clients c WHERE c.id = NEW.client_id AND c.statut = 'Suspendu') THEN 'suspendu'
      WHEN EXISTS (SELECT 1 FROM public.acces_autorises(NEW.porte) a WHERE a.pin = NEW.pin) THEN 'a_jour'
      ELSE 'echu'
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_acces_entree_motif ON public.acces_entrees;
CREATE TRIGGER trg_acces_entree_motif BEFORE INSERT ON public.acces_entrees
FOR EACH ROW EXECUTE FUNCTION public.acces_entree_motif();

-- ── Écran client (2e écran) : reçoit aussi le motif du refus (script 51 modifié sur place) ──
DO $$
DECLARE
  v_def TEXT;
BEGIN
  SELECT pg_get_functiondef('public.ecran_passages(bigint)'::regprocedure) INTO v_def;
  IF position('''motif'', e.motif' IN v_def) > 0 THEN
    RAISE NOTICE 'ecran_passages : déjà à jour';
  ELSIF position('''statut'', e.statut,' IN v_def) = 0 THEN
    RAISE NOTICE 'ecran_passages : texte « ''statut'', e.statut, » introuvable, non modifiée (l''écran client calculera lui-même le motif).';
  ELSE
    EXECUTE replace(v_def, '''statut'', e.statut,', '''statut'', e.statut, ''motif'', e.motif,');
    RAISE NOTICE 'ecran_passages : corrigée';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.acces_garder_echus() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acces_garder_echus() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.acces_regler_echus(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.acces_regler_echus(INT) TO authenticated;
REVOKE ALL ON FUNCTION public.acces_echus(INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acces_echus(INT) TO service_role;
REVOKE ALL ON FUNCTION public.acces_synchroniser(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acces_synchroniser(TEXT) TO service_role;
REVOKE ALL ON FUNCTION public.acces_entree_motif() FROM PUBLIC, anon, authenticated;

-- Les appareils recalculent leur liste au prochain passage (les clients échus depuis moins de 20 jours sont renvoyés)
UPDATE public.acces_appareils SET synchro_demandee = true WHERE actif AND NOT synchro_demandee;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'Jours gardés après la fin de l''abonnement' AS controle, public.acces_garder_echus()::text AS resultat
UNION ALL
SELECT 'Délai de grâce (jours)', public.acces_delai_grace()::text
UNION ALL
SELECT 'Porte ' || a.porte || ' : autorisés / échus gardés',
       (SELECT count(*) FROM public.acces_autorises(a.porte))::text || ' / ' || (SELECT count(*) FROM public.acces_echus(a.porte))::text
FROM (SELECT DISTINCT porte FROM public.acces_appareils WHERE actif AND porte IS NOT NULL) a
UNION ALL
SELECT 'Motif des refus installé', CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_acces_entree_motif') THEN 'oui' ELSE 'NON' END
UNION ALL
SELECT 'Écran client reçoit le motif',
       CASE WHEN pg_get_functiondef('public.ecran_passages(bigint)'::regprocedure) LIKE '%''motif'', e.motif%' THEN 'oui' ELSE 'NON' END;
