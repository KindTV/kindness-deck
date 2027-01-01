// O saldo de pontos que a pagina da live mostra para a pessoa. So le o texto: nao clica, nao resgata e nao usa o login.
const LER = `(() => {
  const visto = (e) => e && e.getClientRects().length > 0;
  const acha = (e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.innerText].map((t) => String(t ?? '').replace(/\\s+/g, ' ').trim()).filter((t) => /\\d/.test(t) && t.length < 60);
  if (/twitch/.test(location.hostname) || document.querySelector('.community-points-summary')) {
    const c = document.querySelector('.community-points-summary');
    if (!c) return null;
    const s = c.querySelector('[data-test-selector="copo-balance-string"]');
    return s ? acha(s)[0] ?? null : acha(c).at(-1) ?? null;
  }
  for (const e of document.querySelectorAll('button,[role=button],[data-testid],[aria-label]')) {
    const nome = [e.id, e.getAttribute('data-testid'), e.getAttribute('aria-label'), e.getAttribute('title')].join(' ');
    if (!/channel[-_ ]?points?|points?[-_ ]?balance|pontos? do canal/i.test(nome) || !visto(e)) continue;
    const t = acha(e);
    if (t.length) return t.at(-1);
  }
  return null;
})()`;
/** "1.250", "1,2 mil", "12.5K". `aprox` quando a pagina abreviou. */
function lerPontos(txt) {
  const m = /(\d[\d.,\u00a0 ]*)\s*(mil(?![a-zà-ú])|k\b|mi\b|m\b)?/i.exec(String(txt ?? ''));
  if (!m) return null;
  const t = m[1].replace(/[\s\u00a0]/g, '').replace(/[.,]$/, ''), suf = (m[2] ?? '').toLowerCase();
  const v = suf ? Number(t.replace(',', '.')) * (/^m(i)?$/.test(suf) ? 1e6 : 1e3) : Number(t.replace(/[.,]/g, ''));
  return Number.isFinite(v) && v >= 0 && v < 1e9 ? { v: Math.round(v), aprox: !!suf } : null;
}
module.exports = { LER, lerPontos };
