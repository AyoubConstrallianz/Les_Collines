// Exercise texts in English: [name, steps, key points]
import type { Textes } from '../catalogue';

const en: Textes = {
  // ── Chest ──
  developpe_couche_barre: ['Barbell bench press', [
    'Lie on the bench with your eyes under the bar, feet flat on the floor.',
    'Grip the bar slightly wider than your shoulders, shoulder blades squeezed.',
    'Lower the bar slowly to your lower chest.',
    'Press the bar back up without slamming your elbows into lockout.'
  ], ['Keep your glutes on the bench and a slight arch in your back.', 'Ask for a spotter on heavy sets.']],
  developpe_couche_halteres: ['Dumbbell bench press', [
    'Lie on the bench with a dumbbell in each hand at chest level.',
    'Press the dumbbells up, bringing them slightly together.',
    'Lower slowly until you feel a stretch in your chest.'
  ], ['Elbows at about 45° from your body, not flared out.', 'Control the descent: it matters as much as the press.']],
  developpe_incline_barre: ['Incline barbell press', [
    'Set the bench between 30 and 45°, lie with your eyes under the bar.',
    'Grip the bar slightly wider than your shoulders.',
    'Lower it to your upper chest, then press it back up.'
  ], ['Too steep an incline mostly works the shoulders.', 'Keep your shoulder blades squeezed throughout.']],
  developpe_incline_halteres: ['Incline dumbbell press', [
    'Bench at 30–45°, a dumbbell in each hand against your chest.',
    'Press up until your arms are almost straight.',
    'Lower slowly to the sides of your upper chest.'
  ], ['Keep your wrists straight, in line with your forearms.', 'Don\'t let the dumbbells clash at the top.']],
  developpe_machine: ['Seated chest press machine', [
    'Adjust the seat so the handles are level with your mid-chest.',
    'Back against the pad, push the handles forward.',
    'Return slowly without letting the weights touch.'
  ], ['Great for beginners: the movement is guided.', 'Keep your shoulders against the pad.']],
  developpe_incline_machine: ['Incline chest press machine', [
    'Adjust the seat so the handles are level with your upper chest.',
    'Push up and forward as you breathe out.',
    'Return slowly to a light stretch.'
  ], ['Keep your head and back against the pad.', 'Smooth, controlled movement.']],
  ecarte_halteres: ['Dumbbell fly', [
    'Lie on a flat bench, dumbbells above your chest, palms facing each other.',
    'Open your arms in a wide arc, elbows slightly bent.',
    'Lower until you feel a stretch, then close by squeezing your chest.'
  ], ['Keep the same elbow bend from start to finish.', 'Use light weights: the shoulder is exposed.']],
  pec_deck: ['Pec deck (butterfly)', [
    'Adjust the seat so the handles are at chest height.',
    'Back against the pad, bring your arms together in front of you.',
    'Squeeze for a second, then return slowly.'
  ], ['Don\'t let your arms travel too far back.', 'Shoulders down, away from your ears.']],
  ecarte_poulie: ['Cable crossover', [
    'Pulleys set high, a handle in each hand, one foot in front of the other.',
    'Leaning slightly forward, bring your hands together in front of your lower chest.',
    'Return slowly, keeping your elbows slightly bent.'
  ], ['The movement comes from the shoulders, not the elbows.', 'Keep your back straight and your core tight.']],
  pompes: ['Push-ups', [
    'Hands on the floor slightly wider than your shoulders, body straight.',
    'Lower your chest close to the floor by bending your elbows.',
    'Push back up while keeping your body braced.'
  ], ['Too hard? Do them on your knees or with your hands on a bench.', 'Don\'t let your hips sag.']],
  dips: ['Parallel bar dips', [
    'Support yourself on the bars, arms straight, knees bent.',
    'Lower yourself by bending your elbows, leaning slightly forward.',
    'Push back up until your arms are straight.'
  ], ['Stop when your shoulders are level with your elbows.', 'Avoid this exercise if your shoulder hurts.']],
  pull_over_haltere: ['Dumbbell pullover', [
    'Lying on a bench, hold one dumbbell with both hands above your chest.',
    'Lower it behind your head, arms slightly bent.',
    'Bring it back over your chest, keeping your arms fixed.'
  ], ['Only go as far as your shoulders allow.', 'Keep your lower back on the bench.']],

  // ── Back ──
  tractions: ['Pull-ups', [
    'Hang from the bar, hands slightly wider than your shoulders, palms forward.',
    'Pull yourself up until your chin is above the bar.',
    'Lower slowly until your arms are straight.'
  ], ['Not strong enough yet? Use the assisted machine or a band.', 'Avoid swinging.']],
  tirage_vertical: ['Lat pulldown', [
    'Seated, thighs locked under the pads, grip the bar wide.',
    'Pull the bar to your upper chest, squeezing your shoulder blades.',
    'Let it rise slowly until your arms are straight.'
  ], ['Pull with your elbows, not your hands.', 'Never pull the bar behind your neck.']],
  tirage_vertical_prise_serree: ['Close-grip lat pulldown', [
    'Seated, grab the V-handle, palms facing each other.',
    'Pull to your upper chest, leaning slightly back.',
    'Let it rise slowly, staying in control.'
  ], ['Keep your chest up.', 'Don\'t rock your body to pull.']],
  tirage_horizontal: ['Seated cable row', [
    'Seated, feet on the plates, knees slightly bent, grab the handle.',
    'Pull the handle to your belly button, squeezing your shoulder blades.',
    'Return slowly with straight arms, without rounding your back.'
  ], ['Your torso stays almost still.', 'Back straight from start to finish.']],
  rowing_barre: ['Barbell row', [
    'Standing, knees bent, torso leaning about 45°, back flat.',
    'Pull the bar to your lower belly, squeezing your shoulder blades.',
    'Lower slowly until your arms are straight.'
  ], ['Never round your lower back.', 'Start light to master the position.']],
  rowing_haltere: ['One-arm dumbbell row', [
    'One knee and one hand on the bench, back flat, dumbbell in the other hand.',
    'Pull the dumbbell to your hip, elbow close to your body.',
    'Lower slowly until your arm is straight.'
  ], ['Don\'t twist your torso to lift the weight.', 'Look at the floor, neck in line.']],
  rowing_machine: ['Machine row', [
    'Adjust the seat, chest against the pad, grab the handles.',
    'Pull the handles towards you, squeezing your shoulder blades.',
    'Return slowly until your arms are straight.'
  ], ['Keep your chest on the pad.', 'Shoulders down throughout.']],
  rowing_inverse: ['Inverted row', [
    'Under a low bar, grab it, body straight, heels on the floor.',
    'Pull your chest to the bar, squeezing your shoulder blades.',
    'Lower slowly while keeping your body braced.'
  ], ['The closer your feet, the easier it is.', 'Don\'t let your hips drop.']],
  tirage_bras_tendus: ['Straight-arm cable pulldown', [
    'Facing the high pulley, grab the bar with almost straight arms.',
    'Bring the bar down to your thighs, keeping your arms straight.',
    'Let it rise slowly to eye level.'
  ], ['Elbows slightly bent but fixed.', 'Lean slightly forward, core tight.']],
  souleve_de_terre: ['Deadlift', [
    'Feet hip-width under the bar, grip it just outside your legs.',
    'Back flat, chest up, push through the floor to stand up.',
    'Lower the bar close to your legs by pushing your hips back.'
  ], ['A technical lift: learn it with a coach, with a light weight.', 'Your back must never round.']],
  hyperextensions: ['Back extension (45° bench)', [
    'Hips on the pad, feet locked, arms crossed on your chest.',
    'Lower your torso, keeping your back straight.',
    'Rise until your body is aligned, no further.'
  ], ['Don\'t over-arch at the top.', 'Slow, controlled movement.']],
  shrugs_halteres: ['Dumbbell shrugs', [
    'Standing, a dumbbell in each hand, arms by your sides.',
    'Raise your shoulders towards your ears as high as you can.',
    'Hold for a second, then lower slowly.'
  ], ['Don\'t roll your shoulders.', 'Keep your arms straight.']],
  face_pull: ['Cable face pull', [
    'Pulley at face height, rope in hand, thumbs towards you.',
    'Pull the rope towards your face, spreading your hands apart.',
    'Return slowly until your arms are straight.'
  ], ['Elbows high, level with your shoulders.', 'Great for posture and shoulder health.']],

  // ── Shoulders ──
  developpe_militaire_barre: ['Barbell overhead press', [
    'Standing, bar on your upper chest, hands slightly wider than your shoulders.',
    'Press the bar overhead until your arms are straight.',
    'Lower it slowly back to your upper chest.'
  ], ['Squeeze your glutes and abs so you don\'t arch.', 'Move your head slightly back as the bar passes.']],
  developpe_epaules_halteres: ['Dumbbell shoulder press', [
    'Seated, back against the pad, dumbbells at shoulder height.',
    'Press the dumbbells overhead.',
    'Lower slowly to ear level.'
  ], ['Don\'t arch your lower back.', 'Keep your wrists above your elbows.']],
  developpe_epaules_machine: ['Machine shoulder press', [
    'Adjust the seat so the handles are at shoulder height.',
    'Press up until your arms are almost straight.',
    'Lower slowly without resting the weight.'
  ], ['Back against the pad.', 'A safe choice for beginners.']],
  developpe_arnold: ['Arnold press', [
    'Seated, dumbbells in front of your face, palms towards you.',
    'Press up while turning your palms forward.',
    'Lower with the opposite rotation.'
  ], ['Smooth rotation, no jerking.', 'Go lighter than on the regular press.']],
  elevations_laterales: ['Dumbbell lateral raise', [
    'Standing, a dumbbell in each hand by your sides.',
    'Raise your arms out to the sides to shoulder height.',
    'Lower slowly.'
  ], ['Elbows slightly bent, no higher than your shoulders.', 'No momentum: go light.']],
  elevations_laterales_poulie: ['Cable lateral raise', [
    'Side-on to the low pulley, grab the handle with your far hand.',
    'Raise your arm out to the side to shoulder height.',
    'Lower slowly, keeping tension.'
  ], ['Keep your torso still.', 'The cable keeps the muscle under tension all the way.']],
  elevations_frontales: ['Front raise', [
    'Standing, dumbbells in front of your thighs.',
    'Raise one or both arms in front of you to eye level.',
    'Lower slowly.'
  ], ['Don\'t lean back.', 'Light, controlled weight.']],
  oiseau_halteres: ['Dumbbell rear delt fly', [
    'Torso bent forward, back flat, dumbbells under your chest.',
    'Raise your arms out to the sides, elbows slightly bent.',
    'Squeeze your shoulder blades at the top, then lower slowly.'
  ], ['Keep your neck in line with your back.', 'Works the often-neglected rear shoulders.']],
  reverse_pec_deck: ['Reverse pec deck', [
    'Seated facing the pad, grab the handles with straight arms.',
    'Open your arms backwards, squeezing your shoulder blades.',
    'Return slowly.'
  ], ['Chest against the pad.', 'Shoulders down.']],

  // ── Arms ──
  curl_barre: ['Barbell curl', [
    'Standing, bar in hand, palms forward, arms straight.',
    'Bend your elbows to raise the bar to your shoulders.',
    'Lower slowly until your arms are straight.'
  ], ['Elbows tight to your body.', 'Don\'t swing your torso to lift the weight.']],
  curl_halteres: ['Dumbbell curl', [
    'Standing or seated, dumbbells by your sides.',
    'Curl the dumbbells up, turning your palms towards you.',
    'Lower slowly.'
  ], ['Alternate arms or work both together.', 'Elbows fixed.']],
  curl_marteau: ['Hammer curl', [
    'Dumbbells by your sides, palms facing each other.',
    'Curl the dumbbells up, keeping your palms facing each other.',
    'Lower slowly.'
  ], ['Also works the forearms.', 'Keep your wrists straight.']],
  curl_pupitre: ['Preacher curl', [
    'Seated, the backs of your arms resting on the pad.',
    'Curl the weight up by bending your elbows.',
    'Lower slowly without snapping your arms straight.'
  ], ['The pad stops you cheating: go lighter.', 'Stay in control at the bottom.']],
  curl_poulie: ['Cable curl', [
    'Facing the low pulley, straight bar in hand.',
    'Curl the bar to your shoulders, elbows fixed.',
    'Lower slowly, keeping tension.'
  ], ['Stand tall, core tight.', 'Constant tension throughout.']],
  curl_concentre: ['Concentration curl', [
    'Seated, elbow against the inside of your thigh.',
    'Curl the dumbbell to your shoulder.',
    'Lower slowly until your arm is almost straight.'
  ], ['Your arm stays still against your thigh.', 'Squeeze your biceps at the top.']],
  extension_triceps_poulie: ['Triceps pushdown', [
    'Facing the high pulley, bar or rope in hand, elbows at your sides.',
    'Push down until your arms are straight.',
    'Let it rise slowly until your forearms are horizontal.'
  ], ['Only your forearms move.', 'Don\'t lean too far over the weight.']],
  barre_au_front: ['Skull crusher', [
    'Lying on a bench, bar above your chest, arms straight.',
    'Bend your elbows to lower the bar towards your forehead.',
    'Straighten your arms to press back up.'
  ], ['Elbows tucked in and pointing at the ceiling.', 'Moderate weight: the elbows take strain.']],
  extension_triceps_nuque: ['Overhead triceps extension', [
    'Seated or standing, hold one dumbbell with both hands overhead.',
    'Lower it behind your head by bending your elbows.',
    'Press back up until your arms are straight.'
  ], ['Elbows close to your head.', 'Don\'t arch your back.']],
  kickback_triceps: ['Triceps kickback', [
    'Leaning forward, one hand on the bench, dumbbell in the other, elbow at your side.',
    'Straighten your arm backwards.',
    'Return slowly to a right angle.'
  ], ['Your upper arm stays still, parallel to the floor.', 'Light weight.']],
  dips_banc: ['Bench dips', [
    'Hands on the edge of a bench behind you, legs straight in front.',
    'Lower yourself by bending your elbows to 90°.',
    'Push back up.'
  ], ['Keep your back close to the bench.', 'Easier with your knees bent.']],
  developpe_prise_serree: ['Close-grip bench press', [
    'Lying on the bench, hands shoulder-width apart.',
    'Lower the bar to your lower chest, elbows close to your body.',
    'Press back up.'
  ], ['Hands not too close, to protect your wrists.', 'Elbows along your body.']],
  curl_poignets: ['Wrist curl', [
    'Seated, forearms on your thighs, palms up.',
    'Raise the dumbbell by bending only your wrist.',
    'Lower slowly.'
  ], ['Small movements, light weight.', 'Also do the palms-down version.']],

  // ── Legs ──
  squat_barre: ['Barbell squat', [
    'Bar on your upper back, feet shoulder-width, toes slightly out.',
    'Sit down by pushing your hips back, back straight.',
    'Go down at least until your thighs are parallel to the floor, then stand up.'
  ], ['Knees follow the direction of your feet.', 'Use the rack safety bars.']],
  squat_gobelet: ['Goblet squat', [
    'Standing, a dumbbell held against your chest, feet shoulder-width.',
    'Squat down between your legs, elbows inside your knees.',
    'Stand up by pushing through your heels.'
  ], ['Perfect for learning the squat.', 'Keep your chest up.']],
  squat_poids_corps: ['Bodyweight squat', [
    'Standing, feet shoulder-width, arms in front of you.',
    'Squat down as if sitting on a chair.',
    'Stand up by pushing through your heels.'
  ], ['Heels on the floor at all times.', 'Back straight, eyes forward.']],
  presse_cuisses: ['Leg press', [
    'Seated, back flat against the pad, feet shoulder-width on the platform.',
    'Release the safety and lower the weight by bending your knees.',
    'Push back up without locking your knees.'
  ], ['Your lower back must not lift off the pad.', 'Feet higher: more glutes.']],
  hack_squat: ['Hack squat', [
    'Back against the pad, shoulders under the pads, feet mid-platform.',
    'Lower yourself by bending your knees.',
    'Push back up through your whole foot.'
  ], ['Knees in line with your feet.', 'Control the descent.']],
  fentes_halteres: ['Dumbbell lunges', [
    'Standing, dumbbells in hand, take a big step forward.',
    'Lower until your back knee almost touches the floor.',
    'Push through your front leg to come back.'
  ], ['Torso upright.', 'Don\'t let your front knee cave in.']],
  fentes_bulgares: ['Bulgarian split squat', [
    'Back foot resting on a bench, the other foot in front.',
    'Lower yourself by bending your front leg.',
    'Rise by pushing through your front heel.'
  ], ['Find the right distance before adding weight.', 'Very effective for the glutes.']],
  montees_banc: ['Step-ups', [
    'Facing a stable bench, place one whole foot on it.',
    'Step up by pushing through the leg on the bench.',
    'Step down slowly, then switch legs.'
  ], ['Stable bench, not too high.', 'Push with the top leg, not the bottom one.']],
  leg_extension: ['Leg extension', [
    'Seated, ankles behind the pad, knees in line with the machine\'s pivot.',
    'Straighten your legs.',
    'Lower slowly.'
  ], ['No momentum.', 'Avoid heavy weights if your knee hurts.']],
  leg_curl_allonge: ['Lying leg curl', [
    'Lying face down, pad just above your heels.',
    'Bend your legs to bring the pad towards your glutes.',
    'Lower slowly.'
  ], ['Hips flat on the bench.', 'Control the way down.']],
  leg_curl_assis: ['Seated leg curl', [
    'Seated, pad under your calves, thighs locked.',
    'Bend your legs backwards.',
    'Return slowly.'
  ], ['Back against the pad.', 'Full, slow movement.']],
  souleve_de_terre_roumain: ['Romanian deadlift', [
    'Standing, bar in front of your thighs, knees slightly bent.',
    'Slide the bar down your legs by pushing your hips back.',
    'Stop below the knees when your hamstrings pull, then stand up.'
  ], ['Back always flat.', 'Keep the bar against your legs.']],
  mollets_debout: ['Standing calf raise', [
    'Shoulders under the pads, balls of your feet on the step.',
    'Rise onto your toes as high as you can.',
    'Lower slowly, stretching your calves.'
  ], ['Full range of motion.', 'Pause at the top.']],
  mollets_assis: ['Seated calf raise', [
    'Seated, knees under the pad, balls of your feet on the step.',
    'Rise onto your toes.',
    'Lower slowly.'
  ], ['Slow movement.', 'Complements standing calf raises.']],
  adducteurs_machine: ['Hip adductor machine', [
    'Seated, legs apart against the pads.',
    'Squeeze your legs together.',
    'Return slowly.'
  ], ['Back against the pad.', 'No jerking.']],

  // ── Glutes ──
  hip_thrust: ['Hip thrust', [
    'Upper back against a bench, bar across your hips with padding.',
    'Drive your hips up until knees, hips and shoulders line up.',
    'Squeeze your glutes for a second, then lower.'
  ], ['Chin tucked, eyes forward.', 'Don\'t arch at the top.']],
  pont_fessier: ['Glute bridge', [
    'Lying on your back, knees bent, feet flat.',
    'Raise your hips by squeezing your glutes.',
    'Lower slowly.'
  ], ['Push through your heels.', 'Perfect for waking up the glutes before squats.']],
  abducteurs_machine: ['Hip abductor machine', [
    'Seated, legs together against the pads.',
    'Push your legs outwards.',
    'Return slowly.'
  ], ['Lean slightly forward for more glutes.', 'Control the return.']],
  kickback_fessier_poulie: ['Cable glute kickback', [
    'Strap on your ankle, facing the low pulley, hands on the machine.',
    'Push your leg back, squeezing your glute.',
    'Return slowly.'
  ], ['Don\'t arch your back.', 'The movement comes from the hip.']],
  kettlebell_swing: ['Kettlebell swing', [
    'Feet slightly wider than your hips, kettlebell in front of you.',
    'Hike it between your legs by pushing your hips back.',
    'Snap your hips forward to swing it to chest height.'
  ], ['The power comes from the hips, not the arms.', 'Back flat at all times.']],

  // ── Abs ──
  crunch: ['Crunch', [
    'Lying on your back, knees bent, hands by your temples.',
    'Curl your upper back, lifting your shoulders.',
    'Lower slowly.'
  ], ['Don\'t pull on your neck.', 'Breathe out as you come up.']],
  crunch_poulie: ['Cable crunch', [
    'Kneeling facing the high pulley, rope held by your head.',
    'Curl your torso towards the floor, contracting your abs.',
    'Return slowly.'
  ], ['Your hips stay still.', 'Your abs pull, not your arms.']],
  crunch_bicyclette: ['Bicycle crunch', [
    'Lying down, hands by your temples, legs raised.',
    'Bring one elbow towards the opposite knee while extending the other leg.',
    'Alternate sides.'
  ], ['Slow and controlled.', 'Lower back on the floor.']],
  gainage: ['Plank', [
    'Rest on your forearms and toes.',
    'Body in line from head to heels, abs and glutes tight.',
    'Hold the position, breathing normally.'
  ], ['Don\'t let your hips drop or rise.', 'Beginners: rest on your knees.']],
  gainage_lateral: ['Side plank', [
    'On your side, resting on one forearm, legs straight.',
    'Lift your hips to align your body.',
    'Hold, then switch sides.'
  ], ['Elbow under your shoulder.', 'Hips high.']],
  releve_jambes_allonge: ['Lying leg raise', [
    'Lying on your back, hands under your glutes, legs straight.',
    'Raise your legs to vertical.',
    'Lower slowly without touching the floor.'
  ], ['Lower back pressed to the floor.', 'Bend your knees to make it easier.']],
  releve_jambes_suspendu: ['Hanging knee raise', [
    'Hanging from a bar or on the captain\'s chair, arms straight.',
    'Bring your knees up to your chest.',
    'Lower slowly without swinging.'
  ], ['Curl your pelvis at the top.', 'No momentum.']],
  russian_twist: ['Russian twist', [
    'Seated, torso leaning back, feet on the floor or raised.',
    'Rotate your torso to one side, then the other.',
    'Keep your back straight.'
  ], ['Add a weight to make it harder.', 'The movement comes from your torso, not your arms.']],
  mountain_climbers: ['Mountain climbers', [
    'In a push-up position, arms straight.',
    'Bring one knee to your chest, then the other, quickly.',
    'Keep your back flat.'
  ], ['Hips low.', 'Start slowly, then speed up.']],
  roue_abdominale: ['Ab wheel rollout', [
    'Kneeling, hands on the wheel under your shoulders.',
    'Roll forward, keeping your back straight.',
    'Come back by contracting your abs.'
  ], ['Don\'t go further than you can control.', 'Never let your back sag.']],
  dead_bug: ['Dead bug', [
    'Lying on your back, arms to the ceiling, knees at 90°.',
    'Extend one arm behind your head and the opposite leg.',
    'Return, then switch sides.'
  ], ['Lower back glued to the floor.', 'Slow and controlled.']],

  // ── Cardio ──
  tapis_course: ['Treadmill', [
    'Start with 3 to 5 minutes of walking to warm up.',
    'Increase the speed to a pace that leaves you slightly out of breath.',
    'Finish with a few minutes of walking.'
  ], ['Don\'t hold the rails while running.', 'Clip on the safety key.']],
  marche_inclinee: ['Incline treadmill walk', [
    'Set an incline of 8 to 12%.',
    'Walk at a moderate speed without holding on.',
    'Keep your torso upright.'
  ], ['Very effective and gentle on the joints.', 'Increase the incline gradually.']],
  velo: ['Exercise bike', [
    'Adjust the saddle: leg almost straight at the bottom of the stroke.',
    'Pedal at a steady pace.',
    'Vary the resistance to do intervals.'
  ], ['Back straight.', 'Ideal if you are overweight or have knee pain.']],
  rameur: ['Rowing machine', [
    'Feet strapped in, grab the handle, knees bent.',
    'Drive with your legs, then pull the handle to your lower chest.',
    'Return in reverse order: arms, torso, legs.'
  ], ['Most of the power comes from your legs.', 'Back straight.']],
  elliptique: ['Elliptical trainer', [
    'Step onto the pedals and grab the handles.',
    'Pedal while pushing and pulling with your arms.',
    'Adjust the resistance to stay slightly out of breath.'
  ], ['No impact on the joints.', 'Stay upright.']],
  stepper: ['Stair climber', [
    'Step onto the machine, holding the handles lightly.',
    'Climb the steps at a steady pace.',
    'Keep your torso upright.'
  ], ['Don\'t lean your full weight on your hands.', 'Excellent for the glutes.']],
  corde_a_sauter: ['Jump rope', [
    'Elbows close to your body, turn the rope with your wrists.',
    'Jump on the balls of your feet with small hops.',
    'Keep a steady rhythm.'
  ], ['Land softly.', 'Take breaks if needed.']],
  jumping_jacks: ['Jumping jacks', [
    'Standing, arms by your sides.',
    'Jump while spreading your legs and raising your arms.',
    'Return to the start and repeat.'
  ], ['A good warm-up.', 'Land on the balls of your feet.']],
  burpees: ['Burpees', [
    'Squat down, hands on the floor.',
    'Kick your feet back into a push-up position, then bring them back.',
    'Jump up with your arms overhead.'
  ], ['Skip the jump and push-up to start.', 'Keep your back flat on the floor.']],

  // ── Mobility ──
  etirement_ischios: ['Hamstring stretch', [
    'Seated, one leg straight, the other bent.',
    'Lean your torso towards the straight leg, back flat.',
    'Hold without bouncing, then switch legs.'
  ], ['No pain, just tension.', 'Breathe slowly.']],
  etirement_quadriceps: ['Quad stretch', [
    'Standing, grab one ankle behind you.',
    'Pull your heel towards your glute, knees together.',
    'Hold, then switch legs.'
  ], ['Hold a wall for balance.', 'Tilt your pelvis slightly forward.']],
  etirement_flechisseurs: ['Hip flexor stretch', [
    'One knee on the floor, the other foot in front.',
    'Gently push your hips forward.',
    'Hold, then switch sides.'
  ], ['Squeeze the glute of the kneeling leg.', 'Useful if you sit for long periods.']],
  etirement_fessiers: ['Glute stretch', [
    'Lying on your back, cross one ankle over the opposite knee.',
    'Pull the thigh towards you.',
    'Hold, then switch sides.'
  ], ['Head and shoulders relaxed on the floor.', 'Breathe deeply.']],
  etirement_mollets: ['Calf stretch', [
    'Facing a wall, one leg straight behind you, heel down.',
    'Move your hips towards the wall.',
    'Hold, then switch legs.'
  ], ['Back foot straight, pointing at the wall.', 'Heel firmly on the floor.']],
  etirement_pectoraux: ['Chest stretch', [
    'Forearm against a door frame, elbow at shoulder height.',
    'Gently lean your torso forward.',
    'Hold, then switch sides.'
  ], ['No pain in the shoulder.', 'Breathe calmly.']],
  etirement_epaules: ['Shoulder stretch', [
    'Bring one straight arm across your chest.',
    'With the other hand, gently pull it towards you.',
    'Hold, then switch arms.'
  ], ['Shoulders down.', 'Don\'t force it.']],
  chat_vache: ['Cat-cow', [
    'On all fours, hands under your shoulders, knees under your hips.',
    'Round your back as you breathe out, then arch it as you breathe in.',
    'Flow slowly between the two.'
  ], ['Gentle movement, don\'t force.', 'Excellent for the lower back.']],
  posture_enfant: ['Child\'s pose', [
    'Kneeling, sit back on your heels.',
    'Stretch your torso forward, arms straight on the floor.',
    'Relax and breathe deeply.'
  ], ['Spread your knees if it is more comfortable.', 'Ideal at the end of a session.']]
};

export default en;
