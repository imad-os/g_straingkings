// Tanger City (Phase 1): the whole city of Tangier, streamed in 256 m tiles, to explore with the free camera, the drive
// along Boulevard Pasteur and the views (DESIGN.md 18.10). My PC lifecycle, one rAF loop with a fixed 60 Hz update,
// nothing allocated per frame (pools and typed arrays made while loading).
import { leaves } from './world/props.js';
import { reloadTiles, putShip, putSet } from './world/world.js';
import { ship, toWorld as shipXZ, SPOT } from './world/ship.js';
import { initCarLights, drawCarLights, CL as CARL } from './world/carlights.js';
import { ragdollStep, ragdollPoses, profileOf as carProfile, rag, ragFree, ragClear, devThrow, VIEW as RAG_VIEW } from './sim/ragdoll.js';
import { buildBike, buildBikeWheel, BIKES } from './world/bike.js';
import { post, postOpen, postClose, postBegin, postEnd, passGeo, passAO, passSSR, passLit, passGlow, passRays, passDof, passMove, passFinal, LAMPS, lampAdd } from './engine/post.js';
import { CB, consoleBench, gpuName } from './engine/conbench.js';
import { Builder, gl, defs, caps, createContext, program, programsTogether, loadArray, initBasis, canvasTexture, shadowTarget, warmUp, gpuBehind, gpuMark, gpu, lite, gt, gtPoll, gpuT, GT_NAMES } from './engine/gl.js';
import { C3, loadC3 } from './world/c3.js';
import { PCARS, loadPolice, buildPolice, mdlOf, TCAR, loadTesla } from './world/polcars.js';
import { CHOP, loadChopper } from './world/chopper.js';
import { militaryStep, mil, parkAtBase, clearGuards, milAlarm } from './sim/military.js';
import { BASES } from './world/bases.js';
import { AIRM, loadAir } from './world/air.js';
import { plane, stepPlane, putPlane, planeNear, planeStopped, planeCamera } from './sim/flight.js';
import { chop, stepChopper, putChopper, boardChopper, chopperNear, canLeave, exitSpot, chopperCamera, chopperQuat } from './sim/chopper.js';
import { C3_VARS, BUS, STYLES as CAR_STYLES } from './world/car.js';
import { TRUCK_PAINTS } from './world/truck.js';
import { depotStep, depots } from './sim/depots.js';
import { racers, racersIdle } from './sim/racers.js';
import { circ, circuitStep, circuitText, CIRCUITS, parOf } from './sim/circuits.js';
import { drawGates } from './world/gates.js';
import { tesla, teslaStep, autoControls, autoOn, autoOff } from './sim/tesla.js';
import { buildDash, cabinCut, buildSteeringWheel, buildHands, buildCuffs, buildNeedle, wheelHub, dialAt, WHEEL_TILT, EYE_UP } from './world/cockpit.js';
import { SUS, susTraffic, susDriven, susStepTraffic, susStepDriven, susMoving, susPolice, susNow, susReset, susOff, OUT as OUTS } from './sim/suspension.js';
import { MODELS } from './sim/vehdata.js';
import { WORLD_VS, TEX_FS, GLASS_FS, PLAIN_FS, SEA_FS, CUT_FS, DEPTH_VS, DEPTH_FS, SKY_VS, SKY_FS, CAR_VS, CAR_FS, CAR_DEPTH_VS, GLOW_VS, GLOW_FS, BLOB_VS, BLOB_FS, PEOPLE_VS, PEOPLE_FS, SIGN_FS, FLAT_FS } from './engine/shaders.js';
import { fronts, updateShopFronts } from './world/shopfront.js';
import { mat4, perspective, ortho, lookAt, mul, invert, frustum, sphereVisible, rng } from './engine/math.js';
import { detailBusy, IBQ, insideBuildingQ } from './world/world.js';
import { world, chunkFar, rural, standing, settleCars, RINGS, isBike, HALF_L, loadCity, unloadCity, preload, updateStreaming, updateDetail, updateCars, tourAt, heightAt, nearestRoad, onStreet, streetAt, tileReady, streetHeading, streamingBusy, dropHalfBuilt, replan, footAt, nearReady, openSea, pvsAt, pvsSees, insideLot , inPlaza, crossingPlace, roadsNear, insideBuilding, onBuiltLand, sightBlocked, parkStep, parkInfo, groundAt, terrainAt } from './world/world.js';
import { refitCrowd, crowd, loadPeople, setupCrowd, startCrowd, setCrowdSize, updateCrowd, fillCrowd, drawCrowd, drawCrowdBlobs, lineup, clipOf, newPerson, dress, uploadLive, LIVE, flee, ejectPerson, alarm } from './world/people.js';
import { TEXT } from './i18n.js';
import { talk, talkInit, talkNear, talkOpen, talkClose, talkInput, talkStep, socialStep } from './sim/talk.js';
import { MK, ICON, drawMarkers, markersTick, initMarkers } from './world/markers.js';   // (0.47.0 initMarkers)
import { hero, heroFromProfile, nameTexts, devAllowed } from './hero.js';
import { career, isPolice, isCriminal, setCareer, lastCareer, startShift, endShift, careerStep, UNIFORMS, PATROL, RANKS, RANK_XP, toNext, addXp } from './sim/career.js';   // (0.40.0 the police career)
import { RES, RES_W, COUNT, applyPreset, presetOf, defaults, clean, step, derive, modeText, code, lighter, valueText, conAllowed } from './settings.js';
import { CN as CONL, conStart, conAdapt } from './engine/conlevel.js';   // (0.78.0 the Console level's size)
import { tuneStart, TUNE } from './engine/gputune.js';
import { pace, PACE } from './engine/pace.js';
import { kindOf, gfxKey } from './device.js';   // (0.72.0)
import { LOST, lostAsk, lostInput } from './ui/lost.js';
import { initMenu, openMenu, openShop, openTitle, menuInput, menuRefresh, menuGo, menuState } from './ui/menu.js';
import { hudOpt, loadHud, saveHud } from './ui/theme.js';
import * as FOCUS from './sim/focus.js';
import { NEXT_XP, MAX_LEVEL, stats as CS, stamina, sprintStep, setCurve, abilityAt, focus, loadFocus, focusStep, focusDrive, focusCollision, focusLeftCar, focusFate, toggleFocus, focusDebug, setCharacter } from './sim/focus.js';
import { drive, enterCar, leaveCar, stepCar, carCamera, carOrigin, damageCar, setCondition, knockStep, MASS, upLevel, fuelStep, fuelFree, TANK_L } from './sim/drive.js';
import { player, makePlayer, placePlayer, hidePlayer, stepPlayer, lookFrame, lookBy, playerCamera, camFrom, syncPlayer, stepKnock, rideSync, room, jump, boxStep, ladderNear, climbLadder } from './sim/player.js';
import { inside, enterClub, leaveClub, clubStep, garageView, vipOpen } from './sim/club.js';
import { vc, viceInit, viceStep, vicePhoto, viceTake, viceOffer, viceCancel } from './sim/vice.js';   // (0.47.0 viceCancel)
import { menInit, menStep, men, askMen, menHome, menOffer } from './sim/men.js';
import { rel, romanceInit, romanceStep, romanceHome, relNear, relTalk, askOut, sendSweet, sendGift, dangerNow, cafeOf, askPartner, sendHome, partnerOn, partnerOffer, salmaP, salmaHold, salmaGreet, salmaOpts, salmaPick, said as salmaSaid, romanceOff, romanceEnd } from './sim/romance.js';   // (0.47.0 romanceEnd)
import { seen as salmaSeen, goneCount } from './sim/salmawalk.js';
import { isOpen } from './sim/places.js';
import { signTexture } from './world/shopfront.js';
import { SHEETS, sheetStep, sheetBusy } from './world/sheets.js';
import { KNOW, knowStart, knowInput } from './ui/know.js';
import { THINGS } from './world/landmarks.js';
import { clock, todOf, setClock, stepClock, TOD_MIN, clockText } from './sim/clock.js';
import { club, toWorld } from './world/interior.js';
import { wd, wdOpen, wdClose, wdInput, wdButton } from './ui/wardrobe.js';
import { STYLES as SI_NAMES, seq, enterHooks, coopCars, carNear, startEnter, stepEnter, startExit, stepExit, bailOut, carDoor, doorStep, seatLocal, sw as SEATSW, startSwitch, stepSwitch } from './sim/enter.js';
import { seatAt, nextSeat, seatCount, doorOf, rideUp } from './sim/seats.js';   // (0.65.0 every seat by its own door: docs/MULTIPLAYER_PLAN.md phase 1)
import { arms, WEAPONS, GUNS, combatStep, nextWeapon, pickTarget, crime, hurt, aimRay, hooks } from './sim/combat.js';
import { fire, initFire, fireStep, clearFire, bottlePose, blaze } from './sim/fire.js';
import { wreck, wreckStep, clearWreck, dropDriven, drivenSoot, addBurn, carDamage, carOnLine, dentOf, wreckHooks } from './sim/wreck.js';
import { fx, initFx, updateFx, drawFx, spawnFx } from './world/fx.js';
import { dbg, initDebug, setDebug, debugFrame, drawDebug, debugText } from './ui/debug.js';
import { makeFollower, startFollow, stepFollow } from './sim/follow.js';
import { buildCar, buildWheel, buildDoor, buildDoorway, doorDims, TAXI, PAINTS } from './world/car.js';
import { initSignals, drawSignals } from './world/signals.js';
import { buildWeapon, weaponPose, WEAPON_MESH, WEAPON_TIP, twoHanded, holdPose, holdSave, holdLoad, phonePose, PH_OFF, gripDbg, buildAcc, accPose, chainPose, ACC_N } from './world/weapons.js';
import { clo, look as LOOK, applyOutfit } from './sim/clothes.js';
import { weather, KINDS, setWeather, initRain, updateWeather, drawRain, season, setSeason, loadSeason } from './world/rain.js';
import { voice, voiceInit, radioLine, gpsLine, gpsVoiceStep, talkVoice, bark } from './audio/voice.js';
import { snd, playSfx, startSound, updateSound, impact, scrapeSound, skidSound, ambienceNow, uiSound, ringStep, noteSound, carAlarm, alarmStep, alarmOn, ringOn, pauseSound, resumeSound, closeSound, mix, MIX_KEYS, applyMix, loadMix, mixSample, gunshot } from './audio/sound.js';
import { agents, initAgents, updateAgents, spawnAgent, setHostile, clearAgents, hurtPlayer, freeAgent, mateT, broRide, HELM } from './sim/agents.js';
import { mem, memLine, memGreeting, memSave, memLoad } from './sim/memory.js';
import { heat, initPolice, policeStep, resetPolice, policeFlash, loseHeat, setWanted, policeCars, policeCarDown, WIT, silenceWitness, teamLevel } from './sim/police.js';
import { heli, heliQuat } from './sim/heli.js';
import { buildHeli, buildRotor, HELI } from './world/heli.js';
import { buildBoat, buildSlat } from './world/boat.js';
import { boats, BOAT, setupBoats, boatNear, stepBoat, landNear, alongside, boatCamera, boatQuat, makeBoat, quay, water, moor, MOORS } from './sim/boat.js';
import { game, fate } from './sim/state.js';
import { initPlay, playFrame, drawMinimapGL, mission, minimapReset } from './ui/play.js';
import { radio, initRadio, readLists, closeRadio, radioAct, setRadioOpt, radioCarIn, radioCarOut, playing as radioPlaying } from './audio/radio.js';
import { street, streetPick, streetGain, shopPlays, housePlays, spellOf } from './audio/streetmusic.js';
import { initRadioUI, radioFrame, wheel, openWheel, closeWheel, wheelInput } from './ui/radio.js';
import { bot, tileData, scanRoads, scanCrossings, scanNetwork } from './sim/citybot.js';
import { shake, shakeStep, shakeApply, shakeRestore, shakeAt, feel } from './sim/shake.js';
import { buzz, canRumble, rumble, rumbleOff } from './rumble.js';   // (0.73.0)
import { auto60, A60 } from './auto60.js';
import { botDrive, botDriveStart, botControls, botWatch, botReady, botHeld, botCoverage } from './sim/botdrive.js';
import { useStory, story, cine, loadStory, missionStep, nearStart, startNear, fail, missionTitle, setStory, missionBrief, missionObjs, trackStory, begin, storyFoe, storyHooks, storyPhoto, setup3 } from './sim/missions.js';
import { safe, safeSetup, safeOpen, safeClose, safeInput, safeButton, safeStep } from './ui/safe.js';
import { choice, choiceSetup, choiceOpen, choiceClose, choiceInput, choiceButton, choiceStep } from './ui/choice.js';
import { EY, SF } from './sim/steps3.js';
import { yard } from './world/sets.js';
import { lock, lockSetup, pickOpen, hackOpen, lockClose, lockInput, lockButton, lockStep } from './ui/lock.js';
import { locks, lockOf, pinsOf } from './sim/locks.js';
import { TCH, touchRun, touchClear, touchLookInit } from './touch.js';   // (0.38.0 the phone's pad: run with the stick, look with a finger)
import { saveGame, loadGame, clearSave, resetRun, saveOpt } from './sim/save.js';
import { slotKey } from './sim/career.js';
import { PROTO, link, coopSupported, hostGame, joinGame, leave as coopLeave, send as coopSend, sendMe, linkStep } from './net/link.js';   // (0.66.0 Play together) (0.70.0 linkStep: the host's 60 s for a dropped guest)
import { mate, MCAR, MT, mateOutfit, mateMsg, mateStep, mateOff, clipName } from './net/remote.js';
import { foesMsg, foesStep, foesOff, foesDraw, foesOut, mateFoe, GH } from './net/foes.js';   // (0.68.0 fighting together)
import { team, teamInit, teamHost, teamXp, teamMission, teamPay, teamOff, teamStep, CK as TEAM_CK, onAccept as teamAccept, onOrder as teamOrder, onCall as teamCall, onReply as teamReply, onPay as teamPayIn, onStory as teamStory, mateQuick, mateCommand, giveOffer, giveWhy, giveText, onOffer as teamOffer, offerOpen, offerTake, onAnswer as teamAnswer, onGiven as teamGiven, sayLine, onLine as teamLine, sendPing, onPing as teamPing, LINES as TEAM_LINES } from './net/career.js';   // (0.69.0 careers together)
import { UNITS } from './sim/uniforms.js';   // (0.42.0)
import { AR, arrestBusy, arrestPlayer, arrestPoses, CUST } from './sim/arrest.js';   // (0.52.0 the handcuffs)
import { cop, copInit, copStep, copReset, command as copCommand, quickOrder, lastFound, acceptCall, declineCall, KINDS as COP_KINDS, CMDS as COP_CMDS, copRespawn, dropCall } from './sim/cop.js';   // (0.41.0 the officer's work)
import { cw, initCmdWheel, openCmdWheel, closeCmdWheel, cmdWheelStick, cmdWheelInput } from './ui/cmdwheel.js';
import { FOOT, DRIVE, POLICE, P as PA, F, D, ACTS, ctl, CAM_SPEEDS, XCOLS, XSIZES, loadControls, val, down, actAt, btnOf, glyph, stick, isClick, pads as PADS, km as KM, KB0, axis, kmInit, kmTake, kmStick, kmSet, kmRelease, kmUnlock, keyText, gate as GATE, btnText, layout } from './controls.js';
import { bigmap, initBigmap, openBigmap, bigmapInput, bigmapPad, bigmapButton, bigmapPrepare, bigmapReset } from './ui/bigmap.js';
import { findRoute, reachable, routeInfo, carRoute, walkRoute, snapTo, routeLen, routeReset, walkReady } from './sim/route.js';
import { region, loadRegions, regionOf, isTown, townBase, kmTo, fare, rideMinutes, nameOf, stopsOf } from './sim/region.js';   // (0.58.0 the towns beyond Tangier)
import { photos, photosInit, photoAdd } from './sim/photos.js';
import { parkC3, restoreOut, awayOut } from './sim/garage.js';
import { BAYS, BAY_H, bayLz, bayAt, bayX, bayZ, BAY_D } from './world/bays.js';
import { bay, bayStep, bayPose, bayView, bayReset, bayLeaving, bayOutView } from './sim/bay.js';
import { SPY, spy, startSpy, spyStep, spyDrop, spyCamera } from './sim/spy.js';
import { rc, RC_KINDS, RANGE, LASTS, rcLaunch, rcEnd, rcStep, rcCamera, setSea, rcCharge } from './sim/rc.js';
import { rchud, rchudOff } from './ui/rchud.js';
import { garage, storeCar, deliver, whereOf, garageStep as ownVehStep, courierStep, DELIVER, towStep, strayStep } from './sim/garage.js';
import { parkDecoStep } from './sim/parking.js';
import { parkAt } from './world/parkings.js';
import { ryde, rydeOrder, rydeCancel, rydeStep, rydeNear, rydeBoard, rydeSkip, rydeView, rydeViewReset } from './sim/ryde.js';
import { age, AGES, setAge, ageLoad, ageSave, ageHidden, setMature, MATURE_CODES, streetOk } from './sim/age.js';
import { gig, gigStep, gigAccept, gigCancel, gigEnv, gigOffer , gigPhoto } from './sim/gigs.js';
import { mg, mgState } from './ui/minigames.js';
import { phone, initPhone, openAppId, openPhone, phoneInput, phoneButton, phoneButtonUp, phoneHeld, phoneTick, phoneSaveData, phoneLoad, phoneRefresh, setWaypoint, notify, noteQuiet } from './ui/phone.js';
import { nav, navStep, navClear, navSet, navLoad, navSaveData, navAlong } from './sim/nav.js';
import { scan, clearScan } from './sim/scanner.js';
import { bank, why, bankStep, bankReset, bankLoad } from './sim/bank.js';
import { wu, wuAdd, wuCall, wuSaveData, wuLoad } from './sim/msgs.js';
import { sn, snQueue, snStep, snSaveData, snLoad, ME } from './sim/social.js';
import { fit, fitStep, fitSaveData, fitLoad } from './sim/fit.js';
import { fighter, fightTick, fightPoses, fightReset, fistInput, kickTry, fightDev, reactLevel } from './sim/fight/fight.js';
import { easeStep, easeOwner, easeFrom, EASE } from './world/ease.js';
import { SNAPS, HELD, boneNow, liveF } from './world/weapons.js';
import { buildSwim, buildClimb, buildNow, writeRow } from './sim/fight/pose.js';   // (COMBAT.md: street fighting)
import { lab, labScale, labStep, labToggle, labButton, labTick, labText, labDraw, labDummy, labCamera } from './ui/fightlab.js';
import { SHOPS, GEAR, stationRank, GOODS, shops, setupShops, shopNear, shopRows, shopMenu, isAcc, PT, goodState, useGood, setShopEnv, BIZ, biz, bizStep, bizIncome, rcShop, rcOwned, trySleep, useRegion, FUEL_DH } from './sim/shops.js';   // (0.47.0 trySleep)
import { jobs, initJobs, jobStep, cancelJob, wantedMatch, wantedText, sellCar, startCourier, startRace, startFight, ringTick, koStep, ringTier, FIGHTERS, fighterName, foeOf } from './sim/jobs.js';

const VERSION = __VERSION__;
const V = '?v=' + VERSION;
let t = TEXT.en, info = null, canvas = null, hud = null;

// ---------------------------------------------------------------- settings
// Graphics: the player's settings S (src/settings.js: presets Detailed / Light, the frame rate on its own, every option),
// and G, what the renderer reads (lod = detailed buildings within, ppl / pplL people, carL cars, far / cut / base distances).
// TV 0.1.5 (DESIGN.md 18.9): Detailed holds a steady 30 (960x540 by day), Light 60 at ~75k triangles.
// automatic resolution: when frames come late the picture gets smaller (the TV stretches it), sharper again when there is room
let S = null;
const G = { pvs: true, fps: 30, shadow: true, shadowSize: 1024, nmap: true, lod: 100, ppl: 56, pplL: null, carL: null, far: 3000, cut: 500, base: 580, load: 500, res: -1, r0: 2, rTop: 2 };
let resIdx = 0, resGood = 0, resBadT = 0, resBadIdx = -1, resLoadT = -1e9;   // (resLoadT: the last frame drawn while loading)
function picSize() { return DIAG.hdr ? CONL.cur : RES[resIdx]; }                     // [width, height] of the city's picture now
let camMode = 0, tod = 0, todNow = 0, showHud = true, startFoot = false, hadSave = false, wantTitle = false;
function moneyText(n) { const s = String(Math.max(0, Math.round(n))); let o = ''; for (let i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) o += ' '; o += s[i]; } return o + ' DH'; }
function clockLive() { return (camMode === 5 || camMode === 3 || camMode === 6 || camMode === 7) && !B.on && !BR.on; }
// a whole time of day asked for (the menu, a title card, the dev URL): the clock set to it, the light at once
function setTodNow(v) { tod = v; setClock(TOD_MIN[v]); todNow = clockLive() ? todOf(clock.min) : v; }
// (0.16.19, owner: "the graphics look a little yellow, like a desert city; make the atmosphere's colour and warmth a normal
// European / US city's"): a neutral white sun by day (was cream: red 17 % over blue), a grey bounce from the ground (was brown),
// a slightly cooler, clearer sky; the sunset less orange
const TOD = [   // day (early afternoon), sunset, night: sun direction, colours (linear, before tone mapping)
    { sun: [-0.55, 0.62, 0.56], sunCol: [2.5, 2.52, 2.55], sky: [0.42, 0.52, 0.7], gnd: [0.29, 0.3, 0.31], hor: [0.76, 0.85, 0.96], zen: [0.2, 0.4, 0.86], fog: [0.66, 0.74, 0.86], den: 0.0011, night: 0, lit: 0.05 },
    { sun: [-0.86, 0.16, 0.48], sunCol: [2.35, 1.5, 0.9], sky: [0.35, 0.34, 0.45], gnd: [0.26, 0.21, 0.18], hor: [1.0, 0.7, 0.52], zen: [0.2, 0.27, 0.52], fog: [0.76, 0.63, 0.57], den: 0.0013, night: 0.25, lit: 0.18 },
    { sun: [0.35, 0.55, -0.45], sunCol: [0.12, 0.13, 0.18], sky: [0.16, 0.17, 0.24], gnd: [0.12, 0.12, 0.115], hor: [0.13, 0.14, 0.21], zen: [0.018, 0.026, 0.06], fog: [0.1, 0.11, 0.16], den: 0.0015, night: 1, lit: 0.4 }   // (owner 2026-11-28: brighter nights, the dark places less dark: weak moonlight, more even light)
];
const L = { sun: new Float32Array(3), sunCol: new Float32Array(3), sky: new Float32Array(3), gnd: new Float32Array(3), hor: new Float32Array(3), zen: new Float32Array(3), fog: new Float32Array(3), den: 0, night: 0, lit: 0 };
const LK = ['sun', 'sunCol', 'sky', 'gnd', 'hor', 'zen', 'fog'];
function blendLight() {
    const a = Math.floor(todNow), b = Math.min(2, a + 1), f = todNow - a, A = TOD[a], B = TOD[b];
    for (let k = 0; k < LK.length; k++) { const key = LK[k], o = L[key], x = A[key], y = B[key]; for (let i = 0; i < 3; i++) o[i] = x[i] + (y[i] - x[i]) * f; }
    const sl = Math.sqrt(L.sun[0] * L.sun[0] + L.sun[1] * L.sun[1] + L.sun[2] * L.sun[2]); L.sun[0] /= sl; L.sun[1] /= sl; L.sun[2] /= sl;
    L.den = A.den + (B.den - A.den) * f; L.night = A.night + (B.night - A.night) * f; L.lit = A.lit + (B.lit - A.lit) * f;
    // the weather (src/world/rain.js): clouds dim the sun (softer shadows) and grey the sky; rain more so, with a closer haze;
    // the sea fog: a pale (by night a dark, city-lit) dense haze that the sky, the sea and the far city fade into
    const w = weather.rain, c = Math.max(weather.cloud - 0.12, 0) / 0.88, fg0 = weather.fog;
    if (w > 0.01 || c > 0.01 || fg0 > 0.01) {
        const g = (0.62 - 0.14 * c) * (1 - L.night * 0.8), k = Math.min(1, c * 0.85 + w * 0.5), sun = (1 - 0.62 * c) * (1 - 0.45 * w) * (1 - 0.6 * fg0);
        for (let i = 0; i < 3; i++) {
            L.sunCol[i] *= sun; L.sky[i] += (g * 0.5 - L.sky[i]) * 0.45 * k;
            L.hor[i] += (g - L.hor[i]) * 0.55 * k; L.zen[i] += (g * 0.75 - L.zen[i]) * 0.6 * k; L.fog[i] += (g * 0.85 - L.fog[i]) * 0.5 * k;
            const fg = FOGC[i] + (FOGN[i] - FOGC[i]) * L.night;
            L.fog[i] += (fg - L.fog[i]) * 0.9 * fg0; L.hor[i] += (fg - L.hor[i]) * 0.65 * fg0; L.zen[i] += (fg * 0.9 - L.zen[i]) * 0.45 * fg0; L.sky[i] += (fg * 0.6 - L.sky[i]) * 0.3 * fg0;
        }
        L.den *= (1 + 1.6 * w) * (1 + 0.25 * c) * (1 + 8 * fg0);
    }
}
const FOGC = [0.74, 0.77, 0.8], FOGN = [0.15, 0.155, 0.17];     // the sea fog's colour by day and by night

// ---------------------------------------------------------------- GPU state
let P = {}, albedo = null, normals = null, clouds = null, shadow = null, shadowBack = null, peopleTex = null;
const carVao = [], carInst = [], carData = [], carCount = new Int32Array(288);     // (keys: 9 styles x 3 levels, 9 bodies, 9 wheels, 2 bike fronts, 9 doors, 9 doorways, 7 weapons = 72; 0.8.2: was 64, so the weapons in hands were never drawn since 0.8.0)
const VP = mat4(), PROJ = mat4(), VIEW = mat4(), INV = mat4(), SVP = mat4(), SPROJ = mat4(), SVIEW = mat4(), PLANES = new Float32Array(24), SPLANES = new Float32Array(24);
const eye = new Float32Array(3), look = new Float32Array(3), tmp4 = new Float32Array(4), tmp4b = new Float32Array(4);
const CAR_MAX = 160;

function programs() {          // one small shader per material group; S = with the sun's shadow, Q = + normal maps
    if (/[?&]dev\b/.test(location.search) && /[?&]reject=(\w+)/.test(location.search)) lite.reject = RegExp.$1;   // (dev: tests/shaderfall.mjs)
    P.texQ = program(WORLD_VS, TEX_FS, ['TEX', 'WALL', 'SHADOW', 'NORMALMAP']); P.texS = program(WORLD_VS, TEX_FS, ['TEX', 'WALL', 'SHADOW']); P.texP = program(WORLD_VS, TEX_FS, ['TEX', 'WALL']);
    P.gndQ = program(WORLD_VS, TEX_FS, ['TEX', 'GND', 'SHADOW', 'NORMALMAP']); P.gndS = program(WORLD_VS, TEX_FS, ['TEX', 'GND', 'SHADOW']); P.gndP = program(WORLD_VS, TEX_FS, ['TEX', 'GND']);   // (0.76.0: the ground its own)
    P.glassS = program(WORLD_VS, GLASS_FS, ['GLASS', 'SHADOW']); P.glassP = program(WORLD_VS, GLASS_FS, ['GLASS']);
    P.plainS = program(WORLD_VS, PLAIN_FS, ['PLAIN', 'SHADOW']); P.plainP = program(WORLD_VS, PLAIN_FS, ['PLAIN']);
    P.cutS = program(WORLD_VS, CUT_FS, ['CUT', 'SHADOW']); P.cutP = program(WORLD_VS, CUT_FS, ['CUT']);
    P.sea = program(WORLD_VS, SEA_FS, ['SEA']);
    P.d = program(DEPTH_VS, DEPTH_FS, []); P.dA = program(DEPTH_VS, DEPTH_FS, ['ALPHA']);
    P.cQ = program(CAR_VS, CAR_FS, ['SHADOW'], 'car'); P.cP = program(CAR_VS, CAR_FS, [], 'car');
    P.sky = program(SKY_VS, SKY_FS, []); P.glow = program(GLOW_VS, GLOW_FS, []); P.blob = program(BLOB_VS, BLOB_FS, []); P.pblob = program(BLOB_VS, BLOB_FS, ['GROUND']);
    P.pQ = program(PEOPLE_VS, PEOPLE_FS, ['SHADOW'], 'people'); P.pP = program(PEOPLE_VS, PEOPLE_FS, [], 'people');
    P.signS = program(WORLD_VS, SIGN_FS, ['SHADOW'], 'sign'); P.signP = program(WORLD_VS, SIGN_FS, [], 'sign');
}
// (0.75.0) drawing as 0.74.0 did, for the before / after runs of "Measure and send" (startBench): its programs, both sides of every
// surface, one program for all distances, the 24-bit shadow map. The same picture; only the work differs
let P74 = null; const PPL_L74 = [12, 34, 90];                        // (its people's distances at Detailed)
function warmShaders(each) {                                         // (0.75.0) behind the loading screen, once everything is made
    const near = world.chunks.find(c => c.mBase), car = [P.cQ, P.cP], ppl = [P.pQ, P.pP], small = [P.sky, P.blob, P.pblob], w = near ? near.mBase.vao : null, set = new Set(Object.values(P));
    if (PH) { car.push(PH.cQ, PH.cP, CONP.carD); ppl.push(PH.pQ, PH.pP, CONP.pplD); small.push(PH.sky, PH.blob, PH.pblob); for (const k in PH) set.add(PH[k]); }   // (0.78.0: the Console level's own set)
    return warmUp(q => car.includes(q) ? carVao[0].vao : ppl.includes(q) ? crowd.groups[0].vao : set.has(q) && !small.includes(q) ? w : null, emptyVao, each);
}
function drawAs74(on) {
    if (on === DIAG.v74) return;                                      // (B.t0 = 0 in nextRun: its shaders' building is not in the 2 s before the measuring)
    if (!P74) P74 = { texQ: program(WORLD_VS, TEX_FS, ['TEX', 'SHADOW', 'NORMALMAP', 'V74']), texS: program(WORLD_VS, TEX_FS, ['TEX', 'SHADOW', 'V74']), glassS: program(WORLD_VS, GLASS_FS, ['GLASS', 'SHADOW', 'V74']),
        plainS: program(WORLD_VS, PLAIN_FS, ['PLAIN', 'SHADOW', 'V74']), cutS: program(WORLD_VS, CUT_FS, ['CUT', 'SHADOW', 'V74']), pQ: program(PEOPLE_VS, PEOPLE_FS, ['SHADOW', 'V74'], 'people') };
    if (!P74.gndQ) { P74.gndQ = P74.texQ; P74.gndS = P74.texS; }                      // (0.74.0 had one shader for walls and ground)
    for (const k in P74) { const p = P[k]; P[k] = P74[k]; P74[k] = p; }
    DIAG.v74 = on; DIAG.cull = on ? 0 : 23; DIAG.split = on ? 0 : 1;
    shadowMaps();
}
function shadowMaps() {
    if (shadow) for (const m of [shadow, shadowBack]) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fb); }
    shadow = shadowTarget(G.shadowSize, DIAG.v74); shadowBack = shadowTarget(G.shadowSize, DIAG.v74); shadowSX = 1e9; SJOB.on = false;
    if (!shadowBack) shadow = null;
}
function cloudTexture() {      // tileable value noise, 4 octaves, drawn once
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
    const g = new Float32Array(16 * 16 * 4);
    let s = 12345; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
    for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let v = 0, amp = 0.5;
        for (let o = 0, f = 4; o < 4; o++, f *= 2, amp *= 0.5) {
            const fx = x / N * f, fy = y / N * f, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
            const at = (a, b) => g[((b % f) * 16 + (a % f)) % g.length + o * 0];
            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            v += amp * ((at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy);
        }
        const o = (y * N + x) * 4, c = Math.max(0, Math.min(255, v * 255)) | 0;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = c; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return canvasTexture(cv, true);
}
// one instanced mesh per car style and detail level (near / middle / far); key = style * 3 + lod; then the driven car's body
// (KEY_BODY) and its wheels (KEY_WHEEL). Instance: x, y, z, heading | r, g, b, lights | rotation (quaternion)
const INST = 12;
let KEY_SLAT = 0, KEY_DASH = 0, KEY_SWHEEL = 0, KEY_HANDS = 0, KEY_CUFFS = 0, KEY_NEEDLE = 0, KEY_ACC = 0, KEY_PHONE = 0, phoneHold = 0, KEY_BODY = 0, KEY_PM = 0, KEY_PMB = 0, KEY_WHEEL = 0, KEY_WPN = 0, KEY_FRONT = 0, KEY_DOOR = 0, KEY_WAY = 0, KEY_HELI = 0, KEY_BOAT = 0, KEY_CHOP = 0, KEY_AIR = 0;   // KEY_HELI: the helicopter (near, far), its rotor (0.8.4)      // KEY_FRONT: a ridden two-wheeler's front (bars, forks), per bike style from 4
function carBuffers() {
    const C = world.cars, list = [];
    for (let si = 0; si < C.styles.length; si++) for (let lod = 0; lod < 3; lod++) list.push(C.meshes[C.styles[si]][lod]);
    const bike = (st) => st === 'scooter' || st === 'moto' || st === 'pmoto';
    KEY_BODY = list.length; for (const st of C.styles) list.push(bike(st) ? buildBike(st, 0, 1) : buildCar(st, 0, true));   // the driven car's body, per style
    KEY_PM = list.length; for (let m = 1; m < 4; m++) for (let lod = 0; lod < 3; lod++) list.push(buildPolice(m, lod, false));   // (0.44.0) the other police models: SUV, muscle car, coupé
    KEY_PMB = list.length; for (let m = 1; m < 4; m++) list.push(buildPolice(m, 0, true));      // and their driven bodies
    KEY_WHEEL = list.length; for (const st of C.styles) list.push(bike(st) ? buildBikeWheel(st) : buildWheel(st));
    KEY_FRONT = list.length; for (const st of C.styles) if (bike(st)) list.push(buildBike(st, 0, 2));
    KEY_DOOR = list.length; for (let si = 0; si < C.styles.length; si++) for (let d = 0; d < 4; d++) { const DO = doorOf(si, d); list.push(DO ? buildDoor(C.styles[si], DO) : new Builder(4)); }   // the door leaves, four per style (0.8.0 the driver's; 0.65.0 every door)
    KEY_WAY = list.length; for (let si = 0; si < C.styles.length; si++) for (let d = 0; d < 4; d++) { const DO = doorOf(si, d); list.push(DO ? buildDoorway(C.styles[si], DO) : new Builder(4)); }   // the doorway behind each
    KEY_WPN = list.length; for (const w of WEAPON_MESH) list.push(buildWeapon(w));               // weapons in hands (src/world/weapons.js)
    KEY_PHONE = list.length; list.push(buildWeapon('phone'));                                     // his phone in his hand (0.10.4)
    KEY_HELI = list.length; list.push(buildHeli(0), buildHeli(1), buildRotor());
    KEY_SLAT = list.length; list.push(buildSlat());                                              // (0.32.0) a slat of a workshop's door
    KEY_BOAT = list.length; list.push(buildBoat(0), buildBoat(1));                               // the speedboats (0.17.0)
    KEY_CHOP = list.length; list.push(...CHOP.meshes);                                            // (0.21.0) his helicopter: near, far, rotor, tail rotor
    KEY_AIR = list.length; for (const K of AIRM.kinds) list.push(...K.meshes);                    // (0.28.0) the airplane, the RC vehicles
    KEY_ACC = list.length; for (let i = 0; i < ACC_N; i++) list.push(buildAcc(i));
    // (0.16.33) the driver's view: a dashboard per style, the wheel, his hands and cuffs, a needle
    KEY_DASH = list.length; for (let si = 0; si < C.styles.length; si++) { const st = C.styles[si]; if (bike(st) || !CAR_STYLES[st]) { list.push(new Builder(4)); continue; } seatLocal(si, SEATL); list.push(buildDash(CAR_STYLES[st], SEATL)); }
    KEY_SWHEEL = list.length; list.push(buildSteeringWheel()); KEY_HANDS = list.length; list.push(buildHands()); KEY_CUFFS = list.length; list.push(buildCuffs()); KEY_NEEDLE = list.length; list.push(buildNeedle());                // (0.16.27) his hat, glasses, watch (src/world/weapons.js)                  // the police helicopter (src/world/heli.js)
    for (let key = 0; key < list.length; key++) {
        const b = list[key];
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, b.f.subarray(0, b.n * 8), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 32, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 16);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 32, 24);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, 32, 28);
        const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indices().out, gl.STATIC_DRAW);
        const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, CAR_MAX * INST * 4, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, INST * 4, 0); gl.vertexAttribDivisor(5, 1);
        gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, INST * 4, 16); gl.vertexAttribDivisor(6, 1);
        gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, INST * 4, 32); gl.vertexAttribDivisor(7, 1);
        gl.bindVertexArray(null);
        // the soft shadow under it: a quad per car from the same instance data
        if (!blobQuad) { blobQuad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, blobQuad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW); }
        const bv = gl.createVertexArray(); gl.bindVertexArray(bv);
        gl.bindBuffer(gl.ARRAY_BUFFER, blobQuad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, INST * 4, 0); gl.vertexAttribDivisor(5, 1);
        gl.bindVertexArray(null); blobVao[key] = bv;
        carVao[key] = { vao, count: b.ni, tris: b.ni / 3, vb, ib, nv: b.n }; carInst[key] = inst; carData[key] = new Float32Array(CAR_MAX * INST); carCount[key] = 0;
    }
    carKeys = list.length; if (carKeys > carCount.length) throw new Error("carCount too small: " + carKeys);
    CARDIAG.err = gl.getError(); CARDIAG.built++;
}
let carKeys = 0, blobQuad = null, carQ = 0;
// the vehicle models at another quality (Settings > Graphics > Vehicle models): every car style's three levels, the driven
// body and its wheel, rebuilt into the same buffers (two-wheelers keep theirs)
function carQuality(q) {
    carQ = q;
    const C = world.cars, bike = (st) => st === 'scooter' || st === 'moto' || st === 'pmoto';
    const put = (key, b) => {
        const V = carVao[key]; gl.bindVertexArray(V.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, V.vb); gl.bufferData(gl.ARRAY_BUFFER, b.f.subarray(0, b.n * 8), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, V.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b.indices().out, gl.STATIC_DRAW);
        gl.bindVertexArray(null); V.count = b.ni; V.tris = b.ni / 3; V.nv = b.n;
    };
    for (let si = 0; si < C.styles.length; si++) {
        const st = C.styles[si]; if (bike(st)) continue;
        for (let lod = 0; lod < 3; lod++) put(si * 3 + lod, buildCar(st, lod, false, q));
        put(KEY_BODY + si, buildCar(st, 0, true, q)); put(KEY_WHEEL + si, buildWheel(st, q));
    }
    for (let m = 1; m < 4; m++) { for (let lod = 0; lod < 3; lod++) put(KEY_PM + (m - 1) * 3 + lod, buildPolice(m, lod, false, q)); put(KEY_PMB + m - 1, buildPolice(m, 0, true, q)); }
    CARDIAG.qerr = gl.getError(); CARDIAG.q = q; CARDIAG.qn++;
}
const blobVao = [];
// (0.17.6, owner's TV: cars drawn as a plain shape up close, the phone fine) what bug reports say about the cars: the GL limits,
// every car level's size, the nearest car drawn this frame (its distance, style, level and the key used), GL errors after the
// uploads; Developer tools > Car level forces a level (0 auto, 1 near, 2 middle, 3 far) to see which one the TV gets wrong
const CARDIAG = { err: -1, qerr: -1, q: -1, qn: 0, built: 0, nd: 1e9, ns: -1, nl: -1, nk: -1, force: 0, view: 0 };
// (0.17.9) the bug report's car self-test: a red hatch drawn alone into a small picture in each Car shader view (u_dbg 0-9, by day,
// no shadow), read back: per view the average colour of its pixels (0-255) and how many it covered; tells what the TV gets wrong
// without a photo. Restores what it changes (framebuffer, viewport, the instance buffer it borrows is refilled each frame).
function carSelfTest() {
    const N = 48, out = {}; let fb = null, tex = null, rb = null;
    try {
        const pc = P.cP; if (!pc || !carVao[0]) return 'none';
        tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, N, N);
        fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
        out.fbo = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? 1 : 0; if (!out.fbo) return out;
        out.e0 = gl.getError();
        const PJ = new Float32Array(16), VW = new Float32Array(16), M = new Float32Array(16), E = new Float32Array([4.2, 1.9, 3.6]);
        perspective(PJ, 0.75, 1, 0.1, 50); lookAt(VW, E[0], E[1], E[2], 0, 0.6, 0, 0, 1, 0); mul(M, PJ, VW);
        const I = new Float32Array([0, 0, 0, 0, 0.8, 0.1, 0.1, 0, 0, 0, 0, 1]);
        gl.viewport(0, 0, N, N); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        gl.useProgram(pc.p); gl.uniformMatrix4fv(pc.u.u_vp, false, M); gl.uniform3fv(pc.u.u_eye, E); setLight(pc);
        if (pc.u.u_fpv) gl.uniform1f(pc.u.u_fpv, 0); fpvSet = -1; if (pc.u.u_heli) gl.uniform1f(pc.u.u_heli, 0); heliSet = -1;
        gl.bindBuffer(gl.ARRAY_BUFFER, carInst[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I);
        const px = new Uint8Array(N * N * 4);
        for (let m = 0; m < 10; m++) {
            if (pc.u.u_dbg) gl.uniform1f(pc.u.u_dbg, m);
            gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.bindVertexArray(carVao[0].vao); gl.drawElementsInstanced(gl.TRIANGLES, carVao[0].count, gl.UNSIGNED_INT, 0, 1); gl.bindVertexArray(null);
            gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let r = 0, g = 0, b = 0, n = 0, lo = 765, hi = 0;
            for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; const v = px[i] + px[i + 1] + px[i + 2]; if (v < lo) lo = v; if (v > hi) hi = v; }
            out['v' + m] = n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n), n, lo, hi] : [0, 0, 0, 0];
        }
        out.e1 = gl.getError();
        if (pc.u.u_dbg) gl.uniform1f(pc.u.u_dbg, CARDIAG.view);
    } catch (e) { out.ex = String(e).slice(0, 120); }
    finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        if (fb) gl.deleteFramebuffer(fb); if (rb) gl.deleteRenderbuffer(rb); if (tex) gl.deleteTexture(tex); gl.activeTexture(gl.TEXTURE0);
    }
    return out;
}
function carDiag() {
    const C = world.cars, lv = [];
    if (C) for (let si = 0; si < C.styles.length; si++) { const a = []; for (let l = 0; l < 3; l++) { const V = carVao[si * 3 + l]; a.push(V ? V.nv + '/' + Math.round(V.tris) : '-'); } lv.push(C.styles[si] + ' ' + a.join(' ')); }
    let rend = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); rend = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { rend = '?'; }
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), mp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.MEDIUM_FLOAT);
    return { rend, maxIdx: gl.getParameter(gl.MAX_ELEMENT_INDEX), maxVert: gl.getParameter(gl.MAX_ELEMENTS_VERTICES), maxInd: gl.getParameter(gl.MAX_ELEMENTS_INDICES),
        fsHigh: hp ? hp.precision + '/' + hp.rangeMax : 0, fsMed: mp ? mp.precision + '/' + mp.rangeMax : 0, err: CARDIAG.err, qerr: CARDIAG.qerr, q: CARDIAG.q, qn: CARDIAG.qn, built: CARDIAG.built,
        carq: G.carq, carQ, carL: Array.from(G.carL || []), force: CARDIAG.force, near: [Math.round(CARDIAG.nd), CARDIAG.ns, CARDIAG.nl, CARDIAG.nk], c3: C3.ready ? C3.size + (C3.err ? ' (' + C3.err + ')' : '') : (C3.err || 'not tried'), c3pre: C3.pre || 0, levels: lv, glNow: gl.getError(), self: carSelfTest() };
}

// ---------------------------------------------------------------- camera
let tourS = 0, freeYaw = 0, freePitch = -0.05, viewIdx = 0, camAt = null;
const camPos = new Float32Array(3), camYaw = new Float32Array(1), tp = new Float32Array(4), tq = new Float32Array(4);
const VIEWS = [];     // set after loading: [eye x, y, z, target x, y, z]
function roadHeight(x, z) { return heightAt(x, z); }
function updateCamera(dt) {
    const T = world.tour;
    if (player.P) player.P.hideCam = false;                            // (the foot camera sets it again when it is that close: 0.13.1)
    if (cine.on) {                                              // a story cutscene (src/sim/missions.js shot): a slow drift, eased
        cine.t = Math.min(cine.dur, cine.t + dt); const k = cine.t / cine.dur, e = k * k * (3 - 2 * k);
        for (let i = 0; i < 3; i++) { eye[i] = cine.e0[i] + (cine.e1[i] - cine.e0[i]) * e; look[i] = cine.l0[i] + (cine.l1[i] - cine.l0[i]) * e; }
    } else if (ryde.st === 3 && ryde.N) rydeView(dt, eye, look);       // (0.14.0: riding in the taxi)
    else if (camMode === 4 && BR.on) benchCam(dt);
    else if (camMode === 5 && player.on) {
        const back = lookBack(); if (back !== wasBack) { player.camInit = false; wasBack = back; }   // (0.16.34 look behind while held: at once, and back at once)
        if (back) player.camYaw += Math.PI;
        playerCamera(dt, eye, look);
        if (back) player.camYaw -= Math.PI;
        if (labCamera(eye, look)) { /* (COMBAT.md: the fight lab's side / front views) */ }
        else if (wd.open && room.on) wardrobeView();
        else if (CAM.on) camView();                                   // (0.14.0 the phone's camera: from his eyes, or a selfie)
        else if (phoneFpv()) {                                       // (0.12.0, owner: "while he holds the phone the camera is first person"): from his eyes,
            const P = player.P, s = P.scale || 1, fx = Math.sin(player.camYaw), fz = Math.cos(player.camYaw);   // level, steady (no bob):
            eye[0] = player.x + fx * 0.2; eye[1] = player.y + 1.6 * s; eye[2] = player.z + fz * 0.2;            // the phone itself is the screen's (src/ui/phone.js)
            look[0] = eye[0] + fx * 10; look[1] = eye[1] - 0.5; look[2] = eye[2] + fz * 10;
        }
        // the free aim's line (src/sim/combat.js aimRay): the camera through the middle of the screen, once the camera is over the shoulder
        const R = aimRay; R.on = player.aimCam && player.aimK > 0.8;
        if (R.on) { const dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; R.ox = eye[0]; R.oy = eye[1]; R.oz = eye[2]; R.dx = dx / l; R.dy = dy / l; R.dz = dz / l; }
    }
    else if (camMode === 6 && boats.drive) { boatCamera(boats.drive, dt, eye, look); if (ship.on) hullClear(boats.drive, dt); }   // (0.17.0 at a boat's wheel)
    else if (camMode === 7) { if (airK === 2) { rcCamera(dt, eye, look); spyCamera(dt, eye, look); } else if (airK === 1) planeCamera(plane, dt, eye, look); else chopperCamera(dt, eye, look); }   // (0.21.0 flying)
    else if (camMode === 3 && drive.on && bay.st && bay.k > 0.35) bayView(eye, look);   // (0.32.0: behind the workshop's door)
    else if (camMode === 3 && drive.on && bayLeaving(drive.veh.px, drive.veh.pz, drive.veh.yaw())) { bayOutView(eye, look, drive.veh.px, drive.veh.py, drive.veh.pz); drive.camInit = false; }
    else if (camMode === 3 && drive.on) {
        const back = lookBack(); if (back !== wasBack) { drive.camInit = false; wasBack = back; }
        drive.behind = back;
        if (cockpitOn()) cockpitCamera(eye, look); else carCamera(dt, eye, look);
        if (!drive.veh.bike && (!seq.on || seq.kind === 2) && player.P) player.P.hideCam = true;      // (0.16.33, owner: his body not drawn in a car: his head showed through roofs)
    }
    else if (camMode === 3) {}                                 // getting out (0.8.6): the car's camera held while he stands up (it used to fall
                                                                // through to the tour's viewpoint at Place de France: the city redrawn there and back)
    else if (camMode === 0 && T) {
        tourS += dt * 7.5;
        tourAt(T, tourS, tp); tourAt(T, tourS + 22 * tp[3], tq);
        const dx = tq[0] - tp[0], dz = tq[2] - tp[2], l = Math.sqrt(dx * dx + dz * dz) || 1;
        const off = 0.4;                         // Boulevard Pasteur is one-way here: near the middle
        eye[0] = tp[0] - dz / l * off; eye[1] = tp[1] + 1.75; eye[2] = tp[2] + dx / l * off;
        look[0] = tq[0] - dz / l * off; look[1] = tq[1] + 1.6; look[2] = tq[2] + dx / l * off;
    } else if (camMode === 1) {
        const ax = pad(0), ay = pad(1), rx = pad(2), ry = pad(3);
        freeYaw -= (rx + (held.right ? 1 : 0) - (held.left ? 1 : 0)) * dt * 1.6;
        freePitch = Math.max(-1.2, Math.min(0.9, freePitch - ry * dt * 1.2));
        const fwd = -ay + (held.up ? 1 : 0) - (held.down ? 1 : 0), str = ax;
        const sp = 9 * dt, cy = Math.cos(freeYaw), sy = Math.sin(freeYaw);
        camPos[0] += (sy * fwd - cy * str) * sp; camPos[2] += (cy * fwd + sy * str) * sp;        // (right = (-cos, sin) for a camera looking along (sin, cos))
        const lim = world.half + 300; camPos[0] = Math.max(-lim, Math.min(lim, camPos[0])); camPos[2] = Math.max(-lim, Math.min(lim, camPos[2]));
        camPos[1] = Math.max(camPos[1], roadHeight(camPos[0], camPos[2]) + 1.7);           // keeps its height, never under the street
        if (MyPC.gamepad && MyPC.gamepad.pressed(5)) camPos[1] += 6 * dt;            // R: up, L: down
        if (MyPC.gamepad && MyPC.gamepad.pressed(4)) camPos[1] -= 6 * dt;
        eye[0] = camPos[0]; eye[1] = camPos[1]; eye[2] = camPos[2];
        look[0] = eye[0] + Math.sin(freeYaw) * Math.cos(freePitch); look[1] = eye[1] + Math.sin(freePitch); look[2] = eye[2] + Math.cos(freeYaw) * Math.cos(freePitch);
    } else {
        const v = VIEWS[viewIdx % VIEWS.length]; const sway = crowd.frozen ? 0 : Math.sin(time * 0.15) * 3;
        eye[0] = v[0] + sway; eye[1] = v[1]; eye[2] = v[2]; look[0] = v[3]; look[1] = v[4]; look[2] = v[5];
    }
    camGuard();
}
// (0.55.1, owner: "first person in a vehicle and aiming with the pistol show a white foggy screen") a camera with a NaN in it
// draws nothing but the sky: what broke is reset (the head's turn, the springs, the aim's zoom) and the view made again; if it
// is still broken, the last good camera is kept, never the fog. The bug report names the view (BAD: 'cam m3/fpv', 'cam m5/aim')
const GOOD = new Float64Array(6); let goodOn = false;
function camOk() { return isFinite(eye[0] + eye[1] + eye[2] + look[0] + look[1] + look[2]) && (eye[0] !== look[0] || eye[1] !== look[1] || eye[2] !== look[2]); }
function camGuard() {
    if (camOk()) { for (let i = 0; i < 3; i++) { GOOD[i] = eye[i]; GOOD[i + 3] = look[i]; } goodOn = true; return; }
    if (BAD.n++ < 3) BAD.why += 'cam m' + camMode + (cockpitOn() ? '/fpv' : player.aimCam ? '/aim' : '') + ' ';
    COCK.yaw = 0; COCK.pitch = 0; susOff(); drive.camInit = false; player.camInit = false;
    if (!isFinite(player.aimK)) player.aimK = 0;
    if (cockpitOn()) { cockpitCamera(eye, look); if (camOk()) return; }
    if (goodOn) for (let i = 0; i < 3; i++) { eye[i] = GOOD[i]; look[i] = GOOD[i + 3]; }
}
function pad(i) { const v = axis(i); return !(Math.abs(v) >= 0.15) ? 0 : v; }   // (0.59.0 axis: the right stick is the mouse's too)   // (0.55.1: a missing axis reads 0, never NaN: the first-person head's turn kept one)
// the car's controls (0.6.4): the left stick steers (analog, a round dead zone, finer near the middle), the triggers or the
// buttons the player chose (Settings > Controls) for gas / brake / handbrake; the remote's arrows: ▲ gas, ▼ brake / reverse,
// ◀ ▶ steer (ramped in, so a tap is a small turn). A controller's stick always wins over arrows (a TV can mirror its D-pad as keys).
let carSteerD = 0; const BOTIN = new Float32Array(3);
function carInput(dt) {
    if (coopPuppet(dt)) { HL.brkIn = false; if (mate.seat !== 0 && Math.max(val(DRIVE, D.accel), held.up ? 1 : 0) > 0.6) takeWheel(); return; }   // (0.67.0 Play together: the friend's device runs this car; it moves as his does; the gas takes the free wheel)
    const gp = MyPC.gamepad;
    let ax = 0;
    if (gp && !GATE.off) { const x = gp.axis(0, PADS.dev), a = Math.abs(x); if (a > 0.12) ax = Math.sign(x) * (Math.min(1, a) - 0.12) / 0.88; }   // (0.70.0 GATE: the menu open in Play together)
    const digital = Math.max(-1, Math.min(1, (held.left ? 1 : 0) - (held.right ? 1 : 0) + (down(DRIVE, D.left) ? 1 : 0) - (down(DRIVE, D.right) ? 1 : 0)));
    let steer = 0;
    if (ax) { carSteerD = 0; steer = -ax; }                          // (0.13.1, owner: the stick's angle, straight: 10 % of the stick = 10 % of the turn)
    else if (digital) { carSteerD += (digital - carSteerD) * Math.min(1, dt * 9); steer = carSteerD; }
    else carSteerD = 0;
    const thr = Math.max(val(DRIVE, D.accel), held.up ? 1 : 0), brk = Math.max(val(DRIVE, D.brake), held.down ? 1 : 0);
    HL.brkIn = brk > 0.1 || down(DRIVE, D.hand);                       // (the brake lights: his foot on the brake, 0.9.3)
    if (drive.seat > 0 && !drive.veh.bike) { HL.brkIn = false; stepCar(dt, 0, 0, 1, 1); if (thr > 0.6) takeWheel(); return; }   // (0.65.0) a passenger: nobody at the wheel, the car held; the gas takes him over to it
    if (tesla.auto) {                                                  // (0.39.0) the Tesla's autopilot: his steering / brake takes over
        if (Math.abs(steer) > 0.3 || brk > 0.2 || down(DRIVE, D.hand)) { autoOff(); toast(t.ts_autoOff || '', 2500); }
        else if (autoControls(dt, BOTIN)) { HL.brkIn = BOTIN[2] > 0.1; stepCar(dt, BOTIN[0], Math.max(BOTIN[1], thr), BOTIN[2], 0); return; }
    }
    if (botDrive.on) {                                                 // (dev: the city bot drives, src/sim/botdrive.js; it waits for the ground drawn)
        const v = drive.veh;
        if (!botReady(v.px + v.vx, v.pz + v.vz)) { stepCar(dt, 0, 0, 1, 0); botDrive.held++; botHeld(); return; }
        botControls(dt, BOTIN); stepCar(dt, BOTIN[0], BOTIN[1], BOTIN[2], 0); botWatch(dt, BOTIN[2], BOTIN[0]); return;
    }
    if (devCruise !== null) {                                          // (dev, tests/ragdoll.mjs: held at a speed along its nose; < 0 reversing)
        const v = drive.veh, fl = Math.sqrt(v.R[6] * v.R[6] + v.R[8] * v.R[8]) || 1; v.vx = v.R[6] / fl * devCruise; v.vz = v.R[8] / fl * devCruise; v.wy = 0;
        stepCar(dt, 0, 0, 0, 0); return;
    }
    stepCar(dt, steer, thr, brk, down(DRIVE, D.hand) ? 1 : 0);
}
function getIn() {                                         // the test car on the street nearest the camera, along it, the way it looks
    const want = Math.atan2(look[0] - eye[0], look[2] - eye[2]);
    let h;
    if (nearestRoad(eye[0], eye[2], tmp4)) { h = streetHeading(tmp4[0], tmp4[2]); if (Math.cos(h - want) < 0) h += Math.PI; } else h = want;
    enterCar(eye[0], eye[2], h);
    hidePlayer(); camMode = 3; hudText();
}
function getOut() { if (drive.on) startExit(); }
// (0.14.4, owner: "when I ride a vehicle, a sound of the phone connecting to it; getting off, the disconnection"): the phone
// pairs with every vehicle he takes (Kenney's recordings bt_on / bt_off); his music (the phone's Music app) then plays
// through it, and goes on on the phone when he gets out. Not behind a loading screen, not after a death or an arrest.
let btT = 0;
function btLink(on) {
    if (LOAD.on || game.over || performance.now() - btT < 800) return;
    btT = performance.now();
    playSfx(on ? 'bt_on' : 'bt_off', 0.55, 1, 'ui');
    toast((on ? '⚡ ' : '') + (on ? t.bt_on : t.bt_off), 2200);
}
// riders for the two-wheelers in traffic: a pool of six people, seated each step on the nearest ridden ones within 80 m
// (their origin above the bike's ground origin, turned by its heading and lean, as he is on his)
const RIDERS = [], RSEAT = { scooter: [0.31, -0.2], moto: [0.33, -0.28], pmoto: [0.35, -0.24] };
// (0.39.0) a traffic bike knocked over by his vehicle: its rider thrown (someone of the crowd not out, else the farthest who is
// not in a ragdoll, dressed as they are, put there and flung with the knock: src/sim/ragdoll.js)
function throwRider(k) {
    const T = drive.thrown; let P = null, bd = -1;
    for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (!Q.on && !Q.rider) { P = Q; break; } }
    if (!P) for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (Q.rag >= 0 || Q.hero || Q.rider) continue; const d = (Q.rx - T[k]) ** 2 + (Q.rz - T[k + 2]) ** 2; if (d > bd) { bd = d; P = Q; } }
    if (!P) return;
    ragFree(P);
    P.on = true; P.road = -1; P.free = 0; P.speed = 0; P.stand = true; P.down = 0; P.fear = 0; P.watch = 0; P.seatArr = null; P.stag = 0; P.limp = 0; P.dodge = false;
    P.x = P.rx = T[k]; P.z = P.rz = T[k + 2]; P.y = T[k + 1] - 0.9; P.h = P.rh = Math.atan2(T[k + 3], T[k + 5]); P.ox = P.oz = 0; P.clip = crowd.J.clips.idle; P.frame = 0; P.rate = 1; P.w2 = 0; P.clip2 = null;
    devThrow(P, T[k + 3], T[k + 4], T[k + 5]);
}
function makeRiders() { const R = rng(4242); for (let i = 0; i < 6; i++) { const P = newPerson(); dress(P, R); P.on = false; P.stand = true; P.rider = true; crowd.extra.push(P); RIDERS.push(P); } }   // (not targets: src/sim/combat.js)
function seatRiders() {
    const M = world.cars ? world.cars.moving : null; if (!M || !RIDERS.length) return;
    let n = 0;
    for (let i = 0; i < M.length && n < RIDERS.length; i++) {
        const m = M[i]; if (!isBike(m.si) || m.far || (m.x - eye[0]) ** 2 + (m.z - eye[2]) ** 2 > 6400) continue;
        if (seq.on && seq.car === m && seq.phase >= 2) continue;                 // (pulled off it by him)
        const P = RIDERS[n++], s = RSEAT[m.style], y = s[0], z = s[1], l = m.lean, sl = Math.sin(l), cl = Math.cos(l), sh = Math.sin(m.h), ch = Math.cos(m.h);
        const lx = -y * sl, ly = y * cl;                                          // the seat point after the lean (local x, y), then the heading
        P.on = true; P.rx = P.x = m.x + lx * ch + z * sh; P.y = m.y + ly; P.rz = P.z = m.z - lx * sh + z * ch; P.rh = P.h = m.h; P.lean = l;
        const c = clipOf('drive'); P.clip = c; P.frame = Math.min(12, c.n - 1); P.w2 = 0;
    }
    for (; n < RIDERS.length; n++) RIDERS[n].on = false;
}
// on a two-wheeler he is drawn on its seat, leaning with it (src/sim/player.js)
const RO = new Float32Array(3);
function rider() {
    if (!drive.on) return;
    carOrigin(RO);
    if (drive.veh.bike) { rideSync(drive.style, RO, drive.veh.R, drive.veh.yaw(), drive.veh.lean); return; }
    // in a car (0.8.0): in sight in the driver's seat, hands on the wheel (seen through the glass)
    const R = drive.veh.R, P = player.P, ps = paxIn(), c = clipOf(ps > 0 ? 'sit' : 'drive'); mySeat(SEATL);   // (0.65.0: in any seat; a passenger sits as the fare does)
    P.frame = ps > 0 ? (P.clip === c ? (P.frame + 0.5) % (c.n - 1) : 0) : Math.min(12, c.n - 1); P.on = true; P.clip = c; P.w2 = 0; P.lean = 0;
    P.x = P.rx = RO[0] + R[0] * SEATL[0] + R[3] * SEATL[1] + R[6] * SEATL[2]; P.y = RO[1] + R[1] * SEATL[0] + R[4] * SEATL[1] + R[7] * SEATL[2] + PAX_Y * ps;
    P.z = P.rz = RO[2] + R[2] * SEATL[0] + R[5] * SEATL[1] + R[8] * SEATL[2]; P.h = P.rh = drive.veh.yaw();
}
const SEATL = new Float32Array(3);
// (0.65.0, docs/MULTIPLAYER_PLAN.md phase 1) his seat in the car's frame (src/sim/seats.js), between two seats while he moves over,
// ducking a little half-way; paxIn: how much he sits as a passenger (0 at the wheel, 1 in another seat, between while he moves)
const SEATF = new Float32Array(3);
function mySeat(out) {
    if (!(seq.on && seq.kind === 2)) return seatAt(drive.si, drive.seat | 0, out);
    const k = SEATSW.k; seatAt(drive.si, SEATSW.from, SEATF); seatAt(drive.si, SEATSW.to, out);
    for (let i = 0; i < 3; i++) out[i] = SEATF[i] + (out[i] - SEATF[i]) * k;
    out[1] -= Math.sin(k * Math.PI) * 0.12; return out;
}
function paxIn() { if (!(seq.on && seq.kind === 2)) return drive.seat > 0 ? 1 : 0; const k = SEATSW.k; return (SEATSW.from > 0 ? 1 - k : 0) + (SEATSW.to > 0 ? k : 0); }
// who else sits where (0.65.0): the fare or Salma (gig.pax) in the front passenger seat, else the next free one; the suspects he holds
// (src/sim/cop.js 'held') in the back, else where there is room; never the driver's seat (he takes it whenever he wants). others: their seats (bits)
const SUSP = [], SUSS = new Int8Array(4), RIDER = [null, null, null, null];
let paxAt = -1, nSus = 0, others = 0;
function freeSeat(n, m, from) { for (let s = from; s < n; s++) if (!(m >> s & 1)) return s; for (let s = 1; s < from && s < n; s++) if (!(m >> s & 1)) return s; return -1; }
function seatOthers() {
    paxAt = -1; nSus = 0; others = 0;
    if (!drive.on || drive.veh.bike) return 0;
    const n = seatCount(drive.si); let m = 1 | 1 << (drive.seat | 0);
    if (seq.on && seq.kind === 2) m |= 1 << SEATSW.from | 1 << SEATSW.to;
    if (sharedCar() && mate.seat > 0 && mate.seat < n) { m |= 1 << mate.seat; others |= 1 << mate.seat; }   // (0.67.0: the friend's seat; the wheel is bit 0, always in m)
    if (gig.pax) { const s = freeSeat(n, m, 1); if (s > 0) { paxAt = s; m |= 1 << s; others |= 1 << s; } }
    const C = cop.call;
    if (C) for (let i = 0; i < C.sus.length && nSus < 4; i++) {
        const A = C.sus[i]; if (!A.inCar || !A.sus || A.sus.st !== 'held') continue;
        const s = freeSeat(n, m, 2); if (s <= 0) break;
        RIDER[nSus] = A.P; SUSS[nSus++] = s; m |= 1 << s; others |= 1 << s;
    }
    if (story.ride && nSus < 4 && story.cars._ride && story.cars._ride.c === drive.paint) { const s = freeSeat(n, m, 1); if (s > 0) { RIDER[nSus] = story.ride; SUSS[nSus++] = s; m |= 1 << s; others |= 1 << s; } }   // (0.87.0: the story's passenger, seen in his seat)
    if (broRide.n) for (let i = 0; i < agents.list.length && nSus < 4; i++) { const A = agents.list[i]; if (!A.on || !A.bro || !A.inCar) continue; const s = freeSeat(n, m, 1); if (s <= 0) break; RIDER[nSus] = A.P; SUSS[nSus++] = s; m |= 1 << s; others |= 1 << s; }   // (those at his side)
    let f = 0; for (let s = 1; s < n; s++) if (!(m >> s & 1)) f++; broRide.seats = broRide.n + f;
    return others;
}
// the held suspects drawn in their seats: people of their own dressed as they are (their bodies stay hidden: src/sim/cop.js)
function backSeats() {
    let k = 0;
    if (drive.on && !drive.veh.bike && camMode === 3 && nSus) {
        const R = drive.veh.R, c = clipOf('sit'); carOrigin(RO);
        for (let j = 0; j < nSus;) {
            const A = RIDER[j];
            if (k >= SUSP.length) { const Q = newPerson(); Q.stand = true; Q.rider = true; Q.on = false; crowd.extra.push(Q); SUSP.push(Q); }
            const P = SUSP[k++]; seatAt(drive.si, SUSS[j++], SEATF);
            if (P.paxOf !== A) { P.paxOf = A; if (A.col) P.col.set(A.col); P.col[3] = 0; P.body = A.body; P.frame = j * 9 % (c.n - 1); }
            P.on = true; P.clip = c; P.frame = (P.frame + 0.5) % (c.n - 1); P.w2 = 0; P.lean = 0;
            P.x = P.rx = RO[0] + R[0] * SEATF[0] + R[3] * SEATF[1] + R[6] * SEATF[2]; P.y = RO[1] + R[1] * SEATF[0] + R[4] * SEATF[1] + R[7] * SEATF[2] + rideUp(drive.si, SUSS[j - 1], 0.9);
            P.z = P.rz = RO[2] + R[2] * SEATF[0] + R[5] * SEATF[1] + R[8] * SEATF[2]; P.h = P.rh = drive.veh.yaw();
        }
    }
    for (; k < SUSP.length; k++) { SUSP[k].on = false; SUSP[k].paxOf = null; }
}
// a passenger's gas pedal (the remote's ▲): over to the wheel; the seat button: the next free seat (the car stopped)
function takeWheel() { if (sharedCar() && mate.seat === 0) { toast(t.co_wheel.replace('%s', link.name || t.co_friend), 2000); return; } if (startSwitch(0) && tesla.auto) autoOff(); }   // (0.67.0: not while the friend drives)
function seatButton() {
    if (!drive.on || drive.veh.bike || seq.on) return;
    if (Math.abs(drive.veh.fwdSpeed) > 2) { toast(t.sd_stopFirst || '', 2000); return; }
    const to = nextSeat(drive.si, drive.seat | 0, seatOthers() | 1 << (drive.seat | 0));
    if (to < 0) { toast(t.st_full || '', 2000); return; }
    if (startSwitch(to) && tesla.auto) autoOff();
}
// (0.12.0) a inDrive passenger in the front passenger seat (the driver's seat mirrored), dressed as he was on the pavement
let PAXP = null;
function paxSeat() {
    seatOthers();                                                    // (0.65.0: who sits where; the held suspects drawn in the back)
    backSeats();
    const on = !!gig.pax && drive.on && !drive.veh.bike && camMode === 3 && paxAt > 0;
    if (!on) { if (PAXP) PAXP.on = false; return; }
    if (!PAXP) { PAXP = newPerson(); PAXP.stand = true; PAXP.rider = true; crowd.extra.push(PAXP); }
    const P = PAXP, R = drive.veh.R, c = clipOf('sit');
    if (P.paxOf !== gig.pax) { P.paxOf = gig.pax; if (gig.pax.col) { P.col.set(gig.pax.col); P.col[3] = 0; P.body = gig.pax.body; } P.frame = 0; }
    carOrigin(RO); seatAt(drive.si, paxAt, SEATL);                   // (0.65.0: the front passenger seat, or the next free one)
    P.on = true; P.clip = c; P.frame = (P.frame + 0.5) % (c.n - 1); P.w2 = 0; P.lean = 0;
    P.x = P.rx = RO[0] + R[0] * SEATL[0] + R[3] * SEATL[1] + R[6] * SEATL[2]; P.y = RO[1] + R[1] * SEATL[0] + R[4] * SEATL[1] + R[7] * SEATL[2] + rideUp(drive.si, paxAt, 0.9);
    P.z = P.rz = RO[2] + R[2] * SEATL[0] + R[5] * SEATL[1] + R[8] * SEATL[2]; P.h = P.rh = drive.veh.yaw();
}
let PAX_Y = 0.28;                                                    // (the sit clip sits higher than the drive clip the seat is set for)
// dev: on a two-wheeler or in a car where he stands (style: 'scooter' / 'moto' / 'pickup' / 'suv' / 'hatch' ...)
function ride(style) { if (!player.on) return; const x = player.x, z = player.z, h = player.h; hidePlayer(); enterCar(x, z, h, style, PAINTS[6], true); player.P.on = drive.veh.bike; camMode = 3; rider(); hudText(); }   // (any style: 'pickup', 'suv' too)
function threatNear() {                                     // someone hostile within 25 m (the remote's OK attacks then)
    for (let i = 0; i < crowd.extra.length; i++) { const P = crowd.extra[i]; if (P.on && P.threat && P.hp > 0 && Math.hypot(P.rx - player.x, P.rz - player.z) < 25) return true; }
    return false;
}             // the car stops, he gets out at the driver's door (src/sim/enter.js)
function chopHint() {
    const B = (a) => btnOf(DRIVE, a), it = (a, s) => B(a) >= 0 ? '  ·  ' + glyph(B(a)) + '\u00a0' + s.replace(/ /g, '\u00a0') : '';
    return glyph(9) + ' ' + t.h_menu + '  ·  ' + t.hc_stick + it(D.accel, t.hc_up) + it(D.brake, t.hc_down) + it(D.cam, t.a_camera) + it(D.exit, t.hc_exit);
}
// the prompt over the hints: what A / OK does here (get into the car next to him, get out)
// the controls line for a controller, from the player's own buttons (Settings > Controls)
function padHint(c, bike) {
    const B = (a) => btnOf(c, a), it = (a, s) => B(a) >= 0 ? '  ·  ' + glyph(B(a)) + '\u00a0' + s.replace(/ /g, '\u00a0') : '';
    if (c === FOOT) return glyph(9) + ' ' + t.h_menu + '  ·  ' + t.h_walk + it(F.sprint, t.a_sprint) + it(F.aim, t.a_aim) + it(F.fire, t.a_fire) + it(F.attack, t.a_attack) + it(F.kick, t.a_kick) + it(F.jump, t.a_jump)
        + (B(F.wprev) >= 0 && B(F.wnext) >= 0 ? '  ·  ' + glyph(B(F.wprev)) + '\u00a0/\u00a0' + glyph(B(F.wnext)) + '\u00a0' + t.h_weapon : it(F.wprev, t.a_wprev) + it(F.wnext, t.a_wnext)) + it(F.interact, t.h_interact);
    if (!bike && drive.on && drive.seat > 0) return glyph(9) + ' ' + t.h_menu + it(D.accel, t.st_wheel) + it(D.seat, t.a_seat) + it(D.cam, t.a_camera) + it(D.exit, t.a_exit);   // (0.65.0 a passenger)
    return glyph(9) + ' ' + t.h_menu + it(D.accel, bike ? t.b_accel : t.a_accel) + it(D.brake, bike ? t.b_brake : t.a_brake) + it(D.hand, bike ? t.b_handbrake : t.a_handbrake) + it(D.cam, t.a_camera) + it(D.exit, bike ? t.b_exit : t.a_exit);
}
// (0.24.0, owner 2026-12-05: "ZL talks to people too; interaction is A's button; talking to people can have its own, like ZR;
// ZR punches and Y punches too") one thing to a button on a controller: A the places and vehicles, Y the strike, ZL the aim,
// ZR shooting with a gun in hand and talking to people without one. With a gun out (or the fire button unset) A talks as before.
function gunOut() { return !WEAPONS[arms.cur].melee; }
// (0.52.0, owner: "the drones need to be added to the police vehicles, there are missions requiring it"): the officer's kit puts a gun
// in his hand (issueKit), and with a gun out the fire button fired, so a controller never opened the patrol car's trunk. Beside his own
// or his patrol car, not aiming and nobody hostile within 35 m, the fire button opens the trunk with a gun in hand too.
function trunkWithGun() {
    if (!gunOut() || val(FOOT, F.aim) > 0.3 || devAim || !ownCarNear()) return false;
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.hostile && A.P.hp > 0 && (A.x - player.x) ** 2 + (A.z - player.z) ** 2 < 1225) return false; }
    return true;
}
function aTalks() { return btnOf(FOOT, F.fire) < 0 || gunOut(); }
function padTalk() {                                       // the talk button: Salma first, then whoever he faces
    if (camMode !== 5 || !player.on || player.knockT > 0) return;
    if (ownCarNear() && !salmaNear() && !talkNear() && !relNear()) { rcOpen(true); return; }   // (0.30.0 the trunk)
    const g = relNear(); if (g === 'meet' || g === 'dinner') { relTalk(); return; }
    const S = salmaNear() || talkNear(); if (S) talkOpen(S);
}
// (0.17.16) Salma within reach, to talk to (src/sim/talk.js)
function salmaNear() { const S = salmaP(); return S && player.on && talkNear() === S ? S : null; }
function hudPromptUpdate() {
    if (!hudPrompt) return;
    const pads = PADS.n, key = pads ? glyph(camMode === 3 || camMode === 6 || camMode === 7 ? btnOf(DRIVE, D.exit) : btnOf(FOOT, F.interact)) : 'OK';
    const tkey = pads && !aTalks() ? glyph(btnOf(FOOT, F.fire)) : key, own = tkey !== key;   // (0.24.0 talking's button; own: not the interact one)
    let k = '';
    const ms = !menuState.open && !seq.on && !room.on && (camMode === 5 || camMode === 3) ? nearStart() : '';   // (not in a boat: OK steps off)
    const cq = copQuickId();                                        // (0.63.0: Arrest / Hands up near a suspect, before everything else)
    if (room.on) {                                                  // in the club: its door, its safe
        const tp2 = !menuState.open && !inside.near && !talk.on && camMode === 5 && talkNear();
        const k2 = !menuState.open && inside.near && !inside.garage ? 'y' + key + inside.near : tp2 ? 'p' + tkey : '';
        if (k2 === promptK) return;
        promptK = k2; hudPrompt.textContent = '';
        if (!k2) { hudPrompt.style.display = 'none'; return; }
        hudPrompt.style.display = 'block'; el('span', 'key', k2[0] === 'p' ? tkey : key, hudPrompt); hudPrompt.appendChild(document.createTextNode(k2[0] === 'p' ? t.tk_p : t['in_' + inside.near] || ''));
        return;
    }
    const sh = !ms && !menuState.open && !seq.on && jobs.kind !== 'fight' && (camMode === 5 || camMode === 3) ? shopNear() : null;
    const gn = !menuState.open && !seq.on && camMode === 5 ? relNear() : '';   // (0.15.1 Salma first: she stands by a café's door)
    const gk = gn === 'wait' ? key : tkey;
    const ch = cq ? 0 : coopHelpKind();                             // (0.68.0: the friend down / arrested beside him)
    const gt = cq || ch || !player.on || camMode !== 5 || menuState.open || seq.on ? false : offerOpen();   // (0.69.0: his gift)
    if (cq) k = 'Q' + key + cq;
    else if (ch) k = 'T' + key + ch;
    else if (gt) k = 'W' + key + team.got.n;
    else if (ms) k = 'm' + key + ms;
    else if (gn) k = 'g' + gk + gn;
    else if (!own && !menuState.open && !seq.on && !talk.on && camMode === 5 && salmaNear()) k = 'S' + key;   // (0.17.16: her before the café's door)
    else if (sh) k = 's' + key + sh.id;
    else if (!own && !menuState.open && !seq.on && !talk.on && camMode === 5 && player.on && talkNear()) k = 'p' + key;   // (0.16.0 talking)
    else if (!menuState.open && !seq.on && camMode === 5 && player.on && chopperNear(player.x, player.z)) k = 'h' + key;   // (0.21.0 the helicopter)
    else if (!menuState.open && !seq.on && camMode === 5 && player.on && planeNear(plane, player.x, player.z, 6.5)) k = 'a' + key;   // (0.28.0 the airplane)
    else if (!menuState.open && !seq.on && camMode === 7 && (airK === 2 || (airK === 1 ? planeStopped(plane) : canLeave()))) k = (airK === 2 ? 'R' : 'H') + key;
    else if (!menuState.open && !seq.on && camMode === 5 && ladderNear()) k = 'l' + key;   // (0.87.0 the ship's ladder)
    else if (!menuState.open && !seq.on && camMode === 5 && player.on && boatNear(player.x, player.z)) k = 'b' + key;   // (0.17.0 a boat)
    else if (!menuState.open && !seq.on && camMode === 6 && boats.drive) k = 'B' + key;
    else if (!menuState.open && !seq.on && camMode === 5 && player.on && player.knockT <= 0 && carNear()) k = (lockNear() ? 'L' + lockNear() + (seq.near.hacked ? 'h' : '') + (seq.nearList === world.cars.moving ? 'm' : '') : isBike(seq.near.si) ? 'ride' : seq.nearList === world.cars.moving ? 'take' : 'in') + key;
    else if (!menuState.open && !seq.on && camMode === 3 && drive.on) k = (drive.veh.bike ? 'off' : 'out') + key;
    // (0.24.0: where talking has a button of its own, a place or a car beside him keeps the interact prompt)
    if (!k && own && !menuState.open && !seq.on && !talk.on && camMode === 5 && player.on) k = salmaNear() ? 'S' + tkey : talkNear() ? 'p' + tkey : '';
    const kit = !menuState.open && !seq.on && !talk.on && !(pads && gunOut() && !trunkWithGun()) && ownCarNear() ? (pick.open ? 'P' + pick.i + Math.floor(rc.bat[pick.i]) : 'c') : '';   // (with a gun out ZR fires: no trunk)
    if (pick.open || choice.open) k = '';                          // (0.88.0: OK takes the choice, it does not step off)
    if (k + '|' + kit === promptK) return;
    promptK = k + '|' + kit; hudPrompt.textContent = '';
    if (!k && !kit) { hudPrompt.style.display = 'none'; return; }
    if (kit) {
        const rk = pads ? glyph(btnOf(FOOT, F.fire)) : 'CH +';
        if (kit[0] === 'P') { hudPrompt.style.display = 'block'; el('span', 'key', '◀ ' + t['rc_' + RC_KINDS[pick.i]] + '  ' + Math.floor(rc.bat[pick.i]) + '% ▶', hudPrompt); hudPrompt.appendChild(document.createTextNode(t.rc_pick)); return; }
        if (!k) { hudPrompt.style.display = 'block'; el('span', 'key', rk, hudPrompt); hudPrompt.appendChild(document.createTextNode(t.rc_kit)); return; }
    }
    hudPrompt.style.display = 'block';
    if (k[0] === 'W') { const g = team.got; el('span', 'key', key, hudPrompt); hudPrompt.appendChild(document.createTextNode(g ? t.co_gTake.replace('%g', giveText(g.kind, g.val, g.ammo)).replace('%s', link.name || t.co_friend) : '')); hudPrompt.classList.remove('cop'); return; }   // (0.69.0)
    if (k[0] === 'T') { el('span', 'key', key, hudPrompt); hudPrompt.appendChild(document.createTextNode((k.slice(1 + key.length) === '1' ? t.co_helpUp : t.co_free).replace('%s', link.name || t.co_friend))); hudPrompt.classList.remove('cop'); return; }   // (0.68.0)
    if (k[0] === 'Q') { el('span', 'key', key, hudPrompt); hudPrompt.appendChild(document.createTextNode(t['cw_' + k.slice(1 + key.length)] || '')); hudPrompt.classList.add('cop'); return; }   // (0.63.0)
    hudPrompt.classList.remove('cop');
    el('span', 'key', k[0] === 'S' || k[0] === 'p' ? tkey : k[0] === 'g' ? gk : key, hudPrompt); hudPrompt.appendChild(document.createTextNode(k[0] === 'm' ? t.startMission + ':  ' + k.slice(1 + key.length) : k[0] === 'g' ? t['rl_p_' + k.slice(1 + gk.length)] || '' : k[0] === 's' ? doorText(sh) : k[0] === 'p' ? t.tk_p : k[0] === 'h' ? t.hc_board : k[0] === 'a' ? t.pl_board : k[0] === 'R' ? t.rc_exit : k[0] === 'H' ? t.hc_leave : k[0] === 'S' ? t.gf_p : k[0] === 'L' ? (k[2] === 'm' || (k[2] === 'h' && k[3] === 'm') ? (+k[1] >= 2 && !gunOut() ? t.lk_pDriver : t.takeCar) : +k[1] >= 2 && k[2] !== 'h' ? t.lk_pHack : t.lk_pPick) : k[0] === 'l' ? t.sh_climb : k[0] === 'b' ? t.bt_board : k[0] === 'B' ? t.bt_leave : k[0] === 't' ? t.takeCar : k[0] === 'i' ? t.getIn : k[0] === 'r' ? t.ride : k[1] === 'f' ? t.getOff : t.getOut));
    if (kit) { el('span', 'key', pads ? glyph(btnOf(FOOT, F.fire)) : 'CH +', hudPrompt).style.marginLeft = '18px'; hudPrompt.appendChild(document.createTextNode(t.rc_kit)); }
}
// on foot (0.6.4, owner: "the left stick is not correct, make it as games do"): the left stick walks the way it points from the
// camera (a round dead zone, the speed from how far it is pushed), the D-pad too (Settings > Controls); the right stick turns the
// camera (up = look up unless inverted). The remote's arrows keep their own walk-and-turn controls. Before 0.6.4 a controller's
// stick also arrived as the remote's arrows, which switched him to those (turning on the spot, digital) whenever it was pushed far.
const STK = new Float32Array(3), STR = new Float32Array(3), TRUN = new Float32Array(2);
// (0.9.7) in Focus on foot: the right stick and the camera each drawn frame, in real time (the world's steps are slowed)
function focusLook(rdt) {
    if (PADS.n && !seq.on) { stick(2, 3, STR); const cs = CAM_SPEEDS[ctl.cam]; lookFrame(rdt, STR[0] * cs, (ctl.invY ? STR[1] : -STR[1]) * cs); }
    updateCamera(rdt);
}
let devAim = false;                                                 // (dev: SK.aimHold(true) holds the aim button: checks)
function footInput(dt) {
    const pads = PADS.n, turn = (held.left ? 1 : 0) - (held.right ? 1 : 0);
    const aim = val(FOOT, F.aim) > 0.3 || devAim, fire = gunOut() && val(FOOT, F.fire) > 0.3 && !trunkWithGun();   // (0.24.0: without a gun the fire button talks, it does not punch)
    const fireHit = fire && !fireWas; fireWas = fire;
    const easy = easyT > 0; if (easyT > 0) easyT -= dt;
    game.dmgK = pads ? 1 : 0.6;                                     // the remote alone (Easy controls): hits hurt less
    if ((room.on && jobs.kind !== 'fight') || phone.open || player.swim || player.climb > 0) combatStep(dt, false, false, false, false, false);   // (no fighting in a place but in its ring (0.12.1), nor with the phone in his hand: 0.10.4)
    else combatStep(dt, aim, fire, fireHit, strikeHit, easy);
    strikeHit = false;
    player.aimPose = arms.aim && !WEAPONS[arms.cur].melee;
    player.aimCam = pads > 0 && aim && !WEAPONS[arms.cur].melee && !room.on && camMode === 5 && !seq.on && !phone.open;   // (a controller: free aim, 0.8.2)
    if (!player.aimCam) aimRay.on = false;
    stick(0, 1, STK); stick(2, 3, STR);
    const touch = TCH.on && !pads;                                  // (0.38.0 the phone's pad: the stick only runs, a finger turns the camera)
    player.touch = touch || KM.on;                                  // (0.59.0: the mouse turns the camera: no drift behind him either)
    let mx = STK[0] + (down(FOOT, F.right) ? 1 : 0) - (down(FOOT, F.left) ? 1 : 0), mz = STK[1] + (down(FOOT, F.up) ? 1 : 0) - (down(FOOT, F.down) ? 1 : 0);
    if (touch && touchRun(TRUN)) { mx = TRUN[0]; mz = TRUN[1]; }
    const ml = Math.sqrt(mx * mx + mz * mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const cs = CAM_SPEEDS[ctl.cam], cx = STR[0] * cs, cy = (ctl.invY ? STR[1] : -STR[1]) * cs;
    const padMode = touch || (pads > 0 && (ml > 0.01 || (!held.up && !turn)));
    // sprint: on a stick's click (L3 by default) a switch, as in most games: on with a click, off when the stick is let go of
    // (a quarter of a second under a third of a push), when he aims, or with another click; on any other button: held
    if (isClick(FOOT, F.sprint)) {
        if (sprintOn && (aim || ml < 0.35)) { sprintOffT += dt; if (sprintOffT > 0.25 || aim) sprintOn = false; } else sprintOffT = 0;
    } else sprintOn = false;
    const want = (isClick(FOOT, F.sprint) ? sprintOn : down(FOOT, F.sprint)) && !aim && ml > 0.35;
    const sprint = sprintStep(dt, want);                             // (0.8.8: the stamina; out of breath: a jog until it is back)
    if (want && !sprint && stamina.tired) sprintOn = false;
    stepPlayer(dt, mx, mz, sprint, cx, cy, touch ? false : held.up, touch ? 0 : turn, padMode);
}
let fireWas = false, strikeHit = false, easyT = 0, sprintOn = false, sprintOffT = 0;
function onFoot() {                                        // from another camera: on foot on the street nearest the camera
    let x = eye[0], z = eye[2];
    if (nearestRoad(x, z, tmp4)) { x = tmp4[0]; z = tmp4[2]; }
    placePlayer(x, z, Math.atan2(look[0] - eye[0], look[2] - eye[2]));
    camMode = 5; hudText();
}

// ---------------------------------------------------------------- frame
// (0.44.2) the dev profiler (tests/perfchase.mjs): ms per system summed while SK.prof(1) (slots in PF_NAMES); off, it costs a test
const PF = new Float64Array(40), PF_NAMES = ['head', 'agents', 'fireWreck', 'ragdoll', 'places', 'police', 'gigsMil', 'social', 'jobsMissions', 'weatherInput', 'cars', 'crowd',
    'stream', 'shadow', 'collect', 'worldDraw', 'livePoses', 'drawCars', 'crowdDraw', 'renderRest', 'hud', 'frames', 'steps', 'cpu', 'upd', 'cpuMax', 'multi', 'steps3', 'gpuWait', 'lockSkip', 'gapSum', 'late', 'slow'];
let pfOn = false, pfT = 0;
function pf(k) { const n = performance.now(); PF[k] += n - pfT; pfT = n; }
let last0 = 0, time = 0, raf = 0, last = 0, acc = 0, lastDraw = 0, cpuMs = 0, updMs = 0, frameUpd = 0, lastFrameD = 0;
// cost tests of "Measure and send" switch parts off: people, cars, detailed buildings, sun shadows
// (0.45.2: the depth pre-pass of 0.45.0 removed: slower on the owner's TV, docs/ULTRA60.md section 0)
const DIAG = { cars: 1, detail: 1, cull: 23, split: 1, v74: false, hdr: null };   // (hdr: the Console level's programs in use; null before the start)
const STEP = 1000 / 60, CATCH = 4;
const held = { up: false, down: false, left: false, right: false };
let cineWas = false;                                                // (0.47.0: a cutscene's start, seen in update)
function releaseHeld() { held.up = held.down = held.left = held.right = false; touchClear(); sprintOn = false; sprintOffT = 0; }   // (0.47.0: a pause eats the let-go: no arrow, touch stick or sprint held on after it)
const stats = { frames: 0, t0: 0, fps: 0, late: 0, lateN: 0, draws: 0, tris: 0, shown: '', shadowFrames: 0, lateShown: 0, shAuto: 0,
    tc: new Float32Array(8) };   // triangles by kind: 0 ground + street props, 1 detailed buildings, 2 simple buildings, 3 far city, 4 cars, 5 people, 6 palm fronds + railings, 7 sun shadows
const TC_NAMES = ['ground', 'detailed', 'simple', 'far', 'cars', 'people', 'cutouts', 'shadow'];
let tcat = 0;

let hold = false, frontT = 0, signT = 0, sheetT = 0, wasInCar = false, ramsSeen = 0, ramCopsSeen = 0;                // dev: the world stands still (the visibility check compares two pictures)
let stopWhen = null, fadeEl = null, fadeV = 0;                       // dev: hold the world the moment this is true (the checks' pictures)
// the title screen's camera (0.8.5): high over Place de France, looking over the bay toward the strait, a slow sweep and drift
let titleT = 0;
const TITLE_CAM = { h: 60, drop: 0.14, yaw: 0.35, swing: 0.15 };      // height over the street (m), the look's slope down, the heading's offset, the sweep (rad)
function titleCamera(dt) {
    titleT += dt;
    const V = VIEWS[1] || VIEWS[0]; if (!V) return;
    const C = TITLE_CAM, k = titleT * 0.045, a = Math.atan2(V[3] - V[0], V[5] - V[2]) + C.yaw + Math.sin(k) * C.swing;
    eye[0] = V[0] + Math.sin(k * 0.6) * 12; eye[2] = V[2] + Math.cos(k * 0.6) * 8; eye[1] = heightAt(V[0], V[2]) + C.h + Math.sin(k * 0.8) * 3;
    look[0] = eye[0] + Math.sin(a) * 100; look[2] = eye[2] + Math.cos(a) * 100; look[1] = eye[1] - C.drop * 100;
}
// (0.53.3, owner's "very foggy, I can't see anything": his position and the camera's had become NaN, so only the sky was drawn)
// the net under everything: a broken number is taken out before it spreads, and named in the bug report
const SAFE = new Float64Array(3), BAD = { n: 0, why: '' }; let safeOn = false;
function badCars(L, k) { for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; if (!isFinite(c.x + c.y + c.z + c.h)) { if (BAD.n++ < 3) BAD.why += k + ':' + c.style + (c.mission ? '/' + c.mission : c.patrol ? '/patrol' : c.racer ? '/racer' : '') + ' '; L.splice(i, 1); } } }
function safety() {
    const C = world.cars; if (C) { badCars(C.left, 'left'); badCars(C.police, 'police'); }
    const e = player.eye;
    if (e && !isFinite(e[0] + e[1] + e[2])) { player.camInit = false; if (BAD.n++ < 3) BAD.why += 'eye m' + camMode + ' '; e[0] = e[1] = e[2] = 0; }
    if (!isFinite(player.camYaw + player.camPitch)) { player.camYaw = isFinite(player.h) ? player.h : 0; player.camPitch = 0.18; player.camInit = false; }
    if (!isFinite(player.aimK)) player.aimK = 0;                       // (0.55.1: the aim's zoom; and the first-person head's turn)
    if (!isFinite(COCK.yaw + COCK.pitch)) { COCK.yaw = 0; COCK.pitch = 0; if (BAD.n++ < 3) BAD.why += 'cock '; }
    if (isFinite(player.x + player.y + player.z + player.h)) { SAFE[0] = player.x; SAFE[1] = player.z; SAFE[2] = player.h; safeOn = true; }
    else if (safeOn) { if (BAD.n++ < 3) BAD.why += 'player m' + camMode + ' '; placePlayer(SAFE[0], SAFE[1], SAFE[2]); player.speed = 0; }
}
function update(dt) {
    if (stopWhen && stopWhen()) { hold = true; stopWhen = null; }
    if (hold) return;
    safety(); boxStep();
    if (pfOn) pfT = performance.now();
    // the time of day: in play from the clock (src/sim/clock.js), elsewhere (the tour, the measurements) the time asked for
    if (clockLive()) { todNow = todOf(clock.min); tod = Math.round(todNow); }
    else todNow += Math.max(-dt * 0.6, Math.min(dt * 0.6, tod - todNow));
    blendLight();
    if (menuState.title) { titleCamera(dt); updateCars(dt, eye[0], eye[2]); updateCrowd(dt, eye[0], eye[2], PLANES); return; }   // the title screen: the city from the air, traffic and people going on (0.8.5)
    if ((!coopRun() && (menuState.open || bigmap.open || (wheel.open && wheel.mode === 'menu') || (phone.open && !phone.keep && !phone.live))) || phone.game) return;   // (0.70.0: in Play together the world goes on behind them)   // (0.12.0: a mini-game too)   // (0.10.0: the phone too, unless Settings > Keep the game running)   // the world waits behind the menu, the city map and the radio wheel opened from the menu
    if (clockLive() && !cine.on && !inside.dir) { stepClock(dt); careerStep(dt * clock.rate); }
    if (clock.min < clkPrev - 600) { career.day++; career.ver++; } clkPrev = clock.min;   // (0.43.0: a new game day, a new case)   // (0.40.0: the shift's game minutes)
    if (CS.hpGain) { player.hp = Math.min(CS.hp, player.hp + CS.hpGain); CS.hpGain = 0; }   // (a new level: the new HP at once)
    focusStep(dt, (camMode === 5 || camMode === 3) && !cine.on && !game.over && !seq.on && !B.on && !BR.on);   // (0.8.7 Focus: the energy, the slow motion)
    if ((whereT -= dt) <= 0) { whereT = 0.5; hudWhere(); }
    if ((signT -= dt) <= 0) { signT = 0.5; if (shops.ready) updateShopFronts(SHOPS, eye[0], eye[2]); settleCars(); }   // the shop fronts of the loaded buildings: one's sign, half a second later its door (0.75.0)
    if ((sheetT -= dt) <= 0) { sheetT = sheetBusy() ? 0.1 : 0.5; sheetStep(world.town ? 1e9 : eye[0], eye[2]); }   // (step 8: a popular place's painted panels and signs)
    if ((frontT -= dt) <= 0) { frontT = 1; if (shops.ready) routines(); }   // (0.16.10) the hour's routines
    time += dt;
    phoneHold = Math.max(0, Math.min(1, phoneHold + ((phone.open || CAM.on) && player.on && camMode === 5 && !player.dead && !seq.on ? dt : -dt) * 4));   // (0.10.4: the phone raised / lowered)
    player.phoneK = phoneHold * phoneHold * (3 - 2 * phoneHold);
    if (CAM.on && (camMode !== 5 || !player.on || seq.on || cine.on || game.over || player.dead)) camClose(false);   // (0.14.0: the camera put away: in a car, a cutscene, down)
    fitStep(dt, player.on && camMode === 5, player.speed || 0, player.air, drive.on, drive.on ? Math.abs(drive.veh.fwdSpeed || 0) : 0, clock.min);   // (0.10.5 Fitness)
    bankStep(game.money, clock.min);                                   // (0.10.2 BuckMe: every change of his money, with why)
    if ((parkT -= dt) <= 0) { parkT = 0.5; if (circHud && !rc.on) { mission.obj = ''; mission.timer = -1; circHud = false; }   /* (0.39.0: the circuit line gone with the drone) */ const px = player.on ? player.x : drive.on ? drive.veh.px : eye[0], pz = player.on ? player.z : drive.on ? drive.veh.pz : eye[2]; parkStep(px, pz, Math.min(170, G.carL[2]), parkSeen); if (!world.town) { depotStep(px, pz, parkSeen, LOAD.on); teslaStep(px, pz, parkSeen, LOAD.on); racersIdle(SHOPS, px, pz, parkSeen, LOAD.on, jobs.kind === 'race'); if (tesla.why) { toast(t['ts_' + tesla.why] || '', 4500); tesla.why = ''; } parkDecoStep(px, pz, parkSeen, LOAD.on); towStep(0.5); } strayStep(0.5, time, px, pz); if (garage.toast) { toast(t['veh_' + garage.toast] || '', 4500); garage.toast = ''; } }   // (0.10.8: 2-4 parked vehicles near him)
    if ((phoneEvT -= dt) <= 0) { phoneEvT = 0.25; phoneEvents(); }      // (0.10.2: WhatUp / Snapmatic from what happened)
    nav.hide = !!(story.cur && mission.target) || ryde.walk;            // (a mission's own route first; 0.16.20: the way to the waiting taxi)
    if (!nav.hide) navStep(dt, player.on ? player.x : drive.on ? drive.veh.px : eye[0], player.on ? player.z : drive.on ? drive.veh.pz : eye[2], drive.on);   // (0.10.0 the phone's GPS)
    gpsVoiceStep(nav, drive.on, performance.now() / 1000);   // (0.16.36 the GPS voice)
    { const B = fx.navb; B.on = nav.on && !nav.hide;                     // its beam in the world, fading in the last 40 m
      if (B.on) { if (B.x !== nav.tx || B.z !== nav.tz) { B.x = nav.tx; B.z = nav.tz; B.y = heightAt(nav.tx, nav.tz); } const hx = player.on ? player.x : drive.on ? drive.veh.px : eye[0], hz = player.on ? player.z : drive.on ? drive.veh.pz : eye[2], dd = Math.abs(hx - B.x) + Math.abs(hz - B.z); B.k = Math.min(1, Math.max(0.15, (dd - 12) / 40)); } }
    updateFx(dt); markersTick(dt, fx.night);
    if (seq.on) {                                                   // getting in / out of a car
        if (seq.kind === 0) { if (stepEnter(dt)) { camMode = 3; drive.camInit = false; rider(); fightReset(); hudText(); } else if (!seq.own) syncPlayer(dt); }
        else if (seq.kind === 2) { if (!drive.on) seq.on = false; else { carHold(dt, 1); rider(); if (stepSwitch(dt)) hudText(); } }   // (0.65.0 moving to another seat: the car held)
        // (0.55.1, owner: "driving back, A gets me out only seconds later") in reverse the brake pedal drives backwards (src/sim/vehicle.js):
        // getting out held it, so the car sped up backwards until the 3 s limit. Out of reverse, it brakes and he is out at once
        else { if (drive.on) { const v = drive.veh; if (v.reverse) { v.reverse = false; v.stopT = 0; } carHold(dt, 0); if (v.stopT) v.stopT = 0; rider(); } if (stepExit(dt) || (!drive.on && camMode === 3 && !seq.own)) { camMode = 5; camFrom(eye, look); hudText(); if (drive.own) saveGame(tod); } if (player.on && !seq.own) syncPlayer(dt); }
    } else if (game.over) fateStep(dt);
    else if (camMode === 5 && player.on) { if (cine.on || talk.on || wd.open || safe.open || lock.open) stepPlayer(dt, 0, 0, false, 0, 0, false, 0, false); else if (arrestPlayer(dt)) { arms.aim = false; aimRay.on = false; syncPlayer(dt); } else if (!koStep(dt) && !stepKnock(dt)) footInput(dt); }   // (a cutscene: he stands)   // (knocked out in the ring, thrown off a bike: he gets up first)
    fightTick(dt, camMode === 5 && player.on && !cine.on && !talk.on && !wd.open && !safe.open && !lock.open && !seq.on && !phone.open && !arrestBusy() && !(room.on && jobs.kind !== 'fight'));   // (COMBAT.md: his fists, the reactions)
    if (cine.on !== cineWas) { cineWas = game.scene = cine.on; noteQuiet(cine.on); if (cine.on) fightReset(); }   // (0.47.0: a cutscene starts: no fight move left hanging)
    labTick();
    if (pfOn) pf(0);
    if (player.hurtT > 0) player.hurtT -= dt;
    if ((player.calmT = (player.calmT || 0) + dt) > 6 && player.hp < 40 && !player.dead) player.hp = Math.min(40, player.hp + dt * 2);   // a slow mend, up to 40
    updateAgents(dt);
    if (pfOn) pf(1);
    fireStep(dt);                                                   // petrol bombs in flight, fires, people burning (src/sim/fire.js)
    wreckStep(dt);                                                  // his vehicle's smoke and fire, the tank going up (src/sim/wreck.js)
    doorStep(dt);                                                   // the car door shutting after him (src/sim/enter.js)
    knockStep(dt);                                                  // cars and bikes he knocked, sliding to a stop (src/sim/drive.js)
    if (drive.thrownN) { for (let k = 0; k < drive.thrownN; k++) throwRider(k * 6); drive.thrownN = 0; }   // (0.39.0: a knocked bike's rider)
    if (pfOn) pf(2);
    RAGCAR.veh = drive.on ? drive.veh : null; RAGCAR.style = drive.style; RAGCAR.cg = drive.dims.cg;
    ragdollStep(dt, eye[0], eye[2], RAGCAR);                        // people thrown by vehicles (src/sim/ragdoll.js, 0.9.2)
    if (pfOn) pf(3);
    clubStep(dt, clock.min);                                        // in / out of a place, its people and lights (src/sim/club.js)
    garageStep(dt);
    if (inside.fade !== fadeV) { fadeV = inside.fade; if (!fadeEl) { fadeEl = document.createElement('div'); fadeEl.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40'; document.body.appendChild(fadeEl); } fadeEl.style.opacity = fadeV.toFixed(3); }
    bizStep(dt, 0);                                                 // the businesses he owns fill their safes (src/sim/shops.js)
    if (biz.full) { const B = SHOPS.find(q => q.id === biz.full); if (B) wuAdd(B.id, { k: 'wu_safeFull', p: B.id, x: B.px || B.x, z: B.pz || B.z, m: clock.min }); toast(t.bizFull.replace('%s', t['sh_' + biz.full]), 4000); biz.full = ''; }
    if (wreck.toast) { toast(t[wreck.toast], wreck.toast === 'carFire' ? 5000 : 3500); MyPC.announce(t[wreck.toast]); wreck.toast = ''; }
    if (pfOn) pf(4);
    policeStep(dt, PLANES);
    if (crowd.hits !== sndHits0) { sndHits0 = crowd.hits; focusCollision(); crime(world.pcar.x, world.pcar.z, world.pcar.speed > 11 ? 11 : 7); }   // someone knocked down by his car (fast: killed)
    if (drive.rams !== ramsSeen) { ramsSeen = drive.rams; crime(world.pcar.x, world.pcar.z, 8); }
    if (drive.ramCops !== ramCopsSeen) { ramCopsSeen = drive.ramCops; crime(world.pcar.x, world.pcar.z, 4); }   // a car in traffic rammed on purpose (src/sim/drive.js)
    if (pfOn) pf(5);
    const away = !!world.town;                                        // (0.58.0: in another town Tangier's own life waits: its fight club, the gigs, the taxis, Salma, the bases, the calls, the ring, the story)
    if (!away) ringTick(todNow >= 0.95);                                         // the fight club's crowd at night
    if (!away) gigStep(dt, t, !!story.cur, todNow >= 1.5 || todNow < 0.15);              // (0.12.0 the gig apps: offers, the gig under way: src/sim/gigs.js)
    if (gig.msg) { toast(t['msg_' + gig.msg] || gig.msg, 4000); gig.msg = ''; }
    if (!away) rydeStep(dt, t);                                                  // (0.14.0 a taxi ride as a passenger: src/sim/ryde.js)
    if (!away) romanceStep(dt, room.on ? club.S : null);
    menStep(dt); if (men.msg) { toast(t[men.msg], 3500); men.msg = ''; }             // (0.88.0 his men, src/sim/men.js)
    if (!away) milTick(dt);                                                       // (0.26.0 the military bases and their helicopter: src/sim/military.js)
    if (pfOn) pf(6);
    talkStep(dt); if (!room.on) socialStep(dt);                       // (0.16.0 talking with people, 0.16.7 people with each other: src/sim/talk.js)                         // (0.15.1 his girlfriend: src/sim/romance.js)
    if (rel.msg) { toast(t[rel.msg] || '', 3500); rel.msg = ''; saveGame(tod); }
    if (pfOn) pf(7);
    if (!away) copStep(dt); cmdWheelStick(); uniformCheck();                                     // (0.41.0 the officer's calls and suspects, src/sim/cop.js)
    if (isCriminal() && !away) viceStep(dt, clock.min >= 21 * 60 || clock.min < 5 * 60);         // (0.15.3 the arc against the ring: src/sim/vice.js)
    if (vc.msg) { toast(t[vc.msg] || '', 3500); vc.msg = ''; saveGame(tod); }
    if (vc.card) { mission.banner = t[vc.card] || ''; mission.bannerSub = ''; mission.bannerT = 6; mission.bannerKind = 'note'; vc.card = ''; }
    if (rel.card) { mission.banner = t[rel.card] || ''; mission.bannerSub = ''; mission.bannerT = 5; mission.bannerKind = rel.card === 'rl_c_night' ? 'card' : 'note'; rel.card = ''; }   // (a sentence: 'note')
    if (!away) { ownVehStep(dt); courierStep(dt); }                                  // (0.14.0 his vehicles: Scooter Bros bringing one: src/sim/garage.js)
    if (garage.msg) { toast(t['msg_' + garage.msg] || garage.msg, 4000); notify('wink', t.ap_wink, t['msg_' + garage.msg] || ''); if (garage.msg === 'vehNear') setWaypoint(garage.wx, garage.wz); garage.msg = ''; saveGame(tod); }
    if (ryde.msg) { toast((t['msg_' + ryde.msg] || ryde.msg).replace('%d', ryde.paid), 4000); if (ryde.msg === 'rydeHere') notify('yalla', t.ap_yalla, t.msg_rydeHere); ryde.msg = ''; if (ryde.st === 4 || ryde.st === 0) { camMode = 5; hudText(); } }
    if (jobs.kind === 'spy') { spyStep(dt, t); if (spy.ping) { spy.ping = false; uiSound('ok'); } } else if (spy.m >= 0) spyDrop();
    if (jobs.kind) { if (jobs.kind !== 'spy') jobStep(dt, t); } else if (!B.on && !BR.on && !away) missionStep(dt);
    lockTick(dt);                                                        // (0.34.0: breaking into a car)
    choiceStep(dt, choice.open ? pad(0) : 0);
    safeStep(dt, safe.open ? pad(0) : 0);                                 // (0.17.0: the left stick turns the safe's dial)
    if (jobs.msg) jobEnded();
    if (story.toast) { toast(story.toast, 3500); story.toast = null; }
    if (story.tod >= 0) { if (story.tod === 3) { setTodNow(1); setClock(400); if (clockLive()) todNow = todOf(clock.min); } else setTodNow(story.tod); story.tod = -1; hudText(); }   // (0.86.0 3: dawn, 6:40; with a fixed time of day, the evening's low sun)
      // a mission's title card moves the time ("That night")
    if (story.started) { const M = story.started; story.started = null; memStart(M); }   // (0.16.13)
    if (story.done) { story.done = null; if (link.on && link.host) { teamPay(2, Math.max(0, story.reward), team.xp, story.repG, story.idx - 1, -1); teamMission(false); }   // (0.69.0: the guest's share, as an assist)
        if (isPolice()) { career.caseDay = career.day; career.caseIdx = story.idx; career.ver++; } saveGame(tod); if (MyPC.submitScore) MyPC.submitScore(game.rep); MyPC.announce(isPolice() ? t.mCaseOk : t.mPassed); }
    if (mission.bannerKind === 'start' && mission.bannerT > 3.4) { mission.bannerT = 3.39; MyPC.announce(mission.banner); }
    if (game.deliver) { game.deliver = false; if (drive.on) startExit(); }        // the car stays at the garage: he gets out
    if (!story.cur && !heat.level && !game.over && !seq.on && !room.on && (camMode === 5 || camMode === 3) && (player.on || drive.on) && (saveT -= dt) <= 0) { saveT = 30; saveGame(tod); }   // (0.16.31: every 30 s, was 90) (0.47.0: on foot or in a car only: never a place at sea or in the air)
    if (heat.wev) { const e = heat.wev; heat.wev = ''; if (!heat.event && isCriminal()) toast(e === 'call' ? t.wt_call : t.wt_stop, 3500); }   // (0.16.11 witnesses)
    if (heat.event) { const e = heat.event; heat.event = ''; toast(e === 'zone' ? t.heatZone : e === 'lost' ? t.heatLost : e === 'called' ? t.heatCalled : e === 'up' ? (heat.level === 5 ? t.heatArmy : heat.level === 4 ? t.heatSwat : t.heatUp) : t.heatWanted, 3500); if (e !== 'up') MyPC.announce(e === 'lost' ? t.heatLost : t.heatWanted); }
    if (pfOn) pf(8);
    world.walker.on = player.on; world.walker.x = player.x; world.walker.z = player.z; world.time = time;
    world.pcar.on = drive.on;
    if (drive.on) {
        const v = drive.veh, W = world.pcar, pr = carProfile(drive.style); W.x = v.px; W.z = v.pz; W.vx = v.vx; W.vz = v.vz; W.speed = Math.sqrt(v.vx * v.vx + v.vz * v.vz);
        const fl = Math.sqrt(v.R[6] * v.R[6] + v.R[8] * v.R[8]) || 1; W.fx = v.R[6] / fl; W.fz = v.R[8] / fl; W.hl = pr.hl; W.hw = pr.hw;   // (its frame and size: a person reached by any side, 0.9.2)
    }
    updateWeather(dt, wR, L.night);
    crowd.density = hourBusy * (1 - 0.45 * L.night) * (1 - 0.45 * weather.rain) * (1 - 0.15 * weather.wind) * (1 - 0.12 * weather.fog) * (rural(player.x, player.z) ? 0.22 : 1);   // (0.84.0: few people on the country roads)   // the streets empty out at night, in the rain, a little in the wind and the fog
    shipStep(dt);
    if ((promptT -= dt) <= 0) { promptT = 0.2; hudPromptUpdate(); }
    crossHud();
    const inCar = camMode === 3 && drive.on && (!seq.on || seq.kind === 2) && !game.over && !cine.on;   // (0.65.0: moving seats he stays in)
    if (inCar !== wasInCar) { wasInCar = inCar; if (!inCar) { focusLeftCar(); HL.was = false; } if (radio.ok) { if (inCar) radioCarIn(); else radioCarOut(); } btLink(inCar); }   // (the radio: back on as he left it; off when he gets out if the game turned it on)
    radioFrame(dt, inCar);
    if (camMode === 6 && boats.drive && !game.over) boatInput(dt);     // (0.17.0 a boat)
    else if (camMode !== 6 && boats.drive) boats.drive = null;          // (put somewhere else: the boat left where it is)
    rcCharge(dt); if (!rc.on) rchudOff();                                 // (0.35.0)
    if (camMode !== 7) { airK = 0; if (rc.on) rcEnd(''); }
    else if (airK === 2) { if (rc.on && !game.over) { rcInput(dt); if ((speedT -= dt) <= 0) { speedT = 0.2; rcHud(); } } if (!rc.on) rcDone(); }
    if (pick.open && !ownCarNear()) rcOpen(false);
    if (camMode === 7 && airK === 0 && chop.flying && !game.over) { chopperInput(dt); if ((speedT -= dt) <= 0) { speedT = 0.2; chopHud(); } }      // (0.21.0 flying his helicopter)
    else if (chop.on) { if (camMode !== 7 || airK) chop.flying = false; stepChopper(dt, 0, 0, 0); }   // (left: it settles, the rotor runs down)
    if (camMode === 7 && airK === 1 && !game.over) { planeInput(dt); if ((speedT -= dt) <= 0) { speedT = 0.2; planeHud(); } }   // (0.28.0)
    else if (plane.on && (airK !== 1 || game.over)) { if (airK !== 1) plane.flying = false; if (!plane.ground || plane.v > 0 || plane.rpm > 0) stepPlane(plane, dt, 0, 0, 0, 0); }
    if (camMode === 3 && drive.on && !seq.on && !game.over) {
        if (cine.on || bay.st) carHold(dt, 0); else { carInput(dt); focusDrive(dt, Math.abs(drive.veh.fwdSpeed)); }   // (0.11.0: held in the respray garage)   // (a cutscene: the car brakes, no control)   // (0.8.7: the clean minute)
        rider();
        if (!cine.on && !bay.st && !fuelFree() && !drive.seat) fuelStep(dt);          // (0.58.0 the tank: src/sim/drive.js)
        if (drive.fuelMsg) { toast(t['msg_' + drive.fuelMsg] || '', 4500); MyPC.announce(t['msg_' + drive.fuelMsg] || ''); drive.fuelMsg = ''; }
        if (drive.crash > 6.5) { playSfx('hit_bike', 0.9, 0.92 + Math.random() * 0.16, 'veh'); bailOut(drive.crash); camMode = 5; camFrom(eye, look); hudText(); }      // thrown off the bike by a hard hit
        if ((speedT -= dt) <= 0 && hudSpeedN) { speedT = 0.2; const k = Math.round(drive.kmh); if (k !== hudSpeedV) { hudSpeedV = k; hudSpeedN.textContent = k; } condHud(); fuelHud(); hlHud(); }
        lightsStep(dt);
    }
    if (!(focus.scale < 0.999 && camMode === 5 && player.on && !cine.on)) updateCamera(dt);   // (in Focus on foot: each drawn frame, below)
    if (pfOn) pf(9);
    coopStep(dt);                                                       // (0.66.0 the friend, Play together)
    paxSeat();                                                          // (0.24.0: every step, so a passenger who has got out is not left drawn in the seat)
    sirenStep(dt); if (!world.town) patrolStep(dt);
    world.carSurfR = LERP.noFlat ? 1e9 : (G.carL ? G.carL[2] : 260) + 40; updateCars(dt, eye[0], eye[2]); seatRiders();
    if (world.cars) { susStepTraffic(world.cars.moving, susMoving, dt, eye[0], eye[2], G.carL[1]); susStepTraffic(world.cars.police, susPolice, dt, eye[0], eye[2], G.carL[1]); }   // (0.16.32 the sprung bodies, near cars only)
    if (drive.on && !drive.veh.bike) susStepDriven(drive.veh, dt); else susOff();
    cockpitLook(dt);
    trafficBrakes(world.cars.moving, dt); trafficBrakes(world.cars.police, dt);   // (their brake lights, 0.9.3)
    if (pfOn) pf(10);
    // (0.44.3, tests/perfchase.mjs) the street's people at 30 Hz when the frame rate is locked at 30: a drawn frame comes every other
    // step, so each still sees exactly one move of theirs (the same picture), for half the work. At 60 every step, as before.
    crowdAcc += dt;
    if (G.fps !== 30 || crowdDrawn || crowdAcc > 0.1) { crowdDrawn = false; updateCrowd(crowdAcc, eye[0], eye[2], PLANES); crowdAcc = 0; }   // (0.47.0: once after each drawn frame: a step's parity drifted when a frame had 1 or 3 steps)
    if (pfOn) pf(11);
}
// down or arrested (src/sim/state.js fate): he falls (or is held), the card fades in, he is back at a hospital / outside a
// police station with what it cost, the card fades out once the streets there are loaded
let sndHits0 = 0, respawned = false, saveT = 30;
let crowdAcc = 0, crowdDrawn = true;                                   // (0.44.3: the crowd's half rate at locked 30) (0.47.0 crowdDrawn: a frame drawn since its last move)
// (0.16.31, owner: "it does not save my location when I quit") the run is also saved when My PC pauses or closes the game: not on the
// title, not dead; inside a place his spot outside its door is kept (the room is under the street), in a mission the mission restarts
// (0.17.0) what Act 2's steps ask of the game: the club his, the guard's uniform on and off (his own clothes back), the safe's dial,
// a fire, the police at a level
const DOCKER = { tops: 'shirt.navy', bottoms: 'cargo.navy', shoes: 'leather.black', trad: '', hats: 'cap.red', glasses: '', watches: '', cases: '' };   // (0.88.0: a docker's overalls)
const ARMY = { tops: 'shirt.olive', bottoms: 'cargo.olive', shoes: 'leather.black', trad: '', hats: 'cap.olive', glasses: '', watches: '', cases: '' };
const UNIFORM = { tops: 'shirt.navy', bottoms: 'chinos.navy', shoes: 'leather.black', trad: '', hats: 'cap.navy', glasses: '', watches: '', cases: '' };
// (0.26.0) the soldiers' step: their warnings, and the "Seen" meter when no mission shows its own
function milTick(dt) {
    const aloft = chop.flying || plane.flying;
    militaryStep(dt, player.on || aloft ? player.x : drive.on ? drive.veh.px : player.x, player.on || aloft ? player.y : drive.on ? drive.veh.py - 0.5 : player.y,
        player.on || aloft ? player.z : drive.on ? drive.veh.pz : player.z, camMode === 7 && aloft, !!story.disg, room.on, milWanted, isPolice() && !!story.cur && story.which === 'badge');   // (0.56.0 auth: an officer on a case is let in, takes off with no alarm)
    if (mil.msg) { toast(t[mil.msg] || '', 3500); MyPC.announce(t[mil.msg] || ''); mil.msg = ''; }
    if (mil.meter) { mission.foe = mil.seen; mission.foeName = t.hs_seen; milShown = true; }
    else if (milShown) { mission.foe = -1; milShown = false; }
}
let milShown = false;
// (the soldiers' alarm never lowers the stars he already has)
function milWanted(l) { if (heat.level < l) storyHooks.wanted(l); }
// (0.88.0, Act 3) what the last missions' steps ask (src/sim/steps3.js)
const s3 = { lock: false, lockDone: 0, held: false, t: 0 };
function hooks3() {
    choiceSetup({ t: () => t, btn: btnText, sound: (k) => uiSound(k === 'ok' ? 'ok' : 'select') });
    setup3({
        view: (V) => { const x = look[0] - eye[0], y = look[1] - eye[1], z = look[2] - eye[2], l = Math.sqrt(x * x + y * y + z * z) || 1; V[0] = eye[0]; V[1] = eye[1]; V[2] = eye[2]; V[3] = x / l; V[4] = y / l; V[5] = z / l; },
        pickOpen: (tier, pins) => { s3.lock = true; s3.lockDone = 0; pickOpen(tier, '', pins); held.up = held.left = held.right = false; if (MyPC.apiLevel >= 17) MyPC.back(true); },
        pickState: () => s3.lockDone,
        place: (x, z, h) => { if (drive.on) leaveCar(); boats.drive = null; player.swim = false; placePlayer(x, z, h); camMode = 5; player.camInit = false; loadShow(); hudText(); },
        loading: () => LOAD.on,
        choiceOpen, choiceClose, choiceState: () => choice.done,
        ending: (id) => { game.ending = id; }, set: (name, on) => putSet(name, on),
        sky: (k, now) => { if (k) { setWeather(KINDS.indexOf(k), now); weather.held = s3.held = true; } else if (s3.held) { weather.held = s3.held = false; weather.t = Math.min(weather.t, 20); } }
    });
}
// the ship lies in the bay from the mission that speaks of her to the end of the story, the container yard stands on the port's quay from the one that goes there
function shipStep(dt) {
    if ((s3.t -= dt) > 0 || LOAD.on) return; s3.t = 1;
    const D = story.data && story.data.missions, M = story.which !== 'underworld' || !D ? null : story.cur || D[story.idx], n = M && M.id[0] === 'm' ? +M.id.slice(1) : 0;
    if (!world.town && !devShip) { putShip(n >= 42 && n <= 47); putSet('yard', n >= 45 && n <= 47); }
    if (game.ending === 'leave') { const b = boats.list[2]; if (b && b.tag === 'slip' && b.pw === 1) { b.pw = 1.25; b.paint = [0.05, 0.07, 0.11]; } }   // (what was left to him: the cousins' boat, at the Corniche)
}
let devShip = false;
function actHooks() {
    hooks3();
    storyHooks.t = () => t;
    storyHooks.gate = (M) => { if (story.which !== 'badge') return true; if (!caseOpen()) return false; if (M.start === 'station' || M.start === STA) M.start = stationDoor(); return true; };
    storyHooks.station = (S) => { const d = stationDoor(), S0 = stationShop(), h = S0 ? S0.h || 0 : 0, k = S[3] | 0; S[2] = d[0] + Math.cos(h) * (1.6 + k * 1.4); S[3] = d[1] - Math.sin(h) * (1.6 + k * 1.4); };
    storyHooks.chopper = (x, z) => { if (x === 'station') { const d = stationDoor(); x = d[0]; z = d[1]; } const p = player.on ? [player.x, player.z, player.h] : null; player.x = x; player.z = z; spawnChopper(); if (p) { player.x = p[0]; player.z = p[1]; player.h = p[2]; } };
    storyHooks.xp = (n) => { teamXp(n); const up = addXp(n); career.ver++; toast('+' + n + ' XP' + (up ? '  ·  ' + t.cr_ranks[career.rank] : ''), 3500); };
    storyHooks.getOut = () => getOut();
    storyHooks.own = (id) => { shops.owned[id] = true; };
    storyHooks.lend = (on) => { rcShop.lend = on; if (on) { rc.bat[0] = 100; pick.i = 0; } };   // (0.86.0: the drone in the boot of the mission's car)
    storyHooks.disguise = (on) => { if (player.P) applyOutfit(player.P, on === 3 ? DOCKER : on === 2 ? ARMY : on ? UNIFORM : clo.wear); };
    storyHooks.safeOpen = (code) => safeOpen(code);
    storyHooks.safeClose = () => safeClose();
    storyHooks.safeState = () => safe.open ? 0 : safe.done;
    storyHooks.safeK = () => safe.k;
    storyHooks.blaze = (x, z, r, life) => blaze(x, heightAt(x, z), z, r, life);
    storyHooks.wanted = (l) => setWanted(l, drive.on ? drive.veh.px : player.x, drive.on ? drive.veh.pz : player.z);   // (in a boat or the helicopter too)
    safeSetup({ t: () => t, sound: (k) => { if (k === 'tick') playSfx('switch_001', 0.25, 1.6, 'ui'); else if (k === 'click') playSfx('select_001', 0.8, 0.7, 'ui'); else if (k === 'ok') uiSound('ok'); else if (k === 'bad') uiSound('back'); } });
}
function quitSave() {
    if (travelBusy) return;                                           // (0.58.0: between two towns)
    if (phoneOk) savePhone();                                       // (0.47.0: the phone's messages, bank log, posts too: only saved 8 s after a change before)
    try { if (!world.cars || menuState.title || game.over || !(player.on || drive.on)) return; saveGame(tod, room.on); } catch (e) { }
}
const wR = rng(Date.now() & 0xffff);
const HOSP = [[-180, 520], [-690, -600], [-600, 3050], [-2880, 1180], [2850, 3420], [3700, 1100]];
function fateStep(dt) {
    game.overT += dt;
    game.wait = !respawned && coopWait(dt); if (!game.wait) game.cardT += dt;   // (0.68.0 Play together: the friend can help him first)
    if (drive.on && drive.veh.bike && !respawned) { bailOut(drive.veh.speed, true); camMode = 5; }   // down or held on a two-wheeler: off it, it falls
    if (drive.on) carHold(dt, 0);
    if (respawned) {                                                // back on his feet: the card fades out once the streets are there
        if (player.on) syncPlayer(dt);
        if (game.cardT > 5 && (!streamingBusy() || game.cardT > 12)) { game.over = ''; respawned = false; hudText(); }
        return;
    }
    if (player.on && game.over === 'dead') { const c = clipOf('die'), P = player.P; player.act = 'dead'; player.dead = true; P.clip = c; P.frame = Math.min(c.n - 1.01, game.overT * 30); P.w2 = 0; }
    else if (player.on) { const c = clipOf('idle'), P = player.P; player.act = 'held'; P.clip = c; P.frame = 0; P.w2 = 0; }
    AR.me = game.over === 'busted' && player.on && !respawned ? Math.min(1, game.overT / 0.8) : 0; AR.me *= AR.me * (3 - 2 * AR.me);   // (0.52.0: arrested himself: his hands behind him, cuffed)
    arms.aim = false; arms.target = null; fx.marker.on = false; player.speed = 0;
    if (game.cardT < 1.2) game.lost = fateCost(game.over === 'dead');   // (0.47.0: the card's cost, set before the card shows it at 1.2 s)
    if (game.cardT > 3.2 && !respawned) { respawned = true; AR.me = 0; respawn(); }
}
function heatBlocks() { return heat.level > 0 && shops.near && shops.near.kind !== 'respray' && heat.seen; }   // no shopping with the police watching
// the shops' screen (src/ui/menu.js 'shop'): titles, rows, prices, what buying does
// (0.39.0) a car stored at his garage / a car park: he is out at its door; a car taken out waits inside, nose out
function placeOf(key) {
    const k = key.indexOf(':'), id = k >= 0 ? key.slice(k + 1) : key, S = SHOPS.find(q => q.id === id);
    if (key[0] === 'g' && key[1] === ':') { const B = bayAt(id); return B ? [B.x, B.z] : null; }
    if (key[0] === 'p' && key[1] === 'k') { const P = parkAt(id); return P ? [P.x, P.z] : null; }
    return S ? [S.px || S.x, S.pz || S.z] : null;
}
garage.placeOf = placeOf; garage.extra = () => (shops.owned.fes ? 2 : 0); garage.seen = (x, z) => { const y = heightAt(x, z); return parkSeen(x, y, z) && (x - eye[0]) * (x - eye[0]) + (z - eye[2]) * (z - eye[2]) < 200 * 200; };
function storedOut(S) {
    openMenu(false); bayReset();
    if (S.kind === 'garage') { const B = bayAt(S.id); placePlayer(bayX(B, 1.2, -BAY_D - 1.6), bayZ(B, 1.2, -BAY_D - 1.6), B.h + Math.PI); }
    else placePlayer(S.px, S.pz, S.h);
    camMode = 5; hudText();
}
function outPos(S) {
    if (S.kind === 'garage') { const B = bayAt(S.id); return [B.x, B.z, B.h + Math.PI]; }
    const P = parkAt(S.id); return P ? [P.ox, P.oz, P.hd + Math.PI] : [S.px, S.pz, S.h];
}
const shopEnv = { stored: (S) => storedOut(S), outPos, save: () => saveGame(tod), loseHeat, seen: () => (bay.st ? bay.seen : heat.seen), newPaint: (p) => { let q = p; for (let i = 0; i < 8 && q === p; i++) q = PAINTS[Math.floor(Math.random() * PAINTS.length)]; return q; },
    sleep: () => { setClock(clock.min + 8 * 60); todNow = todOf(clock.min); tod = Math.round(todNow); hudText(); } };   // (eight hours)
function shopTitle() { return shops.near ? shopNameOf(shops.near) : ''; }
// (0.11.0) the prompt at a place's door: go in (its name), or closed until its hour; races and the ring: as before
function doorText(S) {
    if (!S) return '';
    if (S.kind === 'race') return t['pr_' + S.kind] || shopNameOf(S);
    if (S.kind === 'fuel') return t.pr_fuel + ':  ' + shopNameOf(S);   // (0.58.0)
    if (S.kind === 'safe' && drive.on) return t.pr_store + ':  ' + shopNameOf(S);   // (0.14.0: into his garage)
    if (ageHidden(S)) return shopNameOf(S) + '  ·  ' + t.pr_locked;   // (0.13.0: a night club, for a child: locked)
    if (S.tpl && !isOpen(S, clock.min)) { const h = Math.floor(S.open / 60) % 24; return shopNameOf(S) + '  ·  ' + t.pr_closed.replace('%s', (h < 10 ? '0' : '') + h + ':00'); }
    if (S.kind === 'safe' && !shops.owned[S.id]) return t.pr_safe + ':  ' + shopNameOf(S);
    return (S.kind === 'respray' ? t.pr_respray : t.pr_enter) + ':  ' + shopNameOf(S);
}
function shopNameOf(S) {
    const N = S.name, nm = N && N.nm ? (info && info.lang === 'ar' ? N.ar : N.nm) : '';
    if (S.kind === 'respray' && nm) return S.id === 'mourad' ? t.sh_mourad : nm;   // (0.32.0: seven workshops, each its own name)
    if (S.kind === 'club') return t.tp_club.replace('%s', nm);
    if (S.kind === 'fight' && S.id !== 'ring' && nm) return t.tp_fight.replace('%s', nm);   // (0.12.1: the fight halls)
    if (S.kind === 'biz' && nm) return t.tp_cafe.replace('%s', nm);
    if (S.kind === 'clothes') return t.tp_clothes.replace('%s', nm);   // (0.16.27)
    if (S.kind === 'drones') return nm;
    if (S.kind === 'station') return t.sh_station + (S.id === 'police' ? '' : '  ·  ' + (areaAt(S.px || S.x, S.pz || S.z) || ''));   // (0.40.0; 0.41.0 three)
    if (S.kind === 'parking') return t.tp_parking.replace('%s', nm);   // (0.39.0)
    if (S.kind === 'garage') return t.tp_garage.replace('%s', nm);
    if (S.kind === 'guns' && S.id !== 'hakim') return t.tp_guns.replace('%s', nm);
    if (S.kind === 'courier' && S.id !== 'colis') return t.tp_colis.replace('%s', areaAt(S.px || S.x, S.pz || S.z) || '');
    if (S.kind === 'race' && !t['sh_' + S.id]) return t.tp_race.replace('%s', areaAt(S.px || S.x, S.pz || S.z) || '');
    if (S.kind === 'fuel') return nm ? t.tp_fuel.replace('%s', nm) : t.sh_fuel;   // (0.58.0)
    if (S.kind === 'bus') return t.tp_bus.replace('%s', nameOf(S.rg, (info && info.lang) || 'en'));
    return shopNameOld(S);
}
function shopNameOld(S) { return S.kind === 'guns' ? t.sh_guns : S.kind === 'respray' ? (S.id === 'mourad' ? t.sh_mourad : t.sh_atlas) : S.kind === 'courier' ? t.sh_colis : S.kind === 'race' ? t['sh_' + S.id] : S.kind === 'fight' ? t.sh_ring : S.id === 'home' ? t.sh_home : S.kind === 'biz' ? t['sh_' + S.id] : t.sh_fes; }
function goodName(id) {
    if (id[0] === 'k' && id[1] === 'o') { const G = garage.list.find(g => g.id === +id.slice(2)), M = G && MODELS[G.style]; return G ? t.n_ko.replace('%s', (M ? M[0] + ' ' + M[1] : G.style) + '  ⁦' + G.plate + '⁩') : id; }   // (0.39.0 one of his cars kept here)
    if (id[0] === 's' && id[1] === 'p') return t['n_' + id];
    if (id[0] === 'd' && id[1] === 'r') return t['rc_' + RC_KINDS[+id[2]]];   // (0.36.0)
    if (id.length === 2 && id[0] === 'w') return wantedText(+id[1], t);   // (0.48.0: in the Export list's panel)
    if (isAcc(id)) return t.accNames[+id[2]];
    if (id === 'shift' || id === 'shiftEnd') return t.n_shiftRow;
    if (id[0] === 'b' && id[1] === 't' && id[2] === '_') return t.n_bt.replace('%s', nameOf(id.slice(3), (info && info.lang) || 'en')).replace('%d', kmTo(region.id, id.slice(3)));   // (0.58.0 a coach ticket)
    if (id[0] === 'u' && shops.near && shops.near.kind === 'biz') return t['u_' + BIZ[shops.near.id].ups[+id[2]][0]];   // (a business's improvement)
    if (id[0] === 'u' && id[1] === 'g') { const n = upLevel(drive.up, +id[2]); return t['n_' + id] + '  ' + '●'.repeat(n) + '○'.repeat(3 - n); }   // (0.32.0)
    const g = GOODS.find(q => q.id === id); return t['n_' + id] || (g && g.w !== undefined ? t.weapons[g.w] : id);
}
// the side jobs on the shop screens: their state, and what OK does (src/sim/jobs.js)
function fmtTime(s) { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }
setShopEnv({ state: (S, id) => {
    if (id[0] === 's' && id[1] === 'p') {                              // (0.37.0 a spy contract: taken, needs a vehicle, its pay)
        const i = +id[2];
        if (jobs.kind === 'spy' && spy.m === i) return 'spyOn';
        return story.cur ? 'story' : jobs.kind ? 'busy' : !rcOwned(SPY[i].kind) ? 'needDrone' : SPY[i].pay;
    }
    if (id === 'sell') { const i = wantedMatch(); return i < 0 ? 'notWanted' : jobs.wanted[i].price; }
    if (id[0] === 'w') return jobs.wanted[+id[1]].price;
    if (story.cur) return 'story';
    if (jobs.kind) return 'busy';
    if (id === 'fight') return 'fight';                                // (0.12.1: the halls keep their own hours at the door)
    return id === 'race' ? 'race' : 'courier';
}, act: () => story.idx >= 16 ? 2 : 1, fare: (id) => travelWhy() || fare(region.id, id) });   // (Act 1 done: the club is for sale) (0.58.0 a coach ticket)
shopEnv.travel = (id) => travelTo(id);                                // (0.58.0 the coach: below)
shopEnv.ate = (id) => { if (id === 'energy' || id === 'coffee') { stamina.v = stamina.max; stamina.tired = false; } };   // (a coffee, an energy drink: breath back)
// ---------------------------------------------------------------- the towns beyond Tangier (0.58.0, owner 2026-12-14: "add the cities
// between Tangier and Sidi Kacem ... we must add the real-life bus station for travelling outside the city ... render each city when
// travelled with the bus, but make it expandable"). The coach from a bus station (src/sim/shops.js 'bus') takes him to another
// town: one map is loaded at a time (src/sim/region.js, assets/towns/), so each streams as Tangier always has. Not during a
// mission, a job, a gig, a ride, on shift or wanted; his vehicles left out in Tangier wait there (src/sim/garage.js awayOut);
// the time on the road passes on the clock. Behind the loading screen nothing is stepped or drawn (travelBusy, frame())
let travelBusy = false, frontsHome = null;
function travelWhy() { return link.st === 'ok' && !link.host ? 'coHost' : COOP.trip ? 'coWait' : story.cur ? 'story' : jobs.kind || gig.cur || ryde.st ? 'busy' : heat.level ? 'wanted' : isPolice() && career.shift && !devAllowed() ? 'shift' : ''; }   // (0.59.1, owner: on shift too where his menu has the Developer tools)
function travelTo(id) {
    if (travelBusy || id === region.id || !regionOf(id)) return '';
    const w = travelWhy(); if (w) return w;
    const price = fare(region.id, id); if (price > game.money) return 'noMoney';
    if (link.st === 'ok' && link.host) {                              // (0.70.0 Play together: the guest is asked first; both go, or he leaves)
        why('bus', id); game.money -= price;                          // (0.70.1: his fare kept aside while the guest answers; back to him if nobody goes)
        COOP.trip = { id, price, t: performance.now() }; coopSend(['T', id, rideMinutes(region.id, id), price, 0]);
        openMenu(false); toast(t.co_tAsk.replace('%s', link.name || t.co_friend), 6000); return '';
    }
    return travelGo(id);
}
function travelGo(id, paid) {                                         // (0.70.0: the ticket bought and the ride; the host's after the guest's answer)   // (0.70.1 paid: his fare already taken at the ask)
    if (travelBusy || id === region.id || !regionOf(id)) { if (paid) game.money += paid; return ''; }
    const price = paid || fare(region.id, id); if (!paid && price > game.money) return 'noMoney';
    if (!paid) { why('bus', id); game.money -= price; }
    openMenu(false); endActivities();
    switchRegion(id, true, rideMinutes(region.id, id)).then(ok => { if (!ok) game.money += price; toast((ok ? t.tv_arrive : t.tv_fail).replace('%s', nameOf(id, (info && info.lang) || 'en')), 4500); uiSound(ok ? 'ok' : 'back'); });   // (0.59.2: a town that fails to load: back where he was, fare refunded)
    return '';
}
// from the map loaded to the map of town id: place = out of the coach at its bus station, minutes = the time on the road;
// true once there. (0.59.2, owner: "I travelled to Sidi Kacem, the world is not rendered ... it stopped responding") a load that
// throws never leaves him on an empty map: he is taken back to the map he left (back = that try), or to Tangier
async function switchRegion(id, place, minutes, back) {
    const from = region.id;
    travelBusy = true; loadShow();
    const lang = (info && info.lang) || 'en';
    if (LOAD.tip) LOAD.tip.textContent = minutes ? t.tv_ride.replace('%s', nameOf(id, lang)).replace('%t', Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0')) : nameOf(id, lang);
    try {
        if (drive.on) leaveCar(); seq.on = false;
        if (region.id !== 'tanger') { for (const S of stopsOf(region.id)) S.front = null; fronts.list = []; }   // (0.64.0: a town's coach-station door stays in its town)
        if (region.id === 'tanger' && !frontsHome) { awayOut(true); frontsHome = fronts.list; fronts.list = []; }   // (0.59.2: once, also when a failed load comes back)   // (Tangier's shop fronts wait with its places)
        resetPolice(); clearAgents(); clearFire(); navClear(); romanceEnd(); bayReset();
        unloadCity(); routeReset(); bigmapReset(); minimapReset();
        await loadCity(townBase(id), V);
        region.id = id;
        setupCrowd(world.area, 777, onStreet);
        useRegion(stopsOf(id), id === 'tanger');
        if (id === 'tanger') { fronts.list = frontsHome || []; frontsHome = null; awayOut(false); parkC3(); }
        if (place) {
            const S = SHOPS.find(q => q.kind === 'bus'); let x = S ? S.px : 0, z = S ? S.pz : 0;
            if (!S && nearestRoad(0, 0, tmp4)) { x = tmp4[0]; z = tmp4[2]; }
            placePlayer(x, z, S ? S.h + Math.PI : 0); camMode = 5;
        }
        if (minutes) { setClock(clock.min + minutes); todNow = todOf(clock.min); tod = Math.round(todNow); }
        updateCamera(0); blendLight();
        await preload(eye[0], eye[2], G.load, NEAR_TILES);
        if (!crowd.frozen) startCrowd(G.ppl, eye[0], eye[2]);
        updateDetail(eye[0], eye[2], NEAR_DETAIL, G.lod + 110, 1e9);
        walkReady();
    } catch (e) {
        try { console.error(e); MyPC.report(e, { where: 'travel', to: id, from, v: VERSION }); } catch (x) { }
        travelBusy = false;
        if (!back) { await switchRegion(from !== id ? from : 'tanger', true, 0, true); return false; }
        if (id !== 'tanger') { await switchRegion('tanger', true, 0, true); return false; }
    }
    travelBusy = false; LOAD.x = NaN; clkPrev = clock.min; hudText(); hudWhere();
    if (place) saveGame(tod);
    return region.id === id;
}
// ---------------------------------------------------------------- Play together (0.66.0, docs/MULTIPLAYER_PLAN.md phase 2): two
// devices on the same Wi-Fi through My PC (src/net/link.js). Each device keeps its own game: money, bag, phone, cars, saves stay
// on it. The friend is drawn from his messages (src/net/remote.js). The guest plays the host's side (police or street life) in the
// host's town, next to him; his own place stays in his save (saveOpt.keepPos) and he goes back there when he leaves.
const MEB = ['m', 0, 0, 0, 0, '', 0, '', 0, 0, 0, 0, 0, 100, 0, 0, 0], MECAR = new Array(18).fill(0), MEO = new Float32Array(3), COLS = new Uint8Array(24);
const MATE_CARS = [MCAR];
const COOP = { pre: null, swapped: false, placed: true, rg: '', tag: null, tagX: -1e4, tagY: -1e4, tagV: -1, tagOn: false,
    ids: 0, lastNet: 0, wT: 0, wHeld: false, held0: false, held: {}, MW: ['w', 0, 0, 0, 0, 0, 0, 0, 0], ML: ['L', 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    ff: false, ffMine: false, eT: 0, sT: 0, MS: ['S', 0, 0, 0, 0, 0, 0, 0], MK: ['K', 0, 0, 0, 0, 0], MH: ['H', 0, 0, 0], mStars: 0, waitT: 0, waitSaid: false, giveUp: false, helpT: 0,
    trip: null, inv: null, tripTo: '', tripT: 0, frozen: false, pT: 0, pInt: 0, s0: null, ms: null, xT: 0, MX: ['X', 0, 0, 0, 0], last: null, lastUse: false, farT: -1e9, pinT: 0, arrow: null, arrowOn: false, arX: -1e4, arY: -1e4, arA: 1e4, tagK: -1 };   // (0.70.0 phase 6: trip / inv: the coach asked / offered; tripTo: the town he rides to with the host; frozen: the host's My PC menu; s0 / ms: the session's numbers (mine at the start, his last); last: where he was when the link dropped (his Join within a minute puts him back); farT: the far-away hint; arrow: the friend off screen)   // (0.68.0 ff: friendly fire as the host set it (ffMine: my choice as a host); eT / sT: my enemies, my shots last sent; mStars: his stars last seen; waitT: how long I have waited for his help)   // (0.67.0 ids: my cars' ids; lastNet: the car I was in; held: his cars kept out of the street while he drives them)
function myHello() {
    const P = player.P; if (P) COLS.set(P.col.subarray(0, 24));
    COOP.rg = region.id;
    return ['h', PROTO, VERSION, isPolice() ? 'badge' : 'underworld', streetOk(), '', P ? Math.round((P.scale || 1) * 50) : 50, Array.from(COLS), region.id];
}
function coopText() { return link.st === 'ok' ? t.co_with.replace('%s', link.name || t.co_friend) : link.st === 'wait' ? t.co_back.replace('%s', link.waitName || t.co_friend) : link.st ? t.co_wait : t.co_off; }
function coopHost() { hostGame(myHello).then(() => { if (menuState.open) menuRefresh(); }); }
function coopJoin() {
    if (travelWhy()) { toast(t.co_busy, 5000); uiSound('back'); return false; }   // (a mission, a job, the police on him, a shift)
    joinGame(myHello).then(() => { if (menuState.open) menuRefresh(); });
    return true;
}
link.hooks.hello = (h) => {
    if (h.proto !== PROTO || h.ver !== VERSION) return 'ver';
    if (link.host ? isCriminal() && !h.street16 : h.career === 'underworld' && !streetOk()) return 'u16';   // (0.57.0: street life from 16)
    mateOutfit(h.body, h.col); mate.on = true; mate.seen = false; mate.rg = h.rg; mate.name = link.name;
    toast(t.co_joined.replace('%s', link.name || t.co_friend), 5000); uiSound('ok');
    if (!link.host) {                                                 // the guest: his own place kept, then the host's side and town
        saveGame(tod);
        const x = drive.on ? drive.veh.px : player.x, z = drive.on ? drive.veh.pz : player.z;
        COOP.pre = { career: career.id, rg: region.id, x, z, h: player.h, clk: clock.min }; COOP.placed = false; COOP.swapped = false;
        saveOpt.keepPos = true;
        if (h.career !== career.id) { COOP.swapped = true; switchCareer(h.career); try { MyPC.save('career', COOP.pre.career); } catch (e) { } }   // (0.70.1: his game closed mid-session opens his own career again)
        const L = COOP.last; COOP.last = null;                        // (0.70.0: back within a minute of a drop, to the same host in the same town: where he was)
        COOP.lastUse = !!L && performance.now() - L.t < 60000 && L.name === link.name && L.rg === h.rg ? L : null;
    }
    if (!COOP.s0 || (!link.host && !COOP.lastUse)) COOP.s0 = sumNow([0, 0, 0, 0]);   // (0.70.0: the session's numbers from here; back after a drop: the same session)
    COOP.ms = null; COOP.xT = 0;
    if (menuState.open) menuRefresh();
    return '';
};
link.hooks.me = (m) => mateMsg(m, performance.now());
link.hooks.outfit = (b, col) => mateOutfit(b, col);
link.hooks.region = () => { if (!link.host) COOP.placed = false; };   // (the host took the coach: the guest follows him)
link.hooks.failed = () => { if (menuState.open) menuRefresh(); };   // (My PC shows its own errors; a cancel shows nothing)
link.hooks.closed = (why, was) => {
    coopPausedOff(); if (COOP.trip) game.money += COOP.trip.price; COOP.trip = null; COOP.inv = null; COOP.tripTo = ''; tetherOff(); arrowShow(false);   // (0.70.0)   // (0.70.1: the host's fare kept aside back to him)
    if (why === 'wait') { coopApart(); foesOff(); mateT.on = false; mateT.dmg = 0; teamOff(); mateOff(); tagShow(false); toast(t.co_back.replace('%s', link.waitName || t.co_friend), 8000); if (menuState.open) menuRefresh(); return; }   // (the host: his room open a minute for the friend who dropped)
    if (why === 'gone') toast(t.co_left.replace('%s', link.waitName || t.co_friend), 5000);
    if (COOP.pre && why === 'closed') { const x = drive.on ? drive.veh.px : player.x, z = drive.on ? drive.veh.pz : player.z; COOP.last = { name: link.name, rg: region.id, x, z, h: player.h, t: performance.now() }; }   // (the guest's link dropped: his Join within a minute brings him back here)
    sumShow(why === 'closed' && !!COOP.pre);
    coopApart(); foesOff(); mateT.on = false; mateT.dmg = 0; COOP.ff = false; COOP.mStars = 0;   // (0.68.0)
    teamOff(); story.lock = false;                                    // (0.69.0: his call and mission copies gone, my own story mine again)
    mateOff(); tagShow(false);
    const name = link.name || t.co_friend;
    if (why === 'ver') toast(t.co_ver, 7000); else if (why === 'u16') toast(t.co_u16, 7000); else if (why === 'closed' && COOP.pre) toast(t.co_lost.replace('%s', name), 9000); else if (was) toast(t.co_left.replace('%s', name), 5000);
    const P = COOP.pre; COOP.pre = null; COOP.placed = true;
    if (P && COOP.wHeld) { COOP.wHeld = false; weather.held = COOP.held0; setClock(P.clk); todNow = todOf(clock.min); tod = Math.round(todNow); }   // (0.67.0: his own sky and clock back)
    if (P) {                                                          // the guest goes back to his own game and place
        if (COOP.swapped) { switchCareer(P.career); saveOpt.keepPos = false; }   // (its save still holds his own place)
        else {
            saveOpt.keepPos = false; seq.on = false; if (drive.on) leaveCar();
            const put = () => { placePlayer(P.x, P.z, P.h); camMode = 5; hudText(); saveGame(tod); };
            if (P.rg !== region.id && regionOf(P.rg)) switchRegion(P.rg, false, 0).then(put); else put();
        }
    }
    if (menuState.open) menuRefresh();
};
// every frame (frame()): my body to him, 15 times a second; my town and my outfit when they change
function coopTick() {
    const now = performance.now(); if (now - link.sentT < 66) return;
    if (now - COOP.xT > 10000 && COOP.s0) { COOP.xT = now; coopSend(sumOut()); }   // (0.70.0: my session's numbers, for his summary)
    if (COOP.trip) tripStep(now);
    const P = player.P, vis = !!P && P.on && !room.on && Number.isFinite(P.rx) && Number.isFinite(P.y) && Number.isFinite(P.rz);
    MEB[5] = vis ? clipName(P.clip) : '';
    if (vis) {
        MEB[1] = P.rx; MEB[2] = P.y; MEB[3] = P.rz; MEB[4] = P.rh || 0; MEB[6] = Math.min(1e4, P.frame || 0);
        const two = !!P.clip2 && P.w2 > 0; MEB[7] = two ? clipName(P.clip2) : ''; MEB[8] = two ? Math.min(1e4, P.frame2 || 0) : 0; MEB[9] = two ? Math.max(0, Math.min(1, P.w2)) : 0;
        MEB[10] = Math.max(-4, Math.min(4, P.lean || 0)); MEB[11] = drive.on || seq.on ? 0 : arms.cur | 0; MEB[12] = player.aimK > 0.5 ? 1 : 0; MEB[13] = Math.max(0, Math.min(1000, player.hp || 0));
    }
    if (drive.on && !drive.net) drive.net = (link.host ? 1 : 2) + 2 * ++COOP.ids;   // (0.67.0: every car I am in has an id: the host's odd, the guest's even)
    if (drive.on && vis) {
        const v = drive.veh, c = drive.paint; carOrigin(MEO);
        MECAR[0] = drive.net; MECAR[1] = drive.si + 100 * (drive.mdl | 0); MECAR[2] = MEO[0]; MECAR[3] = MEO[1]; MECAR[4] = MEO[2];
        if (v.bike) { const h = v.yaw() / 2; MECAR[5] = 0; MECAR[6] = Math.sin(h); MECAR[7] = 0; MECAR[8] = Math.cos(h); }   // (a two-wheeler: its heading only)
        else { MECAR[5] = v.qx; MECAR[6] = v.qy; MECAR[7] = v.qz; MECAR[8] = v.qw; }
        MECAR[9] = v.vx; MECAR[10] = v.vy; MECAR[11] = v.vz; MECAR[12] = c ? c[0] : 0.5; MECAR[13] = c ? c[1] : 0.5; MECAR[14] = c ? c[2] : 0.5;
        MECAR[15] = drive.seat | 0; MECAR[16] = (drive.patrol ? 1 : 0) | (drive.siren ? 2 : 0); MECAR[17] = v.fwdSpeed; MEB[14] = MECAR;
    } else MEB[14] = 0;
    MEB[15] = Math.max(0, Math.min(5, heat.level | 0)); MEB[16] = game.over && !respawned ? (game.over === 'dead' ? 1 : 2) : 0;   // (0.68.0 my stars, my fate)
    sendMe(now, MEB);
    if (mateT.dmg > 0) { const H = COOP.MH; H[1] = Math.round(mateT.dmg * 10) / 10; H[2] = mateT.fx; H[3] = mateT.fz; mateT.dmg = 0; coopSend(H); }   // (0.68.0 what my enemies did to him)
    if (now - COOP.eT > 100 && mate.seen && link.them && link.them.rg === region.id) { COOP.eT = now; const E = foesOut(mate.x, mate.z); if (E) coopSend(E); }
    if (COOP.lastNet && !drive.on && !seq.on) leftSend(COOP.lastNet);   // (0.67.0: out of a car: where it stands, for his copy of it)
    COOP.lastNet = drive.on ? drive.net : 0;
    if (link.host && now - COOP.wT > 2000) {                          // (0.67.0: my clock and sky, for his: the host's world counts)
        COOP.wT = now; const W = COOP.MW;
        W[1] = Math.floor(clock.min) % 1440; W[2] = weather.kind; W[3] = weather.want; W[4] = weather.wantC; W[5] = weather.wantF; W[6] = weather.wantW; W[7] = weather.dirA || 0; W[8] = COOP.ffMine ? 1 : 0; COOP.ff = COOP.ffMine;
        coopSend(W);
    }
    if (link.host) {                                                  // (0.69.0 careers together: my call and my mission, for his copies; his share when a mission fails)
        if (team.on && !story.cur && !story.done) { teamPay(3, 0, 0, 0, -1, -1); teamMission(false); }
        teamMission(!!story.cur);
        teamHost(now, story.cur ? story.data.missions.indexOf(story.cur) : -1, mission.tx, mission.tz, mission.target);
    }
    if (COOP.rg !== region.id && !travelBusy) { COOP.rg = region.id; coopSend(['r', region.id]); }
    if (P) { const C = P.col; let d = false; for (let i = 0; i < 24; i++) if (C[i] !== COLS[i]) { COLS[i] = C[i]; d = true; } if (d) coopSend(['o', Math.round((P.scale || 1) * 50), Array.from(COLS)]); }
}
// (0.67.0) the car I just left, for his device: a car of mine left in the street (src/sim/wreck.js leftCar keeps its id). Not when
// he is still in it: his device has it then
function leftSend(net) {
    if (mate.car && mate.net === net) return;
    const L = world.cars ? world.cars.left : null; if (!L) return;
    for (let i = 0; i < L.length; i++) {
        const c = L[i]; if (c.net !== net || c.wreck || c.coop) continue;
        const M = COOP.ML, p = c.c; M[1] = net; M[2] = c.si + 100 * (c.mdl | 0); M[3] = c.x; M[4] = c.y; M[5] = c.z; M[6] = c.h;
        M[7] = p ? p[0] : 0.5; M[8] = p ? p[1] : 0.5; M[9] = p ? p[2] : 0.5; M[10] = c.patrol ? 1 : 0; coopSend(M); return;
    }
}
// a car he left: the one I kept (held) while he drove it, else a new one; marked coop (his, not one of mine: src/ui/play.js, myPatrol)
link.hooks.left = (m) => {
    const L = world.cars ? world.cars.left : null; if (!L || !mate.on || !link.them || link.them.rg !== region.id) return;
    const net = m[1] | 0;
    for (let i = 0; i < L.length; i++) if (L[i].net === net) return;
    let c = COOP.held[net];
    if (c) delete COOP.held[net];
    else {
        const si = (m[2] | 0) % 100, st = SI_NAMES[si] || 'hatch', pat = (m[10] | 0) === 1;
        c = standing({ style: st, si, kvx: 0, kvz: 0, kw: 0, x: 0, y: 0, z: 0, h: 0, c: [m[7], m[8], m[9]], lights: pat ? 2 : 0, lean: isBike(si) ? -0.13 : 0, hp: 100, dk: 0, wreck: false, fireT: 0,
            patrol: pat, mdl: ((m[2] | 0) / 100) | 0, own: 0, up: 0, trk: 0, tesla: st === 'tesla', net, coop: true });
    }
    c.x = m[3]; c.y = m[4]; c.z = m[5]; c.h = m[6];
    L.push(c);
};
// his clock and sky on the guest's device (the host's world counts): the weather held to his, the clock set when 2 minutes off
link.hooks.world = (m) => {
    if (!COOP.pre) return;
    if (!COOP.wHeld) { COOP.wHeld = true; COOP.held0 = weather.held; }
    weather.held = true;
    const k = m[2] | 0;
    if (weather.kind !== k || weather.want !== m[3] || weather.wantC !== m[4] || weather.wantF !== m[5] || weather.wantW !== m[6]) {
        weather.kind = k; weather.want = m[3]; weather.wantC = m[4]; weather.wantF = m[5]; weather.wantW = m[6]; weather.ver++;
    }
    weather.dirA = m[7]; COOP.ff = m[8] === 1;                         // (0.68.0 friendly fire: the host's setting)
    const d = ((m[1] - clock.min) % 1440 + 2160) % 1440 - 720;
    if (Math.abs(d) > 2) { setClock(clock.min + d); todNow = todOf(clock.min); tod = Math.round(todNow); clkPrev = clock.min; }
};
// (0.68.0, docs/MULTIPLAYER_PLAN.md phase 4) fighting together. Each device runs its own enemies; his are drawn here from his
// messages (src/net/foes.js) and mine on his device. My shots are seen there ('S'); a hit on one of his goes to his device ('K'),
// which hurts it; my enemies go for him too, and what they do to him goes to his device ('H'). Him: no target unless the host
// turned friendly fire on (off by default)
function mateHere() { return mate.on && mate.seen && !!link.them && link.them.rg === region.id && performance.now() - mate.t < 3000; }
hooks.shot = (gx, gy, gz, tx, ty, tz, w) => {
    const now = performance.now(); if (link.st !== 'ok' || !mateHere() || now - COOP.sT < 40) return;
    COOP.sT = now; const S = COOP.MS; S[1] = gx; S[2] = gy; S[3] = gz; S[4] = tx; S[5] = ty; S[6] = tz; S[7] = w | 0; coopSend(S);
};
link.hooks.shot = (m) => {                                            // his shot: the flash, the sound by how far, sparks where it went
    if (!mateHere()) return;
    const W = WEAPONS[m[7] | 0] || WEAPONS[2], ex = player.on ? player.x : eye[0], ez = player.on ? player.z : eye[2];
    const dx = m[4] - m[1], dz = m[6] - m[3], d = Math.hypot(dx, dz) || 1;
    spawnFx(0, m[1] + dx / d * 0.15, m[2], m[3] + dz / d * 0.15, 0, 0, 0, 0.06, 0.22, 0.32, 2.4, 1.7, 0.7, 0);
    const att = 1 - Math.min(1, Math.hypot(m[1] - ex, m[3] - ez) / 120);
    if (att > 0.05) gunshot((W.loud || 1) * att, W.id === 'smg' || W.id === 'rifle', W.pitch || 1, W.id === 'shotgun' || W.id === 'rifle' ? W.id : '');
    for (let q = 0; q < 2; q++) spawnFx(0, m[4], m[5], m[6], (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.2, 0.04, 0.02, 1.8, 1.4, 0.8, 9);
    alarm(m[1], m[3], 40);
};
hooks.ghostHit = (P, dmg, fx0, fz0, shot, burn) => {                  // (src/sim/combat.js hurt) one drawn from his messages
    if (link.st !== 'ok' || dmg <= 0) return;
    if (P.ghost === -1 && (!COOP.ff || mate.fate)) return;            // (him: only with friendly fire on, never once he is down)
    if (arms.blood && !burn) for (let k = 0; k < (shot ? 6 : 3); k++) spawnFx(1, P.rx, P.y + 1.2 + Math.random() * 0.3, P.rz, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 0.5, 0.08, 0.16, 0.45, 0.05, 0.04, 8);
    if (P.ghost === -1) { mateT.dmg = Math.min(500, mateT.dmg + dmg); mateT.fx = fx0; mateT.fz = fz0; return; }
    const K = COOP.MK; K[1] = P.ghost; K[2] = Math.min(500, Math.round(dmg * 10) / 10); K[3] = fx0; K[4] = fz0; K[5] = shot ? 1 : 0; coopSend(K);
};
link.hooks.foes = (m) => { if (mateHere()) foesMsg(m, performance.now(), player.on ? player.x : eye[0], player.on ? player.z : eye[2]); };
link.hooks.hit = (m) => {                                             // his hit on one of my enemies: my device hurts it (his kill, not mine)
    const A = mateFoe(m[1] | 0); if (!A || !mateHere()) return;
    arms.byMate = true; try { hurt(A.P, m[2], m[3], m[4], m[5] === 1); } finally { arms.byMate = false; }
};
link.hooks.hurt = (m) => { if (mateHere() && !game.over && (player.on || drive.on)) hurtPlayer(m[1], m[2], m[3]); };
// (0.68.0) the team's wanted level: the host's counts. The guest takes the host's stars (and loses them with him); the host takes
// the guest's when they go up (a crime the guest did)
function coopStars() {
    const s = mate.stars | 0;
    if (link.host) { if (s > COOP.mStars && s > heat.level) teamLevel(s, mate.x, mate.z); }
    else if (s > heat.level) teamLevel(s, mate.x, mate.z);
    else if (COOP.mStars > 0 && s === 0 && heat.level > 0 && !game.over) loseHeat();
    COOP.mStars = s;
}
// (0.68.0) down or arrested with the friend near and in play: no hospital / station yet; he can help me up or free me (30 s),
// Back / B gives up
function coopWait(dt) {
    if (COOP.giveUp || game.spar || !mateHere() || mate.fate !== 0 || !mate.P || !mate.P.on) return false;
    COOP.waitT += dt; if (COOP.waitT > 30) return false;
    if (!COOP.waitSaid && game.overT > 1) { COOP.waitSaid = true; toast((game.over === 'dead' ? t.co_waitUp : t.co_waitFree).replace('%s', link.name || t.co_friend), 31000); }
    return true;
}
function coopHelpKind() {
    if (!mateHere() || !mate.fate || mate.car || !mate.P || !mate.P.on || game.over || !player.on || camMode !== 5 || seq.on || room.on || menuState.open) return 0;
    return Math.hypot(mate.x - player.x, mate.z - player.z) < 2.2 ? mate.fate : 0;
}
function coopHelp() {
    const k = coopHelpKind(), now = performance.now(); if (!k || now - COOP.helpT < 1500) return false;
    COOP.helpT = now; coopSend(['U', k]); promptK = '#';
    toast((k === 1 ? t.co_upDone : t.co_freeDone).replace('%s', link.name || t.co_friend), 4000); uiSound('ok');
    return true;
}
link.hooks.help = (k) => {                                            // he helped me: back on my feet where I am (no hospital, no bail)
    if (!game.over || respawned || !mateHere() || (k === 1) !== (game.over === 'dead')) return;
    const busted = game.over === 'busted';
    game.over = ''; game.wait = false; game.overT = 0; game.cardT = 0; COOP.waitT = 0; COOP.waitSaid = false; COOP.giveUp = false;
    player.dead = false; player.act = null; player.hurtT = 0; player.hp = Math.max(player.hp, CS.hp * 0.35); AR.me = 0; fire.playerBurn = 0;
    if (player.P) { player.P.clip = clipOf('idle'); player.P.frame = 0; player.P.w2 = 0; }
    if (busted) for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.arrest) A.arrestT = -4; }   // (a few seconds to get away)
    toast((busted ? t.co_freed : t.co_upped).replace('%s', link.name || t.co_friend), 4000); uiSound('ok'); hudText();
};
// (0.69.0, docs/MULTIPLAYER_PLAN.md phase 5) careers together: src/net/career.js; the world's side of it here
link.hooks.call = (m) => { if (mateHere()) teamCall(m); };
link.hooks.accept = () => { if (mateHere()) teamAccept(); };
link.hooks.order = (m) => { if (mateHere()) teamOrder(m); };
link.hooks.reply = (m) => teamReply(m);
link.hooks.pay = (m) => teamPayIn(m);
link.hooks.story = (m) => teamStory(m);
link.hooks.offer = (m) => teamOffer(m);
link.hooks.answer = (m) => teamAnswer(m);
link.hooks.given = (m) => teamGiven(m);
link.hooks.line = (i) => teamLine(i);
link.hooks.ping = (x, z) => teamPing(x, z);
// ---------------------------------------------------------------- (0.70.0, docs/MULTIPLAYER_PLAN.md phase 6) travel, pauses, the
// session's numbers, the friend off screen or far away. The coach: only the host buys the ticket; the guest is asked to come along
// (his own fare) and both load the town on their own devices, or he says no and leaves the game. My PC's menu: the friend's body
// stands still on the other screen (no target), and the host's menu holds the guest's world too. The game's own menus and the
// city map do not stop the world while two play (one world for both): only his input waits (GATE)
function coopRun() { return link.st === 'ok'; }
function coopIdle() { return link.st === 'ok' && (menuState.open || bigmap.open || (wheel.open && wheel.mode === 'menu')); }
function coopFrozen() { if (!COOP.frozen) return false; if (link.st !== 'ok' || performance.now() - COOP.pT > 3500) { COOP.frozen = false; return false; } return true; }   // (the host's heartbeat stopped: not held for good)
const MP1 = ['p', 1], MP0 = ['p', 0];
function coopPause(on) {                                              // (onPause / onResume: My PC's menu over my game)
    if (COOP.pInt) { clearInterval(COOP.pInt); COOP.pInt = 0; }
    if (link.st !== 'ok') return;
    coopSend(on ? MP1 : MP0);
    if (on) COOP.pInt = setInterval(() => { if (link.st === 'ok') coopSend(MP1); else { clearInterval(COOP.pInt); COOP.pInt = 0; } }, 1000);   // (a peer silent 5 s is closed)
}
function coopPausedOff() { mate.paused = false; COOP.frozen = false; if (COOP.pInt) { clearInterval(COOP.pInt); COOP.pInt = 0; } }
link.hooks.paused = (on) => {
    const was = mate.paused; mate.paused = on; if (on) mate.t = performance.now();   // (his body stays drawn while his messages wait)
    if (!link.host) { COOP.frozen = on; COOP.pT = performance.now(); if (on && !was) toast(t.co_hPaused.replace('%s', link.name || t.co_friend), 4000); }
    else if (on !== was) toast((on ? t.co_gPaused : t.co_gBack).replace('%s', link.name || t.co_friend), 3000);
};
// the numbers of the session: money, police XP, arrests, kills; mine now minus mine at the start; his from his last 'X'
function sumNow(o) { o[0] = game.money; o[1] = isPolice() ? career.xp : 0; o[2] = career.st.arr; o[3] = game.kills; return o; }
const SUMN = [0, 0, 0, 0];
function sumOut() { const a = COOP.s0, n = sumNow(SUMN), X = COOP.MX; for (let i = 0; i < 4; i++) X[i + 1] = a ? (i < 2 ? n[i] - a[i] : Math.max(0, n[i] - a[i])) : 0; return X; }
link.hooks.sum = (m) => { COOP.ms = [m[1], m[2], m[3], m[4]]; };
function sumText(v) {
    let s = (v[0] >= 0 ? '+' : '') + v[0] + ' DH';
    if (v[1]) s += '  ·  +' + v[1] + ' XP';
    if (v[2]) s += '  ·  ' + t.co_sumArr.replace('%d', v[2]);
    if (v[3]) s += '  ·  ' + t.co_sumKill.replace('%d', v[3]);
    return s;
}
function sumShow(keep) {                                              // (leaving: a banner with both; a guest who dropped keeps his start for his Join)
    if (!COOP.s0) return;
    const X = sumOut(), me = [X[1], X[2], X[3], X[4]], his = COOP.ms, name = link.name || t.co_friend;
    if (!keep) COOP.s0 = null;
    mission.bannerHead = t.co_sumHead.replace('%s', name); mission.banner = t.co_you + ': ' + sumText(me);
    mission.bannerSub = his ? name + ': ' + sumText(his) : ''; mission.bannerT = 8; mission.bannerKind = 'jobpass';
}
// far apart in one town (over 2 km): said once every 3 minutes, and the GPS to him while nothing else is on it
function tetherOff() { if (nav.on && nav.id === 'tether') navClear(); }
function tetherStep(now) {
    if (!mateHere() || !mate.P || !mate.P.on) return;
    const mx = player.on ? player.x : drive.on ? drive.veh.px : eye[0], mz = player.on ? player.z : drive.on ? drive.veh.pz : eye[2], d = Math.hypot(mate.x - mx, mate.z - mz);   // (no array a frame)
    if (d > 2000 && now - COOP.farT > 180000) { COOP.farT = now; toast(t.co_far.replace('%s', link.name || t.co_friend).replace('%d', (d / 1000).toFixed(1)), 5000); if (!nav.on) { navSet('pin', 'tether', link.name || t.co_friend, mate.x, mate.z); COOP.pinT = now; } }
    else if (nav.on && nav.id === 'tether') { if (d < 150) navClear(); else if (now - COOP.pinT > 3000) { COOP.pinT = now; navSet('pin', 'tether', link.name || t.co_friend, mate.x, mate.z); } }
}
// the coach (src/sim/shops.js 'bus' -> travelTo): the host asks, the guest answers
link.hooks.trip = (m) => {
    if (m[1] === '') { if (COOP.inv) { COOP.inv = null; toast(t.co_tGone.replace('%s', link.name || t.co_friend), 6000); coopLeave('left'); } return; }   // (he went on without an answer)
    if (m[4] === 1) { const I = COOP.inv; if (I && I.ans && I.id === m[1]) tripRide(I); return; }   // (0.70.1: the host's go: now both ride)
    if (m[4] === 2) { if (COOP.inv) { COOP.inv = null; toast(t.co_tCancel.replace('%s', link.name || t.co_friend), 6000); uiSound('back'); if (menuState.open) menuRefresh(); } return; }   // (he can not go after all)
    if (!regionOf(m[1]) || m[1] === region.id) return;
    COOP.inv = { id: m[1], min: m[2] | 0, price: m[3] | 0, t: performance.now(), ans: 0 };
    const calm = menuState.open || (player.on && !drive.on && !heat.level && !game.over && !seq.on && !cine.on && !player.dead && !story.cur);   // (0.70.1: never a menu over his drive or his fight)
    toast(t.co_tInv.replace('%s', link.name || t.co_friend).replace('%t', nameOf(m[1], (info && info.lang) || 'en')) + (calm ? '' : '. ' + t.co_tMenu), 9000); uiSound('ok');
    if (calm) menuGo('cooptrip');
};
function coopTripAns(yes) {
    const I = COOP.inv; if (!I || I.ans || link.st !== 'ok') return;
    if (yes && I.price > game.money) { COOP.inv = null; coopSend(['t', 2]); toast(t.co_tPoorMe.replace('%d', I.price), 6000); uiSound('back'); openMenu(false); return; }
    coopSend(['t', yes ? 1 : 0]); openMenu(false);
    if (!yes) { COOP.inv = null; coopLeave('left'); return; }
    I.ans = 1; I.t = performance.now(); toast(t.co_tWait.replace('%s', link.name || t.co_friend), 5000);   // (0.70.1: he pays and rides on the host's go)
}
function tripRide(I) {
    COOP.inv = null;
    if (I.price > game.money || travelBusy) { toast(t.co_tPoorMe.replace('%d', I.price), 6000); uiSound('back'); coopLeave('left'); return; }   // (he spent it meanwhile: the host goes, he stays on his own)
    why('bus', I.id); game.money -= I.price; endActivities(); COOP.tripTo = I.id; COOP.tripT = performance.now(); COOP.placed = true;
    switchRegion(I.id, true, I.min).then(ok => { if (!ok) { game.money += I.price; COOP.tripTo = ''; } toast((ok ? t.tv_arrive : t.tv_fail).replace('%s', nameOf(I.id, (info && info.lang) || 'en')), 4500); uiSound(ok ? 'ok' : 'back'); });
}
link.hooks.tripAnswer = (a) => {
    const T = COOP.trip; if (!T) return;
    COOP.trip = null; const name = link.name || t.co_friend;
    if (a === 2) { game.money += T.price; toast(t.co_tPoor.replace('%s', name).replace('%d', T.price), 6000); uiSound('back'); return; }   // (not enough money: nobody goes; a gift can help)   // (0.70.1: his fare back)
    toast((a ? t.co_tYes : t.co_tNo).replace('%s', name), 4000);
    tripGo(T, a === 1);
};
function tripStep(now) { const T = COOP.trip; if (T && now - T.t > 30000) { COOP.trip = null; coopSend(['T', '', 0, 0, 0]); tripGo(T, false); } }   // (no answer in 30 s: he goes, the guest leaves)
// (0.70.1) the host sets off after the answer: still free to go (no mission, no stars meanwhile)? else his fare back and, if the
// guest is coming, he is told nobody goes; ask: the guest comes along (he rides on the go)
function tripGo(T, ask) {
    const w = travelBusy ? 'busy' : travelWhy();
    if (w) { game.money += T.price; if (ask) coopSend(['T', T.id, 0, 0, 2]); toast(t['st_' + w] || w, 4000); uiSound('back'); return; }
    if (ask) coopSend(['T', T.id, rideMinutes(region.id, T.id), T.price, 1]);
    travelGo(T.id, T.price);
}
function coopTake() { if (!offerOpen()) return false; offerTake(); promptK = '#'; return true; }
function teamPin(id, name, x, z) { if (id === 'call' || !nav.on || nav.id === id || nav.id === 'ping' || nav.id === 'mate') navSet('pin', id, name, x, z); }
teamInit({
    toast: (s, ms) => toast(s, ms), say: (k) => t[k] || k, name: () => link.name || t.co_friend, sound: (id) => uiSound(id),
    pin: teamPin, unpin: (id) => { if (nav.on && nav.id === id) navClear(); }, pinned: (id) => nav.on && nav.id === id,
    street: (x, z) => copEnv.street(x, z), here: () => mateHere(), near: () => { const m = mePos(); return Math.hypot(mate.x - m[0], mate.z - m[1]); }, me: () => mePos(),
    money: (n, k) => { why(k === 'police' ? 'salary' : k, k === 'police' ? 'police' : ''); game.money = Math.max(0, game.money + n); },
    banner: (head, title, sub) => { mission.banner = title; mission.bannerSub = sub; mission.bannerHead = head; mission.bannerT = 4.5; mission.bannerKind = 'jobpass'; },
    up: () => '   ·   ' + t.msg_rankUp.replace('%r', t.cr_ranks[career.rank]), title: (i) => missionTitle(i) || '', found: (k) => t.fnd[k] || '', weapon: (w) => t.weapons[w] || '',
    backup: (s) => { mission.obj = s ? t.co_backup.replace('%s', link.name || t.co_friend).replace('%m', s) : ''; }, save: () => { if (!game.over && (player.on || drive.on)) saveGame(tod); }
});
// (0.67.0, docs/MULTIPLAYER_PLAN.md phase 3) riding together: both devices have the car; the one at the wheel runs it (its physics),
// the other's copy follows his messages. Nobody at the wheel: the host's. Not a two-wheeler (one seat), not when his messages stop
function sharedCar() { return drive.on && drive.net !== 0 && mate.on && mate.car && mate.net === drive.net && !drive.veh.bike && performance.now() - mate.t < 3000; }
function coopAuth() { return drive.seat === 0 || (mate.seat !== 0 && link.host); }
function coopPuppet(dt) {
    if (!sharedCar() || coopAuth()) return false;
    const v = drive.veh, a = Math.min(0.3, (performance.now() - MT.t) / 1000), k = Math.min(1, dt * 12);
    let qx = MT.qx, qy = MT.qy, qz = MT.qz, qw = MT.qw;
    if (qx * v.qx + qy * v.qy + qz * v.qz + qw * v.qw < 0) { qx = -qx; qy = -qy; qz = -qz; qw = -qw; }
    v.qx += (qx - v.qx) * k; v.qy += (qy - v.qy) * k; v.qz += (qz - v.qz) * k; v.qw += (qw - v.qw) * k;
    const n = Math.hypot(v.qx, v.qy, v.qz, v.qw) || 1; v.qx /= n; v.qy /= n; v.qz /= n; v.qw /= n; v.updateR();
    const R = v.R, cg = drive.dims.cg, cz = v.cgZ || 0;
    const x = MT.ox + MT.vx * a + R[3] * cg + R[6] * cz, y = MT.oy + MT.vy * a + R[4] * cg + R[7] * cz, z = MT.oz + MT.vz * a + R[5] * cg + R[8] * cz;
    if (Math.abs(x - v.px) + Math.abs(z - v.pz) > 8) { v.px = x; v.py = y; v.pz = z; }
    else { v.px += (x - v.px) * k; v.py += (y - v.py) * k; v.pz += (z - v.pz) * k; }
    v.vx = MT.vx; v.vy = MT.vy; v.vz = MT.vz; v.wx = v.wy = v.wz = 0;
    v.fwdSpeed = MT.fwd; v.speed = Math.hypot(MT.vx, MT.vy, MT.vz); drive.kmh = Math.abs(MT.fwd) * 3.6; drive.siren = (MT.flags & 2) !== 0;
    return true;
}
// the car held still (getting out, a cutscene, a seat change), unless it is his to run
function carHold(dt, hb) { if (!coopPuppet(dt)) stepCar(dt, 0, 0, 1, hb); }
enterHooks.canExit = () => {                                          // (out of the friend's car only once it has (nearly) stopped)
    if (!sharedCar() || coopAuth() || Math.abs(drive.veh.fwdSpeed) <= 2) return true;
    toast(t.sd_stopFirst || '', 2000); return false;
};
// the link closed: his cars I kept back in the street where he had them; the ones he left (marked coop) gone
function coopApart() {
    coopCars.length = 0;
    const L = world.cars ? world.cars.left : null;
    if (L) {
        for (let i = L.length - 1; i >= 0; i--) if (L[i].coop && !(drive.on && drive.net === L[i].net)) L.splice(i, 1);
        for (const net in COOP.held) {
            const c = COOP.held[net]; if (c.coop) continue;
            if (mate.car && mate.net === c.net) { c.x = MCAR.x; c.y = MCAR.y; c.z = MCAR.z; c.h = MCAR.h; }
            if (!(drive.on && drive.net === c.net)) L.push(c);
        }
    }
    COOP.held = {}; COOP.lastNet = 0;
}
// every step: the friend eased toward his messages; the guest taken to the host's town and set down beside him once
function coopStep(dt) {
    if (!mate.on) { if (coopCars.length) coopCars.length = 0; if (mateT.on) { mateT.on = false; mateT.dmg = 0; foesOff(); } return; }
    if (room.on) { tagShow(false); arrowShow(false); }
    const now = performance.now();
    mateStep(dt, !!link.them && link.them.rg === region.id, now);
    coopRide(now);
    const here = mateHere(), MP = mate.P;                             // (0.68.0 fighting together)
    foesStep(dt, here, now);
    mateT.on = here && !mate.car && mate.fate === 0 && !mate.paused && !!MP && MP.on;   // (0.70.0: paused in My PC's menu: no target)
    if (mateT.on) { mateT.x = mate.x; mateT.y = mate.y; mateT.z = mate.z; }
    if (MP) { MP.ghost = -1; MP.rider = !(COOP.ff && mateT.on); }
    if (here && !travelBusy && !LOAD.on) coopStars();
    const guest = !link.host && link.st === 'ok';                     // (0.69.0 careers together: the host's calls and missions are the team's)
    if (guest && !cop.team) dropCall();
    cop.team = guest && isPolice(); story.lock = guest; teamStep(dt);
    if (here) tetherStep(now);                                       // (0.70.0: far apart in one town)
    if (COOP.inv && now - COOP.inv.t > 40000) COOP.inv = null;       // (the host gave up at 30 s ('T' '' ends it here); this only clears a lost one; 0.70.1: answered, t is the answer's time)
    if (link.host || COOP.placed || !link.on || !mate.seen || LOAD.on || travelBusy || seq.on || room.on || game.over || cine.on) return;
    const rg = link.them.rg;
    if (COOP.tripTo) { if (rg !== COOP.tripTo && now - COOP.tripT < 90000) return; COOP.tripTo = ''; }   // (0.70.0: on the coach with him: wait until his town is the one we ride to)   // (0.70.1: his load failed: after 90 s, back to where he is)
    if (rg !== region.id) { if (regionOf(rg)) switchRegion(rg, false, 0); else COOP.placed = true; return; }
    const L = COOP.lastUse;                                           // (0.70.0: back after a drop: where he was)
    if (L) { COOP.lastUse = null; if (drive.on) leaveCar(); placePlayer(L.x, L.z, L.h); camMode = 5; hudText(); COOP.placed = true; toast(t.co_rejoined.replace('%s', link.name || t.co_friend), 4000); return; }
    if (!mate.P || !mate.P.on) return;                                // (he is in a room: wait for him outside)
    if (drive.on) leaveCar();
    const off = mate.car ? 3.2 : 1.6;
    placePlayer(mate.tx + off * Math.cos(mate.th), mate.tz - off * Math.sin(mate.th), mate.th); camMode = 5; hudText();
    COOP.placed = true; toast(t.co_near.replace('%s', link.name || t.co_friend), 4000);
}
// (0.67.0) the cars between us: his car to get into (by a free seat), the street copy of it kept back while he drives it, both at
// the wheel (the guest moves over), him drawn in his seat of my car; no slow motion (one clock for both)
const MSEAT = new Float32Array(3);
function coopRide(now) {
    if (focus.on) FOCUS.stopFocus();
    const live = now - mate.t < 3000 && !!link.them && link.them.rg === region.id;
    coopCars.length = 0;
    if (mate.car && live && !isBike(MCAR.si) && seatCount(MCAR.si) > 1 && !(drive.on && drive.net === mate.net)) coopCars.push(MCAR);
    const L = world.cars ? world.cars.left : null;
    if (L && mate.car && mate.net) for (let i = 0; i < L.length; i++) {
        const c = L[i]; if (c.net !== mate.net || c === seq.car) continue;
        L.splice(i, 1); COOP.held[mate.net] = c; break;
    }
    if (!sharedCar()) return;
    const n = seatCount(drive.si);
    if (!link.host && drive.seat === 0 && mate.seat === 0 && !seq.on) {   // (both at the wheel: the guest moves over, else gets out)
        const s = freeSeat(n, 1 | others, 1);
        if (s > 0) { drive.seat = s; hudText(); } else startExit();
    }
    const P = mate.P; if (!P || mate.seat < 0 || mate.seat >= n) return;
    const R = drive.veh.R; carOrigin(RO); seatAt(drive.si, mate.seat, MSEAT);
    const y = mate.seat > 0 ? rideUp(drive.si, mate.seat, 1) : 0;
    P.x = P.rx = RO[0] + R[0] * MSEAT[0] + R[3] * MSEAT[1] + R[6] * MSEAT[2]; P.y = RO[1] + R[1] * MSEAT[0] + R[4] * MSEAT[1] + R[7] * MSEAT[2] + y;
    P.z = P.rz = RO[2] + R[2] * MSEAT[0] + R[5] * MSEAT[1] + R[8] * MSEAT[2]; P.h = P.rh = drive.veh.yaw();
    mate.x = P.x; mate.y = P.y; mate.z = P.z; mate.h = P.h;
}
// (render) his My PC name over his head: a page element, text only (never HTML)
function tagShow(on) { if (COOP.tag && COOP.tagOn !== on) { COOP.tagOn = on; COOP.tag.style.display = on ? '' : 'none'; } }
function mateTag() {
    const P = mate.P;
    if (!P || !P.on || menuState.open || cine.on || CAM.on || !hud) { tagShow(false); arrowShow(false); return; }
    if (!COOP.tag) { COOP.tag = document.createElement('div'); COOP.tag.className = 'mateTag'; hud.appendChild(COOP.tag); COOP.tagOn = true; }
    const tk = link.ver * 2 + (mate.paused ? 1 : 0);                 // (0.70.0: "(paused)" while My PC's menu is over his game)
    if (COOP.tagV !== tk) { COOP.tagV = tk; COOP.tag.textContent = mate.paused ? t.co_pausedTag.replace('%s', link.name || t.co_friend) : link.name || t.co_friend; }
    const x = mate.x, y = mate.y + (mate.car ? 1.6 : 2.1), z = mate.z;
    const cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15];
    const px = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], py = VP[1] * x + VP[5] * y + VP[9] * z + VP[13];
    if (cw < 0.2) { tagShow(false); if (cw < 0) mateArrow(-px, -py); else mateArrow(px, py); return; }   // (0.70.0: behind me: the arrow at the screen's edge)
    const cx = px / cw, cy = py / cw;
    if (cx < -1.1 || cx > 1.1 || cy < -1.1 || cy > 1.1) { tagShow(false); mateArrow(cx, cy); return; }
    tagShow(true); arrowShow(false);
    const W = hud.clientWidth || innerWidth, H = hud.clientHeight || innerHeight, sx = Math.round((cx * 0.5 + 0.5) * W), sy = Math.round((0.5 - cy * 0.5) * H);
    if (Math.abs(sx - COOP.tagX) + Math.abs(sy - COOP.tagY) >= 2) { COOP.tagX = sx; COOP.tagY = sy; COOP.tag.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-100%)'; }
}
// (0.70.0) the friend out of view: an arrow at the screen's edge pointing to him (a page element; moved only when it moves)
function arrowShow(on) { if (COOP.arrow && COOP.arrowOn !== on) { COOP.arrowOn = on; COOP.arrow.style.display = on ? '' : 'none'; } }
function mateArrow(dx, dy) {
    if (!COOP.arrow) { COOP.arrow = document.createElement('div'); COOP.arrow.className = 'mateArrow'; hud.appendChild(COOP.arrow); COOP.arrowOn = true; }
    const W = hud.clientWidth || innerWidth, H = hud.clientHeight || innerHeight, ax = dx * W, ay = -dy * H, m = Math.max(Math.abs(ax) / (W * 0.44), Math.abs(ay) / (H * 0.42)) || 1;
    const sx = Math.round(W * 0.5 + ax / m), sy = Math.round(H * 0.5 + ay / m), a = Math.round(Math.atan2(ay, ax) * 57.3);
    arrowShow(true);
    if (Math.abs(sx - COOP.arX) + Math.abs(sy - COOP.arY) >= 2 || a !== COOP.arA) { COOP.arX = sx; COOP.arY = sy; COOP.arA = a; COOP.arrow.style.transform = 'translate(' + sx + 'px,' + sy + 'px) translate(-50%,-50%) rotate(' + a + 'deg)'; }
}
// (0.40.0) the police station's rows (src/sim/shops.js kind 'station'): the shift, the uniforms, his patrol car, his record
function wearUniform(k) { career.uni = k; career.ver++; uniformCheck(); }
// (0.42.0) his unit's uniform over his own clothes (src/sim/uniforms.js), whenever the career or his choice says another
function uniformCheck() { const u = isPolice() ? career.uni : -1; if (u === clo.uni) return; clo.uni = u; clo.ver++; if (player.P) applyOutfit(player.P); }
// (0.46.0, owner: "in police mode I don't have a car; the police should give me a police car, marked on the map") on shift he
// always has one: none (or a wreck) -> a new one outside the nearest station (2 s check); the Dispatch app brings it to the street
// he is on; it is on both maps (blue). Its siren and light bar: a tap of the horn button (L3), held = the horn (as in most games)
function mePos() { return player.on ? [player.x, player.z] : drive.on ? [drive.veh.px, drive.veh.pz] : [eye[0], eye[2]]; }
function myPatrol() { const L = world.cars ? world.cars.left : null; if (L) for (let i = 0; i < L.length; i++) if (L[i].patrol && !L[i].wreck && !L[i].coop) return L[i]; return null; }   // (0.67.0 coop: the friend's, not mine)
function nearStation(x, z) { let b = null, bd = 1e18; for (const S of SHOPS) if (S.kind === 'station') { const d = (S.x - x) * (S.x - x) + (S.z - z) * (S.z - z); if (d < bd) { bd = d; b = S; } } return b; }
function patrolKind() { const k = career.car | 0; return k >= 0 && k < PATROL.length && career.rank >= PATROL[k][2] ? k : 0; }
let patrolT = 0;
function patrolStep(dt) {
    if ((patrolT -= dt) > 0) return; patrolT = 2;
    RANGE[0] = isPolice() ? 900 : ship.on && rcShop.lend ? 1300 : 500;                                 // (0.46.0: the police drone reaches farther: a case follows a car with it)
    LASTS[0] = ship.on && rcShop.lend ? 480 : 240;                 // (0.88.0: out to the ship is a third of a battery)
    if (!isPolice() || !career.shift || !world.cars || room.on || (drive.on && drive.patrol) || myPatrol()) return;
    const m = mePos(), S = nearStation(m[0], m[1]); if (!S) return;
    if (spawnPatrol(S, patrolKind())) toast(t.cr_carAtStation, 6000);
}
const NRP = new Float32Array(4);
function callPatrol() {
    if (!isPolice()) return;
    if (drive.on && drive.patrol) { toast(t.cr_patrolIn, 3000); return; }
    const c = myPatrol(); if (!c && !career.shift) { toast(t.cr_caseShift, 4000); return; }   // (0.53.4: the car he has comes to him off duty too; a new one only on shift)
    const m = mePos(); if (!nearestRoad(m[0], m[1], NRP)) { toast(t.cr_patrolNoRoad, 3500); return; }   // (by him, at the street's side: roadSpot)
    if (c) {                                                          // (0.53.4: that same car, its kind and condition, not a new one)
        if (roadSpot(m[0], m[1])) { c.x = RSPOT[0]; c.z = RSPOT[1]; c.h = RSPOT[2]; } else { c.x = NRP[0]; c.z = NRP[2]; c.h = streetHeading(c.x, c.z); }
        c.y = heightAt(c.x, c.z); c.kvx = c.kvz = c.kw = 0; c.lean = isBike(c.si) ? -0.13 : 0;
    } else if (!spawnPatrol({ x: m[0], z: m[1] }, patrolKind())) return;
    openPhone(false); toast(t.cr_patrolHere, 4000); saveGame(tod, room.on);
}
// (0.53.4) his patrol car as one of his vehicles (the phone's My vehicles): null when he is not an officer or has none
function patrolCar() {
    if (!isPolice()) return null;
    const driving = drive.on && drive.patrol, c = driving ? null : myPatrol(); if (!driving && !c) return null;
    const mdl = driving ? drive.mdl : c.mdl, st = driving ? drive.style : c.style, k = Math.max(0, PATROL.findIndex(P => (P[3] || 0) === (mdl | 0) && P[0] === st));   // (0.57.0: and its style)
    return { name: t['n_pv' + k], hp: Math.max(0, Math.round(driving ? drive.hp : c.hp == null ? 100 : c.hp)), where: patrolInfo(), driving, x: c ? c.x : 0, z: c ? c.z : 0 };
}
function patrolInfo() {
    if (drive.on && drive.patrol) return t.cr_patrolIn;
    const c = myPatrol(); if (!c) return career.shift ? t.cr_patrolNone : t.cr_caseShift;
    const m = mePos(), d = Math.hypot(c.x - m[0], c.z - m[1]);
    return t.cr_patrolAt.replace('%d', d < 100 ? Math.max(1, Math.round(d)) + ' m' : d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km');
}
// the case of the day for the phone (Dispatch, Agenda): its title, running or not, and what he is to do next or why it waits
function caseInfo() {
    if (!isPolice() || !story.data) return null;
    const D = story.data, i = story.cur ? D.missions.indexOf(story.cur) : story.idx, M = D.missions[i];
    if (!M) return { title: t.cr_caseAll, why: t.cr_caseEnd, run: false, open: false, end: true };   // (0.55.2: the five cases done: said plainly, no dead row)
    const run = !!story.cur;
    const why = run ? (mission.obj || '') : !career.shift ? t.cr_caseShift : career.rogue ? t.cr_caseRogue : career.caseDay === career.day ? t.cr_caseTomorrow
        : cop.call && cop.call.kind !== 'case' && cop.call.st > 0 ? t.cr_caseCall : t.cr_caseGo;
    const d = stationDoor();                                          // (0.55.2: the case begins at this station's door, not at the nearest one)
    return { title: missionTitle(i), why, run, open: !run && caseOpen(), n: i + 1, total: D.missions.length, x: d[0], z: d[1] };
}
let hornWas = false, hornT = 0;
function copCar() { return drive.on && (drive.patrol || drive.si === 3); }
function sirenOnHorn() { return btnOf(POLICE, PA.siren) === btnOf(DRIVE, D.horn); }   // (0.46.3: the siren has its own setting; on the horn's button a tap is the siren)
function sirenToggle() { drive.siren = !drive.siren; toast(drive.siren ? t.cr_sirenOn : t.cr_sirenOff, 1800); }
function sirenStep(dt) {
    if (!copCar() || !sirenOnHorn()) { hornWas = false; hornT = 0; return; }
    const hd = camMode === 3 && !menuState.open && !phone.open && !seq.on && down(DRIVE, D.horn);
    if (hd) hornT += dt;
    else { if (hornWas && hornT < 0.3) sirenToggle(); hornT = 0; }
    hornWas = hd;
}
// (0.46.1, owner: "pick me the vehicle for the role I choose; I have no equipment or weapons") each role: its car (the best its
// rank allows) and its kit, issued free with the shift or at the armoury, full ammunition; armour for the armed units
const ROLE_CAR = [0, 0, 0, 4, 0, 2, 1, 1];                            // urban, summer, traffic, motorcycle, tourist: the patrol car; judicial: the pursuit (unmarked) car; anti-gang, intervention: the SUV (0.57.0: the motorcycle unit: the police motorbike)
const KITS = [[2, 1], [2, 1], [2, 1], [2, 1], [2, 1], [2, -1], [2, 5, 3, -1], [2, 6, -1]];   // weapons (-1: body armour)
function roleCar(k) { let c = ROLE_CAR[k < 0 ? 0 : k] | 0; while (c > 0 && career.rank < PATROL[c][2]) c--; return c; }
function giveGear(w) {
    if (w < 0) { player.armour = 100; return; }
    arms.have[w] = true; const W = WEAPONS[w];
    if (W.mag) { arms.mag[w] = W.mag; arms.ammo[w] = Math.max(arms.ammo[w], W.mag * 3); }
}
function issueKit(k) { const K = KITS[k < 0 ? 0 : k]; for (const w of K) giveGear(w); if (!arms.have[arms.cur] || arms.cur === 0) arms.cur = 2; }
function kitText(k) { return KITS[k < 0 ? 0 : k].map(w => w < 0 ? t.n_ga_armour : t['n_ga_' + WEAPONS[w].id]).join(', '); }
// (0.53.2, owner: "the car is spawned inside the station's wall") a free place for a car at the side of the street nearest (x, z):
// all of it on the asphalt, in no building, clear of other vehicles and of him, along the street, not in a junction
const RSPOT = [0, 0, 0], RSL = [];
function spotClear(x, z, h) {
    const s = Math.sin(h), c = Math.cos(h), y = heightAt(x, z) + 1;
    for (let a = -2.5; a <= 2.6; a += 2.5) for (let b = -1; b <= 1; b += 2) { const px = x + s * a + c * b, pz = z + c * a - s * b; if (!onStreet(px, pz, 0) || insideBuilding(px, y, pz)) return false; }
    if (inPlaza(x, z) || (player.on && Math.hypot(player.x - x, player.z - z) < 4)) return false;
    for (const L of [world.cars.left, world.cars.parked, world.cars.moving, world.cars.police]) for (let i = 0; i < L.length; i++) { const q = L[i]; if (!q.patrol && Math.hypot(q.x - x, q.z - z) < (HALF_L[q.si] || 2.2) + 3.4) return false; }
    return !(drive.on && Math.hypot(drive.veh.px - x, drive.veh.pz - z) < 7);
}
function roadSpot(x, z) {
    const R = roadsNear(x, z, RSL); let best = 120;
    for (const r of R) {
        if (r.lane || r.steps || r.ra || r.x0 > x + 120 || r.x1 < x - 120 || r.z0 > z + 120 || r.z1 < z - 120) continue;
        const p = r.p, n = p.length, off = Math.max(0, r.hw - 1.3);
        for (let i = 3; i < n; i += 3) {
            const ax = p[i - 3], az = p[i - 1], dx = p[i] - ax, dz = p[i + 2] - az, l = Math.hypot(dx, dz); if (l < 0.5) continue;
            const h = Math.atan2(dx, dz);
            for (let d = 0; d <= l; d += 2) for (let side = 0; side < (r.one ? 1 : 2); side++) {       // (its own side of the street: the right one)
                const hh = side ? h + Math.PI : h, cx = ax + dx * d / l - Math.cos(hh) * off, cz = az + dz * d / l + Math.sin(hh) * off;
                const end = Math.min(Math.hypot(cx - p[0], cz - p[2]), Math.hypot(cx - p[n - 3], cz - p[n - 1])), q = Math.hypot(cx - x, cz - z) + (end < 12 ? 15 : 0);
                if (q < best && spotClear(cx, cz, hh)) { best = q; RSPOT[0] = cx; RSPOT[1] = cz; RSPOT[2] = hh; }
            }
        }
    }
    return best < 120;
}
function spawnPatrol(S, k) {
    const L = world.cars.left;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].patrol && !L[i].coop && !(drive.on && drive.veh === L[i])) L.splice(i, 1);   // (one patrol car of his at a time)
    const P = PATROL[k], st = P[0], si = world.cars.styles.indexOf(st); if (si < 0) return false;
    const x0 = S.px || S.x, z0 = S.pz || S.z; let x, z, h;
    if (roadSpot(x0, z0)) { x = RSPOT[0]; z = RSPOT[1]; h = RSPOT[2]; }
    else if (nearestRoad(x0, z0, NRP)) { x = NRP[0]; z = NRP[2]; h = streetHeading(x, z); }   // (nothing free: the middle of the nearest street, never a wall)
    else return false;
    L.push(standing({ style: st, si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), z, h, c: P[1] || PAINTS[0], lights: 2, lean: isBike(si) ? -0.13 : 0, hp: 100, dk: 0, wreck: false, fireT: 0, patrol: true, mdl: P[3] || 0 }));   // (0.44.0: the Sûreté's livery, the owner's models)
    return true;
}
shopEnv.station = (S, id) => {
    const rk = () => t.cr_ranks[career.rank];
    if (id === 'shift') { if (!startShift()) return ''; if (career.uni < 0) wearUniform(0); issueKit(career.uni); saveGame(tod); toast(t.msg_shiftOn + '  ·  ' + kitText(career.uni), 4000); return ''; }   // (0.46.1: the role's kit with the shift)
    if (id === 'shiftEnd') {
        const r = endShift(); if (!r) return 'noShift';
        if (r.pay > 0) { why('salary', 'police'); game.money += r.pay; }
        toast(t.msg_shiftOff.replace('%d', r.pay).replace('%x', r.xp) + (r.up ? '   ·   ' + t.msg_rankUp.replace('%r', rk()) : ''), 4500);
        saveGame(tod); return '';
    }
    if (id === 'kit') { issueKit(career.uni); saveGame(tod); return 'kitOn'; }
    if (id[0] === 'g' && id[1] === 'a') { const g = GEAR[id.slice(3)]; if (career.rank < g[1]) return 'rankLow'; giveGear(g[0]); saveGame(tod); return 'gearOn'; }
    if (id === 'civ') { wearUniform(-1); saveGame(tod); return 'uniOn'; }
    if (id[0] === 'u') {                                              // (0.46.1) a role: its uniform, its vehicle, its kit
        const k = +id[3]; if (career.rank < UNITS[k][8]) return 'rankLow';
        wearUniform(k); career.car = roleCar(k); issueKit(k);
        const c = myPatrol(); if (career.shift && (!c || c.mdl !== PATROL[career.car][3] || c.style !== PATROL[career.car][0])) spawnPatrol(S, career.car);
        toast(t.msg_roleOn.replace('%r', t['n_uni' + k]).replace('%c', t['n_pv' + career.car]).replace('%k', kitText(k)), 5000);
        saveGame(tod); return '';
    }
    if (id[0] === 'p' && id[1] === 'v') { const k = +id[2]; if (career.rank < PATROL[k][2]) return 'rankLow'; career.car = k; spawnPatrol(S, k); openMenu(false); if (room.on) leaveClub(); saveGame(tod, room.on); return 'pvOut'; }
    if (id === 'stats') { const s = career.st; toast(t.cr_stats.replace('%a', s.arr).replace('%s', s.stops).replace('%c', s.calls).replace('%p', s.purs).replace('%f', s.fail).replace('%w', s.shifts), 5000); return ''; }
    return '';
};
shopEnv.job = (S, id, variant) => {
    if (id[0] === 's' && id[1] === 'p') {
        const i = +id[2];
        if (jobs.kind === 'spy' && spy.m === i) { cancelJob(); spyDrop(); return 'cancelled'; }
        if (story.cur || jobs.kind) return 'busy';
        if (!rcOwned(SPY[i].kind)) return 'needDrone';
        if (!startSpy(i, S)) return 'busy';
        openMenu(false); if (room.on) leaveClub(); return 'spyGo';
    }
    if (id === 'sell') { if (wantedMatch() < 0) return 'notWanted'; const r = sellCar({ placeOut: (x, z, h) => { placePlayer(x, z, h); camMode = 5; hudText(); } }); saveGame(tod); openMenu(false); return r; }
    if (story.cur || jobs.kind) return 'busy';
    if (id === 'fight') { if (!startFight(S, todNow > 1.5, t, info && info.lang === 'ar')) return 'busy'; openMenu(false); return 'fightGo'; }
    if (id === 'courier') { if (!startCourier(S, variant)) return 'busy'; openMenu(false); if (room.on) leaveClub(); return 'courierGo'; }
    if (!drive.on) return 'needCar';
    if (!startRace(S)) return 'busy';
    openMenu(false); return 'raceGo';
};
function jobEnded() {
    const m = jobs.msg; jobs.msg = '';
    if (m === 'ringWin' || m === 'ringChamp' || m === 'ringKO') {                  // the fight club: a winner (the purse) or knocked out
        mission.banner = t[m]; mission.bannerSub = m === 'ringKO' ? t.ringKOsub : '+' + jobs.msgPay + ' DH  ·  ' + (jobs.foeName || t.fighters[jobs.tier]);
        mission.bannerHead = jobs.venue ? shopNameOf(jobs.venue) : t.sh_ring; mission.bannerT = 5; mission.bannerKind = m === 'ringKO' ? 'jobfail' : 'jobpass'; MyPC.announce(mission.banner);
    }
    else if (m.startsWith('medal')) { mission.banner = jobs.msgPlace ? t.rc_places[jobs.msgPlace - 1] : t['medal' + m[5]]; mission.bannerSub = '+' + jobs.msgPay + ' DH  ·  ' + fmtTime(jobs.msgT); mission.bannerHead = jobs.raceId ? t['sh_' + jobs.raceId] : ''; mission.bannerT = 5; mission.bannerKind = 'jobpass'; MyPC.announce(mission.banner); }
    else if (jobs.msgApp) { toast((t['msg_' + m] || m).replace('%d', jobs.msgPay).replace('%s', '★★★★★'.slice(0, jobs.msgStars || 0)), 4500); jobs.msgApp = ''; }   // (0.12.0 a gig: the pay, the client's stars)
    else toast((t['msg_' + m] || m).replace('%d', jobs.msgPay).replace('%t', fmtTime(jobs.msgT || 0)), 4000);
    if (jobs.msgPay) { saveGame(tod); if (MyPC.submitScore) MyPC.submitScore(game.rep); }
}
function goodValue(id) {
    const S = shops.near; if (!S) return '';
    const st = goodState(S, id);
    if (S.kind === 'station') {                                       // (0.40.0) the police station
        if (st === 'rankLow') return t.st_rankAt.replace('%r', t.cr_ranks[stationRank(id)]);   // (0.46.1: was the patrol cars' rank for every row: a uniform above his rank threw, the menu stopped)
        if (st === 'open') return '›';
        if (st === 'take' || st === 'issue') return t.st_issue;
        if (st === 'pay') { const p = Math.round(career.shiftMin / 60 * [60, 85, 115, 150, 200][career.rank]), m = Math.floor(career.shiftMin); return t.st_onDuty.replace('%t', Math.floor(m / 60) + ' h ' + (m % 60 < 10 ? '0' : '') + m % 60).replace('%d', p); }   // (0.48.0 the Shift row's line)
        if (st === 'info') return t.cr_ranks[career.rank] + '  ·  ' + career.xp + (career.rank < RANK_XP.length - 1 ? ' / ' + RANK_XP[career.rank + 1] : '') + ' XP';
        return st === 'start' ? t.st_offDuty : st === 'worn' ? t.st_worn : st === 'wear' ? t.st_wear : st === 'takeCar' ? t.st_takeCar : st === 'info' ? t.cr_ranks[career.rank] : '';
    }
    if (st === 'notWanted' || st === 'busy' || st === 'story' || st === 'locked' || st === 'empty') return t['st_' + st];
    if (st === 'driveIn' || st === 'noTank' || st === 'wanted' || st === 'shift' || st === 'coHost' || st === 'coWait') return t['st_' + st];   // (0.58.0 fuel, the coach) (0.70.0 Play together: the host buys the coach)
    if (st === 'cash') return Math.floor(S.cash) + ' DH';
    if (st === 'courier') return t.st_courier;
    if (st === 'spyOn') return t.st_spyOn;
    if (st === 'needDrone') return t.st_needDrone.replace('%s', t['rc_' + RC_KINDS[SPY[+id[2]].kind]]);
    if (st === 'closed') return t.st_closed;
    if (st === 'unreg' || st === 'police' || st === 'store' || st === 'take' || st === 'car') return t['st_' + st];   // (0.39.0)
    if (id === 'pkbuy' && S.kind === 'parking') { const n = garage.spots[S.id] | 0; return (typeof st === 'number' ? moneyText(st) : t.st_max) + '  ·  ' + t.st_spots.replace('%d', n); }
    if (id === 'gup') { const n = [0, 2, 4, 6][garage.gar[S.id] | 0]; return (typeof st === 'number' ? moneyText(st) : t.st_max) + '  ·  ' + t.st_spots.replace('%d', n); }
    if (st === 'fight') { const k = ringTier(S); return fighterName(S, k, t, info && info.lang === 'ar') + '  ·  ' + foeOf(S, k).purse + ' DH'; }   // (0.12.1: this hall's fighter)
    if (st === 'race') { const b = jobs.best[S.id]; return b ? t.st_best + ' ' + fmtTime(b) : t.st_race; }
    return st === 'max' ? t.st_max : st === 'owned' ? t.st_owned : st === 'full' ? t.st_full : st === 'need' ? t.st_need : st ? moneyText(st) : '';
}
function goodText(id) {
    const S = shops.near;
    if (S && S.kind === 'station') return (id[0] === 'p' && id[1] === 'v' ? t.p_pv : id[0] === 'g' && id[1] === 'a' ? t.p_ga : id === 'kit' ? t.p_kit.replace('%s', kitText(career.uni)) : id === 'shift' || id === 'shiftEnd' ? t.p_shiftRow.replace('%d', [60, 85, 115, 150, 200][career.rank]).replace('%k', kitText(career.uni)) : id[0] === 'u' && id[1] === 'n' ? t['p_' + id] + '  ' + t.p_roleOf.replace('%c', t['n_pv' + roleCar(+id[3])]).replace('%k', kitText(+id[3])) : t['p_' + id] || '') + '   ·   ' + t.cr_ranks[career.rank] + '  ·  ' + career.xp + ' XP';   // (0.40.0)
    if (id[0] === 'k' && id[1] === 'o') { const G = garage.list.find(g => g.id === +id.slice(2)); return t.p_ko.replace('%d', G ? G.hp : 0); }   // (0.39.0)
    if (isAcc(id)) return t.p_accent2;
    if (S && S.kind === 'biz' && id[1] !== '_') {                    // a business: what it pays, what the safe holds, what an improvement adds
        const B = BIZ[S.id], day = bizIncome(S), up = id[0] === 'u' ? B.ups[+id[2]] : null;
        const p = id === 'buybiz' ? (B.act > 1 ? t.p_buyclub : t.p_buybiz).replace('%d', B.day) : id === 'collect' ? t.p_collect.replace('%d', day).replace('%c', day * 3) : t['pu_' + up[0]].replace('%p', Math.round(up[2] * 100));
        return p + '   ·   ' + t.st_money + ': ' + game.money + ' DH';
    }
    if (id[0] === 'b' && id[1] === 't' && id[2] === '_') { const m = rideMinutes(region.id, id.slice(3)); return t.p_bt.replace('%t', Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0')) + '   ·   ' + t.st_money + ': ' + game.money + ' DH'; }   // (0.58.0)
    if (S && S.kind === 'fuel') return t['p_' + id].replace('%d', FUEL_DH) + (drive.on && TANK_L[drive.style] ? '   ·   ' + t.fuelHud + ': ' + Math.round(drive.fuel * 100) + '%' : '') + '   ·   ' + t.st_money + ': ' + game.money + ' DH';
    return (id.length === 2 && id[0] === 'w' ? t.p_wanted : t['p_' + id] || '') + '   ·   ' + t.st_money + ': ' + game.money + ' DH';
}
function goodUse(id) {
    const S = shops.near; if (!S) return;
    const r = useGood(S, id, shopEnv);
    if (r) { toast((t['msg_' + r] || r).replace('%d', biz.got).replace('%s', t['sh_' + S.id] || ''), 2500); if (r === 'bought' || r === 'resprayed' || r === 'accent' || r === 'slept' || r === 'saved' || r === 'bizBought' || r === 'collected' || r === 'upgraded' || r === 'tuned' || r === 'repaired' || r === 'shaken' || r === 'sawYou' || r === 'droneBought' || r === 'spyGo' || r === 'registered' || r === 'garBought' || r === 'garBigger' || r === 'spotBought' || r === 'storedHere' || r === 'takenOut') uiSound('ok'); }
}
// (0.48.0) the menu's categories (src/sim/shops.js shopMenu): the line under a category's name, which of its choices is the one
// now (✓), locked by rank, its colour swatch, and the station's service record as numbers
const ACC_HEX = ['#d8262a', '#141416', '#2ec4d6', '#f2f2f0', '#f08a1c', '#f2cf1d', '#2856c8', '#8a8d92'];   // (CAR_FS accents: red, black, cyan, white, orange, yellow, blue, grey)
const rgbHex = (c) => '#' + c.slice(0, 3).map(v => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('');
function groupValue(g, ids) {
    const S = shops.near; if (!S) return '';
    if (g === 'paint') { const i = ids.findIndex(id => goodState(S, id) === 'owned'); return i >= 0 ? goodName(ids[i]) : t.g_other; }
    if (g === 'accent') return t.accNames[(drive.paint[3] || 0) % 8];
    if (g === 'ups') return [0, 1, 2, 3].map(k => t['n_ug' + k] + ' ' + upLevel(drive.up, k)).join('  ·  ');
    if (g === 'papers') return ids.map(id => id === 'reg' ? t.g_unreg : t.g_trk).join('  ·  ');
    if (g === 'export') return ids.indexOf('sell') >= 0 ? t.g_thisCar.replace('%s', goodValue('sell')) : t.g_list.replace('%d', ids.length);
    if (g === 'role') return career.uni < 0 ? t.n_civ : t['n_uni' + career.uni];
    if (g === 'pcar') return t['n_pv' + patrolKind()] + (myPatrol() ? '  ·  ' + patrolInfo() : '');
    if (g === 'gear') return kitText(career.uni);
    if (g === 'kept') return t.g_cars.replace('%d', ids.length);
    return '';
}
function goodCur(id) {
    const S = shops.near; if (!S) return false;
    if (id[0] === 'p' && id[1] === 'v') return patrolKind() === +id[2];
    if (id === 'civ' || (id[0] === 'u' && id[1] === 'n') || (id[0] === 'p' && id[1] === 't') || isAcc(id)) { const st = goodState(S, id); return st === 'owned' || st === 'worn'; }
    return false;
}
function goodLock(id) { const S = shops.near, st = S ? goodState(S, id) : 0; return st === 'rankLow' || st === 'locked' || st === 'need' || st === 'needDrone'; }
function goodSwatch(id) { return id[0] === 'p' && id[1] === 't' ? rgbHex(PAINTS[PT[+id[2]]]) : isAcc(id) ? ACC_HEX[+id[2]] : ''; }
function goodInfo(id) {
    if (id !== 'stats' || !shops.near || shops.near.kind !== 'station') return null;
    const s = career.st; return [[t.rs_arr, s.arr], [t.rs_stops, s.stops], [t.rs_calls, s.calls], [t.rs_purs, s.purs], [t.rs_fail, s.fail], [t.rs_shifts, s.shifts]];
}
// (0.15.5) the places' markers within 75 m: a ring of light on the pavement at the door, a badge with the place's icon over it
// (src/world/markers.js); only a place whose door is on a building (src/world/shopfront.js), a race start on its street
// (0.16.10 smarter people: routines by the hour) the café terraces fuller in the afternoon and evening, nearly empty at night;
// the morning rush walks faster, the evening strolls; the streets busiest in the morning, at lunch and in the evening; and the
// open places near him (cafés, clubs at night, the dealer's shop, the courier's office) are doors passers-by go into
const HOUR_SEAT = [0.03, 0.02, 0.02, 0.02, 0.02, 0.03, 0.06, 0.12, 0.16, 0.16, 0.15, 0.18, 0.22, 0.22, 0.2, 0.26, 0.3, 0.32, 0.32, 0.3, 0.26, 0.2, 0.12, 0.06];
const HOUR_PACE = [0.95, 0.95, 0.95, 0.95, 0.95, 1, 1.05, 1.15, 1.15, 1.1, 1, 1, 1, 1, 1, 1, 1, 1.05, 1.05, 0.92, 0.9, 0.9, 0.92, 0.95];
const HOUR_BUSY = [0.5, 0.4, 0.35, 0.35, 0.4, 0.55, 0.75, 1, 1, 0.9, 0.85, 0.9, 1, 1, 0.9, 0.9, 0.95, 1, 1, 1, 0.95, 0.85, 0.7, 0.6];
let hourBusy = 1;
function routines() {
    const h = Math.floor(clock.min / 60) % 24; crowd.seatP = HOUR_SEAT[h]; crowd.pace = HOUR_PACE[h]; hourBusy = HOUR_BUSY[h];
    if (crowd.doorsHold) return;                                      // (dev: a check's own doors)
    let n = 0; const D = crowd.doors;
    if (!room.on) for (let i = 0; i < SHOPS.length && n < 24; i++) {
        const S = SHOPS[i], F = S.front; if (!F || ageHidden(S) || S.kind === 'safe' || S.kind === 'respray' || S.kind === 'race' || !isOpen(S, clock.min)) continue;
        if ((F.x - eye[0]) * (F.x - eye[0]) + (F.z - eye[2]) * (F.z - eye[2]) > 140 * 140) continue;
        D[n * 2] = F.x + F.nx * 0.4; D[n * 2 + 1] = F.z + F.nz * 0.4; n++;
    }
    crowd.doorN = n;
}
function placeMarks() {
    let n = 0; fx.pinN = 0;
    if (shops.ready && !room.on && !mission.cine) for (let i = 0; i < SHOPS.length && n < 24; i++) {
        const S = SHOPS[i]; if ((S.px - eye[0]) ** 2 + (S.pz - eye[2]) ** 2 > 19600 || ageHidden(S)) continue;   // (0.22.2: 140 m, seen from a car)
        const F = S.front, k = S.tpl === 'club' ? ICON.club : ICON[S.kind]; if (k === undefined || (!F && S.kind !== 'race' && S.kind !== 'parking' && S.kind !== 'fuel' && S.kind !== 'bus')) continue;   // (0.39.0: a car park's marker at its barrier)
        const R = MK.ring, B = MK.badge, o = n * 3;
        if (F) {
            const gy = F.y - 1.6;
            R[o] = S.kind === 'respray' ? S.px : F.x + F.nx * 1.5; R[o + 2] = S.kind === 'respray' ? S.pz : F.z + F.nz * 1.5; R[o + 1] = footAt(R[o], R[o + 2]) + 0.05;   // (on the pavement as drawn: under a raised one the ring was hidden)
            B[o] = F.x + F.nx * 0.9; B[o + 2] = F.z + F.nz * 0.9; B[o + 1] = gy + (S.kind === 'respray' || S.kind === 'fight' ? 5.2 : 4.8);
        } else { R[o] = S.px; R[o + 2] = S.pz; R[o + 1] = heightAt(S.px, S.pz); B[o] = S.px; B[o + 2] = S.pz; B[o + 1] = R[o + 1] + 2.8; }
        MK.kind[n] = k; n++;
    }
    MK.n = n;
}
function startPlace() {                                    // Place de France, looking down Boulevard Pasteur
    const T = world.tour; if (!T) return;
    const a = T.path[1], b = T.path[Math.min(T.path.length - 1, 6)];
    placePlayer(a[0] + 2.5, a[2] + 3.5, Math.atan2(b[0] - a[0], b[2] - a[2]));
}
function fateCost(dead) { return Math.min(game.money, (dead ? 1500 : 2500) + Math.round(game.money * 0.1)); }   // (0.47.0: what the fate costs, shown on its card before the respawn charges it)
function respawn() {
    const dead = game.over === 'dead';
    COOP.waitT = 0; COOP.waitSaid = false; COOP.giveUp = false; game.wait = false;   // (0.68.0)
    loadShow();                                                       // (0.12.0: the hospital / the police station behind the loading screen)
    const cost = fateCost(dead); why(dead ? 'hospital' : 'bail', ''); game.money -= cost; game.lost = cost;   // (0.39.0: a night at the hospital, the bail) (0.47.0: the code was inside the comment, so nothing was ever charged)
    if (dead) game.deaths++; else { game.arrests++; for (let i = 0; i < GUNS.length; i++) arms.have[GUNS[i]] = false; arms.ammo[7] = 0; }   // (arrested: the guns and the bottles are gone)
    if (!arms.have[arms.cur]) arms.cur = 0; fire.playerBurn = 0;
    resetPolice(); heat.grace = 12;                                   // (todo 1: the chase over for good: nothing before the respawn counts again)
    for (let i = 0; i < agents.list.length; i++) { const A = agents.list[i]; if (A.on && A.hostile && !A.tag) freeAgent(A); }   // (the passers-by and crews who were after him: gone)
    sndHits0 = crowd.hits; ramsSeen = drive.rams; ramCopsSeen = drive.ramCops;   // (no crime counted late for what his car did before)
    arms.reloadT = 0; arms.act = 0; focusFate(game.deaths * 4096 + game.arrests); if (focus.lost > 0) toast(t.ch_lost.replace('%x', moneyText(focus.lost).replace(' DH', '')).replace('%n', focus.level + 1), 6000);   // (0.8.8: the XP toward the next level lost, once per fate; the level kept)
    const px = drive.on ? drive.veh.px : player.x, pz = drive.on ? drive.veh.pz : player.z;
    dropDriven();                                                   // (burnt out with him inside: its shell stays in the street)
    if (drive.on) leaveCar();
    seq.on = false;
    let best = HOSP[0], bd = 1e18;
    const BS = world.town ? SHOPS.find(q => q.kind === 'bus') : null; if (BS) best = [BS.px, BS.pz];   // (0.58.0: in another town, by its bus station)
    if (!BS) for (let i = 0; i < HOSP.length; i++) { const d = (HOSP[i][0] - px) ** 2 + (HOSP[i][1] - pz) ** 2 + (dead ? 0 : 1e5 * ((i + 1) % 2)); if (d < bd) { bd = d; best = HOSP[i]; } }
    let x = best[0] + (dead ? 0 : 60), z = best[1] + (dead ? 0 : 40); if (nearestRoad(x, z, tmp4)) { x = tmp4[0]; z = tmp4[2]; }
    const h = streetHeading(x, z), sx = Math.cos(h), sz = -Math.sin(h);           // out of the street, onto its pavement
    for (let o = 0; o < 14 && onStreet(x, z, 0); o += 0.5) { x += sx * 0.5; z += sz * 0.5; }
    x += sx * 1.2; z += sz * 1.2;
    placePlayer(x, z, h + Math.PI / 2);
    player.hp = CS.hp; player.dead = false; player.act = null; player.hurtT = 0; camMode = 5; hudText();   // (0.8.8: his level's maximum)
    if (story.cur) fail(dead ? 'down' : 'busted');
    if (!dead) radioLine('caught', performance.now() / 1000);   // (0.16.36)
    gigCancel(); cancelJob(); copRespawn(); romanceEnd(); fightReset();   // (0.47.0: no hunt, date or fight move left running after the fate)
    saveGame(tod);
}
// ---------------------------------------------------------------- the age question (0.13.0, owner: "night clubs and blood off for
// children: ask their age"): once, at the first start, over everything; two answers (the remote's arrows / a controller's D-pad
// move, OK / A picks; touch too); changed later in Settings > Age
let bloodPref = true, careerReady = false;                           // (0.57.0 careerReady: the career and its run loaded)
const AGEQ = { open: false, sel: 0, el: null, b: [] };
function applyAge() {
    arms.blood = age.kid ? false : bloodPref;
    if (!age.love) romanceOff();                                     // (0.31.0: under 16, no romance)
    refitCrowd();                                                    // (0.14.7: the Western style's fitted cut 18+ only)
    if (!streetOk() && careerReady && isCriminal()) { switchCareer('badge'); toast(t.sd_under16, 6000); if (menuState.open) menuRefresh(); }   // (0.57.0: under 16, the police career only)
    if (age.kid) { gig.on.ghost = false; for (let i = gig.offers.length - 1; i >= 0; i--) if (gig.offers[i].app === 'ghost') gig.offers.splice(i, 1); if (gig.cur && gig.cur.O.app === 'ghost') gigCancel(); gig.ver++; }
    phoneRefresh();
}
// (0.15.4) Settings > Mature content: off by default; on only after typing the code on My PC's keyboard (never by accident)
async function matureToggle() {
    if (age.v !== 1) { toast(t.mt_adult, 3000); return; }
    if (age.m) { setMature(false); ageSave(); applyAge(); toast(t.mt_offd, 2500); menuRefresh(); return; }
    let v = null;
    try { v = (MyPC.text && MyPC.text.keyboard) ? await MyPC.text.keyboard({ value: '', kind: 'password', label: t.mt_code, ok: t.mt_ok, max: 24 }) : window.prompt(t.mt_code); } catch (e) { v = null; }
    if (v === null || v === undefined) return;
    if (MATURE_CODES.indexOf(String(v).trim().toLowerCase()) >= 0) { setMature(true); ageSave(); applyAge(); toast(t.mt_ond, 2500); }
    else toast(t.mt_wrong, 3000);
    menuRefresh();
}
function ageAsk() {
    if (!AGEQ.el) {
        const e = AGEQ.el = document.createElement('div'); e.id = 'ageq';
        e.innerHTML = '<div class="ageq-in"><b></b><span></span><div class="ageq-b"><i></i><i></i><i></i></div></div>';
        document.body.appendChild(e); AGEQ.b = Array.from(e.querySelectorAll('.ageq-b i'));
        AGEQ.b.forEach((B, k) => { B.onclick = () => { AGEQ.sel = k; ageInput('confirm'); }; });
    }
    const e = AGEQ.el; e.querySelector('b').textContent = t.age_q; e.querySelector('span').textContent = t.age_d;
    AGES.forEach((v, k) => { AGEQ.b[k].textContent = ageName(v); });
    AGEQ.open = true; AGEQ.sel = 0; e.style.display = 'flex'; ageFocus();
}
function ageName(v) { return v === 1 ? t.age_adult : v === 3 ? t.age_teen : v === 2 ? t.age_kid : t.age_unset; }
function ageStep(d) { setAge(AGES[(AGES.indexOf(age.v) + (d < 0 ? 2 : 1)) % 3]); ageSave(); applyAge(); }
function ageFocus() { AGEQ.b.forEach((B, k) => B.classList.toggle('f', k === AGEQ.sel)); }
function ageInput(a) {
    if (a === 'up' || a === 'left') { AGEQ.sel = Math.max(0, AGEQ.sel - 1); ageFocus(); uiSound('select'); }
    else if (a === 'down' || a === 'right') { AGEQ.sel = Math.min(2, AGEQ.sel + 1); ageFocus(); uiSound('select'); }
    else if (a === 'confirm') { setAge(AGES[AGEQ.sel]); ageSave(); applyAge(); AGEQ.open = false; AGEQ.el.style.display = 'none'; uiSound('ok'); }
}
// ---------------------------------------------------------------- the loading screen (0.12.0, owner: "every time it changes places
// (in / out of a place, the start, the hospital after a death, the police station after an arrest) a cheap loading screen, then
// the finished picture, not the city built piece by piece"). Shown at the start, whenever the camera jumps far (any spawn or
// teleport), at a place's door (src/sim/club.js inside.cover) and on a respawn; the world waits behind it; it lifts once the
// tiles and the detailed buildings round the camera are built and three frames have been drawn under it
const LOAD = { on: true, t: 0, t0: 0, drawn: 0, x: NaN, y: 0, z: 0, el: null, tip: null, n: 0 };
// (0.23.0, owner: "pay attention to the too long loading screen") how long it really takes on his TV, sent with every report:
// the start's steps (seconds since the game's code began) and the last loading screens ([seconds, tiles, was it complete])
const TIMES = { boot: [], covers: [] };
function bootMark(name) { TIMES.boot.push([name, +(performance.now() / 1000).toFixed(2)]); }
// what a loading screen waits for: the map's tiles this close, the detailed buildings this close
const NEAR_TILES = 120, NEAR_DETAIL = 60;
function loadShow() {
    if (!LOAD.el) {
        LOAD.el = document.createElement('div'); LOAD.el.id = 'ldc';
        LOAD.el.innerHTML = '<div class="ldc-in"><b>TANGER CITY</b><i><u></u></i><span></span></div>';
        document.body.appendChild(LOAD.el); LOAD.tip = LOAD.el.querySelector('span');
    }
    if (!LOAD.on || !LOAD.el.classList.contains('on')) { const T = t.ld_tips || []; LOAD.tip.textContent = T.length ? T[(LOAD.n++ * 7 + Math.floor(clock.min)) % T.length] : ''; }
    SJOB.on = false;                                                  // (0.22.2, owner: "why so long a loading screen now?": nothing is drawn under it, so a half-done shadow redraw never ended and the city did not load until the 12 s limit)
    replan();
    LOAD.on = true; LOAD.t = 0; LOAD.t0 = performance.now(); LOAD.drawn = 0; LOAD.el.style.display = 'flex'; LOAD.el.classList.add('on');
}
function loadWatch() {                                                // a far jump of the camera (a spawn), a place's door: cover it
    if (LOAD.on && !LOAD.el) loadShow();
    const play = (camMode === 3 || camMode === 5 || menuState.title) && !B.on && !BR.on;
    if (inside.cover) { inside.cover = false; loadShow(); }
    else if (!LOAD.on && play && !cine.on && LOAD.x === LOAD.x) { const dx = eye[0] - LOAD.x, dy = eye[1] - LOAD.y, dz = eye[2] - LOAD.z; if (dx * dx + dy * dy + dz * dz > 60 * 60) loadShow(); }
    LOAD.x = eye[0]; LOAD.y = eye[1]; LOAD.z = eye[2];
}
function outOfWall() {                                                // (0.79.0) a save from before a place was rebuilt can lie inside one of its new buildings: he starts on the nearest street
    if (camMode !== 5 || !player.on || player.swim || room.on || !insideLot(player.x, player.z) || Math.abs(player.y - footAt(player.x, player.z)) > 1) return;
    if (nearestRoad(player.x, player.z, OOW) && !insideLot(OOW[0], OOW[2])) placePlayer(OOW[0], OOW[2], player.h);
}
const OOW = new Float32Array(3);
function loadStep(dt) {                                               // true: draw this frame (under the cover, or it is lifting)
    LOAD.t = (performance.now() - LOAD.t0) / 1000;                     // (real time: a slow frame rate does not stretch it)
    if (!world.town) sheetStep(eye[0], eye[2], 12);                    // (step 8: a popular place's painted panels)
    const ready = (nearReady(eye[0], eye[2], NEAR_TILES) && !detailBusy(eye[0], eye[2], NEAR_DETAIL) && !(!world.town && sheetBusy())) || LOAD.t > 12;   // (0.23.0: what is close; the rest comes while he plays)
    if (!ready || LOAD.t < 0.5) return false;
    if (++LOAD.drawn > 3) { TIMES.covers.push([+LOAD.t.toFixed(1), world.loadedTiles, LOAD.t > 12 ? 0 : 1]); if (TIMES.covers.length > 8) TIMES.covers.shift(); LOAD.on = false; outOfWall(); LOAD.el.classList.remove('on'); loadHideT = setTimeout(() => { if (!LOAD.on) LOAD.el.style.display = 'none'; }, 400); }
    return true;
}
// (0.16.2, owner: "sprinting and turning, sometimes not smooth, like shaking") the world steps at a fixed 60 Hz but is drawn at
// 30 (or the TV's own pace): most frames get two steps, now and then one or three, and at a sprint (11 cm a step) with the camera
// turning that showed as a stutter. On foot, his body and the camera are drawn between the last two steps (alpha = the part of
// a step left over), so every drawn frame moves him the same distance; restored after the frame. Not over a jump in place (a
// teleport, a door), not in Focus (its camera moves per drawn frame already). No allocation: fixed arrays.
const LP = new Float32Array(16), LC = new Float32Array(16);
let lerpOk = false;
const LERP = { off: false, log: null, n: 0, ts: 0, a: 0, dbg: null, cars: null, carI: 0, all: null };                         // (dev: off, and the drawn positions logged: tests/smooth.mjs)
function lerpLog(P) { const L = LERP.log; if (!L || !P) return; const i = (LERP.n++ % 256) * 3; L[i] = P.rx; L[i + 1] = P.rz; L[i + 2] = LERP.ts; if (LERP.dbg) LERP.dbg.push([P.rx, player.x, LP[6], LERP.a, LERP.ts]); }
function lerpPrev() {
    const P = player.P; lerpOk = !!(P && player.on && camMode === 5);
    if (!lerpOk) return;
    LP[0] = eye[0]; LP[1] = eye[1]; LP[2] = eye[2]; LP[3] = look[0]; LP[4] = look[1]; LP[5] = look[2];
    LP[6] = P.rx; LP[7] = P.y; LP[8] = P.rz; LP[9] = P.rh; LP[10] = P.frame; LP[11] = P.frame2; LP[12] = P.clip ? P.clip.row : -1; LP[13] = P.clip2 ? P.clip2.row : -1;
}
function lerpAng(a, b, k) { let d = b - a; d -= Math.round(d / 6.283185) * 6.283185; return a + d * k; }
function lerpFrame(a, b, k, n) { if (b < a && a - b > n * 0.5) b += n; let f = a + (b - a) * k; if (f >= n) f -= n; return f; }
function lerpApply(alpha) {
    const P = player.P;
    if (!lerpOk || !P || !player.on || camMode !== 5 || focus.scale < 0.999 || hold || alpha <= 0 || alpha >= 1 || LERP.off) { lerpLog(P); return false; }
    const dx = P.rx - LP[6], dz = P.rz - LP[8]; if (dx * dx + dz * dz > 1) return false;   // (a jump in place: drawn where he is)
    const k = alpha - 1;                                                // (from the newest step back toward the one before)
    LC[0] = eye[0]; LC[1] = eye[1]; LC[2] = eye[2]; LC[3] = look[0]; LC[4] = look[1]; LC[5] = look[2];
    LC[6] = P.rx; LC[7] = P.y; LC[8] = P.rz; LC[9] = P.rh; LC[10] = P.frame; LC[11] = P.frame2;
    for (let i = 0; i < 6; i++) { const c = i < 3 ? eye : look, j = i % 3; c[j] = LC[i] + (LC[i] - LP[i]) * k; }
    P.rx = LC[6] + (LC[6] - LP[6]) * k; P.y = LC[7] + (LC[7] - LP[7]) * k; P.rz = LC[8] + (LC[8] - LP[8]) * k; P.x = P.rx; P.z = P.rz;
    P.rh = lerpAng(LP[9], LC[9], alpha); P.h = P.rh;
    if (P.clip && P.clip.row === LP[12] && P.clip.loop) P.frame = lerpFrame(LP[10], LC[10], alpha, P.clip.n);
    if (P.clip2 && P.clip2.row === LP[13] && P.clip2.loop) P.frame2 = lerpFrame(LP[11], LC[11], alpha, P.clip2.n);
    lerpLog(P); return true;
}
function lerpRestore() {
    const P = player.P;
    eye[0] = LC[0]; eye[1] = LC[1]; eye[2] = LC[2]; look[0] = LC[3]; look[1] = LC[4]; look[2] = LC[5];
    P.rx = P.x = LC[6]; P.y = LC[7]; P.rz = P.z = LC[8]; P.rh = P.h = LC[9]; P.frame = LC[10]; P.frame2 = LC[11];
}
// (0.45.4, owner: "why are the NPC cars not driving smoothly?") the traffic and police cars drawn between their last two steps too,
// like him and the camera above: the world steps at 60 Hz, the TV draws ~30 frames, now and then with 1 or 3 steps between two of
// them, so a car drawn where its last step left it moved 1, 2 or 3 steps' worth from frame to frame while the camera glided. Only
// when the camera is drawn between steps (on foot): at the wheel or flying the camera is on the newest step, and so are they.
// (0.45.6) kept in typed arrays by list and index, not on the cars: new fields on the car objects made garbage every step.
// CREF: the car captured at that index (another car there since: drawn as it is); CP: x y z h at the step before; CC: the newest
const CL_N = 512, CP = [new Float64Array(CL_N * 4), new Float64Array(CL_N * 4)], CC = [new Float64Array(CL_N * 4), new Float64Array(CL_N * 4)];
const CREF = [[], []], CLR = [new Uint8Array(CL_N), new Uint8Array(CL_N)], CN = [0, 0];
function carsCapture(L, j) { const n = Math.min(L.length, CL_N), P = CP[j], R = CREF[j]; for (let i = 0; i < n; i++) { const c = L[i], o = i * 4; R[i] = c; P[o] = c.x; P[o + 1] = c.y; P[o + 2] = c.z; P[o + 3] = c.h; } CN[j] = n; }
function carsPrev() { const C = world.cars; if (!C) return; carsCapture(C.moving, 0); carsCapture(C.police, 1); }
function carsLerpL(L, j, k, a) {
    const n = Math.min(L.length, CN[j]), P = CP[j], Q = CC[j], R = CREF[j], F = CLR[j];
    for (let i = 0; i < n; i++) {
        const c = L[i], o = i * 4; F[i] = 0;
        if (R[i] !== c || c.far) continue;
        const dx = c.x - P[o], dz = c.z - P[o + 2]; if (dx * dx + dz * dz > 9) continue;   // (placed again, or a jump: drawn where it is)
        Q[o] = c.x; Q[o + 1] = c.y; Q[o + 2] = c.z; Q[o + 3] = c.h; F[i] = 1;
        c.x += dx * k; c.y += (c.y - P[o + 1]) * k; c.z += dz * k; c.h = lerpAng(P[o + 3], Q[o + 3], a);
    }
    for (let i = n; i < Math.min(L.length, CL_N); i++) F[i] = 0;
}
function carsRestoreL(L, j) { const n = Math.min(L.length, CL_N), Q = CC[j], F = CLR[j]; for (let i = 0; i < n; i++) if (F[i]) { const c = L[i], o = i * 4; c.x = Q[o]; c.y = Q[o + 1]; c.z = Q[o + 2]; c.h = Q[o + 3]; F[i] = 0; } }
function carsLerp(a) { const C = world.cars; if (!C || LERP.off || a <= 0 || a >= 1) return false; carsLerpL(C.moving, 0, a - 1, a); carsLerpL(C.police, 1, a - 1, a); return true; }
function carsRestore() { const C = world.cars; if (!C) return; carsRestoreL(C.moving, 0); carsRestoreL(C.police, 1); }
function carLog(ts) {
    const A = LERP.all; if (A && world.cars) { const M = world.cars.moving; for (let i = 0; i < M.length; i++) { const c = M[i]; if (c.far) continue; const dx = c.x - eye[0], dz = c.z - eye[2]; if (dx * dx + dz * dz < 150 * 150) A.push(i, c.x, c.y, c.z, c.h, ts, i < CL_N ? CLR[0][i] : 0, c.v || 0); } A.push(-1, 0, 0, 0, 0, ts, 0, 0); }   // (dev: every near car drawn, tests)
    const L = LERP.cars; if (!L || !world.cars) return; const c = world.cars.moving[LERP.carI | 0]; if (c) L.push([+c.x.toFixed(3), +c.z.toFixed(3), +ts.toFixed(1), (LERP.carI | 0) < CL_N ? CLR[0][LERP.carI | 0] : 0]); }   // (dev: tests, a car's drawn path)
let frameErrN = 0, easeT = 0;                                          // (easeT: the time the steps covered since the last drawn frame, s)
function frameErr(e) { if (frameErrN++) return; try { console.error(e); if (MyPC.report) MyPC.report(e, { v: VERSION, cam: camMode }); } catch (x) { } }   // (0.47.0: one throw in a step or a frame: reported once, the game goes on)
function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (link.st === 'ok') coopTick();                                 // (0.66.0: also behind the menu and a loading screen, so the friend's link stays alive)
    else if (link.st === 'wait') linkStep(Date.now());                // (0.70.0: the host's minute for a dropped guest)
    if (CB.on) { last = ts; lastDraw = 0; return; }                 // (0.77.0: the console bench draws by itself, src/engine/conbench.js)
    if (travelBusy) { last = ts; soundFrame(); return; }             // (0.58.0: another town loading behind the loading screen)
    if (!last) last = ts;
    { const d = Math.min(250, ts - last), k = focus.scale * labScale(), l1 = labStep();      // (0.87.1: src/engine/pace.js; not on a TV, whose frames are uneven)
        acc = pace(d, acc, STEP, devKind !== 'tv' && k > 0.999 && k < 1.001 && !l1, CATCH, d * k + l1 * STEP); }
    last = ts;        // (0.8.7 Focus: the world's clock slowed; the fight lab's slow motion / pause / step)
    const c0 = performance.now();
    if (acc > CATCH * STEP && !botDrive.on) acc = CATCH * STEP;      // (0.44.3) a late frame runs at most CATCH steps: no spiral where each slow frame
    let nStep = 0;                                                      //  runs more steps and is slower still (the world slows a moment instead)
    GATE.off = coopIdle();                                              // (0.70.0 Play together: a menu or the map open, the world goes on without his input)
    const tol = PACE.snap ? 1e-6 : 0;                                   // (whole steps: 3 x 16.67 is a hair under three in a computer's numbers)
    while (acc >= STEP - tol) { if (!LOAD.on && !coopFrozen()) { lerpPrev(); if (acc < 2 * STEP) carsPrev(); try { update(STEP / 1000); } catch (e) { frameErr(e); } nStep++; } acc -= STEP; }   // (0.45.4: the cars' step before only before the last one)   // (0.12.0: the world waits behind the loading screen)
    if (PACE.snap && acc < 1e-3) acc = 0;
    GATE.off = false;
    if (!hold) easeT += nStep * STEP / 1000;
    if (pfOn) { PF[22] += nStep; if (nStep > 1) PF[26]++; if (nStep > 2) PF[27]++; }
    loadWatch();
    if (botDrive.on) for (let k = 1; k < botDrive.turbo; k++) update(STEP / 1000);   // (dev: the drive bot, faster than real time; it draws 1 frame in botDrive.draw, below)
    if (focus.scale < 0.999 && camMode === 5 && player.on && !cine.on && !menuState.open && !hold) focusLook(Math.min(0.1, (ts - last0) / 1000));
    kmFrame(Math.min(0.1, (ts - last0) / 1000));                       // (0.59.0 the mouse: the camera, or its stick)
    updMs += performance.now() - c0;
    if (bigmap.open) bigmapPad(Math.min(0.1, (ts - last0) / 1000), pad(0), pad(1), pad(3));   // the stick moves the city map (0.16.22: the right stick zooms)
    last0 = ts;
    if ((menuState.open && !menuState.title && (ts > menuLive || menuState.map)) || bigmap.open) {   // the city holds still behind the menu (always while
        // its map is on the card: no canvas over live frames of the low-latency canvas, src/ui/play.js); the menu gets the
        soundFrame();                                                   // (the engines go quiet)
        phoneTick(0.016, false);                                        // (0.10.0: the GPS banner off behind the menu / the city map)
        lastDraw = 0; stats.frames = 0; stats.t0 = ts; stats.late = stats.lateN = 0; return;   // whole chip (nothing counted)
    }
    if (G.fps === 30 && lastDraw && ts - lastDraw < 29 && !LOAD.on) { if (pfOn) PF[29]++; return; }       // locked 30: every other screen refresh
    if (gpuBehind(ts)) { if (pfOn) PF[28]++; return; }                                          // the chip is 4 frames behind: no new frame yet (src/engine/gl.js)
    if (phoneSlow(ts)) { soundFrame(); phoneTick(Math.min(0.1, (ts - phT) / 1000), false); phT = ts; return; }   // (0.16.25: the phone gets the chip)
    phT = ts;
    lastFrameD = 0;
    if (lastDraw) { const d = ts - lastDraw; lastFrameD = d; if (LOAD.on) resLoadT = ts; else if (!phSkipped) { stats.lateN++; if (d > (G.fps === 30 ? 40 : 22)) stats.late++; } if (dbg.on) debugFrame(d, ts / 1000); }
    phSkipped = false;
    lastDraw = ts;
    if (pfOn) pfT = performance.now();
    if (!hold) bigmapPrepare(streamingBusy() ? 0.6 : 1.5);                // (0.10.3: the city map's land, a few rows a frame, ready before it is opened)
    if (CONP.want && !menuState.open) {                                                    // (0.78.0: to the Console level or back: its shaders and pictures behind the loading screen, once that is on the screen)
        if (CONP.want === 1) loadShow(); LOAD.drawn = 0; if (++CONP.want > 4) conSwitch(); lastDraw = 0; soundFrame(); return;
    }
    if (CONP.stale && !B.on && !menuState.open) { CONP.stale = false; reloadTiles(); loadShow(); }   // (0.78.0: another kind of tree: what is built near him is built again)
    if (!hold) {
        const bud = LOAD.on ? 22 : G.fps === 30 ? 4 : 2, s0 = performance.now();   // (behind the loading screen: nothing drawn, the time goes to building)
        updateStreaming(eye[0], eye[2], G.load, bud, SJOB.on);      // the city's tiles around the camera
        updateDetail(eye[0], eye[2], G.lod + 50, G.lod + 110, Math.max(0.5, bud - (performance.now() - s0)));   // (0.47.0: what the tiles left of the budget (each had it whole: twice the time); at least one step)
    }
    if (LOAD.on && !loadStep(lastFrameD ? Math.min(0.1, lastFrameD / 1000) : 0.016)) { soundFrame(); return; }   // (0.12.0: built, then drawn hidden a few frames, then shown)
    if (botDrive.on && botDrive.draw > 1 && ++botFrame % botDrive.draw) return;
    if (pfOn) pf(12);
    if (!hold) shakeStep(lastFrameD ? Math.min(0.1, lastFrameD / 1000) : 0.016);
    shake.eye[0] = eye[0]; shake.eye[1] = eye[1]; shake.eye[2] = eye[2];
    easeStep(easeT, eye[0], eye[2]); easeT = 0;                         // (0.74.0: every change of pose since the last drawn frame starts to fade)
    LERP.ts = ts; LERP.a = acc / STEP;
    let lerped = false, carsLerped = false, shook = false;               // (0.47.0: a throw in the drawing no longer stops the loop: below)
    try {
    lerped = lerpApply(acc / STEP);                                     // (0.16.2: him and the camera drawn between the last two steps)
    carsLerped = lerped && carsLerp(acc / STEP);                        // (0.45.4: the traffic too, with the camera)
    if (LERP.cars || LERP.all) carLog(ts);
    shakeApply(eye, look); shook = true;                                // (0.10.11: explosions and the big guns shake the drawn camera only)
    renderAny(G);
    } catch (e) { frameErr(e); if (gl) gl.bindFramebuffer(gl.FRAMEBUFFER, null); }   // (0.47.0: reported once; the positions put back below)
    if (shook) shakeRestore(eye, look);
    if (lerped) lerpRestore();
    if (carsLerped) carsRestore();
    crowdDrawn = true;                                                  // (0.47.0: the crowd moves again in the next step)
    soundFrame();
    if (pfOn) pf(19);
    playFrame(lastFrameD ? lastFrameD / 1000 : 0.016, t, eye, Math.atan2(look[0] - eye[0], look[2] - eye[2]), showHud && !CAM.on && !menuState.open && (camMode === 3 || camMode === 5 || camMode === 6 || camMode === 7) && !B.on && !BR.on, playWhere(), VP);   // (0.23.0: the map at a boat's wheel too) (0.55.0 VP: the tag over a chased car)
    if (CAM.want) { CAM.want = false; camCapture(); }                  // (0.14.0: the photo, read right after the frame is drawn)
    if (!CAM.on && !wd.open && !KNOW.on) drawMinimapGL();                                     // the minimap, inside the frame (src/ui/play.js)
    phoneTick(lastFrameD ? Math.min(0.1, lastFrameD / 1000) : 0.016, showHud && !menuState.open && (camMode === 3 || camMode === 5 || camMode === 7) && !B.on && !BR.on && !cine.on);
    if (dbg.on) { drawDebug(); DBGI.fps = stats.fps; DBGI.draws = stats.draws; DBGI.tris = stats.tris; DBGI.tiles = world.loadedTiles; DBGI.building = world.building;
        DBGI.people = crowd.drawn; let nc = 0; for (let k = 0; k < carKeys; k++) nc += carCount[k]; DBGI.cars = nc; DBGI.cpu = cpuMs; DBGI.hidden = stats.pvsCut; DBGI.labels = t.dbg; debugText(ts / 1000, DBGI); }
    if (lab.on) { labDraw(VP); labText(ts / 1000, stats.fps, frameUpd); }   // (COMBAT.md: the fight lab's overlay and numbers)
    if (pfOn) gt(-1, stats.draws);
    gpuMark();                                                        // this frame's place on the chip's timeline
    cpuMs = performance.now() - c0; frameUpd = updMs; updMs = 0;
    if (pfOn) { pf(20); PF[21]++; PF[23] += cpuMs; PF[24] += frameUpd; if (cpuMs > PF[25]) PF[25] = cpuMs; PF[30] += lastFrameD; if (lastFrameD > (G.fps === 30 ? 40 : 22)) PF[31]++; if (lastFrameD > 50) PF[32]++; }  // this frame's JavaScript + WebGL calls (the chip works after)
    if (wantBug) { wantBug = false; sendBug('bug', null); }         // read the picture right after drawing it
    if (B.on) benchFrame(ts);
    if (PR.on) playRecFrame(ts);
    if (BR.on && lastFrameD) routeFrame(ts, lastFrameD);
    stats.frames++;
    if (ts - stats.t0 > 1000) { stats.fps = stats.frames * 1000 / (ts - stats.t0); stats.frames = 0; stats.t0 = ts; adapt(); hudStats(); }
}

// behind the menu the city is drawn only for a moment after something there changed (opening, a graphics option, the
// camera, the time of day), so the change shows live; the rest of the time the last picture stays on screen
let menuLive = 0;
// (0.16.25, owner: "the phone is laggy") with the phone in his hand the city was still drawn whole every frame (in first person ~210k
// triangles, more than the TV draws in a frame at 30), so each press showed only when the chip was done. Now, once it is raised
// (0.45 s), the city is drawn every other frame at 30 (every third at 60) while the world goes on behind it (Settings > Keep the
// game running), and not at all while the world waits (that setting off, a mini-game): the last picture stays, the phone is snappy.
// Not for a live camera (WAiNK, the photo camera). The skipped frames are not counted as late (the resolution stays).
let phWas = false, phLive = 0, phSkip = 0, phT = 0, phSkipped = false;
export const PHS = { n: 0, drawn: 0 };                                // (dev: frames skipped / drawn with the phone up)
function phoneSlow(ts) {
    if (phone.open !== phWas) { phWas = phone.open; phLive = ts + 450; phSkip = 0; }
    if (!phone.open || phone.live || CAM.on || LOAD.on || ts < phLive) return false;
    const skip = !phone.keep || phone.game || (phSkip = (phSkip + 1) % (G.fps === 30 ? 2 : 3)) !== 0;
    if (skip) { PHS.n++; phSkipped = true; } else PHS.drawn++;
    return skip;
}
// the sound's state this frame (one object, filled in place): the driven car, the nearest traffic car, the nearest horn,
// footsteps, night; and the knocks (a car's hit, someone knocked down)
const SND = { air: 0, airK: 0, airD: 1e9, fly: 0, flyP: 0, flyD: 1e9, heli: 1e9, music: '', musicGain: 0, musicMuffle: 0, fire: 1e9, car: null, style: 'hatch', traffic: { d: 1e9, v: 0 }, honk: 1e9, siren: 1e9, rain: 0, wind: 0, foot: { speed: 0, phase: 0, lane: false }, night: 0, lane: false, amb: 'city' };
let sndHit = 0, sndHits = 0, ambT = 0, strT = 0;
// which background he stands in: by the water the harbour; among the medina's houses (district 0) the alley; else the street
function place() {
    const x = eye[0], z = eye[2];
    let wet = 0; for (let k = 0; k < 8; k++) if (water(x + Math.cos(k * 0.785) * 90, z + Math.sin(k * 0.785) * 90)) wet++;
    if (wet >= 3) return 'harbour';
    let med = 0, all = 0; const C = world.chunks;
    for (let i = 0; i < C.length; i++) { const c = C[i], dx = c.cx - x, dz = c.cz - z; if (dx * dx + dz * dz > 110 * 110) continue; const L2 = c.lots; for (let l = 0; l < L2.length; l += 4) { all++; if (L2[l].d === 0) med++; } }
    return all > 3 && med > all * 0.55 ? 'medina' : 'city';
}
// (0.73.0) what the controller's motors are told once a frame, from the state itself (src/rumble.js): a crash, somebody run over, a kerb or a
// hole (a wheel pushed up at once), a wound, his own blow landing. Shots and explosions: src/sim/shake.js
const FL = { hit: 0, hits: 0, hp: 1e9, blow: false, comp: new Float32Array(4), kerbT: 0, veh: null };
function feelFrame() {
    const now = performance.now();
    if (drive.hit > FL.hit + 0.12) { const k = Math.min(1, drive.hit); buzz(k, 0.3 + k * 0.5, 110 + k * 260); } FL.hit = drive.hit;
    if (crowd.hits !== FL.hits) { FL.hits = crowd.hits; buzz(0.6, 0.6, 160); }
    if (player.hp < FL.hp - 1.5) buzz(Math.min(1, 0.25 + (FL.hp - player.hp) / 40), 0.6, 140); FL.hp = player.hp;
    const B = !!fighter.m && fighter.hit; if (B && !FL.blow) buzz(0.35, 0.55, 90); FL.blow = B;
    const v = drive.on ? drive.veh : null;
    if (v && v.wheels) {
        let up = 0; for (let i = 0; i < 4 && i < v.wheels.length; i++) { const w = v.wheels[i], d = w.comp - FL.comp[i]; FL.comp[i] = w.comp; if (d > up) up = d; }
        if (v === FL.veh && up > 0.03 && drive.kmh > 8 && now - FL.kerbT > 140) { const k = Math.min(1, up / 0.12); buzz(k * 0.55, 0.2 + k * 0.4, 60 + k * 70); FL.kerbT = now; }
    }
    FL.veh = v;
}
function soundFrame() {
    const open = menuState.open;
    alarmStep(lastFrameD ? Math.min(0.1, lastFrameD / 1000) : 0.016, eye[0], eye[2]);   // (0.16.4 a car alarm, by the distance)
    SND.car = drive.on && !open ? drive.veh : null;
    SND.fly = chop.on && !open ? chop.rpm : 0; SND.flyP = chop.power; SND.flyD = chop.flying ? 0 : Math.hypot(chop.x - eye[0], chop.y - eye[1], chop.z - eye[2]);
    SND.air = plane.on && !open ? plane.rpm : 0; SND.airK = 0; SND.airD = plane.flying ? 0 : Math.hypot(plane.x - eye[0], plane.y - eye[1], plane.z - eye[2]);
    if (rc.on && !open) { SND.air = Math.max(0.05, rc.o.rpm); SND.airK = 1 + rc.kind; SND.airD = Math.hypot(rc.o.x - eye[0], rc.o.y - eye[1], rc.o.z - eye[2]); }
    SND.style = drive.style;
    SND.night = L.night;
    if ((ambT -= 1) <= 0) { ambT = 45; SND.amb = place(); }          // (0.20.0 the place's background: looked at about once a second)
    let bd = 1e18, bv = 0, hd = 1e18;
    const M = world.cars ? world.cars.moving : null, ex = eye[0], ez = eye[2];
    if (M && !open) for (let i = 0; i < M.length; i++) { const m = M[i]; if (m.far) continue; const d = (m.x - ex) ** 2 + (m.z - ez) ** 2; if (d < bd) { bd = d; bv = m.v; } if (m.honk && d < hd) hd = d; }
    SND.traffic.d = Math.sqrt(bd); SND.traffic.v = bv; SND.siren = open ? 1e9 : Math.min(heat.siren, copCar() && drive.siren ? 0 : 1e9); SND.rain = weather.rain; SND.wind = weather.wind;   // (0.46.0 his own siren) (0.47.0: the rain and wind were inside the comment: never heard)
    SND.honk = drive.on && !open && camMode === 3 && !seq.on && down(DRIVE, D.horn) && (!copCar() || !sirenOnHorn() || hornT >= 0.3) ? 0 : Math.sqrt(hd);   // (0.46.0: in a police car a tap is the siren, a hold the horn)   // (his own horn too: Settings > Controls)
    SND.foot.speed = camMode === 5 && player.on && !open ? player.speed : 0; SND.foot.phase = player.phase;
    let fd = 1e18; for (let i = 0; i < fire.fires.length; i++) { const f = fire.fires[i]; if (!f.on) continue; const d = (f.x - ex) ** 2 + (f.z - ez) ** 2; if (d < fd) fd = d; }
    if (drive.on && drive.hp <= 0 && drive.fireT >= 0) fd = 0;          // (his own car burning)
    SND.fire = open ? 1e9 : Math.sqrt(fd); SND.heli = open || !heli.on ? 1e9 : Math.sqrt((heli.x - eye[0]) ** 2 + (heli.y - eye[1]) ** 2 + (heli.z - eye[2]) ** 2);                              // (0.10.11: the nearest fire's crackle)
    // (0.11.0) music: the place's own inside; out in the street, an open night club's through its walls within 40 m of the door
    SND.music = ''; SND.musicGain = 0; SND.musicMuffle = 0;
    if (room.on && inside.music) { SND.music = inside.music; SND.musicGain = club.S && club.S.tpl === 'club' ? 0.9 : 0.55; }
    else if (!open && shops.ready && !drive.on) {
        let bd = 1600, B = null;
        for (let i = 0; i < SHOPS.length; i++) { const S = SHOPS[i]; if ((S.kind !== 'club' && S.id !== 'phare') || !S.music) continue; const d = (S.px - ex) ** 2 + (S.pz - ez) ** 2; if (d < bd && isOpen(S, clock.min)) { bd = d; B = S; } }
        if (B) { SND.music = B.music; SND.musicGain = 0.55 * (1 - Math.sqrt(bd) / 40); SND.musicMuffle = 1; }
        else if (!chop.on && !plane.flying && !boats.drive && !radioPlaying()) {       // (0.22.1) else, now and then, music from a building near (src/audio/streetmusic.js)
            if ((strT -= 1) <= 0) { strT = 45; streetPick(ex, ez, clock.min, time); }
            if (streetGain(ex, ez, time) > 0) { SND.music = street.name; SND.musicGain = street.gain; SND.musicMuffle = street.muffle; }
        }
    }
    if (room.on) { SND.rain = 0; SND.wind = 0; SND.traffic.d = 1e9; SND.honk = 1e9; SND.siren = 1e9; SND.lane = true; } else SND.lane = false;   // in the club: the street muffled
    updateSound(SND);
    feelFrame();
    if (drive.hit > sndHit + 0.12) impact(drive.hit, drive.hitKind);   // a knock: as hard as the car's hit, by what was hit (0.20.0)
    sndHit = drive.hit;
    if (drive.on && !open) { if (drive.scrape > 3) scrapeSound(drive.scrape); if (drive.slide > 0.15) skidSound(drive.slide); }
    if (crowd.hits !== sndHits) { sndHits = crowd.hits; snd.lastHit = 0; impact(0.7, 5); }
}
const DBGI = { fps: 0, draws: 0, tris: 0, tiles: 0, building: 0, people: 0, cars: 0, cpu: 0, hidden: 0, labels: null };
function liveFor(ms) { menuLive = Math.max(menuLive, performance.now() + ms); }
let resLock = -1;                // dev: ?res=N keeps one resolution (browser checks)
// once a second: late frames -> one step smaller; 8 good seconds in a row -> one step sharper, but not back to a size that
// was too slow in the last minute (no back and forth)
// (0.16.14, Step 4 item 8: "Detailed 30 steady on the TV") the sun shadows are what Detailed 30 pays most for on the TV: when
// frames come late at 960x540 or below, they go off for the moment (not saved) before the picture gets any smaller, and come
// back after 15 s without late frames (a minute at least after going off). In dev only with ?shauto (the cloud is always late).
let shAuto = false, shAutoT = -1e9, shGood = 0, devLate = -1;
const SH_AUTO = typeof location === 'undefined' || !/[?&]dev\b/.test(location.search) || /[?&]shauto\b/.test(location.search);
function shadowGuard(late) {
    if (!SH_AUTO || !G.shadow || G.fps !== 30 || B.on || resLock >= 0) { shAuto = false; return false; }
    if (!shAuto) { if (late > 0.1 && resIdx >= 5) { shAuto = true; shAutoT = time; shGood = 0; stats.shAuto = (stats.shAuto || 0) + 1; return true; } return false; }
    if (late < 0.02) { if (++shGood >= 15 && time - shAutoT > 60) { shAuto = false; shGood = 0; } } else shGood = 0;
    return false;
}
// (0.23.0, owner: "pay attention to the performance") his own settings on the TV (shadows off, 768x432) were still late in busy
// places: when frames come late at the smallest picture, the far end of the detail comes in for the moment (detailed buildings,
// near cars and near people at 7 / 10 of their distance; not saved) and goes back after 20 s on time, a minute at least after
const DC = { k: 1, at: -1e9, good: 0, n: 0, ppl: new Float32Array(3), car: new Float32Array(3) };
function detailGuard(late) {
    if (!SH_AUTO || G.fps !== 30 || B.on || resLock >= 0 || G.res >= 0) { DC.k = 1; return false; }
    if (DC.k === 1) { if (late > 0.1 && resIdx >= RES.length - 1) { DC.k = 0.7; DC.at = time; DC.good = 0; DC.n++; return true; } return false; }
    if (late < 0.02) { if (++DC.good >= 20 && time - DC.at > 60) { DC.k = 1; DC.good = 0; } } else DC.good = 0;
    return false;
}
function cutDist(out, from) { for (let i = 0; i < 3; i++) out[i] = from[i] * (i ? 1 : DC.k); return out; }   // (only the nearest, dearest level)
// (0.45.0, docs/ULTRA60.md) people's levels by their size on screen: the distances are for a 1080-line picture, nearer on a smaller one
// (a person there has fewer pixels: triangles smaller than a pixel only made the chip shade the clothes several times per pixel)
function pplDist() { cutDist(DC.ppl, G.pplL); const k = Math.min(1, picSize()[1] / 1080); DC.ppl[0] *= k; DC.ppl[1] *= k; return DC.ppl; }
// (0.78.0) the Console level: its size (src/engine/conlevel.js), what it held last time (saved, for this chip only) and the bench's numbers as a start
const CONK = { v: null, gpu: '' };
function conPick() {
    if (!CONK.gpu) { CONK.gpu = gpuName().slice(0, 60); const k = MyPC.load('conr', null); CONK.v = k && k.g === CONK.gpu ? k : { g: CONK.gpu, a: -1, b: -1 }; }
    const o = MyPC.load('conb', null); conStart(resLock >= 0 ? RES_W[resLock] : S.res, S.fps, CONK.v, o && String(o.gpu).slice(0, 60) === CONK.gpu ? o : null);
}
function conAuto(late) {
    if (resLock >= 0) return;
    if (S.a60 && !B.on && !CONL.fixed && !menuState.open) {               // (an Xbox: 60 tried by itself, as on the ordinary levels)
        const a = auto60(late, CONL.i <= 5 ? 0 : 9);
        if (a === 'try' || a === 'back') { S.fps = a === 'try' ? 60 : 30; if (a === 'back') { S.a60 = 0; saveSettings(); } derive(S, G, tier, devKind); conPick(); hudText(); return; }
        if (a === 'keep') { S.a60 = 0; saveSettings(); }
    }
    if (conAdapt(late, time, performance.now() - resLoadT < 10000)) { hudText(); return; }
    const k = S.fps === 60 ? 'b' : 'a'; if (CONL.calm >= 20 && !CONL.fixed && CONK.v[k] !== CONL.i && !A60.trying) { CONK.v[k] = CONL.i; if (!devGfx) MyPC.save('conr', CONK.v); }
}
function adapt() {
    let late = stats.lateN ? stats.late / stats.lateN : 0;
    if (devLate >= 0) late = devLate;
    stats.lateShown = late; stats.late = 0; stats.lateN = 0;
    if (DIAG.hdr) { conAuto(late); return; }
    if (shadowGuard(late)) return;                                  // (the shadows went off: the resolution waits a second)
    if (detailGuard(late)) { hudText(); return; }
    if (S.a60 && !B.on && resLock < 0 && G.res < 0 && !shAuto && DC.k === 1 && !menuState.open) {   // (0.73.0 an Xbox: 60 by itself where it keeps up)
        const a = auto60(late, resIdx);
        if (a === 'try' || a === 'back') {
            const up = a === 'try'; S.fps = up ? 60 : 30; if (!up) { S.a60 = 0; saveSettings(); }
            derive(S, G, tier, devKind); if (up) { A60.res = resIdx; resIdx = Math.max(resIdx, 2); } else resIdx = A60.res;   // (back: the picture as it was)
            resGood = 0; resBadIdx = -1; hudText(); return;
        }
        if (a === 'keep') { S.a60 = 0; saveSettings(); }
    }
    if (resLock >= 0) { resIdx = resLock; return; }
    if (B.on && B.lockRes >= 0) { resIdx = B.lockRes; return; }
    if (G.res >= 0) { resIdx = G.res; return; }
    if (late > 0.1 && resIdx < RES.length - 1) { resBadIdx = performance.now() - resLoadT < 10000 ? -1 : resIdx; resBadT = time; resIdx++; resGood = 0; hudText(); }   // (0.73.0: late right after a loading is the loading's: that size may be tried again as soon as all is on time, not in 5 min)
    else if (late < 0.02) {
        if (++resGood >= 8 && resIdx > G.rTop && !(resIdx - 1 === resBadIdx && time - resBadT < 300))   /* (0.45.5: 5 min, was 1) */ { resIdx--; resGood = 0; hudText(); }
    } else resGood = 0;
}
// (0.76.0) what the picture is cleared to shows only through the sea near the eye (the sky covers the rest): the water's own depth (shaders.js
// seaDepth, tonemap); it was the pale fog
function seaTone(d, k) { const x = d * (L.sky[k] * 1.5 + L.sunCol[k] * 0.1 * Math.max(L.sun[1], 0)); if (DIAG.hdr) return Math.sqrt(x); return Math.sqrt(Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)))); }
// (only where the eye is near enough to see into the water, SEA_FS: 45 m; else the fog as before: a frame shown half drawn is not blue)
function clearSea() { if (eye[1] - world.I.seaY > 46) gl.clearColor(L.fog[0], L.fog[1], L.fog[2], 1); else gl.clearColor(seaTone(0.022, 0), seaTone(0.13, 1), seaTone(0.17, 2), 1); }
function setLight(p) {
    gl.uniform3fv(p.u.u_sunDir, L.sun); gl.uniform3fv(p.u.u_sunCol, L.sunCol); gl.uniform3fv(p.u.u_skyCol, L.sky);
    gl.uniform3fv(p.u.u_gndCol, L.gnd); gl.uniform3fv(p.u.u_fogCol, L.fog); gl.uniform3fv(p.u.u_horizon, L.hor); gl.uniform3fv(p.u.u_zenith, L.zen);
    gl.uniform1f(p.u.u_night, L.night); gl.uniform1f(p.u.u_fogDen, L.den); if (p.u.u_wet) gl.uniform1f(p.u.u_wet, weather.rain); if (p.u.u_litRatio) gl.uniform1f(p.u.u_litRatio, L.lit); if (p.u.u_time) gl.uniform1f(p.u.u_time, time);
    if (p.u.u_wind) { gl.uniform1f(p.u.u_wind, weather.wind); gl.uniform2f(p.u.u_windDir, weather.dirX, weather.dirZ); }
}
function drawMesh(m) { if (!m) return; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); stats.draws++; stats.tris += m.tris; stats.tc[tcat] += m.tris; }
function farOk(m, G) { const dx = m.x - eye[0], dz = m.z - eye[2]; return Math.sqrt(dx * dx + dz * dz) - m.r < G.far || m.r > 2000; }   // the terrain and the sea always
// the far city: per 1 km group, the parts of the tiles that are not loaded (next to each other = one draw)
function drawFar(G, g) {
    const FG = world.farGroups;
    for (let i = 0; i < FG.length; i++) {
        const F = FG[i], m = F.mesh;
        if (!farOk(m, G) || !sphereVisible(PLANES, m.x, m.y, m.z, m.r)) continue;
        const base = m.ranges[g * 2], tl = F.tiles;
        let s = -1, n = 0;
        for (let k = 0; k < tl.length; k++) {
            const T = tl[k], ts = g ? T.s2 : T.s0, tn = g ? T.n2 : T.n0;
            if (!tn || tileReady(T.tile)) { if (n) { drawSub(m, base + s, n); n = 0; } continue; }
            if (n && s + n === ts) n += tn; else { if (n) drawSub(m, base + s, n); s = ts; n = tn; }
        }
        if (n) drawSub(m, base + s, n);
    }
}
function drawSub(m, start, count) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, start * 4); stats.draws++; stats.tris += count / 3; stats.tc[tcat] += count / 3; }
function drawRange(m, g) { if (!m) return; const n = m.ranges[g * 2 + 1]; if (!n) return; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, m.ranges[g * 2] * 4); stats.draws++; stats.tris += n / 3; stats.tc[tcat] += n / 3; }

// visible chunks, nearest first (the chip skips the hidden pixels of what is drawn later)
const VIS = new Int32Array(1024), VISD = new Float32Array(1024), VISN = new Float32Array(1024);      // (VISN: how far its buildings are, for their near shape: chunkFar)
// (0.75.0) what a visible chunk still needs: 1 = some of it lies in the sun's shadow window, 2 = some of it is near enough for the
// surface detail (it ends at 55 m). The rest is drawn by the shorter programs: the same picture, less work a pixel
const VISK = new Uint8Array(1024);
function meshNeeds(m) {
    if (!m) return 0;
    const dx = m.x - eye[0], dy = m.y - eye[1], dz = m.z - eye[2], r = 1 + (m.r + 0.2) / 64;
    const sx = SVP[0] * m.x + SVP[4] * m.y + SVP[8] * m.z + SVP[12], sy = SVP[1] * m.x + SVP[5] * m.y + SVP[9] * m.z + SVP[13];
    return (sx < r && sx > -r && sy < r && sy > -r ? 1 : 0) | (Math.sqrt(dx * dx + dy * dy + dz * dz) - m.r < 55 ? 2 : 0);
}
function chunkNeeds(lod, on) {
    const ch = world.chunks;
    for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]]; VISK[k] = on ? meshNeeds(c.mBase) | meshNeeds(c.mProp) | (VISN[k] < lod && c.m0 ? meshNeeds(c.m0) | meshNeeds(c.m0a) : meshNeeds(c.lod1)) | meshNeeds(c.mBaseA) : 3; }
}
let nVis = 0, shadowSX = 1e9, shadowSZ = 1e9, shadowSY = 1e9, shadowTod = -1;
// At street level the visibility table (tools/build-pvs.mjs) also skips chunks hidden behind the buildings
function collect(G) {
    nVis = 0; stats.pvsCut = 0;
    const ch = world.chunks, far = G.base;
    if (G.pvs) pvsAt(eye[0], eye[1], eye[2]); else pvsAt(0, 1e9, 0);
    for (let i = 0; i < ch.length; i++) {
        const c = ch[i], dx = c.cx - eye[0], dz = c.cz - eye[2], d = Math.sqrt(dx * dx + dz * dz);
        if (d > far && !c.out || !sphereVisible(PLANES, c.cx, eye[1], c.cz, c.vr)) continue;      // (0.84.0, out: the open country's ground whole, as far as its tiles are loaded: they hide the far hills, and on a mountainside the rest was an open strip)
        if (!c.wide && !pvsSees(c.gi, c.gj)) { stats.pvsCut++; continue; }
        let k = nVis++;
        while (k > 0 && VISD[k - 1] > d) { VIS[k] = VIS[k - 1]; VISD[k] = VISD[k - 1]; k--; }
        VIS[k] = i; VISD[k] = d;
    }
    for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]]; VISN[k] = c.wide ? chunkFar(c, eye[0], eye[2]) : VISD[k]; }
}
// the sun's shadow map: buildings' simple shapes, palms, lamps; redrawn only when its window has moved 16 m (cached)
// The new map is drawn into a second one over several frames while the old one is used, then they swap: no frame pays a
// whole redraw (TV 0.1.4: the redraws made Quality 30 late by day). 0.6.7 (Phase 3, "Detailed 30 steady"): a redraw used to
// take 3 frames of ~20-25k caster triangles each (90 % of them lamps, trees, palms, terrace furniture), a spike every 12 m
// that the automatic resolution cannot smooth out; now each frame draws casters up to SHADOW_BUDGET triangles (a redraw
// takes ~8 frames, a quarter of a second), the window moves 16 m before a redraw, and road paint and lamp bulbs (flat or
// tiny) are dropped in the shadow shader. The ground casts nothing.
const SHADOW_BUDGET = 9000, SVPB = mat4(), SJOB = { on: false, k: 0, n: 0, list: new Int32Array(1024), sx: 0, sz: 0, sy: 0, tod: 0, steps: 0 };
function casterTris(c) { return (c.mBase ? c.mBase.ranges[5] / 3 : 0) + (c.mProp ? c.mProp.ranges[5] / 3 : 0) + (c.lod1 ? c.lod1.tris : 0) + (c.mBaseA ? c.mBaseA.tris : 0); }
function shadowPass(fx, fz, fl) {
    const cx = eye[0] + fx / fl * 40, cz = eye[2] + fz / fl * 40;
    const sx = Math.round(cx / 16) * 16, sz = Math.round(cz / 16) * 16, sy = Math.round(eye[1] / 6) * 6;
    const ch = world.chunks;
    if (!SJOB.on) {
        if (sx === shadowSX && sz === shadowSZ && sy === shadowSY && Math.abs(todNow - shadowTod) < 0.02) return;
        SJOB.on = true; SJOB.k = 0; SJOB.steps = 0; SJOB.sx = sx; SJOB.sz = sz; SJOB.sy = sy; SJOB.tod = todNow;
        const E = 64;
        lookAt(SVIEW, sx + L.sun[0] * 200, sy + L.sun[1] * 200, sz + L.sun[2] * 200, sx, sy, sz, 0, 1, 0);
        ortho(SPROJ, -E, E, -E, E, 20, 420); mul(SVPB, SPROJ, SVIEW); frustum(SPLANES, SVPB);
        SJOB.n = 0;
        for (let i = 0; i < ch.length && SJOB.n < SJOB.list.length; i++) { const c = ch[i]; if (sphereVisible(SPLANES, c.cx, eye[1], c.cz, c.vr - 10)) SJOB.list[SJOB.n++] = i; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBack.fb); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    const all = shadowSX === 1e9;                 // the very first map: all at once
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowBack.fb); gl.viewport(0, 0, shadowBack.size, shadowBack.size);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    const a = SJOB.k; let b = a;
    if (all) b = SJOB.n;
    else for (let t = 0; b < SJOB.n && (b === a || t + casterTris(ch[SJOB.list[b]]) <= SHADOW_BUDGET); b++) t += casterTris(ch[SJOB.list[b]]);
    gl.useProgram(P.d.p); gl.uniformMatrix4fv(P.d.u.u_vp, false, SVPB);
    for (let k = a; k < b; k++) { const c = ch[SJOB.list[k]]; drawRange(c.mBase, 2); drawRange(c.mProp, 2); drawMesh(c.lod1); }
    gl.useProgram(P.dA.p); gl.uniformMatrix4fv(P.dA.u.u_vp, false, SVPB);
    for (let k = a; k < b; k++) drawMesh(ch[SJOB.list[k]].mBaseA);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    SJOB.k = b; SJOB.steps++;
    if (b >= SJOB.n) {                           // done: swap
        const t = shadow; shadow = shadowBack; shadowBack = t; SVP.set(SVPB);
        shadowSX = SJOB.sx; shadowSZ = SJOB.sz; shadowSY = SJOB.sy; shadowTod = SJOB.tod; SJOB.on = false;
        stats.shadowFrames++;
    }
}

// inside a room (0.8.1, src/world/interior.js): the room, its people, the effects, in the room's own light (dark, warm, neon:
// a low warm light from above, a dim purple fill, the lit parts at full); nothing of the city
const ROOM_L = { sun: new Float32Array([0.2, 0.95, 0.24]), sunCol: new Float32Array([0.55, 0.42, 0.38]), sky: new Float32Array([0.26, 0.2, 0.32]), gnd: new Float32Array([0.12, 0.09, 0.13]),
    hor: new Float32Array([0.02, 0.02, 0.03]), zen: new Float32Array([0.01, 0.01, 0.02]), fog: new Float32Array([0.015, 0.012, 0.02]) };
const L_SAVE = { sun: new Float32Array(3), sunCol: new Float32Array(3), sky: new Float32Array(3), gnd: new Float32Array(3), hor: new Float32Array(3), zen: new Float32Array(3), fog: new Float32Array(3), den: 0, night: 0, lit: 0 };
function swapLight(into) {
    const RL = club.light || ROOM_L;                                  // (0.11.0: each room's own light, src/world/interior.js TPL)
    for (let i = 0; i < LK.length; i++) { const k = LK[i]; if (into) { L_SAVE[k].set(L[k]); L[k].set(RL[k]); } else L[k].set(L_SAVE[k]); }   // (0.47.0: LK, no array made each call)
    if (into) { L_SAVE.den = L.den; L_SAVE.night = L.night; L_SAVE.lit = L.lit; L.den = 0.004; L.night = 1; L.lit = 1; }
    else { L.den = L_SAVE.den; L.night = L_SAVE.night; L.lit = L_SAVE.lit; }
}
const SHOWN = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, q: new Float32Array([0, 0, 0, 1]), rot: 0 })), TW = new Float32Array(2);
function renderRoom(G) {
    stats.draws = 0; stats.tris = 0; stats.tc.fill(0); tcat = 0;
    const W = post.fb ? post.w : picSize()[0], H = post.fb ? post.h : picSize()[1];
    if (!post.fb && canvas.width !== W) { canvas.width = W; canvas.height = H; }
    if (post.fb) gl.bindFramebuffer(gl.FRAMEBUFFER, post.fb);
    perspective(PROJ, 1.0, W / H, 0.1, 80);
    lookAt(VIEW, eye[0], eye[1], eye[2], look[0], look[1], look[2], 0, 1, 0);
    mul(VP, PROJ, VIEW); invert(INV, VP); frustum(PLANES, VP);
    swapLight(true);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0.008, 0.007, 0.012, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, albedo.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, normals.tex);
    worldProgram(P.texP); drawRange(club.m, 0);
    worldProgram(P.plainP); drawRange(club.m, 2);
    if (club.sign && club.S) {
        worldProgram(P.signP); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, signTexture(club.S)); gl.uniform1i(P.signP.u.u_sign, 6);
        drawMesh(club.sign); gl.activeTexture(gl.TEXTURE0);
    }
    for (let k = 0; k < carKeys; k++) carCount[k] = 0;
    if (club.T && club.T.show) for (let i = 0; i < 3; i++) {          // (0.36.0: the drone shop's three on their tables)
        const D = SHOWN[i]; toWorld(club.T.show[i][0], club.T.show[i][1], TW); D.x = TW[0]; D.z = TW[1]; D.y = club.oy + 0.85;
        const h = club.h + 2.5; D.q[1] = Math.sin(h * 0.5); D.q[3] = Math.cos(h * 0.5);
        fillCraft(1 + i, D, 300, i === 0 ? 'up' : 'nose');
    }
    for (let i = 0; i < club.cars.length; i++) {                     // (0.11.0: his car in the respray garage's booth, its colour live)
        const c = club.cars[i], k = drive.si * 3, d = carData[k], o = carCount[k] * INST, sy = Math.sin(c.h * 0.5), cy = Math.cos(c.h * 0.5);
        d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = c.h; d[o + 4] = c.c[0]; d[o + 5] = c.c[1]; d[o + 6] = c.c[2]; d[o + 7] = (c.c[3] || 0) * 1024;
        d[o + 8] = 0; d[o + 9] = sy; d[o + 10] = 0; d[o + 11] = cy; carCount[k]++;
    }
    if (crowd.ready) {
        livePoses(); fillWeapons();
        const pc = P.cP; gl.useProgram(pc.p); gl.uniformMatrix4fv(pc.u.u_vp, false, VP); gl.uniform3fv(pc.u.u_eye, eye); setLight(pc);
        for (let k = club.cars.length ? 0 : KEY_WPN; k < carKeys; k++) { if (!carCount[k]) continue; gl.bindBuffer(gl.ARRAY_BUFFER, carInst[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, carData[k], 0, carCount[k] * INST); gl.bindVertexArray(carVao[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, carVao[k].count, gl.UNSIGNED_INT, 0, carCount[k]); stats.draws++; }
        const pp = P.pP;
        gl.useProgram(pp.p); gl.uniformMatrix4fv(pp.u.u_vp, false, VP); gl.uniform3fv(pp.u.u_eye, eye); setLight(pp);
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, peopleTex.tex); gl.uniform1i(pp.u.u_alb, 5); gl.uniform1i(pp.u.u_anim, 4);
        fillCrowd(eye, PLANES, pplDist()); const t0 = stats.tris; drawCrowd(stats, pp); stats.tc[5] += stats.tris - t0;
        gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.depthMask(false);
        gl.useProgram(P.pblob.p); gl.uniformMatrix4fv(P.pblob.u.u_vp, false, VP); gl.uniform2f(P.pblob.u.u_blob, 0.42, 0.42); gl.uniform1f(P.pblob.u.u_strength, 0.5); drawCrowdBlobs(stats);
        gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.depthMask(false);
    fx.night = 1; drawFx(VP, VIEW, stats);
    gl.depthMask(true);
    swapLight(false);
}
// (0.77.0) the Console picture (docs/XBOX_TV_PLAN.md step 6, src/engine/post.js): the city drawn with its light kept whole into a picture of its own,
// then finished. Its programs are made the first time it is asked for; a device that cannot goes on with the ordinary picture
let PH = null, PO = null;                                              // (PH: the Console level's programs, PO: the ordinary ones, each made when first needed)
const CU2 = { ao: 0.85, ssr: 0, glow: 0.07, rays: 0, lit: 0, edges: 1, sun: new Float32Array(3), amb: new Float32Array(3), tint: new Float32Array(3), sat: 1.06, con: 0.16 }, CONP = { off: false, want: 0, stale: false, lamp: 5, carD: null, pplD: null };
function hdrSet(on) {
    if (on === DIAG.hdr) return;
    if (on ? !PH : !PO) {
        const old = P; P = {};
        try { programsTogether(() => {
            defs.extra = on ? ['HDR'] : []; programs(); defs.extra = [];
            if (on) { CONP.carD = program(CAR_DEPTH_VS, FLAT_FS, [], 'car depth'); CONP.pplD = program(PEOPLE_VS, FLAT_FS, [], 'people depth'); }
        }); if (on) PH = P; else PO = P; } finally { P = old; defs.extra = []; }
    }
    P = on ? PH : PO; DIAG.hdr = on;
}
// (0.78.0) the sun's shadow far out: a second map, 480 m across, before him; redrawn in pieces when he has gone 48 m, the sun has moved or streets came in
const FARS = { a: null, b: null, on: false, k: 0, list: [], sx: 1e9, sz: 1e9, sy: 1e9, tod: -1, n: 0, t: 0, jx: 0, jz: 0, jy: 0, jt: 0, VP: mat4(), VPB: mat4(), M: mat4() }, FAR_BUDGET = 60000;
const T64 = new Float64Array(16), N64 = new Float64Array(16), X64 = new Float64Array(16), BIAS = new Float64Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]), UNBIAS = new Float64Array([2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, -1, -1, -1, 1]);
// from a place in the first shadow map to the same place in map M2's view (worked out in 64 bits: the places are thousands of metres from the middle)
function shTo(out, M2) { invert(N64, SVP); mul(T64, M2, N64); mul(X64, BIAS, T64); mul(T64, X64, UNBIAS); out.set(T64); }
function farShadow(vx, vz, fl) {
    const F = FARS; if (!F.a) { F.a = shadowTarget(2048, true); F.b = shadowTarget(2048, true); if (!F.a || !F.b) { F.a = null; return; } }
    const sx = Math.round((eye[0] + vx / fl * 140) / 48) * 48, sz = Math.round((eye[2] + vz / fl * 140) / 48) * 48, sy = Math.round(eye[1] / 12) * 12, ch = world.chunks, first = F.tod < 0;
    if (!F.on) {
        if (sx !== F.sx || sz !== F.sz || sy !== F.sy || Math.abs(todNow - F.tod) >= 0.02 || (ch.length !== F.n && time - F.t > 3)) {
            F.on = true; F.k = 0; F.jx = sx; F.jz = sz; F.jy = sy; F.jt = todNow; F.n = ch.length; F.t = time;
            lookAt(SVIEW, sx + L.sun[0] * 420, sy + L.sun[1] * 420, sz + L.sun[2] * 420, sx, sy, sz, 0, 1, 0); ortho(SPROJ, -240, 240, -240, 240, 20, 900); mul(F.VPB, SPROJ, SVIEW); frustum(SPLANES, F.VPB);
            F.list.length = 0; for (let i = 0; i < ch.length; i++) { const c = ch[i]; if (sphereVisible(SPLANES, c.cx, eye[1], c.cz, c.vr - 10)) F.list.push(c); }
            gl.bindFramebuffer(gl.FRAMEBUFFER, F.b.fb); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
        }
    }
    if (F.on) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, F.b.fb); gl.viewport(0, 0, F.b.size, F.b.size); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 5);
        const a = F.k; let b = a, n = 0; for (; b < F.list.length && (first || b === a || n < FAR_BUDGET); b++) { const c = F.list[b]; n += (c.lod1 ? c.lod1.tris : 0) + (c.mBaseA ? c.mBaseA.tris : 0); }
        gl.useProgram(P.d.p); gl.uniformMatrix4fv(P.d.u.u_vp, false, F.VPB); for (let k = a; k < b; k++) drawMesh(F.list[k].lod1);
        gl.useProgram(P.dA.p); gl.uniformMatrix4fv(P.dA.u.u_vp, false, F.VPB); for (let k = a; k < b; k++) drawMesh(F.list[k].mBaseA);
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); F.k = b;
        if (b >= F.list.length) { const q = F.a; F.a = F.b; F.b = q; F.VP.set(F.VPB); F.sx = F.jx; F.sz = F.jz; F.sy = F.jy; F.tod = F.jt; F.on = false; F.list.length = 0; }
    }
    gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_2D, F.a.tex); shTo(F.M, F.VP);
}
// what moves near him, cars and people, into a shadow map of its own, every frame (76 m across, moved in whole points: no shimmer)
const MOVS = { m: null, VP: mat4(), M: mat4(), on: false }, NOST = { draws: 0, tris: 0 };
function moverShadow(vx, vz, fl) {
    if (!MOVS.m) MOVS.m = shadowTarget(2048, false); if (!MOVS.m || !CONP.carD) return false;
    if (crowd.ready) livePoses();
    if (DIAG.cars) fillAllCars();
    const E = 38, sx = eye[0] + vx / fl * 30, sz = eye[2] + vz / fl * 30, sy = eye[1];
    lookAt(SVIEW, sx + L.sun[0] * 200, sy + L.sun[1] * 200, sz + L.sun[2] * 200, sx, sy, sz, 0, 1, 0); const u = 2 * E / 2048; SVIEW[12] = Math.round(SVIEW[12] / u) * u; SVIEW[13] = Math.round(SVIEW[13] / u) * u;
    ortho(SPROJ, -E, E, -E, E, 20, 420); mul(MOVS.VP, SPROJ, SVIEW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, MOVS.m.fb); gl.viewport(0, 0, 2048, 2048); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); gl.disable(gl.CULL_FACE);
    gl.useProgram(CONP.carD.p); gl.uniformMatrix4fv(CONP.carD.u.u_vp, false, MOVS.VP);
    if (DIAG.cars) for (let k = 0; k < carKeys; k++) { const n = carCount[k]; if (!n) continue; gl.bindVertexArray(carVao[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, carVao[k].count, gl.UNSIGNED_INT, 0, n); }
    if (crowd.ready) { const p = CONP.pplD; gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.u_vp, false, MOVS.VP); if (p.u.u_eye) gl.uniform3fv(p.u.u_eye, eye); gl.uniform1i(p.u.u_anim, 4); fillCrowd(eye, PLANES, pplDist()); drawCrowd(NOST, p); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, MOVS.m.tex); shTo(MOVS.M, MOVS.VP); return true;
}
// the Console level off again: its shader set put away, its pictures and maps given back
function conFree() {
    hdrSet(false); postClose();
    for (const m of [FARS.a, FARS.b, MOVS.m]) if (m) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fb); }
    FARS.a = FARS.b = MOVS.m = null; FARS.on = false; FARS.tod = -1; FARS.sx = 1e9; FARS.list.length = 0;
}
// its picture on or off, as the settings say: at the start, and behind a loading screen after a change in the menu (applySettings: CONP.want)
function conRefused(err) {
    CONP.off = true; if (MyPC.apiLevel >= 11) MyPC.report('Tanger City ' + VERSION + ' console picture: ' + err, { w: CONL.cur[0], h: CONL.cur[1], ms: CONL.cur[2], gpu: CONK.gpu });
}
function conSet() { try { hdrSet(true); } catch (x) { conRefused(String(x && x.message || x).slice(0, 300)); } return DIAG.hdr === true; }   // (its shaders; a driver that refuses one even in its simplest form: the ordinary picture)
function conSwitch() {
    const on = G.con && !CONP.off, first = on ? !PH : !PO; CONP.want = 0;
    if (on && conSet()) conPick(); else conFree();
    if (first && shadow) warmShaders();
    if (leaves.k !== (DIAG.hdr ? 1 : 0)) { leaves.k = DIAG.hdr ? 1 : 0; CONP.stale = world.loadedTiles > 0; }                       // (the trees near him are built again once the menu is closed)
}
function conShadow(p) {
    gl.uniform1i(p.u.u_shFar, 14); gl.uniform1i(p.u.u_shDyn, 15); gl.uniformMatrix4fv(p.u.u_shF, false, FARS.M); gl.uniformMatrix4fv(p.u.u_shD, false, MOVS.M);
    gl.uniform3f(p.u.u_shP, 1.4 / (shadow ? shadow.size : 2048), FARS.a && FARS.tod >= 0 ? 1.1 / 2048 : 0, MOVS.m ? 1.3 / 2048 : 0);
}
// the lamps that light the street this frame (post.js passLit): lanterns, head lights, police lights, fires, big flashes
function conLamps() {
    LAMPS.n = 0; const nk = Math.min(1, Math.max(0, (L.night - 0.15) / 0.5)); if (!nk) return;
    const ch = world.chunks;
    const me = myLamps(); if (me.on && me.head > 0) { const hi = me.head === 2, k = nk * (hi ? 13 : 9); lampAdd(me.ox + me.fx * 2, me.oy + 0.8, me.oz + me.fz * 2, hi ? 75 : 42, k, k * 0.93, k * 0.8, 0.95, me.fx, hi ? -0.02 : -0.07, me.fz, hi ? 0.8 : 0.78); }
    for (let i = 0; i < fx.bn && i < 8; i++) { const o = i * 8, b = fx.bd, k = b[o + 3] * nk * 4; if (k > 0.02) lampAdd(b[o], b[o + 1] + 0.3, b[o + 2], 20, b[o + 4] * k, b[o + 5] * k, b[o + 6] * k, -0.9, 0, -1, 0, -1.01); }
    for (let i = 0; i < fire.fires.length; i++) { const F = fire.fires[i]; if (F.on) { const k = nk * 7 * (0.8 + 0.2 * Math.sin(time * 17 + i * 2) * Math.sin(time * 11.3)); lampAdd(F.x, F.y + 1.1, F.z, 15, k, k * 0.46, k * 0.12, -0.9, 0, -1, 0, -1.01); } }
    for (let i = 0, n = 0; i < fx.n && n < 6; i++) if (fx.kind[i] === 0 && fx.life[i] < 0.5 && fx.s1[i] > 0.35) { const k = nk * 6 * (1 - fx.age[i] / fx.life[i]); n++; lampAdd(fx.x[i], fx.y[i], fx.z[i], 7 + Math.min(20, fx.s1[i] * 5), fx.r[i] * k, fx.g[i] * k, fx.b[i] * k, -0.9, 0, -1, 0, -1.01); }
    const C = lampLists();
    for (let l = 0, n = 0; l < C.length; l++) for (let i = 0; i < C[l].length && n < 14; i++) {
        const c = C[l][i]; if (c.on === false || c.x > 1e8 || !(c.lights & 1)) continue; const dx = c.x - eye[0], dz = c.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 4900 || !sphereVisible(PLANES, c.x, c.y, c.z, 24)) continue;
        const sx = Math.sin(c.h), sz = Math.cos(c.h), hl = HALF_L[c.si] || 2, k = nk * 5 * (1 - d2 / 4900); n++; lampAdd(c.x + sx * hl, c.y + 0.75, c.z + sz * hl, 26, k, k * 0.92, k * 0.78, 0.94, sx, -0.07, sz, 0.76);
    }
    for (let k = 0; k < nVis && VISD[k] < 190; k++) {
        const A = ch[VIS[k]].lamps; if (!A) continue;
        for (let i = 0; i < A.length; i += 3) {
            const dx = A[i] - eye[0], dy = A[i + 1] - eye[1], dz = A[i + 2] - eye[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > 130 || !sphereVisible(PLANES, A[i], A[i + 1], A[i + 2], 17)) continue;
            const f = nk * CONP.lamp * Math.min(1, (130 - d) / 40); lampAdd(A[i], A[i + 1] - 0.2, A[i + 2], 20, f, f * 0.71, f * 0.44, 0.72, 0, -1, 0, -0.25);
        }
    }
}
// the Console level's own daylight: its picture holds more light than a screen, so the sun may be strong, the shade cool and deep, the sky blue and
// the haze thin (by night as it is). L is put back after the frame: sounds, the menu's city and the ordinary levels read it
const LUP = { sunCol: [1.3, 1.23, 1.12], sky: [0.98, 1.08, 1.24], gnd: [1.3, 1.22, 1.08], hor: [0.9, 0.97, 1.05], zen: [0.7, 0.86, 1.02], fog: [0.84, 0.94, 1.06] }, LUPK = Object.keys(LUP), LKEEP = new Float32Array(LUPK.length * 3 + 1);
function conLight(on) {
    if (on) LKEEP[LKEEP.length - 1] = L.den;
    const k = 1 - Math.min(1, L.night * 1.2), clear = 1 - weather.fog;
    for (let j = 0, o = 0; j < LUPK.length; j++) { const a = L[LUPK[j]], m = LUP[LUPK[j]]; for (let i = 0; i < 3; i++, o++) if (on) { LKEEP[o] = a[i]; a[i] *= 1 + (m[i] - 1) * k; } else a[i] = LKEEP[o]; }
    L.den = on ? L.den * (1 - 0.4 * clear) : LKEEP[LKEEP.length - 1];
}
const PREVP = { m: new Float64Array(16), e: new Float32Array(3), t: 0, ok: false }, BACK = new Float32Array(16);
function mixAt(a, b, c, k) { return k < 1 ? a + (b - a) * k : b + (c - b) * (k - 1); }
function renderCon(G) {
    const W = CONL.cur[0], H = CONL.cur[1], lite = CONL.cur[3];
    if (!postOpen(W, H, CONL.cur[2])) {                       // (the chip will not: once more without the smooth edges, else the ordinary picture from now on)
        if (!CONP.off && !(CONL.cur[2] && postOpen(W, H, 0))) { conRefused(post.err); conSwitch(); }
        if (CONP.off) { render(G); return; }
        CONL.cur = [W, H, 0, lite];
    }
    hdrSet(true);
    if (canvas.width !== W) { canvas.width = W; canvas.height = H; }
    conLight(true); CARL.noPool = true; render(G); CARL.noPool = false;
    const inside = room.on && club.m, U = CU2, sx = L.sun[0], sy = L.sun[1], sz = L.sun[2], w = VP[3] * sx + VP[7] * sy + VP[11] * sz, wet = inside ? 0 : weather.rain, sea = world.I ? world.I.seaY - eye[1] : -1e4;
    postBegin(PROJ); passGeo();
    passAO();
    U.ssr = !lite && !inside && (wet > 0.05 || sea > -45) ? 1 : 0; if (U.ssr) passSSR(VIEW, wet, sea);
    U.lit = 0; for (let i = 0; i < 3; i++) U.amb[i] = Math.max(0.01, (L.sky[i] + L.gnd[i]) * 0.5 + L.sunCol[i] * 0.3);
    if (!inside) { conLamps(); if (LAMPS.n) { passLit(VIEW, wet); U.lit = 1; } }
    passGlow();
    U.rays = 0;                                                         // the light shafts: only with the sun in front of him, by day, not under clouds
    if (!lite && !inside && w > 0.05 && L.night < 0.6) {
        const x = (VP[0] * sx + VP[4] * sy + VP[8] * sz) / w * 0.5 + 0.5, y = (VP[1] * sx + VP[5] * sy + VP[9] * sz) / w * 0.5 + 0.5, far = Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
        const k = Math.max(0, 1 - Math.max(0, far - 0.5) * 1.6) * (1 - L.night) * (1 - weather.cloud) * 0.35;
        if (k > 0.01) { passRays(x, y, 1); U.rays = k; for (let i = 0; i < 3; i++) U.sun[i] = L.sunCol[i] * 0.3; }
    }
    // the colours of the hour: clear and a little warm by day, golden at sunset, cool at night, dull in the rain
    const h = inside ? 0 : todNow; U.tint[0] = mixAt(1.03, 1.08, 0.97, h); U.tint[1] = mixAt(1.0, 1.0, 1.0, h); U.tint[2] = mixAt(0.98, 0.93, 1.05, h); U.sat = mixAt(1.03, 1.06, 1.04, h) * (1 - wet * 0.12); U.con = mixAt(0.2, 0.2, 0.12, h);
    let from = null; const cut = Math.abs(eye[0] - PREVP.e[0]) + Math.abs(eye[1] - PREVP.e[1]) + Math.abs(eye[2] - PREVP.e[2]) > 9, dt = Math.max(0.004, Math.min(0.1, time - PREVP.t));
    if (cine.on) { const dx = look[0] - eye[0], dy = look[1] - eye[1], dz = look[2] - eye[2]; from = passDof(Math.max(1.2, Math.min(25, Math.sqrt(dx * dx + dy * dy + dz * dz))), 1.5); }
    else if (G.blur && !lite && PREVP.ok && !cut && camMode !== 5) {
        const v = camMode === 3 ? Math.abs(drive.veh.fwdSpeed || 0) : 14, k = Math.min(1, Math.max(0, (v - 7) / 12)) * Math.min(1, 0.013 / dt);
        if (k > 0.03) { invert(N64, VP); mul(T64, PREVP.m, N64); BACK.set(T64); from = passMove(BACK, k); }
    }
    for (let i = 0; i < 16; i++) PREVP.m[i] = VP[i]; for (let i = 0; i < 3; i++) PREVP.e[i] = eye[i]; PREVP.t = time; PREVP.ok = true;
    passFinal(U, from);
    postEnd(); conLight(false);
}
function renderAny(G) { if (DIAG.hdr) renderCon(G); else render(G); }
function cullSet(bit) { if (DIAG.cull & bit) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); }
function render(G) {
    if (room.on && club.m) { SJOB.on = false; renderRoom(G); return; }
    stats.draws = 0; stats.tris = 0; stats.tc.fill(0); tcat = 7;
    const W = post.fb ? post.w : picSize()[0], H = post.fb ? post.h : picSize()[1];   // (0.77.0: into a picture of its own: src/engine/post.js)
    if (!post.fb && canvas.width !== W) { canvas.width = W; canvas.height = H; }
    perspective(PROJ, (1.0 - 0.22 * (camMode === 5 ? player.aimK : 0)) / (CAM.on ? CAM.zoom : 1), W / H, camMode === 5 ? (CAM.on && CAM.selfie ? 0.2 : 0.45) : cockpitOn() ? 0.06 : 0.8, 3500);   // (the camera's zoom: 0.14.0)   // (aiming: a little zoom; on foot the near plane closer: the camera can come in close)
    lookAt(VIEW, eye[0], eye[1], eye[2], look[0], look[1], look[2], 0, 1, 0);
    mul(VP, PROJ, VIEW); invert(INV, VP); frustum(PLANES, VP);
    if (COOP.tag || mate.on) mateTag(); else if (COOP.arrowOn) arrowShow(false);                                   // (0.66.0: the friend's name over his head)
    const vx = look[0] - eye[0], vz = look[2] - eye[2], fl = Math.sqrt(vx * vx + vz * vz) || 1;   // (0.14.5: not 'fx', which hid the effects' fx here: their night was always 0)
    const useShadow = G.shadow && !shAuto && shadow && L.night < 0.9, lod = DIAG.detail ? G.lod * DC.k : -1;
    if (pfOn) pf(19);
    if (pfOn) { gtPoll(); gt(0, stats.draws); }
    if (useShadow) { shadowPass(vx, vz, fl); if (DIAG.hdr) farShadow(vx, vz, fl); } else SJOB.on = false;      // (0.22.2: a redraw left half done held the city's loading for good: night, the guard, Settings)
    if (pfOn) pf(13);
    collect(G);
    chunkNeeds(lod, DIAG.split && !DIAG.hdr);
    const dyn = DIAG.hdr && useShadow && moverShadow(vx, vz, fl);      // (0.78.0 Console: cars and people filled in first, for their shadows)
    if (pfOn) { pf(14); gt(12, stats.draws); }
    if (post.fb) gl.bindFramebuffer(gl.FRAMEBUFFER, post.fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    clearSea(); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, albedo.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, normals.tex);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadow ? shadow.tex : null);
    const ch = world.chunks;
    // 1 photo materials: walls, front to back, then the ground
    if (pfOn) gt(1, stats.draws);
    cullSet(1);
    let gfar = pfOn, prog = null;
    for (let k = 0; k < nVis; k++) {
        const need = VISK[k], q = useShadow ? (need & 2 && G.nmap ? P.texQ : need & 1 ? P.texS : P.texP) : P.texP;   // (nearest first: at most a few changes of program)
        if (q !== prog) { prog = q; worldProgram(q); }
        if (gfar && VISD[k] > 150) { gt(13, stats.draws); gfar = false; } const c = ch[VIS[k]], d = VISN[k] < lod && c.m0; tcat = 0; if (VISD[k] < G.cut) drawRange(c.mProp, 0); tcat = d ? 1 : 2; drawRange(d ? c.m0 : c.lod1, 0);
    }
    if (pfOn) gt(14, stats.draws);
    if (prog !== P.texP) worldProgram(P.texP);                        // (the far city: always outside the shadow window)
    tcat = 3; drawFar(G, 0);
    // (0.75.0) the ground, quays and sea walls from both sides: seen from above nothing is saved, and from below or behind (a hillside, a quay
    // across the water) their back is all there is to see
    if (pfOn) gt(15, stats.draws);
    cullSet(0); prog = null; tcat = 0;
    for (let k = 0; k < nVis; k++) { const need = VISK[k], q = useShadow ? (need & 2 && G.nmap ? P.gndQ : need & 1 ? P.gndS : P.gndP) : P.gndP; if (q !== prog) { prog = q; worldProgram(q); } drawRange(ch[VIS[k]].mBase, 0); }
    // 2 plain: paint, lamps, signs, awnings, trunks, road paint, the far ground
    if (pfOn) gt(2, stats.draws);
    cullSet(2);
    prog = null;
    for (let k = 0; k < nVis; k++) {
        const q = useShadow && VISK[k] & 1 ? P.plainS : P.plainP; if (q !== prog) { prog = q; worldProgram(q); }
        const c = ch[VIS[k]]; tcat = 0; if (VISD[k] < G.cut) drawRange(c.mProp, 2); tcat = 1; if (VISN[k] < lod && c.m0) drawRange(c.m0, 2);
    }
    cullSet(0); tcat = 0;
    for (let k = 0; k < nVis; k++) { const q = useShadow && VISK[k] & 1 ? P.plainS : P.plainP; if (q !== prog) { prog = q; worldProgram(q); } drawRange(ch[VIS[k]].mBase, 2); }
    if (prog !== P.plainP) { prog = P.plainP; worldProgram(prog); }
    tcat = 3; drawFar(G, 2); drawRange(world.terrainRing, 2);
    // 2b the shop fronts (src/world/shopfront.js): doors, shutters, sign boards, then the signs' lettered faces
    const FL = fronts.list;
    tcat = 0; for (let i = 0; i < FL.length; i++) { const f = FL[i]; f.vis = (f.x - eye[0]) ** 2 + (f.z - eye[2]) ** 2 < 150 * 150 && sphereVisible(PLANES, f.x, f.y, f.z, 4); if (!f.vis) continue; if (useShadow && prog !== P.plainS) { prog = P.plainS; worldProgram(prog); } drawRange(f.m, 2); }
    let shOn = false; if (!world.town) for (let i = 0; i < SHEETS.length; i++) { const S = SHEETS[i]; S.vis = !!S.mesh && !!S.tex && sphereVisible(PLANES, S.mesh.x, S.mesh.y, S.mesh.z, S.mesh.r); if (S.vis) shOn = true; }
    if (FL.length || shOn) {
        worldProgram(useShadow ? P.signS : P.signP);
        gl.activeTexture(gl.TEXTURE6); gl.uniform1i((useShadow ? P.signS : P.signP).u.u_sign, 6);
        for (let i = 0; i < FL.length; i++) if (FL[i].vis && FL[i].face) { gl.bindTexture(gl.TEXTURE_2D, FL[i].tex); drawMesh(FL[i].face); }   // (0.11.0: each place its own sign)
        if (shOn) for (let i = 0; i < SHEETS.length; i++) if (SHEETS[i].vis) { gl.bindTexture(gl.TEXTURE_2D, SHEETS[i].tex); drawMesh(SHEETS[i].mesh); }   // (step 8: a popular place's panels and signs, one draw each)
        gl.activeTexture(gl.TEXTURE0);
    }
    // 3 glass (near buildings only)
    if (pfOn) gt(3, stats.draws);
    cullSet(4);
    prog = null; tcat = 1;
    for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]]; if (VISN[k] >= lod || !c.m0) continue; const q = useShadow && VISK[k] & 1 ? P.glassS : P.glassP; if (q !== prog) { prog = q; worldProgram(q); } drawRange(c.m0, 1); }
    // 4 the sea: after the people (0.39.0: see-through near the eye)
    // 5 cars, then their soft shadows on the ground
    if (pfOn) gt(4, stats.draws);
    const pc = useShadow ? P.cQ : P.cP;
    gl.useProgram(pc.p); gl.uniformMatrix4fv(pc.u.u_vp, false, VP); gl.uniform3fv(pc.u.u_eye, eye); setLight(pc);
    if (C3.tex && pc.u.u_photo) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, C3.tex); gl.uniform1i(pc.u.u_photo, 7); }   // (his C3's scan photo)
    if (useShadow) { gl.uniformMatrix4fv(pc.u.u_shadowVP, false, SVP); gl.uniform1i(pc.u.u_shadow, 2); if (pc.u.u_shF) conShadow(pc); }
    if (pc.u.u_flash) gl.uniform1f(pc.u.u_flash, policeFlash());          // the police light bars' phase
    if (pc.u.u_myT) gl.uniform1f(pc.u.u_myT, time - HL.enterT);           // (his tail lights' start-up, 0.9.3)
    if (pc.u.u_dbg) gl.uniform1f(pc.u.u_dbg, CARDIAG.view);              // (0.17.9 Developer tools > Car shader view)
    carU = pc.u; fpvSet = -1; heliSet = -1;
    if (pfOn) pf(15);
    if (crowd.ready && !dyn) livePoses();
    if (pfOn) pf(16);
    if (DIAG.cars) { if (!dyn) fillAllCars(); drawCars(); } else for (let k = 0; k < carKeys; k++) carCount[k] = 0;
    if (pfOn) pf(17);
    // 6 people (skinned on the GPU), then the soft shadows of cars and people on the ground
    if (pfOn) gt(5, stats.draws);
    cullSet(16);
    crowd.drawn = 0;
    if (crowd.ready) {
        const pp = useShadow ? P.pQ : P.pP;
        gl.useProgram(pp.p); gl.uniformMatrix4fv(pp.u.u_vp, false, VP); gl.uniform3fv(pp.u.u_eye, eye); setLight(pp);
        if (useShadow) { gl.uniformMatrix4fv(pp.u.u_shadowVP, false, SVP); gl.uniform1i(pp.u.u_shadow, 2); if (pp.u.u_shF) conShadow(pp); }
        gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, peopleTex.tex); gl.uniform1i(pp.u.u_alb, 5); gl.uniform1i(pp.u.u_anim, 4);
        if (!dyn) fillCrowd(eye, PLANES, pplDist()); const t0 = stats.tris; drawCrowd(stats, pp); stats.tc[5] += stats.tris - t0;
    }
    if (pfOn) { pf(18); gt(6, stats.draws); }
    cullSet(0);
    worldProgram(P.sea); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);   // 4 the sea, see-through near the eye (0.39.0)
    drawRange(world.sea, 3); gl.disable(gl.BLEND);
    gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.depthMask(false);
    gl.useProgram(P.blob.p); gl.uniformMatrix4fv(P.blob.u.u_vp, false, VP); gl.uniform1f(P.blob.u.u_strength, 0.55 * (1 - L.night * 0.5) * (dyn ? 0.6 : 1)); gl.uniform2f(P.blob.u.u_blob, 1.15, 2.55);
    for (let k = 0; k < KEY_WHEEL; k++) if (carCount[k] && !bikeKey(k)) { gl.bindVertexArray(blobVao[k]); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, carCount[k]); stats.draws++; }
    gl.uniform2f(P.blob.u.u_blob, 0.42, 1.12);                                                       // two-wheelers: a narrow one
    for (let k = 0; k < KEY_WHEEL; k++) if (carCount[k] && bikeKey(k)) { gl.bindVertexArray(blobVao[k]); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, carCount[k]); stats.draws++; }
    if (crowd.ready) { gl.useProgram(P.pblob.p); gl.uniformMatrix4fv(P.pblob.u.u_vp, false, VP); gl.uniform2f(P.pblob.u.u_blob, 0.42, 0.42); gl.uniform1f(P.pblob.u.u_strength, 0.5 * (1 - L.night * 0.5) * (dyn ? 0.4 : 1)); drawCrowdBlobs(stats); }   // (0.9.7: on the ground under them)
    gl.disable(gl.BLEND); gl.depthMask(true);
    // 7 cut-outs: palm fronds, railings
    if (pfOn) gt(7, stats.draws);
    prog = null; tcat = 6;
    for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]], q = useShadow && VISK[k] & 1 ? P.cutS : P.cutP; if (q !== prog) { prog = q; worldProgram(q); } if (VISD[k] < G.cut) drawRange(c.mBaseA, 4); if (VISN[k] < lod && c.m0a) drawRange(c.m0a, 4); }
    // 8 the sky where nothing was drawn
    if (pfOn) gt(8, stats.draws);
    gl.useProgram(P.sky.p); gl.uniformMatrix4fv(P.sky.u.u_invVP, false, INV); setLight(P.sky);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, clouds); gl.uniform1i(P.sky.u.u_clouds, 3);
    gl.uniform1f(P.sky.u.u_cover, Math.max(weather.cloud, weather.rain)); gl.uniform1f(P.sky.u.u_veil, Math.min(1, weather.fog * 1.1)); gl.uniform2f(P.sky.u.u_cloudOff, weather.cloudX, weather.cloudZ);
    gl.depthMask(false); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); stats.draws++;
    // 8b traffic lights' lamps (and their halos at night); the effects (blood, flashes, sparks, the lock-on marker)
    if (pfOn) gt(9, stats.draws);
    drawSignals(world.time, eye, PLANES, VP, L.fog, L.den, L.night, stats);
    if (L.night > 0.15 || (drive.on && (HL.brake || HL.rev))) drawCarLights(VP, eye, VIEW, L.den, L.night, myLamps(), lampLists(), PLANES, time, stats);   // (0.9.3)
    fx.night = L.night; fx.cine = cine.on; placeMarks(); drawFx(VP, VIEW, stats); if (circ.C) drawGates(gl, P.glow, VP, eye, L.night, L.den, drawMesh); drawMarkers(VP, VIEW, eye, stats);
    drawRain(VP, VIEW, eye, time, L.night, stats);
    // 9 light pools at night
    if (pfOn) gt(10, stats.draws);
    if (L.night > 0.2) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(P.glow.p); gl.uniformMatrix4fv(P.glow.u.u_vp, false, VP); gl.uniform3fv(P.glow.u.u_eye, eye);
        gl.uniform1f(P.glow.u.u_night, L.night); gl.uniform1f(P.glow.u.u_fogDen, L.den);
        gl.depthMask(false);                                          // (0.9.4: the signals / car lights / effects leave depth writing on: a pool
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -8);   //  wrote its depth and hid the parts of its neighbours behind it, in hard
        for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]]; if (c.mGlow && VISD[k] < 240) drawMesh(c.mGlow); }   //  straight shapes where lamps stand close: the Corniche)
        for (let k = 0; k < nVis; k++) { const c = ch[VIS[k]]; if (c.gf) { gl.uniform1f(P.glow.u.u_fogDen, L.den * 0.2); drawMesh(c.mGlow); } }   // (0.88.0: the other coast's lights, seen through the haze from the middle of the strait)
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND);
    }
    gl.depthMask(true);
    if (pfOn) gt(11, stats.draws);
}
// (0.10.1, the phone's WAiNK) the vehicle in the middle of the screen within 40 m, in sight: its record into SCAN
const SCAN = { rec: null, d: 0, kind: '' };
let hackAim = null;                     // (0.34.0: the car he just tried: WAiNK holds on to it while he stays beside it)
function scanList(L, kind, fx, fy, fz) {
    for (let i = 0; i < L.length; i++) {
        const c = L[i]; if (!c || c.x > 1e8 || (kind === 'police' && !c.mode)) continue;
        const dx = c.x - eye[0], dy = c.y + 0.8 - eye[1], dz = c.z - eye[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > 40 || d < 1.5) continue;
        const cs = (dx * fx + dy * fy + dz * fz) / d; if (cs < 0.975) continue;
        const sc = (1 - cs) * 400 + d * 0.05; if (sc < SCAN.s) { SCAN.s = sc; SCAN.rec = c; SCAN.d = d; SCAN.kind = kind; }
    }
}
function scanCar() {
    const fx0 = look[0] - eye[0], fy0 = look[1] - eye[1], fz0 = look[2] - eye[2], l = Math.sqrt(fx0 * fx0 + fy0 * fy0 + fz0 * fz0) || 1, fx = fx0 / l, fy = fy0 / l, fz = fz0 / l;
    SCAN.rec = null; SCAN.s = 1e9; const W = world.cars; if (!W) return SCAN;
    if (hackAim) {
        const d = player.on ? Math.hypot(hackAim.x - player.x, hackAim.z - player.z) : 99;
        if (d < 6 && phone.open && W.parked.indexOf(hackAim) >= 0) { SCAN.rec = hackAim; SCAN.d = d; SCAN.kind = 'parked'; return SCAN; }
        if (phone.open) hackAim = null;
    }
    scanList(W.moving, 'traffic', fx, fy, fz); scanList(W.parked, 'parked', fx, fy, fz); scanList(W.left, 'left', fx, fy, fz); scanList(policeCars(), 'police', fx, fy, fz);
    if (SCAN.rec && sightBlocked(eye[0], eye[1], eye[2], SCAN.rec.x, SCAN.rec.y + 0.9, SCAN.rec.z)) SCAN.rec = null;
    return SCAN;
}
function whereText(x, z) {                                // "Rue de la Liberté, Marchan" (the phone's texts)
    const ar = info && info.lang === 'ar', sn = streetAt(x, z, 40), a = areaAt(x, z);
    return (sn ? (ar ? sn.nameAr || sn.name : sn.name) : '') + (sn && a ? (ar ? '، ' : ', ') : '') + (a || '');
}
// ---------------------------------------------------------------- 0.10.2: the phone's messages and feed, from what happened
let parkT = 0;
function parkSeen(x, y, z) { return sphereVisible(PLANES, x, y + 0.7, z, 3); }   // (a parked vehicle never appears in sight)
let phoneEvT = 0, evIdx = -1, evWins = -1, evScan = -1, evWx = -1, evBank = -1, evLostT = -1e9;
const evW = new Int16Array(8);
// (0.16.13) a mission starts: its giver's line from what they remember of him, under the title
function memStart(M) {
    const L = memLine(M); if (!L) return;
    const lines = t['mem_' + L[0]] || [''], N = story.text && story.text.names;
    const line = lines[story.idx % lines.length].replace('%m', (story.text && story.text[L[1] + '.title']) || '').replace('%d', L[2]);
    mission.bannerSub = (N && N[L[3]] ? N[L[3]] + ':  ' : '') + '“' + line + '”'; mission.bannerT = Math.max(mission.bannerT, 6);
}
function giverOf(M) { for (const S of M.steps) if (S[0] === 'say' && S[1] !== 'rayan') return S[1]; return ''; }
function inviteNext(call) {
    const D = story.data, M = D && D.missions[story.idx]; if (!M || !Array.isArray(M.start)) return;
    const g = giverOf(M); if (!g) return;
    wuAdd(g, { k: M.id + '.brief', st: 1, x: M.start[0], z: M.start[1], inv: story.idx, m: clock.min });
    if (call) wuCall(g, story.idx, 18);
}
function passed(j) {
    const M = story.data.missions[j], g = M && giverOf(M); if (!g) return;
    let last = ''; for (const S of M.steps) if (S[0] === 'say' && S[1] === g) last = S[2];
    if (last) wuAdd(g, { k: last, st: 1, m: clock.min });
}
function phoneEvents() {
    const now = world.time;
    if (story.data && isCriminal()) {                                          // the story: the giver's last line, the next one's call and briefing
        if (evIdx < 0) { evIdx = story.idx; if (!wu.order.length) inviteNext(false); }
        else if (story.idx > evIdx) { for (let j = evIdx; j < story.idx; j++) passed(j); evIdx = story.idx; inviteNext(true); }
        else if (story.idx < evIdx) evIdx = story.idx;
    }
    if (story.cur && wu.call && wu.call.who === 'boss') wu.call = null;      // (at the station already: the case begun, no more ringing)
    if (story.data && story.which === 'badge') {                            // (0.43.0) the commissioner rings with today's case
        const D = story.data, M = D.missions[story.idx], open = !!M && !story.cur && caseOpen();
        if (open && caseRang !== career.day) { caseRang = career.day; const d = stationDoor(); wuAdd('boss', { k: M.id + '.brief', st: 1, x: d[0], z: d[1], inv: story.idx, m: clock.min }); wuCall('boss', story.idx, 18); }
    }
    const J = jobs.wanted;                                    // the export list: a new car on it (Mourad writes)
    for (let i = 0; i < J.length && i < 4; i++) {
        const v = J[i].si * 16 + J[i].p;
        if (evW[i] && evW[i] !== v + 1 && isCriminal()) { const M = SHOPS.find(q => q.id === 'mourad'); wuAdd('mourad', { k: 'wu_newList', p: [J[i].si, J[i].p], x: M ? M.px || M.x : 0, z: M ? M.pz || M.z : 0, m: clock.min }); }
        evW[i] = v + 1;
    }
    if (evWins < 0) evWins = jobs.wins; else if (jobs.wins > evWins) { evWins = jobs.wins; wuAdd('ring', { k: 'wu_ring', p: jobs.foeName || '', m: clock.min }); const R = jobs.venue || SHOPS.find(q => q.id === 'ring'); if (R) snQueue('ring', R.px || R.x, R.pz || R.z, whereText(R.px || R.x, R.pz || R.z), 20, now); }
    if (evScan < 0) evScan = scan.ver;                         // the police radio's events: people post about them (never his name)
    else if (scan.ver !== evScan) {
        const n = Math.min(scan.ver - evScan, scan.log.length); evScan = scan.ver;
        for (let i = n - 1; i >= 0; i--) {
            const e = scan.log[i], w = whereText(e.x, e.z), d = 8 + Math.random() * 30;
            if (e.k === 'crime' && (e.a === 2 || e.a === 3 || e.a === 10)) snQueue('shots', e.x, e.z, w, d, now);
            else if (e.k === 'crime' && (e.a === 7 || e.a === 11)) snQueue('crash', e.x, e.z, w, d, now);
            else if (e.k === 'level' && e.a >= 2) snQueue('chase', e.x, e.z, w, d, now);
            else if (e.k === 'heli') snQueue('heli', e.x, e.z, w, d, now);
            else if (e.k === 'block') snQueue('block', e.x, e.z, e.road ? ((info && info.lang === 'ar' ? e.road.nameAr : '') || e.road.name) : w, d, now);
            else if (e.k === 'lost') { if (Math.random() < 0.5) snQueue('quiet', e.x, e.z, w, 30 + d, now); if (now - evLostT > 600) { evLostT = now; wuAdd('ilyas', { k: 'wu_lost', m: clock.min }); } }
        }
    }
    const me = player.on ? player : drive.on ? { x: drive.veh.px, z: drive.veh.pz } : { x: eye[0], z: eye[2] };
    if (evWx < 0) evWx = weather.ver; else if (weather.ver !== evWx) {   // the weather turning
        evWx = weather.ver; const k = ['clear', 'clear', 'rain', 'fog', 'wind'][weather.kind];
        if (Math.random() < 0.7) snQueue(k, me.x, me.z, areaAt(me.x, me.z) || t.city, 20 + Math.random() * 60, now);
    }
    const hr = Math.floor(clock.min / 60);                    // once a game hour: the time of day at a real place
    if (sn.hour < 0) sn.hour = hr; else if (hr !== sn.hour) {
        sn.hour = hr;
        const k = hr >= 6 && hr < 10 ? 'morning' : hr >= 12 && hr < 14 ? 'noon' : hr >= 17 && hr < 19 ? (Math.random() < 0.6 ? 'sunset' : 'traffic') : hr >= 21 || hr < 2 ? 'night' : hr === 8 || hr === 16 ? 'traffic' : '';
        if (k && Math.random() < 0.6) { const P = world.I.places, i = 1 + Math.floor(Math.random() * (P.length - 1)); snQueue(k, P[i][2], P[i][3], placeLabel(i), 5 + Math.random() * 40, now); }
    }
    if (evBank < 0) evBank = bank.ver; else if (bank.ver !== evBank) {   // his businesses, the races: the city talks
        evBank = bank.ver; const e = bank.log[0];
        if (e && (e.k === 'biz' || e.k === 'upgrade')) { const B = SHOPS.find(q => q.id === e.w); if (B) snQueue('cafe', B.px || B.x, B.pz || B.z, t['sh_' + B.id], 30, now); }
        else if (e && e.k === 'race') { const B = SHOPS.find(q => q.id === e.w); if (B) snQueue('race', B.px || B.x, B.pz || B.z, whereText(B.px || B.x, B.pz || B.z), 15, now); }
    }
    snStep(now);
    const v = wu.ver + bank.ver + sn.ver + Math.floor(fit.steps / 250);   // (Fitness: every 250 steps)                     // saved a few seconds after something changed (MyPC.save is not per frame)
    if (v !== evSaveV && now - evSaveT > 8) { evSaveV = v; evSaveT = now; savePhone(); }
}
let evSaveV = 0, evSaveT = -1e9, phoneOk = false;                  // (0.47.0 phoneOk: the phone's data loaded, so a save never writes empty data over it)
const phoneKey = () => isPolice() ? 'phone_b' : 'phone';                  // (0.40.0: each career its own messages, bank log, posts)
function loadPhone() { const o = MyPC.load(phoneKey(), null); wuLoad({ th: {} }); bankLoad([]); snLoad({ p: [] }, 0); if (o) { phoneLoad(o); navLoad(o.g); wuLoad(o.w); bankLoad(o.b); snLoad(o.s, 0); fitLoad(o.f); } }
function savePhone() { try { const o = phoneSaveData(); o.g = navSaveData(); o.w = wuSaveData(); o.b = bank.log; o.s = snSaveData(world.time); o.f = fitSaveData(); MyPC.save(phoneKey(), o); } catch (e) { /* standalone without storage */ } }
let emptyVao = null, wantBug = false, shotCanvas = null, toastT = 0;
let loadHideT = 0, hintT = 0, ringT = 0, padOff = null, touchOff = null, kmOff = null, ctxLost = false;   // (0.47.0: the timers onDestroy clears; the controller's listener; the GL context lost)
// (0.47.0: the TV took the chip back: save, stop drawing; 0.72.0: and say so. It used to be a frozen picture with no word, for
// ever when the browser did not give the chip back) Everything drawn is gone with it, so the game starts again from its save
function onCtxLost(e) {
    e.preventDefault(); if (ctxLost) return; ctxLost = true;
    const away = document.hidden || (!raf && !LOAD.on);            // (behind another app, or paused under My PC's menu)
    quitSave(); stopLoop(); try { pauseSound(); releaseHeld(); kmRelease(); kmUnlock(); } catch (x) { /* lost while loading */ }
    MyPC.report(new Error('graphics context lost'), { where: LOAD.on ? 'load' : 'play', kind: devKind, tier, set: code(S), w: picSize()[0], h: picSize()[1], hidden: document.hidden });
    lostAsk({ t, lighter: () => { const L = Object.assign({}, S); return !devGfx && lighter(L, devKind) ? L : null; }, name: (L) => modeText(L, t) + (L.res ? '  ·  ' + valueText(L, 'res', t) : ''),
        save: (L) => MyPC.save(gfxKey(devKind), L), away });
}
function toast(text, ms) { if (!hudToast) return; hudToast.textContent = text; hudToast.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { hudToast.style.display = 'none'; }, ms || 7000); }
// (0.73.0) the graphics chip's name, for the reports (which Xbox it is)
function chipName() { try { const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 120); } catch (e) { return ''; } }
function sendBug(kind, extra) {
    if (!shotCanvas) { shotCanvas = document.createElement('canvas'); shotCanvas.width = 960; shotCanvas.height = 540; }
    shotCanvas.getContext('2d').drawImage(canvas, 0, 0, 960, 540);
    const img = shotCanvas.toDataURL('image/jpeg', 0.7);
    const data = { v: VERSION, mode: modeText(S, TEXT.en), settings: code(S), tod, cam: camMode, view: viewIdx, eye: Array.from(eye, v => +v.toFixed(2)), look: Array.from(look, v => +v.toFixed(2)),
        fps: +stats.fps.toFixed(1), draws: stats.draws, tris: Math.round(stats.tris), people: crowd.drawn, w: picSize()[0], h: picSize()[1], late: +stats.lateShown.toFixed(3), gpuLim: TUNE.limit, even: PACE.snap, cpu: +cpuMs.toFixed(2), upd: +frameUpd.toFixed(2), tc: Array.from(stats.tc, v => +(v / 1000).toFixed(1)), gpuWaits: gpu.waits, gpuLag: gpu.lagN ? +(gpu.lagSum / gpu.lagN).toFixed(2) : 0, gpuLagMax: gpu.lagMax, gpuOff: gpu.off, lite: lite.n ? lite.n + ' ' + lite.why : 0, cars: carDiag(), bad: BAD.n ? BAD.n + ' ' + BAD.why : 0, pos: [player.x, player.y, player.z].map(v => (isFinite(v) ? +v.toFixed(1) : String(v))), times: TIMES, detailCut: [DC.k, DC.n], desync: caps.desync, astc: caps.astc,
        tier: info && info.quality ? info.quality.tier : '?', dev: devKind, a60: S.a60, chip: chipName(), pads: PADS.list.map(p => p.name + ' / ' + p.layout), ua: navigator.userAgent.slice(0, 160), kind, extra };
    if (kind === 'measure' || kind === 'play') MR.status = t.bugSending;
    if (info && info.standalone) { measureStatus(t.bugStandalone, kind); toast(t.bugStandalone + (kind === 'measure' ? '  ·  ' + extra.runs.map(r => Math.round(r.fps)).join(' / ') + ' FPS' : '')); return; }
    if (!(MyPC.apiLevel >= 22) || !MyPC.bug) { measureStatus(t.bugFail + 'old My PC', kind); toast(t.bugFail + 'old My PC'); return; }
    toast(t.bugSending);
    MyPC.bug((kind === 'measure' ? 'Tanger City measure ' : kind === 'play' ? 'Tanger City play ' : kind === 'bench' ? 'Tanger City benchmark ' : 'Tanger City bug ') + VERSION, data, img)
        .then(id => { measureStatus(t.bugSent + id + '  ' + t.give, kind); toast(t.bugSent + id + '  ' + t.give, 60000); }, e => { measureStatus(t.bugFail + ((e && e.code) || 'error'), kind); toast(t.bugFail + ((e && e.code) || 'error')); });
}
function worldProgram(p) {
    gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.u_vp, false, VP); gl.uniform3fv(p.u.u_eye, eye); setLight(p);
    gl.uniform1i(p.u.u_alb, 0); if (p.u.u_nrm) gl.uniform1i(p.u.u_nrm, 1);
    if (p.u.u_shadowVP) { gl.uniformMatrix4fv(p.u.u_shadowVP, false, SVP); gl.uniform1i(p.u.u_shadow, 2); if (p.u.u_shF) conShadow(p); }
}
function bikeKey(k) { return (k >= 12 && k < 18) || (k >= 42 && k < 45) || k === KEY_BODY + 4 || k === KEY_BODY + 5 || k === KEY_BODY + 14; }   // (styles 4, 5: their 3 levels, their ridden bodies) (0.57.0: 14 the police motorbike)
// cars within 200 m: parked + moving, sorted into each style's instance buffer, the near ones in full detail
function fillAllCars() {
    const C = world.cars; if (!C) return;
    for (let k = 0; k < carKeys; k++) carCount[k] = 0;
    CARDIAG.nd = 1e9;
    const CL = cutDist(DC.car, G.carL); fillCars(C.parked, CL, null); fillCars(C.moving, CL, susMoving); fillCars(C.left, CL, null); fillCars(C.police, CL, susPolice);
    if (mate.car && mate.P && mate.P.on && !sharedCar()) fillCars(MATE_CARS, CL, null);   // (0.66.0: the friend's car, drawn where his device has it; 0.67.0: not when we ride in it together: mine is drawn)
    if (drive.on) fillDriven();
    if (carDoor.a > 0.001) fillDoor();
    fillWeapons(); fillHeli(); if (!world.town) { fillBoats(); fillChopper(); fillAir(); fillBays(); }   // (0.58.0: Tangier's boats, helicopter, plane and workshops stay there)
    for (let k = 0; k < carKeys; k++) { if (!carCount[k]) continue; gl.bindBuffer(gl.ARRAY_BUFFER, carInst[k]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, carData[k], 0, carCount[k] * INST); }
}
function drawCars() {
    if (!world.cars) return;
    cullSet(0);                                                       // (0.75.0: cars are drawn from both sides: a rounded panel's smooth normals do not always say which side is out, and it saved 0.3 ms only)
    for (let k = 0; k < carKeys; k++) {
        const n = carCount[k]; if (!n) continue;
        if (carU && carU.u_heli !== undefined) { const hv = k === KEY_HELI || k === KEY_HELI + 1 ? 1 : k === KEY_CHOP || k === KEY_CHOP + 1 ? 2 : 0; if (hv !== heliSet) { gl.uniform1f(carU.u_heli, hv); heliSet = hv; } }   // (0.44.1)
        if (carU && carU.u_fpv) { const f = k === ((drive.mdl | 0) > 1 ? KEY_PMB + drive.mdl - 2 : KEY_BODY + drive.si) && cockpitOn() ? 10 + cabinCut(CAR_STYLES[drive.style]) : 0; if (f !== fpvSet) { gl.uniform1f(carU.u_fpv, f); fpvSet = f; } }   // (0.16.33 his car from inside)
        gl.bindVertexArray(carVao[k].vao); gl.drawElementsInstanced(gl.TRIANGLES, carVao[k].count, gl.UNSIGNED_INT, 0, n);
        stats.draws++; stats.tris += carVao[k].tris * n; stats.tc[4] += carVao[k].tris * n;
    }
    if (heliSet > 0 && carU && carU.u_heli) { gl.uniform1f(carU.u_heli, 0); heliSet = 0; }   // (0.44.1: nothing drawn after it a helicopter)
}
let carU = null, fpvSet = -1, heliSet = -1;
function fillCars(list, D, T) {
    for (let i = 0; i < list.length; i++) {
        const c = list[i], dx = c.x - eye[0], dz = c.z - eye[2], d2 = dx * dx + dz * dz;
        if (d2 > D[2] * D[2] || !sphereVisible(PLANES, c.x, c.y + 0.7, c.z, 3) || !pvsSees(Math.floor((c.x - world.bx) / 64), Math.floor((c.z - world.bz) / 64))) continue;
        const lv = CARDIAG.force ? CARDIAG.force - 1 : d2 < D[0] * D[0] ? 0 : d2 < D[1] * D[1] ? 1 : 2, md = mdlOf(c), k = md > 1 ? KEY_PM + (md - 2) * 3 + lv : c.si * 3 + (lv === 0 && c.si === 10 && !c.own && !CARDIAG.force ? 1 : lv), n = carCount[k]; if (n >= CAR_MAX) continue;
        if (d2 < CARDIAG.nd * CARDIAG.nd) { CARDIAG.nd = Math.sqrt(d2); CARDIAG.ns = c.si; CARDIAG.nl = lv; CARDIAG.nk = k; }   // (0.17.6 the nearest, for bug reports)   // (0.16.30: another's C3 near at its middle level, 15k)
        const d = carData[k], o = n * INST;
        const sk = 1 - (c.dk || 0);                                   // (soot: a damaged or burnt-out car he left, src/sim/wreck.js)
        d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = c.h; d[o + 4] = c.c[0] * sk; d[o + 5] = c.c[1] * sk; d[o + 6] = c.c[2] * sk; d[o + 7] = c.lights + (c.si === 9 ? 8 : 0) + (c.bk > 0 ? 16 : 0) + (c.hp < 75 || c.dk > 0 ? dentOf(c.hp === undefined ? 100 : c.hp, c.dk || 0) * 256 : 0) + (c.si === 10 ? (c.c[3] || 0) * 1024 : 0);   // (0.14.0: dents, broken glass; 0.16.30 the C3's accent)
        const sy = Math.sin(c.h * 0.5), cy = Math.cos(c.h * 0.5);
        if (isBike(c.si)) { const sl = Math.sin(c.lean * 0.5), cl = Math.cos(c.lean * 0.5); d[o + 8] = sy * sl; d[o + 9] = sy * cl; d[o + 10] = cy * sl; d[o + 11] = cy * cl; }   // a bike on its stand (or on its side)
        else if (T) { susTraffic(T, i, c); d[o + 1] += OUTS[4]; d[o + 8] = OUTS[0]; d[o + 9] = OUTS[1]; d[o + 10] = OUTS[2]; d[o + 11] = OUTS[3]; }   // (0.16.32: its body on its springs)
        else { d[o + 8] = 0; d[o + 9] = sy; d[o + 10] = 0; d[o + 11] = cy; }
        carCount[k] = n + 1;
    }
}
// the poses built this frame (src/world/weapons.js holdPose): him and the nearest fighters holding a gun in both hands (a long
// gun, a pistol raised); the rest keep their clips
const LIVE_P = [];
const RAGCAR = { veh: null, style: 'hatch', cg: 0.5 };
let devCruise = null, placed = [], botFrame = 0;
// ---------------------------------------------------------------- the phone's camera (0.14.0, docs/phone_funcs.md 2.6): the back
// camera from his eyes (the right stick looks, the left walks), or a selfie from his outstretched hand; zoom x1-x4; the HUD,
// the minimap and the phone hidden, a viewfinder over the picture; A / OK takes the photo (960x540 + a thumbnail, src/sim/photos.js)
const PH_HELD = new Float32Array([0.0, -0.06, 0.34]), PH_SELFIE = new Float32Array([-0.08, 0.02, 0.6]);
const CAM = { on: false, selfie: false, zoom: 1, want: false, el: null, flashT: 0, msg: '' };
let camThumb = null, camBig = null;
function camOpen() {
    if (!player.on || camMode !== 5) { notify('cam', t.ap_cam, t.cam_foot); return; }
    if (phone.open) openPhone(false);
    CAM.on = true; CAM.zoom = 1; CAM.selfie = false;
    if (!CAM.el) { const e = CAM.el = document.createElement('div'); e.id = 'camui'; e.innerHTML = '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><b></b><span></span><em></em><u></u>'; document.body.appendChild(e); }
    CAM.el.style.display = 'block'; document.body.classList.add('camMode'); camPaint();
    if (photos.ready && photos.store !== 'usb') toast(t.cam_noUsb, 3500);
}
function camClose(back) { if (!CAM.on) return; CAM.on = false; CAM.el.style.display = 'none'; document.body.classList.remove('camMode'); if (back) openPhone(true); }
function camPaint() {
    const e = CAM.el; if (!e) return;
    e.children[4].textContent = (CAM.selfie ? t.cam_selfie : t.cam_back) + '  ·  ' + CAM.zoom.toFixed(CAM.zoom % 1 ? 1 : 0) + '×';
    e.children[5].textContent = PADS.n ? t.cam_hintPad : t.cam_hintRemote;
    e.children[6].textContent = photos.list.length ? t.cam_count.replace('%d', photos.list.length) : '';
}
function camInput(a) {                                                 // the remote / a key: OK shoots, Back returns to the phone, ▲ ▼ zoom, Play flips
    if (a === 'confirm') { CAM.want = true; return true; }
    if (a === 'cancel' || a === 'menu') { camClose(true); return true; }
    if (a === 'up' || a === 'down') { CAM.zoom = Math.max(1, Math.min(4, CAM.zoom + (a === 'up' ? 0.5 : -0.5))); camPaint(); return true; }
    if (a === 'playPause' || a === 'pageUp' || a === 'pageDown') { CAM.selfie = !CAM.selfie; camPaint(); return true; }
    return false;                                                      // (◀ ▶: he turns, as on foot)
}
function camButton(i) {                                                // a controller: A shoots, B back, X flips, D-pad ▲ ▼ zoom
    if (i === 0) CAM.want = true; else if (i === 1) camClose(true); else if (i === 2) { CAM.selfie = !CAM.selfie; camPaint(); }
    else if (i === 12 || i === 13) { CAM.zoom = Math.max(1, Math.min(4, CAM.zoom + (i === 12 ? 0.5 : -0.5))); camPaint(); }
    else return false;
    return true;
}
function camView() {
    const P = player.P, s = P.scale || 1, fx = Math.sin(player.camYaw), fz = Math.cos(player.camYaw), hy = player.y + 1.6 * s;
    if (CAM.selfie) {                                                  // his hand out in front of him, a little to his right, looking back at his face
        const hx = Math.sin(player.h), hz = Math.cos(player.h), rx = -hz, rz = hx;
        eye[0] = player.x + hx * 0.85 + rx * 0.12; eye[1] = hy + 0.08; eye[2] = player.z + hz * 0.85 + rz * 0.12;
        look[0] = player.x; look[1] = hy - 0.02; look[2] = player.z;
    } else {
        eye[0] = player.x + fx * 0.22; eye[1] = hy; eye[2] = player.z + fz * 0.22;
        const pt = Math.tan(Math.max(-0.6, Math.min(0.6, player.camPitch - 0.18)));
        look[0] = eye[0] + fx * 10; look[1] = eye[1] - pt * 10; look[2] = eye[2] + fz * 10;
    }
}
function camCapture() {
    if (!camBig) { camBig = document.createElement('canvas'); camBig.width = 960; camBig.height = 540; camThumb = document.createElement('canvas'); camThumb.width = 240; camThumb.height = 135; }
    camBig.getContext('2d').drawImage(canvas, 0, 0, 960, 540); camThumb.getContext('2d').drawImage(camBig, 0, 0, 240, 135);
    const x = player.x, z = player.z, meta = { t: Math.floor(clock.min), w: Math.round(world.time), place: whereText(x, z), x: Math.round(x), z: Math.round(z), cam: CAM.selfie ? 'selfie' : 'back' };
    camBig.toBlob((big) => { camThumb.toBlob((th) => { if (big && th) photoAdd(big, th, meta).then(() => { camPaint(); }); }, 'image/jpeg', 0.8); }, 'image/jpeg', 0.86);
    { const lx = look[0] - eye[0], ly = look[1] - eye[1], lz = look[2] - eye[2], ll = Math.hypot(lx, ly, lz) || 1; gigPhoto(eye[0], eye[1], eye[2], lx / ll, ly / ll, lz / ll); storyPhoto(eye[0], eye[1], eye[2], lx / ll, ly / ll, lz / ll); vicePhoto(eye[0], eye[1], eye[2], lx / ll, ly / ll, lz / ll); }   // (0.15.2: a photo job, the arc's evidence)
    uiSound('switch'); CAM.flashT = performance.now();
    const f = CAM.el.lastChild; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function rydeSkipNow() { const m = rydeSkip(); if (m) { setClock(clock.min + m); todNow = todOf(clock.min); tod = Math.round(todNow); loadShow(); hudText(); } }
function phoneFpv() { return phone.open && camMode === 5 && player.on && !player.dead && !seq.on && !cine.on && !game.over; }
const HC_T = new Int32Array(24).fill(-9), HC_W = new Int32Array(24), HC_B = new Int32Array(24); let liveTick = 0;   // (0.44.3: the held poses kept a frame)
function livePoses() {
    for (let i = 0; i < LIVE_P.length; i++) LIVE_P[i].live = -1;
    LIVE_P.length = 0;
    RAG_VIEW.planes = PLANES;
    let n = ragdollPoses(0, 8, eye[0], eye[2]);                     // people thrown by vehicles first (src/sim/ragdoll.js; 4 rows left for guns)
    const P = player.P;
    if (P && player.on && (player.swim || player.climb > 0) && !player.dead && P.live < 0) { if (player.climb > 0) buildClimb(P, player.swimPh); else buildSwim(P, player.swimPh, player.swimK); writeRow(P, n); LIVE_P.push(P); n++; }   // (0.25.0)
    if (AR.on || crowd.ready) n += arrestPoses(n, 6, LIVE_P, eye[0], eye[2]);   // (0.52.0: the one in cuffs, the officer's hands)
    n += fightPoses(n, 6, LIVE_P, eye[0], eye[2]);                   // (COMBAT.md) his fight pose, those reacting to a blow
    if (P) {                                                         // (0.74.0) a long gun taken: his arms go to it; put away, or a pistol lowered: they come back
        const holds = player.on && !player.dead && !seq.on && !cine.on && !(phoneHold > 0.001 && !phoneFpv()) && twoHanded(P, arms.cur);
        if (holds && P.held < 0) P.holdK = EASE.on ? 0 : 1; else if (!holds && P.held >= 0) { if (P.on && P.rag < 0 && !player.dead && P.held !== 2) easeFrom(P, HELD, 0.2); P.held = -1; }
    }
    if (CAM.on && CAM.selfie) PH_OFF.set(PH_SELFIE); else PH_OFF.set(PH_HELD);   // (0.14.0: a selfie: his arm out toward the lens)
    if (P && P.live < 0 && player.on && !player.dead && !seq.on && phoneHold > 0.001 && !phoneFpv() && phonePose(P, n, phoneHold * phoneHold * (3 - 2 * phoneHold))) { LIVE_P.push(P); n++; }   // (0.10.4: his phone in his hand)
    else if (P && P.live < 0 && player.on && !player.dead && !seq.on && twoHanded(P, arms.cur) && !cine.on && holdPose(P, arms.cur, n, aimRay.on ? Math.max(-0.9, Math.min(0.9, Math.asin(aimRay.dy))) : arms.aim ? Math.max(-0.5, Math.min(0.5, (player.camPitch - 0.18) * 0.8)) : 0)) { LIVE_P.push(P); n++; };
    const A = agents.list;
    for (let i = 0; i < A.length && n < LIVE; i++) {
        const a = A[i]; if (!a.on || a.inCar || !(a.hostile || a.role === 1)) continue;
        const Q = a.P, dx = Q.rx - eye[0], dz = Q.rz - eye[2]; if (dx * dx + dz * dz > 45 * 45 || !Q.on) continue;
        if (!sphereVisible(PLANES, Q.rx, Q.y + 1, Q.rz, 1.3)) continue;   // (0.44.3: the arm IK only for those on screen: officers round him, behind the camera, were posed each frame for nothing)
        if (Q.live >= 0 || !twoHanded(Q, a.w)) continue;
        // (0.44.3) beyond 18 m the arm IK every other frame: the frame between, the pose built the frame before (weapons.js holdSave)
        const far = dx * dx + dz * dz > 18 * 18 && i < 24;
        if (far && ((liveTick + i) & 1) && HC_T[i] === liveTick - 1 && HC_W[i] === a.w && HC_B[i] === Q.body) { holdLoad(Q, i, n); LIVE_P.push(Q); n++; continue; }
        if (holdPose(Q, a.w, n, 0)) { if (far) { holdSave(i, n); HC_T[i] = liveTick; HC_W[i] = a.w; HC_B[i] = Q.body; } LIVE_P.push(Q); n++; }
    }
    for (let k = 0; k < SNAPS.length && n < LIVE; k++) { const Q = easeOwner(k); if (!Q || !sphereVisible(PLANES, Q.rx, Q.y + 1, Q.rz, 1.3)) continue; buildNow(Q); writeRow(Q, n); LIVE_P.push(Q); n++; }   // (0.74.0: him or a near officer between two poses: src/world/ease.js)
    if (EASE.tap) EASE.tap();
    liveTick++;
    uploadLive(n);
}
// weapons in hands: his (the one he holds) and those of the fighters near the camera, at their right hands; petrol bombs in
// flight (the bottle's mesh, tumbling). His lit bottle: where its rag is, for the flame (src/sim/fire.js)
const WP = new Float32Array(7);
function weaponAt(P, w, mine) {
    if (w < 1 || !P.on || P.down > 0) return;
    const dx = P.rx - eye[0], dz = P.rz - eye[2]; if (dx * dx + dz * dz > 55 * 55 || !sphereVisible(PLANES, P.rx, P.y + 1.2, P.rz, 1)) return;
    if (!weaponPose(P, WP, w)) return;
    if (mine && w === 7) {                                    // the rag: along the bottle's +z (the quaternion turns (0, 0, 1))
        const x = WP[3], y = WP[4], z = WP[5], q = WP[6], L = WEAPON_TIP[6], T = fire.tip;
        T[0] = WP[0] + 2 * (x * z + q * y) * L; T[1] = WP[1] + 2 * (y * z - q * x) * L; T[2] = WP[2] + (1 - 2 * (x * x + y * y)) * L; fire.tipOn = true;
    }
    wpnInst(KEY_WPN + w - 1);
}
function wpnInst(k) {
    const n = carCount[k]; if (n >= CAR_MAX) return;
    const d = carData[k], o = n * INST;
    d[o] = WP[0]; d[o + 1] = WP[1]; d[o + 2] = WP[2]; d[o + 3] = 0; d[o + 4] = 1; d[o + 5] = 1; d[o + 6] = 1; d[o + 7] = 0;
    d[o + 8] = WP[3]; d[o + 9] = WP[4]; d[o + 10] = WP[5]; d[o + 11] = WP[6]; carCount[k] = n + 1;
}
function accInst(k, c) { wpnInst(k); const n = carCount[k]; if (!n || !c) return; const d = carData[k], o = (n - 1) * INST; d[o + 4] = c[0]; d[o + 5] = c[1]; d[o + 6] = c[2]; }
const CST = [0, 0];
const GUNF = (P, w) => weaponAt(P, w, false), HATF = (P, h, c) => { if (accPose(P, h, WP)) accInst(KEY_ACC + h, c); }, CUFFF = (P) => cuffsOn(P, 2);
function cuffsOn(P, n) { if (accPose(P, 13, WP)) wpnInst(KEY_ACC + 13); if (n > 1) { if (accPose(P, 12, WP)) wpnInst(KEY_ACC + 12); if (chainPose(P, WP)) wpnInst(KEY_ACC + 14); } }
function fillWeapons() {
    if (!crowd.ready) return;
    fire.tipOn = false;
    // (0.16.27) what he wears on his head and wrist: while he is drawn and the camera is not his eyes
    { const P = player.P; if (P && P.on && !P.hideCam && !player.dead && !phoneFpv() && !(CAM.on && !CAM.selfie)) for (let i = 0; i < 3; i++) { const a = LOOK.acc[i]; if (a >= 0 && accPose(P, a, WP)) accInst(KEY_ACC + a, LOOK.accCol[i]); } }
    if (arrestBusy()) { if (AR.kind === 'cuff' && AR.A.cuff < 1 && weaponPose(player.P, WP, 0)) wpnInst(KEY_ACC + 15); }   // (0.52.0: the cuffs ready in his hand)
    else if (AR.me > 0) { /* arrested himself: nothing in his hands */ }
    else if (player.on && !player.dead && !seq.on && phoneHold > 0.35 && !phoneFpv() && !(CAM.on && CAM.selfie)) { if (weaponPose(player.P, WP, 0)) accInst(KEY_PHONE, LOOK.caseCol); }   // (a selfie: the phone is the camera)   // (first person: the screen's phone instead)   // (0.10.4: the phone in his hand, the weapon put away)
    else if (player.on && !player.dead && !seq.on && !cine.on && !(arms.cur === 7 && arms.act === 3 && arms.actHit)) weaponAt(player.P, arms.cur, true);   // (the bottle he just threw: in the air)
    const A = agents.list;
    for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.on && !a.inCar && (a.hostile || a.role === 1 || (a.ally && a.w > 0))) weaponAt(a.P, a.w, false); }
    for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.on && !a.inCar && a.cuff > 0 && a.P.on && a.dist < 70) cuffsOn(a.P, a.cuff); }   // (0.52.0: the handcuffs)
    if (AR.me > 0.6 && player.P && player.P.on && !player.P.hideCam) cuffsOn(player.P, 2);
    if (mate.w > 0 && !mate.car && mate.P && mate.P.on) weaponAt(mate.P, mate.w, false);   // (0.66.0: the friend's gun in his hands)
    if (mate.on) foesDraw(GUNF, HATF, CUFFF);                          // (0.68.0: his enemies' guns and caps) (0.69.0: his suspects' cuffs)
    for (let i = 0; i < A.length; i++) { const a = A[i]; if (a.on && !a.inCar && a.hat >= 0 && a.P.on && a.dist < 80 && accPose(a.P, a.hat, WP)) accInst(KEY_ACC + a.hat, a.hatC); }   // (0.42.0 the officers' caps and helmets)
    for (let i = 0; i < fire.bottles.length; i++) if (bottlePose(i, WP)) wpnInst(KEY_WPN + 6);
}
// the driver's door open (getting in or out, src/sim/enter.js door): the doorway on the car, the leaf turned on its hinge
function fillDoor() {
    let x, y, z, h, P = drive.paint, sk = 1;
    const c = carDoor.car;
    if (c) { x = c.x; y = c.y; z = c.z; h = c.h; P = c.c; sk = 1 - (c.dk || 0); }
    else if (drive.on) { carOrigin(ORG); x = ORG[0]; y = ORG[1]; z = ORG[2]; h = drive.veh.yaw(); sk = 1 - drivenSoot(); }
    else return;
    if (c ? mdlOf(c) : drive.si === 3 || drive.mdl) return;
    if (TCAR.ready && STYLE_NAMES9[carDoor.si] === 'tesla') return;   // (0.49.0: the Tesla model's doors are part of its body)
           // (0.44.0: a police model's own doors are part of its body)
    const D = doorOf(carDoor.si, carDoor.door); if (!D) return;   // (0.65.0: the door of his seat)
    const cs = Math.cos(h), sn = Math.sin(h), a = carDoor.a * 1.15;
    const put = (key, px, pz, yaw) => {
        const n = carCount[key]; if (n >= CAR_MAX) return;
        const d = carData[key], o = n * INST;
        d[o] = px; d[o + 1] = y; d[o + 2] = pz; d[o + 3] = yaw; d[o + 4] = P[0] * sk; d[o + 5] = P[1] * sk; d[o + 6] = P[2] * sk; d[o + 7] = 0;
        d[o + 8] = 0; d[o + 9] = Math.sin(yaw * 0.5); d[o + 10] = 0; d[o + 11] = Math.cos(yaw * 0.5); carCount[key] = n + 1;
    };
    put(KEY_WAY + carDoor.si * 4 + carDoor.door, x, z, h);
    put(KEY_DOOR + carDoor.si * 4 + carDoor.door, x + D.hx * D.side * cs + D.hz * sn, z - D.hx * D.side * sn + D.hz * cs, h - a * D.side);
}
const STYLE_NAMES9 = ['hatch', 'sedan', 'van', 'police', 'scooter', 'moto', 'pickup', 'suv', 'bus', 'taxi', 'c3', 'truck', 'tipper', 'tesla', 'pmoto'];
// the driven car: its body turned by the physics (pitch and roll too), and four wheels that steer, spin and follow the springs
const ORG = new Float32Array(3);
// the helicopter (src/sim/heli.js): its body tilted with its flight, the rotor spinning on its mast (0.8.4)
const HQ = new Float32Array(4);
function fillHeli() {
    if (!heli.on) return;
    const dx = heli.x - eye[0], dz = heli.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 700 * 700 || !sphereVisible(PLANES, heli.x, heli.y + 1.5, heli.z, 8)) return;
    heliQuat(HQ);
    const kb = KEY_HELI + (d2 > 120 * 120 ? 1 : 0), kr = KEY_HELI + 2, P = heli.army ? HELI_ARMY : HELI_POL, cf = heli.army ? 0 : 2;
    let d = carData[kb], o = carCount[kb] * INST;
    d[o] = heli.x; d[o + 1] = heli.y; d[o + 2] = heli.z; d[o + 3] = 0; d[o + 4] = P[0]; d[o + 5] = P[1]; d[o + 6] = P[2]; d[o + 7] = (L.night > 0.3 ? 1 : 0) + cf;   // (0.44.1: the police's in their colours)
    d[o + 8] = HQ[0]; d[o + 9] = HQ[1]; d[o + 10] = HQ[2]; d[o + 11] = HQ[3]; carCount[kb]++;
    // the mast's top: the body's rotation applied to (0, mast, 0); the rotor: the body's rotation times its spin about y
    const x = HQ[0], y = HQ[1], z = HQ[2], w = HQ[3], m = HELI.mast;
    const ux = 2 * (x * y - w * z) * m, uy = (1 - 2 * (x * x + z * z)) * m, uz = 2 * (y * z + w * x) * m;
    const sh = Math.sin(heli.rot * 0.5), ch = Math.cos(heli.rot * 0.5);
    d = carData[kr]; o = carCount[kr] * INST;
    d[o] = heli.x + ux; d[o + 1] = heli.y + uy; d[o + 2] = heli.z + uz; d[o + 3] = 0; d[o + 4] = 1; d[o + 5] = 1; d[o + 6] = 1; d[o + 7] = 0;
    d[o + 8] = x * ch - z * sh; d[o + 9] = y * ch + w * sh; d[o + 10] = z * ch + x * sh; d[o + 11] = w * ch - y * sh; carCount[kr]++;
}
const HELI_POL = [0.93, 0.94, 0.95], HELI_ARMY = [0.36, 0.4, 0.26];
// (0.21.0) his helicopter (src/sim/chopper.js): the body, the main rotor on its mast, the tail rotor, each spun about its hub
const XQ = new Float32Array(4), XO = new Float32Array(3);
function chopPut(k, x, y, z, qx, qy, qz, qw) {
    const d = carData[k], o = carCount[k] * INST;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = 0.8; d[o + 5] = 0.1; d[o + 6] = 0.08; d[o + 7] = (L.night > 0.3 ? 1 : 0) + (isPolice() ? 2 : 0);   // (0.44.1: an officer's in the police's colours)
    d[o + 8] = qx; d[o + 9] = qy; d[o + 10] = qz; d[o + 11] = qw; carCount[k]++;
}
function fillChopper() {
    if (!chop.on || !CHOP.ready) return;
    const dx = chop.x - eye[0], dz = chop.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 900 * 900 || !sphereVisible(PLANES, chop.x, chop.y + 1.5, chop.z, 8)) return;
    chopperQuat(XQ);
    const x = XQ[0], y = XQ[1], z = XQ[2], w = XQ[3];
    if (!(camMode === 7 && chop.view === 2)) chopPut(KEY_CHOP + (d2 > 90 * 90 ? 1 : 0), chop.x, chop.y, chop.z, x, y, z, w);   // (from the nose: the body not drawn)
    qrotL(XQ, CHOP.main[0], CHOP.main[1], CHOP.main[2], XO);
    let s = Math.sin(chop.rot * 0.5), c = Math.cos(chop.rot * 0.5);
    chopPut(KEY_CHOP + 2, chop.x + XO[0], chop.y + XO[1], chop.z + XO[2], x * c - z * s, y * c + w * s, z * c + x * s, w * c - y * s);
    qrotL(XQ, CHOP.tail[0], CHOP.tail[1], CHOP.tail[2], XO);
    s = Math.sin(chop.trot * 0.5); c = Math.cos(chop.trot * 0.5);
    chopPut(KEY_CHOP + 3, chop.x + XO[0], chop.y + XO[1], chop.z + XO[2], x * c + w * s, y * c + z * s, z * c - y * s, w * c - x * s);
}
// (0.28.0) the airplane (src/sim/flight.js): the body, then its propeller spun about the nose's axis at its hub
function fillCraft(kind, P, far, prop) {
    const K = AIRM.kinds[kind]; if (!K.ready) return;
    const dx = P.x - eye[0], dz = P.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > far * far || !sphereVisible(PLANES, P.x, P.y + 0.5, P.z, 7)) return;
    let key = KEY_AIR; for (let i = 0; i < kind; i++) key += AIRM.kinds[i].n;
    const q = P.q, x = q[0], y = q[1], z = q[2], w = q[3];
    chopPut(key + (d2 > far * far / 100 ? 1 : 0), P.x, P.y, P.z, x, y, z, w);
    for (let i = 0; i < K.hubs.length; i++) {
        const h = K.hubs[i], a = P.rot * 0.5 * (i & 1 ? -1 : 1), s = Math.sin(a), c = Math.cos(a);
        qrotL(q, h[0], h[1], h[2], XO);
        if (prop === 'up') chopPut(key + 2 + i, P.x + XO[0], P.y + XO[1], P.z + XO[2], x * c - z * s, y * c + w * s, z * c + x * s, w * c - y * s);
        else chopPut(key + 2 + i, P.x + XO[0], P.y + XO[1], P.z + XO[2], x * c + y * s, y * c - x * s, z * c + w * s, w * c - z * s);
    }
}
function fillAir() { if (plane.on) fillCraft(0, plane, 1400, 'nose'); if (rc.on) fillCraft(1 + rc.kind, rc.o, 500, rc.kind === 0 ? 'up' : 'nose'); }
// (0.30.0) the RC vehicles, carried in his own cars (src/sim/rc.js): beside one, the talk button (or CH + on the remote)
// opens the trunk: choose with ◀ ▶, A launches; he stands there and the camera goes with it
const pick = { open: false, i: 0 };
function ownCarNear() {
    if (!player.on || camMode !== 5 || !world.cars) return null;
    const L = world.cars.left;
    for (let i = 0; i < L.length; i++) { const q = L[i]; if ((q.own || q.patrol || (rcShop.lend && story.cars.drone && story.cars.drone.c === q.c)) && !q.coop && !q.wreck && (q.x - player.x) * (q.x - player.x) + (q.z - player.z) * (q.z - player.z) < 4.2 * 4.2) return q; }
    return null;
}
function rcOpen(on) {
    if (on && !rcOwned(pick.i)) {                                    // (0.36.0) only what he has bought; nothing yet: where to
        const k = [0, 1, 2].find(rcOwned);
        if (k === undefined) { const S = droneShop(); toast(t.rc_none.replace('%s', S ? shopNameOf(S) : ''), 4000); return; }
        pick.i = k;
    }
    pick.open = on; promptK = '?'; if (on) uiSound('ok');
}
function droneShop() {                                              // the nearest one
    let best = null, bd = 1e18;
    for (let i = 0; i < SHOPS.length; i++) { const S = SHOPS[i]; if (S.kind !== 'drones') continue; const d = (S.px - player.x) ** 2 + (S.pz - player.z) ** 2; if (d < bd) { bd = d; best = S; } }
    return best;
}
function rcButton(a) {                                              // while the trunk is open: 'left' 'right' 'ok' 'back'
    if (a === 'left' || a === 'right') { const d = a === 'left' ? 2 : 1; do pick.i = (pick.i + d) % 3; while (!rcOwned(pick.i)); promptK = '?'; uiSound('ok'); }
    else if (a === 'back') rcOpen(false);
    else if (a === 'ok') { rcOpen(false); rcStart(pick.i); }
}
function rcStart(kind) {
    if (!ownCarNear() || !rcOwned(kind) || !AIRM.kinds[1 + kind].ready) return;
    if (rc.bat[kind] < 8) { toast(t.rh_charging.replace('%d', Math.floor(rc.bat[kind])), 3000); return; }
    setSea(world.I.seaY); rcLaunch(kind, player.x, player.y, player.z, player.h);
    airK = 2; camMode = 7; rcLift = 0; rcHp = player.hp; hudText(); toast(t['rc_' + RC_KINDS[kind]] + (kind < 2 ? '  ·  ' + (rc.o.manual ? t.pl_manual : t.pl_stab) : ''), 2500);
    if (kind < 2 && !jobs.kind && !story.cur) { const h = circuitHint(kind); if (h) hintT = setTimeout(() => toast(h, 4500), 2600); }   // (0.39.0) (0.47.0 hintT: cleared in onDestroy)
}
// (0.39.0) the drone training circuits (src/sim/circuits.js): the gates, the clock on the objective line, a medal's pay
const circPay = (n, id) => { why('drone', id); game.money += n; };
let circHud = false;
function circuits(dt) {
    if (jobs.kind || story.cur) return;
    circuitStep(dt, jobs.best, circPay);
    if (circ.C && rc.on) { mission.obj = circuitText(t); mission.timer = circ.on ? circ.t : -1; circHud = true; }
    else if (circHud) { mission.obj = ''; mission.timer = -1; circHud = false; }
    if (circ.msg) {
        const m = circ.msg; circ.msg = '';
        if (m === 'dc_medal' || m === 'dc_done') { mission.banner = m === 'dc_medal' ? t['medal' + circ.medal] : t.dc_done; mission.bannerSub = fmtTime(circ.last) + '  ·  ' + t.st_best + ' ' + fmtTime(circ.best) + (circ.pay ? '  ·  +' + moneyText(circ.pay) : ''); mission.bannerHead = circ.C ? circ.C.name : ''; mission.bannerT = 5; mission.bannerKind = 'jobpass'; MyPC.announce(mission.banner); saveGame(tod); }
        else toast(t[m] || '', 2500);
    }
}
// the nearest circuit for this drone, said when it goes up (a hint where to fly)
function circuitHint(kind) {
    let bc = null, bd = 1e18; const x = player.x, z = player.z;
    for (const C of CIRCUITS) { if (C.k !== kind) continue; const cx = C.k ? C.w[0][0] : C.x, cz = C.k ? C.w[0][1] : C.z, d = (cx - x) ** 2 + (cz - z) ** 2; if (d < bd) { bd = d; bc = C; } }
    const m = Math.sqrt(bd); return bc ? t.dc_near.replace('%s', info && info.lang === 'ar' ? bc.ar : bc.name).replace('%d', m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m') : '';
}
let rcHp = 0, rcLift = 0;                                           // rcLift: seconds of climb (+) / sink (-) asked on the remote
function rcRemote(d) {                                              // CH + / -: the quadcopter up / down, the plane's throttle
    if (rc.kind === 0) rcLift = d > 0 ? Math.max(0, rcLift) + 0.8 : Math.min(0, rcLift) - 0.8;
    else if (rc.kind === 1) rc.o.thr = Math.max(0, Math.min(1, rc.o.thr + d * 0.25));
}
function rcDone() {                                                 // packed up, broken or out of range: the camera back on him
    if (rc.msg) { toast(t[rc.msg] || '', 3000); rc.msg = ''; }
    airK = 0; camMode = 5; camFrom(eye, look); hudText();
}
function rcInput(dt) {
    sticks();
    const off = cine.on;
    const lx = off ? 0 : AX[0], ly = off ? 0 : AX[1];
    const rx = off ? 0 : AX[2] || (held.right ? 1 : 0) - (held.left ? 1 : 0);
    // (the remote's ▲ ▼: forward for the quadcopter and the car, climb for the plane)
    const ud = (held.up ? 1 : 0) - (held.down ? 1 : 0), ry = off ? 0 : AX[3] || (rc.kind === 1 ? ud : -ud);
    const lift = rcLift > 0 ? 1 : rcLift < 0 ? -1 : 0; rcLift = Math.abs(rcLift) <= dt ? 0 : rcLift - lift * dt;
    const gas = off ? 0 : val(DRIVE, D.accel) - val(DRIVE, D.brake) + lift;
    rcStep(dt, lx, rc.kind === 2 && !AX[1] ? -(held.up ? 1 : 0) + (held.down ? 1 : 0) : ly, rx, rc.kind === 2 ? 0 : ry, gas);
    if (rc.on && rc.o.knock > 0) impact(rc.o.knock * 0.4, 1);
    if (player.hp < rcHp - 0.5 || player.knockT > 0) rcEnd('');      // (hit: his eyes off the little screen)
    circuits(dt);
    rcHp = player.hp;
}
function rcHud() {
    if (!hudSpeedN || !rc.on) return;
    const o = rc.o, bat = rc.bat[rc.kind], far = rc.d / RANGE[rc.kind];
    const bad = far > 0.92 || bat < 10 ? 2 : far > 0.8 || bat < 25 ? 1 : 0;
    const warn = bat <= 0 ? t.rh_wFlat : far > 0.92 ? t.rh_wEdge : bat < 10 ? t.rh_wBat2 : far > 0.8 ? t.rh_wFar : bat < 25 ? t.rh_wBat : '';
    rchud({ t, name: t['rc_' + RC_KINDS[rc.kind]], mode: rc.kind < 2 ? (o.manual ? 2 : 1) : 0, bat, dist: rc.d, range: RANGE[rc.kind], kmh: Math.round(Math.abs(o.v) * 3.6), alt: rc.kind < 2 ? Math.max(0, Math.round(o.y - heightAt(o.x, o.z))) : null, warn, bad });
    if (bad && (rcBeep -= 0.2) <= 0) { rcBeep = bad > 1 ? 0.8 : 3; uiSound('select'); }      // (the transmitter's beep)
    if (!bad) rcBeep = 0;
}
let rcBeep = 0;
function rcHint() {
    const B = (a) => btnOf(DRIVE, a), it = (a, s) => B(a) >= 0 ? '  ·  ' + glyph(B(a)) + '\u00a0' + s.replace(/ /g, '\u00a0') : '';
    return glyph(9) + ' ' + t.h_menu + '  ·  ' + (rc.kind === 2 ? t.rc_c : rc.kind === 1 ? t.pl_sticks : rc.o.manual ? t.rc_qm : t.rc_q) + (rc.kind < 2 ? '  ·  ▲\u00a0' + t.pl_mode.replace(/ /g, '\u00a0') : '') + it(D.cam, t.a_camera) + it(D.exit, t.rc_exit);
}
function flyPlane() { if (!planeNear(plane, player.x, player.z, 6.5)) return; hidePlayer(); plane.flying = true; plane.camInit = false; airK = 1; camMode = 7; hudText(); toast(t.pl_title + '  ·  ' + (plane.manual ? t.pl_manual : t.pl_stab), 2500); }
const EXIT = [0, 0];
function leavePlane(force) {
    if (!force && !planeStopped(plane) && !plane.wet) { toast(t.pl_stop, 2000); return false; }
    const c = Math.cos(plane.h), s = Math.sin(plane.h);
    EXIT[0] = plane.x; EXIT[1] = plane.z;
    for (const side of [2.3, -2.3, 3.6, -3.6]) { const x = plane.x + c * side, z = plane.z - s * side; if (!insideBuilding(x, plane.y + 1, z)) { EXIT[0] = x; EXIT[1] = z; break; } }
    plane.flying = false; plane.thr = 0; airK = 0; placePlayer(EXIT[0], EXIT[1], plane.h); camMode = 5; camFrom(eye, look); hudText(); return true;
}
function leaveAir() { if (airK === 2) rcEnd(''); else if (airK === 1) leavePlane(false); else leaveChopper(); }
function airView() { const o = airK === 2 ? rc.o : airK === 1 ? plane : chop; o.view = (o.view + 1) % 3; o.camInit = false; }
function airMode() {
    const o = airK === 1 ? plane : airK === 2 && rc.kind < 2 ? rc.o : null; if (!o) return;
    o.manual = !o.manual; const s = o.manual ? t.pl_manual : t.pl_stab; toast(s, 2000); MyPC.announce(s); hudText();
}
// a radio transmitter's layout: the left stick throttle (it stays where put) and rudder, the right stick pitch (pull back to
// climb) and roll; ZR / ZL open and close the throttle too. The remote: ▲ ▼ climb / dive, ◀ ▶ bank, CH + / - the throttle
const AX = new Float32Array(4);
function sticks() {
    const gp = MyPC.gamepad;
    for (let i = 0; i < 4; i++) { const v = axis(i), m = Math.abs(v); AX[i] = m > 0.14 ? Math.sign(v) * (Math.min(1, m) - 0.14) / 0.86 : 0; }
}
function planeInput(dt) {
    sticks();
    const off = cine.on, dthr = off ? 0 : Math.max(-1, Math.min(1, -AX[1] + val(DRIVE, D.accel) - val(DRIVE, D.brake)));
    const pit = off ? 0 : AX[3] || (held.up ? 1 : 0) - (held.down ? 1 : 0), rol = off ? 0 : AX[2] || (held.right ? 1 : 0) - (held.left ? 1 : 0);
    stepPlane(plane, dt, dthr, off ? 0 : AX[0], pit, rol);
    if (plane.knock > 0) { impact(plane.knock, 1); buzz(plane.knock, 0.6, 200); }
    if (plane.thump > 0) { impact(plane.thump, 1); buzz(plane.thump, 0.6, 160); if (plane.thump > 0.5) hurtPlayer(plane.thump * 22, plane.x, plane.z); }
    player.x = plane.x; player.z = plane.z; player.y = plane.y; player.h = plane.h;
    if ((plane.wreck || plane.wet) && plane.v < 1.5 && (plane.ground || plane.wet)) { if (plane.wreck) toast(t.pl_wreck, 3000); leavePlane(true); }
}
function planeHud() {
    if (!hudSpeedN) return;
    const k = Math.round(plane.v * 3.6), a = Math.max(0, Math.round(plane.y - heightAt(plane.x, plane.z)));
    if (k !== hudSpeedV) { hudSpeedV = k; hudSpeedN.textContent = k; }
    const u = t.kmh + '  ·  ' + t.hc_alt + ' ' + a + ' ' + t.hc_m + '  ·  ' + t.pl_thr + ' ' + Math.round(plane.thr * 100) + '%';
    if (hudUnit.textContent !== u) hudUnit.textContent = u;
}
function planeHint() {
    const B = (a) => btnOf(DRIVE, a), it = (a, s) => B(a) >= 0 ? '  ·  ' + glyph(B(a)) + '\u00a0' + s.replace(/ /g, '\u00a0') : '';
    return glyph(9) + ' ' + t.h_menu + '  ·  ' + t.pl_sticks + '  ·  ▲\u00a0' + t.pl_mode.replace(/ /g, '\u00a0') + it(D.cam, t.a_camera) + it(D.exit, t.pl_exit);
}
// flying it (camMode 7): a controller's left stick forward / back and turn, gas up, brake down, the right stick looks round;
// the remote: ▲ ▼ forward / back, ◀ ▶ turn, CH + / CH - up or down a step
function chopperInput(dt) {
    const gp = MyPC.gamepad; let ax = 0, ay = 0, rx = 0;
    if (gp || KM.on) { const x = axis(0), y = axis(1), r = axis(2); if (Math.abs(x) > 0.14) ax = Math.sign(x) * (Math.min(1, Math.abs(x)) - 0.14) / 0.86; if (Math.abs(y) > 0.14) ay = Math.sign(y) * (Math.min(1, Math.abs(y)) - 0.14) / 0.86; if (Math.abs(r) > 0.2) rx = r; }
    const turn = ax ? -ax : Math.max(-1, Math.min(1, (held.left ? 1 : 0) - (held.right ? 1 : 0) + (down(DRIVE, D.left) ? 1 : 0) - (down(DRIVE, D.right) ? 1 : 0)));
    const fwd = ay ? -ay : (held.up ? 1 : 0) - (held.down ? 1 : 0);
    const lift = cine.on ? 0 : val(DRIVE, D.accel) - val(DRIVE, D.brake);
    chop.yaw += (-rx * 1.9 - chop.yaw) * Math.min(1, dt * 5);
    stepChopper(dt, cine.on ? 0 : fwd, cine.on ? 0 : turn, lift);
    if (chop.knock > 0) { impact(chop.knock, 1); buzz(chop.knock, 0.6, 200); }
    if (chop.thump > 0) { impact(chop.thump, 1); buzz(chop.thump, 0.5, 140); }
    player.x = chop.x; player.z = chop.z; player.y = chop.y; player.h = chop.h;
}
function chopHud() {                                              // speed, and the height above the ground under it
    if (!hudSpeedN) return;
    const k = Math.round(Math.hypot(chop.vx, chop.vz) * 3.6), a = Math.max(0, Math.round(chop.y - heightAt(chop.x, chop.z)));
    if (k !== hudSpeedV) { hudSpeedV = k; hudSpeedN.textContent = k; }
    if (a !== hudAlt || hudUnit.textContent === t.kmh) { hudAlt = a; hudUnit.textContent = t.kmh + '  ·  ' + t.hc_alt + ' ' + a + ' ' + t.hc_m; }
}
function flyChopper() { if (!chopperNear(player.x, player.z)) return; hidePlayer(); boardChopper(); camMode = 7; hudText(); }
function leaveChopper() {
    if (!canLeave() || !exitSpot(tmp4)) { toast(t.hc_land || '', 2000); return false; }
    chop.flying = false; placePlayer(tmp4[0], tmp4[1], chop.h); camMode = 5; camFrom(eye, look); hudText(); return true;
}
// (0.17.0) the boats on the bay: each within 900 m and in view, near or far
const BQ = new Float32Array(4);
function fillBoats() {
    const BL = boats.list;                                          // (0.47.0: was L, which hid the light L: L.night was undefined, the boats never lit at night)
    for (let i = 0; i < BL.length; i++) {
        const b = BL[i], dx = b.x - eye[0], dz = b.z - eye[2], d2 = dx * dx + dz * dz; if (d2 > 900 * 900 || !sphereVisible(PLANES, b.x, b.y + 0.6, b.z, 5)) continue;
        boatQuat(b, BQ);
        const k = KEY_BOAT + (d2 > 90 * 90 ? 1 : 0), d = carData[k], o = carCount[k] * INST; if (carCount[k] >= 16) continue;
        d[o] = b.x; d[o + 1] = b.y - b.sunk; d[o + 2] = b.z; d[o + 3] = 0; d[o + 4] = b.paint[0]; d[o + 5] = b.paint[1]; d[o + 6] = b.paint[2]; d[o + 7] = L.night > 0.3 ? 1 : 0;
        d[o + 8] = BQ[0]; d[o + 9] = BQ[1]; d[o + 10] = BQ[2]; d[o + 11] = BQ[3]; carCount[k]++;
    }
}
// (0.88.0) beside the ship: her side between the camera and his boat: the camera comes nearer
let hullK = 1;
function hullClear(b, dt) {
    const x = b.x, y = b.y + 2.2, z = b.z; let k = 1; while (k > 0.25 && sightBlocked(x, y, z, x + (eye[0] - x) * k, y + (eye[1] - y) * k, z + (eye[2] - z) * k)) k -= 0.12;
    hullK = k < hullK ? k : Math.min(1, hullK + dt * 0.8); if (hullK >= 1) return;
    eye[0] = x + (eye[0] - x) * hullK; eye[1] = y + (eye[1] - y) * hullK; eye[2] = z + (eye[2] - z) * hullK;
}
// at the wheel of a boat (camMode 6): the car's controls (the stick / arrows steer, gas, brake = reverse); he sits at the console
function boatInput(dt) {
    const b = boats.drive, gp = MyPC.gamepad; let ax = 0;
    if (gp && !GATE.off) { const x = gp.axis(0, PADS.dev), a = Math.abs(x); if (a > 0.12) ax = Math.sign(x) * (Math.min(1, a) - 0.12) / 0.88; }   // (0.70.0 GATE: the menu open in Play together)
    const digital = (held.left ? 1 : 0) - (held.right ? 1 : 0) + (down(DRIVE, D.left) ? 1 : 0) - (down(DRIVE, D.right) ? 1 : 0);
    const steer = ax ? -ax : Math.max(-1, Math.min(1, digital));
    const thr = Math.max(val(DRIVE, D.accel), held.up ? 1 : 0), brk = Math.max(val(DRIVE, D.brake), held.down ? 1 : 0);
    if (cine.on) {                                                 // (0.88.0: a scene on board: she lies still, or sails on by herself (`look` with a speed). The brake was held: she went astern out of the picture)
        const go = cine.sail || 0, k = go ? 1 : Math.max(0, 1 - dt * 6); b.v *= k; b.vs *= k; b.w *= k; stepBoat(b, dt, 0, go && b.v < go ? 0.5 : 0, 0);
    } else stepBoat(b, dt, choice.open ? 0 : -steer, choice.open ? 0.12 : thr, choice.open ? 0 : brk);                 // (0.27.0: stick right turned it left)
    atHelm(b, dt);
    if (b.v > 6 && (boats.wake -= dt) <= 0) {                     // spray off the bow and the wake behind
        boats.wake = 0.035; const sx = Math.sin(b.h), sz = Math.cos(b.h);
        for (let sg = -1; sg <= 1; sg += 2) spawnFx(0, b.x + sx * 1.8 + sz * sg * 1.1, b.y + 0.1, b.z + sz * 1.8 - sx * sg * 1.1, sz * sg * 3, 1.6 + Math.random(), -sx * sg * 3, 0.45, 0.06, 0.22, 0.85, 0.9, 0.95, 6);
        spawnFx(0, b.x - sx * 3.9, b.y, b.z - sz * 3.9, -sx * 2, 0.4, -sz * 2, 0.9, 0.12, 0.55, 0.85, 0.9, 0.95, 2);
    }
}
// (0.88.0) he sits at the wheel, seen (a boat went by itself: nobody was drawn on board since 0.17.0)
function atHelm(b, dt) {
    const fx = Math.sin(b.h), fz = Math.cos(b.h), P = player.P; player.x = b.x + fz * 0.1 + fx * HELM; player.z = b.z - fx * 0.1 + fz * HELM; player.y = b.y + 0.38 + Math.sin(b.pitch) * HELM + Math.sin(b.roll) * 0.1; player.h = b.h;
    if (!P) return; P.on = !game.over; P.hideCam = false; P.x = P.rx = player.x; P.z = P.rz = player.z; P.y = player.y; P.h = P.rh = b.h; P.clip = clipOf('drive'); P.frame = 12; P.w2 = 0;
}
function boardBoat(b) { if (!b) return; hidePlayer(); player.swim = false; boats.drive = b; b.v = 0; boats.camInit = false; camMode = 6; hudText(); }
function leaveBoat() {
    const b = boats.drive; if (!b) return false;
    if (Math.abs(b.v) > 4) { story.toast = t.bt_stop; return false; }
    // (0.25.0, owner: "in the boat I could not get out") by a quay: onto it; anywhere else: over the side, and swim
    const quayBy = alongside(b, 24, tmp4) || landNear(b, tmp4) && Math.hypot(tmp4[0] - b.x, tmp4[1] - b.z) < 14;
    if (!quayBy) { let sd = 1; if (!water(b.x + Math.cos(b.h) * 2.6, b.z - Math.sin(b.h) * 2.6)) sd = -1; tmp4[0] = b.x + Math.cos(b.h) * 2.6 * sd; tmp4[1] = b.z - Math.sin(b.h) * 2.6 * sd; }
    boats.drive = null; b.v = 0; placePlayer(tmp4[0], tmp4[1], b.h); camMode = 5; camFrom(eye, look); hudText(); return true;
}
// ---------------------------------------------------------------- (0.16.33) the view from the driver's seat
const COCK = { yaw: 0, pitch: 0, dev: false };                   // (dev: SK.COCK.dev = true holds yaw / pitch as set)
const CQ = new Float64Array(4), CV = new Float64Array(3), CW = new Float64Array(3), CO = new Float32Array(3);
// (0.16.34, owner: "an action to see what is behind me while the button is held, on foot and in a vehicle")
let wasBack = false;
function lookBack() {
    if (menuState.open || phone.open || seq.on || cine.on || CAM.on) return false;
    if (camMode === 5 && player.on) return !player.aimCam && down(FOOT, F.behind);
    if (camMode === 3 && drive.on) return down(DRIVE, D.behind) || (!cockpitOn() && !KM.on && pad(3) > 0.85);   // (0.59.0: not the mouse pulled down)
    return false;
}
function cockpitOn() { return camMode === 3 && drive.on && !drive.veh.bike && drive.view === 3 && (!seq.on || seq.kind === 2) && !cine.on && !bay.st; }
function qrotL(q, x, y, z, out) {                                  // a local vector turned by q (x, y, z, w)
    const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    out[0] = x + qw * tx + (qy * tz - qz * ty); out[1] = y + qw * ty + (qz * tx - qx * tz); out[2] = z + qw * tz + (qx * ty - qy * tx);
}
function bodyPose() {                                               // the drawn body's origin (CO) and rotation (CQ): the physics, the springs
    const v = drive.veh, R = v.R; carOrigin(CO); susDriven(v);
    CO[0] += R[3] * OUTS[4]; CO[1] += R[4] * OUTS[4]; CO[2] += R[5] * OUTS[4];
    CQ[0] = OUTS[0]; CQ[1] = OUTS[1]; CQ[2] = OUTS[2]; CQ[3] = OUTS[3];
}
// his eyes in the seat; the right stick turns his head (up to ~100° each way, a little up and down), back ahead when let go
function cockpitCamera(eye, look) {
    bodyPose(); mySeat(SEATL);                                       // (0.65.0: from his own seat)
    qrotL(CQ, SEATL[0], SEATL[1] + EYE_UP, SEATL[2] - 0.02, CV);
    eye[0] = CO[0] + CV[0]; eye[1] = CO[1] + CV[1]; eye[2] = CO[2] + CV[2];
    const yaw = drive.behind ? Math.PI * 0.94 : COCK.yaw, cp = Math.cos(COCK.pitch);   // (looking back over his shoulder through the rear window)
    qrotL(CQ, Math.sin(yaw) * cp, Math.sin(COCK.pitch) - 0.07, Math.cos(yaw) * cp, CW);
    look[0] = eye[0] + CW[0] * 10; look[1] = eye[1] + CW[1] * 10; look[2] = eye[2] + CW[2] * 10;
}
function cockpitLook(dt) {                                         // (the fixed step) the right stick -> the head's turn, eased
    if (COCK.dev) return;
    const ty = cockpitOn() ? -pad(2) * 1.75 : 0, tp = cockpitOn() ? -pad(3) * 0.45 : 0, k = 1 - Math.exp(-dt * 9);
    COCK.yaw += (ty - COCK.yaw) * k; COCK.pitch += (tp - COCK.pitch) * k;
}
// q x (rotation about local x by ax) x (rotation about local z by az) -> d[o + 8..11]
function instQ(d, o, ax, az) {
    const sa = Math.sin(ax * 0.5), ca = Math.cos(ax * 0.5), sb = Math.sin(az * 0.5), cb = Math.cos(az * 0.5);
    const bx = sa * cb, by = -sa * sb, bz = ca * sb, bw = ca * cb, qx = CQ[0], qy = CQ[1], qz = CQ[2], qw = CQ[3];
    d[o + 8] = qw * bx + qx * bw + qy * bz - qz * by; d[o + 9] = qw * by - qx * bz + qy * bw + qz * bx;
    d[o + 10] = qw * bz + qx * by - qy * bx + qz * bw; d[o + 11] = qw * bw - qx * bx - qy * by - qz * bz;
}
function cockInst(k, lx, ly, lz, ax, az, r, g, b) {
    const n = carCount[k]; if (n >= CAR_MAX) return; const d = carData[k], o = n * INST;
    qrotL(CQ, lx, ly, lz, CV); d[o] = CO[0] + CV[0]; d[o + 1] = CO[1] + CV[1]; d[o + 2] = CO[2] + CV[2]; d[o + 3] = 0;
    d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = 0; instQ(d, o, ax, az); carCount[k] = n + 1;
}
const HUB = [0, 0, 0];
function fillCockpit(bd) {
    const v = drive.veh; bodyPose(); seatLocal(drive.si, SEATL);
    // the dashboard: in the body's frame
    { const k = KEY_DASH + drive.si, d = carData[k]; for (let i = 0; i < 12; i++) d[i] = bd[i]; d[7] = 0; carCount[k] = 1; }
    const h = wheelHub(SEATL), turn = -v.steerNow * 4.2, hands = Math.max(-0.45, Math.min(0.45, turn));   // (his hands follow the wheel to ~25°, then the rim slides through them; the forearms half as far)
    const sk = player.P.col, top = 1;
    cockInst(KEY_SWHEEL, h[0], h[1], h[2], WHEEL_TILT, turn, 1, 1, 1);
    if (!drive.seat && !seq.on) {                                    // (0.65.0: his hands on the wheel only in the driver's seat)
    cockInst(KEY_HANDS, h[0], h[1], h[2], WHEEL_TILT, hands, sk[0] / 255, sk[1] / 255, sk[2] / 255);
    cockInst(KEY_CUFFS, h[0], h[1], h[2], WHEEL_TILT, hands * 0.5, sk[4] / 255, sk[5] / 255, sk[6] / 255);
    }
    const kmh = Math.abs(v.fwdSpeed) * 3.6, rpm = v.rpm || 0;
    const a0 = -2.356 + Math.min(1, kmh / 200) * 4.712, a1 = -2.356 + Math.min(1, rpm / 7000) * 4.712;
    const SS = CAR_STYLES[drive.style];
    let q = dialAt(SEATL, SS, 0); cockInst(KEY_NEEDLE, q[0], q[1], q[2], 0.25, a0, 1, 1, 1);
    q = dialAt(SEATL, SS, 1); cockInst(KEY_NEEDLE, q[0], q[1], q[2], 0.25, a1, 1, 1, 1);
}
function fillDriven() {
    if (drive.veh.bike) { fillBike(); return; }
    const v = drive.veh, R = v.R; carOrigin(ORG);
    const md = drive.mdl | 0, kb = md > 1 ? KEY_PMB + md - 2 : KEY_BODY + drive.si, kw = KEY_WHEEL + drive.si, P = drive.paint, DW = drive.dims.wheels;
    let d = carData[kb];
    const sk = 1 - drivenSoot(), lit = drive.hp > 0 || drive.fireT >= 0;
    d[0] = ORG[0]; d[1] = ORG[1]; d[2] = ORG[2]; d[3] = v.yaw(); d[4] = P[0] * sk; d[5] = P[1] * sk; d[6] = P[2] * sk; d[7] = (drive.si === 3 || drive.patrol ? 2 + (drive.siren ? 4 : 0) : 0) + (drive.si === 9 ? 8 : 0) + (lit ? myLights() : 0) + dentOf(drive.hp, drivenSoot()) * 256 + (drive.si === 10 ? (P[3] || 0) * 1024 : 0);
    susDriven(v);                                                     // (0.16.32) the body on its springs over the physics' chassis:
    d[0] += R[3] * OUTS[4]; d[1] += R[4] * OUTS[4]; d[2] += R[5] * OUTS[4];   // its heave along up, its pitch / roll (the wheels stay where they are)
    d[8] = OUTS[0]; d[9] = OUTS[1]; d[10] = OUTS[2]; d[11] = OUTS[3]; carCount[kb] = 1;
    if (cockpitOn()) fillCockpit(d);
    d = carData[kw];
    for (let k = 0; k < 4; k++) {
        const w = v.wheels[k], b = DW[k], o = k * INST;
        const lift = (0.1 - (w.contact ? w.travel - 0.25 : 0.12)) * 0.6, x = b.x, y = b.y + lift, z = b.z;
        d[o] = ORG[0] + R[0] * x + R[3] * y + R[6] * z; d[o + 1] = ORG[1] + R[1] * x + R[4] * y + R[7] * z; d[o + 2] = ORG[2] + R[2] * x + R[5] * y + R[8] * z; d[o + 3] = 0;
        d[o + 4] = 1; d[o + 5] = 1; d[o + 6] = 1; d[o + 7] = 0;
        // the wheel's turn: the body's, then the steering (front) about up, then the spin about the axle; the right wheels face out (-x)
        const st = w.front ? v.steerNow : 0, side = b.x < 0 ? 1 : 0, sp = w.spinAngle * (side ? -1 : 1);
        let qx = 0, qy = Math.sin(st * 0.5), qz = 0, qw = Math.cos(st * 0.5);
        if (side) { const ax = qx, ay = qy, az = qz, aw = qw; qx = -az; qy = aw; qz = ax; qw = -ay; }          // x 180° about up
        const sx = Math.sin(sp * 0.5), sw = Math.cos(sp * 0.5);                 // x spin about local x
        const rx = qw * sx + qx * sw, ry = qy * sw + qz * sx, rz = qz * sw - qy * sx, rw = qw * sw - qx * sx;
        d[o + 8] = v.qw * rx + v.qx * rw + v.qy * rz - v.qz * ry; d[o + 9] = v.qw * ry - v.qx * rz + v.qy * rw + v.qz * rx;
        d[o + 10] = v.qw * rz + v.qx * ry - v.qy * rx + v.qz * rw; d[o + 11] = v.qw * rw - v.qx * rx - v.qy * ry - v.qz * rz;
    }
    carCount[kw] = cockpitOn() ? 0 : 4;                               // (0.19.0: from inside they would show through the floor)
}

// the ridden two-wheeler: its body, its front turned about the raked steering axis, two spinning wheels (the front one steered)
function fillBike() {
    const v = drive.veh, R = v.R, B = BIKES[drive.style], P = drive.paint; carOrigin(ORG);
    const kb = KEY_BODY + drive.si, kf = KEY_FRONT + (drive.si === 14 ? 2 : drive.si - 4), kw = KEY_WHEEL + drive.si, fl = L.night > 0.3 && drive.hp > 0 ? 1 : 0, sk = 1 - drivenSoot(), pol = drive.patrol ? 2 + (drive.siren ? 4 : 0) : 0;   // (0.57.0: the police motorbike's front, its flashers with the siren)
    let d = carData[kb];
    d[0] = ORG[0]; d[1] = ORG[1]; d[2] = ORG[2]; d[3] = v.yaw(); d[4] = P[0] * sk; d[5] = P[1] * sk; d[6] = P[2] * sk; d[7] = pol + (drive.hp > 0 ? myLights() : 0) + dentOf(drive.hp, drivenSoot()) * 256 + (drive.si === 10 ? (P[3] || 0) * 1024 : 0);
    d[8] = v.qx; d[9] = v.qy; d[10] = v.qz; d[11] = v.qw; carCount[kb] = 1;
    // the steering: about the axis through the head, leaning back by the rake
    const st = v.steerNow * 0.5, ss = Math.sin(st), sc = Math.cos(st), ca = Math.cos(B.rake), sa = Math.sin(B.rake);
    const sx = 0, sy = ca * ss, sz = -sa * ss, sw = sc;                                  // the steer quaternion (local)
    const fx = v.qw * sx + v.qx * sw + v.qy * sz - v.qz * sy, fy = v.qw * sy - v.qx * sz + v.qy * sw + v.qz * sx;   // body * steer
    const fz = v.qw * sz + v.qx * sy - v.qy * sx + v.qz * sw, fw = v.qw * sw - v.qx * sx - v.qy * sy - v.qz * sz;
    d = carData[kf];
    d[0] = ORG[0] + R[3] * B.hy + R[6] * B.hz; d[1] = ORG[1] + R[4] * B.hy + R[7] * B.hz; d[2] = ORG[2] + R[5] * B.hy + R[8] * B.hz; d[3] = 0;
    d[4] = P[0] * sk; d[5] = P[1] * sk; d[6] = P[2] * sk; d[7] = (drive.hp > 0 ? myLights() : 0) + dentOf(drive.hp, drivenSoot()) * 256 + (drive.si === 10 ? (P[3] || 0) * 1024 : 0); d[8] = fx; d[9] = fy; d[10] = fz; d[11] = fw; carCount[kf] = 1;
    // the front axle: the head + the steered offset down to the axle; the rear axle on the body
    const ay = B.r - B.hy, az = B.wb / 2 - B.hz;                                          // head -> axle, local
    // rotate (0, ay, az) by the steer quaternion (about the raked axis)
    const tx = 2 * (sy * az - sz * ay), ty = 2 * (sz * 0 - sx * az), tz = 2 * (sx * ay - sy * 0);
    const lx = 0 + sw * tx + (sy * tz - sz * ty), ly = ay + sw * ty + (sz * tx - sx * tz), lz = az + sw * tz + (sx * ty - sy * tx);
    const hx = B.hy + ly, hz = B.hz + lz;
    d = carData[kw];
    for (let k = 0; k < 2; k++) {
        const o = k * INST, w = v.wheels[k], x = k ? 0 : lx, y = k ? B.r : hx, z = k ? -B.wb / 2 : hz;
        d[o] = ORG[0] + R[0] * x + R[3] * y + R[6] * z; d[o + 1] = ORG[1] + R[1] * x + R[4] * y + R[7] * z; d[o + 2] = ORG[2] + R[2] * x + R[5] * y + R[8] * z; d[o + 3] = 0;
        d[o + 4] = 1; d[o + 5] = 1; d[o + 6] = 1; d[o + 7] = 0;
        const a = w.spinAngle * 0.5, px = Math.sin(a), pw = Math.cos(a);                  // the spin about the axle (x)
        const bx = k ? v.qx : fx, by = k ? v.qy : fy, bz = k ? v.qz : fz, bw = k ? v.qw : fw;
        d[o + 8] = bw * px + bx * pw; d[o + 9] = by * pw + bz * px; d[o + 10] = bz * pw - by * px; d[o + 11] = bw * pw - bx * px;
    }
    carCount[kw] = 2;
}

// ---------------------------------------------------------------- HUD (DOM, written only when something changes)
function el(tag, cls, text, parent) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
let hudFuel = null, hudFuelF = null, hudFuelV = -2;
let hudCond = null, hudCondF = null, hudCondV = -1, hudX = null, hudXV = -1;
// the crosshair: shown while he aims freely (a controller, a gun or a bottle), red over a person the assist holds
let hudXVer = -1;
function crossHud() {
    if (!hudX) return;
    if (hudXVer !== ctl.ver) { hudXVer = ctl.ver; const c = XCOLS[ctl.xcol]; hudX.style.setProperty('--xc', c[0]); hudX.style.setProperty('--xh', c[1]); hudX.style.setProperty('--xs', XSIZES[ctl.xsize]); }   // (Settings > Controls > Aiming)
    const v = camMode === 5 && player.aimCam && player.aimK > 0.6 ? (player.over ? 2 : 1) : 0;
    if (v === hudXV) return; hudXV = v;
    hudX.className = 'xhair' + (v ? ' on' : '') + (v === 2 ? ' hit' : '');
}
let hudHL = null, hudHLV = -1;
let hudSpeed = null, hudSpeedN = null, hudUnit = null, hudAlt = -1, hudSpeedV = -1, speedT = 0, hudPrompt = null, promptK = '', promptT = 0;
let showHints = false;
let hudMode = null, hudStat = null, hudHint = null, hudToast = null, hudPlace = null, hudStreet = null, hudArea = -1, whereT = 0;
// the vehicle's condition under the speed (0.7.1): a bar, green -> amber -> red, pulsing below 30 %, burning at 0
function condHud() {
    if (!hudCond) return;
    const v = Math.ceil(drive.hp);
    if (v === hudCondV) return; hudCondV = v;
    hudCondF.style.width = v + '%';
    hudCond.className = 'cond' + (v <= 0 ? ' fire' : v < 30 ? ' low' : v < 60 ? ' mid' : '');
}
function fuelHud() {                                                   // (0.58.0) the tank under the condition: orange, red and pulsing when low
    if (!hudFuel) return;
    const v = !drive.on || fuelFree() || !(TANK_L[drive.style] > 0) ? -1 : Math.ceil(drive.fuel * 100);
    if (v === hudFuelV) return; hudFuelV = v;
    hudFuel.style.display = v < 0 ? 'none' : ''; if (v < 0) return;
    hudFuelF.style.width = v + '%'; hudFuel.className = 'cond fuel' + (v <= 12 ? ' low' : '');
}
function buildHud() {
    hud.innerHTML = '';
    const top = el('div', 'top', null, hud);
    el('div', 'title', 'TANGER CITY', top);
    hudPlace = el('div', 'place', '', top); hudStreet = null; hudArea = -1; hudWhere();
    hudMode = el('div', 'mode', '', top);
    hudStat = el('div', 'stat', '', hud);
    hudHint = el('div', 'hint', '', hud);
    hudToast = el('div', 'toast', '', hud); hudToast.style.display = 'none';
    hudPrompt = el('div', 'prompt', null, hud); promptK = '';
    hudSpeed = el('div', 'speed', null, hud); hudSpeedN = el('b', null, '0', hudSpeed); hudUnit = el('small', null, t.kmh, hudSpeed); hudSpeedV = -1;
    hudHL = el('div', 'hl', null, hudSpeed); hudHL.innerHTML = HL_SVG; hudHLV = -1;   // (the headlights' tell-tale, 0.9.3)
    hudCond = el('div', 'cond', null, hudSpeed); el('span', null, t.cond, hudCond); hudCondF = el('i', null, null, el('u', null, null, hudCond)); hudCondV = -1;
    hudFuel = el('div', 'cond fuel', null, hudSpeed); el('span', null, t.fuelHud, hudFuel); hudFuelF = el('i', null, null, el('u', null, null, hudFuel)); hudFuelV = -2;   // (0.58.0)
    hudX = el('div', 'xhair', null, hud); for (let k = 0; k < 5; k++) el('i', null, null, hudX); hudXV = -1; hudXVer = -1;   // the crosshair (0.8.2)
    if (dbg.el) hud.appendChild(dbg.el);
    hudText();
}
// where the camera is, like a real map: the street (nearest named one within 30 m) and the area (the nearest named place),
// written only when one of them changes
function nearestArea() {
    const P = world.I.places; let best = -1, bd = 1e18;
    for (let i = 1; i < P.length; i++) { const d = (P[i][2] - eye[0]) ** 2 + (P[i][3] - eye[2]) ** 2; if (d < bd) { bd = d; best = i; } }
    return bd < 2500 * 2500 ? best : -1;
}
function placeLabel(i) {                                  // a place's name in the player's language (Arabic when known)
    const P = world.I.places[i];
    return info && info.lang === 'ar' ? P[1] || (t.placesAr && t.placesAr[P[0]]) || P[0] : P[0];
}
function placeText() {
    const ar = info && info.lang === 'ar', an = hudArea >= 0 ? placeLabel(hudArea) : '';
    const sn = hudStreet ? (ar ? hudStreet.nameAr : hudStreet.name) : '';
    return (sn ? sn + '  ·  ' : '') + (an && an !== sn ? an + (ar ? '، ' : ', ') : '') + t.city;
}
let whereS = '', whereSt = null, whereAr = -2;
function playWhere() {                                     // the street and the area above the minimap (kept until one changes)
    if (hudStreet !== whereSt || hudArea !== whereAr) { whereSt = hudStreet; whereAr = hudArea; whereS = placeText(); }
    return whereS;
}
function hudWhere() {
    if (!hudPlace || !world.I) return;
    const st = streetAt(eye[0], eye[2], 30), ar = nearestArea();
    if (st === hudStreet && ar === hudArea && hudPlace.textContent) return;
    hudStreet = st; hudArea = ar; hudPlace.textContent = placeText();
}
function hudText() {
    if (!hudMode) return;
    hud.style.display = 'block'; hud.classList.toggle('play', camMode === 3 || camMode === 5 || camMode === 6 || camMode === 7); hud.classList.toggle('nums', !!S.numbers);
    for (let k = 0; k < hud.children.length; k++) {           // the menu hides the title box and the hints; the code (toast) always shows
        const c = hud.children[k]; if (c === hudToast || c === dbg.el) continue;
        c.style.visibility = showHud && !menuState.open && (c !== hudStat || S.numbers) && (c !== hudSpeed || ((camMode === 3 || camMode === 7) && hudOpt.speed)) ? 'visible' : 'hidden';
    }
    if (hudSpeed) { hudSpeed.classList.toggle('air', camMode === 7); if (camMode !== 7 && hudUnit) { hudUnit.textContent = t.kmh; hudSpeedV = -1; } }
    hudMode.textContent = (camMode === 4 ? t.benching : camMode === 7 ? (airK === 2 ? t['rc_' + RC_KINDS[rc.kind]] + (rc.kind < 2 ? '  ·  ' + (rc.o.manual ? t.pl_manual : t.pl_stab) : '') : airK === 1 ? t.pl_title + '  ·  ' + (plane.manual ? t.pl_manual : t.pl_stab) : t.hc_title) : camMode === 6 ? t.bt_title : t.cams[camMode]) + (camMode === 2 ? ' ' + (viewIdx % VIEWS.length + 1) : '') + '  ·  ' + t.tods[tod] + '  ·  ' + modeText(S, t);
    const pads = MyPC.gamepad && MyPC.gamepad.pads ? MyPC.gamepad.pads().length : 0;
    hudHint.style.display = showHints ? '' : 'none';                // (Settings > Button hints: off unless he wants them, 0.8.2)
    hudHint.textContent = camMode === 3 ? (pads ? padHint(DRIVE, drive.on && drive.veh.bike) : drive.on && drive.veh.bike ? t.hintBikeRemote : drive.on && drive.seat > 0 ? t.hintCarRemoteP : t.hintCarRemote) : camMode === 7 ? (airK === 2 ? (pads ? rcHint() : t.rc_remote) : airK === 1 ? (pads ? planeHint() : t.pl_remote) : pads ? chopHint() : t.hc_remote) : camMode === 6 ? (pads ? padHint(DRIVE, false) : t.hintCarRemote) : camMode === 5 ? (pads ? padHint(FOOT, false) : t.hintFootRemote) : pads ? t.hintPad : t.hintRemote;
}
function hudStats() {
    if (!hudStat || !showHud || !S.numbers) return;
    const late = Math.round(stats.lateShown * 100);
    const s = Math.round(stats.fps) + ' FPS  ·  ' + late + '% ' + t.late + '  ·  ' + picSize()[0] + '×' + picSize()[1] + '  ·  ' + stats.draws + ' draws  ·  ' + Math.round(stats.tris / 1000) + 'k ▲' + (caps.desync ? '' : '  ·  !LL') + (shAuto ? '  ·  ☀✕' : '') + (DC.k < 1 ? '  ·  ◇' : '');
    if (s !== stats.shown) { hudStat.textContent = s; stats.shown = s; }
}

// ---------------------------------------------------------------- the game menu (src/ui/menu.js): OK on the remote, + on a controller
const HEIGHTS = [1.7, 40, 160];
function menuEnv() {
    return {
        t: () => t, S: () => S, conOk: () => conAllowed(tier, devKind) || !!S.fx, tier: () => tier, tod: () => tod, hud: () => showHud,
        pads: () => PADS.n,                                   // (0.59.0: the keyboard counts: the phone has its own key)
        places: () => world.I.places,
        placeName: placeLabel,
        placeArea: (i) => { const P = world.I.places[i]; return Math.round(Math.hypot(P[2] - eye[0], P[3] - eye[2]) / 100) / 10 + ' ' + t.km; },
        where: () => { hudWhere(); return hudStreet ? (info && info.lang === 'ar' ? hudStreet.nameAr : hudStreet.name) : hudArea >= 0 ? placeLabel(hudArea) : t.city; },
        camText: () => (camMode === 4 ? t.benching : t.cams[camMode]) + (camMode === 2 ? ' ' + (viewIdx % VIEWS.length + 1) : ''),
        camStep: (d) => { liveFor(1500); if (d > 0) nextCam(); else if (camMode === 5) getIn(); else if (camMode === 3) { leaveCar(); camMode = 2; viewIdx = 0; hudText(); } else if (camMode === 0) onFoot(); else { camMode = (camMode + 3) % 4; viewIdx = 0; hudText(); } },
        radioOk: () => radio.ok, devOk: devAllowed, radioWheel: () => openWheel('menu'),
        radioOpt: (id) => id === 'rauto' ? radio.auto : radio.stopQuit, radioOptToggle: (id) => setRadioOpt(id === 'rauto' ? 'auto' : 'stopQuit', id === 'rauto' ? !radio.auto : !radio.stopQuit),
        driving: () => drive.on, car: () => { liveFor(1500); if (drive.on) getOut(); else getIn(); },
        carlodIdx: () => CARDIAG.force, carlodSet: (i) => { CARDIAG.force = i; liveFor(1500); }, carviewIdx: () => CARDIAG.view, carviewSet: (i) => { CARDIAG.view = i; liveFor(1500); },   // (0.48.0 chosen in the panel)
        spawnNames: () => SPAWN.map((s, i) => spawnName(i)), spawnIdx: () => spawnIdx, spawnSet: (i) => { spawnIdx = i; },
        todSet: (i) => { liveFor(2500); setTodNow(i); hudText(); }, weatherIdx: () => weather.kind, weatherSet: (i) => { liveFor(2500); setWeather(i, true); weather.t = 300; },
        seasonIdx: () => season.v, seasonSet: (i) => { setSeason(i, true); hudText(); }, ageNames: () => AGES.map(ageName), ageIdx: () => AGES.indexOf(age.v), ageSet: (i) => { setAge(AGES[i]); ageSave(); applyAge(); },
        carlodText: () => t.cl_lv[CARDIAG.force], carlodStep: (d) => { CARDIAG.force = (CARDIAG.force + d + 4) % 4; liveFor(1500); },
        carviewText: () => t.cv_md[CARDIAG.view], carviewStep: (d) => { CARDIAG.view = (CARDIAG.view + d + 10) % 10; liveFor(1500); },   // (0.17.9 dev)   // (0.17.6 dev)
        spawnText: () => spawnName(spawnIdx), spawnStep: (d) => { spawnIdx = (spawnIdx + d + SPAWN.length) % SPAWN.length; }, spawn: () => { liveFor(1500); spawnVehicle(spawnIdx); },   // (0.16.31 dev)
        todStep: (d) => { liveFor(2500); setTodNow((tod + (d > 0 ? 1 : 2)) % 3); hudText(); },
        weatherText: () => t.weathers[weather.kind], weatherStep: (d) => { liveFor(2500); setWeather((weather.kind + d + KINDS.length) % KINDS.length, true); weather.t = 300; },   // (then the weather goes on changing by itself)
        camXZ: () => [eye[0], eye[2], Math.atan2(look[0] - eye[0], look[2] - eye[2])],
        drawCity, changed: (resetRes) => { liveFor(3000); applySettings(resetRes); }, save: saveSettings,
        reset: () => { const r = defaults(tier, devKind); A60.good = 0; A60.trying = false; if (S.a60) S.a60 = 0; for (const k in r) S[k] = r[k]; },
        goTo: (pi, hi) => {
            const P = world.I.places[pi], hgt = HEIGHTS[hi];
            if (hgt < 5 && camMode === 5) { let x = P[2], z = P[3]; if (nearestRoad(x, z, tmp4)) { x = tmp4[0]; z = tmp4[2]; } placePlayer(x, z, streetHeading(x, z)); hudText(); toast(t.n_goto + ':  ' + menuEnvCache.placeName(pi), 3000); return; }
            camMode = 1; camPos[0] = P[2]; camPos[2] = P[3];
            if (hgt < 5 && nearestRoad(camPos[0], camPos[2], tmp4)) { camPos[0] = tmp4[0]; camPos[2] = tmp4[2]; }
            camPos[1] = heightAt(camPos[0], camPos[2]) + hgt; freePitch = hgt > 100 ? -0.45 : hgt > 20 ? -0.25 : -0.05;
            hudText(); toast(t.n_goto + ':  ' + menuEnvCache.placeName(pi), 3000);
        },
        storyText: () => isPolice() ? t.cr_ranks[career.rank] + '  ·  ' + career.xp + ' XP' : story.cur ? missionTitle(story.data.missions.indexOf(story.cur)) : missionTitle(story.idx) || t.storyEnd,
        newGame: () => { liveFor(1500); resetPolice(); clearAgents(); clearFire(); clearWreck(); if (story.cur) fail('left'); endActivities(); mission.bannerT = 0; clearSave(); if (drive.on) leaveCar(); seq.on = false; copReset();
            const go = () => { restoreOut(); parkC3(); startPlace(); if (isPolice()) startPolice(); player.hp = CS.hp; camMode = 5; clkPrev = clock.min; hudText(); };
            if (region.id !== 'tanger') switchRegion('tanger', false, 0).then(go); else go(); },   // (0.58.0: a new game starts in Tangier)   // (0.47.0 endActivities, clkPrev)
        openMap: () => openBigmap(true), openPhone: () => openPhone(true),
        mix: () => mix, mixChanged: (k) => { applyMix(); MyPC.save('audio', Object.assign({}, mix)); if (k === 'radio') radioLine('backup', performance.now() / 1000 + 10); else if (k === 'gps') gpsLine('straight', performance.now() / 1000 + 10); else mixSample(k); }, mixReset: () => { for (const k of MIX_KEYS) mix[k] = 8; applyMix(); MyPC.save('audio', Object.assign({}, mix)); },
        missions: missionList, missionGo, gps: () => (mission.target && mission.rn > 1 ? mission : null), toast: (s) => toast(s, 3500), canRumble, buzz, controlsChanged: () => { promptK = '#'; hudText(); },
        shopTitle, shopMenu: () => shops.near ? shopMenu(shops.near, shopAt) : [], goodName, goodValue, goodText, goodUse, groupValue, goodCur, goodLock, goodSwatch, goodInfo,   // (0.48.0 the categories)
        measure: () => startBench(), playrec: () => startPlayRec(), know: () => startKnow(), bench: () => startRoute(), bug: () => { wantBug = true; }, ui: uiSound,
        hudToggle: () => { showHud = hudOpt.on = !showHud; saveHud(); hudText(); },
        hudChanged: () => { showHud = hudOpt.on; hudText(); liveFor(400); },               // Settings > HUD (0.8.5)
        num: (n) => moneyText(n).replace(' DH', ''),
        hasSave: () => hadSave, moneyText: () => moneyText(game.money), version: () => VERSION,
        coopOk: () => coopSupported() || link.st !== '', coopOn: () => link.st !== '', coopText: () => coopText(), coopHost: () => coopHost(), coopJoin: () => coopJoin(), coopLeave: () => coopLeave('left'),   // (0.66.0)
        coopTeam: () => link.st === 'ok', coopInv: () => COOP.inv && !COOP.inv.ans ? COOP.inv : null, coopTripAns: (y) => coopTripAns(y), coopTown: (id) => nameOf(id, (info && info.lang) || 'en'),   // (0.70.0 the coach: his invite)
         coopGive: (k, v) => { if (giveOffer(k, v)) openMenu(false); }, coopGiveWhy: (k, v) => giveWhy(k, v), coopWeapon: () => arms.cur > 0 && arms.have[arms.cur] ? t.weapons[arms.cur] : '', coopSay: (i) => { if (sayLine(i)) openMenu(false); }, coopLines: TEAM_LINES, coopPing: () => { const m = mePos(); if (sendPing(m[0], m[1])) openMenu(false); },   // (0.69.0 careers together)
        coopGuest: () => link.st !== '' && !link.host, coopFF: () => (link.st === 'ok' && !link.host ? COOP.ff : COOP.ffMine), coopFFSet: (v) => { COOP.ffMine = v; COOP.wT = 0; },   // (0.68.0 friendly fire: the host's choice)
        back: (on) => { if (MyPC.apiLevel >= 17) MyPC.back(on); },
        isCop: () => isPolice(), cmdWheel: () => { if (player.on || (drive.on && camMode === 3)) openCmdWheel('menu'); else toast(t.fx_cmdCar || '', 3000); }, career: () => career.id, careerSwitch: (id) => switchCareer(id), streetOk: () => streetOk(), street16: () => toast(t.sd_under16, 5000), hasSaveOf: (id) => hasSlot(id),   // (0.47.0 cmdWheel: in a car too, as the controller's button; elsewhere a word, not nothing)
        titleDone: (fresh) => { if (fresh) { menuEnvCache.newGame(); hadSave = true; } else { camMode = 5; hudText(); } MyPC.announce('Tanger City. ' + placeText()); },
        hints: () => showHints, hintsToggle: () => { showHints = !showHints; MyPC.save('ui', { hints: showHints }); hudText(); },
        blood: () => arms.blood, bloodToggle: () => { if (age.kid) return; arms.blood = bloodPref = !arms.blood; MyPC.save('opts', { blood: arms.blood }); },   // (0.13.0: no blood under 18)
        seasonText: () => t.seasons[season.v] || '', seasonStep: (d) => { setSeason(season.v + (d || 1), true); hudText(); },   // (0.14.6)
        ageText: () => ageName(age.v), ageToggle: (d) => ageStep(d),
        matureText: () => age.v !== 1 ? t.mt_adult : age.m ? t.on : t.off, matureToggle: () => { matureToggle(); },
        debug: () => dbg.on, debugToggle: () => { setDebug(!dbg.on); liveFor(1500); }, fightlab: () => lab.on, fightToggle: () => { labToggle(!lab.on, hud); liveFor(1500); },
        onOpen: (on) => { liveFor(400); hudText(); if (MyPC.apiLevel >= 17) MyPC.back(on); held.up = held.down = held.left = held.right = false; }
    };
}
let menuEnvCache = null;
// the Missions screen (0.6.4): every mission of the act with its state (0 done, 1 available, 2 running, 3 locked), where it starts
// (or where the running one's target is), the reward, the objectives so far; built when the screen opens
function areaAt(x, z) {
    const P = world.I.places; let best = -1, bd = 1e18;
    for (let i = 1; i < P.length; i++) { const d = (P[i][2] - x) ** 2 + (P[i][3] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    return bd < 2500 * 2500 ? placeLabel(best) : '';
}
// (0.41.0) the officer's work (src/sim/cop.js): what it needs of the world
function copSay(who, line) { mission.sub = (who ? who + ':  ' : '') + line; mission.subT = 3.2; }
const pickLine = (L) => Array.isArray(L) ? L[(Math.random() * L.length) | 0] : L || '';
function callName(C) { return t['ck_' + C.kind] + (C.street ? '  ·  ' + C.street : ''); }
const copEnv = {
    roadAt: (x, z) => nearestRoad(x, z, tmp4) ? [tmp4[0], tmp4[2], streetHeading(tmp4[0], tmp4[2])] : null,
    street: (x, z) => { const r = streetAt(x, z, 40); return r && r.name ? (info && info.lang === 'ar' && r.nameAr ? r.nameAr : r.name) : areaAt(x, z) || ''; },   // (0.47.0: the road's Arabic name is nameAr: r.ar never existed)
    callName,
    offered: (C) => {
        const d = Math.round(Math.hypot(C.x - player.x, C.z - player.z) / 10) * 10, txt = career.shift ? t.cl_offer.replace('%k', t['ck_' + C.kind]).replace('%s', C.street).replace('%d', d) : t.cl_offerOff.replace('%k', t['ck_' + C.kind]).replace('%s', C.street);
        notify('disp', t.ap_disp, txt); if (career.shift) toast(t.cl_take.replace('%b', glyph(btnOf(POLICE, PA.cmd))), 4000); radioLine(COP_KINDS[C.kind].radio, performance.now() / 1000);
    },
    path: (ax, az, bx, bz, out, max) => walkRoute(ax, az, bx, bz, out, max),          // (0.52.0: a runner's way along the streets)
    carStreet: (x, z) => snapTo(x, z, true, CST) < 2.5,
    victim: (key) => copSay(t.cs_victim, pickLine(t[key])),
    follow: (x, z, force) => {                                                          // (the stolen car: the GPS on it as it drives)
        const d = Math.hypot(x - (drive.on ? drive.veh.px : player.x), z - (drive.on ? drive.veh.pz : player.z)), mine = nav.on && nav.id === 'call';
        if (d < 40) { if (mine) navClear(); } else if (!mine) { if ((force || d > 70) && cop.call) navSet('pin', 'call', callName(cop.call), x, z); } else { nav.tx = x; nav.tz = z; }
    },
    gps: (x, z, name) => navSet('pin', 'call', name, x, z),
    radio: (line) => radioLine(line, performance.now() / 1000),
    leftCars: () => world.cars.left,
    parkCar: (x, z, h) => { const si = world.cars.styles.indexOf('sedan'); if (si < 0) return null; const c = standing({ style: 'sedan', si, kvx: 0, kvz: 0, kw: 0, x, y: heightAt(x, z), z, h, c: PAINTS[(Math.random() * PAINTS.length) | 0], lights: 0, lean: 0, hp: 100, dk: 0, wreck: false, fireT: 0 }); world.cars.left.push(c); return c; },
    ended: (C, res) => { if (nav.on && nav.id === 'call') navClear(); if (res !== 'done' && res !== 'gone' && t['cl_' + res]) toast(t['cl_' + res], 3500); saveGame(tod); },
    paid: (pay, xp, up, C, bp) => { teamPay(1, bp || 0, xp, 0, -1, TEAM_CK.indexOf(C.kind)); if (pay > 0) { why('salary', 'police'); game.money += pay; } mission.banner = t['ck_' + C.kind]; mission.bannerSub = (pay ? t.cl_done : t.cl_doneOff).replace('%d', pay).replace('%x', xp) + (up ? '   ·   ' + t.msg_rankUp.replace('%r', t.cr_ranks[career.rank]) : ''); mission.bannerHead = t.ap_disp; mission.bannerT = 4.5; mission.bannerKind = 'jobpass'; },
    shout: (id) => { const L = t['sh_' + id]; if (L) copSay(t.c_you, pickLine(L)); },
    obeyNear: () => { let P = null, bd = 100; for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (!Q.on || Q.hero || Q.rider || Q.inRoom !== room.on) continue; const d = (Q.rx - player.x) ** 2 + (Q.rz - player.z) ** 2; if (d < bd) { bd = d; P = Q; } } if (!P) return false; P.chat = 15; P.chatH = Math.atan2(player.x - P.rx, player.z - P.rz); P.fear = 0; return true; },
    station: (x, z) => nearStation(x, z),                                            // (0.52.0: those he arrested are booked at a station's door)
    toStation: () => { const m = mePos(), S = nearStation(m[0], m[1]); if (S) navSet('pin', 'call', t.cr_wayStation, S.px || S.x, S.pz || S.z); },   // (0.55.2: to its door on the street, where he books them)
    say: (key, n) => toast((t[key] || key).replace('%d', n), 4000),
    colleague: (key) => copSay(t.cg_name, pickLine(t[key])),
    heat: () => heat.level,
    busy: () => !!story.cur || !!jobs.kind || room.on || game.over,
    onCase: () => !!story.cur && story.which === 'badge',                           // (0.46.4: shots and rams in a case are his job, src/sim/cop.js) (0.56.0: the police story's id is 'badge': with 'police' it never matched)
    policeCars: () => world.cars.police,
    rogue: (x, z) => { let seen = false; const L = world.cars.police; for (let i = 0; i < L.length && !seen; i++) if ((L[i].x - x) ** 2 + (L[i].z - z) ** 2 < 6400) seen = true; for (let i = 0; i < agents.list.length && !seen; i++) { const A = agents.list[i]; if (A.on && A.role === 0 && A.P.hp > 0 && (A.x - x) ** 2 + (A.z - z) ** 2 < 6400) seen = true; } if (seen) setWanted(Math.max(2, heat.level), x, z); },
};
function copOrder(id, T) {
    if (cop.call && cop.call.mate) { const m = mePos(); if (id !== 'accept' && id !== 'backup') copEnv.shout(id); const r = id === 'backup' ? copCommand(id) : mateCommand(id, T, m[0], m[1]); if (r) toast(t[r] || r, 2600); return; }   // (0.69.0: his call: the order goes to his device)
    const r = copCommand(id, T); if (!r) return;
    let m = t[r] || r; if (r === 'c_found') { const f = lastFound(); m = m.replace('%f', t.fnd[+(f || 'f0').slice(1)] || ''); }
    toast(m, 2600);
}
function copCan(id) {
    if (id === 'accept') return !!(cop.call && cop.call.st === 0);
    if (id === 'backup') return !cop.backup.length;
    if (id === 'send' && cop.call && cop.call.mate) return GH.some(G => G && G.id && G.P.on && (G.sus === 7 || G.sus === 11));   // (0.69.0: his suspects)
    if (id === 'send') return !!cop.call && cop.call.sus.some(A => A.sus && (A.sus.st === 'cuffed' || A.sus.st === 'custody' || A.sus.st === 'held'));   // (0.57.0: someone in cuffs to send)
    return true;
}
// (0.40.0) the police career: a new one starts at the station in uniform, the crime story off (src/sim/career.js)
let clkPrev = 0, caseRang = -1;
function endActivities() { gigCancel(); cancelJob(); rydeCancel(); romanceEnd(); viceCancel(); fightReset(); }   // (0.47.0: a new game / the other career: nothing of the old run left running)
// (0.43.0) the police career's case of the day: on duty, once a game day, no call under way; the station's door for its marker
const STA = [0, 0];
function stationDoor() { const S = stationShop(); if (S) { const h = S.h || 0; STA[0] = (S.px || S.x) + Math.sin(h) * 2.5; STA[1] = (S.pz || S.z) + Math.cos(h) * 2.5; } return STA; }
function caseOpen() { return isPolice() && career.shift && !career.rogue && !story.lock && career.caseDay !== career.day && !(cop.call && cop.call.kind !== 'case' && cop.call.st > 0); }
function stationShop() { for (const S of SHOPS) if (S.kind === 'station') return S; return null; }
function startPolice() {
    setStory(0);                                                                 // (0.43.0: the police career's own cases from the first)
    const S = stationShop(); if (S) { const h = S.h || 0; placePlayer((S.px || S.x) + Math.sin(h) * 2.5, (S.pz || S.z) + Math.cos(h) * 2.5, h); }
    wearUniform(0); game.money = 1500;
}
function hasSlot(id) { const v = MyPC.load(slotKey(id), null); return !!(v && typeof v === 'object' && v.v >= 1 && (v.cr || 'underworld') === id); }
// the title's other career: this one saved, the other loaded (or started)
function switchCareer(id) {
    if (!streetOk()) id = 'badge';                                    // (0.57.0: under 16, the police career only)
    endActivities(); if ((player.on || (drive.on && camMode === 3)) && !game.over && !story.cur) saveGame(tod);   // (0.47.0: in a car too; the old run's jobs, ride, date ended first)
    savePhone(); mission.sub = ''; mission.subT = 0; cine.on = false; toast('', 1);   // (no line of the other career left on screen)
    liveFor(1500); resetPolice(); clearAgents(); clearFire(); clearWreck(); if (story.cur) fail('left'); mission.bannerT = 0; mission.cine = false; if (drive.on) leaveCar(); seq.on = false;
    copReset(); setCareer(id); useStory(id); resetRun(); loadPhone();
    const sv = loadGame(), rg = sv && sv.p && sv.rg && regionOf(sv.rg) ? sv.rg : 'tanger';   // (0.58.0: the town that run was in)
    const go = (far) => {   // (far: the saved town did not load, 0.59.2: he stays at Tangier's bus station)
        restoreOut(); parkC3(); player.hp = CS.hp;
        if (sv && sv.p) { if (!far && sv.p.every(Number.isFinite)) placePlayer(sv.p[0] / 10, sv.p[1] / 10, sv.p[2] / 100); if (typeof sv.clk === 'number') { setClock(sv.clk); tod = Math.round(todOf(clock.min)); } }
        else { startPlace(); if (isPolice()) startPolice(); }
        if (isPolice()) setStory(career.caseIdx);
        camMode = 5; clkPrev = clock.min; hudText();
    };
    if (rg !== region.id) switchRegion(rg, false, 0).then(ok => go(!ok)); else go();
    hadSave = !!sv; return !!sv;   // (0.47.0 clkPrev: the saved clock is not a new day)
}
function missionList() {
    const Dm = story.data; if (!Dm) return [];                              // (0.43.0: the police career's list = its cases)
    const ar = info && info.lang === 'ar', me = player.on ? [player.x, player.z] : drive.on ? [drive.veh.px, drive.veh.pz] : [eye[0], eye[2]];
    return Dm.missions.map((M, i) => {
        const st = story.cur === M ? 2 : i < story.idx ? 0 : i === story.idx ? 1 : 3;
        let x = null, z = null;
        if (st === 2) { if (mission.target) { x = mission.tx; z = mission.tz; } }
        else if (Array.isArray(M.start)) { x = M.start[0]; z = M.start[1]; }
        else if (M.start === 'station') { const d = stationDoor(); x = d[0]; z = d[1]; }   // (0.55.2: a case not yet opened today: its station's door, for the GPS row)
        let pay = 0, rep = 0; for (const S of M.steps) if (S[0] === 'pay') { pay += S[1]; rep += S[2]; }
        const sn = x !== null ? streetAt(x, z, 40) : null;
        return { i, st, title: missionTitle(i), brief: missionBrief(i), x, z, street: sn ? (ar ? sn.nameAr : sn.name) : '', area: x !== null ? areaAt(x, z) : '',
            dist: x !== null ? Math.hypot(x - me[0], z - me[1]) : -1, pay, rep, auto: M.start === 'auto', objs: missionObjs(i), tracked: st === 2 || (st === 1 && story.track && M.start !== 'auto') };
    });
}
// OK on a mission: the next one goes on the GPS (or off it again); a running one is on it already
function missionGo(i) {
    const Dm = story.data; if (!Dm) return 'none';
    const M = Dm.missions[i];
    if (story.cur === M) return 'active';
    if (i < story.idx) return 'done';
    if (i > story.idx) return 'locked';
    if (M.start === 'auto') return 'auto';
    if (jobs.kind) return 'job';
    trackStory(!story.track);
    saveGame(tod);
    return story.track ? 'set' : 'off';
}
// the city map for the menu: land, sea and every street, drawn once on a canvas
function drawCity(w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), I = world.I, x0 = world.bx, z0 = world.bz, ww = world.NX * world.T, hh = world.NZ * world.T;
    const k = Math.min(w / ww, h / hh), ox = (w - ww * k) / 2, oz = (h - hh * k) / 2;
    const X = (x) => ox + (x - x0) * k, Z = (z) => oz + (z - z0) * k;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1a2a'); g.addColorStop(1, '#071220');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b2230';
    for (let z = z0; z < z0 + hh; z += 80) for (let x = x0; x < x0 + ww; x += 80) if (onBuiltLand(x, z) && heightAt(x, z) > I.seaY + 1) c.fillRect(X(x), Z(z), 80 * k + 1, 80 * k + 1);
    const R = world.area.roads;
    for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = pass ? '#c9b48a' : '#4a5468'; c.lineWidth = pass ? 2.2 : 1.2; c.lineCap = 'round';
        c.beginPath();
        for (const r of R) {
            if ((r.cls <= 2) !== !!pass) continue;
            for (let i = 0; i < r.p.length; i += 3) { const px = X(r.p[i]), pz = Z(r.p[i + 2]); if (i) c.lineTo(px, pz); else c.moveTo(px, pz); }
        }
        c.stroke();
    }
    return { cv, X, Z };
}
// the settings changed: what the renderer reads, the crowd, the shadow maps, the resolution (when the frame rate or size changed)
function applySettings(resetRes) {
    derive(S, G, tier, devKind);
    if (carKeys && G.carq !== carQ) carQuality(G.carq);
    if (shadow && shadow.size !== G.shadowSize) shadowMaps();
    if (G.con !== !!DIAG.hdr && !CONP.off) { if (B.on) conSwitch(); else CONP.want = 1; } else { CONP.want = 0; if (DIAG.hdr && resetRes) conPick(); }
    if (resetRes || G.res >= 0) { resIdx = resLock >= 0 ? resLock : G.res >= 0 ? G.res : G.r0; resGood = 0; resBadIdx = -1; }
    stats.late = 0; stats.lateN = 0;
    if (crowd.ready && !crowd.frozen) setCrowdSize(G.ppl, eye[0], eye[2]);
    hudText(); hudStats(); menuRefresh();
}
function saveSettings() { if (!devGfx) MyPC.save(gfxKey(devKind), S); }
let devGfx = false, tier = 'mid', devKind = 'tv';                      // ?gfx=N (browser checks): not saved; the device's speed (My PC)

// ---------------------------------------------------------------- "Measure and send": the same drive in every mode, by day and night
// 1-6: Detailed at 30, Light at 60 and the player's own settings, by day and by night (automatic resolution unless the
// player fixed one). 7-14: what each part costs, at one resolution: Light at 960x540 with everything, without people,
// without cars, with simple buildings, at 768x432; Detailed at 1280x720 with everything, without sun shadows, without
// surface detail. p = preset (0 Detailed, 1 Light, -1 the player's), and any option to override.
let BENCH_RUNS = [{ p: 1, fps: 30, tod: 0 }, { p: 0, fps: 60, tod: 0 }, { p: -1, tod: 0 }, { p: 1, fps: 30, tod: 2 }, { p: 0, fps: 60, tod: 2 }, { p: -1, tod: 2 },
    { p: 0, fps: 60, tod: 0, res: 960, cut: 'all' }, { p: 0, fps: 60, tod: 0, res: 960, people: 0, cut: 'no people' },
    { p: 0, fps: 60, tod: 0, res: 960, people: 0, cars: 0, cut: 'no people, no cars' },
    { p: 0, fps: 60, tod: 0, res: 960, people: 0, cars: 0, detail: 0, cut: 'no people, no cars, simple buildings' },
    { p: 0, fps: 60, tod: 0, res: 768, cut: 'all at 768x432' }, { p: 1, fps: 30, tod: 0, res: 1280, cut: 'all at 1280x720' },
    // (0.75.0) before and after, one right behind the other: the same street drawn as 0.74.0 did (drawAs74), at sizes this TV does not hold
    { p: 1, fps: 30, tod: 0, res: 1280, v74: 1, cut: '1280x720, drawn as 0.74' }, { p: 1, fps: 60, tod: 0, res: 960, cut: 'all at 960x540' }, { p: 1, fps: 60, tod: 0, res: 960, v74: 1, cut: '960x540, drawn as 0.74' },
    { p: 1, fps: 30, tod: 0, res: 1280, shadows: 0, cut: 'no sun shadows' }, { p: 1, fps: 30, tod: 0, res: 1280, surface: 0, cut: 'no surface detail' }];
// (0.77.0) on an Xbox: the TV's runs say nothing there; its own few, then the console bench (conBench)
const BENCH_TV = BENCH_RUNS, BENCH_XB = [{ p: -1, tod: 0 }, { p: -1, tod: 2 }, { p: 1, fps: 60, tod: 0, res: 1280 }, { p: 2, fps: 60, tod: 0, res: 1280 }, { p: 2, fps: 60, tod: 0, res: 1920 }, { p: 2, fps: 60, tod: 2, res: 1920 }];
let BENCH_SECONDS = 10, BENCH_WARM = 2;            // ?bench=N: N seconds a run (browser checks)
const B = { ft: new Float32Array(2048), ftN: 0, on: false, i: 0, t0: 0, prev: 0, n: 0, sum: 0, late: 0, worst: 0, draws: 0, tris: 0, ppl: 0, cpu: 0, upd: 0, tc: new Float64Array(8), shadows: 0, waits: 0, lockRes: -1, runs: null, saved: null };
function startBench() {
    B.saved = { S: Object.assign({}, S), tod, cam: camMode, hud: showHud };
    BENCH_RUNS = devKind === 'xbox' ? BENCH_XB : BENCH_TV; B.con = null;
    B.on = true; B.i = -1; B.runs = []; nextRun(0);
}
function nextRun(ts) {
    B.i++;
    if (B.i >= BENCH_RUNS.length) return endBench();
    const r = BENCH_RUNS[B.i];
    DIAG.cars = r.cars === 0 ? 0 : 1; DIAG.detail = r.detail === 0 ? 0 : 1;
    S = Object.assign({}, B.saved.S);                  // this run's settings (never saved)
    if (r.p >= 0) { applyPreset(S, r.p); S.fps = r.fps; S.res = r.res || 0; }
    if (r.people === 0) S.people = 0;
    if (r.shadows === 0) S.shadows = 0;
    if (r.surface === 0) S.surface = 0;
    B.lockRes = r.res ? RES_W.indexOf(r.res) : -1;
    drawAs74(!!r.v74); applySettings(true); if (r.v74) G.pplL = PPL_L74;
    tod = todNow = r.tod; camMode = 0; tourS = 0; shadowTod = -1; SJOB.on = false;
    if (B.lockRes >= 0) resIdx = B.lockRes;
    B.t0 = r.v74 ? 0 : ts; B.prev = 0; B.n = 0; B.ftN = 0; B.sum = 0; B.late = 0; B.worst = 0; B.draws = 0; B.tris = 0; B.ppl = 0; B.cpu = 0; B.upd = 0; B.tc.fill(0); B.shadows = stats.shadowFrames; B.waits = gpu.waits; B.lagS = gpu.lagSum; B.lagN = gpu.lagN; gpu.lagMax = 0;
    toast(t.measuring + ' ' + (B.i + 1) + ' / ' + BENCH_RUNS.length + '  ·  ' + modeText(S, t) + '  ·  ' + t.tods[r.tod] + (r.cut ? '  ·  ' + t.costTest : ''));
}
function benchFrame(ts) {
    if (B.hold) return;                                           // (called after each drawn frame)
    if (!B.t0) B.t0 = ts;
    const el2 = (ts - B.t0) / 1000;
    if (el2 >= BENCH_WARM) {
        if (B.prev) { const d = ts - B.prev; B.n++; B.sum += d; if (B.ftN < 2048) B.ft[B.ftN++] = d; if (d > (G.fps === 30 ? 40 : 22)) B.late++; if (d > B.worst) B.worst = d; }
        B.draws += stats.draws; B.tris += stats.tris; B.ppl += crowd.drawn; B.cpu += cpuMs; B.upd += frameUpd;
        for (let k = 0; k < 8; k++) B.tc[k] += stats.tc[k];
    }
    B.prev = el2 >= BENCH_WARM ? ts : 0;
    if (el2 >= BENCH_WARM + BENCH_SECONDS) {
        const r = BENCH_RUNS[B.i];
        B.runs.push({ mode: modeText(S, TEXT.en).replace(/  ·  /g, ' '), settings: code(S), tod: r.tod, cut: r.cut || '', cpu: B.n ? +(B.cpu / B.n).toFixed(2) : 0, upd: B.n ? +(B.upd / B.n).toFixed(2) : 0, fps: B.n ? +(1000 * B.n / B.sum).toFixed(1) : 0, late: B.n ? +(B.late / B.n).toFixed(3) : 1,
            worst: +B.worst.toFixed(1), res: picSize()[0] + 'x' + picSize()[1], draws: B.n ? Math.round(B.draws / B.n) : 0, tris: B.n ? Math.round(B.tris / B.n) : 0,
            ...benchSpread(), shadowRedraws: stats.shadowFrames - B.shadows, gpuWaits: gpu.waits - B.waits, gpuLim: TUNE.limit, even: PACE.snap, gpuLag: gpu.lagN > B.lagN ? +((gpu.lagSum - B.lagS) / (gpu.lagN - B.lagN)).toFixed(2) : 0, gpuLagMax: gpu.lagMax, people: B.n ? Math.round(B.ppl / B.n) : 0, tc: Array.from(B.tc, v => B.n ? +(v / B.n / 1000).toFixed(1) : 0) });
        nextRun(ts);
    }
}
// (0.45.5, owner: "show me the report when it finishes") a run's spread: its slowest and fastest second (FPS) and its 1 % low
function benchSpread() {
    const v = B.ft.subarray(0, B.ftN); let lo = 1e9, hi = 0, acc = 0, k = 0;
    for (let i = 0; i < v.length; i++) { acc += v[i]; k++; if (acc >= 1000) { const f = 1000 * k / acc; if (f < lo) lo = f; if (f > hi) hi = f; acc = 0; k = 0; } }
    const s = Float32Array.from(v).sort(), p99 = s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.99))] : 0;
    return { low: lo < 1e9 ? +lo.toFixed(1) : 0, high: +hi.toFixed(1), low1: p99 ? +(1000 / p99).toFixed(1) : 0 };
}
// (0.77.0) on an Xbox and on a strong PC "Measure and send" goes on with the console bench: what the chip can draw at 1080p, 1440p and 4K, and each
// pass of the Console picture alone (src/engine/conbench.js), about a minute. What is known is saved before each size (MyPC.save 'conb'), so a page
// the console gives up in the middle still tells how far it came: conLeft at the next start
const CON = { want: false, left: null };
function conWanted() { return CON.want || devKind === 'xbox' || (devKind === 'pc' && tier === 'high'); }
function conBench(size) {
    const lod = G.lod, pl = G.pplL, back = canvas.width, was = DIAG.hdr; hdrSet(true); warmShaders();
    const env = { PROJ, VIEW, eye, size: size || 2160, stop: CON.left ? CON.left.at : '',
        scene: () => { stats.tris = stats.draws = 0; render(G); }, keep: (o) => { if (CON.left && !o.at) o.at = CON.left.at; if (CON.left) o.told = 1; MyPC.save('conb', o); }, say: (s) => toast(t.measuring + '  ·  ' + t.conTest + ' ' + (CB.step) + ' / ' + CB.steps + '  ·  ' + s, 20000),
        lod: (k) => { G.lod = lod * k; G.pplL = pl.map(v => v * k); for (let i = 0; i < 4000 && k > 1; i++) { const n = performance.now(); updateDetail(eye[0], eye[2], G.lod + 50, G.lod + 110, 8); if (performance.now() - n < 0.3) break; } return () => Math.round(stats.tris); },
        shadow: (size) => {
            if (!size) { shadowMaps(); return null; }
            for (const m of [shadow, shadowBack]) if (m) { gl.deleteTexture(m.tex); gl.deleteFramebuffer(m.fb); }
            shadow = shadowTarget(size, false); shadowBack = shadowTarget(size, false); SJOB.on = false; if (!shadow || !shadowBack) return null;
            return () => { shadowSX = 1e9; SJOB.on = false; const vx = look[0] - eye[0], vz = look[2] - eye[2]; shadowPass(vx, vz, Math.sqrt(vx * vx + vz * vz) || 1); };
        } };
    return consoleBench(env).then(o => { G.lod = lod; G.pplL = pl; canvas.width = back; if (!was) conFree(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o; });
}
function conLeft() {                                                   // (at the start) the bench that the console stopped in the middle
    const o = MyPC.load('conb', null); if (!o || !o.at) return;
    CON.left = o; if (MyPC.apiLevel >= 11 && !o.told) { o.told = 1; MyPC.save('conb', o); MyPC.report('Tanger City ' + VERSION + ' console bench stopped at ' + o.at, o); }
}
function diagOff() { drawAs74(false); DIAG.cars = DIAG.detail = 1; B.lockRes = -1; S = B.saved.S; applySettings(true); }
function endBench() {
    if (conWanted() && !B.con) {                                       // (the street of the first run, by day, as the picture of a console game would have it)
        B.con = { err: ['running'] }; diagOff(); S = Object.assign({}, B.saved.S); applyPreset(S, 2); applySettings(false); tod = todNow = 0; camMode = 0; tourS = 0; shadowTod = -1;
        const t0 = performance.now(), go = () => { if (performance.now() - t0 < 2500 || (streamingBusy() && performance.now() - t0 < 20000)) setTimeout(go, 300); else conBench().then(o => { B.con = o; endBench(); }, e => { CB.on = false; B.con = { err: [String(e && e.message || e)] }; endBench(); }); }; B.hold = true; go(); return;
    }
    B.on = false; B.hold = false; diagOff();
    const Bs = B.saved; tod = todNow = Bs.tod; camMode = Bs.cam; showHud = Bs.hud; hudText();
    const lines = B.runs.map(r => r.mode + ' · ' + t.tods[r.tod] + (r.cut ? ' (' + r.cut + ')' : '') + ': ' + Math.round(r.fps) + ' FPS, ' + Math.round(r.late * 100) + '% ' + t.late + ', ' + r.res + ', ' + r.cpu + ' ms');
    console.log(lines.join('\n'));
    window.SK_BENCH = B.runs;
    showMeasure(B.runs);
    sendBug('measure', { runs: B.runs, con: B.con || null, conLeft: CON.left }); B.con = null;
    if (MyPC.apiLevel >= 11) MyPC.report('Tanger City ' + VERSION + ' measure: ' + B.runs.slice(0, 6).map(r => r.mode + '/' + r.tod + ' ' + Math.round(r.fps) + 'fps ' + Math.round(r.late * 100) + '%').join(', '), { runs: B.runs });
}


// ---------------------------------------------------------------- the benchmark (DESIGN.md 12): the same route every time
// Three stretches of the city at street level: Centre-ville (Boulevard Pasteur from Place de France, 8 m/s), the Medina
// (its lanes, walking pace) and the Corniche (Avenue Mohammed VI, 11 m/s), each followed by src/sim/follow.js from a fixed
// start, with the player's own settings, by day and then by night. Before each stretch the city around it is built
// (not measured); then 13 s are measured: average FPS, 1 % low, worst frame, hitches (frames over 50 ms), draws,
// triangles, and the JavaScript memory at the start and the end. The results are shown on screen, sent with MyPC.report,
// and "Send to developer" sends them with MyPC.bug (read here with tools/results.mjs).
let BR_SEG = 13;
const BR_N = 4096;
const BR = { on: false, phase: 0, pass: 0, seg: 0, t: 0, wait: 0, F: null, cx: 0, cz: 1, segs: null, ft: new Float32Array(BR_N), n: 0, draws: 0, tris: 0,
    results: null, heap0: 0, saved: null, el: null, shown: false, sent: false };
function benchSegments() {
    const T = world.tour, R = world.area.roads, segs = [];
    if (T) { const a = T.path[0], b = T.path[Math.min(6, T.path.length - 1)]; segs.push({ name: 'Centre-ville', x: a[0], z: a[2], h: Math.atan2(b[0] - a[0], b[2] - a[2]), v: 8, eye: 1.75, lanes: false }); }
    segs.push({ name: 'Medina', x: 60, z: -641, h: 999, v: 3.2, eye: 1.7, lanes: true });
    let best = 1e18, cx = 1500, cz = 400;
    for (const r of R) if (/mohammed vi|corniche/i.test(r.name)) for (let k = 0; k < r.p.length; k += 3) { const d = (r.p[k] - 1500) ** 2 + (r.p[k + 2] - 400) ** 2; if (d < best) { best = d; cx = r.p[k]; cz = r.p[k + 2]; } }
    segs.push({ name: 'Corniche', x: cx, z: cz, h: Math.PI / 2, v: 11, eye: 1.8, lanes: false });
    return segs;
}
function startRoute() {
    if (B.on || BR.on) return;
    if (drive.on) getOut();
    BR.saved = { tod, cam: camMode }; BR.segs = benchSegments(); BR.results = []; BR.on = true; BR.pass = 0; BR.seg = -1;
    BR.heap0 = performance.memory ? performance.memory.usedJSHeapSize : 0;
    hideResults(); nextSegment();
}
function nextSegment() {
    BR.seg++;
    if (BR.seg >= BR.segs.length) { passDone(); BR.pass++; BR.seg = 0; if (BR.pass >= 2) return endRoute(); }
    const g = BR.segs[BR.seg];
    tod = todNow = BR.pass ? 2 : 0;
    BR.F = makeFollower(world.area.roads, g.lanes);
    startFollow(BR.F, g.x, g.z, g.h > 6.3 ? streetHeading(g.x, g.z) : g.h);
    BR.cx = BR.F.dx; BR.cz = BR.F.dz; camMode = 4; BR.phase = 0; BR.t = 0; BR.wait = 0;
    benchCam(0);
    if (crowd.ready && !crowd.frozen) { crowd.rand = rng(777 + BR.seg); startCrowd(G.ppl, eye[0], eye[2]); }
    if (world.cars) { world.cars.R = rng(4242 + BR.seg); for (const m of world.cars.moving) { m.far = true; m.x = 1e9; } }
    hudText(); toast(t.benching + '  ' + (BR.pass * BR.segs.length + BR.seg + 1) + ' / ' + BR.segs.length * 2 + '  ·  ' + t.tods[tod] + '  ·  ' + g.name, 20000);
    if (BR.seg === 0) { BR.n = 0; BR.draws = 0; BR.tris = 0; }
}
function benchCam(dt) {                                    // the follower's position, kept to the right, looking along the way
    const F = BR.F, g = BR.segs[BR.seg];
    if (BR.phase === 1) stepFollow(F, g.v * dt);
    const k = 1 - Math.exp(-dt * 2.5); BR.cx += (F.dx - BR.cx) * k; BR.cz += (F.dz - BR.cz) * k;
    const l = Math.hypot(BR.cx, BR.cz) || 1, dx = BR.cx / l, dz = BR.cz / l, r = F.roads[F.r], lane = r.lane ? 0 : r.one ? 0 : r.hw * 0.45;
    eye[0] = F.x - dz * lane; eye[2] = F.z + dx * lane; eye[1] = F.y + g.eye;
    look[0] = eye[0] + dx * 25; look[2] = eye[2] + dz * 25; look[1] = heightAt(look[0], look[2]) + g.eye - 0.3;
}
function routeFrame(ts, d) {                               // after each drawn frame
    if (BR.phase === 0) {                                   // building the city around the stretch (not measured)
        BR.wait += d / 1000;
        if ((BR.wait > 1.5 && !streamingBusy()) || BR.wait > 25) { BR.phase = 1; BR.t = 0; }
        return;
    }
    if (BR.t > 0.5 && BR.n < BR_N) { BR.ft[BR.n++] = d; BR.draws += stats.draws; BR.tris += stats.tris; }    // the first half second settles
    BR.t += d / 1000;
    if (BR.t >= BR_SEG + 0.5) nextSegment();
}
function passDone() {                                      // a pass (day or night) is over: its numbers
    const n = BR.n, v = BR.ft.subarray(0, n); let sum = 0, worst = 0, hitch = 0;
    for (let i = 0; i < n; i++) { sum += v[i]; if (v[i] > worst) worst = v[i]; if (v[i] > 50) hitch++; }
    const sorted = Float32Array.from(v).sort(), p99 = n ? sorted[Math.min(n - 1, Math.floor(n * 0.99))] : 0;
    BR.results.push({ tod: BR.pass ? 2 : 0, fps: n ? +(1000 * n / sum).toFixed(1) : 0, low: p99 ? +(1000 / p99).toFixed(1) : 0, worst: +worst.toFixed(1), hitches: hitch,
        draws: n ? Math.round(BR.draws / n) : 0, tris: n ? Math.round(BR.tris / n) : 0, frames: n });
}
function endRoute() {
    BR.on = false; camMode = BR.saved.cam === 4 ? 0 : BR.saved.cam; tod = todNow = BR.saved.tod; hudText(); toast('', 1);
    const heap1 = performance.memory ? performance.memory.usedJSHeapSize : 0;
    BR.summary = { v: VERSION, tier: info && info.quality ? info.quality.tier : '?', mode: modeText(S, TEXT.en), settings: code(S), res: picSize()[0] + 'x' + picSize()[1],
        heap: [Math.round(BR.heap0 / 1048576), Math.round(heap1 / 1048576)], passes: BR.results, route: BR.segs.map(g => g.name) };
    if (MyPC.apiLevel >= 11) MyPC.report('Tanger City ' + VERSION + ' benchmark: ' + BR.results.map(r => t.tods[r.tod] + ' ' + r.fps + ' fps, 1% ' + r.low + ', worst ' + r.worst + ' ms, ' + r.hitches + ' hitches').join('; '), BR.summary);
    window.SK_ROUTE = BR.summary;
    showResults();
}
function cancelRoute() { BR.on = false; camMode = BR.saved.cam === 4 ? 0 : BR.saved.cam; tod = todNow = BR.saved.tod; hudText(); toast(t.cancelled, 3000); }
// the results card (styled like the menu): a row per pass; A sends them to the developer, B closes
function showResults() {
    if (!BR.el) { BR.el = document.createElement('div'); BR.el.className = 'bres'; document.body.appendChild(BR.el); }
    const R = BR.summary, pad = MyPC.gamepad && MyPC.gamepad.pads ? MyPC.gamepad.pads().length : 0;
    BR.el.textContent = '';
    const card = el('div', 'card', null, BR.el);
    el('div', 'k', 'TANGER CITY', card); el('h2', null, t.b_title, card);
    el('div', 'sub', modeText(S, t) + '  ·  ' + R.res + '  ·  ' + t.b_heap + ' ' + R.heap[0] + ' → ' + R.heap[1] + ' MB', card);
    const tb = el('div', 'tb', null, card), head = el('div', 'tr h', null, tb);
    for (const c of ['', t.b_avg, t.b_low, t.b_worst, t.b_hitch, t.b_draws, t.b_tris]) el('div', null, c, head);
    for (const r of R.passes) {
        const row = el('div', 'tr', null, tb);
        el('div', 'n', t.tods[r.tod], row); el('div', 'big', r.fps.toFixed(1), row); el('div', null, r.low.toFixed(1), row); el('div', null, r.worst.toFixed(0) + ' ms', row);
        el('div', r.hitches ? 'bad' : null, String(r.hitches), row); el('div', null, String(r.draws), row); el('div', null, Math.round(r.tris / 1000) + 'k', row);
    }
    el('div', 'route', R.route.join('  ·  '), card);
    const f = el('div', 'foot', null, card);
    const hint = (k, cls, text) => { const s = el('span', null, null, f); el('span', 'key ' + cls, k, s); s.appendChild(document.createTextNode(text)); };
    hint(pad ? 'A' : 'OK', 'a', t.b_send); hint(pad ? 'B' : '↩', 'b', t.b_close);
    BR.el.style.display = 'block'; BR.shown = true; BR.sent = false; if (MyPC.apiLevel >= 17) MyPC.back(true);
    MyPC.announce(t.b_title + '. ' + R.passes.map(r => t.tods[r.tod] + ' ' + Math.round(r.fps) + ' FPS').join(', '));
}
// (0.45.5, owner: "measure, then send, then show me the report: every graphics setting, low, high and average FPS and the
// other numbers") the measure's report on screen when the 14 runs end (sent at the same time; the code shown when it is)
const MR = { el: null, tb: null, st: null, shown: false, status: '' };
function showMeasure(runs, play) {
    if (!MR.el) { MR.el = document.createElement('div'); MR.el.className = 'bres mres'; document.body.appendChild(MR.el); }
    MR.el.textContent = ''; MR.status = '';
    const card = el('div', 'card', null, MR.el);
    el('div', 'k', 'TANGER CITY  ·  ' + VERSION, card); el('h2', null, play ? t.n_playrec : t.m_title, card);
    const own = play ? runs.slice(-1) : runs.filter((r, i) => BENCH_RUNS[i] && BENCH_RUNS[i].p === -1);
    el('div', 'sub', t.m_yours + ': ' + modeText(play ? S : B.saved.S, t) + (own.length ? '  ·  ' + own.map(r => (play ? r.label : t.tods[r.tod]) + ' ' + r.fps.toFixed(1) + ' FPS').join('  ·  ') : '') + '  ·  ' + t.m_device + ' ' + tier, card);
    const tb = MR.tb = el('div', 'tb', null, card), head = el('div', 'tr h', null, tb);
    for (const c of [t.m_set, t.m_res, t.b_avg, t.m_lo, t.m_hi, t.b_low, t.b_worst, t.m_late, 'CPU', t.b_tris]) el('div', null, c, head);
    runs.forEach((r, i) => {
        const R = play ? { p: i === runs.length - 1 ? -1 : -2, fps: r.want } : BENCH_RUNS[i] || {}, row = el('div', 'tr' + (R.p === -1 ? ' own' : ''), null, tb), want = R.fps || B.saved.S.fps, ok = r.fps >= want * 0.95, okLow = r.low >= want * 0.85;
        const n = el('div', 'n', null, row);
        if (play) { el('b', null, r.label, n); el('i', null, r.what, n); }
        else { el('b', null, R.p === -1 ? t.m_yours : t.presets[R.p || 0] + ' ' + want, n); el('i', null, t.tods[r.tod] + (r.cut ? '  ·  ' + ((t.m_cuts && t.m_cuts[r.cut]) || r.cut) : ''), n); }
        el('div', null, r.res.replace('x', '×'), row);
        el('div', 'big ' + (ok ? 'good' : 'bad'), r.fps.toFixed(1), row); el('div', okLow ? null : 'bad', r.low.toFixed(1), row); el('div', null, r.high.toFixed(1), row);
        el('div', null, r.low1.toFixed(1), row); el('div', r.worst > 50 ? 'bad' : null, r.worst.toFixed(0) + ' ms', row);
        el('div', r.late > 0.1 ? 'bad' : null, Math.round(r.late * 100) + ' %', row); el('div', null, r.cpu.toFixed(1) + ' ms', row); el('div', null, Math.round(r.tris / 1000) + 'k', row);
    });
    if (!play && B.con && B.con.sizes) for (const k in B.con.sizes) {      // (0.77.0: the console bench: a size, the street's ms, the ms of all its effects)
        const q = B.con.sizes[k]; if (!(q.scene > 0)) continue;
        el('div', 'route', t.conTest + '  ·  ' + k.replace('x', ' × ') + '  ·  ' + q.scene.toFixed(1) + ' ms + ' + (q.ao + q.ssr + q.glow + q.rays + q.final).toFixed(1) + ' ms' + (q.ms4 ? '  ·  ×4: ' + q.ms4.toFixed(1) + ' ms' : ''), card);
    }
    MR.st = el('div', 'route', MR.status || t.bugSending, card);
    const f = el('div', 'foot', null, card);
    const hint = (k, cls, text) => { const s = el('span', null, null, f); el('span', 'key ' + cls, k, s); s.appendChild(document.createTextNode(text)); };
    hint('▲▼', '', t.m_scroll); hint('B', 'b', t.b_close);
    MR.el.style.display = 'block'; MR.shown = true;
    if (MyPC.apiLevel >= 17) MyPC.back(true);                         // (Back closes the card, not the game)
}
function measureStatus(text, kind) { if (kind !== 'measure' && kind !== 'play') return; MR.status = text; if (MR.st) MR.st.textContent = text; }
// (0.45.6, owner: "it is still bad when I play; it was better with the same graphics") Measure & send drives a camera tour, not
// his game: this records 60 s of his own play as it is (whatever he does), in rows of 10 s and the whole, then shows the same
// card and sends it ('play'). Per row: FPS average / lowest second / highest second, 1 % low, worst frame, late, CPU, the
// game's update, resolution, triangles, and what he was doing (on foot, driving, flying, menus)
const PR_SEG = 10, PR_N = 6;
const PR = { on: false, t0: 0, prev: 0, seg: 0, ft: new Float32Array(1024), n: 0, sum: 0, late: 0, worst: 0, cpu: 0, upd: 0, tris: 0, draws: 0, res: 0, what: new Float32Array(4), rows: null, all: new Float32Array(8192), allN: 0, A: null };
function startPlayRec() {
    if (B.on || BR.on || PR.on) return;
    PR.on = true; PR.t0 = 0; PR.prev = 0; PR.seg = 0; PR.rows = []; PR.allN = 0; PR.A = { sum: 0, late: 0, worst: 0, cpu: 0, upd: 0, tris: 0, draws: 0, n: 0, what: new Float32Array(4) }; prSegReset();
    toast(t.pr_start, 4000);
}
function prSegReset() { PR.n = 0; PR.sum = 0; PR.late = 0; PR.worst = 0; PR.cpu = 0; PR.upd = 0; PR.tris = 0; PR.draws = 0; PR.what.fill(0); }
function prWhat() { return menuState.open || phone.open || bigmap.open ? 3 : camMode === 7 ? 2 : drive.on ? 1 : 0; }
function prSpread(v) {
    let lo = 1e9, hi = 0, acc = 0, k = 0;
    for (let i = 0; i < v.length; i++) { acc += v[i]; k++; if (acc >= 1000) { const f = 1000 * k / acc; if (f < lo) lo = f; if (f > hi) hi = f; acc = 0; k = 0; } }
    const s = Float32Array.from(v).sort(), p99 = s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.99))] : 0;
    return { low: lo < 1e9 ? +lo.toFixed(1) : 0, high: +hi.toFixed(1), low1: p99 ? +(1000 / p99).toFixed(1) : 0 };
}
function prRow(label, X, v, n) {
    const w = X.what, top = w.indexOf(Math.max(w[0], w[1], w[2], w[3])), lim = G.fps === 30 ? 40 : 22;
    return Object.assign({ label, what: t.pr_what[top], want: G.fps, mode: modeText(S, TEXT.en), settings: code(S), tod, cut: '', fps: n ? +(1000 * n / X.sum).toFixed(1) : 0, late: n ? +(X.late / n).toFixed(3) : 0, worst: +X.worst.toFixed(1),
        cpu: n ? +(X.cpu / n).toFixed(2) : 0, upd: n ? +(X.upd / n).toFixed(2) : 0, res: picSize()[0] + 'x' + picSize()[1], tris: n ? Math.round(X.tris / n) : 0, draws: n ? Math.round(X.draws / n) : 0,
        people: crowd.drawn, cars: world.cars ? world.cars.moving.length : 0, lim }, prSpread(v));
}
function playRecFrame(ts) {
    if (!PR.t0) { PR.t0 = ts; PR.prev = ts; return; }
    const d = ts - PR.prev; PR.prev = ts;
    const w = prWhat(), lim = G.fps === 30 ? 40 : 22;
    for (const X of [PR, PR.A]) { X.sum += d; if (d > lim) X.late++; if (d > X.worst) X.worst = d; X.cpu += cpuMs; X.upd += frameUpd; X.tris += stats.tris; X.draws += stats.draws; X.what[w]++; }
    if (PR.n < 1024) PR.ft[PR.n] = d; PR.n++; PR.A.n++; if (PR.allN < 8192) PR.all[PR.allN++] = d;
    if (ts - PR.t0 >= (PR.seg + 1) * PR_SEG * 1000) {
        PR.rows.push(prRow((PR.seg * PR_SEG) + '–' + ((PR.seg + 1) * PR_SEG) + ' s', PR, PR.ft.subarray(0, Math.min(PR.n, 1024)), PR.n));
        PR.seg++; prSegReset();
        if (PR.seg >= PR_N) {
            PR.on = false;
            PR.rows.push(prRow(t.pr_all, PR.A, PR.all.subarray(0, PR.allN), PR.A.n));
            showMeasure(PR.rows, true);
            sendBug('play', { runs: PR.rows });
        } else toast(t.pr_left.replace('%', String((PR_N - PR.seg) * PR_SEG)), 2000);
    }
}
// (step 9) Developer tools > Do I know this place? (src/ui/know.js): 20 streets of Tangier at random, 600 m apart at least, in the built city
function startKnow() {
    if (KNOW.on || B.on || BR.on || PR.on) return; if (world.town || story.cur || heat.level || link.on || room.on || game.over || camMode === 6 || camMode === 7) { toast(t.kn_busy, 3500); return; }
    if (drive.on) getOut(); const X = player.x, Z = player.z, H = player.h; saveGame(tod); const keep = saveOpt.keepPos; saveOpt.keepPos = true;
    knowStart({ t: () => t, sound: uiSound, go: (x, z, h) => { placePlayer(x, z, h); camMode = 5; hudText(); }, back: () => { saveOpt.keepPos = keep; placePlayer(X, Z, H); camMode = 5; hudText(); }, name: knowName, spots: knowSpots, end: (rows, all) => sendBug('know', { know: rows, all }) });
}
function knowName(x, z) { const r = streetAt(x, z, 40), a = areaAt(x, z), n = r && r.name ? (info && info.lang === 'ar' && r.nameAr ? r.nameAr : r.name) : ''; return n ? n + (a && a !== n ? '  ·  ' + a : '') : a; }
function knowSpots(n) {
    const R = world.area.roads.filter(r => !r.lane && r.cls >= 1 && r.cls <= 6 && r.p.length > 5), out = [], near = [];
    for (let k = 0; k < 4000 && out.length < n; k++) {
        const r = R[(Math.random() * R.length) | 0], i = (Math.random() * (r.p.length / 3 - 1) | 0) * 3, x = r.p[i], z = r.p[i + 2];
        if (roadsNear(x, z, near).length < 9 || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 600)) continue;      // (nine streets round it: town, not a country road)
        out.push([x, z, Math.atan2(r.p[i + 3] - x, r.p[i + 5] - z)]);
    }
    return out;
}
function hideMeasure() { if (MR.el) MR.el.style.display = 'none'; MR.shown = false; if (MyPC.apiLevel >= 17) MyPC.back(menuState.open); }
function hideResults() { const was = BR.shown; if (BR.el) BR.el.style.display = 'none'; BR.shown = false; if (was && MyPC.apiLevel >= 17) MyPC.back(menuState.open); }

// ---------------------------------------------------------------- input (onInput: remote, keyboard, touch pad; MyPC.gamepad: every button)
function nextCam() {
    if (camMode === 2 && viewIdx % VIEWS.length < VIEWS.length - 1) viewIdx++;
    else if (camMode === 2) { getIn(); return; }                       // the views, then the test car, then on foot
    else if (camMode === 3) { getOut(); return; }
    else if (camMode === 5) { hidePlayer(); camMode = 0; }
    else { camMode = (camMode + 1) % 4; if (camMode === 2) viewIdx = 0; }
    if (camMode === 1) { camPos[0] = eye[0]; camPos[1] = eye[1]; camPos[2] = eye[2]; freeYaw = Math.atan2(look[0] - eye[0], look[2] - eye[2]); freePitch = -0.05; }
    hudText();
}
function quickPreset() { step(S, 'preset', 1, conAllowed(tier, devKind)); applySettings(false); saveSettings(); }     // ◀▶ in play, Y on a controller
const INPUTLOG = /[?&]dev\b/.test(location.search) && /[?&]inputlog\b/.test(location.search) ? (window.SK_INPUT = []) : null;   // dev: every input and the state it met
// on foot, free: nothing covers the screen (the phone's touch pad then runs and looks)
function touchPlay() { return camMode === 5 && player.on && !menuState.open && !phone.open && !talk.on && !wheel.open && !wd.open && !safe.open && !lock.open && !bigmap.open && !seq.on && !cine.on && !LOAD.on && !game.over && !CAM.on && !pick.open && !AGEQ.open && !B.on && !BR.on; }
function onInput(action, pressed, repeat, dev) {
    if (INPUTLOG) INPUTLOG.push(action + (pressed ? '+' : '-') + (repeat ? 'r' : '') + ' cam' + camMode + (seq.on ? ' seq' : '') + (menuState.open ? ' menu' : '') + (drive.on ? ' kmh' + Math.round(drive.kmh) : '') + (shops.near ? ' shop:' + shops.near.id : '') + (story.near >= 0 ? ' start' : ''));
    const pad = dev && /^pad/.test(dev);
    if (LOST.open) { if (pressed && !repeat) lostInput(action); return true; }   // (0.72.0: the graphics chip was lost: only its two buttons)
    if (pressed && dev && !pad && dev !== 'touch' && !document.hasFocus()) {   // (0.59.0) a key through My PC: the page has no focus, so no keyboard of its own
        if (KM.on) kmSet(false);
        if (dev === 'keys2' && performance.now() - kmHintT > 30000) { kmHintT = performance.now(); toast(t.km_click, 4500); }   // (W A S D F G: My PC's second player; a click gives the game the keyboard)
    }
    if (action === 'cancel' && pressed && menuState.open && performance.now() - kmEscT < 700) return true;   // (that same Esc arriving late: the menu stays)
    if (pressed && raf && snd.ctx && snd.ctx.state === 'suspended') resumeSound();   // (0.47.0: a sound the TV held back until a key: on again with the first press)
    if (AGEQ.open) { if (pressed) ageInput(action); return true; }          // (0.13.0: the age question first)
    if (KNOW.on && !LOAD.on && (KNOW.ask || !/^(up|down|left|right)$/.test(action))) { if (pressed && !repeat && !pad) knowInput(action === 'menu' ? 'open' : action); return true; }      // (step 9: Do I know this place?)
    // 0.38.0 the phone's touch pad (device 'touch'): on foot its stick is only the run (src/touch.js), not the remote's turn-on-the-spot
    // arrows; anywhere else (menus, the car, the phone) its four directions are the arrows as before. A let-go always clears.
    if (dev === 'touch') {
        TCH.on = true;
        if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
            if (!pressed) TCH.dir[action] = false;
            else if (touchPlay()) { TCH.dir[action] = true; held[action] = false; return true; }
        }
    } else if (dev && TCH.on) { TCH.on = false; touchClear(); }
    // the remote's / keyboard's / touch pad's arrows drive and walk (held.*); a controller's stick and D-pad are read from MyPC.gamepad
    // (0.6.4: they used to land here too and turned his walk into the remote's turn-on-the-spot controls)
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') { if (!pad) held[action] = pressed && !talk.on && !menuState.open && !wheel.open && !phone.open && !wd.open && !safe.open && !lock.open; }
    if (lock.open && !menuState.open && !LOAD.on) { if (pad && action !== 'menu') return true; return lockInput(action, pressed); }   // (0.34.0)
    if (LOAD.on && !menuState.open && !menuState.title) return true;   // (0.12.0: no button press behind the loading screen goes through; a held arrow is kept)
    if (pad && action === 'menu' && lastMenuBtn === 8) return true;   // (− alone also comes as 'menu' when let go: it is the city map's button)
    if (phone.game) { if (!pressed) { if (!pad) phoneHeld(action, false); return true; } if (repeat && (action === 'confirm' || action === 'left' || action === 'right')) return true; }   // (0.12.0 a mini-game: held steering / sprint; no key repeats)
    if (!pressed) return action === 'cancel' ? !menuState.top && (menuState.open || B.on || camMode === 3 || camMode === 5 || camMode === 6 || camMode === 7) : true;   // (top: the title screen itself, 0.8.5) (0.47.0: the boat's Back too)
    if (B.hold) return true;                                          // (0.77.0: the console bench: a minute, it cannot be stopped in the middle)
    if (B.on) { if (action === 'cancel') { B.i = BENCH_RUNS.length; endBenchCancel(); return true; } return true; }
    if (BR.on) { if (action === 'cancel') cancelRoute(); return true; }
    if (MR.shown) {                                            // (0.45.5) the measure's report: ▲▼ scroll, A / B close
        if (action === 'up' || action === 'down') { MR.tb.scrollTop += (action === 'down' ? 1 : -1) * MR.tb.clientHeight * 0.5; }
        else if (action === 'confirm' || action === 'cancel' || action === 'menu') hideMeasure();
        return true;
    }
    if (BR.shown) {                                            // the benchmark's results: A / OK sends them, B / Back closes
        if (action === 'confirm' && !BR.sent) { BR.sent = true; sendBug('bench', BR.summary); }
        else if (action === 'cancel' || action === 'menu') hideResults();
        return true;
    }
    if (bigmap.open) return bigmapInput(action);
    if (CAM.on && !menuState.open) { if (pad && action !== 'menu') return true; if (camInput(action)) return true; }
    if (ryde.st === 3 && !menuState.open && !screenOpen() && (action === 'confirm' || action === 'cancel')) { rydeSkipNow(); return true; }   // (0.14.0: the ride skipped) (0.47.0: not under a screen)
    if (action === 'confirm' && !pad && !menuState.open && !screenOpen() && !cw.open && !wheel.open && !seq.on && !cine.on && !game.over && (coopHelp() || coopTake() || copQuick())) return true;   // (0.68.0 coopHelp: the friend beside him)   // (0.63.0: OK near a suspect: Arrest / Hands up)
    if (rydeNear() && action === 'confirm' && !menuState.open && !screenOpen()) { rydeBoard(); rydeViewReset(); return true; }   // (0.47.0: not with the safe / the clothes / a talk open)
    if (action === 'confirm' && !menuState.open && !screenOpen() && relNear()) { relTalk(); return true; }   // (0.15.1 Salma)   // (0.14.0 the camera; ◀ ▶ still turn him)
    if (choice.open && !menuState.open && action !== 'menu') return pad ? true : choiceInput(action);   // (0.88.0 the choice at the wheel)
    if (safe.open && !menuState.open) { if (pad && action !== 'menu') return true; return safeInput(action); }   // (0.17.0 the safe's dial)
    if (wd.open && !menuState.open) { if (pad && action !== 'menu') return true; if (action === 'menu') { wdClose(); return true; } return wdInput(action); }   // (0.16.27 the clothes shop's screen)
    if (talk.on && !menuState.open) { if (pad && action !== 'menu') return true; if (action !== 'menu') return talkInput(action); talkClose(); }   // (0.16.0 talking: the arrows, OK, Back)
    if (phone.open) { if (pad && action !== 'menu') return true; return phoneInput(action); }   // (0.10.0 the phone: the remote's arrows, OK, Back; a controller's D-pad / A / B in onButton)
    if (cw.open) { if (pad) { if (action === 'menu') closeCmdWheel(false); return true; } const id = cmdWheelInput(action); if (id) copOrder(id); return true; }   // (0.41.0 the police wheel with the remote)
    if (wheel.open) { if (pad) { if (action === 'menu') closeWheel(false); return true; } return wheelInput(action); }   // the radio wheel (the remote: arrows, OK, Back; a controller: onButton)
    if (menuState.open) { if (pad && action === 'confirm' && performance.now() - padMenuT < 400) return true; return menuInput(action); }
    if (game.over) { if (game.wait && action === 'cancel') COOP.giveUp = true; return true; }   // the fate card: nothing until he is back (0.68.0: Back, no waiting for the friend)
    if (seq.on) return true;                                                           // getting in / out: wait
    if (cine.on && (action === 'confirm' || action === 'cancel' || action === 'jump')) { if (action !== 'jump') story.skip = true; return true; }   // a cutscene: OK / Back skips it
    // in play a controller's buttons do what Settings > Controls says (onButton); only + (the menu) comes through as an action
    // (before 0.6.4 B, the sprint and the handbrake, also arrived as Back and opened the menu)
    if (pad && (camMode === 5 || camMode === 3 || camMode === 6 || camMode === 7) && action !== 'menu') return true;
    if (pick.open && !pad) { if (action === 'confirm') rcButton('ok'); else if (action === 'cancel') rcButton('back'); else if (action === 'left' || action === 'right') rcButton(action); return true; }
    if (action === 'pageUp' && !pad && ownCarNear()) { rcOpen(true); return true; }   // (0.30.0)
    if (action === 'confirm' && room.on && jobs.kind !== 'fight') { if (!seq.on && camMode === 5) { if (!inside.near && talkNear()) talkOpen(talkNear()); else roomInteract(); } }   // (in the ring OK strikes: below)
    else if (action === 'confirm' && (camMode === 5 || camMode === 3) && nearStart()) startNear();   // A / OK at a mission's marker: start it
    else if (action === 'confirm' && camMode === 5 && salmaNear()) talkOpen(salmaNear());   // (0.17.16)
    else if (action === 'confirm' && (camMode === 5 || camMode === 3) && jobs.kind !== 'fight' && !heatBlocks() && shopNear()) shopOrClub();   // at a shop / safehouse / garage door
    else if (action === 'confirm' && camMode === 5 && player.knockT > 0) {}                    // (down on the ground: getting up first)
    else if (action === 'confirm' && camMode === 5 && talkNear()) talkOpen(talkNear());   // (0.16.0) A / OK facing someone: talk
    else if (action === 'confirm' && camMode === 5 && player.on && chopperNear(player.x, player.z)) flyChopper();   // (0.21.0)
    else if (action === 'confirm' && camMode === 5 && player.on && planeNear(plane, player.x, player.z, 6.5)) flyPlane();   // (0.28.0)
    else if (action === 'confirm' && camMode === 7) leaveAir();
    else if (camMode === 7 && (action === 'pageUp' || action === 'pageDown')) { if (airK === 1) plane.thr = Math.max(0, Math.min(1, plane.thr + (action === 'pageUp' ? 0.25 : -0.25))); else if (airK === 2) rcRemote(action === 'pageUp' ? 1 : -1); else chop.hold = action === 'pageUp' ? Math.max(0, chop.hold) + 12 : Math.min(0, chop.hold) - 12; }
    else if (camMode === 7 && action === 'playPause') airView();
    else if ((camMode === 7 || camMode === 6) && action === 'cancel') openMenu(true);   // (0.47.0: at a boat's wheel Back opened My PC's menu)
    else if (action === 'confirm' && camMode === 5 && ladderNear()) climbLadder();   // (0.87.0: aboard the ship)
    else if (action === 'confirm' && camMode === 5 && player.on && boatNear(player.x, player.z)) boardBoat(boatNear(player.x, player.z));   // (0.17.0) at a boat: the wheel
    else if (action === 'confirm' && camMode === 6) leaveBoat();                        // at a stop near the shore: step off
    else if (action === 'confirm' && camMode === 5 && carNear()) tryEnter();         // A / OK next to a car: get in
    else if (action === 'confirm' && camMode === 5 && !pad && threatNear()) easyT = 0.45;   // OK with someone to fight near: attack (full aim)
    else if (action === 'confirm' && camMode === 3) startExit();                       // A / OK in the car: stop and get out
    else if (action === 'menu' || (action === 'confirm' && !pad)) openMenu(true);       // + on a controller, OK on the remote
    else if (action === 'confirm') { if (camMode !== 5) nextCam(); }                   // A on a controller
    else if (camMode === 3) { if (action === 'cancel') openMenu(true); else if (action === 'playPause') focusButton(); else if (action === 'pageUp' || action === 'pageDown') cycleLights(action === 'pageUp' ? 1 : -1); }   // (CH + / CH - in a car: the headlights, 0.9.3)                // the arrows drive the car (held.*); Back: the menu
    else if (camMode === 5) {                                                          // on foot: the arrows walk (held.*); ▼ turns him round
        if (action === 'down' && !pad) player.wantH += Math.PI;
        else if (action === 'pageUp' || action === 'pageDown') nextWeapon(action === 'pageUp' ? 1 : -1);   // CH + / CH -: the weapon
        else if (action === 'playPause') focusButton();                                 // Play / Pause: Focus (0.8.7)
        else if (action === 'cancel') openMenu(true);                                   // Back: the game's menu (twice quickly: My PC's)
    }
    else if (camMode === 6 || camMode === 7) {}                                         // (0.47.0: in a boat / flying the arrows steer (held.*): no time of day / preset change)
    else if (camMode !== 1 && (action === 'up' || action === 'down')) { tod = (tod + (action === 'up' ? 1 : 2)) % 3; hudText(); }
    else if (camMode !== 1 && (action === 'left' || action === 'right')) quickPreset();
    else if (action === 'cancel') return false;           // nothing of ours to close: My PC's menu
    return true;
}
function screenOpen() { return choice.open || safe.open || wd.open || talk.on || phone.open || cw.open || wheel.open || pick.open; }   // (0.47.0: a screen over the play that takes OK itself)
function endBenchCancel() { B.on = false; diagOff(); const Bs = B.saved; tod = todNow = Bs.tod; camMode = Bs.cam; hudText(); toast(t.cancelled); }
// a controller's buttons (MyPC.gamepad): in play the player's own mapping (src/controls.js, Settings > Controls); in the other
// cameras (developer tools) X day / sunset / night, Y Detailed / Light, − hides the text
let lastMenuBtn = -1, padMenuT = 0;
// (0.25.0: the boat too: no button did anything in it on a controller, A to get off included)
function playCtx() { return (camMode === 3 && drive.on) || camMode === 7 || (camMode === 6 && boats.drive) ? DRIVE : camMode === 5 && player.on ? FOOT : -1; }
// (0.59.0) the keyboard and the mouse (src/controls.js): a key or mouse button the player bound comes to onButton as one more
// button (KB0 up). In play the game takes a bound key for itself; a screen over the play (the map, the phone, a lock, the
// wheels) keeps the TV's keys (arrows, OK, Space, Back) for its own remote controls, as they reach it through My PC.
const SDK_KEYS = [37, 38, 39, 40, 13, 32, 90, 16, 88, 27, 8, 80];
function kmWants(id, kc) {
    if (menuState.open || AGEQ.open || KNOW.on || LOAD.on || B.on || game.over || CAM.on || BR.on || BR.shown || MR.shown) return false;
    const c = playCtx(); if (c < 0) return false;
    if (actAt(c, id) < 0 && !(isPolice() && actAt(POLICE, id) >= 0)) return false;
    if ((screenOpen() || bigmap.open || lock.open || talk.on) && SDK_KEYS.indexOf(kc) >= 0) return false;
    return true;
}
function kmPlaying() { return playCtx() >= 0 && !menuState.open && !AGEQ.open && !LOAD.on && !game.over && !B.on && !CAM.on; }   // (the mouse locked to the picture)
// Esc with the mouse locked: the browser frees the mouse and may keep the key: the game's menu, unless Esc opened it already
let kmEscT = -1e9;
function kmLost() { setTimeout(() => { if (kmPlaying() && !menuState.open) { openMenu(true); kmEscT = performance.now(); } }, 250); }
function kmChanged(on) { if (!on) kmUnlock(); promptK = '#'; hudText(); menuRefresh(); }
// each drawn frame: on foot the mouse turns the camera (finer while aiming); anywhere else (a wheel open, a cockpit, an
// aircraft) it pushes the mouse's stick, which src/controls.js axis() reads as the right stick
const KMD = new Float32Array(2); let kmHintT = -1e9;
function kmFrame(rdt) {
    if (!KM.on) { KM.dx = KM.dy = 0; return; }
    if (KM.lock && !kmPlaying()) kmUnlock();
    kmTake(KMD);
    const dy = KM.invY ? -KMD[1] : KMD[1];
    if (touchPlay() && !cw.open && !hold) {
        const k = 0.0005 * KM.sens * (player.aimCam ? 0.6 : 1);
        if (KMD[0] || dy) lookBy(KMD[0] * k, dy * k);
        kmStick(rdt, 0, 0);
    } else if (bigmap.open) kmStick(rdt, 0, 0);                        // (the city map: the keys and the arrows move it, not the mouse)
    else kmStick(rdt, KMD[0] * KM.sens / 5, dy * KM.sens / 5);
}
let cwBtn = -1, copSkip = false;                                  // (0.46.3) the button holding the police wheel open; a tap's replay
// (0.73.0) on an Xbox, View held is My PC's menu (the Xbox button never reaches a page): what the game does with View waits for the let-go, and
// a press held longer than a tap does nothing here. Its 'menu' (sent at the let-go) is known as View's already at the press
let viewAt = 0;
function onButton(i, pressed) {
    if (i !== 8 || !PADS.xbox) { button(i, pressed); return; }
    if (pressed) { viewAt = performance.now(); lastMenuBtn = 8; return; }
    if (viewAt && performance.now() - viewAt < 600) { button(8, true); button(8, false); }
    viewAt = 0;
}
// a click of Edge's pointer in play: the controller still moves it. True: not a mouse to lock
let curT = -1e9;
function xboxCursor() {
    if (devKind !== 'xbox') return false;
    if (performance.now() - curT > 12000) { curT = performance.now(); toast(t.xb_cursor, 9000); }
    return true;
}
function button(i, pressed) {
    if (LOST.open) { if (pressed) lostInput(i === 0 ? 'confirm' : i === 12 ? 'up' : i === 13 ? 'down' : ''); return; }
    if (pressed && (i === 8 || i === 9)) lastMenuBtn = i;
    if (AGEQ.open) { if (pressed) ageInput(i === 0 ? 'confirm' : i === 12 || i === 14 ? 'up' : i === 13 || i === 15 ? 'down' : ''); return; }
    if (LOAD.on && pressed && !menuState.open) return;                  // (0.12.0: behind the loading screen)
    if (KNOW.on) { if (pressed && (KNOW.ask || i < 2 || i === 8 || i === 9 || i > 15)) knowInput(i === 0 ? 'confirm' : i === 1 ? 'cancel' : KNOW.ask ? (i === 12 || i === 14 ? 'up' : i === 13 || i === 15 ? 'down' : '') : 'open'); return; }
    if (cw.open) {                                                  // (0.41.0) the police command wheel: letting go of L gives the order pointed at (a tap: the old L)
        if (!pressed) { if (cw.mode === 'hold' && i === cwBtn) { const moved = cw.moved, id = closeCmdWheel(moved); if (id) copOrder(id); else if (!moved && cop.call && cop.call.st === 0) copOrder('accept'); else if (!moved) { copSkip = true; button(i, true); button(i, false); copSkip = false; } } return; }   // (0.46.3: a tap without pointing: the button's own action; 0.46.4: with a call offered, a tap takes it)
        if (i === 0) { const id = closeCmdWheel(true); if (id) copOrder(id); } else if (i === 1) closeCmdWheel(false);
        else if (i >= 12 && i <= 15) cmdWheelInput(PAD_DIR[i - 12]);   // (0.47.0: the D-pad moves the pointer, as the remote's arrows do)
        return;
    }
    // the radio wheel: held open with its button (letting go tunes what the right stick points at), or opened from the menu
    if (wheel.open) {
        const a = actAt(DRIVE, i);
        if (!pressed) { if (wheel.mode === 'hold' && a === D.rwheel) closeWheel(wheel.moved); return; }
        if (i === 0) wheelInput('confirm'); else if (i === 1) wheelInput('cancel'); else if (a === D.rsrc || a === D.radio) wheelInput('src');
        else if (i === 12 || i === 13) wheelInput(i === 12 ? 'up' : 'down'); else if (wheel.mode === 'menu' && (i === 14 || i === 15)) wheelInput(i === 14 ? 'left' : 'right');
        return;
    }
    if (!pressed && phone.game) { phoneButtonUp(i); return; }               // (0.12.0: a mini-game's held buttons)
    if (pressed && i === 1 && game.wait && !menuState.open) { COOP.giveUp = true; return; }   // (0.68.0: B, no waiting for the friend)
    if (!pressed || menuState.open || B.on || game.over) return;
    if (arrestBusy() && camMode === 5 && i !== 9 && (i < 16 || i >= KB0)) return;          // (0.52.0: his hands are on the cuffs; + still opens the menu)
    if (i >= 17 && i < KB0) { wantBug = true; return; }
    if (lab.on && labButton(i)) return;                                 // (COMBAT.md: the fight lab's D-pad)
    if (i === 11 && playCtx() >= 0 && actAt(playCtx(), 11) < 0) { focusButton(); return; }   // R3 (when no action of his is on it): Focus (0.8.7)                        // Capture: send a bug report with a picture
    if ((i === 10 || i === 11) && MyPC.gamepad.pressed(10) && MyPC.gamepad.pressed(11)) { setDebug(!dbg.on); return; }   // both sticks: the debug overlay
    if (CAM.on && camButton(i)) return;
    if (ryde.st === 3 && (i === 0 || i === 1) && !menuState.open && !screenOpen()) { rydeSkipNow(); return; }   // (0.14.0: A / B skip the ride)                                // (0.14.0 the camera: A, B, X, D-pad ▲ ▼; the sticks still play)
    const c = playCtx();
    if (bigmap.open) { if (c >= 0 && actAt(c, i) === (c === DRIVE ? D.map : F.map)) openBigmap(false); else bigmapButton(i); return; }   // (0.47.0: the city map first, before the screens below)
    if (lock.open && lockButton(i)) return;                              // (0.34.0 the lock / the immobiliser)
    if (choice.open && choiceButton(i)) return;
    if (safe.open && safeButton(i)) return;                              // (0.17.0 the safe's dial)
    if (wd.open && wdButton(i)) return;                                  // (0.16.27 the clothes shop's screen)
    if (talk.on) {                                                     // (0.17.16, as GTA 6: each line on its face button; the D-pad too)
        if (i < 4) { talkInput(i === 1 && !talk.slot.right ? 'cancel' : PAD_FACE[i]); return; }
        if (i >= 12 && i <= 15) { talkInput(PAD_DIR[i - 12]); return; }
    }   // (0.16.0 talking)
    if (lock.open || safe.open || wd.open || talk.on) return;          // (0.47.0: the other buttons stopped here: they opened the map, changed the weapon or talked again behind the screen)
    if (phone.open && phoneButton(i)) return;                          // (0.10.0: the D-pad, A, B to the phone; the rest still plays)
    if (pick.open) { if (i === 0) rcButton('ok'); else if (i === 1) rcButton('back'); else if (i === 14 || i === 12) rcButton('left'); else if (i === 15 || i === 13) rcButton('right'); return; }
    if (BR.on || BR.shown || MR.shown) return;
    if (c >= 0) {
        if (seq.on || cine.on) return;
        if (!copSkip && isPolice() && !room.on && (c === FOOT || camMode === 3)) {   // (0.46.3 the officer's buttons, Settings > Controls > Police)
            const q = actAt(POLICE, i);
            if (q === PA.cmd) { cwBtn = i; openCmdWheel('hold'); return; }
            if (q === PA.siren && c === DRIVE && copCar() && !sirenOnHorn()) { sirenToggle(); return; }
        }
        const a = actAt(c, i);
        if (c === FOOT) {
            if (a === F.interact) padInteract();
            else if (a === F.fire) { if (!gunOut() || trunkWithGun()) padTalk(); }          // (0.24.0: ZR without a gun talks; with one it fires, in footInput)
            else if (a === F.sprint) { if (isClick(FOOT, F.sprint)) { sprintOn = !sprintOn; sprintOffT = 0; } }
            else if (a === F.attack) strikeHit = true;
            else if (a === F.kick) kickTry();                               // (0.21.1 the kick's own button: with the fists, someone in reach in front; src/sim/fight/fight.js)
            else if (a === F.jump) { if (!(btnOf(FOOT, F.kick) < 0 && kickTry()) && !room.on) jump(); }   // (0.8.2, src/sim/player.js; a kick here too only when it has no button)
            else if (a === F.wprev || a === F.wnext) nextWeapon(a === F.wnext ? 1 : -1);
            else if (a === F.map) openBigmap(true);
            else if (a === F.phone) openPhone(!phone.open);
            else if (a === F.focus) focusButton();                          // (0.9.0: the D-pad's shortcuts)
            else if (a === F.gps) gpsButton();
        } else if (camMode === 6) {                                         // (0.25.0 at a boat's wheel)
            if (a === D.exit) padInteract(); else if (a === D.map) openBigmap(true); else if (a === D.phone) openPhone(!phone.open); else if (a === D.gps) gpsButton(); else if (a === D.focus) focusButton();
        } else if (camMode === 7) {                                         // (0.21.0 flying)
            // (0.45.3, owner: "the fly mode, manual or auto, changed with the D-pad up") ▲ before its own binding; the helicopter has no mode
            if (i === 12 && (airK === 1 || (airK === 2 && rc.kind < 2))) { airMode(); return; }
            if (a === D.exit) padInteract(); else if (a === D.cam) airView(); else if (a === D.map) openBigmap(true); else if (a === D.phone) openPhone(!phone.open); else if (a === D.gps) gpsButton(); else if (a === D.focus) focusButton();
        } else {
            if (a === D.exit) padInteract();
            else if (a === D.cam) { drive.view = (drive.view + 1) % (drive.veh.bike ? 3 : 4); COCK.yaw = COCK.pitch = 0; }   // (0.16.33: 3 = from his seat)
            else if (a === D.map) openBigmap(true);
            else if (a === D.phone) openPhone(!phone.open);
            else if (radio.ok && a === D.radio) radioAct('toggle');       // the car radio (0.8.3, src/audio/radio.js)
            else if (radio.ok && a === D.rnext) radioAct('next');
            else if (radio.ok && a === D.rprev) radioAct('prev');
            else if (radio.ok && a === D.rsrc) radioAct('src');
            else if (radio.ok && a === D.rwheel) openWheel('hold');
            else if (a === D.focus) focusButton();
            else if (a === D.gps) gpsButton();
            else if (a === D.lights) cycleLights(1);
            else if (a === D.seat) seatButton();                         // (0.65.0 the next free seat)
        }
        return;
    }
    if (i === 2) { tod = (tod + 1) % 3; hudText(); }                  // X: day / sunset / night
    else if (i === 3) quickPreset();                                 // Y: Detailed or Light
    else if (i === 8) { showHud = !showHud; hudText(); }             // −: hide the text
}
const PAD_DIR = ['up', 'down', 'left', 'right'], PAD_FACE = ['down', 'right', 'left', 'up'];
// ---------------------------------------------------------------- 0.34.0: locked cars (src/sim/locks.js, src/ui/lock.js)
let lockCar = null;
function lockFor(c, list) { return lockOf(c, list === world.cars.moving || list === 'traffic', list === world.cars.left || list === world.cars.police || list === 'left' || list === 'police'); }
function lockNear() { return seq.near ? lockFor(seq.near, seq.nearList) : 0; }
function lockPins(c, list) { return pinsOf(c, list === world.cars.moving || list === 'traffic'); }   // (0.38.0: a key lock's pins, 2-4)
function carName(c) { const M = MODELS[SI_NAMES[c.si]]; return M ? M[0] + ' ' + M[1] : ''; }
// A / OK beside a car: in, or what stands in the way
function tryEnter() {
    const c = carNear(); if (!c) return;
    const L = lockNear();
    if (!L) { startEnter(); return; }
    if (seq.nearList === world.cars.moving) {                       // a driver who locked up: a gun in his hand opens it
        if (L < 2 || gunOut()) { startEnter(); return; }
        toast(t.lk_driver, 3000); uiSound('select'); return;
    }
    if (L >= 2 && !c.hacked) { toast(t.lk_needHack, 4000); hackAim = c; openAppId('wink'); return; }
    lockCar = c; pickOpen(L, carName(c), lockPins(c, seq.nearList)); held.up = held.left = held.right = false; if (MyPC.apiLevel >= 17) MyPC.back(true);
}
// the WAiNK row: the immobiliser of the car in its sights
function hackCar(c) {
    if (!c || !player.on || camMode !== 5) return;
    const L = lockFor(c, world.cars.parked.indexOf(c) >= 0 ? 'parked' : 'left'); if (L < 2 || c.hacked) return;
    openPhone(false); hackAim = null; lockCar = c; hackOpen(L, carName(c)); if (MyPC.apiLevel >= 17) MyPC.back(true);
}
function lockEnd(done, mode) {
    if (MyPC.apiLevel >= 17) MyPC.back(false);
    if (s3.lock) { s3.lock = false; s3.lockDone = done; return; }      // (0.88.0: a lock of the story's)
    const c = lockCar; lockCar = null; if (!c) return;
    if (done === 1 && mode === 'hack') { c.hacked = true; c.picked = true; toast(t.lk_nowPick, 3000); promptK = ''; if (carNear() === c) startEnter(); return; }   // (0.38.0: an electronic lock hacked = the doors open; no pick after it)
    if (done === 1) { c.picked = true; if (carNear() === c) startEnter(); return; }
    if (done === -1) { carAlarm(c.x, c.z); alarm(c.x, c.z, 18); crime(c.x, c.z, lock.tier >= 2 ? 6 : 12); }   // the alarm: people look, someone may call
}
function lockTick(dt) {
    if (!lock.open) return;
    if (!player.on || camMode !== 5 || player.knockT > 0 || game.over || (!lockCar && !s3.lock) || (lockCar && Math.hypot(lockCar.x - player.x, lockCar.z - player.z) > 12)) { lockCar = null; if (s3.lock) { s3.lock = false; s3.lockDone = -2; } lockClose(); return; }
    const G = MyPC.gamepad, held9 = (i) => !!(G && PADS.n && G.pressed(i));
    const lx = pad(0) || (held9(15) ? 0.7 : held9(14) ? -0.7 : 0), ry = pad(3), rx = pad(2), ly = pad(1);
    lockStep(dt, lx, ry > 0.5 || held9(7) || held9(0), Math.abs(rx) + Math.abs(ry) > Math.abs(pad(0)) + Math.abs(ly) ? rx : pad(0), Math.abs(rx) + Math.abs(ry) > Math.abs(pad(0)) + Math.abs(ly) ? ry : ly);
}
// the interact button (A by default): a mission's marker, a shop's door, a car next to him, or out of the car
// (0.63.0, owner: "arresting a criminal when I'm near him must appear as the fast action on A; no miss when a car and a criminal are
// near me together") on foot in the police career, A (OK on the remote, E on the keyboard) gives the order src/sim/cop.js quickOrder
// picks for the suspect in reach, before a car, a door or a person beside him; the prompt says which, as the wheel names it
function copQuickId() { return isPolice() && camMode === 5 && player.on && player.knockT <= 0 && !room.on && !menuState.open && !seq.on && !talk.on && !phone.open && !cine.on && !arrestBusy() ? (cop.call && cop.call.mate ? mateQuick(player.x, player.z, player.h) : quickOrder()) : ''; }   // (0.69.0: his call's suspects)
function copQuick() { const id = copQuickId(); if (!id) return false; copOrder(id, cop.call && cop.call.mate ? team.G : cop.qA); promptK = '#'; return true; }
function padInteract() {
    // (0.45.3, owner: "on a drone the interaction with people, doors or cars must be disabled completely so A returns") flying,
    // A only lands / packs up: nothing near where he stands (Salma, a taxi, a door, a mission, a car) takes it
    if (camMode === 7) { leaveAir(); return; }
    if (coopHelp() || coopTake()) return;                           // (0.68.0: the friend down / arrested beside him) (0.69.0: his gift)
    if (copQuick()) return;                                         // (0.63.0: a suspect within reach: Arrest / Hands up, before a car beside him)
    const g = relNear(); if (g && (g === 'wait' || aTalks())) { relTalk(); return; }   // (0.15.1 Salma: waiting for her; meeting, dinner)
    if (rydeNear()) { rydeBoard(); rydeViewReset(); return; }       // (0.14.0: into the taxi)
    if (room.on) { if (!inside.near && aTalks() && talkNear()) talkOpen(talkNear()); else roomInteract(); return; }   // (0.16.0: someone in the place)
    if (nearStart()) startNear();
    else if (camMode === 5 && aTalks() && salmaNear()) talkOpen(salmaNear());   // (0.17.16)
    else if (jobs.kind !== 'fight' && !heatBlocks() && shopNear()) { padMenuT = performance.now(); shopOrClub(); }
    else if (camMode === 5 && aTalks() && talkNear()) talkOpen(talkNear());     // (0.16.0) facing someone: talk
    else if (camMode === 5 && player.on && chopperNear(player.x, player.z)) flyChopper();   // (0.21.0)
    else if (camMode === 5 && player.on && planeNear(plane, player.x, player.z, 6.5)) flyPlane();   // (0.28.0)
    else if (camMode === 7) leaveAir();
    else if (camMode === 5 && ladderNear()) climbLadder();          // (0.87.0)
    else if (camMode === 5 && player.on && boatNear(player.x, player.z)) boardBoat(boatNear(player.x, player.z));   // (0.17.0 a boat)
    else if (camMode === 5) { if (player.knockT <= 0 && carNear()) tryEnter(); }
    else if (camMode === 6) leaveBoat();
    else if (camMode === 3) startExit();
}

// a passer-by he struck who hits back (0.8.2, src/sim/combat.js hurt): only against fists, a bat or a knife on foot; becomes a
// fighter (src/sim/agents.js) dressed as he was, as hurt as he was
// Focus (0.8.7): R3 or the remote's Play / Pause, in play only (on foot or at the wheel, not in a cutscene, getting in / out, a menu)
// the next story mission on / off the GPS (0.9.0, a D-pad shortcut; as OK on it in Pause menu > Missions)
function gpsButton() {
    if (story.cur || !story.data) return;
    trackStory(!story.track); if (story.track) navClear(); saveGame(tod); toast(story.track ? t.ms_tracking : t.ms_notrack, 1500);
}
// ---------------------------------------------------------------- his vehicle's lights (0.9.3, owner: "front and back, night lights
// and high beam on a button, the brake lights when braking, the reversing lights going backwards; his own tail lights special")
// mode: 0 auto (dipped at night), 1 dipped, 2 high beam, 3 off; saved with MyPC.save('lights')
const HL = { mode: 0, enterT: -9, was: false, brkIn: false, brake: false, rev: false, fwd0: 0, bT: 0 };
const HL_SVG = '<svg viewBox="0 0 24 16"><path d="M10 2C5 2 2 5 2 8s3 6 8 6V2z" fill="currentColor"/><path d="M13 3h9M13 6.3h9M13 9.7h9M13 13h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
function headOn() { return HL.mode === 1 || HL.mode === 2 || (HL.mode === 0 && L.night > 0.3); }
function myLights() {                     // the flags his car's lights are drawn with (src/engine/shaders.js CAR_FS)
    return (headOn() ? 1 : 0) + (HL.brake ? 16 : 0) + (HL.rev ? 32 : 0) + (HL.mode === 2 ? 64 : 0) + 128;
}
function cycleLights(d) {
    if (!drive.on || camMode !== 3) return;
    HL.mode = (HL.mode + d + 4) % 4; try { MyPC.save('lights', HL.mode); } catch (e) { }
    toast(t['lt_' + HL.mode], 1600); MyPC.announce(t['lt_' + HL.mode]); hlHud();
}
// each step in his vehicle: braking (his foot on it while rolling forward, or slowing hard), reversing (rolling backwards)
function lightsStep(dt) {
    const v = drive.veh, f = v.fwdSpeed || 0;
    if (!HL.was) { HL.was = true; HL.enterT = time; HL.fwd0 = f; }
    const dec = (HL.fwd0 - f) / Math.max(dt, 1e-3); HL.fwd0 = f;
    if ((HL.brkIn && f > 0.3) || (f > 0.8 && dec > 3.5) || (HL.brkIn && Math.abs(f) < 0.3 && !v.bike)) HL.bT = 0.3; else HL.bT -= dt;
    HL.brake = HL.bT > 0;                                              // (held a moment: no flicker)
    HL.rev = f < -0.35;
}
// the traffic's brake lights: slowing (over 1.5 m/s²) or held still in the traffic / at a red light (smoothed: no flicker)
function trafficBrakes(list, dt) {
    for (let i = 0; i < list.length; i++) {
        const c = list[i], v = c.v || 0, dec = (c.pv - v) / Math.max(dt, 1e-3);
        if (dec > 1.5 || (v < 0.4 && c.pv < 0.6)) c.bk = 0.35; else c.bk -= dt;
        c.pv = v;
    }
}
// his vehicle for the lights' glow (src/world/carlights.js), and the lists of the others: made once, filled in place
const MYO = new Float32Array(3), MYL = { on: false, ox: 0, oy: 0, oz: 0, R: null, fx: 0, fz: 1, style: 'hatch', head: 0, brake: false, rev: false, speed: 0 };
let LAMP_LISTS = null;
function lampLists() { if (!LAMP_LISTS && world.cars) LAMP_LISTS = [world.cars.moving, world.cars.police]; return LAMP_LISTS || []; }
function myLamps() {
    MYL.on = drive.on && camMode === 3 && drive.hp > 0; if (!MYL.on) return MYL;
    const v = drive.veh, fl = Math.sqrt(v.R[6] * v.R[6] + v.R[8] * v.R[8]) || 1;
    carOrigin(MYO); MYL.ox = MYO[0]; MYL.oy = MYO[1]; MYL.oz = MYO[2]; MYL.R = v.R; MYL.fx = v.R[6] / fl; MYL.fz = v.R[8] / fl; MYL.style = drive.style;   // (as the car is drawn)
    MYL.head = headOn() ? (HL.mode === 2 ? 2 : 1) : 0; MYL.brake = HL.brake; MYL.rev = HL.rev; MYL.speed = Math.abs(v.fwdSpeed || 0);
    return MYL;
}
function hlHud() {
    if (!hudHL) return;
    const m = drive.on ? (HL.mode === 3 ? 0 : HL.mode === 2 ? 3 : headOn() ? 2 : 1) : 0;   // 0 hidden, 1 auto (off now), 2 dipped on, 3 high beam
    if (m === hudHLV) return; hudHLV = m;
    hudHL.className = 'hl' + (m ? ' m' + m : '');
}
function focusButton() {
    if (!(camMode === 5 || camMode === 3) || seq.on || cine.on || game.over || menuState.open || bigmap.open || wheel.open) return;
    if (mate.on) { toast(t.co_noFocus, 2500); return; }               // (0.67.0: one clock for both: no slow motion while playing together)
    if (toggleFocus()) MyPC.announce(focus.on ? t.fo_on : t.fo_off); else toast(t.fo_empty, 1500);
}
function fightBack(P) {
    if (!player.on || drive.on || !WEAPONS[arms.cur].melee || room.on) return false;
    const A = spawnAgent(1, 0, P.rx, P.rz, Math.atan2(player.x - P.rx, player.z - P.rz)); if (!A) return false;
    A.civ = true; const Q = A.P; Q.col.set(P.col); Q.body = P.body; Q.scale = P.scale; Q.hp = P.hp; Q.y = P.y;
    setHostile(A, true); P.on = false;
    return true;
}
// (0.10.8, owner) the driver he pulls out of a car: 30 % try to stop him (follow him and the car, shove, no real blows),
// 20 % fight him for real, the rest run; nobody vanishes in his sight (people.js `vic`, agents.js gives up after 4 s lost)
const JACK = { n: 0, resist: 0, attack: 0, run: 0, last: '' };
function carjacked(P) {
    const r = crowd.rand(); JACK.n++;
    if (r < 0.5 && !room.on) {
        const A = spawnAgent(1, 0, P.rx, P.rz, Math.atan2(player.x - P.rx, player.z - P.rz));
        if (A) {
            A.civ = true; const Q = A.P; Q.col.set(P.col); Q.body = P.body; Q.scale = P.scale; Q.hp = P.hp; Q.y = P.y;
            if (r < 0.3) { A.resist = true; A.dmgK = 0.2; A.rateK = 0.8; JACK.resist++; JACK.last = 'resist'; }
            else { A.dmgK = 1; JACK.attack++; JACK.last = 'attack'; }
            setHostile(A, true); P.on = false; P.vic = false;
            return;
        }
    }
    JACK.run++; JACK.last = 'run';
    flee(P, Math.atan2(P.rx - player.x, P.rz - player.z) + (crowd.rand() - 0.5) * 0.6, 2);
}
// his club's door: in (0.8.1, src/sim/club.js); any other place: its screen
// (0.11.0) every place has a room: in if it is open (a safehouse once his; a respray garage driven into); races and the ring:
// their screen as before
let shopAt = '';
function shopOrClub() {
    const S = shops.near; shopAt = '';
    if (!S || !S.tpl) { openShop(); return; }
    if (S.kind === 'safe' && drive.on && shops.owned[S.id]) {              // (0.14.0) into his garage: stored, registered
        const plateWas = drive.own, r = storeCar(S);
        if (r) { toast(r === 'full' ? t.veh_full : r === 'unreg' ? t.veh_unreg : t.gg_busy, 3000); return; }
        placePlayer(S.px, S.pz, S.h + Math.PI); camMode = 5; hudText();
        const G = garage.list.find(g => g.at === S.id && (plateWas ? g.id === plateWas : true) && g === garage.list[garage.list.length - 1]) || garage.list.find(g => g.at === S.id);
        toast((plateWas ? t.veh_back : t.veh_stored).replace('%s', G ? '\u2066' + G.plate + '\u2069' : ''), 4000); saveGame(tod); return;
    }
    if (!isOpen(S, clock.min)) { toast(doorText(S), 2500); return; }
    if (S.kind === 'safe' && !shops.owned[S.id]) { openShop(); return; }
    if (S.tpl === 'garage') { if (!drive.on || drive.veh.bike) { openShop(); return; } }
    else if (!player.on) return;
    enterClub(S, todNow > 0.95); liveFor(1200);
}
const VIP_PRICE = 500;
function roomInteract() {                                          // in a place: out at the door; its spots (src/sim/club.js uses)
    const n = inside.near;
    if (n === 'exit') { leaveClub(); return; }
    if (!n) return;
    if (n === 'save') { saveGame(tod); toast(t.msg_saved2, 2000); uiSound('ok'); return; }
    if (n === 'sleep') { if (!trySleep()) { toast(t.fx_sleepNo || '', 2500); return; } player.hp = CS.hp; shopEnv.sleep(); bizStep(0, 0.5); saveGame(tod); toast(t.msg_slept, 2500); uiSound('ok'); return; }   // (0.47.0 trySleep: one sleep a night, it was endless business income)
    if (n === 'vip') {                                                 // (0.15.0) the VIP booth: 500 DH to the doorman, for the night
        if (club.vipOpen) { toast(t.vip_in, 2500); return; }
        if (game.money < VIP_PRICE) { toast(t.vip_money.replace('%d', VIP_PRICE), 3000); uiSound('back'); return; }
        why('vip', shopNameOf(club.S)); game.money -= VIP_PRICE; vipOpen(); toast(t.vip_in, 3000); uiSound('ok'); return;
    }
    if (n === 'wardrobe') { openWardrobe(); return; }                   // (0.16.27 a clothes shop: the mirror, the till)
    shops.near = club.S; shopAt = n; padMenuT = performance.now(); openShop();
}
// (0.16.27) the clothes shop's screen: he steps onto the rug before the mirror, facing it; the camera looks at him from the mirror
const WDV = new Float32Array(2);
const wdEnv = { t: () => t, money: (n) => moneyText(n), cash: () => game.money, pay: (n, where) => { why('clothes', where); game.money -= n; },
    apply: (w) => applyOutfit(player.P, w), shopName: (S) => shopNameOf(S), sound: (k) => uiSound(k === 'open' ? 'switch' : k === 'tick' ? 'select' : k === 'back' ? 'back' : 'ok'),
    toast: (s) => toast(s, 2600), save: () => saveGame(tod), closed: () => { hudText(); } };
function openWardrobe() {
    const M = club.T.mirror || [0, 6]; toWorld(M[0], M[1], WDV);
    placePlayer(WDV[0], WDV[1], club.h); player.y = club.oy; player.camInit = false;
    wdOpen(club.S, wdEnv); hudText();
}
function wardrobeView() {                                               // the camera at the mirror, him a little left of the middle (the panel is on the right)
    const M = club.T.mirror || [0, 6], h = club.h + wd.rot;
    toWorld(M[0] + 0.55, M[1] + 2.55, WDV); eye[0] = WDV[0]; eye[1] = club.oy + 1.45; eye[2] = WDV[1];
    toWorld(M[0] + 1.05, M[1], WDV); look[0] = WDV[0]; look[1] = club.oy + 0.92; look[2] = WDV[1];
    player.h = player.wantH = h;
}
// (0.16.31, owner: "in dev mode an option to spawn any car") Developer tools > Spawn a vehicle: ◀ ▶ the kind (every C3 colourway too),
// OK = parked a few metres in front of him, to get into as any other
const SPAWN = [['hatch', 0], ['bus', 0], ['truck', 0], ['tipper', 0], ['sedan', 0], ['van', 0], ['pickup', 0], ['suv', 0], ['taxi', 0], ['scooter', 0], ['moto', 0], ['c3', 0], ['c3', 1], ['c3', 2], ['c3', 3], ['c3', 4], ['c3', 5], ['tesla', 0], ['heli', 0], ['plane', 0]];
let airK = 0;                                                        // (0.28.0) at camMode 7: 0 the helicopter, 1 the airplane
let spawnIdx = 0;
function spawnName(i) { const s = SPAWN[i]; if (s[0] === 'heli') return t.hc_name; if (s[0] === 'plane') return t.pl_name; const M = MODELS[s[0]]; return M[0] + ' ' + M[1] + (s[0] === 'c3' ? '  ·  ' + (s[1] + 1) + '/6' : ''); }
// the helicopter: set down on the nearest clear spot of the street in front of him (its rotor wants room)
function spawnChopper() {
    if (!CHOP.ready) { toast(CHOP.err || '?', 3000); return; }
    const h = player.h; let x = player.x + Math.sin(h) * 6, z = player.z + Math.cos(h) * 6;
    for (let k = 0; k < 24; k++) {                                    // ahead of him first, then round him, farther out
        const a = h + (k % 8) * 0.785, r = 6 + Math.floor(k / 8) * 3.5, px = player.x + Math.sin(a) * r, pz = player.z + Math.cos(a) * r;
        let clear = true; for (let j = 0; j < 8 && clear; j++) if (insideBuilding(px + Math.sin(j * 0.785) * 4, heightAt(px, pz) + 1, pz + Math.cos(j * 0.785) * 4)) clear = false;
        if (clear && !insideBuilding(px, heightAt(px, pz) + 1, pz)) { x = px; z = pz; break; }
    }
    putChopper(x, z, h + Math.PI / 2); toast(t.hc_name, 1800);
}
function spawnVehicle(i) {
    if (drive.on || !player.on) { toast(t.sp_out || '', 2000); return; }
    if (SPAWN[i][0] === 'heli') { spawnChopper(); return; }
    if (SPAWN[i][0] === 'plane') { if (!AIRM.kinds[0].ready) { toast(AIRM.err || '?', 3000); return; } const h = streetHeading(player.x, player.z); putPlane(plane, player.x + Math.sin(h) * 7, player.z + Math.cos(h) * 7, h); return; }
    const s = SPAWN[i], st = s[0], si = world.cars.styles.indexOf(st), bike = isBike(si);
    const off = HALF_L[si] > 3 ? 5.5 : 4.5, fx = Math.sin(player.h), fz = Math.cos(player.h), x = player.x + fx * off, z = player.z + fz * off, h = player.h + Math.PI / 2;
    const c = standing({ style: st, si, kvx: 0, kvz: 0, kw: 0, x, y: footAt(x, z), z, h, c: st === 'c3' ? C3_VARS[s[1]] : st === 'taxi' ? TAXI : st === 'bus' ? BUS : st === 'truck' ? TRUCK_PAINTS[0] : st === 'tipper' ? TRUCK_PAINTS[4] : PAINTS[(i * 3) % PAINTS.length], lights: 0, lean: bike ? -0.13 : 0, hp: 100, dk: 0, wreck: false, fireT: 0 });
    world.cars.left.push(c); toast(spawnName(i), 1800);
}
// (0.32.0) the drive-in workshops (src/sim/bay.js): the door's logic each step, the car held and unhurt behind it, the
// screen when it is shut
function garageStep(dt) {
    if (!drive.on || camMode !== 3 || game.over) { if (bay.st || bay.served >= 0) bayReset(); drive.safe = false; return; }
    const v = drive.veh, was = bay.near;
    const usable = !v.bike && drive.dims.l <= 6 && !seq.on && !cine.on;
    const r = bayStep(dt, v.px, v.pz, v.speed, usable, heat.level > 0 && heat.seen, menuState.open);
    drive.safe = bay.st !== 0 && bay.k > 0.6;
    if (was < 0 && bay.near >= 0 && bay.st === 0 && usable && bayLz(BAYS[bay.near], v.px, v.pz) < -3) toast(t.bay_in, 3000);
    if (r === 'shut') {
        const P = bayPose(), S = SHOPS.find(q => q.id === BAYS[bay.i].id);
        v.setPose(P[0], v.py, P[1], P[2]); drive.camInit = false;
        if (S) { shops.near = S; shopAt = ''; openShop(); }
        if (bay.seen) toast(t.bay_seen, 4000);
    } else if (r === 'done') drive.camInit = false;
}
// the workshops' roller doors, as slats: down as far as they are closed, the roll over them
const SLAT = 0.23;
function fillBays() {
    for (let i = 0; i < BAYS.length; i++) {
        const B = BAYS[i], dx = B.x - eye[0], dz = B.z - eye[2]; if (B.y === null || dx * dx + dz * dz > 150 * 150 || !sphereVisible(PLANES, B.x, B.y + 2, B.z, 7)) continue;
        const x = B.x - B.fx * 4.28, z = B.z - B.fz * 4.28, top = B.y + BAY_H, low = top - BAY_H * (bay.st && bay.i === i ? bay.k : 0);
        const qy = Math.sin(B.h / 2), qw = Math.cos(B.h / 2), k = KEY_SLAT, d = carData[k];
        for (let y = low + SLAT / 2; carCount[k] < 96; y += SLAT) {
            const o = carCount[k] * INST, last = y >= top;
            d[o] = x; d[o + 1] = last ? top + 0.04 : y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = 0.6; d[o + 5] = 0.62; d[o + 6] = 0.66; d[o + 7] = 0;
            d[o + 8] = 0; d[o + 9] = qy; d[o + 10] = 0; d[o + 11] = qw; carCount[k]++;
            if (last) break;
        }
    }
}
// ---------------------------------------------------------------- lifecycle
function startLoop() { if (!raf && !ctxLost) { last = 0; acc = 0; lastDraw = 0; raf = requestAnimationFrame(frame); } }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

MyPC.init({
    ownMenu: true,
    keys: ['channel', 'media'],                          // CH + / CH - on the remote: the next / previous weapon on foot; Play / Pause: Focus (0.8.7)
    uses: [],                                            // (API 26: none of My PC's photo / video / music apps to prepare)
    onInit: async function (inf) {
        info = inf; t = TEXT[inf.lang] || TEXT.en;
        heroFromProfile(inf); nameTexts(t, TEXT[inf.lang] ? inf.lang : 'en'); ME.n = hero.name; ME.h = hero.handle;   // (0.15.4 the hero carries the profile's name)
        document.documentElement.lang = TEXT[inf.lang] ? inf.lang : 'en';
        if (inf.rtl) document.documentElement.setAttribute('dir', 'rtl');
        canvas = document.getElementById('c'); hud = document.getElementById('hud');
        touchOff = touchLookInit(canvas, touchPlay, lookBy);   // (0.38.0 a finger on the picture turns the camera) (0.47.0 touchOff: its listeners off in onDestroy, when touch.js gives a remover)
        kmOff = kmInit({ el: canvas, wants: kmWants, press: onButton, playing: kmPlaying, lost: kmLost, cursor: xboxCursor }); keyText(() => t); KM.onChange = kmChanged;   // (0.59.0 the keyboard and the mouse)
        tier = inf.quality && inf.quality.tier || 'mid';
        devKind = kindOf(navigator.userAgent, inf.device && inf.device.kind || ('gamepadInputEmulation' in navigator ? 'xbox' : ''));   // (that one exists in Edge on an Xbox only)
        if (devKind === 'xbox') { PADS.xbox = true; document.documentElement.classList.add('xbox'); }   // (its buttons' names; the HUD inside a TV's safe area: css/game.css)
        tuneStart(devKind === 'pc' || devKind === 'xbox' ? 3 : 0);         // (0.87.1: src/engine/gputune.js)
        // the profile's graphics settings on this kind of device (0.72.0); (0.87.1: an Xbox that counted as a PC until My PC knew better keeps its settings)
        S = clean(MyPC.load(gfxKey(devKind), null) || (devKind === 'xbox' ? MyPC.load(gfxKey('pc'), null) : null), tier, devKind);
        feel.fn = buzz;                                  // (0.73.0 shots and explosions felt in the controller)
        loadControls();                                   // the profile's controller buttons (Settings > Controls)
        conLeft();
        try { const m = MyPC.load('lights', 0); if (m >= 0 && m < 4) HL.mode = m | 0; } catch (e) { }   // (his headlights' mode, 0.9.3)
        loadMix(MyPC.load('audio', null));                // the profile's sound levels (Settings > Audio)
        loadSeason();                                     // (0.14.6 the season: its weather odds, how people dress)
        viceInit({ t: () => t, storyOn: () => !!story.cur, day: () => rel.day, dead: () => !!game.over, shopName: shopNameOf, impact: () => impact(0.7) });   // (0.15.3)
        menInit({ busy: () => !!story.cur || career.id !== 'underworld' || !!world.town, air: () => chop.on || plane.flying || !!boats.drive || player.swim });
        romanceInit({ bark: (a) => { toast(t.rl_name + ': ' + a.line, 3200); talkVoice(null, a, true); }, t: () => t, eye: () => eye, look: () => look,   // (0.22.0 her coming and going, her words: src/sim/salmawalk.js, salmatalk.js)
            air: () => chop.on || plane.flying || !!boats.drive, busy: () => menuState.open || mission.cine || talk.on || LOAD.on, storyOn: () => !!story.cur, where: (x, z) => whereText(x, z), loseHeat,     // (0.15.1 Salma: src/sim/romance.js)
            heal: () => { player.hp = CS.hp; }, timeJump: (m) => { loadShow(); setClock(clock.min + m); todNow = todOf(clock.min); tod = Math.round(todNow); hudText(); } });
        // (0.16.0) talking with people: what each answer does in the world (src/sim/talk.js)
        talkInit({ key: (b) => PADS.n ? glyph(b) : '', threaten: (P) => { crime(P.rx, P.rz, 1); alarm(P.rx, P.rz, 18); P.vic = true; flee(P, Math.atan2(P.rx - player.x, P.rz - player.z), 2); },
            salma: salmaP, salmaHold, salmaGreet, salmaOpts, salmaPick, hasRoute: () => nav.on,
            speak: (P, a, her) => talkVoice(P, a, her),
            t: () => t, hud: () => hud, inRoom: () => room.on, night: () => clock.min >= 21 * 60 || clock.min < 6 * 60,
            placeKind: () => room.on && club.S ? (club.S.tpl === 'club' ? 'club' : club.S.tpl || 'street') : 'street',
            busy: () => phone.open || menuState.open || seq.on || cine.on || !!story.cur || !!jobs.kind || drive.on || room.on || CAM.on,
            sound: (k) => uiSound(k === 'move' ? 'select' : 'ok'), clockText: () => clockText(clock.min),
            copsNear: () => { for (const c of policeCars()) if (Math.hypot(c.x - player.x, c.z - player.z) < 140) return true; return false; },
            direct: (P) => {                                              // the nearest place of a kind that suits the hour, on the phone
                const night = clock.min >= 20 * 60 || clock.min < 5 * 60, want = night ? ['club', 'biz', 'guns'] : ['biz', 'guns', 'safe'];
                let S = null, bd = 1e18; const k0 = want[(P.nm + P.met) % want.length];
                for (const Q of SHOPS) { if (Q.kind !== k0 || ageHidden(Q) || Q.px === undefined) continue; const d = (Q.px - player.x) ** 2 + (Q.pz - player.z) ** 2; if (d < bd && d > 400) { bd = d; S = Q; } }
                if (!S) return '';
                setWaypoint(S.px, S.pz);
                return t.tk_dir.replace('%s', shopNameOf(S)).replace('%d', Math.round(Math.sqrt(bd) / 10) * 10);
            },
            news: (P) => {                                                // what they know: drawn from the game as it is now
                const K = ['guns', 'cops', 'ghost', 'race', 'ring', 'club', 'calm'], k = K[(P.nm * 3 + P.said + Math.floor(clock.min)) % K.length];
                const near = (kind) => { let S = null, bd = 1e18; for (const Q of SHOPS) { if (Q.kind !== kind || ageHidden(Q) || Q.px === undefined) continue; const d = (Q.px - player.x) ** 2 + (Q.pz - player.z) ** 2; if (d < bd) { bd = d; S = Q; } } return S; };
                const dist = (S) => Math.round(Math.hypot(S.px - player.x, S.pz - player.z) / 10) * 10;
                if (k === 'guns') { const S = near('guns'); if (S) return t.tk_nw.guns.replace('%d', dist(S)); }
                if (k === 'cops' && heat.level > 0) return t.tk_nw.cops;
                if (k === 'ghost' && !age.kid && gig.on.ghost) { gigOffer('ghost'); return t.tk_nw.ghost; }
                if (k === 'race') { const S = near('race'); if (S && (clock.min >= 19 * 60 || clock.min < 3 * 60)) return t.tk_nw.race.replace('%d', dist(S)); }
                if (k === 'ring') { const S = near('fight'); if (S) return t.tk_nw.ring.replace('%s', shopNameOf(S)); }
                if (k === 'club' && !age.kid) { const S = near('club'); if (S) return t.tk_nw.club.replace('%s', shopNameOf(S)); }
                return t.tk_nw.calm;
            },
            share: (P, kind) => {                                         // a tea / a meal, or a drink at a club: time passes, he feels better
                const cost = kind === 'eat' ? 40 : 60; why('talk', ''); game.money -= Math.min(game.money, cost);
                const nm = (P.body ? t.tk_nf : t.tk_nm)[P.nm % 12];
                player.hp = Math.min(CS.hp, player.hp + 25); talkClose();
                setClock(clock.min + 30); todNow = todOf(clock.min); tod = Math.round(todNow); hudText();
                mission.banner = (kind === 'eat' ? t.tk_share : t.tk_shareD).replace('%s', nm); mission.bannerSub = ''; mission.bannerT = 5; mission.bannerKind = 'note';
                return '';
            },
            dance: (P) => { P.chat = 18; P.clip = clipOf('dance'); P.frame = 0; toast(t.tk_danced.replace('%s', (P.body ? t.tk_nf : t.tk_nm)[P.nm % 12]), 2500); return ''; },
            work: (P) => { const app = age.kid ? (P.nm % 2 ? 'yummo' : 'yalla') : ['yummo', 'yalla', 'ghost'][P.nm % 3]; gig.on[app] = true; gigOffer(app); return t.tk_workR.replace('%s', app === 'yummo' ? 'Glovo' : app === 'yalla' ? 'inDrive' : 'Ghost'); },
            give: (P, n) => { if (game.money < n) return ''; why('talk', ''); game.money -= n; game.rep = (game.rep || 0) + 1; return ''; },
            robbed: (P) => {                                              // they hand it over and run; someone calls the police
                const n = 20 + Math.round(((P.nm * 37) % 100) * 2.8); why('talk', ''); game.money += n; crime(P.rx, P.rz, 1); alarm(P.rx, P.rz, 18);
                toast(t.tk_robbed.replace('%d', n), 2500); P.vic = true; flee(P, Math.atan2(P.rx - player.x, P.rz - player.z), 2); return '';
            },
            fightBack: (P) => { if (room.on || !fightBack(P)) { if (!P.inRoom) flee(P, Math.atan2(P.rx - player.x, P.rz - player.z), 2); } talkClose(); return ''; },
            silence: (P, n) => { if (n) { if (game.money < n) return ''; why('talk', ''); game.money -= n; } silenceWitness(P); return ''; },   // (0.16.11 a witness: told to forget it / paid)
            leave: (P, run) => { if (P.inRoom || P.seatArr) return ''; P.chat = 0; flee(P, Math.atan2(P.rx - player.x, P.rz - player.z), run ? 2 : 1); return ''; },
            obey: (P) => { if (P.inRoom) return; P.obey = 15; P.fear = 0; P.free = 0; },   // (0.40.0: an officer's command: they stay put ~15 s)
            helpLost: (P) => { game.rep = (game.rep || 0) + 2; P.chat = 0; flee(P, P.h + 0.6, 1); },
            selfie: (P) => { game.rep = (game.rep || 0) + 5; toast(t.tk_selfie, 2500); } });
        { const u = MyPC.load('ui', null); showHints = !!(u && u.hints); }
        loadHud(MyPC.load('hud', null)); showHud = hudOpt.on;
        { const c = inf.config || {}; setCurve(c.xpBase, c.xpGrow, c.xpPow); }   // (app_config: the XP curve, src/sim/focus.js CURVE)
        loadFocus(MyPC.load('focus', null));                            // Focus: XP and levels per character, kept apart from the story's save (0.8.7)          // Settings > HUD: size, accent colour, parts (0.8.5)
        if (/[?&]gfx=(\d)/.test(location.search)) {      // dev: 0 Detailed 30, 1 Detailed 60, 2 Light 60, 3 Ultra 60, 4 Console 30, 5 Console 60 (not saved)
            const g = +RegExp.$1; devGfx = true; S = applyPreset(defaults(tier), g === 2 ? 0 : g === 3 ? 2 : g > 3 ? 3 : 1); S.fps = g && g !== 4 ? 60 : 30;
        }
        if (/[?&]opt=([a-z0-9:,]+)/.test(location.search)) {   // dev: single options on top, e.g. opt=shadows:2,build:3,fps:30 (not saved)
            devGfx = true;
            for (const kv of RegExp.$1.split(',')) { const [k, v] = kv.split(':'); if (k === 'fps') S.fps = +v === 60 ? 60 : 30; else if (k in COUNT && +v >= 0 && +v < COUNT[k]) S[k] = +v; }
            S.preset = presetOf(S);
        }
        derive(S, G, tier, devKind);
        if (/[?&]tod=(\d)/.test(location.search)) { tod = todNow = +RegExp.$1; setClock(TOD_MIN[tod]); }
        if (/[?&]cam=(\d)/.test(location.search)) camMode = +RegExp.$1; else startFoot = true;
        if (/[?&]at=(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)/.test(location.search)) {   // dev: free camera at x, z, height above the street, heading (deg)
            camMode = 1; camPos[0] = +RegExp.$1; camPos[2] = +RegExp.$2; camAt = +RegExp.$3; freeYaw = +RegExp.$4 * Math.PI / 180; startFoot = false;
        }
        if (/[?&]res=(\d+)/.test(location.search)) {   // dev: a fixed size (a width, or 0..5 = 1280, 1152, 1024, 960, 854, 768)
            const v = +RegExp.$1; resLock = RES_W.indexOf(v < 10 ? [1280, 1152, 1024, 960, 854, 768][v] : v);
        }
        resIdx = resLock >= 0 ? resLock : G.res >= 0 ? G.res : G.r0; canvas.width = picSize()[0]; canvas.height = picSize()[1];
        bootMark('start');
        try {
            if (!createContext(canvas, !/[?&]nodesync\b/.test(location.search))) { MyPC.fail(t.nogl); return; }   // (0.47.0: the regex held a backspace character, not \b: ?nodesync never matched)
            canvas.addEventListener('webglcontextlost', onCtxLost);   // (0.47.0)
            MyPC.progress(0.05);
            if (devKind === 'tv' || devKind === 'phone') { programs(); PO = P; DIAG.hdr = false; } else if (!G.con || !conSet()) hdrSet(false); if (DIAG.hdr) conPick(); leaves.k = DIAG.hdr ? 1 : 0; MyPC.progress(0.15);
            bootMark('shaders');
            await initBasis('assets/tex/basis_transcoder.js' + V, 'assets/tex/basis_transcoder.wasm' + V);
            albedo = await loadArray('assets/tex/albedo.ktx2' + V, false); MyPC.progress(0.25);
            normals = await loadArray('assets/tex/normal.ktx2' + V, true, 2); MyPC.progress(0.3);
            bootMark('textures');
            clouds = cloudTexture(); shadowMaps(); emptyVao = gl.createVertexArray();
            await loadChopper('', V);                                                             // (0.21.0) the helicopter's model
            await loadAir('', V);                                                                 // (0.28.0) the airplane's and the RC models
            await loadPolice('', V);                                                              // (0.44.0) the owner's police cars
            await loadTesla('', V);                                                               // (0.49.0) the owner's roadster as the Tesla
            await loadC3('', V, G.carq > 0);                                                      // (0.16.28) his own C3: the scan, before the cars are built
            await loadCity('assets/city/', V, p => MyPC.progress(0.3 + p * 0.15));
            await loadRegions(V);                                                                 // (0.58.0 the towns beyond Tangier)
            bootMark('city index + models');
            // every typeface of the HUD and the menu, loaded now (nothing loads later in play; 3 s at most)
            if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['600', '700', '800'].map(w => document.fonts.load(w + ' 20px "Barlow Condensed"', 'Ab'))
                .concat(['400', '500', '600'].map(w => document.fonts.load(w + ' 20px Inter', 'Ab')), ['400', '700'].map(w => document.fonts.load(w + ' 20px Cairo', 'طنجة')))), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
            bootMark('fonts');
            carBuffers(); if (G.carq) carQuality(G.carq);
            bootMark('vehicles');
            peopleTex = await loadArray('assets/people/people.ktx2' + V, false);
            await loadPeople('assets/people/', V); setupCrowd(world.area, 777, onStreet); romanceHome(); makePlayer(); initAgents(); makeRiders(); initPolice(); setupShops(); useRegion(stopsOf('tanger'), true); setupBoats(); initJobs(); jobs.venue = SHOPS.find(S => S.kind === 'fight') || null; MyPC.progress(0.95);
            // viewpoints: down the boulevard from Place de France, over the bay, above the boulevard
            const T = world.tour;
            if (T) {
                const a = T.path[0], b = T.path[Math.min(T.path.length - 1, 6)], z = T.path[T.path.length - 1];
                VIEWS.push([a[0] - 6, a[1] + 3, a[2] + 4, b[0], b[1] + 2, b[2]]);
                VIEWS.push([a[0] - 20, a[1] + 14, a[2] - 30, a[0] + 600, a[1] - 40, a[2] - 900]);
                VIEWS.push([z[0] + 60, z[1] + 55, z[2] + 70, (a[0] + z[0]) / 2, a[1], (a[2] + z[2]) / 2]);
            }
            if (T && /[?&]lineup=(\w+)/.test(location.search)) {          // dev: a row of people up close
                const name = RegExp.$1, a = T.path[2], b = T.path[5], l = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / l, dz = (b[2] - a[2]) / l;
                const cx = a[0] + dx * 5.2, cz = a[2] + dz * 5.2;
                lineup(cx, a[1] + 0.02, cz, dx, dz, name, 7);
                VIEWS.push([a[0], a[1] + 1.45, a[2], cx, a[1] + 1.0, cz]); camMode = 2; viewIdx = VIEWS.length - 1;
            }
            if (camAt !== null) {                       // a street-level start snaps onto the nearest street
                if (camAt < 5 && nearestRoad(camPos[0], camPos[2], tmp4)) { camPos[0] = tmp4[0]; camPos[2] = tmp4[2]; }
                if (freeYaw > 6.3) freeYaw = streetHeading(camPos[0], camPos[2]) + (freeYaw > 7 ? Math.PI : 0);   // dev: 999 / 1000 = along the street
                camPos[1] = heightAt(camPos[0], camPos[2]) + camAt; freePitch = camAt > 30 ? -0.35 : -0.05;
            }
            await loadStory(TEXT[inf.lang] ? inf.lang : 'en', V);
            nameTexts(story.text, TEXT[inf.lang] ? inf.lang : 'en');
            actHooks();                                                  // (0.17.0 Act 2's steps)
            { const q = /[?&]career=(badge|underworld)\b/.exec(location.search); ageLoad(/[?&]dev\b/.test(location.search) && !/[?&]age\b/.test(location.search) ? 1 : 0); career.id = q ? q[1] : lastCareer(); if (!streetOk()) career.id = 'badge'; }   // (0.57.0: under 16, the police career only)
            useStory(career.id);                                         // (0.43.0: the police career's cases, or the crime story)   // (0.40.0 the career last played; dev ?career=)
            const sv = /[?&]fresh\b/.test(location.search) ? null : loadGame();        // the saved run (dev ?fresh: a new one)
            restoreOut(); parkC3();                                      // (0.30.0 his vehicles where he left them; 0.16.28 his own C3 by Ilyas's door, the first time)
            player.hp = CS.hp;                                           // (0.8.8: the character level's maximum HP)
            careerReady = true; hadSave = !!sv; wantTitle = startFoot && !!T && (!/[?&]dev\b/.test(location.search) || /[?&]title\b/.test(location.search));   // the title screen: a normal start (dev: ?title)
            if (/[?&]story=(\d+)/.test(location.search)) setStory(+RegExp.$1);
            if (isPolice() && !/[?&]story=/.test(location.search)) setStory(career.caseIdx);   // (0.43.0: the police career's next case)            // dev: the story from mission N
            if (/[?&]dev\b/.test(location.search) && /[?&]nostory\b/.test(location.search)) setStory(99);   // dev: no story (checks that drive freely: tests/ragdoll.mjs)
            if (startFoot && T) {                                 // a new story starts on foot at Place de France, looking down the boulevard
                if (sv && sv.p) { if (sv.p.every(Number.isFinite)) placePlayer(sv.p[0] / 10, sv.p[1] / 10, sv.p[2] / 100); if (typeof sv.clk === 'number') { setClock(sv.clk); tod = Math.round(todOf(clock.min)); } else if (sv.tod >= 0 && sv.tod < 3) setTodNow(sv.tod); }
                else { startPlace(); if (isPolice()) startPolice(); }
                camMode = 5; clkPrev = clock.min;   // (0.47.0: the loaded clock is not a new day)
            }
            if (sv && sv.p && sv.rg && sv.rg !== 'tanger' && isTown(sv.rg) && startFoot && T) { const p = [player.x, player.z, player.h]; if (await switchRegion(sv.rg, false, 0)) placePlayer(p[0], p[1], p[2]); }   // (0.58.0: saved in another town: that town)
            else if (/[?&]town=(\w+)/.test(location.search) && isTown(RegExp.$1)) await switchRegion(RegExp.$1, true, 0);   // dev: ?town=sidikacem
            if (/[?&]car\b/.test(location.search)) getIn();         // dev: start in the test car
            updateCamera(0); blendLight();
            await preload(eye[0], eye[2], G.load, NEAR_TILES, p => MyPC.progress(0.5 + p * 0.4));     // the tiles close round the start
            bootMark('tiles');
            if (!crowd.frozen) startCrowd(G.ppl, eye[0], eye[2]);
            updateDetail(eye[0], eye[2], NEAR_DETAIL, G.lod + 110, 1e9);
            bootMark('detail');
            MyPC.progress(1);
        } catch (e) { if (ctxLost) { MyPC.fail(t.lost_t); return; } MyPC.report(e, { where: 'load' }); MyPC.fail(String(e && e.message || e).slice(0, 200)); return; }
        initDebug(hud); initSignals(); initCarLights(); initFx(); initMarkers(); initFire(); initRain(); buildHud();   // (0.47.0 initMarkers: their shaders and atlas at load, not on the first marker)
        initRadio();                                   // (0.8.3: the car radio, only with MyPC.music: src/audio/radio.js)
        initRadioUI(hud, { t: () => t, glyph, btn: (a) => ctl.b[DRIVE][D[a]] });
        hooks.bark = (P, k) => bark(P, k, Math.hypot(P.rx - eye[0], P.rz - eye[2]), performance.now() / 1000);
        hooks.fightBack = fightBack; enterHooks.jacked = carjacked; wreckHooks.copDown = policeCarDown;
        enterHooks.alarm = wreckHooks.alarm = (c) => { if (!isBike(c.si) && isFinite(c.x) && isFinite(c.z) && (((c.x * 7 + c.z * 3) | 0) % 5 + 5) % 5 < 3) { carAlarm(c.x, c.z); alarm(c.x, c.z, 14); } };   // (0.16.4: three parked cars in five have an alarm: it sounds, people near look round)
        if (/[?&]rain\b/.test(location.search)) { setWeather(2, true); weather.rain = weather.want = 1; weather.held = true; }   // dev: rain
        if (/[?&]weather=(\w+)/.test(location.search) && KINDS.indexOf(RegExp.$1) >= 0) { setWeather(KINDS.indexOf(RegExp.$1), true); weather.held = true; }   // dev: one kind, held
        initPlay(hud, {});
        warmShaders();                                 // (0.75.0: every shader drawn once now, not at its first use in play)
        walkReady();
        initCmdWheel(hud, { t: () => t, can: (id) => copCan(id) });   // (0.41.0)
        copInit(copEnv);
        initBigmap({ t: () => t, pads: () => (KM.on ? 0 : MyPC.gamepad && MyPC.gamepad.pads ? MyPC.gamepad.pads().length : 0), placeName: placeLabel,
            me: () => player.on ? [player.x, player.z, player.h] : drive.on ? [drive.veh.px, drive.veh.pz, drive.veh.yaw()] : [eye[0], eye[2], Math.atan2(look[0] - eye[0], look[2] - eye[2])],
            onOpen: (on) => { hudText(); if (MyPC.apiLevel >= 17) MyPC.back(on); held.up = held.down = held.left = held.right = false; if (!on) liveFor(300); } });
        arms.blood = !(info && info.config && info.config.blood === false);       // app_config.blood (on by default)
        { const o = MyPC.load('opts', null); if (o && typeof o.blood === 'boolean') arms.blood = o.blood; }   // the player's own choice (Settings)
        bloodPref = arms.blood; ageLoad(/[?&]dev\b/.test(location.search) && !/[?&]age\b/.test(location.search) ? 1 : 0); applyAge();                 // (0.13.0: under 18, no blood whatever the setting)
        if (/[?&]arms\b/.test(location.search)) { arms.have.fill(true); arms.cur = 2; arms.mag[2] = 12; arms.ammo[2] = 36; arms.mag[3] = 30; arms.ammo[3] = 90; arms.mag[5] = 6; arms.ammo[5] = 18; arms.mag[6] = 30; arms.ammo[6] = 90; arms.ammo[7] = 5; }   // dev: every weapon
        initMenu(menuEnvCache = menuEnv());
        initPhone({ caseInfo, callPatrol, patrolInfo, patrolCar, acceptCall: () => copOrder('accept'), declineCall: () => declineCall(), stationAt: () => { const m = mePos(); return nearStation(m[0], m[1]); }, ring: (on, w) => ringStep(on && !menuState.open, w), note: (w) => noteSound(w), ringTry: (w) => { ringStep(true, w); clearTimeout(ringT); ringT = setTimeout(() => { if (!wu.call) ringStep(false, w); }, 2600); },   // (0.16.4 the owner's ringtones / notification sounds)
            t: () => t, lang: () => (info && info.lang) || 'en', pads: () => (KM.on ? 0 : PADS.n), placeName: placeLabel, shopName: shopNameOf,
            me: () => player.on ? [player.x, player.z, player.h] : drive.on ? [drive.veh.px, drive.veh.pz, drive.veh.yaw()] : [eye[0], eye[2], 0],
            bizOpen: (S) => shops.owned[S.id] || BIZ[S.id].act <= (story.idx >= 16 ? 2 : 1),
            nextMission: () => { const D = story.data, M = D && !story.cur && D.missions[story.idx]; return M && Array.isArray(M.start) ? { i: story.idx, title: missionTitle(story.idx), x: M.start[0], z: M.start[1] } : null; },
            missionOn: () => !!story.cur, trackMission: (on) => { if (story.track !== on) trackStory(on); },
            pickOnMap: () => openBigmap(true, 'pick'), hideNav: () => !!(story.cur && mission.target) || ryde.st === 3,
            onOpen: (on) => { held.up = held.down = held.left = held.right = false; if (on && MyPC.apiLevel >= 17) MyPC.back(true); else if (!on && MyPC.apiLevel >= 17) MyPC.back(false); if (!phone.keep && !on) liveFor(300); },
            lockOf: (c, kind) => lockFor(c, kind), hack: (c) => hackCar(c), adult: () => age.x, save: savePhone, click: () => uiSound('ok'), tick: () => uiSound('select'), scanCar, missions: missionList, hp: () => [player.hp, player.armour || 0], openMap: () => openBigmap(true), where: whereText, storyText: (k) => (story.text && story.text[k]) || '', personName: (id) => (story.text && story.text.names && story.text.names[id]) || '',
            shopNameId: (id) => { const S = SHOPS.find(q => q.id === id); return S ? shopNameOf(S) : ''; }, missionTitle: (i) => missionTitle(i), storyIdx: () => story.cur ? -1 : story.idx,
            money: () => game.money, time: () => world.time, turn: (d) => { if (player.on) { player.h -= d * 0.22; player.wantH = player.h; player.camYaw = player.h; } }, wanted: () => heat, policeCars, driving: () => drive.on,
            objective: () => mission.obj || '', stickX: () => pad(0), camera: () => camOpen(), storyOn: () => !!story.cur, safeName: (id) => { const k = id.indexOf(':'), S = SHOPS.find(q => q.id === (k >= 0 ? id.slice(k + 1) : id)); return S ? shopNameOf(S) : ''; }, money$: moneyText, fpv: phoneFpv, skin: () => player.P ? player.P.col : null,
            keyboard: (label) => (MyPC.text && MyPC.text.keyboard && MyPC.apiLevel >= 17) ? MyPC.text.keyboard({ kind: 'search', label, value: '' }) : Promise.resolve(window.prompt(label) || null) });
        lockSetup({ t: () => t, end: lockEnd, sound: (k) => { if (k === 'tick') playSfx('switch_001', 0.4, 1.4, 'ui'); else if (k === 'click') playSfx('select_001', 0.9, 0.8, 'ui'); else uiSound(k === 'ok' ? 'ok' : 'select'); } });
    rcShop.all = /[?&]dev\b/.test(location.search) && !/[?&]rcshop\b/.test(location.search);   // (0.36.0; the older checks have the drones: ?rcshop to buy them in dev)
    locks.on = !/[?&]dev\b/.test(location.search) || /[?&]locks\b/.test(location.search);   // (0.34.0; the older checks take cars freely: ?locks turns them on in dev)
        photosInit();                                                   // (0.14.0: the photos on the USB drive)
        gigEnv.placeOut = (x, z, h) => { placePlayer(x, z, h); camMode = 5; hudText(); }; gigEnv.shopName = shopNameOf; gigEnv.room = () => room.on ? club.S : null;   // (0.15.2)
        gigEnv.drone = (O) => {                                       // (0.39.0) a Ghost drone contract: src/sim/spy.js, paid through Ghost
            if (story.cur || jobs.kind) return false;
            const at = player.on ? { px: player.x, pz: player.z } : drive.on ? { px: drive.veh.px, pz: drive.veh.pz } : { px: eye[0], pz: eye[2] };
            return startSpy(O.dk, at, O.pay, 'ghost');
        };
        { const o = MyPC.load(phoneKey(), null) || MyPC.load('phone', null); phoneLoad(o); if (o) { navLoad(o.g); if (!isPolice() || MyPC.load('phone_b', null)) { wuLoad(o.w); bankLoad(o.b); snLoad(o.s, 0); } fitLoad(o.f); } phoneOk = true; }   // (0.47.0: loaded: from now on quitSave keeps it too)
        { const g = memGreeting(); if (g) wuAdd(g.who, { k: 'wu_mem_' + g.kind, q: g.q, p: g.days, m: clock.min }); }   // (0.16.13 back after a break: one of the story's people writes)   // (0.10.0 the phone's settings, the GPS's saved / recent places)
        if (/[?&]debug\b/.test(location.search)) setDebug(true);       // dev: start with the debug overlay
        if (/[?&]nopvs\b/.test(location.search)) G.pvs = false;          // dev: no visibility table
        if (/[?&]route=(\d+)/.test(location.search)) { BR_SEG = +RegExp.$1; setTimeout(startRoute, 300); }   // dev: the benchmark, N s a stretch
        if (/[?&]dev\b/.test(location.search) && /[?&]fightlab\b/.test(location.search)) labToggle(true, hud);   // (COMBAT.md: the fight lab from the start)
        if (/[?&]dev\b/.test(location.search)) window.SK = { TUNE, PACE, gpuQ: gpu, game, men, askMen, menHome, menOffer, choice, choiceInput, HELM, EY, SF, yard, leaveAir, lockInput, sightBlocked, footAt, carRoute, freeAgent, broRide,  ship, putShip: (on) => { devShip = true; putShip(on); }, putSet: (n, on) => { devShip = true; putSet(n, on); }, shipXZ, SPOT, ladderNear, climbLadder, things: THINGS, KNOW, startKnow, warmShaders, EASE, boneNow, liveF, flee, rumble, buzz, canRumble, A60, layout, kindNow: () => devKind, onButton, AR, CUST, menuGo, CMDS: COP_CMDS, stationMenu: () => { shops.near = stationShop(); openShop(); }, shopMenuOf: (id) => { shops.near = SHOPS.find(q => q.id === id); shopAt = ''; openShop(); },   /* (0.48.0 tests/menus.mjs) */ startPlayRec, quitSave, callPatrol, caseInfo, patrolInfo, myPatrol, PCARS, TCAR, cop, copOrder, openCmdWheel, closeCmdWheel, cw, copReset, career, wu, storyCur: () => !!story.cur, switchCareer, stationShop, crime, careerHeat: () => heat.level, missionList, stationHidden: () => ageHidden(stationShop()), callPatrol, stationUse: (id, at) => shopEnv.station(at ? SHOPS.find(q => q.id === at) : stationShop(), id), clo, cancelJob, leaveCar, rcEnd, startRace, droneAt: (k, x, z, h) => { setSea(world.I.seaY); placePlayer(x, z, h); rcLaunch(k, player.x, player.y, player.z, h); airK = 2; camMode = 7; rcHp = player.hp; hudText(); }, circ, CIRCUITS, parOf, racers, tesla, teslaStep, autoOn, autoOff, TCH, touchPlay, onInput, pinsOf, spy, startSpy, SPY, jobs, locks, lock, lockOf, tryEnter, carNear, seq, bay, BAYS, rc, rcStart, ownCarNear, pick, garageList: () => garage.list, plane, AIRM, flyPlane, leavePlane, putPlane, airKind: () => airK, mil, BASES, parkAtBase, clearGuards, milAlarm, openSea, moor, MOORS, TIMES, DC, nearReady, SJOB, dropHalfBuilt, street, streetPick, shopPlays, housePlays, spellOf, soundNow: () => SND, shopList: SHOPS, minute: () => clock.min, gameTime: () => time, beginStory: begin, salmaSaid, salmaSeen, goneCount, heatNow: heat, mis: mission, storyNow: story, input: (a) => { onInput(a, true, false, 'remote'); onInput(a, false, false, 'remote'); }, chop, CHOP, putChopper, flyChopper, leaveChopper, spawnChopper, ambienceNow, depots, CARDIAG, carDiag, carSelfTest, carQuality: (q) => { G.carq = q; carQuality(q); }, lite, storyPhoto, safeInput, voice, radioLine, gpsLine, quay, boats, boardBoat, leaveBoat, makeBoat, safe, storyHooks, driveIn: (x, z, h, st, paint) => { if (drive.on) leaveCar(); if (player.on) hidePlayer(); enterCar(x, z, h, st, paint, true); camMode = 3; hudText(); }, COCK, cockpitOn, susMoving, SUS, susNow, susReset, quitSave, spawnVehicle, SPAWN, C3_VARS, shopRows, useGood, goodState, RINGS, PHS, clo, wd, wdInput, openWardrobe: () => openWardrobe(), applyOutfit: (w) => applyOutfit(player.P, w), shadowAuto: () => ({ off: shAuto, n: stats.shAuto || 0, res: resIdx }), fakeLate: (v) => { devLate = v; }, missionFail: fail, mem, memLine, memGreeting, memSave, memLoad, WIT, silenceWitness, aimHold: (on) => { devAim = !!on; }, routines, socialStep, carAlarm, ringStep, noteSound, alarmOn, ringOn, LERP, talk, talkNear, talkOpen, talkInput, talkClose, salmaP, salmaOpts, salmaPick, MK, askPartner, sendHome, partnerOn, partnerOffer, hero, setMature, matureToggle, text: () => t, rag, streamingBusy, lotsNear: (r) => { let n = 0; for (const c of world.chunks) if (Math.hypot(c.cx - eye[0], c.cz - eye[2]) < r) n += c.lots.length; return n; }, F: FOCUS, clearAgents, hurtPlayer, hurt, fate, respawnNow: () => respawn(), focus, focusDebug, setCharacter, focusButton, TITLE_CAM, openMenu, room, club, inside, enterClub, leaveClub, mixNow: () => mix, stopWhen: (f) => { stopWhen = f; }, carDoor, twoHanded, BIZ, bizStep, wreck, damageCar, setCondition, resetPolice, streetHeading, ctl, menuState, bigmap, openBigmap, bigmapInput, fire, saveGame: () => saveGame(tod), loadGame, GOODS, openShop: () => padInteract(), shopScreen: () => { shopAt = ''; openShop(); }, world, G, get S() { return S; }, stats, gpu, B, BR, crowd, TC_NAMES, drive, dbg, player, seq, snd, arms, fx, combatStep, placePlayer, cam: () => camMode,
            agents, spawnAgent, setHostile, heat, game, mission, crime, story, getIn, enterCar, onFoot: () => onFoot(), startEnter, hurt, weaponPose, carCount, kw: () => KEY_WPN, openBigmap, bigmapInput, bigmapButton, weather, SHOPS, shops, jobs, PAINTS, hold: (v) => { hold = v; }, drawAs74, isHeld: () => hold, eye, look, ride, camMode: () => camMode, heightAt, onStreet, insideLot, startFight, FIGHTERS, setWeather, KINDS, nearestRoad, streetAt, cine, getOut,
            inPlaza, crossingPlace, roadsNear, bot, botStart: () => { bot.on = true; world.onTileData = tileData; world.noTraffic = true; crowd.frozen = true; }, botRoads: scanRoads, botDrive, botCoverage, botDriveStart: (x, z, h) => { bot.on = true; setClock(720); clock.rate = 0; todNow = tod = 0; world.noTraffic = true; crowd.frozen = true; if (player.on) hidePlayer(); botDriveStart(x, z, h); camMode = 3; hudText(); }, botCross: scanCrossings, botNet: scanNetwork,   // (the city bot: tools/citybot.mjs)
            lookAt: (x, z) => { freeYaw = Math.atan2(x - camPos[0], z - camPos[2]); }, busy: () => streamingBusy(),
            cruise: (v) => { devCruise = v; }, cruiseV: () => devCruise, ragClear, devThrow, HL, cycleLights, myLights, CARL, cpu: () => [cpuMs, frameUpd], DIAG, prof: (on, gpuTimers) => { if (on) { PF.fill(0); pfOn = true; gpuT.on = !!gpuTimers; gpuT.ms.fill(0); gpuT.draws.fill(0); gpuT.frames = 0; return null; } pfOn = false; gt(-1, stats.draws); gtPoll(); gpuT.on = false; const r = {}; for (let i = 0; i < PF_NAMES.length; i++) r[PF_NAMES[i]] = +PF[i].toFixed(2); r.gpu = null; if (gpuT.ext && gpuT.frames) { r.gpu = { frames: gpuT.frames }; for (let i = 0; i < GT_NAMES.length; i++) { r.gpu[GT_NAMES[i]] = +(gpuT.ms[i] / gpuT.frames).toFixed(3); r.gpu["n_" + GT_NAMES[i]] = Math.round(gpuT.draws[i] / Math.max(1, PF[21])); } } return r; }, fighter, fightReset, fistInput, kickTry, fightDev, reactsOf: reactLevel, lab, labToggle: (on) => labToggle(on, hud), labDummy, TEXT, isOpen, enterPlace: (id) => { const S = SHOPS.find(q => q.id === id); if (!S) return false; shops.near = S; shopOrClub(); return true; }, shopAt: () => shopAt, roomInteract: () => roomInteract(), shake, shakeAt, groundAt, terrainAt, parkInfo, JACK, jackNear: (x, z) => { const Q = ejectPerson(x, heightAt(x, z), z, player.x, player.z); if (Q) carjacked(Q); return !!Q; }, gpsCheck: () => {                                              // (0.13.1, the city bot: every place from Place de France, walking and driving; the old walking way for comparison)
                const T = world.tour, a = T.path[1], ax = a[0], az = a[2], out = new Float32Array(1024), L = [];
                const add = (kind, n, x, z) => { if (isFinite(x) && isFinite(z)) L.push({ kind, n, x: Math.round(x), z: Math.round(z) }); };
                for (const S of SHOPS) add('place', S.id, S.px || S.x, S.pz || S.z);
                if (story.data) story.data.missions.forEach(M => { if (Array.isArray(M.start)) add('mission', M.id, M.start[0], M.start[1]); });
                for (let i = 1; i < world.I.places.length; i++) { const P = world.I.places[i]; add('area', P[0], P[2], P[3]); }
                const t0 = performance.now(); reachable(ax, az, ax + 1, az + 1, true, out); const build = performance.now() - t0;
                let ms = 0;
                for (const q of L) { const t1 = performance.now(); q.walk = reachable(ax, az, q.x, q.z, true, out); ms += performance.now() - t1; q.drive = reachable(ax, az, q.x, q.z, false, out); q.old = findRoute(ax, az, q.x, q.z, out, 512, false, false) >= 2 && routeInfo.reach === 1 && !routeInfo.snapped ? 1 : 0; }   // (old: the drivable streets only, no snapping, no fallback)
                return { build: Math.round(build), walkMs: +(ms / Math.max(1, L.length)).toFixed(1), list: L };
            },
            storyBegin: (i) => { setStory(i); begin(i); }, foeAt: (i) => { const A = { accK: 1, dmgK: 1 }, i0 = story.idx; story.idx = i; storyFoe(A); story.idx = i0; return A; },
            CAM, L, dress, refitCrowd, club, vipOpen, vc, viceTake, viceOffer, rel, askOut, sendSweet, sendGift, relNear, relTalk, dangerNow, cafeOf, applyAge: () => applyAge(), season, setSeason, camOpen, camClose, camInput, photos, addBurn, carDamage, carOnLine, garage, storeCar, deliver, whereOf, parkC3, C3, ryde, rydeOrder, rydeCancel, rydeNear, rydeBoard, rydeSkipNow: () => rydeSkipNow(), phoneHold: () => phoneHold, inBuilding: (x, y, z) => { IBQ[0] = x; IBQ[1] = y; IBQ[2] = z; return insideBuildingQ(); }, LOAD, loadShow, detailBusy: () => detailBusy(eye[0], eye[2], G.lod + 50), buildingN: () => world.building, age, setAge, ageAsk, AGEQ, applyAge, ageToggle: (d) => ageStep(d), phone, nav, gig, gigAccept, gigCancel, gigOffer, mg, mgState, PH_OFF, R: { findRoute, carRoute, walkRoute, snapTo, routeLen, routeInfo }, gripDbg, gripAt: () => { weaponPose(player.P, WP, arms.cur); return [WP[0], WP[1], WP[2]]; }, supportGap: () => gripDbg.sup, paxP: () => PAXP, setPaxY: (v) => { PAX_Y = v; }, openPhone, openAppId, fit, phoneInput, phoneButton, setWaypoint, navSet, navClear, navAlong, notify, scan, bank, wu, sn, wuAdd, wuCall, snQueue, phoneEvents, savePhone,
            placePed: (x, z, h, speed) => {                          // (tests/ragdoll.mjs: someone standing / walking there)
                // (someone not on, else the one farthest from there who is not in a ragdoll nor placed in the last seconds)
                let P = null, bd = -1; const now = performance.now(); placed = placed.filter(q => now - q[1] < 4000);
                for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (!Q.on) { P = Q; break; } }
                if (!P) for (let i = 0; i < crowd.active; i++) { const Q = crowd.list[i]; if (Q.rag >= 0 || placed.some(q => q[0] === Q)) continue; const d = (Q.rx - x) ** 2 + (Q.rz - z) ** 2; if (d > bd) { bd = d; P = Q; } }
                if (!P) P = crowd.list[0];
                placed.push([P, now]);
                ragFree(P);
                P.on = true; P.road = -1; P.free = speed > 0 ? 30 : 0; P.speed = speed || 0; P.stand = !speed; P.down = 0; P.fear = 0; P.watch = 0; P.seatArr = null; P.rag = -1; P.stag = 0; P.limp = 0; P.dodge = false;
                P.x = P.rx = x; P.z = P.rz = z; P.y = footAt(x, z); P.h = P.rh = h; P.ox = P.oz = 0; P.clip = crowd.J.clips[speed ? 'walk' : 'idle']; P.frame = 0; P.rate = 1; P.w2 = 0; P.clip2 = null; P.pc = null; P.e = 0; P.sp = speed || 0; P.lw = 0;
                return crowd.list.indexOf(P);
            },
            drv: (x, z, h, paint, exact) => { if (player.on) hidePlayer(); enterCar(x, z, h, 'sedan', paint || drive.paint, !exact); camMode = 3; hudText(); },   // (tests/story.mjs: in a car there)
            roadAt: (x, z) => nearestRoad(x, z, tmp4) ? [tmp4[0], tmp4[2], streetHeading(tmp4[0], tmp4[2])] : null,
            geo: { insideLot, onStreet, nearestRoad, streetHeading, heightAt, groundAt, footAt, inPlaza, roadsNear },   // (0.39.0: tests/spots.mjs finds free ground)
            walkTo: (x, z, h) => { if (drive.on) leaveCar(); placePlayer(x, z, h || 0); camMode = 5; hudText(); },
            setTod: (v) => { setTodNow(v); hudText(); }, clock, setClock, aimRay, jump, insideBuilding, todNow: () => todNow, L, conBench, startBench, B, CB, post, CON, CONP, CU2, con: (on) => { G.con = on; conSwitch(); CONP.stale = false; }, conMade: () => [!!PH, !!PO], leaves, LAMPS, CONL, CONK, applySettings, MASS, radio, wheel, openAppId, heli, policeCars, setWanted: (l) => setWanted(l, player.on ? player.x : drive.veh.px, player.on ? player.z : drive.veh.pz),
            at: (x, z, h, p) => { camMode = 1; if (nearestRoad(x, z, tmp4)) { x = tmp4[0]; z = tmp4[2]; } camPos[0] = x; camPos[2] = z; camPos[1] = heightAt(x, z) + h; freeYaw = streetHeading(x, z); freePitch = p === undefined ? -0.03 : p; hudText(); } };      // for the browser checks
        if (/[?&]bench=(\d+)/.test(location.search)) { BENCH_SECONDS = +RegExp.$1; BENCH_WARM = 1; }
        if (MyPC.gamepad && MyPC.gamepad.on) padOff = MyPC.gamepad.on('button', onButton);   // (0.47.0 padOff: what onDestroy calls, if the SDK gives one)
        if (wantTitle) { openTitle(); titleCamera(0); }
        if (!age.v && (!/[?&]dev\b/.test(location.search) || /[?&]age\b/.test(location.search))) ageAsk();   // (0.13.0: the first start asks his age; dev: ?age)
        MyPC.ready();
    },
    onStart: function () { if (!/[?&]nosound\b/.test(location.search)) startSound(V); voiceInit(info && info.lang, V); startLoop(); MyPC.announce(menuState.title ? 'Tanger City' : 'Tanger City. ' + placeText()); },
    onSave: function () { quitSave(); },                              // (0.47.0: SDK API 29: My PC's Quit, its pause menu, the background)
    onPause: function () { coopPause(true); quitSave(); stopLoop(); pauseSound(); releaseHeld(); rumbleOff(); viewAt = 0; kmRelease(); kmUnlock(); },   // (0.16.31: where he is kept when he leaves or pauses)
    onResume: function () { if (ctxLost) return; coopPause(false); releaseHeld(); resumeSound(); startLoop(); readLists(); },
    onDestroy: function () {
        quitSave(); stopLoop(); clearTimeout(toastT); closeSound(); closeRadio();   // (closeRadio: pauses the music when "Stop the music when I quit" is on)
        clearTimeout(loadHideT); clearTimeout(hintT); clearTimeout(ringT); ctxLost = true;   // (0.47.0: no timer or loop after the end)
        if (canvas) { canvas.removeEventListener('webglcontextlost', onCtxLost); }
        try { if (typeof kmOff === 'function') kmOff(); if (typeof touchOff === 'function') touchOff(); if (typeof padOff === 'function') padOff(); else if (MyPC.gamepad && MyPC.gamepad.off) MyPC.gamepad.off('button', onButton); } catch (e) { }
        const lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    },
    onInput
});
