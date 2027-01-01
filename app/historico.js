// O que cada conta andou por dia, e o que mudou enquanto a pessoa estava fora. So numeros que o deck ja leu, guardados neste PC.
const { xpTotal } = require('../cerebro/core.js');
const DIAS = 60, FORA = 30 * 60000;
const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const nn = (v) => (Number.isFinite(v) ? v : null);
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
/** Os numeros de uma leitura, ou null se ela nao faz sentido (pagina abrindo, modo sem nivel). */
function foto(r, placar) {
  const xp = num(r?.xp), nv = num(r?.nivel);
  if (!r?.nick || nv < 2 || xp < xpTotal(nv) * 0.99 || xp > xpTotal(nv + 1) * 1.01) return null;
  return { nick: String(r.nick).slice(0, 30), xp, nv, g: num(r.gemas), sv: placar ? num(placar.v) : null, sc: placar ? num(placar.c) : null, cp: Number.isFinite(placar?.k) ? placar.k : null };
}
/** Soma uma leitura ao dia. O dia comeca de onde o anterior parou; se o deck ficou dias fechado, `desde` diz de quando. */
function anotar(h, id, f, shinies, agora) {
  const dia = diaDe(agora); let c = h[id];
  if (!c || c.nick !== f.nick) c = h[id] = { nick: f.nick, dias: [], ultimo: null };
  let d = c.dias.at(-1);
  if (d?.dia !== dia) {
    const a = c.ultimo ?? f, ontem = diaDe(agora - 86400000);
    d = { dia, xp0: a.xp, nv0: a.nv, g0: a.g, cp0: a.cp ?? f.cp ?? null, ...(c.ultimo && diaDe(c.ultimo.em) < ontem ? { desde: diaDe(c.ultimo.em) } : {}) };
    c.dias.push(d); if (c.dias.length > DIAS) c.dias.shift();
  }
  Object.assign(d, { xp: f.xp, nv: f.nv, g: f.g, cp0: d.cp0 ?? f.cp ?? null, cp: f.cp ?? d.cp ?? null, v: Math.max(d.v ?? 0, num(shinies?.v)), c: Math.max(d.c ?? 0, num(shinies?.c)) });
  c.ultimo = { ...f, em: agora };
}
/** Para a tela: quanto andou em cada dia, do mais novo para o mais velho. */
const paraTela = (c, quantos = 30) => (c?.dias ?? []).slice(-quantos).reverse().map((d) => ({ dia: d.dia, desde: d.desde ?? null, xp: Math.max(0, d.xp - d.xp0), niveis: d.nv - d.nv0, nivel: d.nv, gemas: d.g - d.g0, capturas: d.cp != null && d.cp0 != null ? Math.max(0, d.cp - d.cp0) : null, v: d.v, c: d.c }));
function sanear(x, contas) {
  const r = {}, dia = /^\d{4}-\d{2}-\d{2}$/;
  for (const [id, c] of Object.entries(x && typeof x === 'object' ? x : {})) {
    if (!contas.some((a) => a.id === id) || typeof c?.nick !== 'string') continue;
    const dias = (Array.isArray(c.dias) ? c.dias : []).filter((d) => dia.test(d?.dia) && ['xp0', 'nv0', 'g0', 'xp', 'nv', 'g'].every((k) => Number.isFinite(d[k])))
      .map((d) => ({ dia: d.dia, xp0: d.xp0, nv0: d.nv0, g0: d.g0, ...(dia.test(d.desde) ? { desde: d.desde } : {}), xp: d.xp, nv: d.nv, g: d.g, cp0: nn(d.cp0), cp: nn(d.cp), v: num(d.v), c: num(d.c) })).slice(-DIAS);
    const u = c.ultimo, ok = u && ['xp', 'nv', 'g', 'em'].every((k) => Number.isFinite(u[k]));
    r[id] = { nick: c.nick.slice(0, 30), dias, ultimo: ok ? { nick: c.nick.slice(0, 30), xp: u.xp, nv: u.nv, g: u.g, sv: Number.isFinite(u.sv) ? u.sv : null, sc: nn(u.sc), cp: nn(u.cp), em: u.em } : null };
  }
  return r;
}
/** O deck estava fechado? Devolve de onde comparar, ou null se foi so um instante. */
function deFechado(h, agora) {
  const us = Object.entries(h).filter(([, c]) => c.ultimo), em = Math.max(0, ...us.map(([, c]) => c.ultimo.em));
  return em && agora - em >= FORA ? { em, fechado: true, contas: Object.fromEntries(us.map(([id, c]) => [id, c.ultimo])) } : null;
}
/** Percebe quando a pessoa saiu de perto (PC parado ou deck trancado por 30 min) e quando voltou. */
class Ausencia {
  constructor() { this.amostras = []; this.base = null; }
  passo(agora, parado, trancadoDesde, contas) {
    const inicio = Math.min(agora - parado, trancadoDesde ?? Infinity);
    if (agora - inicio >= FORA) this.base ??= this.amostras.findLast((a) => a.em <= inicio + 60000) ?? this.amostras[0] ?? null;
    else if (this.base && trancadoDesde == null) { const b = this.base; this.base = null; this.amostras = []; return b; }
    if (Object.keys(contas).length && !(agora - this.amostras.at(-1)?.em < 60000)) { this.amostras.push({ em: agora, contas }); if (this.amostras.length > 45) this.amostras.shift(); }
    return null;
  }
}
/** O que mudou da base ate agora, por conta. Null quando nenhuma conta pode ser comparada. */
function comparar(base, agora, contas, shinies) {
  const ls = Object.entries(contas).filter(([id, f]) => base.contas[id]?.nick === f.nick).map(([id, f]) => {
    const b = base.contas[id], meus = shinies.filter((x) => x.id === id && x.em > base.em && x.em <= agora), dex = (k) => (b[k] != null && f[k] != null ? f[k] - b[k] : 0), c = Math.max(0, dex('sc'), meus.filter((x) => x.tipo === 'capturado').length);
    return { id, nick: f.nick, xp: Math.max(0, f.xp - b.xp), niveis: f.nv - b.nv, nivel: f.nv, gemas: f.g - b.g, capturas: b.cp != null && f.cp != null ? Math.max(0, f.cp - b.cp) : null, v: Math.max(c, dex('sv'), meus.length), c };
  });
  return ls.length ? { de: base.em, ate: agora, fechado: !!base.fechado, contas: ls } : null;
}
module.exports = { FORA, diaDe, foto, anotar, paraTela, sanear, deFechado, Ausencia, comparar };
