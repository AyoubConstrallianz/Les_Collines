// Textes des exercices en français : [nom, étapes d'exécution, points clés]
import type { Textes } from '../catalogue';

const fr: Textes = {
  // ── Poitrine ──
  developpe_couche_barre: ['Développé couché à la barre', [
    'Allongez-vous sur le banc, yeux sous la barre, pieds bien à plat au sol.',
    'Saisissez la barre un peu plus large que les épaules, omoplates serrées.',
    'Descendez la barre lentement jusqu\'au bas des pectoraux.',
    'Poussez la barre vers le haut sans verrouiller brutalement les coudes.'
  ], ['Gardez les fesses sur le banc et le dos légèrement cambré.', 'Pour les charges lourdes, demandez une parade.']],
  developpe_couche_halteres: ['Développé couché aux haltères', [
    'Allongé sur le banc, un haltère dans chaque main au niveau de la poitrine.',
    'Poussez les haltères vers le haut en les rapprochant légèrement.',
    'Redescendez lentement jusqu\'à sentir l\'étirement des pectoraux.'
  ], ['Coudes à environ 45° du corps, pas à l\'horizontale.', 'Contrôlez la descente : elle compte autant que la montée.']],
  developpe_incline_barre: ['Développé incliné à la barre', [
    'Réglez le banc entre 30 et 45°, allongez-vous yeux sous la barre.',
    'Saisissez la barre un peu plus large que les épaules.',
    'Descendez vers le haut de la poitrine, puis poussez vers le haut.'
  ], ['Une inclinaison trop forte fait travailler surtout les épaules.', 'Omoplates serrées pendant tout le mouvement.']],
  developpe_incline_halteres: ['Développé incliné aux haltères', [
    'Banc incliné entre 30 et 45°, un haltère dans chaque main contre la poitrine.',
    'Poussez vers le haut jusqu\'aux bras presque tendus.',
    'Redescendez lentement sur les côtés du haut de la poitrine.'
  ], ['Gardez les poignets droits, alignés avec les avant-bras.', 'Ne laissez pas les haltères se cogner en haut.']],
  developpe_machine: ['Développé assis à la machine', [
    'Réglez le siège pour que les poignées arrivent à hauteur du milieu de la poitrine.',
    'Dos collé au dossier, poussez les poignées devant vous.',
    'Revenez lentement sans laisser les charges se toucher.'
  ], ['Idéal pour débuter : le mouvement est guidé.', 'Ne décollez pas les épaules du dossier.']],
  developpe_incline_machine: ['Développé incliné à la machine', [
    'Réglez le siège pour que les poignées soient à hauteur du haut de la poitrine.',
    'Poussez vers le haut et vers l\'avant en expirant.',
    'Revenez lentement jusqu\'à un léger étirement.'
  ], ['Gardez la tête et le dos contre le dossier.', 'Mouvement contrôlé, sans à-coups.']],
  ecarte_halteres: ['Écarté couché aux haltères', [
    'Allongé sur un banc plat, haltères au-dessus de la poitrine, paumes face à face.',
    'Écartez les bras en arc de cercle, coudes légèrement fléchis.',
    'Descendez jusqu\'à sentir l\'étirement, puis refermez en serrant les pectoraux.'
  ], ['Gardez la même flexion des coudes du début à la fin.', 'Prenez des charges légères : l\'épaule est exposée.']],
  pec_deck: ['Pec deck (butterfly)', [
    'Réglez le siège pour que les poignées soient à hauteur de poitrine.',
    'Dos contre le dossier, rapprochez les bras devant vous.',
    'Serrez une seconde, puis revenez lentement.'
  ], ['Ne laissez pas les bras partir trop loin en arrière.', 'Épaules basses, loin des oreilles.']],
  ecarte_poulie: ['Écarté à la poulie vis-à-vis', [
    'Poulies réglées en haut, une poignée dans chaque main, un pied devant l\'autre.',
    'Buste légèrement penché, ramenez les mains devant le bas de la poitrine.',
    'Revenez lentement en gardant les coudes légèrement fléchis.'
  ], ['Le mouvement vient des épaules, pas des coudes.', 'Gardez le dos droit et les abdos serrés.']],
  pompes: ['Pompes', [
    'Mains au sol un peu plus larges que les épaules, corps bien droit.',
    'Descendez la poitrine près du sol en fléchissant les coudes.',
    'Poussez pour revenir en haut en gardant le corps gainé.'
  ], ['Trop difficile ? Faites-les sur les genoux ou les mains sur un banc.', 'Ne laissez pas le bassin s\'affaisser.']],
  dips: ['Dips aux barres parallèles', [
    'En appui sur les barres, bras tendus, jambes fléchies.',
    'Descendez en fléchissant les coudes, buste légèrement penché en avant.',
    'Remontez en poussant jusqu\'aux bras tendus.'
  ], ['Arrêtez la descente quand les épaules sont à hauteur des coudes.', 'Évitez cet exercice en cas de douleur à l\'épaule.']],
  pull_over_haltere: ['Pull-over à l\'haltère', [
    'Allongé sur un banc, tenez un haltère à deux mains au-dessus de la poitrine.',
    'Descendez l\'haltère derrière la tête, bras légèrement fléchis.',
    'Ramenez-le au-dessus de la poitrine en gardant les bras fixes.'
  ], ['Descendez seulement jusqu\'où vos épaules le permettent.', 'Gardez le bas du dos en contact avec le banc.']],

  // ── Dos ──
  tractions: ['Tractions', [
    'Suspendez-vous à la barre, mains un peu plus larges que les épaules, paumes vers l\'avant.',
    'Tirez-vous vers le haut jusqu\'au menton au-dessus de la barre.',
    'Redescendez lentement jusqu\'aux bras tendus.'
  ], ['Pas encore assez fort ? Utilisez la machine d\'assistance ou un élastique.', 'Évitez de vous balancer.']],
  tirage_vertical: ['Tirage vertical (poulie haute)', [
    'Assis, cuisses bloquées sous les boudins, saisissez la barre en prise large.',
    'Tirez la barre jusqu\'au haut de la poitrine en serrant les omoplates.',
    'Remontez lentement jusqu\'aux bras tendus.'
  ], ['Tirez avec les coudes, pas avec les mains.', 'Ne tirez jamais la barre derrière la nuque.']],
  tirage_vertical_prise_serree: ['Tirage vertical prise serrée', [
    'Assis, saisissez la poignée triangle, paumes face à face.',
    'Tirez jusqu\'au haut de la poitrine, buste légèrement incliné en arrière.',
    'Remontez lentement en gardant le contrôle.'
  ], ['Gardez la poitrine sortie.', 'Ne tirez pas avec le dos qui se balance.']],
  tirage_horizontal: ['Tirage horizontal (poulie basse)', [
    'Assis, pieds sur les appuis, genoux légèrement fléchis, saisissez la poignée.',
    'Tirez la poignée vers le nombril en serrant les omoplates.',
    'Revenez lentement, bras tendus, sans arrondir le dos.'
  ], ['Le buste reste presque immobile.', 'Gardez le dos droit du début à la fin.']],
  rowing_barre: ['Rowing à la barre', [
    'Debout, genoux fléchis, buste penché à environ 45°, dos droit.',
    'Tirez la barre vers le bas du ventre en serrant les omoplates.',
    'Redescendez lentement jusqu\'aux bras tendus.'
  ], ['Ne jamais arrondir le bas du dos.', 'Commencez léger pour maîtriser la position.']],
  rowing_haltere: ['Rowing à un bras à l\'haltère', [
    'Un genou et une main sur le banc, dos plat, haltère dans l\'autre main.',
    'Tirez l\'haltère vers la hanche, coude près du corps.',
    'Redescendez lentement jusqu\'au bras tendu.'
  ], ['Ne tournez pas le buste pour monter la charge.', 'Gardez le regard vers le sol, nuque alignée.']],
  rowing_machine: ['Rowing à la machine', [
    'Réglez le siège, poitrine contre l\'appui, saisissez les poignées.',
    'Tirez les poignées vers vous en serrant les omoplates.',
    'Revenez lentement jusqu\'aux bras tendus.'
  ], ['Gardez la poitrine collée à l\'appui.', 'Épaules basses pendant tout le mouvement.']],
  rowing_inverse: ['Rowing inversé (traction horizontale)', [
    'Sous une barre basse, saisissez-la, corps droit, talons au sol.',
    'Tirez la poitrine vers la barre en serrant les omoplates.',
    'Redescendez lentement en gardant le corps gainé.'
  ], ['Plus les pieds sont proches, plus c\'est facile.', 'Ne laissez pas les hanches tomber.']],
  tirage_bras_tendus: ['Tirage bras tendus à la poulie', [
    'Debout face à la poulie haute, saisissez la barre bras presque tendus.',
    'Ramenez la barre vers les cuisses en gardant les bras tendus.',
    'Remontez lentement jusqu\'à hauteur des yeux.'
  ], ['Coudes légèrement fléchis mais fixes.', 'Buste légèrement penché, abdos serrés.']],
  souleve_de_terre: ['Soulevé de terre', [
    'Pieds largeur de hanches sous la barre, saisissez-la juste à l\'extérieur des jambes.',
    'Dos droit, poitrine sortie, poussez dans le sol pour vous redresser.',
    'Redescendez la barre près des jambes en poussant les hanches en arrière.'
  ], ['Exercice technique : apprenez-le avec un coach, charge légère.', 'Le dos ne doit jamais s\'arrondir.']],
  hyperextensions: ['Extensions lombaires (banc à 45°)', [
    'Hanches sur l\'appui, pieds bloqués, bras croisés sur la poitrine.',
    'Descendez le buste en gardant le dos droit.',
    'Remontez jusqu\'à l\'alignement du corps, sans dépasser.'
  ], ['Ne cambrez pas exagérément en haut.', 'Mouvement lent et contrôlé.']],
  shrugs_halteres: ['Haussements d\'épaules aux haltères', [
    'Debout, un haltère dans chaque main, bras le long du corps.',
    'Montez les épaules vers les oreilles le plus haut possible.',
    'Tenez une seconde puis redescendez lentement.'
  ], ['Ne faites pas rouler les épaules.', 'Gardez les bras tendus.']],
  face_pull: ['Face pull à la poulie', [
    'Poulie à hauteur du visage, corde en main, pouces vers vous.',
    'Tirez la corde vers le visage en écartant les mains.',
    'Revenez lentement jusqu\'aux bras tendus.'
  ], ['Coudes hauts, à hauteur des épaules.', 'Très utile pour la posture et la santé des épaules.']],

  // ── Épaules ──
  developpe_militaire_barre: ['Développé militaire à la barre', [
    'Debout, barre sur le haut de la poitrine, mains un peu plus larges que les épaules.',
    'Poussez la barre au-dessus de la tête jusqu\'aux bras tendus.',
    'Redescendez lentement sur le haut de la poitrine.'
  ], ['Serrez les fessiers et les abdos pour ne pas cambrer.', 'Passez la tête légèrement en arrière quand la barre passe.']],
  developpe_epaules_halteres: ['Développé épaules aux haltères', [
    'Assis, dos contre le dossier, haltères à hauteur des épaules.',
    'Poussez les haltères au-dessus de la tête.',
    'Redescendez lentement à hauteur des oreilles.'
  ], ['Ne cambrez pas le bas du dos.', 'Gardez les poignets au-dessus des coudes.']],
  developpe_epaules_machine: ['Développé épaules à la machine', [
    'Réglez le siège pour avoir les poignées à hauteur des épaules.',
    'Poussez vers le haut jusqu\'aux bras presque tendus.',
    'Redescendez lentement sans poser la charge.'
  ], ['Dos collé au dossier.', 'Bon choix pour débuter en sécurité.']],
  developpe_arnold: ['Développé Arnold', [
    'Assis, haltères devant le visage, paumes vers vous.',
    'Poussez vers le haut en tournant les paumes vers l\'avant.',
    'Redescendez en faisant la rotation inverse.'
  ], ['Rotation fluide, sans à-coups.', 'Prenez plus léger qu\'au développé classique.']],
  elevations_laterales: ['Élévations latérales aux haltères', [
    'Debout, un haltère dans chaque main le long du corps.',
    'Montez les bras sur les côtés jusqu\'à hauteur des épaules.',
    'Redescendez lentement.'
  ], ['Coudes légèrement fléchis, pas plus haut que les épaules.', 'Pas d\'élan : prenez léger.']],
  elevations_laterales_poulie: ['Élévation latérale à la poulie', [
    'De profil à la poulie basse, saisissez la poignée avec la main la plus éloignée.',
    'Montez le bras sur le côté jusqu\'à hauteur d\'épaule.',
    'Redescendez lentement en gardant la tension.'
  ], ['Buste immobile.', 'La poulie garde le muscle sous tension tout le long.']],
  elevations_frontales: ['Élévations frontales', [
    'Debout, haltères devant les cuisses.',
    'Montez un bras ou les deux devant vous jusqu\'à hauteur des yeux.',
    'Redescendez lentement.'
  ], ['Ne vous penchez pas en arrière.', 'Charge légère et contrôlée.']],
  oiseau_halteres: ['Oiseau aux haltères', [
    'Buste penché en avant, dos droit, haltères sous la poitrine.',
    'Écartez les bras sur les côtés, coudes légèrement fléchis.',
    'Serrez les omoplates en haut puis redescendez lentement.'
  ], ['Gardez la nuque dans l\'alignement du dos.', 'Travaille l\'arrière des épaules, souvent négligé.']],
  reverse_pec_deck: ['Oiseau à la machine (reverse pec deck)', [
    'Assis face au dossier, saisissez les poignées bras tendus.',
    'Écartez les bras vers l\'arrière en serrant les omoplates.',
    'Revenez lentement.'
  ], ['Poitrine contre l\'appui.', 'Épaules basses.']],

  // ── Bras ──
  curl_barre: ['Curl à la barre', [
    'Debout, barre en main, paumes vers l\'avant, bras tendus.',
    'Fléchissez les coudes pour monter la barre vers les épaules.',
    'Redescendez lentement jusqu\'aux bras tendus.'
  ], ['Coudes collés au corps.', 'Ne balancez pas le buste pour monter la charge.']],
  curl_halteres: ['Curl aux haltères', [
    'Debout ou assis, haltères le long du corps.',
    'Montez les haltères en tournant les paumes vers vous.',
    'Redescendez lentement.'
  ], ['Alternez les bras ou travaillez les deux ensemble.', 'Coudes fixes.']],
  curl_marteau: ['Curl marteau', [
    'Haltères le long du corps, paumes face à face.',
    'Montez les haltères en gardant les paumes face à face.',
    'Redescendez lentement.'
  ], ['Travaille aussi les avant-bras.', 'Gardez les poignets droits.']],
  curl_pupitre: ['Curl au pupitre', [
    'Assis, le dos des bras posé sur le pupitre.',
    'Montez la charge en fléchissant les coudes.',
    'Redescendez lentement sans tendre brutalement les bras.'
  ], ['Le pupitre empêche de tricher : prenez plus léger.', 'Gardez le contrôle en bas du mouvement.']],
  curl_poulie: ['Curl à la poulie basse', [
    'Face à la poulie basse, barre droite en main.',
    'Montez la barre vers les épaules, coudes fixes.',
    'Redescendez lentement en gardant la tension.'
  ], ['Restez droit, abdos serrés.', 'Tension constante tout au long du mouvement.']],
  curl_concentre: ['Curl concentré', [
    'Assis, coude posé contre l\'intérieur de la cuisse.',
    'Montez l\'haltère vers l\'épaule.',
    'Redescendez lentement jusqu\'au bras presque tendu.'
  ], ['Le bras reste immobile contre la cuisse.', 'Serrez le biceps en haut.']],
  extension_triceps_poulie: ['Extension des triceps à la poulie', [
    'Face à la poulie haute, barre ou corde en main, coudes au corps.',
    'Poussez vers le bas jusqu\'aux bras tendus.',
    'Remontez lentement jusqu\'aux avant-bras à l\'horizontale.'
  ], ['Seuls les avant-bras bougent.', 'Ne vous penchez pas trop sur la charge.']],
  barre_au_front: ['Barre au front', [
    'Allongé sur un banc, barre au-dessus de la poitrine, bras tendus.',
    'Fléchissez les coudes pour descendre la barre vers le front.',
    'Tendez les bras pour remonter.'
  ], ['Coudes serrés et pointés vers le plafond.', 'Charge modérée : les coudes sont sollicités.']],
  extension_triceps_nuque: ['Extension des triceps à la nuque', [
    'Assis ou debout, un haltère tenu à deux mains au-dessus de la tête.',
    'Descendez l\'haltère derrière la tête en fléchissant les coudes.',
    'Remontez jusqu\'aux bras tendus.'
  ], ['Coudes proches de la tête.', 'Ne cambrez pas le dos.']],
  kickback_triceps: ['Kickback triceps', [
    'Buste penché, une main sur le banc, haltère dans l\'autre main, coude au corps.',
    'Tendez le bras vers l\'arrière.',
    'Revenez lentement à l\'angle droit.'
  ], ['Le haut du bras reste immobile, parallèle au sol.', 'Charge légère.']],
  dips_banc: ['Dips entre deux bancs', [
    'Mains sur le bord d\'un banc derrière vous, jambes tendues devant.',
    'Descendez en fléchissant les coudes jusqu\'à 90°.',
    'Poussez pour remonter.'
  ], ['Gardez le dos près du banc.', 'Plus facile genoux fléchis.']],
  developpe_prise_serree: ['Développé couché prise serrée', [
    'Allongé sur le banc, mains écartées de la largeur des épaules.',
    'Descendez la barre vers le bas des pectoraux, coudes près du corps.',
    'Poussez vers le haut.'
  ], ['Mains pas trop serrées, pour protéger les poignets.', 'Coudes le long du corps.']],
  curl_poignets: ['Curl des poignets', [
    'Assis, avant-bras posés sur les cuisses, paumes vers le haut.',
    'Montez l\'haltère en fléchissant uniquement le poignet.',
    'Redescendez lentement.'
  ], ['Petits mouvements, charge légère.', 'Faites aussi la version paumes vers le bas.']],

  // ── Jambes ──
  squat_barre: ['Squat à la barre', [
    'Barre sur le haut du dos, pieds largeur d\'épaules, pointes légèrement ouvertes.',
    'Descendez en poussant les hanches en arrière, dos droit.',
    'Descendez au moins jusqu\'aux cuisses parallèles au sol, puis remontez.'
  ], ['Les genoux suivent la direction des pieds.', 'Utilisez les barres de sécurité du rack.']],
  squat_gobelet: ['Squat gobelet', [
    'Debout, un haltère tenu contre la poitrine, pieds largeur d\'épaules.',
    'Descendez entre les jambes, coudes à l\'intérieur des genoux.',
    'Remontez en poussant dans les talons.'
  ], ['Parfait pour apprendre le squat.', 'Gardez la poitrine haute.']],
  squat_poids_corps: ['Squat au poids du corps', [
    'Debout, pieds largeur d\'épaules, bras devant vous.',
    'Descendez comme pour vous asseoir sur une chaise.',
    'Remontez en poussant dans les talons.'
  ], ['Talons au sol tout le temps.', 'Dos droit, regard devant.']],
  presse_cuisses: ['Presse à cuisses', [
    'Assis, dos bien contre le dossier, pieds largeur d\'épaules sur la plateforme.',
    'Déverrouillez et descendez la charge en fléchissant les genoux.',
    'Poussez pour remonter sans verrouiller les genoux.'
  ], ['Le bas du dos ne doit pas décoller du dossier.', 'Pieds plus hauts : plus de fessiers.']],
  hack_squat: ['Hack squat', [
    'Dos contre le dossier, épaules sous les appuis, pieds au milieu de la plateforme.',
    'Descendez en fléchissant les genoux.',
    'Remontez en poussant dans toute la plante des pieds.'
  ], ['Genoux dans l\'axe des pieds.', 'Contrôlez la descente.']],
  fentes_halteres: ['Fentes aux haltères', [
    'Debout, haltères en main, faites un grand pas en avant.',
    'Descendez jusqu\'à ce que le genou arrière frôle le sol.',
    'Poussez sur la jambe avant pour revenir.'
  ], ['Buste droit.', 'Le genou avant ne rentre pas vers l\'intérieur.']],
  fentes_bulgares: ['Fentes bulgares', [
    'Le pied arrière posé sur un banc, l\'autre pied devant.',
    'Descendez en fléchissant la jambe avant.',
    'Remontez en poussant dans le talon avant.'
  ], ['Trouvez la bonne distance avant de charger.', 'Très efficace pour les fessiers.']],
  montees_banc: ['Montées sur banc', [
    'Face à un banc stable, posez un pied entier dessus.',
    'Montez en poussant sur la jambe posée sur le banc.',
    'Redescendez lentement, puis changez de jambe.'
  ], ['Banc stable et pas trop haut.', 'Poussez sur la jambe du haut, pas sur celle du bas.']],
  leg_extension: ['Leg extension', [
    'Assis, chevilles derrière le boudin, genoux alignés avec l\'axe de la machine.',
    'Tendez les jambes.',
    'Redescendez lentement.'
  ], ['Pas d\'élan.', 'Évitez les charges lourdes en cas de douleur au genou.']],
  leg_curl_allonge: ['Leg curl allongé', [
    'Allongé sur le ventre, boudin juste au-dessus des talons.',
    'Fléchissez les jambes pour amener le boudin vers les fesses.',
    'Redescendez lentement.'
  ], ['Hanches collées au banc.', 'Contrôlez la descente.']],
  leg_curl_assis: ['Leg curl assis', [
    'Assis, boudin sous les mollets, cuisses bloquées.',
    'Fléchissez les jambes vers l\'arrière.',
    'Revenez lentement.'
  ], ['Dos contre le dossier.', 'Mouvement complet et lent.']],
  souleve_de_terre_roumain: ['Soulevé de terre roumain', [
    'Debout, barre en main devant les cuisses, genoux légèrement fléchis.',
    'Descendez la barre le long des jambes en poussant les hanches en arrière.',
    'Arrêtez sous les genoux quand l\'arrière des cuisses tire, puis remontez.'
  ], ['Dos toujours droit.', 'La barre reste collée aux jambes.']],
  mollets_debout: ['Mollets debout', [
    'Épaules sous les appuis, avant des pieds sur la marche.',
    'Montez sur la pointe des pieds le plus haut possible.',
    'Redescendez lentement en étirant les mollets.'
  ], ['Amplitude complète.', 'Marquez une pause en haut.']],
  mollets_assis: ['Mollets assis', [
    'Assis, genoux sous l\'appui, avant des pieds sur la marche.',
    'Montez sur la pointe des pieds.',
    'Redescendez lentement.'
  ], ['Mouvement lent.', 'Complète le travail des mollets debout.']],
  adducteurs_machine: ['Adducteurs à la machine', [
    'Assis, jambes écartées contre les appuis.',
    'Serrez les jambes l\'une contre l\'autre.',
    'Revenez lentement.'
  ], ['Dos contre le dossier.', 'Pas d\'à-coups.']],

  // ── Fessiers ──
  hip_thrust: ['Hip thrust', [
    'Haut du dos contre un banc, barre sur les hanches avec une protection.',
    'Poussez les hanches vers le haut jusqu\'à l\'alignement genoux-hanches-épaules.',
    'Serrez les fessiers une seconde, puis redescendez.'
  ], ['Menton rentré, regard devant.', 'Ne cambrez pas en haut.']],
  pont_fessier: ['Pont fessier', [
    'Allongé sur le dos, genoux fléchis, pieds à plat.',
    'Montez les hanches en serrant les fessiers.',
    'Redescendez lentement.'
  ], ['Poussez dans les talons.', 'Parfait pour réveiller les fessiers avant le squat.']],
  abducteurs_machine: ['Abducteurs à la machine', [
    'Assis, jambes serrées contre les appuis.',
    'Écartez les jambes vers l\'extérieur.',
    'Revenez lentement.'
  ], ['Buste légèrement penché : plus de fessiers.', 'Contrôlez le retour.']],
  kickback_fessier_poulie: ['Kickback fessier à la poulie', [
    'Sangle à la cheville, face à la poulie basse, mains sur l\'appareil.',
    'Poussez la jambe vers l\'arrière en serrant le fessier.',
    'Revenez lentement.'
  ], ['Ne cambrez pas le dos.', 'Le mouvement vient de la hanche.']],
  kettlebell_swing: ['Kettlebell swing', [
    'Pieds un peu plus larges que les hanches, kettlebell devant vous.',
    'Passez-la entre les jambes en poussant les hanches en arrière.',
    'Projetez les hanches vers l\'avant pour monter la kettlebell à hauteur de poitrine.'
  ], ['La force vient des hanches, pas des bras.', 'Dos droit tout le temps.']],

  // ── Abdos ──
  crunch: ['Crunch', [
    'Allongé sur le dos, genoux fléchis, mains près des tempes.',
    'Enroulez le haut du dos en décollant les épaules.',
    'Redescendez lentement.'
  ], ['Ne tirez pas sur la nuque.', 'Expirez en montant.']],
  crunch_poulie: ['Crunch à la poulie', [
    'À genoux face à la poulie haute, corde tenue près de la tête.',
    'Enroulez le buste vers le sol en contractant les abdos.',
    'Revenez lentement.'
  ], ['Les hanches restent immobiles.', 'Ce sont les abdos qui tirent, pas les bras.']],
  crunch_bicyclette: ['Crunch bicyclette', [
    'Allongé, mains près des tempes, jambes levées.',
    'Amenez un coude vers le genou opposé en tendant l\'autre jambe.',
    'Alternez de chaque côté.'
  ], ['Mouvement lent et contrôlé.', 'Bas du dos au sol.']],
  gainage: ['Gainage (planche)', [
    'En appui sur les avant-bras et les pointes de pieds.',
    'Corps aligné de la tête aux talons, abdos et fessiers serrés.',
    'Tenez la position en respirant normalement.'
  ], ['Ne laissez pas le bassin tomber ou monter.', 'Débutant : appui sur les genoux.']],
  gainage_lateral: ['Gainage latéral', [
    'Sur le côté, en appui sur un avant-bras, jambes tendues.',
    'Montez le bassin pour aligner le corps.',
    'Tenez, puis changez de côté.'
  ], ['Coude sous l\'épaule.', 'Bassin bien haut.']],
  releve_jambes_allonge: ['Relevé de jambes allongé', [
    'Allongé sur le dos, mains sous les fesses, jambes tendues.',
    'Montez les jambes à la verticale.',
    'Redescendez lentement sans toucher le sol.'
  ], ['Bas du dos plaqué au sol.', 'Genoux fléchis pour faciliter.']],
  releve_jambes_suspendu: ['Relevé de jambes suspendu', [
    'Suspendu à une barre ou sur la chaise romaine, bras tendus.',
    'Montez les genoux vers la poitrine.',
    'Redescendez lentement sans se balancer.'
  ], ['Enroulez le bassin en haut.', 'Pas d\'élan.']],
  russian_twist: ['Russian twist', [
    'Assis, buste incliné en arrière, pieds au sol ou levés.',
    'Tournez le buste d\'un côté puis de l\'autre.',
    'Gardez le dos droit.'
  ], ['Ajoutez un poids pour plus de difficulté.', 'Le mouvement vient du buste, pas des bras.']],
  mountain_climbers: ['Mountain climbers', [
    'En position de pompe, bras tendus.',
    'Ramenez un genou vers la poitrine, puis l\'autre, rapidement.',
    'Gardez le dos plat.'
  ], ['Hanches basses.', 'Commencez lentement puis accélérez.']],
  roue_abdominale: ['Roue abdominale', [
    'À genoux, mains sur la roue sous les épaules.',
    'Roulez vers l\'avant en gardant le dos droit.',
    'Revenez en contractant les abdos.'
  ], ['N\'allez pas plus loin que ce que vous contrôlez.', 'Ne creusez jamais le dos.']],
  dead_bug: ['Dead bug', [
    'Allongé sur le dos, bras vers le plafond, genoux à 90°.',
    'Tendez un bras derrière la tête et la jambe opposée.',
    'Revenez puis changez de côté.'
  ], ['Bas du dos collé au sol.', 'Lent et contrôlé.']],

  // ── Cardio ──
  tapis_course: ['Tapis de course', [
    'Commencez par 3 à 5 minutes de marche pour vous échauffer.',
    'Augmentez la vitesse jusqu\'à un rythme qui vous essouffle légèrement.',
    'Terminez par quelques minutes de marche.'
  ], ['Ne vous tenez pas aux barres en courant.', 'Attachez la clé de sécurité.']],
  marche_inclinee: ['Marche inclinée sur tapis', [
    'Réglez une inclinaison de 8 à 12 %.',
    'Marchez à vitesse modérée, sans vous tenir.',
    'Gardez le buste droit.'
  ], ['Très efficace et doux pour les articulations.', 'Augmentez l\'inclinaison progressivement.']],
  velo: ['Vélo', [
    'Réglez la selle : jambe presque tendue en bas du coup de pédale.',
    'Pédalez à un rythme régulier.',
    'Variez la résistance pour faire des intervalles.'
  ], ['Dos droit.', 'Idéal en cas de surpoids ou de douleurs aux genoux.']],
  rameur: ['Rameur', [
    'Pieds sanglés, saisissez la poignée, genoux fléchis.',
    'Poussez avec les jambes, puis tirez la poignée vers le bas de la poitrine.',
    'Revenez dans l\'ordre inverse : bras, buste, jambes.'
  ], ['La puissance vient surtout des jambes.', 'Dos droit.']],
  elliptique: ['Vélo elliptique', [
    'Montez sur les pédales, saisissez les poignées.',
    'Pédalez en poussant et tirant avec les bras.',
    'Ajustez la résistance pour rester légèrement essoufflé.'
  ], ['Sans impact pour les articulations.', 'Restez droit.']],
  stepper: ['Stepper (escalier)', [
    'Montez sur la machine, tenez légèrement les poignées.',
    'Montez les marches à rythme régulier.',
    'Gardez le buste droit.'
  ], ['Ne vous appuyez pas de tout votre poids sur les mains.', 'Excellent pour les fessiers.']],
  corde_a_sauter: ['Corde à sauter', [
    'Coudes près du corps, la corde tourne avec les poignets.',
    'Sautez sur l\'avant des pieds, petits sauts.',
    'Gardez un rythme régulier.'
  ], ['Atterrissez en douceur.', 'Faites des pauses si besoin.']],
  jumping_jacks: ['Jumping jacks', [
    'Debout, bras le long du corps.',
    'Sautez en écartant les jambes et en levant les bras.',
    'Revenez à la position de départ et recommencez.'
  ], ['Bon échauffement.', 'Atterrissez sur l\'avant des pieds.']],
  burpees: ['Burpees', [
    'Accroupissez-vous, mains au sol.',
    'Lancez les pieds en arrière en position de pompe, puis ramenez-les.',
    'Remontez en sautant, bras en l\'air.'
  ], ['Sans saut ni pompe pour débuter.', 'Gardez le dos plat au sol.']],

  // ── Mobilité ──
  etirement_ischios: ['Étirement des ischio-jambiers', [
    'Assis, une jambe tendue, l\'autre pliée.',
    'Penchez le buste vers la jambe tendue, dos droit.',
    'Tenez sans à-coups, puis changez de jambe.'
  ], ['Pas de douleur, seulement une tension.', 'Respirez lentement.']],
  etirement_quadriceps: ['Étirement des quadriceps', [
    'Debout, attrapez une cheville derrière vous.',
    'Ramenez le talon vers la fesse, genoux serrés.',
    'Tenez, puis changez de jambe.'
  ], ['Tenez-vous à un mur pour l\'équilibre.', 'Bassin légèrement basculé vers l\'avant.']],
  etirement_flechisseurs: ['Étirement des fléchisseurs de hanche', [
    'Un genou au sol, l\'autre pied devant.',
    'Avancez doucement le bassin.',
    'Tenez, puis changez de côté.'
  ], ['Serrez le fessier de la jambe au sol.', 'Utile si vous restez longtemps assis.']],
  etirement_fessiers: ['Étirement des fessiers', [
    'Allongé sur le dos, croisez une cheville sur le genou opposé.',
    'Tirez la cuisse vers vous.',
    'Tenez, puis changez de côté.'
  ], ['Tête et épaules relâchées au sol.', 'Respirez profondément.']],
  etirement_mollets: ['Étirement des mollets', [
    'Face à un mur, une jambe tendue derrière, talon au sol.',
    'Avancez le bassin vers le mur.',
    'Tenez, puis changez de jambe.'
  ], ['Pied arrière droit, pointé vers le mur.', 'Talon bien au sol.']],
  etirement_pectoraux: ['Étirement des pectoraux', [
    'Avant-bras contre un montant de porte, coude à hauteur d\'épaule.',
    'Avancez doucement le buste.',
    'Tenez, puis changez de côté.'
  ], ['Pas de douleur à l\'épaule.', 'Respirez calmement.']],
  etirement_epaules: ['Étirement des épaules', [
    'Passez un bras tendu devant la poitrine.',
    'Avec l\'autre main, rapprochez-le doucement de vous.',
    'Tenez, puis changez de bras.'
  ], ['Épaules basses.', 'Sans forcer.']],
  chat_vache: ['Chat-vache', [
    'À quatre pattes, mains sous les épaules, genoux sous les hanches.',
    'Arrondissez le dos en expirant, puis creusez-le en inspirant.',
    'Enchaînez lentement.'
  ], ['Mouvement doux, sans forcer.', 'Excellent pour le bas du dos.']],
  posture_enfant: ['Posture de l\'enfant', [
    'À genoux, asseyez-vous sur les talons.',
    'Allongez le buste vers l\'avant, bras tendus au sol.',
    'Relâchez et respirez profondément.'
  ], ['Écartez les genoux si c\'est plus confortable.', 'Idéal en fin de séance.']]
};

export default fr;
