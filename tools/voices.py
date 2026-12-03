# Voices (owner 2026-12-03: "generate them, multiple versions to avoid repetitions"): the police radio's dispatch lines and
# the GPS's spoken directions in en / fr / es / ar, spoken by Piper's neural voices (https://github.com/rhasspy/piper, voices
# from huggingface.co/rhasspy/piper-voices; each voice's MODEL_CARD is kept in assets/LICENSES/voices/). Runs in the GitHub
# Action .github/workflows/voices.yml (the cloud session has no network for it):
#   radio: every line in every voice of the language (+ a second officer by pitch), band-limited like a handset, a squelch
#          click before and after, static under it -> assets/audio/voice/radio/<lang>_<line>_<v>.ogg
#   gps:   one clear voice per language -> assets/audio/voice/gps/<lang>_<line>.ogg
# assets/audio/voice/index.json lists what was made: { radio: { en: { line: n } }, gps: { en: [lines] } }
import json, os, subprocess, urllib.request

HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/'
RADIO_VOICES = {
    'en': ['en_US-ryan-medium', 'en_GB-alan-medium', 'en_US-joe-medium'],
    'fr': ['fr_FR-tom-medium', 'fr_FR-upmc-medium', 'fr_FR-siwis-medium'],
    'es': ['es_ES-davefx-medium', 'es_ES-sharvard-medium', 'es_MX-ald-medium'],
    'ar': ['ar_JO-kareem-medium', 'ar_JO-kareem-low'],
}
GPS_VOICE = {'en': 'en_US-lessac-medium', 'fr': 'fr_FR-siwis-medium', 'es': 'es_ES-sharvard-medium', 'ar': 'ar_JO-kareem-medium'}

