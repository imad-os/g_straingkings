// The hero's name (0.15.4, owner 2026-12-02: "use the My PC user profile to get the name, not one name for all"): the story's
// texts are written for "Rayan"; at start every text of the player's language (the game's strings and the story's) is given
// the first name of the My PC profile playing (info.profile.name). No profile, or a generic one: Rayan stays.
export const hero = { name: 'Rayan', handle: '@rayan.tng', dev: false };
// (0.39.4, owner 2026-12-10: "Dev tools must be for me only; my username in My PC is 'imad'"): the pause menu's Developer tools only for
// that profile, or on a local test page (?dev on localhost: the browser checks)
const OWNER = 'imad';
export function devAllowed() {
    if (hero.dev) return true;
    try { return /[?&]dev\b/.test(location.search) && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); } catch (e) { return false; }
}
const GENERIC = /^(player|guest|user|joueur|invité|jugador|invitado|profile|default|admin|لاعب|ضيف)\d*$/i;

export function heroFromProfile(info) {
    const P = info && info.profile;
    hero.dev = !!P && [P.name, P.id, P.username].some(v => typeof v === 'string' && v.trim().toLowerCase() === OWNER);
    let n = P && typeof P.name === 'string' ? P.name.trim() : '';
    n = n.split(/\s+/)[0] || '';                                        // the first name
    n = n.replace(/[<>&"{}\\]/g, '').slice(0, 16);
    if (!n || GENERIC.test(n)) return hero;
    if (/^[a-z]/.test(n)) n = n[0].toUpperCase() + n.slice(1);
    hero.name = n;
    const slug = n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    hero.handle = '@' + (slug || 'me') + '.tng';
    return hero;
}

// French elides before a vowel: "de Imad" -> "d’Imad", "que Imad" -> "qu’Imad", "le / la" never come before a name
function nameIn(s, lang) {
    const N = hero.name;
    if (lang === 'fr' && /^[aeiouyhâàéèêîïôûAEIOUYHÂÀÉÈÊÎÏÔÛ]/.test(N))
        s = s.replace(/\b([Dd])e Rayan\b/g, '$1’' + N).replace(/\b([Qq])ue Rayan\b/g, '$1u’' + N).replace(/\b([Jj])e Rayan\b/g, '$1e ' + N);
    return s.replace(/\bRayan\b/g, N).replace(/ريان/g, N);
}
function walk(o, lang, depth) {
    if (!o || depth > 4) return;
    for (const k in o) {
        const v = o[k];
        if (typeof v === 'string') { if (v.indexOf('Rayan') >= 0 || v.indexOf('ريان') >= 0) o[k] = nameIn(v, lang); }
        else if (v && typeof v === 'object') walk(v, lang, depth + 1);
    }
}
// called once on the language's strings and once on the story's texts (both loaded at start, nothing per frame)
export function nameTexts(o, lang) { if (hero.name !== 'Rayan') walk(o, lang, 0); }
