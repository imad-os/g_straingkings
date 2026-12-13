// (0.53.0) the crimes' scenes and the arrest (src/sim/crimes.js, arrest.js): two more kinds of call, what the call card asks at each
// moment, what the one robbed says. Merged into TEXT by src/i18n.js; every string in en / fr / es / ar.
export const CRIMETXT = {
    en: {
        ck_snatch: 'Bag snatcher', ck_vandal: 'Car vandal',
        cs_rob: 'He is robbing someone: stop him', cs_fight: 'Two men fighting: break it up', cs_snatch: 'He is pulling a bag from someone: stop him', cs_vandal: 'He is smashing up a car: stop him', cs_stolen: 'The stolen car is on the GPS: catch up with it', cs_sus: 'He is trying the doors of a car: go and talk to him', cs_armed: 'Armed men are shooting: take cover',
        cs_drive: 'He is driving off: chase the car, ram it or box it in', cs_run: 'He is running: catch up with him', cs_shoot: 'He is fighting back: overpower him', cs_stop: 'He has stopped: order hands up', cs_cuff: 'He gives up: go to him and cuff him', cs_book: 'In handcuffs: search him, then arrest him',
        cs_drives: 'He is in the car: chase him!', cs_td: 'Takedown', cs_tdHint: 'Ram his car until the bar is full', cs_crash: 'He crashed! Get him', cs_cuffing: 'Putting the handcuffs on', cs_onFoot: 'Get out of the car to cuff him',
        c_booked: 'Arrested: a police car is coming for him',
        cs_victim: 'Victim', vic_run: ['That’s him! Stop him, he has my things!', 'He went that way! Please, catch him!'], vic_help: ['Thank you, officer! He came out of nowhere!', 'God bless you, officer. I was so scared.'],
    },
    fr: {
        ck_snatch: 'Vol à l’arraché', ck_vandal: 'Vandale de voitures',
        cs_rob: 'Il braque quelqu’un : arrêtez-le', cs_fight: 'Deux hommes se battent : séparez-les', cs_snatch: 'Il arrache le sac de quelqu’un : arrêtez-le', cs_vandal: 'Il démolit une voiture : arrêtez-le', cs_stolen: 'La voiture volée est sur le GPS : rattrapez-la', cs_sus: 'Il essaie les portières d’une voiture : allez lui parler', cs_armed: 'Des hommes armés tirent : mettez-vous à couvert',
        cs_drive: 'Il s’enfuit en voiture : poursuivez-la, percutez-la ou bloquez-la', cs_run: 'Il court : rattrapez-le', cs_shoot: 'Il se défend : maîtrisez-le', cs_stop: 'Il s’est arrêté : ordonnez les mains en l’air', cs_cuff: 'Il se rend : approchez et menottez-le', cs_book: 'Menotté : fouillez-le, puis arrêtez-le',
        cs_drives: 'Il est dans la voiture : poursuivez-le !', cs_td: 'Neutralisation', cs_tdHint: 'Percutez sa voiture jusqu’à remplir la barre', cs_crash: 'Il s’est crashé ! Attrapez-le', cs_cuffing: 'Vous lui passez les menottes', cs_onFoot: 'Sortez de la voiture pour le menotter',
        c_booked: 'Arrêté : une voiture de police vient le chercher',
        cs_victim: 'Victime', vic_run: ['C’est lui ! Arrêtez-le, il a mes affaires !', 'Il est parti par là ! Attrapez-le, je vous en prie !'], vic_help: ['Merci, monsieur l’agent ! Il est sorti de nulle part !', 'Dieu vous bénisse. J’ai eu tellement peur.'],
    },
    es: {
        ck_snatch: 'Tirón de bolso', ck_vandal: 'Vándalo de coches',
        cs_rob: 'Está atracando a alguien: detenlo', cs_fight: 'Dos hombres se pelean: sepáralos', cs_snatch: 'Le está arrancando el bolso a alguien: detenlo', cs_vandal: 'Está destrozando un coche: detenlo', cs_stolen: 'El coche robado está en el GPS: alcánzalo', cs_sus: 'Está probando las puertas de un coche: ve a hablar con él', cs_armed: 'Hombres armados disparan: ponte a cubierto',
        cs_drive: 'Huye en el coche: persíguelo, embístelo o ciérrale el paso', cs_run: 'Está corriendo: alcánzalo', cs_shoot: 'Se resiste: redúcelo', cs_stop: 'Se ha parado: ordena manos arriba', cs_cuff: 'Se rinde: acércate y espósalo', cs_book: 'Esposado: regístralo y detenlo',
        cs_drives: 'Está en el coche: ¡persíguelo!', cs_td: 'Derribo', cs_tdHint: 'Embiste su coche hasta llenar la barra', cs_crash: '¡Se ha estrellado! Atrápalo', cs_cuffing: 'Le estás poniendo las esposas', cs_onFoot: 'Sal del coche para esposarlo',
        c_booked: 'Detenido: un coche de policía viene a por él',
        cs_victim: 'Víctima', vic_run: ['¡Es él! ¡Deténgalo, tiene mis cosas!', '¡Se fue por allí! ¡Por favor, atrápelo!'], vic_help: ['¡Gracias, agente! ¡Salió de la nada!', 'Dios le bendiga, agente. Qué miedo he pasado.'],
    },
    ar: {
        ck_snatch: 'خطف حقيبة', ck_vandal: 'تخريب سيارة',
        cs_rob: 'إنه يسلب شخصاً: أوقفه', cs_fight: 'رجلان يتشاجران: فرّق بينهما', cs_snatch: 'إنه يخطف حقيبة شخص: أوقفه', cs_vandal: 'إنه يحطم سيارة: أوقفه', cs_stolen: 'السيارة المسروقة على الـGPS: الحق بها', cs_sus: 'إنه يجرب أبواب سيارة: اذهب وتحدث معه', cs_armed: 'مسلحون يطلقون النار: احتمِ',
        cs_drive: 'إنه يهرب بالسيارة: طاردها أو اصدمها أو حاصرها', cs_run: 'إنه يركض: الحق به', cs_shoot: 'إنه يقاوم: سيطر عليه', cs_stop: 'لقد توقف: مُره برفع يديه', cs_cuff: 'إنه يستسلم: اقترب منه وصفّد يديه', cs_book: 'يداه مصفدتان: فتشه ثم اعتقله',
        cs_drives: 'إنه في السيارة: طارده!', cs_td: 'إيقاف بالقوة', cs_tdHint: 'اصدم سيارته حتى يمتلئ الشريط', cs_crash: 'لقد تحطمت سيارته! أمسك به', cs_cuffing: 'أنت تضع له الأصفاد', cs_onFoot: 'انزل من السيارة لتصفيد يديه',
        c_booked: 'تم الاعتقال: سيارة شرطة قادمة لأخذه',
        cs_victim: 'الضحية', vic_run: ['إنه هو! أوقفوه، معه أغراضي!', 'ذهب من هناك! أرجوك أمسكه!'], vic_help: ['شكراً لك يا سيدي الشرطي! ظهر من العدم!', 'بارك الله فيك. كنت خائفاً جداً.'],
    },
};