# the dispatch lines (police.js: what happened -> one of these, a random voice); short, as a handset
RADIO = {
    'spotted': {
        'en': 'All units, suspect spotted. Moving in.', 'fr': "A toutes les unités, suspect repéré. On intervient.",
        'es': 'A todas las unidades, sospechoso localizado. Vamos para allá.', 'ar': 'إلى جميع الوحدات، تم رصد المشتبه به. نتحرك الآن.'},
    'pursuit': {
        'en': 'Unit in pursuit. Suspect vehicle, high speed.', 'fr': 'Unité en poursuite. Véhicule suspect, grande vitesse.',
        'es': 'Unidad en persecución. Vehículo sospechoso, alta velocidad.', 'ar': 'وحدة في مطاردة. سيارة المشتبه به بسرعة عالية.'},
    'onfoot': {
        'en': 'Suspect is on foot. Cut him off.', 'fr': 'Le suspect est à pied. Coupez-lui la route.',
        'es': 'El sospechoso va a pie. Cortadle el paso.', 'ar': 'المشتبه به راجل. اقطعوا عليه الطريق.'},
    'shots': {
        'en': 'Shots fired! Shots fired! Requesting backup.', 'fr': 'Coups de feu ! Coups de feu ! Demande de renfort.',
        'es': '¡Disparos! ¡Disparos! Solicito refuerzos.', 'ar': 'إطلاق نار! إطلاق نار! نطلب الدعم.'},
    'backup': {
        'en': 'Backup on the way. Two minutes out.', 'fr': 'Renfort en route. Deux minutes.',
        'es': 'Refuerzos en camino. A dos minutos.', 'ar': 'الدعم في الطريق. دقيقتان.'},
    'lost': {
        'en': 'We lost visual. Search the area.', 'fr': 'On a perdu le visuel. Fouillez le secteur.',
        'es': 'Hemos perdido el contacto visual. Peinad la zona.', 'ar': 'فقدنا الرؤية. فتشوا المنطقة.'},
    'search': {
        'en': 'All units, keep searching. He is still close.', 'fr': 'Toutes les unités, continuez les recherches. Il est encore près.',
        'es': 'Todas las unidades, seguid buscando. Sigue cerca.', 'ar': 'جميع الوحدات، واصلوا البحث. ما زال قريبا.'},
    'calloff': {
        'en': 'Search called off. Back to patrol.', 'fr': 'Recherches terminées. Retour en patrouille.',
        'es': 'Búsqueda cancelada. Volved a patrullar.', 'ar': 'تم إلغاء البحث. عودوا إلى الدورية.'},
    'heli': {
        'en': 'Air unit is up. Eyes in the sky.', 'fr': "L'hélicoptère décolle. On a des yeux en l'air.",
        'es': 'El helicóptero ha despegado. Tenemos ojos en el aire.', 'ar': 'المروحية في الجو. لدينا عين في السماء.'},
    'roadblock': {
        'en': 'Setting up a roadblock ahead.', 'fr': 'On installe un barrage devant.',
        'es': 'Montando un control de carretera más adelante.', 'ar': 'ننصب حاجزا في الأمام.'},
    'down': {
        'en': 'Officer down! Officer down!', 'fr': 'Agent à terre ! Agent à terre !',
        'es': '¡Agente herido! ¡Agente herido!', 'ar': 'شرطي مصاب! شرطي مصاب!'},
    'army': {
        'en': 'The army is moving in. Clear the streets.', 'fr': "L'armée intervient. Dégagez les rues.",
        'es': 'El ejército entra en acción. Despejad las calles.', 'ar': 'الجيش يتدخل. أخلوا الشوارع.'},
    'caught': {
        'en': 'Suspect in custody.', 'fr': 'Suspect interpellé.', 'es': 'Sospechoso detenido.', 'ar': 'تم القبض على المشتبه به.'},
    'stolen': {
        'en': 'Report of a stolen vehicle. All units, be advised.', 'fr': 'Signalement de véhicule volé. Avis à toutes les unités.',
        'es': 'Aviso de vehículo robado. Atención todas las unidades.', 'ar': 'بلاغ عن سيارة مسروقة. انتباه لجميع الوحدات.'},
    'witness': {
        'en': 'A witness called it in. Checking the description.', 'fr': 'Un témoin a appelé. On vérifie le signalement.',
        'es': 'Ha llamado un testigo. Comprobando la descripción.', 'ar': 'اتصل شاهد. نتحقق من الأوصاف.'},
}
# the GPS (nav.js: the next turn at 300 / 100 m and now, arriving, a new route)
GPS = {
    'l300': {'en': 'In three hundred metres, turn left.', 'fr': 'Dans trois cents mètres, tournez à gauche.', 'es': 'En trescientos metros, gire a la izquierda.', 'ar': 'بعد ثلاثمئة متر، انعطف يسارا.'},
    'r300': {'en': 'In three hundred metres, turn right.', 'fr': 'Dans trois cents mètres, tournez à droite.', 'es': 'En trescientos metros, gire a la derecha.', 'ar': 'بعد ثلاثمئة متر، انعطف يمينا.'},
    'l100': {'en': 'In one hundred metres, turn left.', 'fr': 'Dans cent mètres, tournez à gauche.', 'es': 'En cien metros, gire a la izquierda.', 'ar': 'بعد مئة متر، انعطف يسارا.'},
    'r100': {'en': 'In one hundred metres, turn right.', 'fr': 'Dans cent mètres, tournez à droite.', 'es': 'En cien metros, gire a la derecha.', 'ar': 'بعد مئة متر، انعطف يمينا.'},
    'l0': {'en': 'Turn left.', 'fr': 'Tournez à gauche.', 'es': 'Gire a la izquierda.', 'ar': 'انعطف يسارا.'},
    'r0': {'en': 'Turn right.', 'fr': 'Tournez à droite.', 'es': 'Gire a la derecha.', 'ar': 'انعطف يمينا.'},
    'keepl': {'en': 'Keep left.', 'fr': 'Serrez à gauche.', 'es': 'Manténgase a la izquierda.', 'ar': 'الزم اليسار.'},
    'keepr': {'en': 'Keep right.', 'fr': 'Serrez à droite.', 'es': 'Manténgase a la derecha.', 'ar': 'الزم اليمين.'},
    'straight': {'en': 'Continue straight ahead.', 'fr': 'Continuez tout droit.', 'es': 'Siga recto.', 'ar': 'استمر إلى الأمام.'},
    'uturn': {'en': 'When possible, make a U-turn.', 'fr': 'Dès que possible, faites demi-tour.', 'es': 'Cuando sea posible, cambie de sentido.', 'ar': 'عندما يكون ذلك ممكنا، استدر للخلف.'},
    'reroute': {'en': 'Recalculating.', 'fr': 'Recalcul de l’itinéraire.', 'es': 'Recalculando.', 'ar': 'إعادة حساب المسار.'},
    'start': {'en': 'Route set. Let’s go.', 'fr': 'Itinéraire prêt. C’est parti.', 'es': 'Ruta lista. Vamos.', 'ar': 'المسار جاهز. لننطلق.'},
    'arrived': {'en': 'You have arrived at your destination.', 'fr': 'Vous êtes arrivé à destination.', 'es': 'Ha llegado a su destino.', 'ar': 'لقد وصلت إلى وجهتك.'},
}

