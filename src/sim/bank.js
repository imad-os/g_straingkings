// BuckMe's ledger (0.10.2, docs/phone_funcs.md 7): every real change of his money, with what it was for. The places that pay
// or charge say why just before (why(kind, where)); bankStep (each game step) writes the difference it sees into the log, so
// nothing that moves his money can be missed (an unnamed change shows as 'other'). Loading a save is not a transaction
// (bank.last reset). The last 40 kept and saved with the phone (MyPC.save('phone')).
export const bank = { log: [], last: -1, why: '', where: '', ver: 0, inT: 0, outT: 0 };
export function why(kind, where) { bank.why = kind; bank.where = where || ''; }
export function bankStep(money, min) {
    if (bank.last < 0) { bank.last = money; return; }
    if (money === bank.last) return;
    const d = money - bank.last; bank.last = money;
    bank.log.unshift({ a: d, k: bank.why || 'other', w: bank.where, m: Math.floor(min) });
    if (bank.log.length > 40) bank.log.length = 40;
    bank.why = ''; bank.where = ''; bank.ver++;
}
export function bankReset() { bank.last = -1; }
export function bankLoad(a) { bank.log = Array.isArray(a) ? a.filter(e => e && isFinite(e.a)).slice(0, 40).map(e => ({ a: +e.a, k: String(e.k || 'other'), w: String(e.w || ''), m: +e.m || 0 })) : []; bank.ver++; }
