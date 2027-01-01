// A imagem do shiny no cartao. O deck nao traz arte de pokemon: pede a pagina do jogo, ja aberta, o desenho que ela
// mesma mostra para a pessoa, como num print. Sem a pagina, o cartao sai so com a estrela.
const codigo = (x) => `(async () => {
  const x = ${JSON.stringify({ look: x.look, pk: x.pk, nome: String(x.nome ?? '').toLowerCase().replace(/^shiny\s+/, '').replace(/[^a-z0-9]+/g, '_') })};
  const S = await import('/sprites.mjs'), indice = await S.carregarIndice();
  const shiny = (k) => /^shiny[_ ]/i.test(indice[String(k)]?.name ?? '');
  const look = (x.look > 0 && indice[String(x.look)] && x.look) || (x.pk > 0 && shiny(70000 + x.pk) && 70000 + x.pk)
    || (x.nome && Object.keys(indice).filter((k) => String(indice[k].name).toLowerCase().replace(/ /g, '_') === 'shiny_' + x.nome).map(Number).sort((a, b) => b - a)[0]);
  if (!look) return null;
  const o = await S.carregarOutfit(look), q = o && S.quadrosDe(o, 3)[0], img = q && o.imagens[q.pagina];
  if (!img || !(q.w > 0 && q.w <= 512 && q.h > 0 && q.h <= 512)) return null;
  const cv = document.createElement('canvas'); cv.width = q.w; cv.height = q.h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, q.x, q.y, q.w, q.h, 0, 0, q.w, q.h);
  const d = g.getImageData(0, 0, q.w, q.h).data; let a = q.w, b = q.h, c = -1, e = -1;
  for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) if (d[(j * q.w + i) * 4 + 3] > 8) { a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); e = Math.max(e, j); }
  if (c < a) return null;
  const r = document.createElement('canvas'); r.width = c - a + 1; r.height = e - b + 1; r.getContext('2d').drawImage(cv, a, b, r.width, r.height, 0, 0, r.width, r.height);
  return r.toDataURL('image/png');
})()`;
const limpo = (d) => (typeof d === 'string' && d.length < 400000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d) ? d : null);
const guardados = new Map();
/** Tenta em cada pagina do jogo aberta ate uma responder. */
async function retrato(shiny, paginas) {
  const k = `${shiny.look}|${shiny.pk}|${shiny.nome}`;
  if (guardados.has(k)) return guardados.get(k);
  for (const wc of paginas) {
    try { const d = limpo(await Promise.race([wc.executeJavaScript(codigo(shiny)), new Promise((ok) => setTimeout(ok, 6000, null))])); if (d) { guardados.set(k, d); return d; } } catch { /* pagina recarregando ou sem o jogo */ }
  }
  return null;
}
module.exports = { retrato, limpo, codigo };
