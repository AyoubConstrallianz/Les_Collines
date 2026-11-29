# Fabrique la base d'aliments de XSPORT : src/nutrition/aliments.ts
#
# Sources :
#   - aliments de base : table Ciqual 2020 de l'Anses (Licence Ouverte Etalab 2.0), valeurs pour 100 g ;
#   - plats marocains : valeurs ESTIMÉES par XSPORT à partir d'une recette type
#     (ingrédients crus Ciqual, divisés par le poids du plat cuit).
#
# Usage (dans xsport/) :
#   python -I scripts/nutrition.py                      → utilise scripts/ciqual_extrait.json
#   python -I scripts/nutrition.py <ciqual_complet.json> → réextrait les codes utilisés depuis la table complète
import json, sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
EXTRAIT = ICI / 'ciqual_extrait.json'
SORTIE = ICI.parent / 'src' / 'nutrition' / 'aliments.ts'

# Portions : clé (traduite dans l'application, nutrition.u_*) + grammes
P = lambda *x: [list(p) for p in x]

# id, code Ciqual, catégorie, [fr, en, ar], portions
BASE = [
  # ── Pains et céréales ──
  ('baguette', '7001', 'cereales', ['Pain blanc (baguette)', 'White bread (baguette)', 'خبز أبيض (باكيط)'], P(('tranche', 30), ('demi_baguette', 125))),
  ('pain_complet', '7110', 'cereales', ['Pain complet', 'Wholemeal bread', 'خبز كامل'], P(('tranche', 35))),
  ('pain_mie', '7200', 'cereales', ['Pain de mie', 'Sandwich bread', 'خبز التوست'], P(('tranche', 25))),
  ('biscotte', '7300', 'cereales', ['Biscotte', 'Rusk', 'بسكوت محمّص'], P(('piece', 10))),
  ('flocons_avoine', '9311', 'cereales', ['Flocons d\'avoine', 'Rolled oats', 'رقائق الشوفان'], P(('bol', 40), ('c_soupe', 10))),
  ('petales_mais', '32014', 'cereales', ['Pétales de maïs (corn flakes)', 'Corn flakes', 'رقائق الذرة'], P(('bol', 30))),
  ('muesli', '32004', 'cereales', ['Muesli', 'Muesli', 'موسلي'], P(('bol', 45))),
  ('croissant', '7602', 'cereales', ['Croissant', 'Croissant', 'كرواسون'], P(('piece', 50))),
  ('pain_chocolat', '7730', 'cereales', ['Pain au chocolat', 'Pain au chocolat', 'خبز بالشوكولاتة'], P(('piece', 65))),
  # ── Féculents ──
  ('riz_blanc', '9104', 'feculents', ['Riz blanc cuit', 'White rice, cooked', 'أرز أبيض مطبوخ'], P(('assiette', 200), ('c_soupe', 25))),
  ('riz_complet', '9103', 'feculents', ['Riz complet cuit', 'Brown rice, cooked', 'أرز كامل مطبوخ'], P(('assiette', 200))),
  ('pates', '9811', 'feculents', ['Pâtes cuites', 'Pasta, cooked', 'معكرونة مطبوخة'], P(('assiette', 220))),
  ('semoule_couscous', '9683', 'feculents', ['Semoule de couscous cuite (nature)', 'Couscous grain, cooked (plain)', 'سميد الكسكس مطبوخ (بدون مرق)'], P(('assiette', 200))),
  ('boulgour', '9691', 'feculents', ['Boulgour cuit', 'Bulgur, cooked', 'برغل مطبوخ'], P(('assiette', 200))),
  ('quinoa', '9341', 'feculents', ['Quinoa cuit', 'Quinoa, cooked', 'كينوا مطبوخة'], P(('assiette', 180))),
  ('pomme_terre', '4003', 'feculents', ['Pomme de terre bouillie', 'Boiled potato', 'بطاطس مسلوقة'], P(('moyenne', 150))),
  ('pomme_terre_four', '4002', 'feculents', ['Pomme de terre au four', 'Baked potato', 'بطاطس في الفرن'], P(('moyenne', 150))),
  ('frites', '4032', 'feculents', ['Frites', 'French fries', 'بطاطس مقلية'], P(('petite', 100), ('grande', 180))),
  ('patate_douce', '4102', 'feculents', ['Patate douce cuite', 'Sweet potato, cooked', 'بطاطا حلوة مطبوخة'], P(('moyenne', 150))),
  ('mais_doux', '20066', 'feculents', ['Maïs doux', 'Sweetcorn', 'ذرة حلوة'], P(('c_soupe', 30), ('bol', 120))),
  # ── Légumineuses ──
  ('lentilles', '20587', 'legumineuses', ['Lentilles cuites', 'Lentils, cooked', 'عدس مطبوخ'], P(('assiette', 200))),
  ('pois_chiches', '20507', 'legumineuses', ['Pois chiches cuits', 'Chickpeas, cooked', 'حمص مطبوخ'], P(('assiette', 150), ('c_soupe', 25))),
  ('haricots_blancs', '20502', 'legumineuses', ['Haricots blancs cuits', 'White beans, cooked', 'فاصوليا بيضاء مطبوخة'], P(('assiette', 200))),
  ('haricots_rouges', '20503', 'legumineuses', ['Haricots rouges cuits', 'Kidney beans, cooked', 'فاصوليا حمراء مطبوخة'], P(('assiette', 200))),
  ('feves', '20500', 'legumineuses', ['Fèves cuites', 'Broad beans, cooked', 'فول مطبوخ'], P(('assiette', 200))),
  ('petits_pois', '20326', 'legumineuses', ['Petits pois cuits', 'Green peas, cooked', 'جلبانة مطبوخة'], P(('assiette', 150))),
  # ── Viandes ──
  ('poulet_filet', '36018', 'viandes', ['Blanc de poulet cuit', 'Chicken breast, cooked', 'صدر دجاج مطبوخ'], P(('filet', 130))),
  ('poulet_cuisse', '36004', 'viandes', ['Cuisse de poulet rôtie (avec peau)', 'Roast chicken leg (with skin)', 'فخذ دجاج مشوي (بالجلد)'], P(('cuisse', 150))),
  ('poulet_roti', '36005', 'viandes', ['Poulet rôti (viande et peau)', 'Roast chicken (meat and skin)', 'دجاج مشوي (لحم وجلد)'], P(('portion', 150))),
  ('dinde_escalope', '36308', 'viandes', ['Escalope de dinde cuite', 'Turkey escalope, cooked', 'شريحة ديك رومي مطبوخة'], P(('filet', 120))),
  ('boeuf_hache_5', '6251', 'viandes', ['Bœuf haché 5 % MG cuit', 'Lean minced beef (5% fat), cooked', 'لحم بقر مفروم 5٪ دهون مطبوخ'], P(('steak', 100))),
  ('boeuf_hache_15', '6255', 'viandes', ['Bœuf haché 15 % MG cuit', 'Minced beef (15% fat), cooked', 'لحم بقر مفروم 15٪ دهون مطبوخ'], P(('steak', 100))),
  ('boeuf_grille', '6110', 'viandes', ['Steak de bœuf grillé', 'Grilled beef steak', 'شريحة لحم بقر مشوية'], P(('steak', 150))),
  ('agneau_gigot', '21503', 'viandes', ['Gigot d\'agneau rôti', 'Roast leg of lamb', 'فخذ خروف مشوي'], P(('portion', 150))),
  ('agneau_cotelette', '21501', 'viandes', ['Côtelette d\'agneau grillée', 'Grilled lamb chop', 'ضلع خروف مشوي'], P(('piece', 70))),
  ('veau', '6564', 'viandes', ['Veau cuit', 'Veal, cooked', 'لحم عجل مطبوخ'], P(('portion', 150))),
  ('merguez', '30155', 'viandes', ['Merguez cuite', 'Merguez sausage, cooked', 'مرقاز مطبوخ'], P(('piece', 50))),
  ('kefta_boulettes', '25163', 'viandes', ['Boulettes de bœuf (kefta) cuites', 'Beef meatballs (kefta), cooked', 'كفتة لحم بقر مطبوخة'], P(('piece', 30), ('portion', 150))),
  # ── Poissons ──
  ('sardine_grillee', '26136', 'poissons', ['Sardines grillées', 'Grilled sardines', 'سردين مشوي'], P(('piece', 50), ('portion', 150))),
  ('sardine_huile', '26034', 'poissons', ['Sardines à l\'huile (conserve)', 'Sardines in oil (tinned)', 'سردين بالزيت (معلّب)'], P(('boite', 90))),
  ('thon_naturel', '26039', 'poissons', ['Thon au naturel (conserve)', 'Tuna in water (tinned)', 'تونة طبيعية (معلّبة)'], P(('boite', 100))),
  ('thon_huile', '26180', 'poissons', ['Thon à l\'huile (conserve)', 'Tuna in oil (tinned)', 'تونة بالزيت (معلّبة)'], P(('boite', 100))),
  ('saumon', '25996', 'poissons', ['Saumon cuit', 'Salmon, cooked', 'سلمون مطبوخ'], P(('filet', 130))),
  ('poisson_blanc', '25997', 'poissons', ['Poisson blanc cuit (merlan, cabillaud)', 'White fish, cooked (whiting, cod)', 'سمك أبيض مطبوخ'], P(('filet', 150))),
  ('crevettes', '10007', 'poissons', ['Crevettes cuites', 'Prawns, cooked', 'قمرون مطبوخ'], P(('portion', 100))),
  ('maquereau', '26019', 'poissons', ['Maquereau cuit', 'Mackerel, cooked', 'إسقمري مطبوخ'], P(('filet', 120))),
  # ── Œufs ──
  ('oeuf_dur', '22010', 'oeufs', ['Œuf dur', 'Hard-boiled egg', 'بيض مسلوق'], P(('piece', 55))),
  ('oeuf_plat', '22501', 'oeufs', ['Œuf au plat', 'Fried egg', 'بيض مقلي'], P(('piece', 55))),
  ('omelette_fromage', '22506', 'oeufs', ['Omelette au fromage', 'Cheese omelette', 'أومليت بالجبن'], P(('portion', 150))),
  # ── Laitages ──
  ('lait_entier', '19024', 'laitiers', ['Lait entier', 'Whole milk', 'حليب كامل الدسم'], P(('verre', 250), ('tasse', 150))),
  ('lait_demi', '19042', 'laitiers', ['Lait demi-écrémé', 'Semi-skimmed milk', 'حليب نصف دسم'], P(('verre', 250), ('tasse', 150))),
  ('lben', '19508', 'laitiers', ['Lben / raïbi (lait fermenté sucré)', 'Lben / raibi (sweet fermented milk)', 'لبن / رايبي (حليب مخمّر محلّى)'], P(('verre', 250), ('pot', 100))),
  ('yaourt_nature', '19593', 'laitiers', ['Yaourt nature', 'Plain yoghurt', 'زبادي طبيعي'], P(('pot', 125))),
  ('yaourt_sucre', '19575', 'laitiers', ['Yaourt sucré aromatisé', 'Sweetened flavoured yoghurt', 'زبادي محلّى بنكهة'], P(('pot', 125))),
  ('yaourt_grec', '19860', 'laitiers', ['Yaourt à la grecque nature', 'Plain Greek yoghurt', 'زبادي يوناني طبيعي'], P(('pot', 150))),
  ('petit_suisse', '19664', 'laitiers', ['Fromage frais type petit-suisse', 'Fresh cheese (petit-suisse type)', 'جبن طري (نوع بوتي سويس)'], P(('pot', 60))),
  ('fromage_fondu', '12310', 'laitiers', ['Fromage fondu en portion', 'Processed cheese portion', 'جبن مثلثات'], P(('piece', 17))),
  ('edam', '12729', 'laitiers', ['Edam / gouda', 'Edam / gouda', 'جبن إيدام / غودا'], P(('tranche', 20))),
  ('mozzarella', '19590', 'laitiers', ['Mozzarella', 'Mozzarella', 'موزاريلا'], P(('portion', 30))),
  ('lait_concentre', '19027', 'laitiers', ['Lait concentré sucré', 'Sweetened condensed milk', 'حليب مركّز محلّى'], P(('c_soupe', 20))),
  # ── Matières grasses ──
  ('huile_olive', '17270', 'graisses', ['Huile d\'olive', 'Olive oil', 'زيت الزيتون'], P(('c_soupe', 10), ('c_cafe', 4))),
  ('huile_tournesol', '17440', 'graisses', ['Huile de table (tournesol)', 'Sunflower oil', 'زيت المائدة (عباد الشمس)'], P(('c_soupe', 10))),
  ('huile_argan', '17900', 'graisses', ['Huile d\'argan', 'Argan oil', 'زيت أركان'], P(('c_soupe', 10))),
  ('beurre', '16400', 'graisses', ['Beurre', 'Butter', 'زبدة'], P(('c_cafe', 5), ('noix', 10))),
  ('creme_fraiche', '19410', 'graisses', ['Crème fraîche', 'Crème fraîche', 'كريمة طازجة'], P(('c_soupe', 15))),
  ('mayonnaise', '11054', 'graisses', ['Mayonnaise', 'Mayonnaise', 'مايونيز'], P(('c_soupe', 15))),
  ('olives', '13184', 'graisses', ['Olives', 'Olives', 'زيتون'], P(('piece', 4), ('poignee', 30))),
  # ── Fruits ──
  ('pomme', '13039', 'fruits', ['Pomme', 'Apple', 'تفاح'], P(('moyenne', 150))),
  ('banane', '13005', 'fruits', ['Banane', 'Banana', 'موز'], P(('moyenne', 120))),
  ('orange', '13034', 'fruits', ['Orange', 'Orange', 'برتقال'], P(('moyenne', 150))),
  ('clementine', '13024', 'fruits', ['Clémentine / mandarine', 'Clementine / mandarin', 'كليمنتين / يوسفي'], P(('piece', 70))),
  ('raisin', '13112', 'fruits', ['Raisin', 'Grapes', 'عنب'], P(('bol', 150))),
  ('fraise', '13014', 'fruits', ['Fraises', 'Strawberries', 'فراولة'], P(('bol', 150))),
  ('pasteque', '13036', 'fruits', ['Pastèque', 'Watermelon', 'دلاح'], P(('tranche', 300))),
  ('melon', '13026', 'fruits', ['Melon', 'Melon', 'بطيخ أصفر'], P(('tranche', 200))),
  ('figue', '13012', 'fruits', ['Figue fraîche', 'Fresh fig', 'كرموس طري'], P(('piece', 50))),
  ('figue_barbarie', '13063', 'fruits', ['Figue de Barbarie', 'Prickly pear', 'هندية (كرموس النصارى)'], P(('piece', 100))),
  ('abricot', '13000', 'fruits', ['Abricot', 'Apricot', 'مشماش'], P(('piece', 40))),
  ('peche', '13043', 'fruits', ['Pêche', 'Peach', 'خوخ'], P(('moyenne', 150))),
  ('poire', '13037', 'fruits', ['Poire', 'Pear', 'إجاص'], P(('moyenne', 160))),
  ('grenade', '13018', 'fruits', ['Grenade', 'Pomegranate', 'رمان'], P(('bol', 100))),
  ('kiwi', '13021', 'fruits', ['Kiwi', 'Kiwi', 'كيوي'], P(('piece', 75))),
  ('mangue', '13025', 'fruits', ['Mangue', 'Mango', 'مانجو'], P(('bol', 150))),
  ('ananas', '13002', 'fruits', ['Ananas', 'Pineapple', 'أناناس'], P(('tranche', 80))),
  ('prune', '13100', 'fruits', ['Prune', 'Plum', 'برقوق'], P(('piece', 50))),
  ('cerise', '13008', 'fruits', ['Cerises', 'Cherries', 'حب الملوك'], P(('bol', 150))),
  ('avocat', '13004', 'fruits', ['Avocat', 'Avocado', 'أفوكادو'], P(('demi', 80))),
  ('citron', '13009', 'fruits', ['Citron', 'Lemon', 'حامض (ليمون)'], P(('piece', 60))),
  # ── Fruits secs et oléagineux ──
  ('datte', '13011', 'fruits_secs', ['Dattes', 'Dates', 'تمر'], P(('piece', 8), ('poignee', 40))),
  ('figue_seche', '13013', 'fruits_secs', ['Figues sèches', 'Dried figs', 'كرموس يابس'], P(('piece', 20))),
  ('raisin_sec', '13046', 'fruits_secs', ['Raisins secs', 'Raisins', 'زبيب'], P(('c_soupe', 15), ('poignee', 30))),
  ('pruneau', '13042', 'fruits_secs', ['Pruneaux', 'Prunes', 'برقوق مجفّف'], P(('piece', 10))),
  ('amande', '15000', 'fruits_secs', ['Amandes', 'Almonds', 'لوز'], P(('poignee', 30), ('piece', 1.2))),
  ('noix', '15005', 'fruits_secs', ['Noix', 'Walnuts', 'جوز (كركاع)'], P(('poignee', 30))),
  ('cacahuete', '15001', 'fruits_secs', ['Cacahuètes', 'Peanuts', 'كاوكاو'], P(('poignee', 30))),
  ('pistache', '15044', 'fruits_secs', ['Pistaches', 'Pistachios', 'فستق'], P(('poignee', 30))),
  ('noix_cajou', '15054', 'fruits_secs', ['Noix de cajou', 'Cashew nuts', 'كاجو'], P(('poignee', 30))),
  ('sesame', '15010', 'fruits_secs', ['Graines de sésame', 'Sesame seeds', 'زنجلان (سمسم)'], P(('c_soupe', 10))),
  # ── Légumes ──
  ('tomate', '20047', 'legumes', ['Tomate', 'Tomato', 'طماطم'], P(('moyenne', 120))),
  ('concombre', '20019', 'legumes', ['Concombre', 'Cucumber', 'خيار'], P(('moyenne', 200))),
  ('carotte_crue', '20009', 'legumes', ['Carotte crue', 'Raw carrot', 'جزر نيء'], P(('moyenne', 100))),
  ('carotte_cuite', '20008', 'legumes', ['Carottes cuites', 'Cooked carrots', 'جزر مطبوخ'], P(('assiette', 150))),
  ('courgette', '20021', 'legumes', ['Courgettes cuites', 'Cooked courgettes', 'كوسة مطبوخة'], P(('assiette', 150))),
  ('aubergine', '20300', 'legumes', ['Aubergine cuite', 'Cooked aubergine', 'باذنجان مطبوخ'], P(('assiette', 150))),
  ('poivron', '20041', 'legumes', ['Poivron', 'Pepper', 'فلفل حلو'], P(('moyenne', 150))),
  ('oignon', '20034', 'legumes', ['Oignon', 'Onion', 'بصل'], P(('moyenne', 100))),
  ('laitue', '20031', 'legumes', ['Salade verte (laitue)', 'Lettuce', 'خس'], P(('bol', 50))),
  ('epinards', '20336', 'legumes', ['Épinards cuits', 'Cooked spinach', 'سبانخ مطبوخة'], P(('assiette', 150))),
  ('haricots_verts', '20320', 'legumes', ['Haricots verts cuits', 'Green beans, cooked', 'لوبيا خضراء مطبوخة'], P(('assiette', 150))),
  ('chou_fleur', '20017', 'legumes', ['Chou-fleur cuit', 'Cauliflower, cooked', 'شيفلور مطبوخ'], P(('assiette', 150))),
  ('brocoli', '20304', 'legumes', ['Brocoli cuit', 'Broccoli, cooked', 'بروكلي مطبوخ'], P(('assiette', 150))),
  ('betterave', '20003', 'legumes', ['Betterave cuite', 'Cooked beetroot', 'شمندر مطبوخ'], P(('assiette', 100))),
  ('navet', '20321', 'legumes', ['Navet cuit', 'Cooked turnip', 'لفت مطبوخ'], P(('assiette', 150))),
  ('potiron', '20096', 'legumes', ['Potiron / courge cuit', 'Cooked pumpkin', 'قرع أحمر مطبوخ'], P(('assiette', 150))),
  ('artichaut', '20074', 'legumes', ['Artichaut cuit', 'Cooked artichoke', 'قوق مطبوخ'], P(('piece', 120))),
  ('champignons', '20102', 'legumes', ['Champignons cuits', 'Cooked mushrooms', 'فطر مطبوخ'], P(('assiette', 120))),
  ('chou', '20308', 'legumes', ['Chou cuit', 'Cooked cabbage', 'كرنب مطبوخ'], P(('assiette', 150))),
  # ── Sucré ──
  ('sucre', '31016', 'sucre', ['Sucre', 'Sugar', 'سكر'], P(('morceau', 5), ('c_cafe', 5), ('c_soupe', 12))),
  ('miel', '31008', 'sucre', ['Miel', 'Honey', 'عسل'], P(('c_cafe', 7), ('c_soupe', 20))),
  ('confiture', '31006', 'sucre', ['Confiture', 'Jam', 'مربى'], P(('c_soupe', 20))),
  ('chocolat_noir', '31005', 'sucre', ['Chocolat noir', 'Dark chocolate', 'شوكولاتة سوداء'], P(('carre', 5), ('tablette', 100))),
  ('chocolat_lait', '31004', 'sucre', ['Chocolat au lait', 'Milk chocolate', 'شوكولاتة بالحليب'], P(('carre', 5), ('tablette', 100))),
  ('pate_tartiner', '31032', 'sucre', ['Pâte à tartiner chocolat-noisette', 'Chocolate hazelnut spread', 'شوكولاتة للدهن بالبندق'], P(('c_soupe', 20))),
  ('biscuit_sec', '24000', 'sucre', ['Biscuits secs', 'Plain biscuits', 'بسكويت جاف'], P(('piece', 8))),
  ('gateau', '23080', 'sucre', ['Gâteau type quatre-quarts', 'Pound cake', 'كيك (نوع كاتر كار)'], P(('part', 60))),
  ('glace', '39500', 'sucre', ['Glace / crème glacée', 'Ice cream', 'مثلجات'], P(('boule', 50))),
  ('crepe', '23800', 'sucre', ['Crêpe nature', 'Plain crêpe', 'كريب عادي'], P(('piece', 50))),
  ('baklava', '23300', 'sucre', ['Baklava', 'Baklava', 'بقلاوة'], P(('piece', 30))),
  # ── Boissons ──
  ('eau', '18066', 'boissons', ['Eau', 'Water', 'ماء'], P(('verre', 250))),
  ('the_sans_sucre', '18155', 'boissons', ['Thé à la menthe sans sucre', 'Mint tea, unsweetened', 'أتاي بالنعناع بدون سكر'], P(('verre', 150))),
  ('cafe', '18071', 'boissons', ['Café noir sans sucre', 'Black coffee, unsweetened', 'قهوة سوداء بدون سكر'], P(('tasse', 50))),
  ('jus_orange', '2013', 'boissons', ['Jus d\'orange pressé', 'Fresh orange juice', 'عصير برتقال طبيعي'], P(('verre', 250))),
  ('jus_orange_brique', '2012', 'boissons', ['Jus d\'orange en brique', 'Orange juice (carton)', 'عصير برتقال معلّب'], P(('verre', 250))),
  ('soda', '18018', 'boissons', ['Soda sucré (cola…)', 'Sugary soda (cola…)', 'مشروب غازي محلّى'], P(('canette', 330), ('verre', 250))),
  ('soda_zero', '18060', 'boissons', ['Soda sans sucre (zéro, light)', 'Diet soda (zero, light)', 'مشروب غازي بدون سكر'], P(('canette', 330))),
  ('lait_chocolat', '19535', 'boissons', ['Yaourt à boire aux fruits', 'Fruit drinking yoghurt', 'زبادي للشرب بالفواكه'], P(('verre', 200))),
  # ── Restauration rapide ──
  ('pizza', '25404', 'rapide', ['Pizza fromage', 'Cheese pizza', 'بيتزا بالجبن'], P(('part', 120), ('piece', 400))),
  ('hamburger', '25413', 'rapide', ['Hamburger', 'Hamburger', 'هامبرغر'], P(('piece', 110))),
  ('chips', '4004', 'rapide', ['Chips', 'Crisps', 'شيبس'], P(('sachet', 45))),
  ('falafel', '25571', 'rapide', ['Falafel', 'Falafel', 'فلافل'], P(('piece', 20))),
  ('pastilla_industrielle', '25568', 'rapide', ['Pastilla au poulet (préemballée)', 'Chicken pastilla (ready-made)', 'بسطيلة دجاج (جاهزة)'], P(('part', 200))),
  ('brick_oeuf', '25557', 'rapide', ['Brick à l\'œuf', 'Egg brick pastry', 'بريك بالبيض'], P(('piece', 100))),
  ('ketchup', '11008', 'rapide', ['Ketchup', 'Ketchup', 'كاتشب'], P(('c_soupe', 15))),
  ('harissa', '11112', 'rapide', ['Harissa', 'Harissa', 'هريسة'], P(('c_cafe', 5))),
]

