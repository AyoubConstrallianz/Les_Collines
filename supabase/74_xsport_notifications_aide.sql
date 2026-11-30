-- ════════════════════════════════════════════════════════════════
-- 74 — XSPORT (lot 8) : notifications sur le téléphone, rappels du jour, export des données,
--      questions fréquentes (aide)
--   • Abonnements aux notifications (un par téléphone) et préférences de chaque compte.
--   • Rappels préparés une fois par jour par le serveur (inactivité, défi qui se termine, pesée du lundi).
--   • « Télécharger mes données » : tout ce que XSPORT garde sur l'adhérent (loi 09-08, droit d'accès).
--   • Questions fréquentes modifiables dans le portail admin.
--   La suppression du compte par l'adhérent passe par le serveur (compte, données et photos effacés ;
--   la fiche client de la gestion n'est jamais touchée). Aucune table de la gestion n'est modifiée.
-- Prérequis : scripts 65 à 73. À exécuter une fois : SQL Editor → New query → Run
-- ════════════════════════════════════════════════════════════════

-- ── Préférences : {"messages": true, "annonces": true, "inactivite": true, "defis": true, "pesee": true} (absent = oui) ──
ALTER TABLE public.xs_comptes ADD COLUMN IF NOT EXISTS notifs jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Notification déjà envoyée (pas de doublon)
ALTER TABLE public.xs_messages ADD COLUMN IF NOT EXISTS notifie_le timestamptz;
ALTER TABLE public.xs_annonces ADD COLUMN IF NOT EXISTS notifie_le timestamptz;

