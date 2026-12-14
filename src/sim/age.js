import { careerHidden } from './career.js';
// The player's age (0.13.0, owner 2026-12-01: "the night clubs and blood disabled for kids, so ask them about their age"):
// asked once at the first start (src/main.js ageAsk), changed in Settings > Age; saved with MyPC.save('age').
// Under 18: the night clubs closed (doors locked, not on the minimap, the city map or the phone's Maps), no blood whatever the
// Blood setting says, and the phone's Ghost app (contract jobs) hidden; (0.14.7) the Western style's fitted cut is 18+ only
// (src/world/people.js westFit: only v 1). v: 0 not asked yet, 1 18 or older, 2 under 18.
// (0.15.4, owner 2026-12-02: "a mode I can turn on when nobody is around, asking a code so it is never turned on by accident")
// m: Settings > Mature content, off by default, turned on only by typing the code (src/main.js matureToggle); x = what the 18+
// looks and jobs read: 18 or older AND the switch on (the fashion looks and the runway walk, the sequinned club looks, the club
// date and the nights with Salma, the photo jobs, Nadia's arc).
// (0.31.0, owner 2026-12-07: "age selection: under 16 no romance, under 18 [no] more adult content; under 16 is the default
// for existing users") v: 0 not asked yet, 1 18 or older, 2 under 16, 3 16 or 17. love: romance (Salma) from 16; kid: not an
// adult, or not known (no night clubs, blood or Ghost app).
export const age = { v: 0, kid: true, m: false, x: false, get love() { return this.v === 1 || this.v === 3; } };
export const AGES = [2, 3, 1];                                      // in the order shown: under 16 first (the default)
// (0.57.0, owner: "players under 16 years old must not have access to the criminal mode, I mean street life mode; they can play
// the police career only") street life (the underworld career) from 16: false under 16
export function streetOk() { return age.v !== 2; }
export function setAge(v) { age.v = v; age.kid = v !== 1; age.x = v === 1 && age.m; }
export function setMature(on) { age.m = !!on; age.x = age.v === 1 && age.m; }
export const MATURE_CODES = ['free', 'libre', 'gratis', 'مجاني', 'حر'];
export function ageHidden(S) { return (age.kid && !!S && S.tpl === 'club') || careerHidden(S); }      // a place a child does not see; (0.40.0) or not for this career (src/sim/career.js)
// an answer saved before 0.31.0 (no g): under 16 until chosen again, Mature content off. fallback: nothing saved (dev: 18+)
export function ageLoad(fallback) {
    let o = null; try { o = MyPC.load('age', null); } catch (e) { /* standalone */ }
    const now = !!(o && o.g === 2);
    age.m = !!(now && o.m); setAge(now && AGES.indexOf(o.v) >= 0 ? o.v : o && o.v ? 2 : fallback || 0);
}
export function ageSave() { try { MyPC.save('age', { v: age.v, m: age.m ? 1 : 0, g: 2 }); } catch (e) { /* standalone */ } }