# Plats marocains : id, catégorie, [fr, en, ar], ingrédients crus [(code Ciqual, g)], poids du plat cuit (g), portions
R = 'maroc'
RECETTES = [
  ('harira', R, ['Harira', 'Harira (Moroccan soup)', 'حريرة'],
   [('21001', 200), ('20504', 80), ('20516', 80), ('20047', 600), ('20034', 150), ('11094', 30), ('9436', 60), ('9810', 40), ('17270', 20), ('20068', 30)], 2400, P(('bol', 300))),
  ('tajine_poulet_olives', R, ['Tajine de poulet aux olives et citron', 'Chicken tagine with olives and lemon', 'طاجين الدجاج بالزيتون والحامض'],
   [('36016', 1200), ('20034', 300), ('17270', 40), ('13033', 150), ('13009', 50), ('11014', 30)], 1500, P(('assiette', 350))),
  ('tajine_kefta', R, ['Tajine kefta aux œufs', 'Kefta tagine with eggs', 'طاجين الكفتة بالبيض'],
   [('6254', 500), ('20047', 800), ('20034', 100), ('17270', 30), ('22000', 200), ('11014', 20)], 1400, P(('assiette', 350))),
  ('tajine_pruneaux', R, ['Tajine de viande aux pruneaux', 'Meat tagine with prunes', 'طاجين اللحم بالبرقوق'],
   [('21003', 1000), ('20034', 300), ('13042', 250), ('31008', 40), ('17270', 30), ('15041', 50), ('15010', 10), ('16400', 20)], 1400, P(('assiette', 350))),
  ('tajine_legumes', R, ['Tajine de légumes', 'Vegetable tagine', 'طاجين الخضر'],
   [('4008', 500), ('20009', 300), ('20020', 300), ('20326', 150), ('20047', 300), ('20034', 150), ('17270', 50), ('13033', 50)], 1600, P(('assiette', 400))),
  ('couscous', R, ['Couscous aux sept légumes et viande', 'Couscous with seven vegetables and meat', 'كسكس بسبع خضار واللحم'],
   [('9681', 500), ('21001', 600), ('20009', 400), ('20020', 300), ('20064', 300), ('20044', 300), ('20116', 300), ('20516', 100), ('20034', 200), ('20047', 200), ('17270', 40), ('16400', 30)], 3600, P(('assiette', 450))),
  ('rfissa', R, ['Rfissa au poulet', 'Chicken rfissa', 'رفيسة بالدجاج'],
   [('9436', 500), ('17440', 100), ('36016', 1200), ('20504', 150), ('20034', 400), ('17270', 60), ('16400', 40)], 2800, P(('assiette', 400))),
  ('pastilla', R, ['Pastilla au poulet (maison)', 'Homemade chicken pastilla', 'بسطيلة الدجاج (منزلية)'],
   [('23430', 250), ('36016', 800), ('20034', 400), ('22000', 300), ('15041', 250), ('31016', 60), ('16400', 150), ('11025', 10)], 1800, P(('part', 200))),
  ('bissara', R, ['Bissara (purée de fèves)', 'Bissara (broad bean soup)', 'بيصارة'],
   [('20518', 300), ('11000', 20), ('17270', 60), ('11042', 5)], 1500, P(('bol', 300))),
  ('zaalouk', R, ['Zaalouk (aubergines)', 'Zaalouk (aubergine salad)', 'زعلوك'],
   [('20053', 800), ('20047', 400), ('11000', 20), ('17270', 50)], 800, P(('assiette', 150))),
  ('taktouka', R, ['Taktouka (poivrons et tomates)', 'Taktouka (peppers and tomatoes)', 'تكتوكة'],
   [('20041', 600), ('20047', 600), ('11000', 15), ('17270', 50)], 750, P(('assiette', 150))),
  ('salade_marocaine', R, ['Salade marocaine', 'Moroccan salad', 'سلطة مغربية'],
   [('20047', 400), ('20019', 300), ('20034', 80), ('17270', 30), ('13009', 20)], 830, P(('assiette', 150))),
  ('loubia', R, ['Loubia (haricots blancs en sauce)', 'Loubia (white beans in sauce)', 'لوبيا'],
   [('20501', 400), ('20047', 400), ('20034', 150), ('17270', 50), ('20068', 30)], 1600, P(('bol', 300))),
  ('adas', R, ['Adas (lentilles à la marocaine)', 'Adas (Moroccan lentils)', 'عدس بالطريقة المغربية'],
   [('20504', 400), ('20047', 300), ('20034', 150), ('17270', 50), ('11000', 15)], 1500, P(('bol', 300))),
  ('tanjia', R, ['Tanjia', 'Tanjia (slow-cooked meat)', 'طنجية'],
   [('21001', 1000), ('16400', 40), ('17270', 40), ('11000', 20), ('13009', 30)], 750, P(('portion', 250))),
  ('kefta_grillee', R, ['Brochettes de kefta grillées', 'Grilled kefta skewers', 'قضبان الكفتة المشوية'],
   [('6254', 500), ('20034', 50), ('11014', 20)], 400, P(('brochette', 60), ('portion', 150))),
  ('brochettes_poulet', R, ['Brochettes de poulet grillées', 'Grilled chicken skewers', 'قضبان الدجاج المشوية'],
   [('36017', 500), ('17270', 10)], 380, P(('brochette', 80))),
  ('msemen', R, ['Msemen', 'Msemen (Moroccan flatbread)', 'مسمن'],
   [('9436', 300), ('9610', 100), ('17440', 60), ('16400', 30)], 600, P(('piece', 80))),
  ('baghrir', R, ['Baghrir (crêpe mille trous, nature)', 'Baghrir (plain semolina pancake)', 'بغرير (عادي)'],
   [('9610', 250), ('9436', 100)], 750, P(('piece', 50))),
  ('harcha', R, ['Harcha', 'Harcha (semolina flatbread)', 'حرشة'],
   [('9610', 300), ('16400', 80), ('19024', 150), ('31016', 20)], 520, P(('piece', 60))),
  ('batbout', R, ['Batbout', 'Batbout (Moroccan pitta)', 'بطبوط'],
   [('9436', 250), ('9610', 250)], 780, P(('piece', 70))),
  ('khobz', R, ['Khobz (pain rond marocain)', 'Khobz (Moroccan round bread)', 'خبز مغربي (كسرة)'],
   [('9436', 500), ('17270', 15)], 760, P(('quart', 95), ('piece', 380))),
  ('sfenj', R, ['Sfenj (beignet)', 'Sfenj (Moroccan doughnut)', 'سفنج'],
   [('9436', 500), ('17440', 150)], 900, P(('piece', 60))),
  ('seffa', R, ['Seffa aux vermicelles', 'Seffa (sweet vermicelli)', 'سفة بالشعرية'],
   [('9810', 500), ('16400', 80), ('31016', 80), ('15041', 100), ('11025', 10)], 1300, P(('assiette', 250))),
  ('sellou', R, ['Sellou (sfouf)', 'Sellou (sfouf)', 'سلّو (سفوف)'],
   [('9436', 500), ('15041', 400), ('15010', 250), ('16400', 150), ('31016', 150), ('11025', 15)], 1450, P(('c_soupe', 20), ('bol', 60))),
  ('chebakia', R, ['Chebakia', 'Chebakia (honey sesame cookie)', 'شباكية'],
   [('9436', 500), ('15010', 150), ('16400', 60), ('17440', 150), ('31008', 400), ('22000', 50)], 1200, P(('piece', 25))),
  ('briouates', R, ['Briouates à la viande', 'Meat briouats', 'بريوات باللحم'],
   [('23430', 150), ('6254', 300), ('20034', 100), ('22000', 50), ('17440', 120)], 650, P(('piece', 30))),
  ('ghriba', R, ['Ghriba aux amandes', 'Almond ghriba', 'غريبة باللوز'],
   [('15041', 500), ('31016', 250), ('22000', 100)], 800, P(('piece', 20))),
  ('corne_gazelle', R, ['Cornes de gazelle', 'Gazelle horns', 'كعب الغزال'],
   [('15041', 500), ('31016', 250), ('16400', 40), ('9436', 200)], 950, P(('piece', 25))),
  ('amlou', R, ['Amlou', 'Amlou (almond-argan spread)', 'أملو'],
   [('15041', 500), ('17900', 250), ('31008', 150)], 900, P(('c_soupe', 20))),
  ('the_menthe', R, ['Thé à la menthe sucré', 'Sweet mint tea', 'أتاي بالنعناع محلّى'],
   [('18155', 1000), ('31016', 70)], 1070, P(('verre', 150))),
  ('nos_nos', R, ['Nos-nos (café au lait)', 'Nos-nos (half coffee, half milk)', 'نص نص (قهوة بالحليب)'],
   [('18071', 50), ('19024', 100)], 150, P(('verre', 150))),
  ('jus_avocat', R, ['Jus d\'avocat (lait, sucre)', 'Avocado milkshake', 'عصير الأفوكادو (بالحليب)'],
   [('13004', 150), ('19024', 300), ('31016', 20)], 470, P(('verre', 250))),
  ('panache', R, ['Panaché (jus lait et fruits)', 'Panaché (milk and fruit juice)', 'باناشي (عصير الحليب والفواكه)'],
   [('19024', 300), ('13005', 120), ('13039', 100), ('13034', 100), ('31016', 20)], 640, P(('verre', 250))),
]

