// The police radio's log for the phone's Cop Scanner (0.10.1, docs/phone_funcs.md 4): written by the police AI itself
// (src/sim/police.js) at each real event (a crime reported, by an officer or a caller; the stars going up; a unit sent; a
// roadblock; the helicopter up; sight of him lost / found again; the search called off), with where it happened and how he
// was seen (on foot, or the vehicle's style and paint at that moment). The phone writes the words (4 languages, street and
// area names) only when the app is open. No event, no message. At most 40 kept (an object per event: events are rare).
export const scan = { log: [], ver: 0, searching: false, heli: false };
export function copLog(kind, x, z, a, b, veh, paint, min) {
    scan.log.unshift({ k: kind, x, z, a: a || 0, b: b || 0, v: veh || '', p: paint || null, m: min || 0 });
    if (scan.log.length > 40) scan.log.length = 40;
    scan.ver++;
}
export function clearScan() { scan.log.length = 0; scan.ver++; }
