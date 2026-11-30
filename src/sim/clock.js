// The day and the night (0.8.2, owner: "I played it and never got night: how does time pass?"). A clock that runs while he
// plays (on foot or driving; not behind the menu, the map or a cutscene): a game minute each real second, so a day lasts 24
// minutes and a night (21:00 to 5:00) about 8. The light follows it (src/main.js blendLight reads todOf): day 7:30-17:30, the
// sun going down 17:30-19:00, dusk to night by 20:15, night until 5:15, then dawn back to day by 7:30. Sleeping at a safehouse,
// a mission's title card ("That night") and the Time setting move it; the save keeps it.
export const clock = { min: 12 * 60, rate: 1 };
const KEYS = [[0, 2], [5.25 * 60, 2], [6.5 * 60, 1], [7.5 * 60, 0], [17.5 * 60, 0], [19 * 60, 1], [20.25 * 60, 2], [1440, 2]];
// the light's blend (0 day .. 1 sunset / dawn .. 2 night) at a minute of the day
export function todOf(m) {
    m = ((m % 1440) + 1440) % 1440;
    for (let i = 0; i < KEYS.length - 1; i++) {
        const a = KEYS[i], b = KEYS[i + 1];
        if (m <= b[0]) { const f = (m - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * f * f * (3 - 2 * f); }
    }
    return 2;
}
export const TOD_MIN = [12 * 60, 18 * 60 + 25, 23 * 60];      // a whole time of day asked for (day / sunset / night): this minute
export function setClock(m) { clock.min = ((m % 1440) + 1440) % 1440; }
export function stepClock(dt) { clock.min += dt * clock.rate; if (clock.min >= 1440) clock.min -= 1440; }
// "21:05"
export function clockText() { const m = Math.floor(clock.min), h = Math.floor(m / 60), n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
