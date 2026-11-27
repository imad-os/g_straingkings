/* Strait Kings: TV test (0.0.x).
 * Measures what this TV can draw and compute, so the game's budgets (docs/DESIGN.md) fit the real hardware:
 * screen refresh, draw calls, triangles, pixel speed at 4 resolutions, uploads, a city street like the game's
 * (5 set-ups), shader building, game logic speed, sound formats, workers and gzip unpacking.
 * One requestAnimationFrame loop; nothing is allocated inside the measured frames (typed arrays and objects made at load).
 * Results: on screen, sent with MyPC.report at the end, and with MyPC.bug when the player presses "Send to developer"
 * (read them back with `node tools/results.mjs`). Dev: `?quick` = a short run for automated checks. */
(function () {
    'use strict';
    var VERSION = '0.0.3';
    var QUICK = /[?&]quick\b/.test(location.search);
    var WARM = QUICK ? 2 : 15, MEAS = QUICK ? 6 : 50, CITY_WARM = QUICK ? 2 : 30, CITY_FRAMES = QUICK ? 8 : 330;
    var CPU_STEPS = QUICK ? 20 : 120, N60 = QUICK ? 12 : 240, N30 = QUICK ? 8 : 120, NBARS = QUICK ? 12 : 300;

    var TEXT = {
        en: {
            sub: 'TV test', intro: 'This test measures what this TV can draw, so the game is built to run smoothly on it. It takes about 2 minutes. The picture will flicker and move: that is normal.',
            start: 'Start the test', hint: 'A: choose  ·  B: back', step: 'Test {n} of {m}', stop: 'B: stop', results: 'Results', again: 'Run again', send: 'Send to developer',
            sending: 'Sending…', sent: 'Sent. Code: {id} (give it to Claude)', notsent: 'Not sent ({code})', standalone: 'Open it from My PC on the TV to send it',
            nogl: 'WebGL 2 is not available on this device', yes: 'yes', no: 'no', ok: 'OK', tight: 'tight', slow: 'too slow', none: 'not supported',
            perf: 'Performance', bal: 'Balanced', qual: 'Quality', tv: 'TV', gpu: 'Graphics chip', cores: 'cores', atHz: 'at {hz} FPS',
            refresh: 'Screen refresh', feats: 'Graphics features', draws: 'Draw calls', tris: 'Triangles', fill: 'Pixel speed (full screens per frame)',
            upload: 'Uploads per frame', city: 'City street', shaders: 'Shader building', cpu: 'Game logic step', audio: 'Sound formats', more: 'Workers and unpacking',
            crowd: 'Animated crowd', floatfb: 'Float targets', buffer: 'buffer', texture: 'texture', parallel: 'parallel', now: 'now',
            smooth: 'Smoothness test (1 min)', full: 'Full test (3 min)', present: 'Drawing paths', normalD: 'Normal drawing', lowD: 'Low-latency drawing', tearQ: 'While the white bars moved, did the picture tear (bars cut into pieces)?', clean: 'No, clean', torn: 'Yes, torn', late: 'late',
            standin: 'The shapes in this test are plain stand-ins for measuring speed, not the game’s art.', pace: 'Frame pacing',
            empty: 'Empty screen', nodraw: 'no drawing', nooverlay: 'no panel', lowlat: 'low latency', at30: 'locked 30', gpu1: 'chip'
        },
        fr: {
            sub: 'Test de la TV', intro: 'Ce test mesure ce que cette TV peut afficher, pour que le jeu tourne sans saccades dessus. Il dure environ 2 minutes. L’image va clignoter et bouger : c’est normal.',
            start: 'Lancer le test', hint: 'A : choisir  ·  B : retour', step: 'Test {n} sur {m}', stop: 'B : arrêter', results: 'Résultats', again: 'Relancer', send: 'Envoyer au développeur',
            sending: 'Envoi…', sent: 'Envoyé. Code : {id} (à donner à Claude)', notsent: 'Non envoyé ({code})', standalone: 'Ouvrez-le depuis My PC sur la TV pour l’envoyer',
            nogl: 'WebGL 2 n’est pas disponible sur cet appareil', yes: 'oui', no: 'non', ok: 'OK', tight: 'juste', slow: 'trop lent', none: 'non pris en charge',
            perf: 'Performance', bal: 'Équilibré', qual: 'Qualité', tv: 'TV', gpu: 'Puce graphique', cores: 'cœurs', atHz: 'à {hz} i/s',
            refresh: 'Rafraîchissement de l’écran', feats: 'Fonctions graphiques', draws: 'Appels de dessin', tris: 'Triangles', fill: 'Vitesse des pixels (écrans entiers par image)',
            upload: 'Envois par image', city: 'Rue de la ville', shaders: 'Préparation des shaders', cpu: 'Étape de logique du jeu', audio: 'Formats audio', more: 'Workers et décompression',
            crowd: 'Foule animée', floatfb: 'Cibles flottantes', buffer: 'tampon', texture: 'texture', parallel: 'parallèle', now: 'en cours',
            smooth: 'Test de fluidité (1 min)', full: 'Test complet (3 min)', present: 'Façons de dessiner', normalD: 'Dessin normal', lowD: 'Dessin faible latence', tearQ: 'Pendant que les barres blanches bougeaient, l’image s’est-elle déchirée (barres coupées en morceaux) ?', clean: 'Non, net', torn: 'Oui, déchiré', late: 'en retard',
            standin: 'Les formes de ce test sont de simples doublures pour mesurer la vitesse, pas les graphismes du jeu.', pace: 'Régularité des images',
            empty: 'Écran vide', nodraw: 'sans dessin', nooverlay: 'sans panneau', lowlat: 'faible latence', at30: 'bloqué à 30', gpu1: 'puce'
        },
        es: {
            sub: 'Prueba de la TV', intro: 'Esta prueba mide lo que este televisor puede dibujar, para que el juego funcione con fluidez en él. Dura unos 2 minutos. La imagen parpadeará y se moverá: es normal.',
            start: 'Empezar la prueba', hint: 'A: elegir  ·  B: volver', step: 'Prueba {n} de {m}', stop: 'B: parar', results: 'Resultados', again: 'Repetir', send: 'Enviar al desarrollador',
            sending: 'Enviando…', sent: 'Enviado. Código: {id} (dáselo a Claude)', notsent: 'No enviado ({code})', standalone: 'Ábrelo desde My PC en la TV para enviarlo',
            nogl: 'WebGL 2 no está disponible en este dispositivo', yes: 'sí', no: 'no', ok: 'OK', tight: 'justo', slow: 'demasiado lento', none: 'no compatible',
            perf: 'Rendimiento', bal: 'Equilibrado', qual: 'Calidad', tv: 'TV', gpu: 'Chip gráfico', cores: 'núcleos', atHz: 'a {hz} FPS',
            refresh: 'Frecuencia de la pantalla', feats: 'Funciones gráficas', draws: 'Llamadas de dibujo', tris: 'Triángulos', fill: 'Velocidad de píxeles (pantallas por imagen)',
            upload: 'Envíos por imagen', city: 'Calle de la ciudad', shaders: 'Preparación de shaders', cpu: 'Paso de lógica del juego', audio: 'Formatos de sonido', more: 'Workers y descompresión',
            crowd: 'Multitud animada', floatfb: 'Destinos flotantes', buffer: 'búfer', texture: 'textura', parallel: 'paralelo', now: 'ahora',
            smooth: 'Prueba de fluidez (1 min)', full: 'Prueba completa (3 min)', present: 'Formas de dibujar', normalD: 'Dibujo normal', lowD: 'Dibujo de baja latencia', tearQ: 'Mientras se movían las barras blancas, ¿se rompió la imagen (barras cortadas en trozos)?', clean: 'No, limpia', torn: 'Sí, rota', late: 'tarde',
            standin: 'Las formas de esta prueba son simples sustitutos para medir la velocidad, no los gráficos del juego.', pace: 'Regularidad de imágenes',
            empty: 'Pantalla vacía', nodraw: 'sin dibujo', nooverlay: 'sin panel', lowlat: 'baja latencia', at30: 'fijo a 30', gpu1: 'chip'
        },
        ar: {
            sub: 'اختبار التلفاز', intro: 'يقيس هذا الاختبار ما يستطيع هذا التلفاز رسمه، حتى تُبنى اللعبة لتعمل عليه بسلاسة. يستغرق حوالي دقيقتين. ستومض الصورة وتتحرك: هذا طبيعي.',
            start: 'ابدأ الاختبار', hint: 'A: اختيار  ·  B: رجوع', step: 'الاختبار {n} من {m}', stop: 'B: إيقاف', results: 'النتائج', again: 'أعد الاختبار', send: 'أرسل إلى المطور',
            sending: 'جارٍ الإرسال…', sent: 'تم الإرسال. الرمز: {id} (أعطه لـ Claude)', notsent: 'لم يُرسل ({code})', standalone: 'افتحه من My PC على التلفاز لإرساله',
            nogl: 'WebGL 2 غير متاح على هذا الجهاز', yes: 'نعم', no: 'لا', ok: 'جيد', tight: 'بالكاد', slow: 'بطيء جدا', none: 'غير مدعوم',
            perf: 'الأداء', bal: 'متوازن', qual: 'الجودة', tv: 'التلفاز', gpu: 'معالج الرسوم', cores: 'أنوية', atHz: 'عند {hz} إطارا/ث',
            refresh: 'تحديث الشاشة', feats: 'ميزات الرسوم', draws: 'أوامر الرسم', tris: 'المثلثات', fill: 'سرعة البكسلات (شاشات كاملة لكل إطار)',
            upload: 'الإرسال لكل إطار', city: 'شارع المدينة', shaders: 'تجهيز المظللات', cpu: 'خطوة منطق اللعبة', audio: 'صيغ الصوت', more: 'العمال وفك الضغط',
            crowd: 'حشد متحرك', floatfb: 'أهداف عائمة', buffer: 'ذاكرة', texture: 'نسيج', parallel: 'متواز', now: 'الآن',
            smooth: 'اختبار السلاسة (دقيقة)', full: 'الاختبار الكامل (3 دقائق)', present: 'طرق الرسم', normalD: 'رسم عادي', lowD: 'رسم سريع الاستجابة', tearQ: 'أثناء تحرك الأشرطة البيضاء، هل تمزقت الصورة (أشرطة مقطعة)؟', clean: 'لا، سليمة', torn: 'نعم، ممزقة', late: 'متأخرة',
            standin: 'الأشكال في هذا الاختبار بدائل بسيطة لقياس السرعة، وليست رسومات اللعبة.', pace: 'انتظام الإطارات',
            empty: 'شاشة فارغة', nodraw: 'بلا رسم', nooverlay: 'بلا لوحة', lowlat: 'استجابة سريعة', at30: 'مثبت على 30', gpu1: 'المعالج'
        }
    };
    var t = TEXT.en, info = null;
    function fmt(s, k, v) { return s.replace('{' + k + '}', v); }

    // ------------------------------------------------------------------ DOM
    var canvas, gl, ui, runBox, runStep, runName, runNow, runBar, screenEl = null, buttons = [], focus = 0, statusEl = null;
    var mode = 'boot';                 // boot | title | test | results
    function el(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
    function clearScreen() { if (screenEl) { ui.removeChild(screenEl); screenEl = null; } buttons = []; focus = 0; statusEl = null; }
    function button(label, id, parent) { var b = el('div', 'btn', label, parent); b.dataset.id = id; b.addEventListener('click', onClick); buttons.push(b); return b; }
    function onClick(e) { for (var i = 0; i < buttons.length; i++) if (buttons[i] === e.currentTarget) { focus = i; paintFocus(); activate(); } }
    function paintFocus() { for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle('f', i === focus); }

    function showTitle() {
        mode = 'title'; clearScreen(); runBox.style.display = 'none';
        screenEl = el('div', 'card title', null, ui);
        el('div', 'logo', 'STRAIT KINGS', screenEl);
        el('div', 'sub', t.sub + '  ·  ' + VERSION, screenEl);
        el('p', 'intro', t.intro, screenEl);
        el('p', 'note', t.standin, screenEl);
        var row = el('div', 'btns', null, screenEl);
        button(t.smooth, 'smooth', row); button(t.full, 'full', row);
        el('div', 'hint', t.hint, screenEl);
        paintFocus();
        if (MyPC.apiLevel >= 17) MyPC.back(false);          // Back on the first screen opens My PC's menu
        size(640, 360);
    }

    function showRun() {
        if (MyPC.apiLevel >= 17) MyPC.back(true);           // Back stops the test (our own "back")
        runBox.style.display = 'block';
        runStep.textContent = fmt(fmt(t.step, 'n', si + 1), 'm', STAGES.length) + '  ·  ' + t.stop;
        runName.textContent = t[STAGES[si].key];
        runNow.textContent = '';
        runBar.style.transform = 'scaleX(' + (si / STAGES.length).toFixed(3) + ')';
    }
    function showNow(text) { runNow.textContent = t.now + ': ' + text; }

    // ------------------------------------------------------------------ maths (column-major mat4, no allocation)
    var PROJ = new Float32Array(16), VIEW = new Float32Array(16), VP = new Float32Array(16);
    function persp(o, fovy, asp, n, f) {
        var q = 1 / Math.tan(fovy / 2); o.fill(0);
        o[0] = q / asp; o[5] = q; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    }
    function lookAt(o, ex, ey, ez, cx, cy, cz) {
        var fx = cx - ex, fy = cy - ey, fz = cz - ez, l = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= l; fy /= l; fz /= l;
        var sx = -fz, sz = fx; l = Math.sqrt(sx * sx + sz * sz); sx /= l; sz /= l;
        var ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
        o[0] = sx; o[4] = 0; o[8] = sz; o[1] = ux; o[5] = uy; o[9] = uz; o[2] = -fx; o[6] = -fy; o[10] = -fz;
        o[3] = 0; o[7] = 0; o[11] = 0; o[12] = -(sx * ex + sz * ez); o[13] = -(ux * ex + uy * ey + uz * ez); o[14] = fx * ex + fy * ey + fz * ez; o[15] = 1;
    }
    function mul(o, a, b) {
        for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++)
            o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    var eyeX = 0, eyeY = 0, eyeZ = 0;
    function camera(ex, ey, ez, cx, cy, cz, asp, far) { eyeX = ex; eyeY = ey; eyeZ = ez; persp(PROJ, 1.05, asp, 0.5, far); lookAt(VIEW, ex, ey, ez, cx, cy, cz); mul(VP, PROJ, VIEW); }

    // ------------------------------------------------------------------ shaders
    var VS_HEAD = '#version 300 es\nprecision highp float;\n';
    var FS_HEAD = '#version 300 es\nprecision mediump float;\n';
    var LIT_FS = FS_HEAD +
        'uniform vec3 u_sun; uniform vec3 u_fogc; uniform vec2 u_fog;\n' +
        'in vec3 v_n; in float v_d; in vec3 v_c; out vec4 o;\n' +
        'void main(){ float l = 0.45 + 0.55 * max(dot(normalize(v_n), u_sun), 0.0);\n' +
        ' float f = clamp((v_d - u_fog.x) / (u_fog.y - u_fog.x), 0.0, 1.0); o = vec4(mix(v_c * l, u_fogc, f), 1.0); }';
    var SRC = {
        solid: [VS_HEAD +
            'uniform mat4 u_vp; uniform vec4 u_pos; uniform vec3 u_col; uniform vec3 u_eye;\n' +
            'layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm;\n' +
            'out vec3 v_n; out float v_d; out vec3 v_c;\n' +
            'void main(){ vec3 p = a_pos * u_pos.w + u_pos.xyz; v_n = a_nrm; v_c = u_col; v_d = distance(p, u_eye); gl_Position = u_vp * vec4(p, 1.0); }', LIT_FS],
        inst: [VS_HEAD +
            'uniform mat4 u_vp; uniform vec3 u_eye;\n' +
            'layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=4) in vec4 i_off; layout(location=5) in vec3 i_col;\n' +
            'out vec3 v_n; out float v_d; out vec3 v_c;\n' +
            'void main(){ float c = cos(i_off.w), s = sin(i_off.w);\n' +
            ' vec3 p = vec3(c * a_pos.x + s * a_pos.z, a_pos.y, -s * a_pos.x + c * a_pos.z) + i_off.xyz;\n' +
            ' v_n = vec3(c * a_nrm.x + s * a_nrm.z, a_nrm.y, -s * a_nrm.x + c * a_nrm.z); v_c = i_col; v_d = distance(p, u_eye);\n' +
            ' gl_Position = u_vp * vec4(p, 1.0); }', LIT_FS],
        crowd: [VS_HEAD +
            'uniform mat4 u_vp; uniform vec3 u_eye; uniform highp sampler2D u_bones; uniform float u_t;\n' +
            'layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in float a_bone;\n' +
            'layout(location=4) in vec4 i_off; layout(location=5) in vec3 i_col; layout(location=6) in vec2 i_anim;\n' +
            'out vec3 v_n; out float v_d; out vec3 v_c;\n' +
            'void main(){ int f = int(mod(u_t * 30.0 * i_anim.y + i_anim.x * 30.0, 30.0)); int b = int(a_bone + 0.5) * 3;\n' +
            ' vec4 r0 = texelFetch(u_bones, ivec2(b, f), 0), r1 = texelFetch(u_bones, ivec2(b + 1, f), 0), r2 = texelFetch(u_bones, ivec2(b + 2, f), 0);\n' +
            ' vec4 q = vec4(a_pos, 1.0); vec3 lp = vec3(dot(r0, q), dot(r1, q), dot(r2, q));\n' +
            ' vec4 qn = vec4(a_nrm, 0.0); vec3 ln = vec3(dot(r0, qn), dot(r1, qn), dot(r2, qn));\n' +
            ' float c = cos(i_off.w), s = sin(i_off.w);\n' +
            ' vec3 p = vec3(c * lp.x + s * lp.z, lp.y, -s * lp.x + c * lp.z) + i_off.xyz;\n' +
            ' v_n = vec3(c * ln.x + s * ln.z, ln.y, -s * ln.x + c * ln.z);\n' +
            ' v_c = a_bone < 0.5 ? i_col : (a_bone < 1.5 ? vec3(0.55, 0.4, 0.3) : (a_bone < 3.5 ? i_col.zxy * 0.6 : vec3(0.55, 0.4, 0.3)));\n' +
            ' v_d = distance(p, u_eye); gl_Position = u_vp * vec4(p, 1.0); }', LIT_FS],
        facade: [VS_HEAD +
            'uniform mat4 u_vp; uniform vec3 u_eye;\n' +
            'layout(location=0) in vec3 a_pos; layout(location=1) in vec3 a_nrm; layout(location=2) in vec2 a_uv; layout(location=3) in vec3 a_col;\n' +
            'out vec3 v_n; out float v_d; out vec3 v_c; out vec2 v_uv;\n' +
            'void main(){ v_n = a_nrm; v_c = a_col; v_uv = a_uv; v_d = distance(a_pos, u_eye); gl_Position = u_vp * vec4(a_pos, 1.0); }',
            FS_HEAD +
            'uniform vec3 u_sun; uniform vec3 u_fogc; uniform vec2 u_fog; uniform float u_night;\n' +
            'in vec3 v_n; in float v_d; in vec3 v_c; in vec2 v_uv; out vec4 o;\n' +
            'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
            'void main(){ vec2 g = v_uv / vec2(4.0, 3.2); vec2 cell = floor(g); vec2 f = fract(g);\n' +
            ' float wall = 1.0 - step(0.5, abs(v_n.y));\n' +
            ' float win = wall * step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.86) * step(1.0, cell.y);\n' +
            ' float r = h(cell + floor(v_c.xy * 31.0 + 0.5));\n' +   // rounded: an interpolated value would make per-pixel noise
            ' vec3 glass = mix(vec3(0.12, 0.16, 0.2), vec3(0.3, 0.36, 0.42), r);\n' +
            ' vec3 lit = mix(vec3(1.0, 0.78, 0.45), vec3(0.75, 0.85, 1.0), h(cell.yx));\n' +
            ' float on = step(0.45, r) * u_night;\n' +
            ' float l = 0.45 + 0.55 * max(dot(normalize(v_n), u_sun), 0.0);\n' +
            ' vec3 c = mix(v_c * l * (1.0 - 0.6 * u_night), glass * l * (1.0 - 0.5 * u_night) + lit * on, win);\n' +
            ' float fo = clamp((v_d - u_fog.x) / (u_fog.y - u_fog.x), 0.0, 1.0); o = vec4(mix(c, u_fogc, fo), 1.0); }'],
        sky: [VS_HEAD +
            'void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }',
            FS_HEAD +
            'uniform vec2 u_res; uniform float u_night; uniform vec3 u_fogc; out vec4 o;\n' +
            'void main(){ float y = gl_FragCoord.y / u_res.y; vec3 top = mix(vec3(0.25, 0.45, 0.8), vec3(0.02, 0.03, 0.08), u_night);\n' +
            ' o = vec4(mix(u_fogc, top, smoothstep(0.35, 1.0, y)), 1.0); }'],
        glow: [VS_HEAD +
            'uniform mat4 u_vp; layout(location=0) in vec3 a_pos; layout(location=4) in vec4 i_off; layout(location=5) in vec3 i_col;\n' +
            'out vec2 v_q; out vec3 v_c;\n' +
            'void main(){ v_q = a_pos.xz; v_c = i_col; gl_Position = u_vp * vec4(vec3(a_pos.x * i_off.w, 0.04, a_pos.z * i_off.w) + i_off.xyz, 1.0); }',
            FS_HEAD +
            'uniform float u_night; in vec2 v_q; in vec3 v_c; out vec4 o;\n' +
            'void main(){ float d = max(1.0 - dot(v_q, v_q), 0.0); o = vec4(v_c * d * d * u_night, 1.0); }'],
        fill: [VS_HEAD +
            'void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }',
            FS_HEAD +
            'uniform float u_layer; uniform vec2 u_res; uniform float u_t; out vec4 o;\n' +
            'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
            'void main(){ vec2 uv = gl_FragCoord.xy / u_res * vec2(40.0, 20.0) + u_layer * 1.7; vec2 cell = floor(uv); vec2 f = fract(uv);\n' +
            ' float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.25, f.y) * step(f.y, 0.85);\n' +
            ' float lit = step(0.55, h(cell + u_layer));\n' +
            ' vec3 wall = mix(vec3(0.8, 0.75, 0.65), vec3(0.6, 0.55, 0.5), h(cell.yy));\n' +
            ' vec3 c = mix(wall, mix(vec3(0.1, 0.15, 0.2), vec3(1.0, 0.8, 0.4), lit * u_t), win);\n' +
            ' float l = 0.6 + 0.4 * sin(uv.x * 0.1); float fog = clamp(gl_FragCoord.y / u_res.y, 0.0, 1.0);\n' +
            ' o = vec4(mix(c * l, vec3(0.6, 0.7, 0.8), fog * 0.5) * 0.06, 1.0); }'],
        blit: [VS_HEAD +
            'out vec2 v_uv; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); v_uv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }',
            FS_HEAD + 'uniform sampler2D u_tex; in vec2 v_uv; out vec4 o; void main(){ o = texture(u_tex, v_uv); }'],
        vtf: [VS_HEAD +
            'uniform highp sampler2D u_tex; out vec4 v_c; void main(){ v_c = texelFetch(u_tex, ivec2(2, 0), 0); gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }',
            '#version 300 es\nprecision highp float;\nin vec4 v_c; out vec4 o; void main(){ o = v_c; }']
    };
    var P = {};
    function compile(vs, fs, check) {
        var p = gl.createProgram(), v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER);
        gl.shaderSource(v, vs); gl.compileShader(v); gl.shaderSource(f, fs); gl.compileShader(f);
        gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
        if (check && !gl.getProgramParameter(p, gl.LINK_STATUS))
            throw new Error('shader: ' + (gl.getShaderInfoLog(v) || '') + ' ' + (gl.getShaderInfoLog(f) || '') + ' ' + (gl.getProgramInfoLog(p) || ''));
        gl.deleteShader(v); gl.deleteShader(f);
        return p;
    }
    function program(name) {
        var p = compile(SRC[name][0], SRC[name][1], true), u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
        P[name] = { p: p, u: u };
    }

    // ------------------------------------------------------------------ geometry (built once at load)
    function Geo() { this.p = []; this.n = []; this.uv = []; this.c = []; this.b = []; this.i = []; }
    Geo.prototype.vert = function (x, y, z, nx, ny, nz, u, v, col, bone) {
        this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, v); this.c.push(col[0], col[1], col[2]); this.b.push(bone || 0);
        return this.p.length / 3 - 1;
    };
    // a quad from corner o along a (u) and b (v), subdivided s x s
    Geo.prototype.quad = function (ox, oy, oz, ax, ay, az, bx, by, bz, nx, ny, nz, s, col, bone, uv0, ul, vl) {
        var base = this.p.length / 3;
        for (var j = 0; j <= s; j++) for (var i = 0; i <= s; i++) {
            var fu = i / s, fv = j / s;
            this.vert(ox + ax * fu + bx * fv, oy + ay * fu + by * fv, oz + az * fu + bz * fv, nx, ny, nz, uv0 + fu * ul, Math.max(0, oy) + by * fv, col, bone);
            if (vl === 0) this.uv[this.uv.length - 1] = 0;
        }
        for (j = 0; j < s; j++) for (i = 0; i < s; i++) {
            var a = base + j * (s + 1) + i, b = a + 1, c = a + s + 1, d = c + 1;
            this.i.push(a, b, d, a, d, c);
        }
    };
    Geo.prototype.box = function (x0, y0, z0, x1, y1, z1, s, col, bone) {
        var dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
        this.quad(x0, y0, z1, dx, 0, 0, 0, dy, 0, 0, 0, 1, s, col, bone, 0, dx, 1);      // +z
        this.quad(x1, y0, z0, -dx, 0, 0, 0, dy, 0, 0, 0, -1, s, col, bone, 0, dx, 1);    // -z
        this.quad(x1, y0, z1, 0, 0, -dz, 0, dy, 0, 1, 0, 0, s, col, bone, 0, dz, 1);     // +x
        this.quad(x0, y0, z0, 0, 0, dz, 0, dy, 0, -1, 0, 0, s, col, bone, 0, dz, 1);     // -x
        this.quad(x0, y1, z1, dx, 0, 0, 0, 0, -dz, 0, 1, 0, s, col, bone, 0, dx, 1);     // top
        this.quad(x0, y0, z0, dx, 0, 0, 0, 0, dz, 0, -1, 0, s, col, bone, 0, dx, 1);     // bottom
    };
    Geo.prototype.tris = function () { return this.i.length / 3; };

    var vaos = [];
    function vao(geo, attrs, inst) {    // attrs: 'pnubc' letters; inst: [{ buf, loc, size, stride, off, div }]
        var v = gl.createVertexArray(); gl.bindVertexArray(v);
        function attr(loc, data, size) {
            var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
        }
        attr(0, geo.p, 3);
        if (attrs.indexOf('n') >= 0) attr(1, geo.n, 3);
        if (attrs.indexOf('u') >= 0) attr(2, geo.uv, 2);
        if (attrs.indexOf('b') >= 0) attr(2, geo.b, 1);
        if (attrs.indexOf('c') >= 0) attr(3, geo.c, 3);
        if (inst) for (var k = 0; k < inst.length; k++) {
            var s = inst[k]; gl.bindBuffer(gl.ARRAY_BUFFER, s.buf); gl.enableVertexAttribArray(s.loc);
            gl.vertexAttribPointer(s.loc, s.size, gl.FLOAT, false, s.stride, s.off); gl.vertexAttribDivisor(s.loc, 1);
        }
        var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geo.i), gl.STATIC_DRAW);
        gl.bindVertexArray(null);
        var r = { vao: v, n: geo.i.length, tris: geo.tris() }; vaos.push(r); return r;
    }
    function instBuffer(data, dynamic) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }

    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var GREY = [0.5, 0.5, 0.5];

    var M = {};                         // meshes
    var TILE_MAX = 2048, tileOff, CARS = 24, carOff, carVel, CROWD = 64, crowdOff, GLOWS = 64;
    var bonesTex = null, emptyVao = null, cityTris = 0, cityDraws = 0;
    var upBuf = null, upSrc = null, upTex = null, upTexSrc = null, upVao = null;

    function building(g, x0, x1, z0, z1, floors, col, side) {
        var H = 3.2, front = side > 0 ? x0 : x1, back = side > 0 ? x1 : x0, nf = side > 0 ? -1 : 1, d = x1 - x0, w = z1 - z0;
        var shop = [col[0] * 0.55, col[1] * 0.5, col[2] * 0.5];
        for (var f = 0; f < floors; f++) {
            var y = f * H, c = f === 0 ? shop : col;
            // UVs in metres from the building's own corner: small numbers, exact in the TV's mediump shaders
            g.quad(front, y, side > 0 ? z0 : z1, 0, 0, side > 0 ? w : -w, 0, H, 0, nf, 0, 0, 1, c, 0, 0, w, 1);        // street side
            g.quad(back, y, side > 0 ? z1 : z0, 0, 0, side > 0 ? -w : w, 0, H, 0, -nf, 0, 0, 1, c, 0, 0, w, 1);       // back
            g.quad(x0, y, z0, d, 0, 0, 0, H, 0, 0, 0, -1, 1, c, 0, 0, d, 1);                                          // ends
            g.quad(x1, y, z1, -d, 0, 0, 0, H, 0, 0, 0, 1, 1, c, 0, 0, d, 1);
            if (f > 0 && (f & 1) === 0) g.box(front - nf * -0.05 + (side > 0 ? -0.9 : 0), y - 0.15, z0 + 0.6, front + (side > 0 ? 0 : 0.9), y + 0.05, z1 - 0.6, 1, shop, 0);
        }
        g.quad(x0, floors * H, z1, d, 0, 0, 0, 0, -w, 0, 1, 0, 1, [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8], 0, 0, 0, 0);   // roof
    }
    function buildMeshes(full) {
        M.cube = vao((function () { var g = new Geo(); g.box(-0.5, 0, -0.5, 0.5, 1, 0.5, 1, GREY); return g; })(), 'pn');
        M.cube2 = vao((function () { var g = new Geo(); g.box(-0.5, 0, -0.5, 0.5, 1, 0.5, 1, GREY); return g; })(), 'pn');
        // a 32 x 32 grid tile (2048 triangles), wavy, for the triangle test
        tileOff = new Float32Array(TILE_MAX * 7);
        for (var i = 0; i < TILE_MAX; i++) {
            var col = i % 48, row = (i / 48) | 0;
            tileOff[i * 7] = (col - 24) * 5; tileOff[i * 7 + 1] = 0; tileOff[i * 7 + 2] = -10 - row * 5; tileOff[i * 7 + 3] = 0;
            tileOff[i * 7 + 4] = 0.4 + 0.3 * rnd(); tileOff[i * 7 + 5] = 0.5 + 0.3 * rnd(); tileOff[i * 7 + 6] = 0.3 + 0.2 * rnd();
        }
        var tg = new Geo(), N = 32;
        for (var j = 0; j <= N; j++) for (var k = 0; k <= N; k++) {
            var x = k / N * 4 - 2, z = j / N * 4 - 2, y = 0.25 * Math.sin(x * 3) * Math.cos(z * 3) + 0.25;
            var nx = -0.75 * Math.cos(x * 3) * Math.cos(z * 3), nz = 0.75 * Math.sin(x * 3) * Math.sin(z * 3), nl = Math.sqrt(nx * nx + 1 + nz * nz);
            tg.vert(x, y, z, nx / nl, 1 / nl, nz / nl, 0, 0, GREY, 0);
        }
        for (j = 0; j < N; j++) for (k = 0; k < N; k++) { var a = j * (N + 1) + k; tg.i.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1); }
        var tb = instBuffer(tileOff, false);
        M.tile = vao(tg, 'pn', [{ buf: tb, loc: 4, size: 4, stride: 28, off: 0 }, { buf: tb, loc: 5, size: 3, stride: 28, off: 16 }]);

        // city street: 40 batches of buildings (two rows on each side of a 1.6 km boulevard)
        M.bat = [];
        for (var bI = 0; bI < 40; bI++) {
            var g = new Geo(), side = (bI & 1) ? 1 : -1, z0 = (bI >> 1) * 80;
            for (var r = 0; r < 2; r++) {
                var zz = z0, xin = r ? 34 : 13;
                while (zz < z0 + 76) {
                    var w = 8 + rnd() * 5; if (zz + w > z0 + 80) w = z0 + 80 - zz;
                    var dep = 12 + rnd() * 8, fl = (r ? 6 : 3) + Math.floor(rnd() * (r ? 12 : 8));
                    var tone = 0.55 + rnd() * 0.35, bc = [tone, tone * (0.9 + rnd() * 0.08), tone * (0.75 + rnd() * 0.15)];
                    var xa = side > 0 ? xin : -xin - dep;
                    building(g, xa, xa + dep, zz, zz + w - 0.5, fl, bc, side);
                    zz += w;
                }
            }
            M.bat.push(vao(g, 'pnuc'));
        }
        var gg = new Geo(); gg.quad(-90, 0, 1700, 180, 0, 0, 0, 0, -1800, 0, 1, 0, 1, GREY, 0, 0, 0, 0); M.ground = vao(gg, 'pn');

        // cars: 6 boxes (body, cabin, 4 wheels), subdivided 3 x 3 (~650 triangles)
        var cg = new Geo(), W = [0.12, 0.12, 0.12];
        cg.box(-0.9, 0.35, -2.1, 0.9, 1.0, 2.1, 3, GREY, 0); cg.box(-0.8, 1.0, -1.1, 0.8, 1.5, 1.0, 3, GREY, 0);
        cg.box(-1.0, 0, 1.0, -0.8, 0.65, 1.6, 3, W, 0); cg.box(0.8, 0, 1.0, 1.0, 0.65, 1.6, 3, W, 0);
        cg.box(-1.0, 0, -1.6, -0.8, 0.65, -1.0, 3, W, 0); cg.box(0.8, 0, -1.6, 1.0, 0.65, -1.0, 3, W, 0);
        carOff = new Float32Array(CARS * 7); carVel = new Float32Array(CARS);
        for (i = 0; i < CARS; i++) {
            var lane = i & 3, dir = lane < 2 ? -1 : 1;
            carOff[i * 7] = [-6, -2.5, 2.5, 6][lane]; carOff[i * 7 + 2] = 100 + rnd() * 500; carOff[i * 7 + 3] = dir > 0 ? 0 : Math.PI;
            carOff[i * 7 + 4] = rnd(); carOff[i * 7 + 5] = rnd(); carOff[i * 7 + 6] = rnd(); carVel[i] = dir * (8 + rnd() * 6);
        }
        M.carBuf = instBuffer(carOff, true);
        M.car = vao(cg, 'pn', [{ buf: M.carBuf, loc: 4, size: 4, stride: 28, off: 0 }, { buf: M.carBuf, loc: 5, size: 3, stride: 28, off: 16 }]);

        // people: 6 boxes on 6 bones (torso, head, legs, arms), subdivided 3 x 3 (~650 triangles), animated from a bone texture
        var pg = new Geo();
        pg.box(-0.22, 0.9, -0.13, 0.22, 1.5, 0.13, 3, GREY, 0); pg.box(-0.12, 1.52, -0.12, 0.12, 1.8, 0.12, 3, GREY, 1);
        pg.box(-0.2, 0, -0.09, -0.03, 0.9, 0.09, 3, GREY, 2); pg.box(0.03, 0, -0.09, 0.2, 0.9, 0.09, 3, GREY, 3);
        pg.box(-0.34, 0.85, -0.07, -0.24, 1.48, 0.07, 3, GREY, 4); pg.box(0.24, 0.85, -0.07, 0.34, 1.48, 0.07, 3, GREY, 5);
        crowdOff = new Float32Array(CROWD * 7); var anim = new Float32Array(CROWD * 2);
        for (i = 0; i < CROWD; i++) {
            var sd = i & 1 ? 1 : -1, dirc = i & 2 ? 1 : -1;
            crowdOff[i * 7] = sd * (11.2 + rnd() * 2); crowdOff[i * 7 + 2] = 100 + rnd() * 500; crowdOff[i * 7 + 3] = dirc > 0 ? 0 : Math.PI;
            crowdOff[i * 7 + 4] = 0.2 + rnd() * 0.7; crowdOff[i * 7 + 5] = 0.2 + rnd() * 0.6; crowdOff[i * 7 + 6] = 0.2 + rnd() * 0.6;
            anim[i * 2] = rnd(); anim[i * 2 + 1] = 0.9 + rnd() * 0.3;
        }
        M.crowdBuf = instBuffer(crowdOff, true);
        var ab = instBuffer(anim, false);
        M.crowd = vao(pg, 'pnb', [{ buf: M.crowdBuf, loc: 4, size: 4, stride: 28, off: 0 }, { buf: M.crowdBuf, loc: 5, size: 3, stride: 28, off: 16 }, { buf: ab, loc: 6, size: 2, stride: 8, off: 0 }]);
        bonesTex = makeBones();

        // light pools under the street lamps
        var glow = new Float32Array(GLOWS * 7);
        for (i = 0; i < GLOWS; i++) { glow[i * 7] = i & 1 ? 9.5 : -9.5; glow[i * 7 + 2] = (i >> 1) * 26; glow[i * 7 + 3] = 6; glow[i * 7 + 4] = 0.9; glow[i * 7 + 5] = 0.65; glow[i * 7 + 6] = 0.35; }
        var qg = new Geo(); qg.quad(-1, 0, 1, 2, 0, 0, 0, 0, -2, 0, 1, 0, 1, GREY, 0, 0, 0, 0);
        var gb = instBuffer(glow, false);
        M.glow = vao(qg, 'p', [{ buf: gb, loc: 4, size: 4, stride: 28, off: 0 }, { buf: gb, loc: 5, size: 3, stride: 28, off: 16 }]);

        emptyVao = gl.createVertexArray();
        // uploads: a 4 MB buffer and a 1024 x 1024 texture, refilled every frame in the upload test (normal context only)
        upBuf = upVao = upTex = null;
        if (full) {
        upSrc = new Float32Array(1 << 20); for (i = 0; i < upSrc.length; i++) upSrc[i] = (i % 97) * 0.01;
        upBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, upBuf); gl.bufferData(gl.ARRAY_BUFFER, upSrc.byteLength, gl.DYNAMIC_DRAW);
        upVao = gl.createVertexArray(); gl.bindVertexArray(upVao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
        upTexSrc = new Uint8Array(1024 * 1024 * 4); for (i = 0; i < upTexSrc.length; i++) upTexSrc[i] = (i * 37) & 255;
        upTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, upTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1024, 1024);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        }

        cityTris = M.ground.tris + 60 * M.cube.tris + CARS * M.car.tris + CROWD * M.crowd.tris + GLOWS * 2;
        for (i = 0; i < M.bat.length; i++) cityTris += M.bat[i].tris;
        cityDraws = 1 + 1 + M.bat.length + 60 + 1 + 1 + 1;
    }
    // walk cycle: 30 frames x 6 bones, each a 3 x 4 matrix (3 texels), in a float texture read by the vertex shader
    function makeBones() {
        var Wd = 18, Hd = 30, d = new Float32Array(Wd * Hd * 4);
        function put(f, bone, s, c, py, bob) {   // rotation about x through (0, py, 0), then up by bob
            var o = (f * Wd + bone * 3) * 4;
            d[o] = 1; d[o + 1] = 0; d[o + 2] = 0; d[o + 3] = 0;
            d[o + 4] = 0; d[o + 5] = c; d[o + 6] = -s; d[o + 7] = py - c * py + bob;
            d[o + 8] = 0; d[o + 9] = s; d[o + 10] = c; d[o + 11] = -s * py;
        }
        for (var f = 0; f < Hd; f++) {
            var ph = f / Hd * Math.PI * 2, leg = Math.sin(ph) * 0.5, arm = -leg * 0.8, bob = Math.abs(Math.sin(ph)) * 0.05;
            put(f, 0, 0, 1, 0, bob); put(f, 1, 0, 1, 0, bob);
            put(f, 2, Math.sin(leg), Math.cos(leg), 0.9, 0); put(f, 3, Math.sin(-leg), Math.cos(-leg), 0.9, 0);
            put(f, 4, Math.sin(arm), Math.cos(arm), 1.45, bob); put(f, 5, Math.sin(-arm), Math.cos(-arm), 1.45, bob);
        }
        var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, Wd, Hd, 0, gl.RGBA, gl.FLOAT, d);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tx;
    }

    // ------------------------------------------------------------------ two WebGL contexts with the same scene
    // #c = normal; #d = low latency (desynchronized: drawn without waiting for the page compositor). 0.0.2 on the owner's
    // TV: a normal canvas averaged 50 FPS even when empty, a low-latency one a steady 60.
    var CN = null, CD = null, cur = null, GLINFO = null;
    var CTX_ATTRS = { antialias: false, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    function makeCtx(cv, desync, full) {
        var a = {}; for (var k in CTX_ATTRS) a[k] = CTX_ATTRS[k]; if (desync) a.desynchronized = true;
        var g = null; try { g = cv.getContext('webgl2', a); } catch (e) { g = null; }
        if (!g) return null;
        gl = g; canvas = cv; P = {}; M = {}; seed = 7; cur = null;
        for (var n in SRC) program(n);
        buildMeshes(full);
        return { canvas: cv, gl: g, P: P, M: M, emptyVao: emptyVao, bonesTex: bonesTex, upBuf: upBuf, upVao: upVao, upTex: upTex, INV: [g.DEPTH_ATTACHMENT],
            desync: !!(g.getContextAttributes() || {}).desynchronized };
    }
    function useCtx(c) {
        if (!c || cur === c) return;
        cur = c; canvas = c.canvas; gl = c.gl; P = c.P; M = c.M; emptyVao = c.emptyVao; bonesTex = c.bonesTex; upBuf = c.upBuf; upVao = c.upVao; upTex = c.upTex; INV = c.INV;
        CN.canvas.style.visibility = c === CN ? 'visible' : 'hidden';
        if (CD) CD.canvas.style.visibility = c === CD ? 'visible' : 'hidden';
    }

    // ------------------------------------------------------------------ drawing
    var T = 0;                          // animation clock (s), advanced by the fixed 60 Hz update
    var drawN = 0, triN = 0, fillN = 1, upBytes = 0, upSide = 0;
    function size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } gl.viewport(0, 0, w, h); }
    function litUniforms(p, night) {
        gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.u_vp, false, VP);
        if (p.u.u_eye) gl.uniform3f(p.u.u_eye, eyeX, eyeY, eyeZ);
        if (p.u.u_sun) gl.uniform3f(p.u.u_sun, 0.48, 0.74, 0.47);
        if (p.u.u_fogc) gl.uniform3f(p.u.u_fogc, 0.62 - 0.5 * night, 0.68 - 0.52 * night, 0.76 - 0.55 * night);
        if (p.u.u_fog) gl.uniform2f(p.u.u_fog, 120, 600);
        if (p.u.u_night) gl.uniform1f(p.u.u_night, night);
    }
    function drawCubes(n) {
        camera(0, 26, 40, 0, 20, -40, canvas.width / canvas.height, 400);
        gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(0.1, 0.12, 0.16, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        var p = P.solid; litUniforms(p, 0);
        for (var i = 0; i < n; i++) {
            gl.bindVertexArray((i & 1) ? M.cube2.vao : M.cube.vao);
            var col = i % 64, row = (i / 64) | 0;
            gl.uniform4f(p.u.u_pos, (col - 32) * 1.3, (row % 40) * 1.3, -40 - ((row / 40) | 0) * 6, 1);
            gl.uniform3f(p.u.u_col, 0.3 + (col & 7) * 0.08, 0.4 + (row & 3) * 0.1, 0.6);
            gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
        }
    }
    function drawDraws() { drawCubes(drawN); }
    function drawTris() {
        camera(0, 30, 30, 0, 0, -60, canvas.width / canvas.height, 400);
        gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.DEPTH_TEST); gl.clearColor(0.1, 0.12, 0.16, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        litUniforms(P.inst, 0); gl.bindVertexArray(M.tile.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, M.tile.n, gl.UNSIGNED_SHORT, 0, Math.max(1, Math.round(triN / M.tile.tris)));
    }
    function drawFill() {
        gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);       // blended layers: the chip cannot skip hidden ones
        var p = P.fill; gl.useProgram(p.p); gl.uniform2f(p.u.u_res, canvas.width, canvas.height); gl.uniform1f(p.u.u_t, 0.5 + 0.5 * Math.sin(T));
        gl.bindVertexArray(emptyVao);
        for (var i = 0; i < fillN; i++) { gl.uniform1f(p.u.u_layer, i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
        gl.disable(gl.BLEND);
    }
    function drawUploadBuf() {
        drawCubes(100);
        gl.bindBuffer(gl.ARRAY_BUFFER, upBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, upSrc, 0, upBytes >> 2);
        litUniforms(P.solid, 0); gl.bindVertexArray(upVao); gl.drawArrays(gl.POINTS, 0, 1);
    }
    function drawUploadTex() {
        drawCubes(100);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, upTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, upSide, upSide, gl.RGBA, gl.UNSIGNED_BYTE, upTexSrc, 0);
        gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, 64, 64);
        gl.useProgram(P.blit.p); gl.uniform1i(P.blit.u.u_tex, 0); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    function drawBars(w, h) {
        gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0.05, 0.06, 0.09, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.SCISSOR_TEST); gl.clearColor(1, 1, 1, 1);
        var gap = w / 4, off = (T * w) % gap, bw = Math.floor(w / 24);
        for (var i = 0; i < 5; i++) { gl.scissor(Math.floor(off + (i - 1) * gap), 0, bw, h); gl.clear(gl.COLOR_BUFFER_BIT); }
        gl.disable(gl.SCISSOR_TEST);
    }
    function drawBlank() { gl.clearColor(0.05, 0.06, 0.09, 1); gl.clear(gl.COLOR_BUFFER_BIT); }

    var camZ = 100, night = 0;
    function updateCity(dt) {
        camZ = 100 + (T * 14) % 700;
        night = 0.5 + 0.5 * Math.sin(T * 0.5);
        for (var i = 0; i < CARS; i++) {
            var o = i * 7; carOff[o + 2] += carVel[i] * dt;
            if (carOff[o + 2] > camZ + 450) carOff[o + 2] -= 500; else if (carOff[o + 2] < camZ - 50) carOff[o + 2] += 500;
        }
        for (i = 0; i < CROWD; i++) {
            o = i * 7; crowdOff[o + 2] += (crowdOff[o + 3] > 1 ? -1.4 : 1.4) * dt;
            if (crowdOff[o + 2] > camZ + 250) crowdOff[o + 2] -= 300; else if (crowdOff[o + 2] < camZ - 50) crowdOff[o + 2] += 300;
        }
    }
    function drawCity(w, h) {
        var sway = Math.sin(T * 0.3) * 3;
        camera(sway, 2.2, camZ, sway * 0.5, 3.5, camZ + 60, w / h, 650);
        gl.viewport(0, 0, w, h);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.DEPTH_TEST);
        var p = P.sky; gl.useProgram(p.p); gl.uniform2f(p.u.u_res, w, h); gl.uniform1f(p.u.u_night, night);
        gl.uniform3f(p.u.u_fogc, 0.62 - 0.5 * night, 0.68 - 0.52 * night, 0.76 - 0.55 * night);
        gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        p = P.solid; litUniforms(p, night);
        gl.uniform4f(p.u.u_pos, 0, 0, 0, 1); gl.uniform3f(p.u.u_col, 0.32, 0.32, 0.34);
        gl.bindVertexArray(M.ground.vao); gl.drawElements(gl.TRIANGLES, M.ground.n, gl.UNSIGNED_SHORT, 0);
        gl.bindVertexArray(M.cube.vao);
        for (var i = 0; i < 60; i++) {
            gl.uniform4f(p.u.u_pos, i & 1 ? 10.5 : -10.5, 0, (i >> 1) * 26 + 13, 0.8); gl.uniform3f(p.u.u_col, 0.25, 0.3, 0.28);
            gl.drawElements(gl.TRIANGLES, M.cube.n, gl.UNSIGNED_SHORT, 0);
        }
        litUniforms(P.facade, night);
        for (i = 0; i < M.bat.length; i++) { gl.bindVertexArray(M.bat[i].vao); gl.drawElements(gl.TRIANGLES, M.bat[i].n, gl.UNSIGNED_SHORT, 0); }
        litUniforms(P.inst, night);
        gl.bindBuffer(gl.ARRAY_BUFFER, M.carBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, carOff);
        gl.bindVertexArray(M.car.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.car.n, gl.UNSIGNED_SHORT, 0, CARS);
        p = P.crowd; litUniforms(p, night); gl.uniform1f(p.u.u_t, T);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bonesTex); gl.uniform1i(p.u.u_bones, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, M.crowdBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, crowdOff);
        gl.bindVertexArray(M.crowd.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.crowd.n, gl.UNSIGNED_SHORT, 0, CROWD);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
        litUniforms(P.glow, night); gl.bindVertexArray(M.glow.vao); gl.drawElementsInstanced(gl.TRIANGLES, M.glow.n, gl.UNSIGNED_SHORT, 0, GLOWS);
        gl.disable(gl.BLEND); gl.depthMask(true);
    }

    // ------------------------------------------------------------------ measuring (no allocation per frame)
    var MAXS = 2048, ivals = new Float32Array(MAXS), cpus = new Float32Array(MAXS), sortBuf = new Float32Array(MAXS);
    var nS = 0, warm = 0, lastTs = 0, sumI = 0, base = 1000 / 60, hz = 60;
    var ST = { avg: 0, fps: 0, low: 0, worst: 0, cpu: 0, over: 0, pass: false };
    var GPU_BUDGET = 10;                // ms of the chip per frame for a 60 FPS game (the rest is for My PC and the TV)
    function beginMeasure(w) { nS = 0; warm = w; lastTs = 0; sumI = 0; nG = 0; measureGen++; }
    function sample(ts, cpu) {
        if (lastTs) {
            if (warm > 0) warm--;
            else if (nS < MAXS) { var d = ts - lastTs; ivals[nS] = d; cpus[nS] = cpu; nS++; sumI += d; }
        }
        lastTs = ts;
    }
    function failingEarly() { return nS >= 4 && sumI / nS > emptyAvg * 2.2; }
    var tgl = null, gpuSeen = false, tq = null, TQN = 8, tqs = [], tqGen = new Int32Array(8), tqRec = new Uint8Array(8), tqHead = 0, tqTail = 0, tqOpen = false;
    var gpuMs = new Float32Array(MAXS), gpuSort = new Float32Array(MAXS), nG = 0, measureGen = 0, emptyAvg = 1000 / 60;
    var GPU = { med: -1, p90: -1, n: 0 };
    function gpuBegin() {
        if (!tq || gl !== tgl || tqOpen || tqHead - tqTail >= TQN) return;
        var i = tqHead % TQN; tqGen[i] = measureGen; tqRec[i] = warm > 0 ? 0 : 1;
        tgl.beginQuery(tq.TIME_ELAPSED_EXT, tqs[i]); tqOpen = true; tqHead++;
    }
    function gpuEnd() { if (tqOpen) { tgl.endQuery(tq.TIME_ELAPSED_EXT); tqOpen = false; } }
    function gpuPoll() {
        if (!tq) return;
        var dis = tgl.getParameter(tq.GPU_DISJOINT_EXT);
        while (tqTail < tqHead) {
            var i = tqTail % TQN;
            if (!tgl.getQueryParameter(tqs[i], tgl.QUERY_RESULT_AVAILABLE)) break;
            var ns = tgl.getQueryParameter(tqs[i], tgl.QUERY_RESULT); tqTail++;
            if (ns > 0) gpuSeen = true; else continue;          // 0.0.2: the Mali-G31 driver answers 0: no timer
            if (!dis && tqRec[i] && tqGen[i] === measureGen && nG < MAXS) gpuMs[nG++] = ns / 1e6;
        }
    }
    function gpuStats() {
        GPU.n = nG; if (nG < 3) { GPU.med = GPU.p90 = -1; return; }
        for (var i = 0; i < nG; i++) gpuSort[i] = gpuMs[i]; for (i = nG; i < MAXS; i++) gpuSort[i] = 1e9;
        gpuSort.sort(); GPU.med = gpuSort[nG >> 1]; GPU.p90 = gpuSort[Math.floor(nG * 0.9)];
    }
    function stats() {
        var s = 0, w = 0, c = 0, o = 0, i;
        for (i = 0; i < nS; i++) { var v = ivals[i]; s += v; if (v > w) w = v; c += cpus[i]; if (v > base * 1.5) o++; sortBuf[i] = v; }
        for (i = nS; i < MAXS; i++) sortBuf[i] = -1;
        sortBuf.sort();
        var p99 = sortBuf[MAXS - 1 - Math.floor(nS * 0.01)];
        ST.avg = s / nS; ST.fps = 1000 / ST.avg; ST.worst = w; ST.cpu = c / nS; ST.over = o / nS; ST.low = 1000 / p99;
        gpuStats();
        ST.pass = ST.avg <= emptyAvg * 1.08 + 0.3 && ST.cpu <= 6 && (GPU.med < 0 || GPU.med <= GPU_BUDGET);
    }

    // ------------------------------------------------------------------ stages
    var R = null, runId = 0;            // results; runId changes when a run starts or stops
    var STAGES = [], STAGES_FULL = [], STAGES_SMOOTH = [], si = -1, stage = null, stageDone = false;

    function measureStage(key, frames, draw, done) {
        var S = { key: key, restart: function () { beginMeasure(WARM); } };
        S.start = function () { size(640, 360); beginMeasure(WARM); };
        S.frame = function (ts) { var c0 = performance.now(); draw(); sample(ts, performance.now() - c0); if (nS >= frames) { stats(); done(); stageDone = true; } };
        return S;
    }
    // ramps a load up (doubling) until the frame rate drops, then tries the middle once
    function rampStage(key, subs, done) {
        var S = { key: key, out: [] }, k = 0, li = 0, best = 0, bis = false, cur = 0, first = 0, bestCpu = 0, steps = null;
        S.start = function () { k = 0; S.out = []; startSub(); };
        S.restart = function () { beginMeasure(WARM); };
        function startSub() { var s = subs[k]; li = 0; best = 0; bis = false; first = 0; bestCpu = 0; steps = []; size(s.res[0], s.res[1]); level(s.levels[0]); }
        function level(v) { cur = v; subs[k].set(v); beginMeasure(WARM); showNow(subs[k].label(v)); }
        S.frame = function (ts) {
            var c0 = performance.now(); gpuBegin(); subs[k].draw(); gpuEnd(); var cpu = performance.now() - c0;
            sample(ts, cpu);
            if ((nS >= MEAS && (!tq || nG >= Math.min(20, MEAS - 4) || nS >= MEAS * 2)) || failingEarly()) judge();
        };
        function judge() {
            stats(); var s = subs[k];
            steps.push([cur, +ST.fps.toFixed(1), +GPU.med.toFixed(2), +ST.cpu.toFixed(2)]);
            if (li === 0 && !bis) first = ST.fps;
            if (ST.pass) {
                best = cur; bestCpu = ST.cpu;
                if (bis) return endSub();
                li++; if (li < s.levels.length) return level(s.levels[li]);
                return endSub();
            }
            if (!bis && li > 0) { bis = true; var mid = s.round((best + cur) / 2); if (mid > best && mid < cur) return level(mid); }
            endSub();
        }
        function endSub() {
            S.out.push({ name: subs[k].name, best: best, fps1: Math.round(first), cpu: +bestCpu.toFixed(3), steps: steps });
            k++; if (k < subs.length) startSub(); else { done(S.out); stageDone = true; }
        }
        return S;
    }
    function lvl(name, res, levels, set, draw, label, round) {
        return { name: name, res: res, levels: levels, set: set, draw: draw, label: label, round: round || Math.round };
    }
    function kfmt(n) { return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n)); }
    function bfmt(n) { return n >= 1 << 20 ? (n / (1 << 20)) + ' MB' : (n >> 10) + ' KB'; }

    // the city street, in 5 set-ups: A 960x540, B 960x540 upscaled, C 1280x720, D 1280x720 + MSAA, E 1920x1080
    var fb = null, fbTex = null, fbDepth = null, msFb = null, msCol = null, msDepth = null, msSamples = 0, INV = null, outW = 1920, outH = 1080;
    var shotCanvas = null, shotTaken = false;
    function cityStage(done) {
        var S = { key: 'city', out: {} }, ci = 0, cfg = null;
        var CFG = [{ id: 'A', w: 960, h: 540, m: 0 }, { id: 'B', w: 960, h: 540, m: 1 }, { id: 'C', w: 1280, h: 720, m: 0 }, { id: 'D', w: 1280, h: 720, m: 2 }, { id: 'E', w: 1920, h: 1080, m: 0 }];
        S.start = function () { ci = 0; S.out = {}; setup(); };
        S.restart = function () { beginMeasure(CITY_WARM); };
        function setup() {
            cfg = CFG[ci];
            if (cfg.m === 2 && !msSamples) { S.out[cfg.id] = null; return next(); }
            if (cfg.m === 1) {
                size(outW, outH);
                fbTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fbTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, cfg.w, cfg.h);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                fbDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fbDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, cfg.w, cfg.h);
                fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbTex, 0);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fbDepth);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            } else if (cfg.m === 2) {
                size(cfg.w, cfg.h);
                msCol = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msCol); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, msSamples, gl.RGBA8, cfg.w, cfg.h);
                msDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, msSamples, gl.DEPTH_COMPONENT24, cfg.w, cfg.h);
                msFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msCol);
                gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            } else size(cfg.w, cfg.h);
            beginMeasure(CITY_WARM);
            showNow(cfg.w + '×' + cfg.h + (cfg.m === 1 ? ' → ' + outW + '×' + outH : cfg.m === 2 ? ' MSAA ' + msSamples + '×' : ''));
        }
        S.frame = function (ts) {
            var c0 = performance.now(); gpuBegin();
            if (cfg.m === 1) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, fb); drawCity(cfg.w, cfg.h); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, outW, outH); gl.disable(gl.DEPTH_TEST);
                gl.useProgram(P.blit.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fbTex); gl.uniform1i(P.blit.u.u_tex, 0);
                gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
            } else if (cfg.m === 2) {
                gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); drawCity(cfg.w, cfg.h);
                gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
                gl.blitFramebuffer(0, 0, cfg.w, cfg.h, 0, 0, cfg.w, cfg.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
                gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, INV); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            } else drawCity(cfg.w, cfg.h);
            gpuEnd(); var cpu = performance.now() - c0;
            if (cfg.id === 'A' && !shotTaken && nS === (CITY_FRAMES >> 1)) { shotCanvas.getContext('2d').drawImage(canvas, 0, 0, 960, 540); shotTaken = true; }
            sample(ts, cpu);
            if (nS >= CITY_FRAMES || (nS >= 60 && sumI > 6000)) {      // 330 frames, or 6 s on a slow set-up
                stats();
                S.out[cfg.id] = { w: cfg.w, h: cfg.h, fps: +ST.fps.toFixed(1), low: +ST.low.toFixed(1), worst: +ST.worst.toFixed(1), cpu: +ST.cpu.toFixed(2),
                    gpu: +GPU.med.toFixed(2), gpu90: +GPU.p90.toFixed(2), late: +ST.over.toFixed(3), samples: cfg.m === 2 ? msSamples : 0 };
                freeTargets(); next();
            }
        };
        function next() { ci++; if (ci < CFG.length) setup(); else { done(S.out); stageDone = true; } }
        return S;
    }
    // frame pacing: rAF alone, a clear without / with the panel, the low-latency context, and the city locked at 30 FPS
    function paceStage(done) {
        var S = { key: 'pace', out: {} }, k = 0, N = QUICK ? 20 : 120, lastDraw = 0;
        var SUBS = ['raf', 'clear', 'panel', 'desync', 'city30'];
        S.start = function () { k = 0; S.out = {}; setup(); };
        S.restart = function () { beginMeasure(WARM); lastDraw = 0; };
        function setup() {
            var id = SUBS[k];
            runBox.style.display = id === 'panel' ? 'block' : 'none';
            if (id === 'desync' && !CD) { S.out.desync = null; return next(); }
            useCtx(id === 'desync' ? CD : CN);
            size(id === 'city30' ? 1280 : 640, id === 'city30' ? 720 : 360);
            lastDraw = 0; beginMeasure(WARM); showNow(id);
        }
        S.frame = function (ts) {
            var id = SUBS[k];
            if (id === 'city30') {                   // draw only when 30 FPS is due; measure between drawn frames
                if (lastDraw && ts - lastDraw < 29) return;
                lastDraw = ts; var c0 = performance.now(); gpuBegin(); drawCity(1280, 720); gpuEnd(); sample(ts, performance.now() - c0);
            } else {
                if (id === 'clear' || id === 'panel' || id === 'desync') drawBlank();
                sample(ts, 0);
            }
            if (nS >= N) {
                stats();
                var nominal = id === 'city30' ? 1000 / 30 : base, late = 0;
                for (var i = 0; i < nS; i++) if (ivals[i] > nominal * 1.4) late++;
                S.out[id] = { fps: +ST.fps.toFixed(1), late: +(late / nS).toFixed(3), worst: +ST.worst.toFixed(1), gpu: id === 'city30' ? +GPU.med.toFixed(2) : undefined,
                    desync: id === 'desync' ? CD.desync : undefined };
                next();
            }
        };
        function next() { k++; if (k < SUBS.length) setup(); else { useCtx(CN); runBox.style.display = 'block'; done(S.out); stageDone = true; } }
        return S;
    }
    // drawing paths: the city on the normal and the low-latency context, at 60 and locked 30, upscaled to the screen,
    // and moving bars to see tearing. The panel stays on top, like the game's HUD.
    function makeFb(w, h) {
        fbTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, fbTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        fbDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, fbDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbTex, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fbDepth);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function blitToCanvas() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.DEPTH_TEST);
        gl.useProgram(P.blit.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fbTex); gl.uniform1i(P.blit.u.u_tex, 0);
        gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function presentStage(done) {
        var S = { key: 'present', out: {} }, k = 0, lastDraw = 0, sub = null;
        var SUBS = [
            { id: 'n720', d: 0, w: 1280, h: 720, m: 'city', lock: 0 },
            { id: 'dclear', d: 1, w: 640, h: 360, m: 'clear', lock: 0 },
            { id: 'd540', d: 1, w: 960, h: 540, m: 'city', lock: 0 },
            { id: 'd720', d: 1, w: 1280, h: 720, m: 'city', lock: 0 },
            { id: 'd720l30', d: 1, w: 1280, h: 720, m: 'city', lock: 30 },
            { id: 'd720up', d: 1, w: 1280, h: 720, m: 'up', lock: 0 },
            { id: 'dbars', d: 1, w: 1280, h: 720, m: 'bars', lock: 0 }
        ];
        S.start = function () { k = 0; S.out = {}; setup(); };
        S.restart = function () { beginMeasure(WARM); lastDraw = 0; };
        function setup() {
            sub = SUBS[k];
            if (sub.d && !CD) { S.out[sub.id] = null; return next(); }
            useCtx(sub.d ? CD : CN);
            if (sub.m === 'up') { size(outW, outH); makeFb(sub.w, sub.h); } else size(sub.w, sub.h);
            lastDraw = 0; beginMeasure(WARM);
            showNow((sub.d ? t.lowD : t.normalD) + '  ·  ' + sub.w + '×' + sub.h + (sub.m === 'up' ? ' → ' + outH + 'p' : '') + (sub.lock ? '  ·  ' + t.at30 : ''));
        }
        S.frame = function (ts) {
            if (sub.lock && lastDraw && ts - lastDraw < 1000 / sub.lock - 4) return;
            lastDraw = ts;
            var c0 = performance.now();
            if (sub.m === 'clear') drawBlank();
            else if (sub.m === 'bars') drawBars(sub.w, sub.h);
            else if (sub.m === 'up') { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); drawCity(sub.w, sub.h); gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV); blitToCanvas(); }
            else drawCity(sub.w, sub.h);
            sample(ts, performance.now() - c0);
            if (nS >= (sub.lock ? N30 : sub.m === 'bars' ? NBARS : N60)) {
                stats();
                var nominal = sub.lock ? 1000 / sub.lock : base, late = 0;
                for (var i = 0; i < nS; i++) if (ivals[i] > nominal * 1.4) late++;
                S.out[sub.id] = { fps: +ST.fps.toFixed(1), late: +(late / nS).toFixed(3), worst: +ST.worst.toFixed(1), cpu: +ST.cpu.toFixed(2), desync: sub.d ? CD.desync : false };
                freeTargets(); next();
            }
        };
        function next() { k++; if (k < SUBS.length) setup(); else { useCtx(CN); done(S.out); stageDone = true; } }
        return S;
    }
    function freeTargets() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (fb) { gl.deleteFramebuffer(fb); gl.deleteTexture(fbTex); gl.deleteRenderbuffer(fbDepth); fb = fbTex = fbDepth = null; }
        if (msFb) { gl.deleteFramebuffer(msFb); gl.deleteRenderbuffer(msCol); gl.deleteRenderbuffer(msDepth); msFb = msCol = msDepth = null; }
    }

    // shader building: 8 programs one by one (time each), then 8 more in parallel when the TV can (worst frame meanwhile)
    function shaderStage(done) {
        var S = { key: 'shaders' }, phase = 0, progs = [], t0 = 0, worst = 0, out = null, par = null;
        S.restart = function () { lastTs = 0; };
        function src(i) {
            var k = (Math.random() * 1e6).toFixed(3);       // a new source every run: no shader cache
            var fs = SRC.facade[1].replace('void main(){', 'const float K = ' + k + ';\nvoid main(){') .replace('o = vec4(mix(c, u_fogc, fo), 1.0); }', 'o = vec4(mix(c, u_fogc, fo) + K * 1e-12 * float(' + i + '), 1.0); }');
            return [i & 1 ? SRC.crowd[0] : SRC.facade[0], i & 1 ? LIT_FS.replace('void main(){', 'const float K = ' + k + ';\nvoid main(){').replace('1.0); }', '1.0 + K * 1e-12); }') : fs];
        }
        S.start = function () { phase = 0; progs = []; out = { n: 8, total: 0, max: 0, parallel: null }; par = gl.getExtension('KHR_parallel_shader_compile'); size(640, 360); lastTs = 0; };
        S.frame = function (ts) {
            drawBlank();
            if (phase === 0) {
                for (var i = 0; i < 8; i++) {
                    var s = src(i), a = performance.now(); var p = compile(s[0], s[1], true); var d = performance.now() - a;
                    out.total += d; if (d > out.max) out.max = d; gl.deleteProgram(p);
                }
                out.total = Math.round(out.total); out.max = Math.round(out.max);
                showNow(out.total + ' ms');
                if (!par) { done(out); stageDone = true; return; }
                phase = 1; for (i = 0; i < 8; i++) { s = src(i + 8); progs.push(compile(s[0], s[1], false)); } t0 = performance.now(); worst = 0; lastTs = 0;
                return;
            }
            if (lastTs) worst = Math.max(worst, ts - lastTs);
            lastTs = ts;
            var all = true; for (i = 0; i < progs.length; i++) if (!gl.getProgramParameter(progs[i], par.COMPLETION_STATUS_KHR)) all = false;
            if (all || performance.now() - t0 > 15000) {
                out.parallel = { total: Math.round(performance.now() - t0), worstFrame: Math.round(worst), ok: all };
                for (i = 0; i < progs.length; i++) gl.deleteProgram(progs[i]);
                done(out); stageDone = true;
            }
        };
        return S;
    }

    // game logic: 128 people moving on a grid with neighbour search, 64 rays against 4000 walls, 1600 tile frustum tests
    function cpuStage(done) {
        var S = { key: 'cpu' }, n = 0, times = null, A = 128, px, pz, vx, vz, head, next, segs, sgrid, scnt, sidx, tiles, planes;
        S.restart = function () {};
        S.start = function () {
            n = 0; times = new Float32Array(CPU_STEPS); size(640, 360);
            px = new Float32Array(A); pz = new Float32Array(A); vx = new Float32Array(A); vz = new Float32Array(A);
            head = new Int32Array(64 * 64); next = new Int32Array(A);
            for (var i = 0; i < A; i++) { px[i] = rnd() * 512; pz[i] = rnd() * 512; vx[i] = rnd() - 0.5; vz[i] = rnd() - 0.5; }
            segs = new Float32Array(4000 * 4);
            for (i = 0; i < 4000; i++) { var x = rnd() * 500, z = rnd() * 500, a = rnd() * 6.28, l = 3 + rnd() * 12; segs[i * 4] = x; segs[i * 4 + 1] = z; segs[i * 4 + 2] = x + Math.cos(a) * l; segs[i * 4 + 3] = z + Math.sin(a) * l; }
            scnt = new Int32Array(64 * 64); var lists = []; for (i = 0; i < 4096; i++) lists.push([]);
            for (i = 0; i < 4000; i++) { var cx = Math.min(63, (segs[i * 4] / 8) | 0), cz = Math.min(63, (segs[i * 4 + 1] / 8) | 0); lists[cz * 64 + cx].push(i); }
            sgrid = new Int32Array(4097); sidx = new Int32Array(4000); var o = 0;
            for (i = 0; i < 4096; i++) { sgrid[i] = o; for (var j = 0; j < lists[i].length; j++) sidx[o++] = lists[i][j]; } sgrid[4096] = o;
            tiles = new Float32Array(1600 * 4); for (i = 0; i < 1600; i++) { tiles[i * 4] = (i % 40) * 128; tiles[i * 4 + 1] = ((i / 40) | 0) * 128; tiles[i * 4 + 2] = 128; tiles[i * 4 + 3] = 40; }
            planes = new Float32Array(24); for (i = 0; i < 6; i++) { var an = i * 1.05; planes[i * 4] = Math.cos(an); planes[i * 4 + 1] = 0.2; planes[i * 4 + 2] = Math.sin(an); planes[i * 4 + 3] = 900; }
        };
        function step() {
            var i, j;
            head.fill(-1);
            for (i = 0; i < A; i++) { var c = Math.min(63, Math.max(0, (pz[i] / 8) | 0)) * 64 + Math.min(63, Math.max(0, (px[i] / 8) | 0)); next[i] = head[c]; head[c] = i; }
            for (i = 0; i < A; i++) {
                var cx = (px[i] / 8) | 0, cz = (pz[i] / 8) | 0, fx = 0, fz = 0;
                for (var dz = -1; dz <= 1; dz++) for (var dx = -1; dx <= 1; dx++) {
                    var gx = cx + dx, gz = cz + dz; if (gx < 0 || gz < 0 || gx > 63 || gz > 63) continue;
                    for (j = head[gz * 64 + gx]; j >= 0; j = next[j]) { if (j === i) continue; var ex = px[i] - px[j], ez = pz[i] - pz[j], d2 = ex * ex + ez * ez + 0.01; if (d2 < 64) { fx += ex / d2; fz += ez / d2; } }
                }
                vx[i] = vx[i] * 0.98 + fx * 0.01 + (256 - px[i]) * 0.0001; vz[i] = vz[i] * 0.98 + fz * 0.01 + (256 - pz[i]) * 0.0001;
                px[i] = Math.min(511, Math.max(0, px[i] + vx[i])); pz[i] = Math.min(511, Math.max(0, pz[i] + vz[i]));
            }
            var hits = 0;
            for (var r = 0; r < 64; r++) {                 // rays: walk the grid cells along the ray, test the walls in each
                var ox = px[r], oz = pz[r], an = r * 0.098, rdx = Math.cos(an), rdz = Math.sin(an), best = 60;
                for (var s = 0; s < 60; s += 4) {
                    var qx = ((ox + rdx * s) / 8) | 0, qz = ((oz + rdz * s) / 8) | 0; if (qx < 0 || qz < 0 || qx > 63 || qz > 63) break;
                    var cc = qz * 64 + qx;
                    for (var k = sgrid[cc]; k < sgrid[cc + 1]; k++) {
                        var q = sidx[k] * 4, ax = segs[q], az = segs[q + 1], bx = segs[q + 2] - ax, bz = segs[q + 3] - az;
                        var den = rdx * bz - rdz * bx; if (den > -1e-6 && den < 1e-6) continue;
                        var tt = ((ax - ox) * bz - (az - oz) * bx) / den, uu = ((ax - ox) * rdz - (az - oz) * rdx) / den;
                        if (tt > 0 && tt < best && uu >= 0 && uu <= 1) best = tt;
                    }
                    if (best < 60) { hits++; break; }
                }
            }
            var vis = 0;
            for (i = 0; i < 1600; i++) {
                var tx = tiles[i * 4] + 64, tz = tiles[i * 4 + 1] + 64, rad = 95, inside = true;
                for (var pl = 0; pl < 6; pl++) if (planes[pl * 4] * tx + planes[pl * 4 + 1] * 20 + planes[pl * 4 + 2] * tz + planes[pl * 4 + 3] < -rad) { inside = false; break; }
                if (inside) vis++;
            }
            return hits + vis;
        }
        S.frame = function () {
            drawBlank();
            var f0 = performance.now();
            while (n < CPU_STEPS && performance.now() - f0 < 8) { var a = performance.now(); step(); times[n++] = performance.now() - a; }
            showNow(n + ' / ' + CPU_STEPS);
            if (n >= CPU_STEPS) {
                var s = 0; for (var i = 0; i < n; i++) s += times[i];
                times.sort();
                done({ median: +times[n >> 1].toFixed(3), avg: +(s / n).toFixed(3), agents: A, rays: 64, walls: 4000 });
                stageDone = true;
            }
        };
        return S;
    }

    // a task that runs outside the frame (promises); the frame only clears the screen meanwhile
    function taskStage(key, run, done) {
        var S = { key: key };
        S.restart = function () {};
        S.start = function () {
            var my = runId; size(640, 360);       // a run stopped meanwhile (Back) must not finish a later one
            run().then(function (r) { if (my === runId) done(r); }, function (e) { if (my === runId) done({ error: String(e && e.message || e) }); })
                .then(function () { if (my === runId) stageDone = true; });
        };
        S.frame = function () { drawBlank(); };
        return S;
    }
    function timeout(p, ms) { return Promise.race([p, new Promise(function (res, rej) { var id = setTimeout(function () { rej(new Error('timeout')); }, ms); timers.push(id); })]); }
    var timers = [];

    function features() {
        var f = {}, x = gl.getExtension('WEBGL_debug_renderer_info');
        f.renderer = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        f.vendor = x ? gl.getParameter(x.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        f.version = gl.getParameter(gl.VERSION); f.glsl = gl.getParameter(gl.SHADING_LANGUAGE_VERSION);
        f.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); f.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
        f.vtfUnits = gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS); f.uboSize = gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE);
        f.vsVectors = gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS); f.attribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
        var all = gl.getSupportedExtensions() || [], want = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'KHR_parallel_shader_compile',
            'WEBGL_multi_draw', 'EXT_disjoint_timer_query_webgl2', 'WEBGL_compressed_texture_etc', 'WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_s3tc',
            'EXT_texture_filter_anisotropic', 'OVR_multiview2', 'EXT_texture_norm16'];
        f.ext = {}; for (var i = 0; i < want.length; i++) f.ext[want[i]] = all.indexOf(want[i]) >= 0;
        f.extCount = all.length;
        // baked animation: read a float texture in the vertex shader and check the value
        var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0.25, 0.5, 0.75, 1, 0, 0, 0, 0]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        var rt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
        var f1 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f1); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0);
        gl.viewport(0, 0, 1, 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
        gl.useProgram(P.vtf.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(P.vtf.u.u_tex, 0);
        gl.bindVertexArray(emptyVao); gl.drawArrays(gl.POINTS, 0, 1);
        var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        f.vtf = Math.abs(px[0] - 64) <= 3 && Math.abs(px[1] - 128) <= 3 && Math.abs(px[2] - 191) <= 3 && px[3] >= 250;
        f.vtfRead = [px[0], px[1], px[2], px[3]];
        // float render targets (needed for some effects)
        gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float');
        f.fb16 = fbOk(gl.RGBA16F); f.fb32 = fbOk(gl.RGBA32F);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f1); gl.deleteTexture(rt); gl.deleteTexture(tx);
        gl.viewport(0, 0, canvas.width, canvas.height);
        msSamples = 0;
        try { var sm = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES); for (i = 0; i < sm.length; i++) if (sm[i] === 4) msSamples = 4; if (!msSamples && sm.length) msSamples = sm[sm.length - 1]; } catch (e) {}
        f.msaa = msSamples;
        return f;
    }
    function fbOk(fmt) {
        var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, 4, 4);
        var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
        var ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(tx); gl.getError();
        return ok;
    }

    var ac = null, worker = null, workerUrl = null;
    function audioTask() {
        var list = [['m4a', 'audio/mp4; codecs="mp4a.40.2"', 'AAC'], ['ogg', 'audio/ogg; codecs="opus"', 'Opus'], ['webm', 'audio/webm; codecs="opus"', 'WebM'], ['mp3', 'audio/mpeg', 'MP3'], ['wav', 'audio/wav', 'WAV']];
        var out = {}, a = document.createElement('audio'), chain = Promise.resolve();
        list.forEach(function (it) {
            chain = chain.then(function () {
                var r = { name: it[2], can: a.canPlayType(it[1]) || 'no' }; out[it[0]] = r;
                if (!ac) { r.decode = 'no AudioContext'; return; }
                return timeout(fetch('probe/t.' + it[0] + '?v=' + VERSION).then(function (x) { if (!x.ok) throw new Error('http ' + x.status); return x.arrayBuffer(); }), 5000)
                    .then(function (buf) { var t0 = performance.now(); return timeout(ac.decodeAudioData(buf), 5000).then(function (b) { r.ms = Math.round(performance.now() - t0); r.ok = b.duration > 1; }); })
                    .catch(function (e) { r.ok = false; r.err = String(e && e.message || e).slice(0, 60); });
            });
        });
        return chain.then(function () { return out; });
    }
    function moreTask() {
        var out = { worker: null, gzip: null };
        var w = new Promise(function (res) {
            try {
                workerUrl = URL.createObjectURL(new Blob(['onmessage=function(e){postMessage(e.data,[e.data]);};'], { type: 'text/javascript' }));
                worker = new Worker(workerUrl);
                var buf = new ArrayBuffer(1 << 20), n = 0, t0 = 0;
                worker.onmessage = function (e) { buf = e.data; n++; if (n >= 10) { res({ ok: true, rtt: +((performance.now() - t0) / 10).toFixed(2) }); return; } worker.postMessage(buf, [buf]); };
                worker.onerror = function (e) { res({ ok: false, err: String(e.message || 'error').slice(0, 60) }); };
                t0 = performance.now(); worker.postMessage(buf, [buf]);
            } catch (e) { res({ ok: false, err: String(e.message || e).slice(0, 60) }); }
        });
        return timeout(w, 4000).catch(function (e) { return { ok: false, err: e.message }; }).then(function (r) {
            out.worker = r;
            if (worker) { worker.terminate(); worker = null; } if (workerUrl) { URL.revokeObjectURL(workerUrl); workerUrl = null; }
            if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') { out.gzip = { ok: false }; return out; }
            var data = new Uint8Array(4 << 20); for (var i = 0; i < data.length; i++) data[i] = (Math.sin(i * 0.001) * 40 + (i & 15)) & 255;
            return timeout(new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(), 8000).then(function (gz) {
                var t0 = performance.now();
                return new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (raw) {
                    var ms = performance.now() - t0;
                    out.gzip = { ok: raw.byteLength === data.length, mbps: Math.round(data.length / (1 << 20) / (ms / 1000)), ratio: +(gz.byteLength / data.length).toFixed(2) };
                    return out;
                });
            }).catch(function (e) { out.gzip = { ok: false, err: String(e.message || e).slice(0, 60) }; return out; });
        });
    }

    function buildStages() {
        var DRAW_LEVELS = [50, 100, 200, 400, 800, 1600, 3200, 6400];
        var TRI_LEVELS = [65536, 131072, 262144, 524288, 1048576, 2097152, 4194304];
        var FILL_LEVELS = [1, 2, 4, 8, 16, 32];
        function fillSub(w, h) { return lvl(w + 'x' + h, [w, h], FILL_LEVELS, function (v) { fillN = v; }, drawFill, function (v) { return w + '×' + h + ' × ' + v; }); }
        var refresh = measureStage('refresh', QUICK ? 20 : 90, drawBlank, function () {
                for (var i = 0; i < nS; i++) sortBuf[i] = ivals[i]; for (i = nS; i < MAXS; i++) sortBuf[i] = 1e9; sortBuf.sort();
                base = Math.max(5, Math.min(40, sortBuf[nS >> 1])); hz = Math.round(1000 / base); emptyAvg = Math.max(base, ST.avg);
                R.refresh = { hz: hz, median: +base.toFixed(2), avg: +ST.avg.toFixed(2), worst: +ST.worst.toFixed(1), gpuTimer: !!tq };
            });
        var present = presentStage(function (o) { R.present = o; });
        STAGES_SMOOTH = [refresh, present];
        STAGES_FULL = [
            refresh,
            paceStage(function (o) { R.pace = o; }),
            present,
            taskStage('feats', function () { return Promise.resolve(features()); }, function (r) { R.gl = r; }),
            rampStage('draws', [lvl('draws', [640, 360], DRAW_LEVELS, function (v) { drawN = v; }, drawDraws, function (v) { return v + ' / frame'; })],
                function (o) { R.draws = { max: o[0].best, fps1: o[0].fps1, cpuPer100: o[0].best ? +(o[0].cpu / o[0].best * 100).toFixed(3) : 0, steps: o[0].steps }; }),
            rampStage('tris', [lvl('tris', [640, 360], TRI_LEVELS, function (v) { triN = v; }, drawTris, kfmt)],
                function (o) { R.tris = { max: o[0].best, fps1: o[0].fps1, steps: o[0].steps }; }),
            rampStage('fill', [fillSub(854, 480), fillSub(960, 540), fillSub(1280, 720), fillSub(1920, 1080)],
                function (o) { R.fill = {}; for (var i = 0; i < o.length; i++) R.fill[o[i].name] = { max: o[i].best, fps1: o[i].fps1, steps: o[i].steps }; }),
            rampStage('upload', [
                lvl('buffer', [640, 360], [65536, 262144, 1048576, 4194304], function (v) { upBytes = v; }, drawUploadBuf, bfmt),
                lvl('texture', [640, 360], [128, 256, 512, 1024], function (v) { upSide = v; }, drawUploadTex, function (v) { return v + '²'; }, function (v) { return Math.round(v / 64) * 64; })
            ], function (o) { R.upload = { buffer: o[0].best, texture: o[1].best, steps: [o[0].steps, o[1].steps] }; }),
            cityStage(function (o) { R.city = o; R.city.draws = cityDraws; R.city.tris = cityTris; }),
            shaderStage(function (o) { R.shaders = o; }),
            cpuStage(function (o) { R.cpu = o; }),
            taskStage('audio', audioTask, function (o) { R.audio = o; }),
            taskStage('more', moreTask, function (o) { R.more = o; })
        ];
    }

    function device() {
        var ua = navigator.userAgent, m = /Chrom(?:e|ium)\/(\d+)/.exec(ua) || /\) (\d{2,3})\.\d+\.\d+\.\d+\//.exec(ua), tz = /Tizen (\d+(?:\.\d+)?)/.exec(ua), mem = performance.memory;
        return {
            tier: info && info.quality ? info.quality.tier : '?', api: MyPC.apiLevel, standalone: !!(info && info.standalone), lang: info ? info.lang : '?',
            chrome: m ? +m[1] : 0, tizen: tz ? tz[1] : '', ua: ua.slice(0, 200), cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0,
            heapLimitMB: mem ? Math.round(mem.jsHeapSizeLimit / 1048576) : 0, screen: [screen.width, screen.height], win: [window.innerWidth, window.innerHeight],
            dpr: window.devicePixelRatio || 1
        };
    }

    function startTest(kind) {
        clearScreen(); mode = 'test'; shotTaken = false; runId++; useCtx(CN);
        STAGES = kind === 'full' ? STAGES_FULL : STAGES_SMOOTH;
        R = { v: VERSION, kind: kind, when: new Date().toISOString(), quick: QUICK, dev: device(), lowLatency: CD ? CD.desync : null, gl: GLINFO };
        var wp = Math.round(window.innerWidth * (window.devicePixelRatio || 1)), hp = Math.round(window.innerHeight * (window.devicePixelRatio || 1));
        outW = Math.min(1920, Math.max(960, wp)); outH = Math.round(outW * 9 / 16); if (hp && hp < outH) { outH = Math.max(540, hp); outW = Math.round(outH * 16 / 9); }
        si = -1; nextStage();
    }
    function nextStage() {
        si++; stageDone = false;
        if (si >= STAGES.length) return finish();
        stage = STAGES[si]; showRun(); stage.start();
    }
    function dropExtraCanvas() { var x = document.querySelector('canvas.probe2'); if (x && x.parentNode) x.parentNode.removeChild(x); }
    function stopTest() { freeTargets(); if (tqOpen) gpuEnd(); dropExtraCanvas(); runId++; stage = null; si = -1; useCtx(CN); gl.disable(gl.BLEND); gl.depthMask(true); showTitle(); }

    // ------------------------------------------------------------------ results
    // judged on the chip's time (what the game controls) and on pacing compared with an empty screen on this TV
    function verdict(c, budget) {
        if (!c) return t.none;
        var paceOk = c.fps >= 1000 / emptyAvg * 0.95;
        if (c.gpu >= 0) return c.gpu <= budget && paceOk ? t.ok : c.gpu <= budget * 1.35 ? t.tight : t.slow;
        return paceOk ? t.ok : c.fps >= 1000 / emptyAvg * 0.85 ? t.tight : t.slow;
    }
    function paceTxt(x) { return x ? Math.round(x.fps) + ' FPS  ·  ' + Math.round(x.late * 100) + '% ' + t.late : t.none; }
    function steady(x, fps) { if (!x) return t.none; return x.late <= 0.03 && x.fps >= fps * 0.95 ? t.ok : x.fps >= fps * 0.85 ? t.tight : t.slow; }
    function tail() {                     // the tearing question (after the moving bars), then Send / Run again
        if (R.present && R.present.dbars) {
            el('div', 'tearq', t.tearQ, screenEl);
            var tb = el('div', 'btns', null, screenEl);
            button(t.clean, 'clean', tb); button(t.torn, 'torn', tb); button(t.send, 'send', tb); button(t.again, 'again', tb);
        } else { var b2 = el('div', 'btns', null, screenEl); button(t.send, 'send', b2); button(t.again, 'again', b2); }
        statusEl = el('div', 'status', '', screenEl);
        paintFocus();
        if (MyPC.apiLevel >= 17) MyPC.back(true);
    }
    function finishSmooth() {
        var pr = R.present || {}, d = R.dev;
        R.verdict = { low720: steady(pr.d720, hz), low30: steady(pr.d720l30, 30), normal720: steady(pr.n720, hz) };
        el('div', 'h', t.results + '  ·  ' + t.smooth + '  ·  ' + VERSION, screenEl);
        el('div', 'verdict', t.lowD + ' 720p: ' + R.verdict.low720 + '   ·   ' + t.at30 + ': ' + R.verdict.low30 + '   ·   ' + t.normalD + ': ' + R.verdict.normal720, screenEl);
        var grid = el('div', 'grid', null, screenEl), L = el('div', 'col', null, grid), Rc = el('div', 'col', null, grid);
        function row(parent, label, value) { var r = el('div', 'row', null, parent); el('div', 'l', label, r); el('div', 'v', value, r); }
        row(L, t.tv, d.tier + '  ·  ' + hz + ' Hz  ·  Tizen ' + (d.tizen || '-') + '  ·  Chrome ' + d.chrome + '  ·  ' + String((R.gl || {}).renderer || '').slice(0, 20));
        row(L, t.normalD + ' 1280×720', paceTxt(pr.n720));
        row(L, t.lowD + ', ' + t.empty, paceTxt(pr.dclear));
        row(Rc, t.lowD + ' 960×540', paceTxt(pr.d540));
        row(Rc, t.lowD + ' 1280×720', paceTxt(pr.d720));
        row(Rc, t.lowD + ' 1280×720, ' + t.at30, paceTxt(pr.d720l30));
        row(L, t.lowD + ' 1280×720 → ' + outH + 'p', paceTxt(pr.d720up));
        tail();
        if (MyPC.apiLevel >= 11) MyPC.report('TV test ' + VERSION + ' smooth: low 720p ' + (pr.d720 ? pr.d720.fps + ' fps ' + Math.round(pr.d720.late * 100) + '% late' : '-') + ', normal 720p ' + (pr.n720 ? pr.n720.fps : '-') + ', low30 late ' + (pr.d720l30 ? pr.d720l30.late : '-'), { present: pr, refresh: R.refresh, tizen: d.tizen, chrome: d.chrome });
        MyPC.announce(t.results + '. ' + t.lowD + ': ' + R.verdict.low720 + '. ' + t.tearQ);
    }
    function finish() {
        mode = 'results'; stage = null; runBox.style.display = 'none'; runBar.style.transform = 'scaleX(1)';
        useCtx(CN); size(640, 360);
        R.gpuTimerWorks = !!(tq && gpuSeen);
        window.SK_PROBE = R;                                  // for automated checks
        if (R.kind !== 'full') { clearScreen(); screenEl = el('div', 'card res', null, ui); return finishSmooth(); }
        var c = R.city || {}, d = R.dev, g = R.gl || {};
        R.verdict = { perf: verdict(c.A, GPU_BUDGET), bal: verdict(c.B, GPU_BUDGET), qual: verdict(c.D, 24) };
        clearScreen();
        screenEl = el('div', 'card res', null, ui);
        el('div', 'h', t.results + '  ·  ' + VERSION, screenEl);
        el('div', 'verdict', t.perf + ': ' + R.verdict.perf + '   ·   ' + t.bal + ': ' + R.verdict.bal + '   ·   ' + t.qual + ': ' + R.verdict.qual, screenEl);
        var grid = el('div', 'grid', null, screenEl), L = el('div', 'col', null, grid), Rc = el('div', 'col', null, grid);
        function row(parent, label, value) { var r = el('div', 'row', null, parent); el('div', 'l', label, r); el('div', 'v', value, r); }
        var hzTxt = fmt(t.atHz, 'hz', hz);
        row(L, t.tv, d.tier + '  ·  ' + d.screen[0] + '×' + d.screen[1] + '  ·  ' + hz + ' Hz  ·  ' + d.cores + ' ' + t.cores + '  ·  Tizen ' + (d.tizen || '-') + '  ·  Chrome ' + d.chrome);
        var pc = R.pace || {}, pr = R.present || {}, pf = function (x) { return x ? Math.round(x.fps) : '-'; };
        row(L, t.pace, t.empty + ' ' + pf(pc.clear) + '  ·  ' + t.lowlat + ' ' + pf(pc.desync) + ' / 720p ' + pf(pr.d720) + '  ·  ' + t.at30 + ' ' + (pr.d720l30 ? Math.round((1 - pr.d720l30.late) * 100) + '%' : '-'));
        row(L, t.draws + '  ·  ' + t.tris + ' ' + hzTxt, (R.draws ? R.draws.max + ' (' + R.draws.cpuPer100 + ' ms / 100)' : '-') + '  ·  ' + (R.tris ? kfmt(R.tris.max) : '-'));
        var f = R.fill || {};
        row(L, t.fill, ['854x480', '960x540', '1280x720', '1920x1080'].map(function (k) { return k.split('x')[1] + 'p ×' + (f[k] ? f[k].max : '-'); }).join('  ·  '));
        row(L, t.upload, R.upload ? t.buffer + ' ' + (R.upload.buffer ? bfmt(R.upload.buffer) : '-') + '  ·  ' + t.texture + ' ' + (R.upload.texture ? R.upload.texture + '²' : '-') : '-');
        var sh = R.shaders || {};
        row(L, t.shaders + '  ·  ' + t.cpu, (sh.total != null ? '8: ' + sh.total + ' ms (max ' + sh.max + '), ' + t.parallel + ' ' + (sh.parallel ? sh.parallel.total + ' ms' : t.no) : '-') + '  ·  ' + (R.cpu ? R.cpu.median + ' ms' : '-'));
        var cr = el('div', 'row', null, Rc); el('div', 'l', t.city + ' (FPS  ·  1% low)', cr);
        var CL = [['A', '960×540'], ['B', '960×540 → ' + outH + 'p'], ['C', '1280×720'], ['D', '1280×720 MSAA ' + (msSamples || '-') + '×'], ['E', '1920×1080']];
        for (var ci = 0; ci < CL.length; ci++) { var cc = c[CL[ci][0]]; el('div', 'v', CL[ci][1] + ':  ' + (cc ? Math.round(cc.fps) + '  ·  ' + Math.round(cc.low) + (cc.gpu >= 0 ? '  ·  ' + t.gpu1 + ' ' + cc.gpu + ' ms' : '') : t.none), cr); }
        row(Rc, t.gpu + '  ·  ' + t.feats, String(g.renderer || '?').slice(0, 16) + '  ·  ' + t.crowd + ' ' + (g.vtf ? '✓' : '✗') + '  ·  ' + t.floatfb + ' ' + (g.fb16 ? '✓' : '✗') + '  ·  ASTC ' + (g.ext && g.ext.WEBGL_compressed_texture_astc ? '✓' : '✗') + '  ·  ETC ' + (g.ext && g.ext.WEBGL_compressed_texture_etc ? '✓' : '✗'));
        var au = R.audio || {}, as = [];
        for (var k in au) as.push(au[k].name + ' ' + (au[k].ok ? '✓' : '✗'));
        row(Rc, t.audio, as.join('  ·  ') || '-');
        var mo = R.more || {};
        row(Rc, t.more, 'Worker ' + (mo.worker && mo.worker.ok ? '✓ ' + mo.worker.rtt + ' ms' : '✗') + '  ·  gzip ' + (mo.gzip && mo.gzip.ok ? '✓ ' + mo.gzip.mbps + ' MB/s' : '✗'));
        tail();
        // the owner sees this in the App Store Manager (Errors page); MyPC.bug only when the player asks
        if (MyPC.apiLevel >= 11) {
            var a = c.A || {};
            MyPC.report('TV test ' + VERSION + ': ' + d.tier + ', 960x540 ' + Math.round(a.fps || 0) + '/' + Math.round(a.low || 0) + ' fps, chip ' + (a.gpu != null ? a.gpu : '?') + ' ms, ' + (R.draws ? R.draws.max : 0) + ' draws, ' + kfmt(R.tris ? R.tris.max : 0) + ' tris, ' + String(g.renderer || '').slice(0, 40),
                { hz: hz, pace: R.pace, present: R.present, draws: R.draws && R.draws.max, tris: R.tris && R.tris.max, city: R.city, cpu: R.cpu, gpu: String(g.renderer || '').slice(0, 80), chrome: d.chrome, tizen: d.tizen, cores: d.cores });
        }
        MyPC.announce(t.results + '. ' + t.perf + ': ' + R.verdict.perf + '. ' + t.bal + ': ' + R.verdict.bal + '. ' + t.qual + ': ' + R.verdict.qual + '.');
    }
    var sending = false;
    function send() {
        if (sending || !statusEl) return;
        if (info && info.standalone) { statusEl.textContent = t.standalone; return; }
        if (!(MyPC.apiLevel >= 22) || !MyPC.bug) { statusEl.textContent = fmt(t.notsent, 'code', 'old My PC'); return; }
        sending = true; statusEl.textContent = t.sending;
        var img = shotTaken ? shotCanvas.toDataURL('image/jpeg', 0.7) : undefined;
        MyPC.bug('TV test ' + VERSION + ' ' + R.kind, R, img).then(function (id) { sending = false; if (statusEl) statusEl.textContent = fmt(t.sent, 'id', id); MyPC.announce(String(id)); },
            function (e) { sending = false; if (statusEl) statusEl.textContent = fmt(t.notsent, 'code', (e && e.code) || 'error'); });
    }
    function activate() {
        var b = buttons[focus]; if (!b) return;
        var id = b.dataset.id;
        if (id === 'smooth' || id === 'full') startTest(id);
        else if (id === 'again') startTest(R.kind);
        else if (id === 'send') send();
        else if (id === 'clean' || id === 'torn') {
            R.tear = id;
            for (var i = 0; i < buttons.length; i++) {
                var bi = buttons[i].dataset.id;
                if (bi === 'clean' || bi === 'torn') buttons[i].textContent = (bi === id ? '✓ ' : '') + t[bi];
                if (bi === 'send') focus = i;
            }
            paintFocus();
        }
    }

    // ------------------------------------------------------------------ loop (one rAF, fixed 60 Hz update)
    var raf = 0, last = 0, acc = 0, STEP = 1000 / 60;
    function update() { T += 1 / 60; if (mode !== 'test' || (stage && (stage.key === 'city' || stage.key === 'present' || stage.key === 'pace'))) updateCity(1 / 60); }
    function frame(ts) {
        raf = requestAnimationFrame(frame);
        if (!last) last = ts;
        acc += Math.min(250, ts - last); last = ts;
        while (acc >= STEP) { update(); acc -= STEP; }
        gpuPoll();
        if (mode === 'test' && stage) {
            stage.frame(ts);
            if (stageDone) nextStage();
        } else if (mode === 'title' || mode === 'results') {
            useCtx(CN); gl.bindFramebuffer(gl.FRAMEBUFFER, null); drawCity(canvas.width, canvas.height);
        }
    }
    function startLoop() { if (!raf) { last = 0; acc = 0; raf = requestAnimationFrame(frame); } }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    function onInput(action, pressed) {
        if (mode === 'title') {
            if (action === 'cancel') return false;           // nothing to close: My PC's menu
            if (!pressed) return true;
            if (action === 'left' || action === 'up') { focus = (focus + buttons.length - 1) % buttons.length; paintFocus(); }
            else if (action === 'right' || action === 'down') { focus = (focus + 1) % buttons.length; paintFocus(); }
            else if (action === 'confirm') activate();
            return true;
        }
        if (mode === 'test') {
            if (pressed && action === 'cancel') stopTest();
            return true;
        }
        if (mode === 'results') {
            if (!pressed) return true;
            if (action === 'cancel') { showTitle(); return true; }
            if (action === 'left' || action === 'up') { focus = (focus + buttons.length - 1) % buttons.length; paintFocus(); }
            else if (action === 'right' || action === 'down') { focus = (focus + 1) % buttons.length; paintFocus(); }
            else if (action === 'confirm') activate();
            return true;
        }
        return action !== 'cancel';
    }

    function onResize() { /* the canvas keeps its internal size; CSS scales it to the window */ }

    MyPC.init({
        onInit: function (inf) {
            info = inf; t = TEXT[inf.lang] || TEXT.en;
            document.documentElement.lang = TEXT[inf.lang] ? inf.lang : 'en';
            if (inf.rtl) document.documentElement.setAttribute('dir', 'rtl');
            canvas = document.getElementById('c'); ui = document.getElementById('ui');
            runBox = el('div', 'run', null, ui); runStep = el('div', 'step', '', runBox); runName = el('div', 'name', '', runBox);
            var bar = el('div', 'bar', null, runBox); runBar = el('i', null, null, bar); runNow = el('div', 'now', '', runBox); runBox.style.display = 'none';
            var dc = document.createElement('canvas'); dc.id = 'd'; dc.width = 640; dc.height = 360; dc.style.visibility = 'hidden';
            document.body.insertBefore(dc, ui);
            try {
                MyPC.progress(0.2);
                CN = makeCtx(canvas, false, true);
                if (!CN) { MyPC.fail(t.nogl); return; }
                MyPC.progress(0.45);
                try { CD = makeCtx(dc, true, false); } catch (e) { CD = null; MyPC.report(e, { where: 'low-latency context' }); }
                useCtx(CN);
                shotCanvas = document.createElement('canvas'); shotCanvas.width = 960; shotCanvas.height = 540;
                buildStages();
                MyPC.progress(0.8);
                var f = features(); msSamples = f.msaa; GLINFO = f;
                tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); tgl = gl;
                if (tq) for (var qi = 0; qi < TQN; qi++) tqs.push(gl.createQuery());
            } catch (e) { MyPC.report(e, { where: 'init' }); MyPC.fail(String(e.message || e).slice(0, 200)); return; }
            window.addEventListener('resize', onResize);
            MyPC.progress(1);
            MyPC.ready();
        },
        onStart: function () {
            try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) ac = new AC(); } catch (e) { ac = null; }
            showTitle(); startLoop();
            MyPC.announce('Strait Kings. ' + t.sub + '. ' + t.start);
        },
        onPause: function () {
            stopLoop();
            if (ac && ac.state === 'running') ac.suspend();
        },
        onResume: function () {
            if (mode === 'test' && stage && stage.restart) stage.restart();     // a pause spoils the current measurement: measure it again
            if (ac && ac.state === 'suspended') ac.resume();
            startLoop();
        },
        onDestroy: function () {
            stopLoop();
            for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
            timers = [];
            if (worker) { worker.terminate(); worker = null; } if (workerUrl) { URL.revokeObjectURL(workerUrl); workerUrl = null; }
            if (ac) { try { ac.close(); } catch (e) {} ac = null; }
            window.removeEventListener('resize', onResize);
            dropExtraCanvas();
            if (gl) { freeTargets(); }
            var all = [CN, CD]; for (var ci = 0; ci < 2; ci++) if (all[ci]) { var lose = all[ci].gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
            CN = CD = null; gl = null;
        },
        onInput: onInput
    });
})();
