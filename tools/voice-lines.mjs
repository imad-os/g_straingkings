// The spoken lines of the people he talks to (strangers) and of Salma, taken from the game's own texts (src/i18n*.js) into
// tools/voice-lines.json, which tools/voices.py turns into recordings (GitHub Action voices.yml). Each line keeps its name
// (what src/audio/voice.js asks for) and its emotion. Run after changing those texts:  node tools/voice-lines.mjs
import fs from 'node:fs';
const { TEXT } = await import('../src/i18n.js');
// her lines' emotions (src/i18n-salma.js gf), and those of the reasons she says no with
const HERS = { hi: 'warm', hi_night: 'soft', hi_love: 'happy', hi_with: 'warm', hi_hurt: 'pain', hi_youhurt: 'scared', hi_heat: 'scared', hi_upset: 'cold',
    how: 'happy', how_tired: 'soft', how_cold: 'cold', sweet: 'happy', sorry: 'soft', ok: 'scared', patch: 'scared', wait: 'ok', follow: 'happy', tea: 'happy',
    job: 'excited', hang: 'excited', dinner: 'happy', no: 'ok', home: 'soft', bye: 'warm', bye_cold: 'cold', fight: 'angry', pain: 'pain', win: 'excited',
    // (0.22.0) coming and going, her missions' words, what she says to what he does
    leave_meet: 'happy', leave_date: 'soft', leave_late: 'warm', come: 'happy', here: 'happy', catch: 'excited', car_in: 'ok', air: 'ok', arrest: 'scream',
    m_go: 'ok', m_win: 'excited', m_fail: 'soft', arrive: 'ok', rem: 'ok', r_letgo: 'ok', r_car: 'happy', r_bike: 'scared', r_crash: 'scream', r_fast: 'scared',
    r_heat: 'scared', r_kill: 'scared', r_attack: 'angry', r_hurt: 'scared', r_rain: 'happy', r_run: 'happy', r_idle: 'warm', r_chat: 'warm' };
const TONE = { warm: 'happy', ok: 'ok', cold: 'cold', scared: 'scared', angry: 'angry', fan: 'excited' };
const FIRST = { time: 'ok', light: 'ok', lost: 'soft', ask: 'soft', fan: 'excited', warn: 'whisper' };
const REPLY = { lost: 'happy', ask: 'happy', photo: 'excited', yes: 'happy', no: 'cold' };
const BARK = { hurt: 'pain', scared: 'scream', angry: 'angry' };
const out = {};
for (const lang of ['en', 'fr', 'es', 'ar']) {
    const t = TEXT[lang], npc = {}, salma = {};
    for (const id in t.tk) for (const tone in t.tk[id]) { if (id === 'news' && tone === 'ok') continue; t.tk[id][tone].forEach((s, i) => { npc[id + '_' + tone + '_' + i] = [s, TONE[tone] || 'ok']; }); }
    for (const k in t.tk_first) t.tk_first[k].forEach((s, i) => { npc['first_' + k + '_' + i] = [s, FIRST[k] || 'ok']; });
    for (const k in t.tk_firstR) { const s = t.tk_firstR[k]; if (!s.includes('%')) npc['firstR_' + k] = [s, REPLY[k] || 'ok']; }
    for (const k in t.tk_bark) t.tk_bark[k].forEach((s, i) => { npc['bark_' + k + '_' + i] = [s, BARK[k]]; });
    for (const k in t.gf) t.gf[k].forEach((s, i) => { salma[k + '_' + i] = [s, HERS[k] || 'ok']; });
    for (const k of ['rl_pt_trust', 'rl_pt_notyet', 'rl_pt_police', 'rl_pt_shift', 'rl_pt_hurt']) salma[k] = [t[k], 'cold'];
    // (0.22.0) the story's objectives in her voice: "Remember: ..." (the name: obj_<mission>_<objective>)
    for (const act of ['act1', 'act2']) {
        const T = JSON.parse(fs.readFileSync(new URL('../assets/missions/' + act + '.' + lang + '.json', import.meta.url), 'utf8'));
        for (const k in T) if (/\.o\d+$/.test(k)) salma['obj_' + k.replace('.', '_')] = [t.gf_rem + ' ' + T[k].replace(/\s*[\/·]\s*OK\b/, ''), 'ok'];
    }
    out[lang] = { npc, salma };
}
fs.writeFileSync(new URL('./voice-lines.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
for (const l in out) console.log(l, Object.keys(out[l].npc).length, 'npc,', Object.keys(out[l].salma).length, 'salma');
