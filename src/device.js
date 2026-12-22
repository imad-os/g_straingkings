// What the game runs on (0.72.0): 'tv' | 'xbox' | 'phone' | 'pc'. The graphics settings are kept apart for each of them: My PC's
// saves follow the player's account to every device, so the TV's settings used to land on the PC and the PC's on the TV.
// My PC says it itself when it knows (info.device.kind); else from the browser's name (the Xbox's always has "Xbox" in it).
export function kindOf(ua, said) {
    if (said === 'tv' || said === 'xbox' || said === 'phone' || said === 'pc') return said;
    ua = String(ua || '');
    if (/\bXbox\b/i.test(ua)) return 'xbox';
    if (/Tizen|SMART-?TV|SmartTV|Web0S|BRAVIA|AFT[A-Z]|GoogleTV|Android TV/i.test(ua)) return 'tv';
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return 'phone';
    return 'pc';
}
// the key of the graphics settings: 'gfx' (the only one before 0.72.0) stays the TV's
export function gfxKey(kind) { return kind === 'tv' ? 'gfx' : 'gfx_' + kind; }