-- ── Abonnements aux notifications (un par téléphone ou navigateur) ──
CREATE TABLE IF NOT EXISTS public.xs_push_abonnements (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  endpoint   text NOT NULL UNIQUE CHECK (endpoint ~ '^https://' AND length(endpoint) <= 1000),
  p256dh     text NOT NULL CHECK (length(p256dh) BETWEEN 20 AND 200),
  auth       text NOT NULL CHECK (length(auth) BETWEEN 8 AND 100),
  appareil   text CHECK (appareil IS NULL OR length(appareil) <= 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS xs_push_abonnements_user ON public.xs_push_abonnements (user_id);

-- Rappels déjà envoyés (au plus un par type et par période)
CREATE TABLE IF NOT EXISTS public.xs_rappels_envoyes (
  user_id uuid NOT NULL REFERENCES public.xs_comptes(user_id) ON DELETE CASCADE,
  type    text NOT NULL,
  cle     text NOT NULL,
  le      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, type, cle)
);

-- ── Questions fréquentes ──
CREATE TABLE IF NOT EXISTS public.xs_faq (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cle         text UNIQUE,
  ordre       smallint NOT NULL DEFAULT 100,
  question_fr text NOT NULL CHECK (length(question_fr) BETWEEN 1 AND 200),
  reponse_fr  text NOT NULL CHECK (length(reponse_fr) BETWEEN 1 AND 2000),
  question_ar text CHECK (question_ar IS NULL OR length(question_ar) <= 200),
  reponse_ar  text CHECK (reponse_ar IS NULL OR length(reponse_ar) <= 2000),
  question_en text CHECK (question_en IS NULL OR length(question_en) <= 200),
  reponse_en  text CHECK (reponse_en IS NULL OR length(reponse_en) <= 2000),
  actif       boolean NOT NULL DEFAULT true,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.xs_faq (cle, ordre, question_fr, reponse_fr, question_ar, reponse_ar, question_en, reponse_en) VALUES
 ('seance', 10, 'Comment enregistrer une séance ?',
  'Entraînement → choisissez un programme (ou « Séance libre ») → Démarrer. Cochez chaque série au fur et à mesure, puis « Terminer ». La séance est gardée sur le téléphone même sans réseau.',
  'كيف أسجل حصة؟', 'التمارين ← اختر برنامجًا (أو «حصة حرة») ← ابدأ. أشّر على كل مجموعة عند إنهائها، ثم «إنهاء». تُحفظ الحصة على الهاتف حتى بدون إنترنت.',
  'How do I record a workout?', 'Training → choose a program (or “Free workout”) → Start. Tick each set as you go, then “Finish”. The workout is kept on the phone even without network.'),
 ('qr', 20, 'À quoi servent les QR codes sur les machines ?',
  'Scannez-les avec l''appareil photo du téléphone : la fiche de la machine s''ouvre (réglages, vidéo, votre dernière charge) et vous pouvez l''ajouter à votre séance.',
  'ما فائدة رموز QR على الآلات؟', 'امسحها بكاميرا الهاتف: تُفتح بطاقة الآلة (الضبط، الفيديو، آخر وزن استعملته) ويمكنك إضافتها إلى حصتك.',
  'What are the QR codes on the machines for?', 'Scan them with your phone camera: the machine card opens (settings, video, your last load) and you can add it to your workout.'),
 ('coach', 30, 'Que voit mon coach ?',
  'Vos séances, programmes, poids, mensurations et repas, jamais vos photos de progression. Vous pouvez arrêter ce partage dans Profil → Mon coach, et continuer à lui écrire.',
  'ماذا يرى مدربي؟', 'حصصك وبرامجك ووزنك وقياساتك ووجباتك، ولا يرى صور تقدّمك أبدًا. يمكنك إيقاف هذه المشاركة من الملف ← مدربي، مع إمكانية مراسلته دائمًا.',
  'What does my coach see?', 'Your workouts, programs, weight, measurements and meals, never your progress photos. You can stop this sharing in Profile → My coach and still write to them.'),
 ('notifications', 40, 'Comment recevoir les notifications ?',
  'Réglages → Notifications → Activer. Sur iPhone, installez d''abord XSPORT sur l''écran d''accueil (Partager → Sur l''écran d''accueil), puis ouvrez-le depuis l''icône.',
  'كيف أتلقى الإشعارات؟', 'الإعدادات ← الإشعارات ← تفعيل. على iPhone، ثبّت XSPORT أولًا على الشاشة الرئيسية (مشاركة ← إضافة إلى الشاشة الرئيسية) ثم افتحه من الأيقونة.',
  'How do I get notifications?', 'Settings → Notifications → Turn on. On iPhone, first install XSPORT on the home screen (Share → Add to Home Screen), then open it from the icon.'),
 ('points', 50, 'Comment gagner des points ?',
  'Séance : 10 points ; record : 15 ; activité cardio : 5 ; jour de repas notés : 3 ; pesée : 2 ; plus les badges et les défis réussis. Tout est calculé automatiquement.',
  'كيف أربح النقاط؟', 'حصة: 10 نقاط؛ رقم قياسي: 15؛ نشاط كارديو: 5؛ يوم وجبات مسجلة: 3؛ وزن: 2؛ إضافة إلى الشارات والتحديات الناجحة. كل شيء يُحسب تلقائيًا.',
  'How do I earn points?', 'Workout: 10 points; record: 15; cardio activity: 5; day of logged meals: 3; weigh-in: 2; plus badges and completed challenges. Everything is calculated automatically.'),
 ('donnees', 60, 'Comment télécharger ou supprimer mes données ?',
  'Réglages → Mes données : « Télécharger » vous donne tout ce que XSPORT garde sur vous ; « Supprimer mon compte » efface votre compte XSPORT, vos données et vos photos. Votre abonnement à la salle n''est pas touché.',
  'كيف أحمّل بياناتي أو أحذفها؟', 'الإعدادات ← بياناتي: «تحميل» يعطيك كل ما يحفظه XSPORT عنك؛ «حذف حسابي» يمحو حسابك في XSPORT وبياناتك وصورك. لا يُمس اشتراكك في القاعة.',
  'How do I download or delete my data?', 'Settings → My data: “Download” gives you everything XSPORT keeps about you; “Delete my account” erases your XSPORT account, data and photos. Your gym membership is not affected.'),
 ('mdp', 70, 'J''ai oublié mon mot de passe',
  'Sur l''écran de connexion, touchez « Mot de passe oublié ? » : un lien pour en choisir un nouveau arrive par e-mail.',
  'نسيت كلمة المرور', 'في شاشة الدخول، اضغط «نسيت كلمة المرور؟»: يصلك رابط لاختيار كلمة جديدة عبر البريد الإلكتروني.',
  'I forgot my password', 'On the sign-in screen, tap “Forgot password?”: a link to choose a new one arrives by email.'),
 ('contact', 80, 'Comment contacter la salle ?',
  'À l''accueil de la salle, au 06 61 09 27 66 ou par e-mail à lescollines.fitness@gmail.com.',
  'كيف أتواصل مع القاعة؟', 'في استقبال القاعة، على الرقم 06 61 09 27 66 أو عبر البريد lescollines.fitness@gmail.com.',
  'How do I contact the gym?', 'At the gym front desk, on 06 61 09 27 66 or by email at lescollines.fitness@gmail.com.')
ON CONFLICT (cle) DO NOTHING;

-- ── Sécurité ──
ALTER TABLE public.xs_push_abonnements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_rappels_envoyes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xs_faq ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "xs_push_abonnements_select" ON public.xs_push_abonnements;
CREATE POLICY "xs_push_abonnements_select" ON public.xs_push_abonnements FOR SELECT USING (user_id = auth.uid());
DROP POLICY IF EXISTS "xs_faq_select" ON public.xs_faq;
CREATE POLICY "xs_faq_select" ON public.xs_faq FOR SELECT USING ((actif AND public.xs_compte_actif()) OR public.get_my_role() = 'super_admin');
-- xs_rappels_envoyes : aucune lecture depuis l'application (serveur seulement)

-- ════════════════════════════════════════════════════════════════
-- Notifications
-- ════════════════════════════════════════════════════════════════

-- Enregistre l'abonnement de ce téléphone (le même téléphone peut changer de compte)
CREATE OR REPLACE FUNCTION public.xs_push_enregistrer(p jsonb)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  INSERT INTO public.xs_push_abonnements (user_id, endpoint, p256dh, auth, appareil)
  VALUES (auth.uid(), p->>'endpoint', p->>'p256dh', p->>'auth', left(p->>'appareil', 200))
  ON CONFLICT (endpoint) DO UPDATE SET user_id = auth.uid(), p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
    appareil = EXCLUDED.appareil, created_at = now();
  -- 10 appareils au plus : les plus anciens sont oubliés
  DELETE FROM public.xs_push_abonnements WHERE user_id = auth.uid() AND id NOT IN (
    SELECT id FROM public.xs_push_abonnements WHERE user_id = auth.uid() ORDER BY created_at DESC LIMIT 10);
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_push_supprimer(p_endpoint text)
RETURNS void
LANGUAGE sql SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.xs_push_abonnements WHERE endpoint = p_endpoint AND user_id = auth.uid();
$$;

-- Préférences (seules les 5 clés connues, en vrai/faux)
CREATE OR REPLACE FUNCTION public.xs_notifs_maj(p jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v jsonb := '{}'::jsonb;
  k text;
BEGIN
  IF NOT public.xs_compte_actif() THEN RAISE EXCEPTION 'Compte XSPORT inactif.'; END IF;
  FOREACH k IN ARRAY ARRAY['messages', 'annonces', 'inactivite', 'defis', 'pesee'] LOOP
    IF jsonb_typeof(p->k) = 'boolean' THEN v := v || jsonb_build_object(k, p->k); END IF;
  END LOOP;
  UPDATE public.xs_comptes SET notifs = notifs || v WHERE user_id = auth.uid() RETURNING notifs INTO v;
  RETURN v;
END;
$$;

-- Serveur (clé secrète) : rappels du jour à envoyer ; chaque rappel n'est préparé qu'une fois
CREATE OR REPLACE FUNCTION public.xs_rappels_du_jour()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  tz    constant text := 'Africa/Casablanca';
  v_auj date := (now() AT TIME ZONE tz)::date;
  r     jsonb := '[]'::jsonb;
  x     record;
BEGIN
  -- Inactivité : dernière séance ou activité il y a 5 à 60 jours ; au plus un rappel par semaine
  FOR x IN
    SELECT c.user_id, c.langue, v_auj - d.derniere AS jours
    FROM public.xs_comptes c
    CROSS JOIN LATERAL (SELECT greatest(
        (SELECT max((s.debut AT TIME ZONE tz)::date) FROM public.xs_seances s WHERE s.user_id = c.user_id),
        (SELECT max(a.date) FROM public.xs_activites a WHERE a.user_id = c.user_id)) AS derniere) d
    WHERE c.role = 'adherent' AND c.statut = 'actif' AND coalesce((c.notifs->>'inactivite')::boolean, true)
      AND EXISTS (SELECT 1 FROM public.xs_push_abonnements p WHERE p.user_id = c.user_id)
      AND d.derniere IS NOT NULL AND v_auj - d.derniere BETWEEN 5 AND 60
      AND NOT EXISTS (SELECT 1 FROM public.xs_rappels_envoyes e WHERE e.user_id = c.user_id AND e.type = 'inactivite' AND e.le > now() - interval '6 days 12 hours')
  LOOP
    INSERT INTO public.xs_rappels_envoyes (user_id, type, cle) VALUES (x.user_id, 'inactivite', v_auj::text) ON CONFLICT DO NOTHING;
    r := r || jsonb_build_array(jsonb_build_object('user_id', x.user_id, 'langue', x.langue, 'type', 'inactivite', 'jours', x.jours));
  END LOOP;

  -- Défis : plus que 2 jours (fin dans 1 jour), pas encore réussi
  FOR x IN
    SELECT c.user_id, c.langue, d.id, d.titre, d.metrique, d.cible, public.xs_defi_valeur(d.id, c.user_id) AS valeur
    FROM public.xs_defis_participants dp
    JOIN public.xs_defis d ON d.id = dp.defi_id
    JOIN public.xs_comptes c ON c.user_id = dp.user_id
    WHERE dp.reussi_le IS NULL AND d.fin - v_auj = 1 AND c.statut = 'actif' AND coalesce((c.notifs->>'defis')::boolean, true)
      AND EXISTS (SELECT 1 FROM public.xs_push_abonnements p WHERE p.user_id = c.user_id)
      AND NOT EXISTS (SELECT 1 FROM public.xs_rappels_envoyes e WHERE e.user_id = c.user_id AND e.type = 'defi' AND e.cle = d.id::text)
  LOOP
    IF x.valeur < x.cible THEN
      INSERT INTO public.xs_rappels_envoyes (user_id, type, cle) VALUES (x.user_id, 'defi', x.id::text) ON CONFLICT DO NOTHING;
      r := r || jsonb_build_array(jsonb_build_object('user_id', x.user_id, 'langue', x.langue, 'type', 'defi',
        'defi_id', x.id, 'titre', x.titre, 'metrique', x.metrique, 'cible', x.cible, 'valeur', x.valeur));
    END IF;
  END LOOP;

  -- Pesée du lundi : seulement pour qui s'est déjà pesé, et pas cette semaine
  IF extract(isodow FROM v_auj) = 1 THEN
    FOR x IN
      SELECT c.user_id, c.langue
      FROM public.xs_comptes c
      WHERE c.role = 'adherent' AND c.statut = 'actif' AND coalesce((c.notifs->>'pesee')::boolean, true)
        AND EXISTS (SELECT 1 FROM public.xs_push_abonnements p WHERE p.user_id = c.user_id)
        AND EXISTS (SELECT 1 FROM public.xs_pesees w WHERE w.user_id = c.user_id)
        AND NOT EXISTS (SELECT 1 FROM public.xs_pesees w WHERE w.user_id = c.user_id AND w.date > v_auj - 6)
        AND NOT EXISTS (SELECT 1 FROM public.xs_rappels_envoyes e WHERE e.user_id = c.user_id AND e.type = 'pesee' AND e.cle = to_char(v_auj, 'IYYY-IW'))
    LOOP
      INSERT INTO public.xs_rappels_envoyes (user_id, type, cle) VALUES (x.user_id, 'pesee', to_char(v_auj, 'IYYY-IW')) ON CONFLICT DO NOTHING;
      r := r || jsonb_build_array(jsonb_build_object('user_id', x.user_id, 'langue', x.langue, 'type', 'pesee'));
    END LOOP;
  END IF;

  -- Ménage
  DELETE FROM public.xs_rappels_envoyes WHERE le < now() - interval '120 days';
  RETURN r;
END;
$$;

-- ════════════════════════════════════════════════════════════════
-- Mes données (droit d'accès) : tout ce que XSPORT garde sur l'utilisateur connecté
-- ════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.xs_export()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  r     jsonb;
  v     jsonb;
  t     text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.xs_comptes WHERE user_id = v_uid) THEN RAISE EXCEPTION 'Compte XSPORT introuvable.'; END IF;
  r := jsonb_build_object(
    'genere_le', now(),
    'source', 'XSPORT by lesCollines Fitness',
    'compte', (SELECT to_jsonb(c) - 'user_id' - 'invite_par' FROM public.xs_comptes c WHERE c.user_id = v_uid),
    'fiche_salle', (SELECT jsonb_build_object('prenom', cl.prenom, 'nom', cl.nom, 'numero_adherent', cl.numero_adherent,
                      'telephone', cl.telephone, 'email', cl.email, 'date_naissance', cl.date_naissance, 'sexe', cl.sexe,
                      'date_inscription', cl.date_inscription, 'sports', coalesce(cl.sports, to_jsonb(cl.sport)))
                    FROM public.xs_comptes c JOIN public.clients cl ON cl.id = c.client_id WHERE c.user_id = v_uid),
    'profil', (SELECT to_jsonb(p) - 'user_id' FROM public.xs_profils p WHERE p.user_id = v_uid));
  FOREACH t IN ARRAY ARRAY['xs_pesees', 'xs_mensurations', 'xs_photos', 'xs_programmes', 'xs_seances', 'xs_series', 'xs_favoris',
                           'xs_repas', 'xs_eau', 'xs_aliments_perso', 'xs_aliments_favoris', 'xs_nutrition_reglages', 'xs_activites',
                           'xs_objectifs_semaine', 'xs_badges', 'xs_classement_participants', 'xs_defis_participants', 'xs_scans'] LOOP
    EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(x) - ''user_id''), ''[]''::jsonb) FROM public.%I x WHERE x.user_id = $1', t) INTO v USING v_uid;
    r := r || jsonb_build_object(substr(t, 4), v);
  END LOOP;
  r := r || jsonb_build_object(
    'messages', coalesce((SELECT jsonb_agg(jsonb_build_object('le', m.created_at, 'de_moi', m.auteur = v_uid, 'texte', m.texte, 'seance_id', m.seance_id, 'lu_le', m.lu_le) ORDER BY m.created_at)
                          FROM public.xs_messages m WHERE m.adherent = v_uid OR m.coach = v_uid), '[]'::jsonb),
    'notifications_appareils', coalesce((SELECT jsonb_agg(jsonb_build_object('appareil', a.appareil, 'depuis', a.created_at))
                          FROM public.xs_push_abonnements a WHERE a.user_id = v_uid), '[]'::jsonb));
  RETURN r;
END;
$$;

-- ════════════════════════════════════════════════════════════════
-- Portail admin : questions fréquentes
-- ════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.xs_admin_sauver_faq(p jsonb)
RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id bigint := nullif(p->>'id', '')::bigint;
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  IF v_id IS NULL THEN
    INSERT INTO public.xs_faq (ordre, question_fr, reponse_fr, question_ar, reponse_ar, question_en, reponse_en, actif)
    VALUES (coalesce((p->>'ordre')::smallint, 100), trim(p->>'question_fr'), trim(p->>'reponse_fr'),
            nullif(trim(coalesce(p->>'question_ar', '')), ''), nullif(trim(coalesce(p->>'reponse_ar', '')), ''),
            nullif(trim(coalesce(p->>'question_en', '')), ''), nullif(trim(coalesce(p->>'reponse_en', '')), ''),
            coalesce((p->>'actif')::boolean, true))
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.xs_faq SET ordre = coalesce((p->>'ordre')::smallint, ordre), question_fr = trim(p->>'question_fr'), reponse_fr = trim(p->>'reponse_fr'),
      question_ar = nullif(trim(coalesce(p->>'question_ar', '')), ''), reponse_ar = nullif(trim(coalesce(p->>'reponse_ar', '')), ''),
      question_en = nullif(trim(coalesce(p->>'question_en', '')), ''), reponse_en = nullif(trim(coalesce(p->>'reponse_en', '')), ''),
      actif = coalesce((p->>'actif')::boolean, true), updated_at = now()
    WHERE id = v_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Question introuvable.'; END IF;
  END IF;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.xs_admin_supprimer_faq(p_id bigint)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.get_my_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Réservé au super administrateur.'; END IF;
  DELETE FROM public.xs_faq WHERE id = p_id;
END;
$$;

-- ── Droits d'exécution ──
REVOKE ALL ON FUNCTION public.xs_rappels_du_jour() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xs_rappels_du_jour() TO service_role;
REVOKE ALL ON FUNCTION public.xs_push_enregistrer(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_push_supprimer(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_notifs_maj(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_export() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_sauver_faq(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.xs_admin_supprimer_faq(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xs_push_enregistrer(jsonb), public.xs_push_supprimer(text), public.xs_notifs_maj(jsonb),
  public.xs_export(), public.xs_admin_sauver_faq(jsonb), public.xs_admin_supprimer_faq(bigint) TO authenticated;
GRANT SELECT ON public.xs_push_abonnements, public.xs_faq TO authenticated;
REVOKE ALL ON public.xs_rappels_envoyes FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ── Vérification ──
SELECT 'xs_push_abonnements' AS element, count(*)::text AS valeur FROM public.xs_push_abonnements
UNION ALL SELECT 'xs_faq (8 questions de départ)', count(*)::text FROM public.xs_faq
UNION ALL SELECT 'préférences de notifications', CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
  WHERE table_name = 'xs_comptes' AND column_name = 'notifs') THEN 'prêtes' ELSE 'absentes' END;
