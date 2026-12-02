// The player's age (0.13.0, owner 2026-12-01: "the night clubs and blood disabled for kids, so ask them about their age"):
// asked once at the first start (src/main.js ageAsk), changed in Settings > Age; saved with MyPC.save('age').
// Under 18: the night clubs closed (doors locked, not on the minimap, the city map or the phone's Maps), no blood whatever the
// Blood setting says, and the phone's Ghost app (contract jobs) hidden; (0.14.7) the Western style's fitted cut is 18+ only
// (src/world/people.js westFit: only v 1). v: 0 not asked yet, 1 18 or older, 2 under 18.
export const age = { v: 0, kid: false };
export function setAge(v) { age.v = v; age.kid = v === 2; }
export function ageHidden(S) { return age.kid && !!S && S.tpl === 'club'; }      // a place a child does not see
export function ageLoad() { let o = null; try { o = MyPC.load('age', null); } catch (e) { /* standalone */ } setAge(o && (o.v === 1 || o.v === 2) ? o.v : 0); }
export function ageSave() { try { MyPC.save('age', { v: age.v }); } catch (e) { /* standalone */ } }
