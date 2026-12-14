// (0.40.0, owner 2026-12-10: "a playable Police Career mode; the whole game must know the current career and act on it")
// The ONE source of truth for who he is: 'underworld' (the crime story, as before) or 'badge' (a police officer). Every system
// that depends on it asks isCriminal() / isPolice() here, never a flag of its own. Each career has its own save slot
// (slotKey: 'auto' / 'auto_b', the career id stored in it: src/sim/save.js), the last one played is kept in 'career'.
// The police career's own progress lives here too: rank, police XP, the shift and its pay, the statistics, the uniform and the
// patrol car chosen at the station. Nothing here allocates per frame.

export const RANKS = ['cadet', 'officer', 'senior', 'sergeant', 'lieutenant'];
export const RANK_XP = [0, 600, 1600, 3200, 5600];            // police XP to reach each rank
export const SALARY = [60, 85, 115, 150, 200];                 // DH per game hour on shift, by rank (a shift of 8 h: 480-1600 DH)
export const SHIFT_XP = 40;                                    // police XP per game hour on shift
// the patrol cars at the station, by the rank that unlocks them: [style, paint, rank, model] (0.44.0: model = the owner's police cars,
// src/world/polcars.js: 1 saloon, 2 SUV, 3 muscle car, 4 coupé; all in the Sûreté Nationale's livery)
export const PATROL = [['police', null, 0, 1], ['suv', [0.025, 0.025, 0.03], 2, 2], ['sedan', [0.93, 0.94, 0.96], 3, 3], ['sedan', [0.93, 0.94, 0.96], 4, 4], ['pmoto', [0.95, 0.95, 0.97], 0, 0]];   // (0.57.0: 4 the police motorbike, the motorcycle unit's)
// the uniforms (the clothes system's cuts): service blue, summer shirt, intervention
export const UNIFORMS = [
    { tops: 'shirt.navy', bottoms: 'chinos.navy', shoes: 'leather.black', trad: '', hats: 'cap.navy', glasses: '', watches: '', cases: '' },
    { tops: 'shirt.sky', bottoms: 'chinos.navy', shoes: 'leather.black', trad: '', hats: 'cap.navy', glasses: '', watches: '', cases: '' },
    { tops: 'hoodie.black', bottoms: 'cargo.black', shoes: 'leather.black', trad: '', hats: 'cap.black', glasses: '', watches: '', cases: '' },
];

export const career = { day: 0, caseDay: -1, caseIdx: 0,
    id: 'underworld',
    rank: 0, xp: 0, uni: 0, car: 0,
    shift: false, shiftMin: 0,                                  // on shift, and the game minutes worked in it
    st: { arr: 0, stops: 0, calls: 0, purs: 0, fail: 0, shifts: 0, pay: 0 },
    misconduct: 0,                                              // crimes an officer committed (src/sim/cop.js copCrime)
    rogue: false,                                               // (0.41.0) his colleagues saw too much: they hunt him until he loses them (then XP lost)
    ver: 0,                                                     // bumped on any change (the HUD / screens repaint)
};

export function isPolice() { return career.id === 'badge'; }
export function isCriminal() { return career.id !== 'badge'; }
export function slotKey(id) { return (id || career.id) === 'badge' ? 'auto_b' : 'auto'; }

export function setCareer(id) {
    career.id = id === 'badge' ? 'badge' : 'underworld';
    try { MyPC.save('career', career.id); } catch (e) { /* standalone */ }
    career.ver++;
}
// the career last played (a save from before 0.40.0: the crime story)
export function lastCareer() {
    let v = null; try { v = MyPC.load('career', null); } catch (e) { /* standalone */ }
    return v === 'badge' ? 'badge' : 'underworld';
}

export function rankOf(xp) { let r = 0; for (let i = 0; i < RANK_XP.length; i++) if (xp >= RANK_XP[i]) r = i; return r; }
// police XP: returns true when it gave a new rank
export function addXp(n) {
    if (!isPolice() || !(n > 0)) return false;
    career.xp += Math.round(n); const r = rankOf(career.xp), up = r > career.rank; career.rank = r; career.ver++; return up;
}
// the XP still needed for the next rank (0 at the top)
export function toNext() { return career.rank >= RANK_XP.length - 1 ? 0 : RANK_XP[career.rank + 1] - career.xp; }

