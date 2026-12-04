# Voices (owner 2026-12-03: "generate them, multiple versions to avoid repetitions"; 0.17.16: "produce TTS for NPCs and for Salma,
# very nice, Salma always the same voice, different from all NPCs; excitement, fear, joy; the police radio like actual radios"):
# spoken by Piper's neural voices (https://github.com/rhasspy/piper, voices from huggingface.co/rhasspy/piper-voices; each
# voice's MODEL_CARD is kept in assets/LICENSES/voices/). Runs in the GitHub Action .github/workflows/voices.yml:
#   talk:  the strangers' lines in four voices (m0 m1 f0 f1) and Salma's in her own (tools/voice-lines.json, from the game's
#          texts: tools/voice-lines.mjs), each with its emotion -> assets/audio/voice/talk/<lang>_<who>_<line>.ogg
#   radio: every dispatch line in the language's police voices (+ one by pitch), through a radio -> .../radio/<lang>_<line>_<v>.ogg
#   gps:   one clear voice per language -> assets/audio/voice/gps/<lang>_<line>.ogg
# Piper has no emotion control: an emotion is its pace and liveliness (length / noise scales), the pitch, a tremble and a drive.
# Arabic has only a man's Piper voice (ar_JO-kareem): Salma and the women there are that voice raised in pitch (an approximation).
# assets/audio/voice/index.json lists what was made: { radio: { en: { line: n } }, gps: { en: [lines] }, talk: { en: { who: [lines] } } }
import glob, json, os, shutil, subprocess, urllib.request, wave
import numpy as np

HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/'
SR = 22050
# who speaks: (voice, speaker of a many-speaker voice, pitch, pace)
SALMA = {'en': ('en_US-hfc_female-medium', None, 1.0, 1.0), 'fr': ('fr_FR-upmc-medium', 0, 1.02, 1.0),
         'es': ('es_MX-claude-high', None, 1.0, 1.0), 'ar': ('ar_JO-kareem-medium', None, 1.32, 1.04)}
PEOPLE = {
    'en': {'m0': ('en_US-bryce-medium', None, 1.0, 1.0), 'm1': ('en_US-kusal-medium', None, 0.97, 1.0),
           'f0': ('en_US-amy-medium', None, 1.0, 1.0), 'f1': ('en_GB-alba-medium', None, 0.98, 1.0)},
    'fr': {'m0': ('fr_FR-tom-medium', None, 1.0, 1.0), 'm1': ('fr_FR-upmc-medium', 1, 0.96, 1.0),
           'f0': ('fr_FR-siwis-medium', None, 1.0, 1.0), 'f1': ('fr_FR-siwis-medium', None, 0.89, 0.95)},
    'es': {'m0': ('es_ES-davefx-medium', None, 1.0, 1.0), 'm1': ('es_MX-ald-medium', None, 1.0, 1.0),
           'f0': ('es_AR-daniela-high', None, 1.0, 1.0), 'f1': ('es_ES-sharvard-medium', 1, 1.0, 1.0)},
    'ar': {'m0': ('ar_JO-kareem-medium', None, 0.92, 1.0), 'm1': ('ar_JO-kareem-medium', None, 1.05, 0.95),
           'f0': ('ar_JO-kareem-medium', None, 1.22, 1.0), 'f1': ('ar_JO-kareem-medium', None, 1.18, 1.14)},
}
RADIO_VOICES = {
    'en': [('en_US-ryan-medium', None), ('en_GB-alan-medium', None), ('en_US-joe-medium', None)],
    'fr': [('fr_FR-tom-medium', None), ('fr_FR-upmc-medium', 1), ('fr_FR-siwis-medium', None)],
    'es': [('es_ES-davefx-medium', None), ('es_ES-sharvard-medium', 0), ('es_MX-ald-medium', None)],
    'ar': [('ar_JO-kareem-medium', None), ('ar_JO-kareem-low', None)],
}
GPS_VOICE = {'en': ('en_US-lessac-medium', None), 'fr': ('fr_FR-siwis-medium', None), 'es': ('es_ES-sharvard-medium', 0), 'ar': ('ar_JO-kareem-medium', None)}
# an emotion: pace (length_scale: under 1 faster), noise_scale, noise_w, pitch, loudness dB under the peak, drive, ffmpeg filters
EMO = {
    'ok':      (1.00, 0.667, 0.80, 1.000, -3.0, 0.0, ''),
    'warm':    (1.00, 0.75, 0.90, 1.015, -3.0, 0.0, 'bass=g=2'),
    'happy':   (0.93, 0.82, 0.98, 1.055, -2.0, 0.0, 'treble=g=2'),
    'excited': (0.85, 0.90, 1.00, 1.090, -1.2, 1.4, 'treble=g=3'),
    'soft':    (1.12, 0.55, 0.75, 0.990, -7.0, 0.0, 'lowpass=f=6800'),
    'cold':    (1.07, 0.40, 0.55, 0.955, -4.0, 0.0, ''),
    'angry':   (0.87, 0.80, 0.90, 0.975, -2.6, 2.4, 'treble=g=4,acompressor=threshold=0.1:ratio=5:attack=4:release=90'),
    'scared':  (0.84, 0.92, 1.10, 1.080, -2.0, 0.0, 'vibrato=f=7.5:d=0.22'),
    'pain':    (0.98, 0.92, 1.05, 1.050, -3.0, 0.0, 'vibrato=f=5:d=0.38'),
    'scream':  (0.80, 0.92, 1.05, 1.170, -2.6, 2.6, 'vibrato=f=8:d=0.25,treble=g=4'),
    'whisper': (1.04, 0.50, 0.70, 1.000, -9.0, 0.0, 'highpass=f=260,lowpass=f=6000'),
}
URGENT = {'spotted', 'pursuit', 'onfoot', 'shots', 'down', 'heli', 'roadblock', 'army'}   # (the radio: shouted, faster, driven harder)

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
TMP = '/tmp/vm'

