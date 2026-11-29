// The GPS route's look (0.6.6, owner 2026-11-29: "green, but not a bright light green: something premium"): a deep emerald
// line on a dark casing, so it reads on the dark map and on the gold of a target without shouting. One look for the minimap,
// the city map and the Missions screen. X, Z: world -> map (null: the canvas already carries the transform). w: line width.
export const GPS_CORE = '#1fa874', GPS_CASE = 'rgba(3, 26, 17, 0.88)', GPS_SHINE = 'rgba(158, 236, 198, 0.32)';
function path(c, R, n, X, Z) {
    c.beginPath();
    if (X) { c.moveTo(X(R[0]), Z(R[1])); for (let q = 2; q < n * 2; q += 2) c.lineTo(X(R[q]), Z(R[q + 1])); }
    else { c.moveTo(R[0], R[1]); for (let q = 2; q < n * 2; q += 2) c.lineTo(R[q], R[q + 1]); }
}
export function strokeRoute(c, R, n, X, Z, w) {
    if (n < 2) return;
    c.lineCap = c.lineJoin = 'round';
    path(c, R, n, X, Z);
    c.lineWidth = w * 1.7; c.strokeStyle = GPS_CASE; c.stroke();         // the casing
    c.lineWidth = w; c.strokeStyle = GPS_CORE; c.stroke();               // the emerald line
    c.lineWidth = w * 0.28; c.strokeStyle = GPS_SHINE; c.stroke();       // a fine sheen down its middle
}
