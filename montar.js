// Junta o Cerebro no preload das contas (o preload isolado nao pode ler arquivos).
const fs = require('fs'); const ler = (f) => fs.readFileSync(`${__dirname}/cerebro/${f}`, 'utf8');
fs.writeFileSync(`${__dirname}/app/conta.js`, `// Gerado por montar.js. Nao edite aqui.
const { ipcRenderer, webFrame } = require('electron');
if (window.top === window && ipcRenderer.sendSync) {
  const h = ipcRenderer.sendSync('conta:scripts');
  for (const s of h.js) webFrame.executeJavaScript('try {\\n' + s.codigo + '\\n} catch (e) { console.error("/hunt", ' + JSON.stringify(s.nome) + ', e); }').catch(() => {});
  for (const c of h.css) { try { webFrame.insertCSS(c); } catch {} }
  globalThis.__cerebroDeck = { resumo: (r) => ipcRenderer.send('conta:resumo', JSON.parse(JSON.stringify(r))), aviso: (a) => ipcRenderer.send('conta:aviso', a), shiny: (x) => ipcRenderer.send('conta:shiny', x), mercado: (x) => ipcRenderer.send('conta:mercado', x), feira: (x) => ipcRenderer.send('conta:feira', x), bestiario: (x) => ipcRenderer.send('conta:bestiario', x), precos: h.mercado ?? {}, reabrir: !!h.reabrir, novata: h.indicar ? (x) => ipcRenderer.send('conta:novata', x) : null };
  ipcRenderer.on('conta:mercado', (_e, x) => { globalThis.__cerebroDeck.precos = x ?? {}; });
  ipcRenderer.on('conta:ajuste', (_e, k, v) => globalThis.__cerebroDeck.receber?.(k, v));
  let eco = !!h.eco;
  ipcRenderer.on('conta:calmo', (_e, on) => { eco = !!on; globalThis.__cerebroDeck.calmo?.(eco); });
  const iniciar = () => {
    if (!location.pathname.startsWith('/app')) return;
    const module = undefined; // o Cerebro usa isto para saber que nao esta no Node
    webFrame.executeJavaScript(${JSON.stringify(ler('ponte.js'))}).catch(() => {});
${ler('core.js')}
${ler('novata.js')}
${ler('achados.js')}
${ler('mercado.js')}
${ler('painel.js')}
    if (eco) setTimeout(() => globalThis.__cerebroDeck.calmo?.(eco), 30000); // primeiro le tudo no ritmo normal
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
}
`);
