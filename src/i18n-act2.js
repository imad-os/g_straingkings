// Act 2's screens and words (0.17.0 on): the safe, the heists (seen, the alarm, the disguise, the take), in four languages.
// Merged into TEXT by src/i18n.js. The story's lines are in assets/missions/act2.<lang>.json.
export const ACT2TXT = {
    en: {
        sf_title: 'The safe', sf_hint: '◀ ▶ turn the dial · A / OK set the number · B / Back step away', sf_open: 'Open!', sf_wrong: 'Wrong number (%n of 3)',
        mil_zone: 'Military zone. Keep out', mil_alarm: 'Alarm! The soldiers open fire', mil_air: 'Air base', mil_navy: 'Naval base', hs_seen: 'Seen', hs_alarm: 'The alarm is ringing!', hs_disguise: 'In uniform: the guards let you pass unless you come close',
        hs_take: 'The take', hs_cut: '%s: %p %', hs_yours: 'Yours',
        hs_safe: 'Crack the safe', bt_stop: 'Slow the boat down to get off', bt_title: 'On the boat', bt_board: 'Take the wheel', bt_leave: 'Step off', bt_far: 'Bring her in close to the shore to step off', hc_name: 'Light helicopter', hc_title: 'Flying', hc_board: 'Fly the helicopter', hc_leave: 'Get out', hc_exit: 'Get out', hc_land: 'Set it down on the ground to get out', hc_alt: 'height', hc_m: 'm', hc_up: 'Climb', hc_down: 'Descend', hc_stick: 'left stick fly and turn', hc_remote: '▲ ▼ fly · ◀ ▶ turn · CH + / − climb and descend · Play: view · OK get out'
    },
    fr: {
        sf_title: 'Le coffre', sf_hint: '◀ ▶ tourner la molette · A / OK valider le chiffre · B / Retour s’écarter', sf_open: 'Ouvert !', sf_wrong: 'Mauvais chiffre (%n sur 3)',
        mil_zone: 'Zone militaire. Défense d’entrer', mil_alarm: 'Alerte ! Les soldats ouvrent le feu', mil_air: 'Base aérienne', mil_navy: 'Base navale', hs_seen: 'Repéré', hs_alarm: 'L’alarme sonne !', hs_disguise: 'En uniforme : les gardes vous laissent passer si vous ne les approchez pas',
        hs_take: 'Le butin', hs_cut: '%s : %p %', hs_yours: 'Votre part',
        hs_safe: 'Ouvrir le coffre', bt_stop: 'Ralentissez pour descendre', bt_title: 'En bateau', bt_board: 'Prendre la barre', bt_leave: 'Descendre', bt_far: 'Approchez du rivage pour descendre', hc_name: 'Hélicoptère léger', hc_title: 'En vol', hc_board: 'Piloter l’hélicoptère', hc_leave: 'Descendre', hc_exit: 'Descendre', hc_land: 'Posez-le au sol pour descendre', hc_alt: 'hauteur', hc_m: 'm', hc_up: 'Monter', hc_down: 'Perdre de l’altitude', hc_stick: 'stick gauche avancer et tourner', hc_remote: '▲ ▼ avancer · ◀ ▶ tourner · CH + / − monter et descendre · Lecture : vue · OK descendre'
    },
    es: {
        sf_title: 'La caja fuerte', sf_hint: '◀ ▶ girar el dial · A / OK fijar el número · B / Atrás apartarse', sf_open: '¡Abierta!', sf_wrong: 'Número equivocado (%n de 3)',
        mil_zone: 'Zona militar. Prohibido el paso', mil_alarm: '¡Alarma! Los soldados abren fuego', mil_air: 'Base aérea', mil_navy: 'Base naval', hs_seen: 'Te han visto', hs_alarm: '¡Suena la alarma!', hs_disguise: 'De uniforme: los guardias te dejan pasar si no te acercas',
        hs_take: 'El botín', hs_cut: '%s: %p %', hs_yours: 'Tu parte',
        hs_safe: 'Abrir la caja fuerte', bt_stop: 'Reduzca para bajar', bt_title: 'En barco', bt_board: 'Tomar el timón', bt_leave: 'Bajar', bt_far: 'Acércate a la orilla para bajar', hc_name: 'Helicóptero ligero', hc_title: 'En vuelo', hc_board: 'Pilotar el helicóptero', hc_leave: 'Bajar', hc_exit: 'Bajar', hc_land: 'Pósalo en el suelo para bajar', hc_alt: 'altura', hc_m: 'm', hc_up: 'Subir', hc_down: 'Descender', hc_stick: 'stick izquierdo volar y girar', hc_remote: '▲ ▼ volar · ◀ ▶ girar · CH + / − subir y bajar · Play: vista · OK bajar'
    },
    ar: {
        sf_title: 'الخزنة', sf_hint: '◀ ▶ أدر القرص · A / OK ثبّت الرقم · B / رجوع ابتعد', sf_open: 'فُتحت!', sf_wrong: 'رقم خاطئ (%n من 3)',
        mil_zone: 'منطقة عسكرية. ممنوع الدخول', mil_alarm: 'إنذار! الجنود يطلقون النار', mil_air: 'القاعدة الجوية', mil_navy: 'القاعدة البحرية', hs_seen: 'رأوك', hs_alarm: 'جرس الإنذار يرن!', hs_disguise: 'بالزي الرسمي: يتركك الحراس تمر ما لم تقترب منهم',
        hs_take: 'الغنيمة', hs_cut: '%s: %p %', hs_yours: 'حصتك',
        hs_safe: 'افتح الخزنة', bt_stop: 'أبطئ القارب للنزول', bt_title: 'على القارب', bt_board: 'أمسك الدفة', bt_leave: 'انزل', bt_far: 'اقترب من الشاطئ لتنزل', hc_name: 'مروحية خفيفة', hc_title: 'طيران', hc_board: 'قُد المروحية', hc_leave: 'انزل', hc_exit: 'انزل', hc_land: 'اهبط على الأرض لتنزل', hc_alt: 'الارتفاع', hc_m: 'م', hc_up: 'صعود', hc_down: 'هبوط', hc_stick: 'العصا اليسرى للطيران والدوران', hc_remote: '▲ ▼ تقدّم ورجوع · ◀ ▶ دوران · CH + / − صعود وهبوط · تشغيل: المنظر · OK انزل'
    }
};
