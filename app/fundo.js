// O fundo da pagina do jogo, trocado so neste deck: no lugar do xadrez, o cenario do tipo que a conta esta cacando.
// E so aparencia (CSS na janela local); nada vai ao jogo.
const fs = require('fs'); const path = require('path');
const TIPOS = ['NORMAL', 'FIRE', 'WATER', 'GRASS', 'ELECTRIC', 'ICE', 'FIGHTING', 'POISON', 'GROUND', 'FLYING', 'PSYCHIC', 'BUG', 'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL', 'FAIRY'];
const valida = (t) => (TIPOS.includes(t) ? t : 'NORMAL');
/** O fundo da economia: segue a hunt, tudo preto, ou um cenario fixo. */
const ecoValido = (x) => (x === 'PRETO' || TIPOS.includes(x) ? x : 'HUNT');
/** O cenario de uma conta: o tipo da hunt; fora de hunt, o campo; sem leitura, fica o ultimo. */
const cenaDe = (r, antes) => { const t = (Array.isArray(r?.huntTipos) ? r.huntTipos : []).find((x) => TIPOS.includes(x)); return t ?? (r?.tipo === 'fora' ? 'NORMAL' : valida(antes)); };
const guardadas = new Map();
const imagem = (t) => { if (!guardadas.has(t)) guardadas.set(t, fs.readFileSync(path.join(__dirname, `../ui/cenas/${t}.png`)).toString('base64')); return guardadas.get(t); };
// Num ::before proprio: "pixelado" no body passaria para todas as imagens do jogo.
const css = (t) => `body{background:none!important}
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;image-rendering:pixelated;background:url(data:image/png;base64,${imagem(valida(t))}) 50% 0/1440px auto repeat-x}
@media (max-width:960px){body::before{background-size:960px auto}}@media (min-width:1441px){body::before{background-size:1920px auto}}
html.night-mode body::before{filter:brightness(.2) saturate(.75)}
html.night-mode{--mad-linha:#070509!important;--mad-luz:#372c35!important;--mad-luz2:#40303a!important;--mad:#1c151d!important;--mad-esc:#120d13!important;--mad-quente:#291d25!important;--mad-base:#140e15!important;--vao:#09070b!important;--vao2:#0e0b11!important;--vao-luz:#1a141d!important;--xadrez-esc:#05060c!important;--xadrez-clr:#080a14!important}`;
const aplicados = new WeakMap(); // pagina -> { tipo, chave }
/** Poe (ou troca) o fundo numa pagina. `nova`: a pagina recarregou e perdeu o anterior. */
async function vestir(wc, tipo, nova = false) {
  const t = valida(tipo), antes = aplicados.get(wc);
  if (!nova && antes?.tipo === t) return;
  const este = { tipo: t, chave: null }; aplicados.set(wc, este);
  try {
    este.chave = await wc.insertCSS(css(t));
    if (!nova && antes?.chave) await wc.removeInsertedCSS(antes.chave);
    if (aplicados.get(wc) !== este && !wc.isDestroyed()) await wc.removeInsertedCSS(este.chave); // ja trocaram de novo
  } catch { if (aplicados.get(wc) === este) aplicados.delete(wc); }
}
module.exports = { ecoValido, TIPOS, valida, cenaDe, css, vestir };
