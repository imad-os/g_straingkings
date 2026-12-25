// The save (DESIGN.md 8): one autosave slot through MyPC.save ('auto', a few hundred bytes): the story's progress, money,
// reputation, weapons and ammo, where he is (decimetres), the time of day and the counters. Written after a mission, after
// a fate, and every 90 s of free play; read once at the start. A save from a later version is read as far as it goes.
import { bankReset } from './bank.js';
import { game } from './state.js';
import { arms } from './combat.js';
import { player } from './player.js';
import { drive } from './drive.js';
import { story, setStory } from './missions.js';
import { shops, bizSave, bizLoad } from './shops.js';
import { clock } from './clock.js';
import { jobsSave, jobsLoad, jobsReset, ringReset } from './jobs.js';   // (0.47.0 the resets: a New Game starts them as new)
import { gigSave, gigLoad, gigsReset } from './gigs.js';
import { garageSave, garageLoad } from './garage.js';
import { romanceSave, romanceLoad, romanceReset } from './romance.js';
import { menReset } from './men.js';
import { viceSave, viceLoad, viceReset } from './vice.js';
import { memSave, memLoad, memReset } from './memory.js';
import { clothesSave, clothesLoad, resetClothes, applyOutfit } from './clothes.js';
import { career, slotKey, careerSave, careerLoad } from './career.js';
import { region } from './region.js';                                // (0.58.0 the town he is in)   // (0.40.0 one slot per career)

// (0.66.0) Play together: a guest in his friend's town keeps the place he left in the save (he goes back there when he leaves)
export const saveOpt = { keepPos: false };
export function saveGame(tod, keepPos) {
    const on = player.on, x = on ? player.x : drive.on ? drive.veh.px : player.x, z = on ? player.z : drive.on ? drive.veh.pz : player.z, h = on ? player.h : drive.on ? drive.veh.yaw() : player.h;
    let p = [Math.round(x * 10), Math.round(z * 10), Math.round(h * 100)];
    if (!on && drive.on && drive.own) p = [Math.round((x + Math.cos(h) * 1.9) * 10), Math.round((z - Math.sin(h) * 1.9) * 10), p[2]];   // (0.30.0: his own car is saved where it is: he stands by its door)
    if (!p.every(Number.isFinite)) keepPos = true;                  // (0.53.3: a broken position is never saved: the last good one stays)
    let rg = region.id, clk = Math.floor(clock.min), td = tod;
    if (keepPos || saveOpt.keepPos) { const old = MyPC.load(slotKey(), null); if (old && old.p) { p = old.p; rg = old.rg || 'tanger'; if (saveOpt.keepPos && typeof old.clk === 'number') { clk = old.clk; if (typeof old.tod === "number") td = old.tod; } } }   // (0.16.31: in a room: the last place outside)   // (0.70.1 Play together: the guest's own clock, not the host's)
    MyPC.save(slotKey(), { v: 1, cr: career.id, pc: careerSave(), m: story.idx, end: game.ending || 0, money: Math.round(game.money), rep: game.rep, d: game.deaths, a: game.arrests, k: game.kills,
        w: arms.have.map(b => (b ? 1 : 0)), ammo: Array.from(arms.ammo), mag: Array.from(arms.mag), cur: arms.cur, ar: Math.round(player.armour || 0), own: Object.keys(shops.owned), bz: bizSave(), jobs: jobsSave(), gg: gigSave(), gv: garageSave(), gf: romanceSave(), vc: viceSave(), mm: memSave(), cl: clothesSave(),
        p, rg, tod: td, clk, trk: story.track ? 1 : 0 });
}
// the saved run (null: a new story)
export function loadGame() {
    const s = MyPC.load(slotKey(), null);
    if (!s || typeof s !== 'object' || !(s.v >= 1)) { careerLoad(null); return null; }
    if ((s.cr || 'underworld') !== career.id) { careerLoad(null); return null; }   // (0.40.0: a slot of the other career is never loaded; a save from before has no cr: the crime story)
    careerLoad(s.pc);
    if (s.rg === 'ouledyahya') { s.rg = 'sidikacem'; if (Array.isArray(s.p)) { s.p[0] += 45482; s.p[1] -= 163847; } }   // (0.60.0: the douar is in Sidi Kacem's map, 4548 m east, 16385 m north of its centre; p in dm)
    setStory(s.m || 0); game.ending = s.end || ''; story.track = s.trk !== 0;      // (the next mission on the GPS: Missions screen)
    bankReset(); game.money = s.money | 0; game.rep = s.rep | 0; game.deaths = s.d | 0; game.arrests = s.a | 0; game.kills = s.k | 0;
    const NW = arms.have.length;                                    // (8 weapons from Phase 4; an older save has 4)
    if (s.w) for (let i = 0; i < NW; i++) arms.have[i] = i === 0 || !!s.w[i];
    if (s.ammo) for (let i = 0; i < NW; i++) arms.ammo[i] = Math.max(0, s.ammo[i] | 0);
    if (s.mag) for (let i = 0; i < NW; i++) arms.mag[i] = Math.max(0, s.mag[i] | 0);
    arms.cur = arms.have[s.cur | 0] ? s.cur | 0 : 0; player.armour = Math.max(0, Math.min(100, s.ar | 0));
    if (Array.isArray(s.own)) for (const id of s.own) shops.owned[id] = true;
    bizLoad(s.bz);                                                  // (the businesses' safes and improvements, 0.7.2)
    jobsLoad(s.jobs); gigLoad(s.gg); garageLoad(s.gv); romanceLoad(s.gf); viceLoad(s.vc); memLoad(s.mm); clothesLoad(s.cl); applyOutfit(player.P);
    return s;
}
// (0.40.0) the run's state back to a new game's, the slots untouched (switching careers: src/main.js switchCareer)
export function resetRun() { const k = slotKey(), keep = MyPC.load(k, null); clearSave(); MyPC.save(k, keep); }
export function clearSave() {
    MyPC.save(slotKey(), null); careerLoad(null);
    setStory(0); game.ending = ''; story.track = true; bankReset(); game.money = 2000; game.rep = 0; game.deaths = game.arrests = game.kills = 0;
    for (let i = 0; i < arms.have.length; i++) { arms.have[i] = i === 0; arms.ammo[i] = arms.mag[i] = 0; } arms.cur = 0; player.armour = 0;
    for (const k in shops.owned) delete shops.owned[k]; shops.owned.home = true; bizLoad(null); garageLoad(null); memReset(); resetClothes(); applyOutfit(player.P);
    gigsReset(); romanceReset(); menReset(); viceReset(); jobsReset(); ringReset();   // (0.47.0: the gig apps, Salma, Nadia's arc, the side jobs and the fight halls were kept from the old run)
}
