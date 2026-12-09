// 0.38.0 the phone's touch pad on foot, PUBG-style (owner: "phone controller mode: the left stick must work for running only, and
// the camera direction must be with screen touch like PUBG").
//  - The pad My PC draws (guide, "Touch controls") has ONE stick and sends it as left / right / up / down with the device 'touch'.
//    On foot those four are only the run: the stick's direction from where the camera looks (a diagonal = two of them), never a
//    turn on the spot (the TV remote's way), and the camera never swings round behind him by itself.
//  - A finger dragged anywhere on the picture (outside the pad's own controls, which sit above the game and take their own touches)
//    turns the camera: sideways = round, up / down = look up / down. Only the right 65 % of the screen starts it, so a thumb
//    resting beside the stick does not.
// Nothing here allocates after the start: the handlers read numbers and call `look(yaw, pitch)`.
export const TCH = {
    on: false,                                       // the last input came from the touch pad / a finger on the picture
    dir: { up: false, down: false, left: false, right: false },   // the stick, while he is on foot and free
    id: -1, x: 0, y: 0,                              // the finger turning the camera
    SENS_X: 3.4, SENS_Y: 1.9,                        // radians for a drag of the whole screen's width / height
    start: 0.35                                      // the left part of the screen (a fraction of its width) that never starts a look
};
export function touchRun(out) {                      // out[0] right (+), out[1] ahead (+), normalised to 1 at most
    let x = (TCH.dir.right ? 1 : 0) - (TCH.dir.left ? 1 : 0), z = (TCH.dir.up ? 1 : 0) - (TCH.dir.down ? 1 : 0);
    if (x && z) { x *= 0.70710678; z *= 0.70710678; }
    out[0] = x; out[1] = z; return x !== 0 || z !== 0;
}
export function touchClear() { TCH.dir.up = TCH.dir.down = TCH.dir.left = TCH.dir.right = false; TCH.id = -1; }
// el: the picture; playing(): true while he is on foot and nothing covers the screen; look(dyaw, dpitch): radians, finger right / down +
export function touchLookInit(el, playing, look) {
    try { el.style.touchAction = 'none'; } catch (e) { /* old engine */ }
    const W = () => Math.max(1, window.innerWidth), H = () => Math.max(1, window.innerHeight);
    el.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType !== 'touch') return;
        TCH.on = true;
        if (TCH.id !== -1 || !playing() || ev.clientX < W() * TCH.start) return;
        TCH.id = ev.pointerId; TCH.x = ev.clientX; TCH.y = ev.clientY;
        try { el.setPointerCapture(ev.pointerId); } catch (e) { /* a synthetic event */ }
    });
    el.addEventListener('pointermove', (ev) => {
        if (ev.pointerId !== TCH.id) return;
        if (!playing()) { TCH.id = -1; return; }
        look((ev.clientX - TCH.x) / W() * TCH.SENS_X, (ev.clientY - TCH.y) / H() * TCH.SENS_Y);
        TCH.x = ev.clientX; TCH.y = ev.clientY;
    });
    const end = (ev) => { if (ev.pointerId === TCH.id) TCH.id = -1; };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
