// (0.58.0) the texts 0.58.0 added (merged in src/i18n.js): the towns beyond Tangier, the coach, fuel and the fuel stations,
// the full map's region view. The towns' own names come with their maps (assets/towns/regions.json)
export const TOWNSTXT = {
    en: {
        mi_fuel: 'Fuel stations', mi_bus: 'Bus stations',
        sh_fuel: 'Fuel station', tp_fuel: '%s fuel station', tp_bus: '%s bus station', pr_fuel: 'Fill up',
        n_fill: 'Fill the tank', n_f100: '100 DH of fuel', n_f200: '200 DH of fuel',
        p_fill: 'Fill the tank to the top at %d DH a litre', p_f100: '100 DH of fuel at %d DH a litre', p_f200: '200 DH of fuel at %d DH a litre',
        n_bt: 'Coach to %s  ·  %d km', p_bt: 'A seat on the intercity coach, about %t on the road',
        st_driveIn: 'Drive up to the pumps', st_noTank: 'No fuel needed', st_wanted: 'Lose the police first', st_shift: 'End your shift first',
        msg_fueled: 'Tank filled: %d litres', msg_fuelLow: 'Fuel is low: the orange pumps on the map are fuel stations', msg_fuelOut: 'Out of fuel: fill up at a fuel station, or take another vehicle',
        fuelHud: 'Fuel', tv_ride: 'On the coach to %s  ·  %t', tv_arrive: 'Welcome to %s', tv_fail: 'The coach could not reach %s. Your fare is refunded.',
        bmRegion: 'From Tangier to Sidi Kacem', bmRegionHint: 'OK or CH + back to the town map  ·  Back close',
        bk_k2: { fuel: 'Fuel', bus: 'Coach ticket' },
        ld_tips2: ['The coaches at the bus station go to Asilah, Larache, Ksar El Kebir, Souk El Arbaa, Mechra Bel Ksiri, Douar Ouled Yahya and Sidi Kacem', 'Watch the fuel gauge: stop at a fuel station (orange pump) and fill up', 'Zoom the full map all the way out to see every town and the roads between them']
    },
    fr: {
        mi_fuel: 'Stations-service', mi_bus: 'Gares routières',
        sh_fuel: 'Station-service', tp_fuel: 'Station-service %s', tp_bus: 'Gare routière de %s', pr_fuel: 'Faire le plein',
        n_fill: 'Faire le plein', n_f100: '100 DH de carburant', n_f200: '200 DH de carburant',
        p_fill: 'Le réservoir rempli à ras, à %d DH le litre', p_f100: '100 DH de carburant à %d DH le litre', p_f200: '200 DH de carburant à %d DH le litre',
        n_bt: 'Car pour %s  ·  %d km', p_bt: 'Une place dans le car interurbain, environ %t de route',
        st_driveIn: 'Approchez-vous des pompes en voiture', st_noTank: 'Pas besoin de carburant', st_wanted: 'Semez d’abord la police', st_shift: 'Finissez d’abord votre service',
        msg_fueled: 'Plein fait : %d litres', msg_fuelLow: 'Réserve de carburant : les pompes orange sur la carte sont des stations-service', msg_fuelOut: 'Panne sèche : faites le plein dans une station-service ou prenez un autre véhicule',
        fuelHud: 'Carburant', tv_ride: 'En car pour %s  ·  %t', tv_arrive: 'Bienvenue à %s', tv_fail: 'Le car n\'a pas pu rejoindre %s. Votre billet est remboursé.',
        bmRegion: 'De Tanger à Sidi Kacem', bmRegionHint: 'OK ou CH + revenir au plan de la ville  ·  Retour fermer',
        bk_k2: { fuel: 'Carburant', bus: 'Billet de car' },
        ld_tips2: ['Les cars de la gare routière vont à Asilah, Larache, Ksar El Kébir, Souk El Arbaa, Mechra Bel Ksiri, Douar Ouled Yahya et Sidi Kacem', 'Surveillez la jauge : arrêtez-vous dans une station-service (pompe orange) pour faire le plein', 'Dézoomez la carte jusqu’au bout pour voir toutes les villes et les routes entre elles']
    },
    es: {
        mi_fuel: 'Gasolineras', mi_bus: 'Estaciones de autobús',
        sh_fuel: 'Gasolinera', tp_fuel: 'Gasolinera %s', tp_bus: 'Estación de autobuses de %s', pr_fuel: 'Repostar',
        n_fill: 'Llenar el depósito', n_f100: '100 DH de combustible', n_f200: '200 DH de combustible',
        p_fill: 'El depósito lleno hasta arriba, a %d DH el litro', p_f100: '100 DH de combustible a %d DH el litro', p_f200: '200 DH de combustible a %d DH el litro',
        n_bt: 'Autocar a %s  ·  %d km', p_bt: 'Un asiento en el autocar interurbano, unas %t de viaje',
        st_driveIn: 'Acércate a los surtidores en coche', st_noTank: 'No necesita combustible', st_wanted: 'Despista antes a la policía', st_shift: 'Termina antes tu turno',
        msg_fueled: 'Depósito lleno: %d litros', msg_fuelLow: 'Queda poco combustible: los surtidores naranjas del mapa son gasolineras', msg_fuelOut: 'Sin combustible: reposta en una gasolinera o coge otro vehículo',
        fuelHud: 'Combustible', tv_ride: 'En autocar a %s  ·  %t', tv_arrive: 'Bienvenido a %s', tv_fail: 'El autocar no pudo llegar a %s. Te devolvemos el billete.',
        bmRegion: 'De Tánger a Sidi Kacem', bmRegionHint: 'OK o CH + volver al plano de la ciudad  ·  Atrás cerrar',
        bk_k2: { fuel: 'Combustible', bus: 'Billete de autocar' },
        ld_tips2: ['Los autocares de la estación van a Asilah, Larache, Ksar El Kebir, Souk El Arbaa, Mechra Bel Ksiri, Douar Ouled Yahya y Sidi Kacem', 'Vigila el indicador: para en una gasolinera (surtidor naranja) y reposta', 'Aleja el mapa del todo para ver todas las ciudades y las carreteras entre ellas']
    },
    ar: {
        mi_fuel: 'محطات الوقود', mi_bus: 'محطات الحافلات',
        sh_fuel: 'محطة وقود', tp_fuel: 'محطة وقود %s', tp_bus: 'محطة حافلات %s', pr_fuel: 'ملء الخزان',
        n_fill: 'ملء الخزان', n_f100: 'وقود بـ 100 درهم', n_f200: 'وقود بـ 200 درهم',
        p_fill: 'ملء الخزان حتى آخره بسعر %d درهم للتر', p_f100: 'وقود بـ 100 درهم بسعر %d درهم للتر', p_f200: 'وقود بـ 200 درهم بسعر %d درهم للتر',
        n_bt: 'حافلة إلى %s  ·  %d كم', p_bt: 'مقعد في حافلة بين المدن، نحو %t من الطريق',
        st_driveIn: 'اقترب من المضخات بالسيارة', st_noTank: 'لا تحتاج وقوداً', st_wanted: 'تخلّص من الشرطة أولاً', st_shift: 'أنهِ مناوبتك أولاً',
        msg_fueled: 'امتلأ الخزان: %d لتر', msg_fuelLow: 'الوقود قليل: المضخات البرتقالية على الخريطة محطات وقود', msg_fuelOut: 'نفد الوقود: املأ الخزان في محطة وقود أو خذ مركبة أخرى',
        fuelHud: 'الوقود', tv_ride: 'في الحافلة إلى %s  ·  %t', tv_arrive: 'مرحباً بك في %s', tv_fail: 'تعذّر على الحافلة الوصول إلى %s. تم استرجاع ثمن التذكرة.',
        bmRegion: 'من طنجة إلى سيدي قاسم', bmRegionHint: 'OK أو CH + للعودة إلى خريطة المدينة  ·  رجوع إغلاق',
        bk_k2: { fuel: 'وقود', bus: 'تذكرة حافلة' },
        ld_tips2: ['حافلات المحطة تذهب إلى أصيلة والعرائش والقصر الكبير وسوق الأربعاء ومشرع بلقصيري ودوار أولاد يحيى وسيدي قاسم', 'راقب مؤشر الوقود: توقف في محطة وقود (المضخة البرتقالية) واملأ الخزان', 'صغّر الخريطة إلى آخرها لترى كل المدن والطرق بينها']
    }
};
