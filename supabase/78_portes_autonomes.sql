-- ════════════════════════════════════════════════════════════════
-- 78 — Portes autonomes : l'appareil applique lui-même les horaires des séances
--      et la date de fin d'abonnement (fonctionne même sans internet)
--
--   • Plages horaires : une par discipline (ou groupe de disciplines d'un client), calculées
--     depuis le Planning avec les réglages d'Accès & Portes (ouverture N min avant le début,
--     fermeture M min avant la fin). 3 plages par jour au plus (les plus proches sont réunies).
--     Discipline sans séance au Planning : 24h/24 (plage 1, comme aujourd'hui). Personnel : 24h/24.
--   • Date de fin : fin d'abonnement + 5 jours (délai de grâce), écrite AAAAMMJJ sur la fiche
--     de l'appareil (DateFmtFunOn=0 sur les SpeedFace-V3L). Après cette date l'appareil refuse seul.
--   • Le site ne fait plus que renvoyer les changements (toutes les 10 minutes) : Planning modifié,
--     paiement, nouveau client, réglage 15/30 modifié. Les retraits (abonnement fini depuis plus de
--     5 jours, client « Suspendu ») restent faits par le site comme aujourd'hui.
--
--   Réglage « acces_autonome » (table parametres) :
--     'non'  : comme aujourd'hui (le site ouvre / ferme chaque minute)
--     'test' : seulement les adhérents de « acces_autonome_pins », sur « acces_autonome_appareils »
--     'oui'  : tous les adhérents, sur tous les appareils (le calcul minute par minute s'arrête)
--
--   Ce script met le mode 'test' sur l'appareil de la Porte 2 pour l'adhérent choisi ci-dessous.
--   Retour arrière à tout moment :
--     UPDATE public.parametres SET valeur = 'non' WHERE cle = 'acces_autonome';
--     UPDATE public.acces_appareils SET synchro_demandee = true WHERE actif;
--
-- Prérequis : scripts 43 à 76. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Réglages ──
INSERT INTO public.parametres (cle, valeur) VALUES
  ('acces_autonome', 'non'),
  ('acces_autonome_pins', ''),
  ('acces_autonome_appareils', 'NQN5235200132')
ON CONFLICT (cle) DO NOTHING;

-- ── Ce qui a été envoyé à chaque appareil ──
ALTER TABLE public.acces_utilisateurs ADD COLUMN IF NOT EXISTS plage SMALLINT;        -- plage horaire envoyée
ALTER TABLE public.acces_utilisateurs ADD COLUMN IF NOT EXISTS fin_envoyee INT;       -- date de fin envoyée (AAAAMMJJ, 0 = sans fin)
ALTER TABLE public.acces_utilisateurs ADD COLUMN IF NOT EXISTS autonome_cmd BIGINT;   -- dernière commande « autonome » envoyée

CREATE TABLE IF NOT EXISTS public.acces_plages (
  id        SMALLINT PRIMARY KEY CHECK (id BETWEEN 2 AND 49),
  cle       TEXT NOT NULL UNIQUE,                     -- disciplines (minuscules, triées, séparées par « | »)
  commande  TEXT,                                     -- « timezone TimezoneId=… SunTime1=… »
  maj       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.acces_plages_envoyees (
  sn        TEXT NOT NULL REFERENCES public.acces_appareils(sn) ON DELETE CASCADE,
  id        SMALLINT NOT NULL,
  commande  TEXT NOT NULL,
  envoyee_le TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (sn, id)
);
ALTER TABLE public.acces_plages          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acces_plages_envoyees ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "acces_plages_select" ON public.acces_plages;
CREATE POLICY "acces_plages_select" ON public.acces_plages FOR SELECT USING (public.has_perm('acces', 'lire'));
DROP POLICY IF EXISTS "acces_plages_envoyees_select" ON public.acces_plages_envoyees;
CREATE POLICY "acces_plages_envoyees_select" ON public.acces_plages_envoyees FOR SELECT USING (public.has_perm('acces', 'lire'));

-- ── Mode en cours ──
CREATE OR REPLACE FUNCTION public.acces_mode()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT nullif(trim(valeur), '') FROM public.parametres WHERE cle = 'acces_autonome'), 'non')
$$;

-- ── Cette personne est-elle gérée par l'appareil lui-même (sur cet appareil) ? ──
CREATE OR REPLACE FUNCTION public.acces_est_autonome(p_sn TEXT, p_pin TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.clients c WHERE c.numero_adherent::text = p_pin)
     AND CASE public.acces_mode()
           WHEN 'oui'  THEN true
           WHEN 'test' THEN
             p_pin = ANY (string_to_array(replace(coalesce((SELECT valeur FROM public.parametres WHERE cle = 'acces_autonome_pins'), ''), ' ', ''), ','))
             AND p_sn = ANY (string_to_array(replace(coalesce((SELECT valeur FROM public.parametres WHERE cle = 'acces_autonome_appareils'), ''), ' ', ''), ','))
           ELSE false
         END
$$;

-- ── Texte d'une plage horaire pour l'appareil, depuis le Planning ──
--   Chaque créneau : (début HHMM × 65536) + fin HHMM ; 0 = fermé
CREATE OR REPLACE FUNCTION public.acces_plage_texte(p_id INT, p_cle TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_avant  INT := coalesce((SELECT nullif(valeur, '')::int FROM public.parametres WHERE cle = 'acces_avant_min'), 15);
  v_fin    INT := coalesce((SELECT nullif(valeur, '')::int FROM public.parametres WHERE cle = 'acces_fin_min'), 30);
  v_jours  TEXT[] := ARRAY['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
  v_abr    TEXT[] := ARRAY['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  v_sports TEXT[] := string_to_array(p_cle, '|');
  v_txt    TEXT := 'timezone TimezoneId=' || p_id;
  s        INT[];
  e        INT[];
  i        INT;
  j        INT;
  k        INT;
  best     INT;
  v_val    INT;
  r        RECORD;
BEGIN
  FOR i IN 1..7 LOOP
    s := '{}';
    e := '{}';
    FOR r IN
      SELECT greatest(0, (extract(hour FROM pl.heure_debut::time) * 60 + extract(minute FROM pl.heure_debut::time))::int - v_avant) AS d,
             least(1439, (extract(hour FROM pl.heure_fin::time) * 60 + extract(minute FROM pl.heure_fin::time))::int - v_fin) AS f
      FROM public.planning pl
      WHERE lower(trim(pl.sport)) = ANY (v_sports) AND pl.jour = v_jours[i]
      ORDER BY 1, 2
    LOOP
      CONTINUE WHEN r.f <= r.d;
      k := coalesce(array_length(s, 1), 0);
      IF k > 0 AND r.d <= e[k] THEN
        e[k] := greatest(e[k], r.f);              -- créneaux qui se chevauchent : réunis
      ELSE
        s := s || r.d;
        e := e || r.f;
      END IF;
    END LOOP;
    -- Plus de 3 créneaux ce jour-là : on réunit les deux plus proches, jusqu'à 3
    WHILE coalesce(array_length(s, 1), 0) > 3 LOOP
      best := 1;
      FOR j IN 1..array_length(s, 1) - 1 LOOP
        IF s[j + 1] - e[j] < s[best + 1] - e[best] THEN best := j; END IF;
      END LOOP;
      e[best] := greatest(e[best], e[best + 1]);
      s := s[1:best] || s[best + 2:array_length(s, 1)];
      e := e[1:best] || e[best + 2:array_length(e, 1)];
    END LOOP;
    FOR j IN 1..3 LOOP
      v_val := CASE WHEN j <= coalesce(array_length(s, 1), 0)
                    THEN ((s[j] / 60) * 100 + s[j] % 60) * 65536 + (e[j] / 60) * 100 + e[j] % 60
                    ELSE 0 END;
      v_txt := v_txt || E'\t' || v_abr[i] || 'Time' || j || '=' || v_val;
    END LOOP;
  END LOOP;
  FOR i IN 1..3 LOOP
    FOR j IN 1..3 LOOP
      v_txt := v_txt || E'\t' || 'Hol' || i || 'Time' || j || '=0';
    END LOOP;
  END LOOP;
  RETURN v_txt;
END;
$$;

-- ── Plage d'un adhérent sur une porte (créée au besoin) ; 1 = 24h/24 ──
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
  WHERE c.numero_adherent::text = p_pin;
  -- Personnel, ou une discipline sans séance au Planning : 24h/24 (comme aujourd'hui)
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

-- ── Date de fin d'un adhérent : fin d'abonnement + 5 jours, AAAAMMJJ ──
CREATE OR REPLACE FUNCTION public.acces_fin_client(p_pin TEXT)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT to_char(max(public.acces_fin_couverture(p.date_paiement::date, p.type)) + 5, 'YYYYMMDD')::int
  FROM public.clients c
  JOIN public.paiements p ON p.client_id = c.id
  WHERE c.numero_adherent::text = p_pin
    AND p.date_paiement::date <= (now() AT TIME ZONE 'UTC')::date
$$;

-- ── Envoi des plages, dates de fin et droits « autonomes » à un appareil (toutes les 10 min) ──
CREATE OR REPLACE FUNCTION public.acces_autonome_synchro(p_sn TEXT)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_porte SMALLINT;
  v_acc   BOOLEAN;
  v_n     INT := 0;
  v_plage SMALLINT;
  v_fin   INT;
  v_cmd   TEXT;
  v_id    BIGINT;
  v_carte TEXT;
  v_auto  TEXT[];
  r       RECORD;
BEGIN
  SELECT porte, coalesce(protocole, 'att') = 'acc' INTO v_porte, v_acc FROM public.acces_appareils WHERE sn = p_sn AND actif;
  IF v_porte IS NULL OR NOT v_acc THEN RETURN 0; END IF;

  -- Retour au fonctionnement d'avant pour les personnes qui ne sont plus « autonomes » :
  -- droit d'ouvrir remis sur 24h/24 (ou retiré hors séance), puis fiche renvoyée sans date de fin
  -- (nom effacé : la synchronisation suivante la renvoie) et ouverture minute par minute reprise
  IF EXISTS (SELECT 1 FROM public.acces_utilisateurs u
             WHERE u.sn = p_sn AND u.plage IS NOT NULL AND NOT public.acces_est_autonome(p_sn, u.pin)) THEN
    v_auto := ARRAY(SELECT o.pin FROM public.acces_ouverts(v_porte) o);
    FOR r IN
      SELECT u.pin FROM public.acces_utilisateurs u
      WHERE u.sn = p_sn AND u.plage IS NOT NULL AND NOT public.acces_est_autonome(p_sn, u.pin)
    LOOP
      INSERT INTO public.acces_commandes (sn, pin, commande)
      VALUES (p_sn, r.pin, CASE WHEN r.pin = ANY (v_auto)
                                THEN 'DATA UPDATE userauthorize Pin=' || r.pin || E'\tAuthorizeTimezoneId=1\tAuthorizeDoorId=1'
                                ELSE 'DATA DELETE userauthorize Pin=' || r.pin END);
      UPDATE public.acces_utilisateurs
      SET plage = NULL, fin_envoyee = NULL, autonome_cmd = NULL, autorise = (r.pin = ANY (v_auto)), nom = NULL
      WHERE sn = p_sn AND pin = r.pin;
      v_n := v_n + 1;
    END LOOP;
    UPDATE public.acces_appareils SET synchro_demandee = true WHERE sn = p_sn;
  END IF;

  IF public.acces_mode() NOT IN ('test', 'oui') THEN RETURN v_n; END IF;

  -- Plages recalculées (Planning ou réglage 15 / 30 modifié)
  UPDATE public.acces_plages SET commande = public.acces_plage_texte(id, cle), maj = now()
  WHERE commande IS DISTINCT FROM public.acces_plage_texte(id, cle);

  v_auto := ARRAY(SELECT a.pin FROM public.acces_autorises(v_porte) a);
  FOR r IN
    SELECT u.pin, u.nom, u.plage, u.fin_envoyee, u.autonome_cmd
    FROM public.acces_utilisateurs u
    WHERE u.sn = p_sn AND u.pri = 0 AND u.pin = ANY (v_auto) AND public.acces_est_autonome(p_sn, u.pin)
    ORDER BY u.pin
  LOOP
    v_plage := public.acces_plage_id(r.pin, v_porte);
    v_fin   := public.acces_fin_client(r.pin);
    CONTINUE WHEN v_plage IS NULL OR v_fin IS NULL;

    -- La plage doit être sur l'appareil avant le droit qui l'utilise
    IF v_plage > 1 THEN
      SELECT p.commande INTO v_cmd FROM public.acces_plages p WHERE p.id = v_plage;
      IF NOT EXISTS (SELECT 1 FROM public.acces_plages_envoyees e WHERE e.sn = p_sn AND e.id = v_plage AND e.commande = v_cmd) THEN
        INSERT INTO public.acces_commandes (sn, commande) VALUES (p_sn, 'DATA UPDATE ' || v_cmd);
        INSERT INTO public.acces_plages_envoyees (sn, id, commande) VALUES (p_sn, v_plage, v_cmd)
        ON CONFLICT (sn, id) DO UPDATE SET commande = EXCLUDED.commande, envoyee_le = now();
      END IF;
    END IF;

    -- Fiche (avec date de fin) + droit d'ouvrir sur la plage : si changé, ou si le site vient
    -- de renvoyer la fiche / le droit autrement (nouvelle personne, nom modifié…)
    IF r.plage IS DISTINCT FROM v_plage OR r.fin_envoyee IS DISTINCT FROM v_fin
       OR EXISTS (SELECT 1 FROM public.acces_commandes c
                  WHERE c.sn = p_sn AND c.pin = r.pin AND c.termine_le IS NULL
                    AND c.id > coalesce(r.autonome_cmd, 0)
                    AND (c.commande LIKE 'DATA UPDATE user %' OR c.commande LIKE '%userauthorize%'))
    THEN
      SELECT vc.ligne INTO v_carte FROM public.acces_visages vc WHERE vc.pin = r.pin AND vc.cle = 'CARTE';
      INSERT INTO public.acces_commandes (sn, pin, commande)
      VALUES (p_sn, r.pin, 'DATA UPDATE user CardNo=' || coalesce(v_carte, '') || E'\tPin=' || r.pin
                           || E'\tPassword=\tGroup=1\tStartTime=0\tEndTime=' || v_fin
                           || E'\tName=' || coalesce(r.nom, '') || E'\tPrivilege=0');
      INSERT INTO public.acces_commandes (sn, pin, commande)
      VALUES (p_sn, r.pin, 'DATA UPDATE userauthorize Pin=' || r.pin || E'\tAuthorizeTimezoneId=' || v_plage || E'\tAuthorizeDoorId=1')
      RETURNING id INTO v_id;
      UPDATE public.acces_utilisateurs
      SET plage = v_plage, fin_envoyee = v_fin, autonome_cmd = v_id, autorise = true
      WHERE sn = p_sn AND pin = r.pin;
      v_n := v_n + 1;
    END IF;
  END LOOP;
  RETURN v_n;
END;
$$;

-- ── Ouverture minute par minute : plus pour les personnes « autonomes » (et plus du tout en mode 'oui') ──
CREATE OR REPLACE FUNCTION public.acces_basculer(p_sn TEXT)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_porte SMALLINT;
  v_acc   BOOLEAN;
  v_auto  TEXT[];
  v_ouv   TEXT[];
  v_n     INT := 0;
  r       RECORD;
BEGIN
  -- Mode 'oui' : plus rien à faire si tous les adhérents de l'appareil ont leur plage
  IF public.acces_mode() = 'oui' AND NOT EXISTS (
       SELECT 1 FROM public.acces_utilisateurs u
       WHERE u.sn = p_sn AND u.pri = 0 AND u.plage IS NULL
         AND EXISTS (SELECT 1 FROM public.clients c WHERE c.numero_adherent::text = u.pin)) THEN
    RETURN 0;
  END IF;
  SELECT porte, coalesce(protocole, 'att') = 'acc' INTO v_porte, v_acc FROM public.acces_appareils WHERE sn = p_sn AND actif;
  IF v_porte IS NULL OR NOT v_acc THEN RETURN 0; END IF;
  v_auto := ARRAY(SELECT a.pin FROM public.acces_autorises(v_porte) a);
  v_ouv  := ARRAY(SELECT o.pin FROM public.acces_ouverts(v_porte) o);
  FOR r IN
    SELECT u.pin, u.autorise, (u.pin = ANY (v_ouv)) AS ouvert
    FROM public.acces_utilisateurs u
    WHERE u.sn = p_sn AND u.pin = ANY (v_auto)
      AND u.autorise IS DISTINCT FROM (u.pin = ANY (v_ouv))
      AND u.plage IS NULL                       -- personne gérée par l'appareil lui-même : ne pas toucher
  LOOP
    INSERT INTO public.acces_commandes (sn, pin, commande)
    VALUES (p_sn, r.pin, CASE WHEN r.ouvert
                              THEN 'DATA UPDATE userauthorize Pin=' || r.pin || E'\tAuthorizeTimezoneId=1\tAuthorizeDoorId=1'
                              ELSE 'DATA DELETE userauthorize Pin=' || r.pin END);
    UPDATE public.acces_utilisateurs SET autorise = r.ouvert WHERE sn = p_sn AND pin = r.pin;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

-- ── Demande des ordres par l'appareil : + envoi « autonome » après chaque synchronisation ──
CREATE OR REPLACE FUNCTION public.acces_requete(p_sn TEXT, p_ip TEXT, p_info TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v   RECORD;
  r   RECORD;
  txt TEXT := '';
BEGIN
  SELECT * INTO v FROM public.acces_appareils WHERE sn = p_sn AND actif;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.acces_appareils
  SET derniere_connexion = now(), ip = coalesce(p_ip, ip), infos = coalesce(nullif(p_info, ''), infos)
  WHERE sn = p_sn;
  IF v.synchro_demandee OR v.derniere_synchro IS NULL OR v.derniere_synchro < now() - interval '10 minutes' THEN
    BEGIN
      PERFORM public.acces_synchroniser(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'synchro', 'ERREUR : ' || SQLERRM);
      UPDATE public.acces_appareils SET synchro_demandee = false, derniere_synchro = now() WHERE sn = p_sn;
    END;
    BEGIN
      PERFORM public.acces_autonome_synchro(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'autonome', 'ERREUR : ' || SQLERRM);
    END;
  END IF;
  -- Horaires des séances : ouverture / fermeture du droit d'ouvrir, chaque minute
  IF v.derniere_bascule IS NULL OR v.derniere_bascule < now() - interval '50 seconds' THEN
    BEGIN
      PERFORM public.acces_basculer(p_sn);
    EXCEPTION WHEN others THEN
      INSERT INTO public.acces_journal (sn, requete, reponse) VALUES (p_sn, 'horaires', 'ERREUR : ' || SQLERRM);
    END;
    UPDATE public.acces_appareils SET derniere_bascule = now() WHERE sn = p_sn;
  END IF;
  -- Une commande sans réponse après 5 essais est abandonnée ; un enregistrement après 10 minutes
  UPDATE public.acces_commandes SET termine_le = now(), retour = -999
  WHERE sn = p_sn AND termine_le IS NULL AND tentatives >= 5;
  UPDATE public.acces_commandes SET termine_le = now(), retour = -998
  WHERE sn = p_sn AND termine_le IS NULL AND commande LIKE 'ENROLL%' AND cree_le < now() - interval '10 minutes';
  FOR r IN
    SELECT id, commande FROM public.acces_commandes
    WHERE sn = p_sn AND termine_le IS NULL
      AND (envoyee_le IS NULL OR (envoyee_le < now() - interval '3 minutes' AND commande NOT LIKE 'ENROLL%'))
    ORDER BY (commande LIKE 'ENROLL%') DESC, id
    LIMIT 25
  LOOP
    txt := txt || 'C:' || r.id || ':' || r.commande || E'\n';
    UPDATE public.acces_commandes SET envoyee_le = now(), tentatives = tentatives + 1 WHERE id = r.id;
  END LOOP;
  RETURN txt;
END;
$$;

REVOKE ALL ON FUNCTION public.acces_mode() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.acces_est_autonome(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_plage_texte(INT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_plage_id(TEXT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_fin_client(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_autonome_synchro(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_basculer(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.acces_requete(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.acces_mode() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.acces_est_autonome(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_plage_texte(INT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_plage_id(TEXT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_fin_client(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_autonome_synchro(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_basculer(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.acces_requete(TEXT, TEXT, TEXT) TO service_role;

-- ════════════════════════════════════════════════════════════════
-- ESSAI : mode 'test' sur l'appareil de la Porte 2, pour l'adhérent ci-dessous
--         (N° d'adhérent ; plusieurs : '134,46')
-- ════════════════════════════════════════════════════════════════
UPDATE public.parametres SET valeur = '134', updated_at = now() WHERE cle = 'acces_autonome_pins';
UPDATE public.parametres SET valeur = 'NQN5235200132', updated_at = now() WHERE cle = 'acces_autonome_appareils';
UPDATE public.parametres SET valeur = 'test', updated_at = now() WHERE cle = 'acces_autonome';
UPDATE public.acces_appareils SET synchro_demandee = true WHERE sn = 'NQN5235200132';

NOTIFY pgrst, 'reload schema';

-- Vérification (lecture seule) : réglages + plage calculée pour l'adhérent d'essai
SELECT 'réglage' AS quoi, cle AS detail, valeur AS valeur FROM public.parametres WHERE cle LIKE 'acces_autonome%'
UNION ALL
SELECT 'adhérent ' || x.pin, 'plage ' || coalesce(public.acces_plage_id(x.pin, 2)::text, '-'),
       'fin ' || coalesce(public.acces_fin_client(x.pin)::text, '-')
FROM unnest(string_to_array((SELECT replace(valeur, ' ', '') FROM public.parametres WHERE cle = 'acces_autonome_pins'), ',')) AS x(pin)
UNION ALL
SELECT 'plage ' || id, cle, replace(commande, E'\t', ' ') FROM public.acces_plages;