def voice_path(name):
    lang, rest = name.split('-', 1); fam = lang.split('_')[0]; spk, q = rest.rsplit('-', 1)
    base = f'{HF}{fam}/{lang}/{spk}/{q}/'
    p = f'{TMP}/{name}.onnx'
    if not os.path.exists(p):
        try:
            urllib.request.urlretrieve(base + name + '.onnx', p); urllib.request.urlretrieve(base + name + '.onnx.json', p + '.json')
            try: urllib.request.urlretrieve(base + 'MODEL_CARD', f'assets/LICENSES/voices/{name}.txt')
            except Exception: pass
        except Exception as e:
            print('no voice', name, e); return None
    return p

LOADED = {}
def say(name, speaker, text, wav, length=1.0, noise=0.667, noise_w=0.8):
    try:
        if name not in LOADED:
            from piper.voice import PiperVoice
            p = voice_path(name); LOADED[name] = PiperVoice.load(p) if p else None
        v = LOADED[name]
        if v is None: return False
        with wave.open(wav, 'wb') as f:
            v.synthesize(text, f, speaker_id=speaker, length_scale=length, noise_scale=noise, noise_w=noise_w, sentence_silence=0.12)
        return True
    except Exception as e:
        print('not said', name, text[:40], e); return False

def ff(args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + args, check=True)

def read(wav):
    with wave.open(wav, 'rb') as f:
        return np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0

