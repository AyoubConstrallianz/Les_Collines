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

## Commandes (dans `xsport/`)

```bash
npm install        # une fois
npm run dev        # développement : http://localhost:5173/xsport/ (l'API est relayée vers le site sur le port 3000)
npm test           # tests automatiques (calculs, recherche admin, traductions complètes)
npm run build      # vérifie les types puis compile dans ../public/xsport
npm run icones     # régénère les icônes PNG (Python + Pillow)
```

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
