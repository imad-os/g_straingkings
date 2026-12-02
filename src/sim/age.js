// The player's age (0.13.0, owner 2026-12-01: "the night clubs and blood disabled for kids, so ask them about their age"):
// asked once at the first start (src/main.js ageAsk), changed in Settings > Age; saved with MyPC.save('age').
// Under 18: the night clubs closed (doors locked, not on the minimap, the city map or the phone's Maps), no blood whatever the
// Blood setting says, and the phone's Ghost app (contract jobs) hidden; (0.14.7) the Western style's fitted cut is 18+ only
// (src/world/people.js westFit: only v 1). v: 0 not asked yet, 1 18 or older, 2 under 18.
// (0.15.4, owner 2026-12-02: "a mode I can turn on when nobody is around, asking a code so it is never turned on by accident")
// m: Settings > Mature content, off by default, turned on only by typing the code (src/main.js matureToggle); x = what the 18+
// looks and jobs read: 18 or older AND the switch on (the fashion looks and the runway walk, the sequinned club looks, the club
// date and the nights with Salma, the photo jobs, Nadia's arc).
export const age = { v: 0, kid: false, m: false, x: false };
export function setAge(v) { age.v = v; age.kid = v === 2; age.x = v === 1 && age.m; }
export function setMature(on) { age.m = !!on; age.x = age.v === 1 && age.m; }
export const MATURE_CODES = ['free', 'libre', 'gratis', 'مجاني', 'حر'];
export function ageHidden(S) { return age.kid && !!S && S.tpl === 'club'; }      // a place a child does not see
export function ageLoad() { let o = null; try { o = MyPC.load('age', null); } catch (e) { /* standalone */ } age.m = !!(o && o.m); setAge(o && (o.v === 1 || o.v === 2) ? o.v : 0); }
export function ageSave() { try { MyPC.save('age', { v: age.v, m: age.m ? 1 : 0 }); } catch (e) { /* standalone */ } }
