# XSPORT by lesCollines Fitness

Application des adhérents (PWA installable), servie par le site à l'adresse **/xsport/**.

## Organisation

| Élément | Emplacement |
|---|---|
| Code source de l'application (React + TypeScript) | `xsport/src/` |
| Application compilée, servie par le site | `public/xsport/` (produit par `npm run build`, à committer) |
| API serveur (invitations, portail admin, mot de passe oublié) | `routes/xsport-api.js`, montée sur `/api/xsport` dans `server.js` |
| Base de données | `supabase/66_xsport_comptes.sql` (tables `xs_comptes`, `xs_profils`, fonctions `xs_*`, espace photos privé `xsport`) |
| Sécurité préalable | `supabase/65_securite_comptes.sql` (à exécuter avant le 66) |
| Suivi corporel (lot 2) | `supabase/67_xsport_progres.sql` (tables `xs_pesees`, `xs_mensurations`, `xs_photos`) |
| Entraînement (lot 3) | `supabase/68_xsport_entrainement.sql` (tables `xs_programmes`, `xs_seances`, `xs_series`, `xs_favoris`) |
| Bibliothèque d'exercices | `xsport/src/exercices/` : `catalogue.ts` (fiches), `textes/fr.ts`, `ar.ts`, `en.ts` (textes), `modeles.ts` (programmes tout prêts) |
| Nutrition (lot 4) | `supabase/69_xsport_nutrition.sql` (tables `xs_repas`, `xs_eau`, `xs_aliments_perso`, `xs_aliments_favoris`, `xs_nutrition_reglages`) |
| Base d'aliments | `xsport/scripts/nutrition.py` → `xsport/src/nutrition/aliments.ts` (fichier généré) ; valeurs Ciqual dans `scripts/ciqual_extrait.json` |
| Cardio et motivation (lot 5) | `supabase/70_xsport_motivation.sql`, `71_xsport_motivation_correctifs.sql` |
| Coach, messages, annonces (lot 6) | `supabase/72_xsport_coach.sql` ; code dans `xsport/src/coach/` et `xsport/src/pages/coach/` |
| Aperçu local avec données d'exemple | `xsport/apercu/` (faux client Supabase, jamais publié) |

## Commandes (dans `xsport/`)

```bash
npm install        # une fois
npm run dev        # développement : http://localhost:5173/xsport/ (l'API est relayée vers le site sur le port 3000)
npm test           # tests automatiques (calculs, recherche admin, traductions complètes)
npm run build      # vérifie les types puis compile dans ../public/xsport
npm run icones     # régénère les icônes PNG (Python + Pillow)
npm run apercu     # aperçu http://localhost:5199/xsport/ avec des données d'exemple (?vide=1 : compte sans données)
```

## Notifications, assistant, mes données (lot 8)

- Script `supabase/74_xsport_notifications_aide.sql`. Serveur : `routes/xsport-push.js` (monté sur `/api/xsport`), outil `web-push` (licence MPL-2.0, version figée 3.6.7).
- **Notifications** (Web Push) : l'adhérent les active dans Réglages (`src/lib/notifications.ts`) ; le service worker les reçoit (`xsport/public/push-sw.js`, chargé par `workbox.importScripts`). Sur iPhone, il faut l'application installée sur l'écran d'accueil (iOS 16.4+).
  - Messages et annonces : l'application prévient le serveur juste après l'envoi (`/push/message`, `/push/annonce`). La notification d'un message ne montre **jamais son texte** (écran verrouillé), seulement le prénom de l'expéditeur.
  - Rappels du jour (inactivité 5 jours, défi qui finit dans 2 jours, pesée du lundi) : Vercel appelle `/api/xsport/cron/rappels` chaque jour à 17 h UTC (`vercel.json` → `crons`) avec `CRON_SECRET` ; la base prépare la liste sans doublon (`xs_rappels_du_jour`, clé secrète seulement).
  - Variables Vercel : `XSPORT_VAPID_PUBLIC`, `XSPORT_VAPID_PRIVATE`, `CRON_SECRET` (valeurs dans le fichier local `xsport-cles-vercel.txt`, jamais sur GitHub). Nouvelles clés : `npx web-push generate-vapid-keys` (les téléphones devront réactiver les notifications).
  - Chaque compte choisit ce qu'il reçoit (`xs_comptes.notifs`).
