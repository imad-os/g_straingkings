// 0.11.0: the places (night clubs, cafés, dealers, couriers, races) and their rooms, in the four languages (merged into TEXT).
// tp_*: a kind of place with its name (%s); in_*: what A / OK does at a spot inside; n_m_* / p_m_*: the menus; n_c_* / p_c_*:
// the courier offices' kinds of run.
export const PLACESTXT = {
    en: {
        tp_club: 'Club %s', tp_cafe: 'Café %s', tp_guns: '%s’s back room', tp_race: 'Street race · %s', tp_colis: 'Colis Rapide · %s',
        pr_enter: 'Go in', pr_closed: 'Closed · opens at %s', k_club: 'Night club', bk_food: 'Food and drink',
        in_exit: 'Leave', in_bar: 'Order at the bar', in_menu: 'Order', in_till: 'The till', in_safe: 'The safe: takings', in_guns: 'See the goods', in_job: 'Take a delivery',
        in_save: 'Save the game', in_sleep: 'Sleep (8 hours)', in_respray: 'Respray',
        n_m_tea: 'Mint tea', n_m_coffee: 'Coffee (nous-nous)', n_m_juice: 'Orange juice', n_m_msemen: 'Msemen with honey', n_m_pastry: 'Gazelle horns', n_m_harira: 'Harira',
        n_m_water: 'Water', n_m_soda: 'Soda', n_m_mocktail: 'Mocktail', n_m_energy: 'Energy drink',
        p_m_tea: 'Sweet green tea with fresh mint. +15 health.', p_m_coffee: 'Half coffee, half milk, in a glass. +10 health.', p_m_juice: 'Freshly squeezed. +20 health.',
        p_m_msemen: 'A flaky griddle pancake, warm, with honey. +30 health.', p_m_pastry: 'Almond pastries, a plate of four. +25 health.', p_m_harira: 'The thick soup of lentils and chickpeas. +40 health.',
        p_m_water: 'A cold bottle. +5 health.', p_m_soda: 'A cold can. +10 health.', p_m_mocktail: 'The house mix: fruit, ice, no alcohol. +20 health.', p_m_energy: 'A can that keeps you going. +10 health.',
        n_c_parcel: 'A parcel', n_c_express: 'Express parcel', n_c_fragile: 'Fragile parcel',
        p_c_parcel: 'A parcel to a street across town against the clock.', p_c_express: 'A quarter less time, 60 % more pay.', p_c_fragile: '35 % more pay, but it breaks if you get hurt on the way.',
        msg_ate: 'Enjoy: +%d health', msg_broken: 'The parcel broke: no pay', msg_saved2: 'Game saved', st_open: 'Open'
    },
    fr: {
        tp_club: 'Club %s', tp_cafe: 'Café %s', tp_guns: 'L’arrière-boutique de %s', tp_race: 'Course de rue · %s', tp_colis: 'Colis Rapide · %s',
        pr_enter: 'Entrer', pr_closed: 'Fermé · ouvre à %s', k_club: 'Boîte de nuit', bk_food: 'Repas et boissons',
        in_exit: 'Sortir', in_bar: 'Commander au bar', in_menu: 'Commander', in_till: 'La caisse', in_safe: 'Le coffre : la recette', in_guns: 'Voir la marchandise', in_job: 'Prendre une livraison',
        in_save: 'Sauvegarder', in_sleep: 'Dormir (8 heures)', in_respray: 'Repeindre',
        n_m_tea: 'Thé à la menthe', n_m_coffee: 'Café (nous-nous)', n_m_juice: 'Jus d’orange', n_m_msemen: 'Msemen au miel', n_m_pastry: 'Cornes de gazelle', n_m_harira: 'Harira',
        n_m_water: 'Eau', n_m_soda: 'Soda', n_m_mocktail: 'Cocktail sans alcool', n_m_energy: 'Boisson énergisante',
        p_m_tea: 'Thé vert sucré à la menthe fraîche. +15 de santé.', p_m_coffee: 'Moitié café, moitié lait, dans un verre. +10 de santé.', p_m_juice: 'Pressé minute. +20 de santé.',
        p_m_msemen: 'Une crêpe feuilletée chaude, au miel. +30 de santé.', p_m_pastry: 'Pâtisseries aux amandes, une assiette de quatre. +25 de santé.', p_m_harira: 'La soupe épaisse aux lentilles et pois chiches. +40 de santé.',
        p_m_water: 'Une bouteille fraîche. +5 de santé.', p_m_soda: 'Une canette fraîche. +10 de santé.', p_m_mocktail: 'Le mélange maison : fruits, glace, sans alcool. +20 de santé.', p_m_energy: 'Une canette qui donne de l’élan. +10 de santé.',
        n_c_parcel: 'Un colis', n_c_express: 'Colis express', n_c_fragile: 'Colis fragile',
        p_c_parcel: 'Un colis à livrer à l’autre bout de la ville, contre la montre.', p_c_express: 'Un quart de temps en moins, 60 % de plus.', p_c_fragile: '35 % de plus, mais il se casse si vous êtes blessé en route.',
        msg_ate: 'Bon appétit : +%d de santé', msg_broken: 'Le colis est cassé : pas de paie', msg_saved2: 'Partie sauvegardée', st_open: 'Ouvert'
    },
    es: {
        tp_club: 'Club %s', tp_cafe: 'Café %s', tp_guns: 'La trastienda de %s', tp_race: 'Carrera callejera · %s', tp_colis: 'Colis Rapide · %s',
        pr_enter: 'Entrar', pr_closed: 'Cerrado · abre a las %s', k_club: 'Discoteca', bk_food: 'Comida y bebida',
        in_exit: 'Salir', in_bar: 'Pedir en la barra', in_menu: 'Pedir', in_till: 'La caja', in_safe: 'La caja fuerte: la recaudación', in_guns: 'Ver la mercancía', in_job: 'Coger un envío',
        in_save: 'Guardar la partida', in_sleep: 'Dormir (8 horas)', in_respray: 'Repintar',
        n_m_tea: 'Té con hierbabuena', n_m_coffee: 'Café (nus-nus)', n_m_juice: 'Zumo de naranja', n_m_msemen: 'Msemen con miel', n_m_pastry: 'Cuernos de gacela', n_m_harira: 'Harira',
        n_m_water: 'Agua', n_m_soda: 'Refresco', n_m_mocktail: 'Cóctel sin alcohol', n_m_energy: 'Bebida energética',
        p_m_tea: 'Té verde dulce con hierbabuena fresca. +15 de salud.', p_m_coffee: 'Mitad café, mitad leche, en vaso. +10 de salud.', p_m_juice: 'Recién exprimido. +20 de salud.',
        p_m_msemen: 'Una torta hojaldrada caliente, con miel. +30 de salud.', p_m_pastry: 'Pastas de almendra, un plato de cuatro. +25 de salud.', p_m_harira: 'La sopa espesa de lentejas y garbanzos. +40 de salud.',
        p_m_water: 'Una botella fría. +5 de salud.', p_m_soda: 'Una lata fría. +10 de salud.', p_m_mocktail: 'La mezcla de la casa: fruta, hielo, sin alcohol. +20 de salud.', p_m_energy: 'Una lata que te mantiene en marcha. +10 de salud.',
        n_c_parcel: 'Un paquete', n_c_express: 'Paquete exprés', n_c_fragile: 'Paquete frágil',
        p_c_parcel: 'Un paquete a una calle al otro lado de la ciudad, contrarreloj.', p_c_express: 'Un cuarto menos de tiempo, un 60 % más de paga.', p_c_fragile: 'Un 35 % más, pero se rompe si te hieren por el camino.',
        msg_ate: 'Que aproveche: +%d de salud', msg_broken: 'El paquete se ha roto: sin paga', msg_saved2: 'Partida guardada', st_open: 'Abierto'
    },
    ar: {
        tp_club: 'نادي %s', tp_cafe: 'مقهى %s', tp_guns: 'الغرفة الخلفية عند %s', tp_race: 'سباق الشوارع · %s', tp_colis: 'كولي رابيد · %s',
        pr_enter: 'ادخل', pr_closed: 'مغلق · يفتح على %s', k_club: 'ملهى ليلي', bk_food: 'أكل وشرب',
        in_exit: 'اخرج', in_bar: 'اطلب من البار', in_menu: 'اطلب', in_till: 'الصندوق', in_safe: 'الخزنة: المداخيل', in_guns: 'شاهد البضاعة', in_job: 'خذ توصيلة',
        in_save: 'احفظ اللعبة', in_sleep: 'نم (8 ساعات)', in_respray: 'إعادة الطلاء',
        n_m_tea: 'أتاي بالنعناع', n_m_coffee: 'قهوة (نص نص)', n_m_juice: 'عصير البرتقال', n_m_msemen: 'مسمن بالعسل', n_m_pastry: 'كعب الغزال', n_m_harira: 'حريرة',
        n_m_water: 'ماء', n_m_soda: 'مشروب غازي', n_m_mocktail: 'كوكتيل بدون كحول', n_m_energy: 'مشروب طاقة',
        p_m_tea: 'شاي أخضر محلى بالنعناع الطري. +15 صحة.', p_m_coffee: 'نص قهوة نص حليب في كأس. +10 صحة.', p_m_juice: 'معصور في الحين. +20 صحة.',
        p_m_msemen: 'مسمن سخون بالعسل. +30 صحة.', p_m_pastry: 'حلويات باللوز، صحن من أربعة. +25 صحة.', p_m_harira: 'الشوربة الغليظة بالعدس والحمص. +40 صحة.',
        p_m_water: 'قنينة باردة. +5 صحة.', p_m_soda: 'علبة باردة. +10 صحة.', p_m_mocktail: 'خلطة الدار: فواكه وثلج بلا كحول. +20 صحة.', p_m_energy: 'علبة تعطيك الدفعة. +10 صحة.',
        n_c_parcel: 'طرد', n_c_express: 'طرد مستعجل', n_c_fragile: 'طرد قابل للكسر',
        p_c_parcel: 'طرد لشارع في الجهة الأخرى من المدينة ضد الوقت.', p_c_express: 'ربع وقت أقل و60 ٪ أجر أكثر.', p_c_fragile: '35 ٪ أكثر، لكنه ينكسر إذا أصبت في الطريق.',
        msg_ate: 'بالصحة: +%d صحة', msg_broken: 'الطرد تكسر: بلا أجر', msg_saved2: 'تم حفظ اللعبة', st_open: 'مفتوح'
    }
};
