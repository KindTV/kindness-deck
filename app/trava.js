// A trava da tela. O PIN nunca e guardado: fica so um resumo (scrypt com sal) para conferir.
const { scryptSync, randomBytes, timingSafeEqual } = require('crypto');
const valido = (p) => typeof p === 'string' && /^\d{4,8}$/.test(p);
const criar = (pin, auto = 0) => { const sal = randomBytes(16).toString('hex'); return { sal, hash: scryptSync(pin, sal, 32).toString('hex'), auto: tempoAuto(auto) }; };
const confere = (t, pin) => !!t && valido(pin) && timingSafeEqual(Buffer.from(t.hash, 'hex'), scryptSync(pin, t.sal, 32));
const TEMPOS = [0, 5, 15, 30, 60];
const tempoAuto = (v) => (TEMPOS.includes(Number(v)) ? Number(v) : 0);
const sanear = (t) => (t && /^[0-9a-f]{32}$/.test(t.sal) && /^[0-9a-f]{64}$/.test(t.hash) ? { sal: t.sal, hash: t.hash, auto: tempoAuto(t.auto) } : null);
/** Cinco erros seguidos: espera 30 s, e o dobro a cada nova leva, ate 8 min. */
class Porteiro {
  erros = 0; livreEm = 0;
  tentar(t, pin, agora = Date.now()) {
    if (agora < this.livreEm) return { ok: false, espera: Math.ceil((this.livreEm - agora) / 1000) };
    if (confere(t, pin)) { this.erros = 0; return { ok: true }; }
    if (++this.erros % 5 === 0) { const s = Math.min(480, 30 * 2 ** (this.erros / 5 - 1)); this.livreEm = agora + s * 1000; return { ok: false, espera: s }; }
    return { ok: false };
  }
}
module.exports = { valido, criar, confere, sanear, tempoAuto, Porteiro };