OUT = 'assets/audio/voice'
os.makedirs(OUT + '/radio', exist_ok=True); os.makedirs(OUT + '/gps', exist_ok=True)
os.makedirs('assets/LICENSES/voices', exist_ok=True); os.makedirs('/tmp/vm', exist_ok=True)

def voice_path(name):
    lang, rest = name.split('-', 1); fam = lang.split('_')[0]; spk, q = rest.rsplit('-', 1)
    base = f'{HF}{fam}/{lang}/{spk}/{q}/'
    p = f'/tmp/vm/{name}.onnx'
    if not os.path.exists(p):
        try:
            urllib.request.urlretrieve(base + name + '.onnx', p); urllib.request.urlretrieve(base + name + '.onnx.json', p + '.json')
            try: urllib.request.urlretrieve(base + 'MODEL_CARD', f'assets/LICENSES/voices/{name}.txt')
            except Exception: pass
        except Exception as e:
            print('no voice', name, e); return None
    return p

def say(model, text, wav, scale=1.0):
    r = subprocess.run(['piper', '--model', model, '--output_file', wav, '--length_scale', str(scale), '--sentence_silence', '0.1'],
                       input=text.encode('utf-8'), capture_output=True)
    return r.returncode == 0 and os.path.exists(wav)

def ff(args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + args, check=True)

index = {'radio': {}, 'gps': {}}
for lang, voices in RADIO_VOICES.items():
    index['radio'][lang] = {}
    models = [m for m in (voice_path(v) for v in voices) if m]
    for line, texts in RADIO.items():
        n = 0
        takes = [(m, 1.0, 0.92) for m in models] + [(models[0], 0.88, 1.0)]   # + the first voice faster, pitched (a second officer)
        for (m, pitch, scale) in takes:
            w = '/tmp/vm/t.wav'
            if not say(m, texts[lang], w, scale): continue
            o = f'{OUT}/radio/{lang}_{line}_{n}.ogg'
            hp = 380 + 60 * n; lp = 2900 - 150 * n
            # a handset: pitch, band-limited, driven a little, static under it, a click / squelch tail at both ends
            ff(['-i', w, '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.05:d=8', '-filter_complex',
                f'[0:a]aresample=22050,asetrate={int(22050 * pitch)},aresample=22050,highpass=f={hp},lowpass=f={lp},'
                'acompressor=threshold=0.08:ratio=8:attack=3:release=60,volume=2.2,alimiter=limit=0.8,'
                'adelay=120|120,apad=pad_dur=0.25[v];'
                f'[1:a]aresample=22050,highpass=f=900,lowpass=f=4200,volume=0.6[n];'
                '[v][n]amix=inputs=2:duration=first:weights=1 0.35,afade=t=in:d=0.02,'
                'areverse,afade=t=in:d=0.03,areverse,loudnorm=I=-18:TP=-2',
                '-ac', '1', '-ar', '22050', '-c:a', 'libvorbis', '-q:a', '2', o])
            n += 1
        index['radio'][lang][line] = n
    gm = voice_path(GPS_VOICE[lang])
    index['gps'][lang] = []
    if gm:
        for line, texts in GPS.items():
            w = '/tmp/vm/g.wav'
            if not say(gm, texts[lang], w, 1.0): continue
            ff(['-i', w, '-af', 'aresample=22050,highpass=f=90,loudnorm=I=-16:TP=-1.5,apad=pad_dur=0.1', '-ac', '1', '-ar', '22050',
                '-c:a', 'libvorbis', '-q:a', '3', f'{OUT}/gps/{lang}_{line}.ogg'])
            index['gps'][lang].append(line)

# every file levelled to the same peak (-1.5 dB): loudnorm alone left short GPS lines ~15 dB quieter
import glob, re
for f in glob.glob(OUT + '/*/*.ogg'):
    r = subprocess.run(['ffmpeg', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    m = re.search(r'max_volume: (-?[0-9.]+) dB', r)
    if m:
        ff(['-i', f, '-af', 'volume=%.2fdB' % (-1.5 - float(m.group(1))), '-ac', '1', '-ar', '22050', '-c:a', 'libvorbis', '-q:a', '2', '/tmp/vm/x.ogg'])
        os.replace('/tmp/vm/x.ogg', f)

json.dump(index, open(OUT + '/index.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(index)[:2000])