def encode(x, path, rate=SR, q=2):
    w = TMP + '/e.wav'
    with wave.open(w, 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
    ff(['-i', w, '-ac', '1', '-ar', str(rate), '-c:a', 'libvorbis', '-q:a', str(q), path])

def shaped(wav, pitch, filters):
    # pitch moved without changing how long it lasts, then the filters; back as samples at SR
    o = TMP + '/s.wav'
    chain = f'aresample={SR},asetrate={int(SR * pitch)},aresample={SR},atempo={1 / pitch:.4f}' + (',' + filters if filters else '')
    ff(['-i', wav, '-af', chain, '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', o])
    return read(o)

def level(x, db):
    m = np.max(np.abs(x)) if len(x) else 0
    return x * (10 ** (db / 20) / m) if m > 1e-4 else x

def drive(x, k):
    return np.tanh(level(x, 0) * k) / np.tanh(k) if k > 0 else x

# a line face to face
def talk_take(who, text, emo, path):
    name, speaker, pitch, pace = who
    L, ns, nw, p, db, k, filters = EMO[emo]
    w = TMP + '/t.wav'
    if not say(name, speaker, text, w, L * pace, ns, nw): return False
    x = shaped(w, pitch * p, 'highpass=f=70' + (',' + filters if filters else ''))
    x = level(drive(x, k), db)
    n = int(SR * 0.012); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    encode(x, path, 16000, 1)
    return True

def band(x, lo, hi):
    # a soft-edged band-pass (the whole clip at once)
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    g = 1 / (1 + (lo / np.maximum(f, 1)) ** 6) / (1 + (f / hi) ** 8)
    return np.fft.irfft(F * g, len(x))

def tone(freq, secs, amp):
    t = np.arange(int(SR * secs)) / SR; y = np.sin(2 * np.pi * freq * t) * amp
    n = int(SR * 0.004); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
    return y

def hiss(rng, secs, amp, lo=700, hi=3600):
    n = int(round(SR * secs)); y = band(rng.standard_normal(n + 512), lo, hi)[:n]
    return y / (np.std(y) + 1e-9) * amp

# a voice through a police radio: the key click and squelch opening, the voice narrow, squashed, overdriven and coarse, static
# and crackle under it, the signal fluttering and now and then breaking up, then the end beep and the squelch tail
def radio(v, urgent, seed):
    rng = np.random.default_rng(seed)
    v = level(band(v, 480, 2700), 0)
    env = np.sqrt(np.convolve(v * v, np.ones(900) / 900, 'same')) + 0.04
    v = level(v / env ** 0.65, 0)                                    # (the handset's gain control: all of it loud)
    v = drive(v, 4.8 if urgent else 3.2)
    held = np.repeat(v[::3], 3)[:len(v)]                             # (coarse: every third sample held, in 8 bits)
    v = 0.62 * v + 0.38 * np.round(held * 110) / 110
    v = level(band(v, 430, 2900), -2.5)
    t = np.arange(len(v)) / SR
    v *= 1 + 0.10 * np.sin(2 * np.pi * (4.2 + rng.random() * 3) * t + rng.random() * 6)
    for _ in range(1 + int(rng.random() * 2) if len(v) > SR else 0):  # (the signal breaking up)
        a = int(rng.random() * (len(v) - SR // 10)); n = int(SR * (0.018 + rng.random() * 0.03))
        v[a:a + n] = v[a:a + n] * 0.15 + hiss(rng, n / SR, 0.12)[:n]
    v += hiss(rng, len(v) / SR, 0.032)[:len(v)]
    for _ in range(int(len(v) / SR * 4)):                             # (crackle)
        a = int(rng.random() * (len(v) - 60)); v[a:a + 40] += rng.standard_normal(40) * 0.14 * np.linspace(1, 0, 40)
    v = band(v, 380, 3100)                                            # (all of it through the one narrow channel)
    open_ = np.concatenate([tone(180, 0.012, 0.7), hiss(rng, 0.07, 0.20), tone(1250 if not urgent else 1600, 0.055, 0.28), hiss(rng, 0.035, 0.05)])
    tail = hiss(rng, 0.19, 0.30); tail *= np.linspace(1, 0.25, len(tail))
    end = np.concatenate([hiss(rng, 0.05, 0.04), tone(1750, 0.065, 0.30), tone(1380, 0.065, 0.30), tail, tone(140, 0.014, 0.5)])
    if urgent:                                                        # (an alert tone before an urgent call)
        open_ = np.concatenate([tone(960, 0.09, 0.30), tone(1280, 0.09, 0.30), open_])
    return level(np.concatenate([open_, v, end]), -2.5)

def main():
    for d in ('radio', 'gps', 'talk'):
        shutil.rmtree(f'{OUT}/{d}', ignore_errors=True); os.makedirs(f'{OUT}/{d}')
    os.makedirs('assets/LICENSES/voices', exist_ok=True); os.makedirs(TMP, exist_ok=True)
    index = {'radio': {}, 'gps': {}, 'talk': {}}
    for lang, voices in RADIO_VOICES.items():
        index['radio'][lang] = {}
        for line, texts in RADIO.items():
            n = 0; hot = line in URGENT
            takes = [(m, s, 1.0) for m, s in voices] + [(voices[0][0], voices[0][1], 0.9)]   # + the first voice pitched (a second officer)
            for (m, s, pitch) in takes:
                w = TMP + '/r.wav'
                if not say(m, s, texts[lang], w, 0.80 if hot else 0.93, 0.9 if hot else 0.7, 1.0 if hot else 0.8): continue
                x = shaped(w, pitch * (1.085 if hot else 1.0), '')
                encode(radio(x, hot, 100 * len(line) + n + len(lang)), f'{OUT}/radio/{lang}_{line}_{n}.ogg')
                n += 1
            index['radio'][lang][line] = n
        name, speaker = GPS_VOICE[lang]; index['gps'][lang] = []
        for line, texts in GPS.items():
            w = TMP + '/g.wav'
            if not say(name, speaker, texts[lang], w): continue
            encode(level(shaped(w, 1.0, 'highpass=f=90,apad=pad_dur=0.1'), -1.5), f'{OUT}/gps/{lang}_{line}.ogg')
            index['gps'][lang].append(line)
    lines = json.load(open('tools/voice-lines.json', encoding='utf-8'))
    for lang, T in lines.items():
        index['talk'][lang] = {}
        cast = [('salma', SALMA[lang], T['salma'])] + [(k, v, T['npc']) for k, v in PEOPLE[lang].items()]
        for who, voice, said in cast:
            index['talk'][lang][who] = [k for k, (text, emo) in said.items() if talk_take(voice, text, emo, f'{OUT}/talk/{lang}_{who}_{k}.ogg')]
            print(lang, who, len(index['talk'][lang][who]), 'of', len(said))
    json.dump(index, open(OUT + '/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    missing = [f'{l} {w}' for l, T in index['talk'].items() for w, k in T.items() if not k]
    if missing: raise SystemExit('no lines for: ' + ', '.join(missing))

if __name__ == '__main__':
    main()