- **Assistant** : conseils calculés sur le téléphone (`src/assistant/conseils.ts`, testés) affichés sur l'accueil ; page **Aide** (`/aide`) avec les questions fréquentes de `xs_faq`, modifiables dans le portail (onglet Aide ; le français est obligatoire, sinon il s'affiche à la place des traductions).
- **Mes données** (Réglages) : fichier complet JSON (`xs_export`) et tableaux CSV pour Excel (séparateur `;`, BOM). **Suppression du compte** par l'adhérent : mot de passe redemandé par le serveur (`/compte/supprimer`), photos puis compte Supabase supprimés ; toutes les données XSPORT suivent ; la fiche client de la gestion n'est jamais touchée. Les comptes coach sont supprimés par l'administration.

## Machines, médias des exercices, défis, tableau de bord (lot 7)

- Script `supabase/73_xsport_machines_defis.sql`. Code dans `xsport/src/salle/` et `pages/Machine.tsx`, `pages/Defi.tsx`, `pages/AdminSalle.tsx`.
- **Machines et QR codes** : fiches dans `/xsport/admin` → Machines (nom, zone, réglages, photo, exercices). Chaque fiche a un code fixe ; le QR code (outil `qrcode`, dessiné sur l'appareil) contient `https://www.lescollinesfitness.com/xsport/m/<code>`. Bouton « Imprimer les QR codes » : planche A4 de 3 étiquettes par ligne. Le scan ouvre `/m/<code>` (connexion puis retour automatique) : réglages, exercices avec « la dernière fois », vidéos, ajout à la séance en cours ou démarrage d'une séance. Un passage est compté par adhérent et par demi-heure (`xs_scans`).
- **Photos et vidéos des exercices** : `/xsport/admin` → Exercices. Photos dans l'espace public `xsport-salle` (pas de données personnelles, écriture réservée au super_admin), réduites à 1280 px. Vidéos : lien YouTube « non répertorié », seul l'identifiant est gardé (`xs_exercices_medias.youtube`) ; lecteur `youtube-nocookie.com` chargé seulement au toucher.
- **Défis** : créés dans l'admin (métrique, objectif, dates, points). Progression calculée par la base (`xs_defi_valeur`) sur la période, réussite revérifiée à chaque progrès (`xs_defis_maj`), points ajoutés dans `xs_points`. Classement visible des seuls participants. Écrans : carte dans « Ma progression », `/motivation/defis/:id`.
- **Tableau de bord** (`xs_admin_stats`) : chiffres globaux seulement (comptes, actifs 7 jours, séances, machines les plus scannées, défis).

## Espace coach, messages et annonces (lot 6)

- Script `supabase/72_xsport_coach.sql`. Écrans adhérent : `/messages`, `/messages/:coach`, `/messages/annonces`, carte « Mon coach » sur l'accueil, réglage du partage dans le profil. Écrans coach : `/coach` (ses adhérents), `/coach/adherent/:id` (résumé, séances, programmes, nutrition), `/coach/adherent/:id/programme/:pid`, `/coach/messages`, `/coach/profil`. Portail admin : onglets **Coachs** et **Annonces**.
- **Comptes coach** : invités depuis `/xsport/admin` → Coachs (route serveur `/api/xsport/admin/coach/inviter`), reliés à la fiche employé (`xs_comptes.employe_id`, rôle `coach`). Jamais de profil de gestion.
- **Lien automatique par discipline** (`xs_liens()`) : coach d'une discipline dans Sports & Tarifs (nom identique à la fiche employé) × adhérents XSPORT inscrits à cette discipline. Rien à saisir en plus.
- **Ce que voit le coach** : séances, séries, programmes, pesées, mensurations, repas, eau, activités, objectifs, badges (règles de lecture `… OR user_id = ANY (xs_adherents_visibles())`). **Jamais** `xs_photos` (vérifié par `coach.test.ts`). Photos de profil seulement (`avatar-…`) côté fichiers. L'adhérent peut arrêter le partage (`xs_comptes.partage_coach`) : la discussion reste possible.
- Le coach crée des programmes (`xs_programmes.coach_id`), commente une séance (message relié à `seance_id`, affiché sous la séance dans l'historique), fixe les objectifs de la semaine (`xs_objectifs_semaine.coach_id` ; l'adhérent peut les remplacer).
- **Messages** : table `xs_messages` (adhérent, coach, auteur), envoi par `xs_envoyer_message` (contact vérifié, 30 messages / 5 min au plus), reçus en direct (Supabase Realtime) avec relecture toutes les 20 s en secours ; pastilles par `xs_notifications`. **Annonces** : `xs_annonces`, publiées par le super_admin.
- Aperçu : `?coach` (espace coach), `?admin` (portail admin) en plus des options existantes.

## Cardio et motivation (lot 5)

- Écrans : `/entrainement/cardio` (activités : salle, cours collectifs, dehors), `/motivation` (niveau, objectifs de la semaine, séries, défi du mois, badges), `/motivation/classement`.
- Calories des activités : MET (Compendium of Physical Activities) × poids × durée ; séance de musculation : MET 5. Affichées dans la Nutrition (« dépensé aujourd'hui »).
- **Badges et points calculés par la base** (`xs_stats`, `xs_points`, `xs_progression` dans `supabase/70_xsport_motivation.sql`) à partir des vraies données : pas de triche possible. Le catalogue des 36 badges est dans la table `xs_badges_catalogue` (créée par le script) ; leurs noms sont dans les traductions (`motivation.b_*`). Ajouter un badge : une ligne dans le `INSERT` du script + sa traduction (le test `motivation.test.ts` lit le script et vérifie).
- Célébration : après chaque progrès (séance, pesée, repas, eau, activité, profil), l'application redemande la progression ; les badges « non vus » s'affichent puis sont marqués vus.
- Classement **facultatif et réciproque** : seuls les participants y figurent et peuvent le voir (prénom + initiale, points, nombre de séances).

## Nutrition (lot 4)

- Écrans : `/nutrition` (journal du jour, eau, semaine), `/nutrition/ajouter` (recherche, récents, favoris, catégories, mes aliments), `/nutrition/aliment` (aliment personnel), `/nutrition/objectifs`.
- Base d'aliments : 144 aliments de la **table Ciqual 2020 de l'Anses** (Licence Ouverte Etalab : citer la source, ce que fait l'application) et 34 **plats marocains estimés** à partir de recettes types (ingrédients crus Ciqual ÷ poids du plat cuit). Noms en FR / EN / AR, portions de tous les jours.
- Modifier la base : éditer les listes `BASE` / `RECETTES` de `scripts/nutrition.py`, puis `python -I scripts/nutrition.py` (avec la table Ciqual complète en argument si de nouveaux codes sont utilisés). Les tests vérifient la cohérence (calories ≤ macronutriments, traductions des portions).
- Le journal garde une copie des valeurs au moment de l'ajout : corriger la base ne change pas l'historique.
- Objectifs : Mifflin-St Jeor × activité (selon le niveau) ajusté à l'objectif ; protéines selon le poids ; lipides 30 % ; l'adhérent peut tout remplacer. Mode Ramadan : Ftour, Dîner, Shour, Collation.

## Entraînement (lot 3)

- Écrans : `/entrainement` (prochaine séance, semaine, dernières séances), `/entrainement/programmes`, `/entrainement/programmes/:id` (`nouveau`, `modele-<id>` ou un programme de l'adhérent), `/entrainement/exercices`, `/entrainement/exercices/:id`, `/entrainement/seance` (séance en direct), `/entrainement/historique`.
- Bibliothèque : 96 exercices livrés avec l'application. La base n'enregistre que l'identifiant (ex. `presse_cuisses`) : **ne jamais renommer un identifiant**. Pour ajouter un exercice : une ligne dans `catalogue.ts` + ses textes dans les 3 fichiers `textes/` (le test `catalogue.test.ts` vérifie tout).
- Séance en cours gardée dans le téléphone (`localStorage`, clé `xs-seance`) jusqu'à l'enregistrement : rien n'est perdu si l'application se ferme ou si le réseau coupe. L'identifiant de séance est créé sur le téléphone, donc un nouvel envoi ne crée pas de doublon.
- Records : comparés pendant la séance (annonce immédiate) puis confirmés par la base (`xs_enregistrer_seance`), sur la charge, sinon les répétitions, la distance ou la durée. La toute première fois ne compte pas comme record.
- Minuteur de repos : vibration + double bip à la fin ; l'écran reste allumé pendant la séance quand le téléphone le permet.
- Aperçu de la séance en direct : `http://localhost:5199/xsport/entrainement/seance?demo-seance`.

## Suivi corporel (lot 2)

- Écrans : tableau de bord (`/`), Poids (`/progres`), Mensurations (`/progres/mensurations`), Photos (`/progres/photos`).
- Une pesée et une série de mensurations par jour au maximum : saisir de nouveau la même date corrige la valeur.
- Le poids du profil suit la dernière pesée (fonction `xs_sync_poids`) ; modifier le poids actuel dans le profil enregistre la pesée du jour.
- Pesées, mensurations et photos de progression ne sont lisibles **que par l'adhérent** (ni l'administrateur, ni un coach).
- Photos de progression : réduites à 1280 px côté téléphone, rangées à la racine du dossier de l'adhérent (`<uid>/progres-…jpg`), ce qui permet au portail admin de tout effacer lors d'une suppression d'accès.
- Courbes dessinées en SVG sans bibliothèque (`src/components/Courbe.tsx`) ; calculs testés dans `src/lib/progres.test.ts`.

## Comptes et sécurité

- Seuls les clients existants peuvent avoir un compte : le super_admin les invite depuis `/xsport/admin`.
- L'invitation crée un compte Supabase Auth marqué `app_metadata.xsport_role = 'adherent'` : le déclencheur `handle_new_user` ne lui crée **aucun** profil de gestion (et le serveur supprime tout profil par sécurité).
- Le lien envoyé par e-mail contient un jeton à usage unique (`hashed_token`), vérifié par l'application seulement quand l'adhérent valide le formulaire.
- Les e-mails partent par le Gmail du site (`GMAIL_USER` / `GMAIL_APP_PASSWORD`), en français et en arabe.
- La session XSPORT utilise sa propre clé de stockage (`xsport-auth`) : elle ne se mélange pas avec celle de `/management`.
- Les adhérents ne lisent que leurs propres lignes (RLS) ; toutes les écritures passent par des fonctions qui vérifient les valeurs.
- Les photos sont dans un espace **privé**, lues par lien signé (1 h). Chaque adhérent n'accède qu'à son dossier.
- L'abonnement est calculé avec `acces_fin_couverture` : la date affichée est celle qui ouvre les portes.

## Traductions

Tous les textes sont dans `src/i18n/fr.ts`, `ar.ts`, `en.ts`. Le test `i18n.test.ts` échoue si une clé ou une variable `{{…}}` manque dans une langue. L'arabe s'affiche de droite à gauche automatiquement.

## Réglages Supabase recommandés

- Authentication → Sign In / Providers : **Allow new users to sign up = désactivé**.
- Authentication → Providers → Email : **Email OTP Expiration = 86400** (le lien d'invitation reste valable 24 h au lieu d'1 h).

## Dépendances

Versions figées (`--save-exact`). Alerte connue non corrigée : i18next < 26.3.4 (« deepExtend ») ne concerne que des traductions venant d'une source non fiable ; ici elles sont intégrées au code.
