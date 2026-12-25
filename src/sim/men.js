// His men (0.88.0, Act 3's second ending, docs/ACT3_OUTLINE.md): who stayed runs the city, and two of his men can be called to help in
// a fight. WhatUp > Your men: he asks, they answer, a moment later they come round a corner on foot, one with a pistol, one with an SMG.
// They keep by him, ride along where there is room, take on whoever fights him, and get up again when they are knocked down
// (src/sim/agents.js makeBro, as the story's people). They go home when he says so, after a quiet while, when he is arrested or dies,
// when a mission begins, or when he leaves them behind for good (another town, a boat, the air); then they rest an hour of the game.
import { game } from './state.js';
import { player, room } from './player.js';
import { drive } from './drive.js';
import { agents, spawnAgent, freeAgent, makeBro } from './agents.js';
import { hiddenSpot, spot, seen } from './salmawalk.js';
import { wu, wuAdd } from './msgs.js';
import { clock } from './clock.js';
import { heat } from './police.js';
import { world } from '../world/world.js';

export const MEN = 'men';
const QUIET = 240, REST = 60, HP = 190, GUNS = [2, 3];                // s without an enemy, then they go; s of rest (an hour of the game)
export const men = { st: '', t: 0, rest: 0, quiet: 0, arrests: 0, deaths: 0, hs: 0, msg: '', ver: 0, L: [null, null] };
let E = { busy: () => false, air: () => false };
export function menInit(env) { E = env; }
export function menReset() { sendOff(); men.st = ''; men.t = men.rest = men.quiet = men.hs = 0; men.msg = ''; men.ver++; }
export function menOffer() { return game.ending === 'stay' && !men.st && men.rest <= 0 && !E.busy() && !E.air() && !world.town; }
const say = (k) => wuAdd(MEN, { k, m: clock.min }), me = (k) => wuAdd(MEN, { k, me: 1, m: clock.min });
export function askMen() {
    if (!menOffer()) return false;
    me('mn_ask'); men.st = 'ask'; men.t = 3 + Math.random() * 3; men.arrests = game.arrests; men.deaths = game.deaths; men.ver++; return true;
}
export function menHome() { if (!men.st) return false; me('mn_bye'); end(men.st === 'with' ? 'mn_byeR' : ''); return true; }
function mine(A) { return !!A && A.on && A.tag === MEN; }
// they walk off as anybody would, or are simply gone where nobody sees it (in his car, below the street, far away)
function sendOff() {
    for (let i = 0; i < 2; i++) {
        const A = men.L[i]; men.L[i] = null; if (!mine(A)) continue;
        if (A.inCar || !seen(A.x, A.z)) { freeAgent(A); continue; }
        A.bro = A.ally = A.friend = A.hold = false; A.tgt = null; A.P.noDie = false; A.faint = -0.5; A.tag = ''; A.w = 0; A.civ = true; A.mode = 3;
    }
}
function end(line) { sendOff(); if (line) say(line); men.st = ''; men.rest = REST; men.ver++; }
function fighting() { for (let i = 0; i < agents.list.length; i++) { const B = agents.list[i]; if (B.on && B.hostile && B.P.hp > 0 && B.dist < 60) return true; } return heat.level > 0; }
export function menStep(dt) {
    if (men.rest > 0 && (men.rest -= dt) <= 0) men.ver++;
    if (game.ending === 'stay' && !wu.th[MEN] && !E.busy()) say('mn_hi');                 // (the first word from them, once)
    if (!men.st) return;
    if (game.ending !== 'stay' || E.busy()) { end(''); return; }
    if (game.arrests !== men.arrests || game.deaths !== men.deaths) { end('mn_lost'); return; }
    if (men.st === 'ask') { if ((men.t -= dt) <= 0) { say('mn_yes'); men.st = 'coming'; men.t = 5; men.hs = 0; men.quiet = 0; men.ver++; } return; }
    const px = drive.on ? drive.veh.px : player.x, pz = drive.on ? drive.veh.pz : player.z;
    if (men.st === 'coming') {
        men.t -= dt; if (men.t > 0) return;
        if (men.t < -90) { end('mn_far'); return; }                    // (nowhere to come from: out at sea, in the air)
        if (room.on || E.air() || (men.hs -= dt) > 0) return;
        men.hs = 0.75; if (!hiddenSpot(px, pz, 24, 60)) return;
        const x = spot()[0], z = spot()[1], h = Math.atan2(px - x, pz - z);
        for (let i = 0; i < 2; i++) {
            const A = spawnAgent(1, GUNS[i], x + Math.cos(h) * 1.1 * i, z - Math.sin(h) * 1.1 * i, h); if (!A) continue;
            makeBro(A, GUNS[i], HP, null, false); A.tag = MEN; A.slot = i; men.L[i] = A;
        }
        if (mine(men.L[0]) || mine(men.L[1])) { men.st = 'with'; men.quiet = 0; men.msg = 'mn_here'; men.ver++; }
        return;
    }
    let n = 0;
    for (let i = 0; i < 2; i++) {
        const A = men.L[i]; if (!mine(A)) { men.L[i] = null; continue; }
        n++; if (A.fell) A.fell = false;
        const in_ = room.on && !A.P.inRoom;                              // he is in a house: they wait at the door
        if (in_ !== !!A.hold) { A.hold = in_; A.pcx = A.x; A.pcz = A.z; }
    }
    if (!n) { end('mn_lost'); return; }
    men.quiet = fighting() ? 0 : men.quiet + dt;
    if (men.quiet > QUIET || ((E.air() || world.town) && men.quiet > 40)) end('mn_quiet');
}