CHAMPS = ('kcal', 'p', 'g', 'l', 'f')

def kcal(a):
    if a.get('kcal') is not None:
        return a['kcal']
    # Règlement UE 1169/2011 : protéines 4, glucides 4, lipides 9, fibres 2 kcal/g
    return 4 * (a.get('p') or 0) + 4 * (a.get('g') or 0) + 9 * (a.get('l') or 0) + 2 * (a.get('f') or 0)

def valeurs(a):
    return [round(kcal(a), 1)] + [round(a.get(c) or 0, 2) for c in CHAMPS[1:]]

def main():
    codes = {c for _, c, *_ in BASE} | {c for r in RECETTES for c, _ in r[3]}
    if len(sys.argv) > 1:
        complet = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
        extrait = {c: {k: complet[c].get(k) for k in ('fr', 'en', *CHAMPS)} for c in sorted(codes)}
        EXTRAIT.write_text(json.dumps(extrait, ensure_ascii=False, indent=1), encoding='utf8')
    extrait = json.loads(EXTRAIT.read_text(encoding='utf8'))
    manquants = codes - extrait.keys()
    if manquants:
        sys.exit(f'Codes Ciqual absents : {sorted(manquants)}')

    lignes = []
    ids = set()
    for id_, code, cat, noms, portions in BASE:
        assert id_ not in ids, id_
        ids.add(id_)
        lignes.append({'id': id_, 'c': cat, 'n': noms, 'v': valeurs(extrait[code]), 'u': portions, 's': 'c', 'q': code})
    for id_, cat, noms, ingr, cuit, portions in RECETTES:
        assert id_ not in ids, id_
        ids.add(id_)
        total = [sum(valeurs(extrait[c])[i] * g / 100 for c, g in ingr) for i in range(len(CHAMPS))]
        lignes.append({'id': id_, 'c': cat, 'n': noms, 'v': [round(x * 100 / cuit, 2 if i else 1) for i, x in enumerate(total)], 'u': portions, 's': 'r'})

    corps = ',\n'.join('  ' + json.dumps(l, ensure_ascii=False) for l in lignes)
    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    SORTIE.write_text(
        '// FICHIER GÉNÉRÉ par scripts/nutrition.py : ne pas modifier à la main.\n'
        '// Valeurs pour 100 g : [kcal, protéines, glucides, lipides, fibres].\n'
        '// s = "c" : table Ciqual 2020 de l\'Anses (q = code Ciqual) ; s = "r" : estimation XSPORT d\'après une recette type.\n'
        "import type { Aliment } from './types';\n\n"
        f'export const ALIMENTS: Aliment[] = [\n{corps}\n];\n',
        encoding='utf8')
    print(f'{len(lignes)} aliments ({len(BASE)} Ciqual, {len(RECETTES)} plats marocains) -> {SORTIE}')

if __name__ == '__main__':
    main()