// the shift: started and ended at the station; the clock's minutes are counted by careerStep
export function startShift() { if (!isPolice() || career.shift) return false; career.shift = true; career.shiftMin = 0; career.ver++; return true; }
// ends it: { pay, xp, hours, up } (pay is given by the caller through the bank's why())
export function endShift() {
    if (!career.shift) return null;
    const hours = career.shiftMin / 60, pay = Math.round(hours * SALARY[career.rank]), xp = Math.round(hours * SHIFT_XP);
    career.shift = false; career.shiftMin = 0; career.st.shifts++; career.st.pay += pay;
    const up = addXp(xp); career.ver++;
    return { pay, xp, hours, up };
}
// each step: the game minutes passed while on shift (clock minutes, so the pay follows game time)
export function careerStep(dMin) { if (career.shift && dMin > 0 && dMin < 30) career.shiftMin += dMin; }

// a crime by an officer (src/sim/police.js crime): not a wanted level; counted for the career's own consequences
// TODO(police career, Stage 3): misconduct -> a reprimand, suspension, a demotion; for now only counted and said once in a while
export function misconduct(type) { if (!isPolice()) return false; career.misconduct++; career.ver++; return true; }

// places per career (one table): what a police officer does not use
const BADGE_OFF = { guns: 1, drones: 1, respray: 1, fight: 1, race: 1, biz: 1 };
export function careerHidden(S) {
    if (!S) return false;
    if (S.kind === 'station') return !isPolice();               // the police station: only for an officer
    if (!isPolice()) return false;
    return !!BADGE_OFF[S.kind] || S.tpl === 'club' || S.tpl === 'fight';
}
// phone apps per career: the crime ones off duty for an officer, the dispatch app only for him
export function appHidden(id) {
    if (id === 'ghost' || id === 'cops') return isPolice();
    if (id === 'disp') return !isPolice();
    return false;
}
// a police car he may take: in the crime story any (a crime); as an officer only his own patrol car
export function mayTakePolice(own) { return isCriminal() || !!own; }

export function careerSave() {
    return isPolice() ? { d: career.day, cd: career.caseDay, k: career.caseIdx, r: career.rank, x: career.xp, u: career.uni, c: career.car, s: career.shift ? 1 : 0, m: Math.round(career.shiftMin), st: Object.assign({}, career.st), mc: career.misconduct } : null;
}
export function careerLoad(o) {
    career.day = 0; career.caseDay = -1; career.caseIdx = 0; career.rank = 0; career.xp = 0; career.uni = 0; career.car = 0; career.shift = false; career.shiftMin = 0; career.misconduct = 0;
    const S = career.st; S.arr = S.stops = S.calls = S.purs = S.fail = S.shifts = S.pay = 0;
    if (o && typeof o === 'object') {
        career.xp = Math.max(0, o.x | 0); career.rank = rankOf(career.xp); career.uni = Math.min(7, Math.max(-1, o.u === undefined ? 0 : o.u | 0));   // (0.42.0: the 8 units of src/sim/uniforms.js, -1 his own clothes)
        career.car = Math.max(0, Math.min(PATROL.length - 1, o.c | 0)); career.shift = !!o.s; career.shiftMin = Math.max(0, +o.m || 0); career.misconduct = o.mc | 0;
        if (o.st) for (const k in S) S[k] = Math.max(0, o.st[k] | 0);
        career.day = Math.max(0, o.d | 0); career.caseDay = o.cd === undefined ? -1 : o.cd | 0; career.caseIdx = Math.max(0, o.k | 0);   // (0.43.0 the cases: the day, the last case's day, the next case)
        if (career.caseDay > career.day) career.caseDay = -1;    // (0.55.2: a case day ahead of the day would hold the next case back for good)
    }
    career.ver++;
}
