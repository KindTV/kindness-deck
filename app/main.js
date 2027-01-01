const { app, BaseWindow, WebContentsView, ipcMain, shell, session, Notification, Menu, dialog, powerSaveBlocker, powerMonitor, BrowserWindow, clipboard, ClipboardItem, nativeImage, net, screen, nativeTheme } = require('electron');
const fs = require('fs'); const path = require('path');
const R = require('./regras'); const hunt = require('./hunt'); const inicio = require('./inicio'); const trava = require('./trava'); const P = require('./pontos'); const fundo = require('./fundo'); const canal = require('./canal'); const atz = require('./atualizar'); const H = require('./historico'); const novidades = require('./novidades'); const { retrato } = require('./retrato'); const M = require('../cerebro/mercado.js'); const B = require('../cerebro/bestiario.js'); const bestiarios = new Map();

const JOGO = process.env.DECK_TESTE_URL || 'https://pokeidle.io/app';
const TOPO = 88, LADO = 312, RODAPE = 28, FAIXA = 78;
let ICONE = path.join(__dirname, '../build/icon.png'), icones = ''; // icones proprios: %APPDATA%\Cerebro Deck\icones
// A pasta de dados guarda os logins e continua com o nome antigo: trocar o nome do programa nao desloga ninguem.
app.setPath('userData', process.env.DECK_TESTE_DADOS || path.join(app.getPath('appData'), 'Cerebro Deck'));
if (!app.requestSingleInstanceLock()) app.quit();

let win, ui, cfg, extensao = null, huntErro = '';
const vistas = new Map(); // id -> WebContentsView
const resumos = new Map(), diario = [], avisados = new Set();
let live = null; // { conta, site, canal, nome, jan, barra, vista }: uma live por vez, na janela dela
const arq = () => path.join(app.getPath('userData'), 'deck.json');
const ler = () => { try { return JSON.parse(fs.readFileSync(arq(), 'utf8')); } catch { return null; } };
let atual = { fase: 'nada' }, telaAtual = false, nova = null, video = null, telaGuia = false, trancado = false, telaPin = false, popups = []; const porteiro = new trava.Porteiro();
let gravando = null;
// ---- historico por dia e o resumo de quando a pessoa volta ----
const arqHist = () => path.join(app.getPath('userData'), 'historico.json');
let hist = {}, histMudou = false, volta = null, tela = null, trancadoDesde = null, fechado = null, ligadoEm = Date.now(); const firmes = new Map(), ausencia = new H.Ausencia();
function gravarHist() { if (!histMudou) return; histMudou = false; try { fs.writeFileSync(arqHist() + '.tmp', JSON.stringify(hist)); fs.renameSync(arqHist() + '.tmp', arqHist()); } catch (e) { console.error(e); } }
const placarDe = (id, r) => (r?.shinyTotal ? { v: r.shinyTotal.v, c: r.shinyTotal.c, k: r.shinyTotal.k } : null);
const shiniesHoje = (id) => R.placarShiny(cfg.placar[id], cfg.shinies, id, Date.now()).hoje;
/** As fotos das contas que deram noticia ha pouco. */
const fotos = () => Object.fromEntries([...resumos].filter(([, r]) => Date.now() - r.em < 120000).map(([id, r]) => [id, H.foto(r, placarDe(id, r))]).filter(([id, f]) => f && firmes.get(id)?.vezes >= 3));
function anotarDia(id, r) {
  const f = H.foto(r, placarDe(id, r)); if (!f) return;
  // As primeiras leituras de uma pagina podem vir pela metade: so a terceira do mesmo nick conta.
  const x = firmes.get(id); firmes.set(id, x?.nick === f.nick ? { nick: f.nick, vezes: x.vezes + 1 } : { nick: f.nick, vezes: 1 });
  if (firmes.get(id).vezes < 3) return;
  H.anotar(hist, id, f, shiniesHoje(id), Date.now()); histMudou = true;
}
/** A pessoa voltou: guarda o que mudou e mostra so um botao no topo. Se o resumo anterior nao foi visto, continua dele. */
function voltou(base) {
  const de = volta && !volta.vista ? volta.base : base, v = H.comparar(de, Date.now(), fotos(), cfg.shinies);
  if (v) { volta = { ...v, base: de, vista: false }; mostrar(); }
}
function verAusencia() {
  const agora = Date.now(), f = fotos();
  if (fechado) { const ligadas = cfg.contas.filter((c) => !c.desligada && fechado.contas[c.id]); if (Object.keys(f).length && (ligadas.every((c) => f[c.id]) || agora - ligadoEm > 180000)) { const b = fechado; fechado = null; voltou(b); } return; }
  const b = ausencia.passo(agora, powerMonitor.getSystemIdleTime() * 1000, trancadoDesde, f); if (b) voltou(b);
}
const pngDe = (x) => { const d = String(x?.png ?? ''); if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(d) || d.length > 3e7) return null; const i = nativeImage.createFromDataURL(d); return i.isEmpty() ? null : i; };
const dataUrl = (f) => `data:image/png;base64,${fs.readFileSync(path.join(__dirname, '../ui', f)).toString('base64')}`;
const gravar = () => { clearTimeout(gravando); gravando = setTimeout(gravarJa, 300); };
function gravarJa() {
  clearTimeout(gravando);
  try { fs.writeFileSync(arq() + '.tmp', JSON.stringify(cfg, null, 2)); fs.renameSync(arq() + '.tmp', arq()); } catch (e) { console.error(e); }
}
const ehJogo = (u) => (process.env.DECK_TESTE_URL ? u.startsWith(new URL(JOGO).origin) : R.doJogo(u));
const conta = (id) => cfg.contas.find((c) => c.id === id);
const idDe = (wc) => [...vistas].find(([, v]) => v.webContents === wc)?.[0];

function atalho(e, k) {
  if (k.type !== 'keyDown' || !k.control || k.alt || k.shift) return;
  if (trancado) return e.preventDefault();
  if (k.key.toLowerCase() === 'l') { e.preventDefault(); acoes.trancar(); mudou(); return; }
  if (!/^[1-4]$/.test(k.key)) return;
  const c = cfg.contas[Number(k.key) - 1];
  if (c && !cfg.economia) { e.preventDefault(); acoes.foco(c.id); mudou(); }
}
function prepararSessao(id) {
  const s = session.fromPartition(`persist:${id}`);
  const livres = new Set(['fullscreen', 'clipboard-sanitized-write', 'notifications']);
  s.setPermissionRequestHandler((wc, perm, ok, d) => {
    if (!ehJogo(d.requestingUrl ?? wc.getURL())) return ok(false);
    if (livres.has(perm)) return ok(true);
    if (perm !== 'media') return ok(false);
    // A camera so aparece na verificacao de identidade do jogo: quem decide e a pessoa.
    dialog.showMessageBox(win, { type: 'question', buttons: ['Não', 'Permitir'], defaultId: 0, cancelId: 0, title: 'Câmera', message: `${conta(id)?.nome}: o PokeIdle quer usar a câmera ou o microfone.` })
      .then((r) => ok(r.response === 1));
  });
  return s;
}

function abrir(id) {
  if (vistas.has(id) || conta(id).desligada) return;
  prepararSessao(id);
  const v = new WebContentsView({ webPreferences: { partition: `persist:${id}`, preload: path.join(__dirname, 'conta.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
  const wc = v.webContents;
  vistas.set(id, v);
  v.setBackgroundColor('#141a3a');
  win.contentView.addChildView(v);
  wc.setAudioMuted(conta(id).mudo);
  wc.on('did-finish-load', () => wc.setZoomFactor(conta(id)?.zoom ?? 1));
  wc.on('dom-ready', () => { if (ehJogo(wc.getURL())) fundo.vestir(wc, conta(id)?.cena, true); });
  wc.on('will-navigate', (e, url) => { if (!ehJogo(url) && !R.deLogin(url)) { e.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
  wc.setWindowOpenHandler(({ url }) => {
    if (ehJogo(url) || R.deLogin(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 980, height: 780, autoHideMenuBar: true, webPreferences: { partition: `persist:${id}`, preload: undefined, sandbox: true, contextIsolation: true } } };
    if (/^https:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Sem internet (comum logo que o PC liga): tenta de novo, espacando ate 1 minuto.
  let falhas = 0, volta = null;
  wc.on('did-fail-load', (_e, codigo, _d, url, principal) => {
    if (!principal || codigo === -3) return; // -3: a propria pagina trocou de endereco
    falhas++;
    if (falhas === 1) registrar(id, 'Não consegui abrir o jogo. Tento de novo até a internet voltar.');
    clearTimeout(volta);
    volta = setTimeout(() => { if (!wc.isDestroyed()) wc.loadURL(ehJogo(url) ? url : JOGO).catch(() => {}); }, process.env.DECK_TESTE ? 500 : Math.min(60000, 5000 * falhas));
  });
  wc.on('did-navigate', (_e, url, codigo) => { if (ehJogo(url) && codigo < 400) { clearTimeout(volta); falhas = 0; } });
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') { registrar(id, 'A página caiu e foi recarregada.'); setTimeout(() => !wc.isDestroyed() && wc.reload(), 1500); } });
  // Clicar numa conta da grade faz dela a conta em foco.
  wc.on('input-event', (_e, i) => { if (i.type === 'mouseDown' && cfg.foco !== id) { cfg.foco = id; mudou(); } });
  // Ctrl+1 a Ctrl+4 trocam de conta, tambem com o jogo em foco.
  wc.on('before-input-event', atalho);
  wc.loadURL(JOGO).catch(() => {}); // a falha e tratada acima
}
function fechar(id) {
  const v = vistas.get(id);
  resumos.delete(id); bestiarios.delete(id);
  if (!v) return;
  vistas.delete(id);
  win.contentView.removeChildView(v);
  v.webContents.close();
}

function abrirLive({ conta: id, site, canal, nome } = {}) {
  const url = process.env.DECK_TESTE_URL ? `${new URL(JOGO).origin}/live/${site}/${canal}` : R.urlLive(site, canal);
  if (!R.urlLive(site, canal) || !conta(id)) return;
  prepararSessao(id);
  // Mesma conta: troca o canal na janela que ja esta aberta.
  if (live && live.conta === id) { Object.assign(live, { site, canal, nome: String(nome ?? canal).slice(0, 40), acabou: false, proxima: null, semPontos: false }); live.vista.webContents.loadURL(url); titularLive(); return; }
  fecharLive();
  const telas = screen.getAllDisplays().map((d) => d.workArea);
  const jan = new BaseWindow({ ...R.janelaDaLive(cfg.liveJanela, telas, screen.getDisplayMatching(win.getBounds()).workArea), minWidth: 420, minHeight: 360, title: 'Live', icon: ICONE, backgroundColor: '#141a3a', alwaysOnTop: cfg.liveFixa });
  const barra = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'barra.js'), sandbox: true, contextIsolation: true } });
  const vista = new WebContentsView({ webPreferences: { partition: `persist:${id}`, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const wc = vista.webContents, pode = (u) => R.deLive(u) || ehJogo(u);
  vista.setBackgroundColor('#141a3a');
  wc.on('will-navigate', (e, u) => { if (!pode(u) && !R.deLogin(u)) { e.preventDefault(); if (/^https:/.test(u)) shell.openExternal(u); } });
  wc.setWindowOpenHandler(({ url: u }) => { if (pode(u) || R.deLogin(u)) return { action: 'allow', overrideBrowserWindowOptions: { width: 980, height: 780, autoHideMenuBar: true, webPreferences: { partition: `persist:${id}`, sandbox: true, contextIsolation: true } } }; if (/^https:/.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  barra.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  barra.webContents.on('will-navigate', (e) => e.preventDefault());
  barra.webContents.loadFile(path.join(__dirname, '../ui/live.html'));
  jan.contentView.addChildView(barra); jan.contentView.addChildView(vista);
  const caber = () => { const { width, height } = jan.getContentBounds(); barra.setBounds({ x: 0, y: 0, width, height: FAIXA }); vista.setBounds({ x: 0, y: FAIXA, width, height: Math.max(1, height - FAIXA) }); };
  jan.on('resize', caber); caber();
  const esta = live = { conta: id, site, canal, nome: String(nome ?? canal).slice(0, 40), jan, barra, vista };
  jan.on('close', () => { cfg.liveJanela = jan.getNormalBounds(); gravar(); });
  jan.on('closed', () => { for (const v of [barra, vista]) if (!v.webContents.isDestroyed()) v.webContents.close(); if (live === esta) live = null; mostrar(); });
  wc.setAudioMuted(cfg.liveMuda);
  wc.loadURL(url);
  titularLive();
}
const titularLive = () => live?.jan.setTitle(`${live.nome} · ${resumos.get(live.conta)?.nick ?? conta(live.conta)?.nome ?? ''}`);
function fecharLive() { const l = live; live = null; if (l && !l.jan.isDestroyed()) l.jan.close(); }

let quadro = null;
function arrumar() {
  if (!win || win.isDestroyed()) return;
  const { width, height } = win.getContentBounds();
  ui.setBounds({ x: 0, y: 0, width, height });
  const lado = cfg.central ? LADO : 0;
  // Economia: nenhuma pagina e desenhada; o deck mostra so o resumo.
  // Trancado ou criando o PIN: os jogos seguem rodando, sem aparecer.
  if (cfg.economia || trancado || telaPin || telaGuia || telaAtual || tela) { quadro = null; for (const v of vistas.values()) v.setVisible(false); return; }
  const ids = cfg.contas.filter((c) => !c.desligada).map((c) => c.id);
  const onde = R.layout(cfg.layout, ids, cfg.foco, { x: lado, y: TOPO, width: width - lado, height: height - TOPO - RODAPE });
  quadro = cfg.layout !== 'foco' && ids.length > 1 ? onde[cfg.foco] ?? null : null;
  for (const [id, v] of vistas) { if (onde[id]) v.setBounds(onde[id]); v.setVisible(!!onde[id]); }
}
let pendente = null;
function mostrar() {
  if (pendente) return;
  pendente = setTimeout(() => {
    pendente = null;
    if (!ui || ui.webContents.isDestroyed()) return;
    // Trancada, a tela nao recebe nada das contas.
    if (trancado) { ui.webContents.send('estado', { trancado: true, icones }); return; }
    const { tranca, feira: _feira, ...resto } = cfg;
    const pacote = { ...resto, placarShiny: Object.fromEntries(cfg.contas.map((c) => [c.id, R.placarShiny(cfg.placar[c.id], cfg.shinies, c.id, Date.now())])), trancado: false, icones, telaPin, telaGuia, atual, telaAtual, feira: revenda(), bestiario: cfg.guiaLado === 'bestiario' ? bestiarios.get(cfg.foco) ?? null : null, novidades: atual.fase === 'feita' ? novidades.desde(veioDe, app.getVersion()) : atual.fase === 'emdia' ? novidades.desde(null, app.getVersion()) : [], tela, volta: volta && { de: volta.de, ate: volta.ate, fechado: volta.fechado, contas: volta.contas, vista: volta.vista }, dias: { [cfg.foco]: H.paraTela(hist[cfg.foco]), ...(tela?.id && hist[tela.id] ? { [tela.id]: H.paraTela(hist[tela.id]) } : {}) }, canal: { nome: canal.CANAL.nome, titulo: video?.titulo ?? '', novo: canal.ehNovo(video, cfg.canalVisto, Date.now()) }, temPin: !!tranca, autoTranca: tranca?.auto ?? 0, max: R.MAX, resumos: Object.fromEntries(resumos), diario: diario.slice(-30).reverse(), live: live && { conta: live.conta, site: live.site, canal: live.canal, nome: live.nome, acabou: !!live.acabou, proxima: live.proxima ?? null, semPontos: !!live.semPontos }, bonus: Object.fromEntries(cfg.contas.map((c) => [c.id, { tudo: R.situacaoDoBonus(resumos.get(c.id)?.lives, c.bonus, null, Date.now()), live: live?.conta === c.id ? R.situacaoDoBonus(resumos.get(c.id)?.lives, c.bonus, live.site, Date.now()) : null }])), quadro, versao: app.getVersion(), inicioPode: !!arranque, inicio: inicio.ligado(app, arranque), ecoPronto: Date.now() - medidorDesde > 60000,
      medidor, hunt: { ligada: cfg.hunt, versao: extensao?.versao ?? null, erro: huntErro } };
    ui.webContents.send('estado', pacote);
    if (live && !live.barra.webContents.isDestroyed()) live.barra.webContents.send('estado', pacote);
  }, 50);
}
const mudou = () => { gravar(); arrumar(); mostrar(); };
function registrar(id, texto) { diario.push({ em: Date.now(), id, texto }); if (diario.length > 100) diario.shift(); mostrar(); }

const ULTRA = 'cfg-ultra'; // a chave em que o proprio jogo guarda o "Modo ULTRA Economia"
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
let ecoVez = 0;
/**
 * Liga ou desliga a economia numa conta: guarda a preferencia do ULTRA que ela tinha, troca e recarrega a pagina
 * (e a recarga que devolve a memoria). Nada disso vai ao jogo como comando: a hunt segue no servidor.
 */
async function ecoNaConta(id, ligar) {
  const c = conta(id), wc = vistas.get(id)?.webContents;
  if (!c || !wc || !ehJogo(wc.getURL())) return;
  try {
    if (ligar) {
      if (c.ultraAntes === undefined) c.ultraAntes = await wc.executeJavaScript(`localStorage.getItem('${ULTRA}')`);
      await wc.executeJavaScript(`localStorage.setItem('${ULTRA}','1')`);
    } else {
      const antes = c.ultraAntes;
      c.ultraAntes = undefined;
      await wc.executeJavaScript(antes === '1' ? '0' : `localStorage.setItem('${ULTRA}','0')`);
    }
    gravar();
    if (!wc.isDestroyed()) wc.reload();
  } catch (e) { console.error('economia', id, e.message); }
}
async function economia(ligar, focoDepois) {
  if (cfg.economia === ligar) return;
  const vez = ++ecoVez;
  cfg.economia = ligar;
  if (ligar) {
    medir(); cfg.ecoAntes = medidor?.mb ?? null; medidorDesde = Date.now();
    fecharLive();
    cfg.janela = { ...win.getNormalBounds(), max: win.isMaximized() };
    win.setMinimumSize(380, 320);
    if (cfg.ecoJanela) { win.unmaximize(); win.setBounds(R.janelaDaLive(cfg.ecoJanela, screen.getAllDisplays().map((d) => d.workArea), screen.getDisplayMatching(win.getBounds()).workArea)); }
  } else {
    cfg.ecoJanela = win.isMaximized() ? null : win.getNormalBounds(); cfg.ecoAntes = null;
    win.setMinimumSize(1000, 600);
    const j = cfg.janela;
    if (j?.width) win.setBounds({ x: j.x, y: j.y, width: Math.max(1000, j.width), height: Math.max(600, j.height) });
    if (j?.max) win.maximize();
    if (focoDepois && conta(focoDepois)) { cfg.foco = focoDepois; cfg.layout = 'foco'; }
  }
  mudou(); ritmo();
  // Uma conta por vez, para nao recarregar as quatro juntas. Comeca pela que a pessoa quer ver.
  const ids = [...vistas.keys()].sort((a, b) => (b === cfg.foco) - (a === cfg.foco));
  for (const id of ids) { if (vez !== ecoVez) return; await ecoNaConta(id, ligar); await pausa(process.env.DECK_TESTE ? 100 : 2500); }
}
let relogioMedidor = 0, medidorDesde = 0;
const ritmo = () => { clearInterval(relogioMedidor); relogioMedidor = setInterval(medir, cfg.economia ? 10000 : 3000); };

const rodando = process.env.DECK_TESTE ? process.env.DECK_TESTE_EXE ?? null : process.env.PORTABLE_EXECUTABLE_FILE ?? null;
const alvo = atz.alvoDaTroca(app.getPath('userData'), rodando); // logo depois de atualizar, roda da pasta de dados e troca este arquivo
const arquivoExe = () => alvo ?? rodando; // o arquivo que a pessoa abre
const arranque = inicio.opcoes(alvo ? { PORTABLE_EXECUTABLE_FILE: alvo } : process.env, process.execPath, app.isPackaged);

/** Tranca: some com os jogos da tela e fecha a live (live escondida nao fica tocando). A caca continua. */
function trancarJa() {
  if (!cfg.tranca || trancado) return;
  trancado = true; trancadoDesde = Date.now(); telaPin = false; fecharLive();
  popups = BrowserWindow.getAllWindows().filter((w) => w.isVisible()); for (const w of popups) w.hide();
  arrumar(); mostrar(); ui.webContents.focus();
}
const acoes = {
  trancar: () => { if (cfg.tranca) trancarJa(); else telaPin = true; },
  telaPin: (on) => { telaPin = !!on; },
  telaAtual: (on) => { telaAtual = !!on && atual.fase !== 'nada'; if (!on && atual.fase === 'feita') { atual = { fase: 'nada' }; procurarVersao(); } },
  procurarVersao: () => procurarVersao(true),
  baixarVersao: () => { baixarVersao(); },
  reiniciarVersao: () => reiniciarVersao(),
  guia: (on) => { telaGuia = !!on; if (!on) cfg.guia = true; },
  canal: () => { const novo = canal.ehNovo(video, cfg.canalVisto, Date.now()); if (novo) cfg.canalVisto = video.id; const u = novo ? canal.link(video) : canal.CANAL.url; if (process.env.DECK_TESTE) global.__abriu = u; else shell.openExternal(u); },
  destrancar: (pin) => {
    const r = porteiro.tentar(cfg.tranca, pin);
    if (r.ok) { trancado = false; trancadoDesde = null; for (const w of popups) if (!w.isDestroyed()) w.show(); popups = []; if (!cfg.economia) vistas.get(cfg.foco)?.webContents.focus(); }
    return r;
  },
  salvarPin: ({ pin, auto } = {}) => {
    if (pin) { if (!trava.valido(pin)) return { ok: false }; cfg.tranca = trava.criar(pin, auto); } else if (cfg.tranca) cfg.tranca.auto = trava.tempoAuto(auto); else return { ok: false };
    telaPin = false; gravarJa(); if (pin) trancarJa(); return { ok: true };
  },
  tirarPin: () => { cfg.tranca = null; telaPin = false; },
  shinyVisto: (id) => { for (const x of cfg.shinies) x.novo = false; if (conta(id) && !cfg.economia) acoes.foco(id); win.flashFrame(false); },
  inicio: () => { if (!arranque) return; cfg.inicio = !inicio.ligado(app, arranque); inicio.mudar(app, arranque, cfg.inicio); cfg.inicioArquivo = arranque.path; },
  economia: () => economia(!cfg.economia),
  ecoFundo: (x) => { cfg.ecoFundo = fundo.ecoValido(x); },
  abrirJogo: (id) => economia(false, id),
  assistir: (x) => abrirLive(x),
  fecharLive,
  bonus: ([id, tipo]) => { const c = conta(id); if (c && R.BONUS.includes(tipo)) c.bonus = tipo; },
  proximaLive: () => { if (live?.proxima) abrirLive({ conta: live.conta, ...live.proxima }); },
  liveMuda: () => { cfg.liveMuda = !cfg.liveMuda; live?.vista.webContents.setAudioMuted(cfg.liveMuda); },
  liveFixa: () => { cfg.liveFixa = !cfg.liveFixa; live?.jan.setAlwaysOnTop(cfg.liveFixa); },
  ajuste: ([id, k, v]) => { if (typeof k === 'string' && (v === null || Number.isFinite(v) || (k === 'perfil' && ['curto', 'medio', 'longo'].includes(v)))) vistas.get(id)?.webContents.send('conta:ajuste', k, v); },
  layout: (m) => { if (['foco', 'grade', 'colunas'].includes(m)) cfg.layout = m; },
  foco: (id) => { if (conta(id)) { cfg.foco = id; vistas.get(id)?.webContents.focus(); } },
  ampliar: (id) => { if (conta(id)) { cfg.foco = id; cfg.layout = cfg.layout === 'foco' ? 'grade' : 'foco'; } },
  central: () => { cfg.central = !cfg.central; },
  guiaLado: (x) => { if (R.GUIAS.includes(x)) cfg.guiaLado = x; },
  // As telas por cima dos jogos: o resumo de quando a pessoa volta e o cartao para postar.
  tela: (x) => {
    if (x?.qual === 'resumo' && volta) { volta.vista = true; tela = { qual: 'resumo' }; }
    else if (x?.qual === 'cartao' && ['shiny', 'dia', 'volta'].includes(x.tipo)) tela = { qual: 'cartao', tipo: x.tipo, id: conta(x.id) ? x.id : cfg.foco, em: Number(x.em) || 0, dia: /^\d{4}-\d{2}-\d{2}$/.test(x.dia ?? '') ? x.dia : '', de: x.de === 'resumo' ? 'resumo' : '' };
    else tela = null;
  },
  cartaoImagens: (cena) => ({ ok: true, cena: dataUrl(`cenas/${fundo.valida(cena)}.png`), marca: dataUrl('icones/kindtv.png'), estrela: dataUrl('icones/estrela.png') }),
  cartaoRetrato: async ({ id, em } = {}) => {
    const x = cfg.shinies.find((y) => y.id === id && y.em === em); if (!x) return { ok: false };
    const png = await retrato(x, [id, ...vistas.keys()].filter((k, i, l) => l.indexOf(k) === i).map((k) => vistas.get(k)?.webContents).filter((wc) => wc && !wc.isDestroyed() && ehJogo(wc.getURL())));
    return png ? { ok: true, png } : { ok: false };
  },
  desenho: async (pk) => {
    if (!(Number.isInteger(pk) && pk > 0 && pk < 10000)) return { ok: false };
    const png = await retrato({ look: 60000 + pk, pk: 0, nome: '' }, [cfg.foco, ...vistas.keys()].filter((k, i, l) => l.indexOf(k) === i).map((k) => vistas.get(k)?.webContents).filter((wc) => wc && !wc.isDestroyed() && ehJogo(wc.getURL())));
    return png ? { ok: true, png } : { ok: false };
  },
  cartaoCopiar: async (x) => { const i = pngDe(x); if (!i) return { ok: false }; try { await clipboard.write([new ClipboardItem({ 'image/png': new Blob([i.toPNG()], { type: 'image/png' }) })]); return { ok: true }; } catch (e) { console.error('copiar', e.message); return { ok: false }; } },
  cartaoSalvar: async (x) => {
    const i = pngDe(x); if (!i) return { ok: false };
    const nome = `Kindness Deck - ${String(x.nome ?? 'cartao').replace(/[^\p{L}\d _-]/gu, '').trim().slice(0, 60)}.png`;
    const filePath = process.env.DECK_TESTE ? path.join(app.getPath('userData'), nome) : (await dialog.showSaveDialog(win, { title: 'Salvar o cartão', defaultPath: path.join(app.getPath('pictures'), nome), filters: [{ name: 'Imagem PNG', extensions: ['png'] }] })).filePath;
    if (!filePath) return { ok: false, cancelado: true };
    try { fs.writeFileSync(filePath, i.toPNG()); return { ok: true }; } catch (e) { console.error(e); return { ok: false }; }
  },
  avisos: () => { cfg.avisos = !cfg.avisos; },
  zoom: ([id, d]) => { const c = conta(id); if (!c || !Number.isFinite(d)) return; c.zoom = Math.min(1.5, Math.max(0.5, Math.round((d === 0 ? 1 : c.zoom + d) * 10) / 10)); vistas.get(id)?.webContents.setZoomFactor(c.zoom); },
  nova: () => { if (cfg.contas.length < R.MAX) { const c = R.nova(cfg.prox++); c.nome = `Conta ${cfg.contas.length + 1}`; cfg.contas.push(c); cfg.foco = c.id; abrir(c.id); } },
  mudo: (id) => { const c = conta(id); if (c) { c.mudo = !c.mudo; vistas.get(id)?.webContents.setAudioMuted(c.mudo); } },
  recarregar: (id) => { vistas.get(id)?.webContents.reload(); },
  energia: (id) => { const c = conta(id); if (c) { c.desligada = !c.desligada; c.desligada ? fechar(id) : abrir(id); if (c.desligada && live?.conta === id) fecharLive(); } },
  icone: (id) => { const c = conta(id); if (c) c.icone = R.AVATARES[(R.AVATARES.indexOf(c.icone) + 1) % R.AVATARES.length]; },
  renomear: ([id, nome]) => { const c = conta(id), n = String(nome ?? '').trim().slice(0, 30); if (c && n) c.nome = n; },
  remover: async (id) => {
    const c = conta(id);
    if (!c || cfg.contas.length < 2) return;
    const r = await dialog.showMessageBox(win, { type: 'warning', buttons: ['Cancelar', 'Remover do deck'], defaultId: 0, cancelId: 0, title: 'Remover conta', message: `Remover ${c.nome} do deck?`, detail: 'O login guardado aqui é apagado. A conta no PokeIdle continua igual.' });
    if (r.response !== 1) return;
    if (live?.conta === id) fecharLive();
    fechar(id);
    cfg.contas = cfg.contas.filter((x) => x.id !== id); delete hist[id]; firmes.delete(id); histMudou = true;
    if (cfg.foco === id) cfg.foco = cfg.contas[0].id;
    await session.fromPartition(`persist:${id}`).clearStorageData();
  },
  hunt: async () => { cfg.hunt = !cfg.hunt; if (cfg.hunt) await buscarHunt(); for (const v of vistas.values()) v.webContents.reload(); },
  baixarHunt: async () => { await buscarHunt(); if (extensao) for (const v of vistas.values()) v.webContents.reload(); },
};
// ---- atualizacao: o deck avisa; baixar e reiniciar sao cliques da pessoa ----

let marcaInicial = null, marcaVista = null, trocou = false, veioDe = null;
async function procurarVersao(pedida = false) {
  if (alvo && !trocou) { if (pedida && atual.fase === 'erro') terminarTroca(); return; } // primeiro termina a troca que ficou pela metade
  if (!arquivoExe() || ['baixando', 'pronta', 'feita', 'trocando'].includes(atual.fase)) { if (pedida && atual.fase !== 'nada') telaAtual = true; return; }
  try { nova = await atz.procurar((u, o) => net.fetch(u, o), app.getVersion()); atual = nova ? { fase: 'tem', versao: nova.versao, notas: nova.notas, mb: nova.tamanho / 1048576 } : { fase: pedida ? 'emdia' : 'nada' }; }
  catch (e) { atual = pedida ? { fase: 'erro', erro: `Não consegui procurar: ${texto(e.message, 120)}` } : { fase: 'nada' }; }
  if (pedida) telaAtual = true;
  arrumar(); mostrar();
}
async function baixarVersao() {
  if (!nova || atual.fase === 'baixando') return;
  const base = { versao: nova.versao, notas: nova.notas, mb: nova.tamanho / 1048576 }; let ultimo = -1;
  atual = { ...base, fase: 'baixando', pct: 0 }; mostrar();
  try { await atz.baixar((u) => net.fetch(u), nova, atz.arquivoNovo(app.getPath('userData'), nova.versao), (p) => { const x = Math.floor(p * 100); if (x !== ultimo) { ultimo = x; atual = { ...base, fase: 'baixando', pct: x }; mostrar(); } }); atual = { ...base, fase: 'pronta' }; }
  catch (e) { atual = { ...base, fase: 'erro', erro: `A atualização falhou: ${texto(e.message, 120)}. O deck continua como estava.` }; }
  mostrar();
}
function reiniciarVersao() {
  if (atual.fase !== 'pronta') return;
  const dados = app.getPath('userData'), exe = atual.naPasta ? arquivoExe() : atz.arquivoNovo(dados, atual.versao);
  try { if (!fs.existsSync(exe)) throw new Error('o arquivo baixado sumiu'); if (!atual.naPasta) atz.combinar(dados, arquivoExe()); } catch (e) { atual = { ...atual, fase: 'erro', erro: `Não consegui preparar a troca: ${texto(e.message, 120)}. O deck continua como estava.` }; return; }
  gravarJa(); gravarHist();
  if (process.env.DECK_TESTE) { global.__reiniciou = exe; return; }
  app.relaunch({ execPath: exe, args: [] }); app.quit();
}
/** Acabou de atualizar: poe o novo no lugar do antigo. So depois disso a tela diz que deu certo. */
async function terminarTroca() {
  atual = { fase: 'trocando' }; mostrar();
  try { await atz.instalar(rodando, alvo); trocou = true; atual = { fase: 'feita' }; }
  catch (e) { atual = { fase: 'erro', erro: `O deck novo está aberto, mas não consegui guardar por cima do antigo: ${texto(e.message, 120)}. Feche outros programas que possam estar usando o arquivo e tente de novo.` }; }
  telaAtual = true; marcaInicial = atz.marca(arquivoExe()); arrumar(); mostrar();
}
/** O arquivo do programa foi trocado por fora (copiaram uma versao nova por cima)? Basta reiniciar. */
function verArquivo() {
  const m = atz.marca(arquivoExe());
  const parado = m === marcaVista; marcaVista = m; // duas leituras iguais: a copia terminou
  if (!m || !marcaInicial || m === marcaInicial || !parado || ['baixando', 'pronta', 'trocando'].includes(atual.fase)) return;
  atual = { fase: 'pronta', naPasta: true, notas: [] }; mostrar();
}
async function buscarHunt() {
  try { extensao = await hunt.atualizar(app.getPath('userData')); huntErro = ''; } catch (e) { huntErro = String(e.message ?? e).slice(0, 140); }
}

ipcMain.handle('acao', async (e, nome, arg) => { if ((e.sender !== ui.webContents && e.sender !== live?.barra.webContents) || !Object.hasOwn(acoes, nome)) return; if (trancado && nome !== 'destrancar') return; const r = await acoes[nome](arg); mudou(); return typeof r?.ok === 'boolean' ? r : undefined; });
ipcMain.on('pronto', (e) => { if (e.sender === ui.webContents || e.sender === live?.barra.webContents) mostrar(); });
const reabrir = new Set(); // contas que voltam para a aba "Criar conta" depois de abrir pelo link
const indicar = (id) => !!id && !resumos.get(id)?.nivel;
ipcMain.on('conta:scripts', (e) => { const id = idDe(e.sender), mais = { indicar: indicar(id), reabrir: reabrir.has(id) && ehJogo(e.sender.getURL()) }; if (mais.reabrir) reabrir.delete(id); e.returnValue = id && cfg.hunt && extensao ? { js: extensao.js, css: extensao.css, eco: cfg.economia, mercado: cfg.mercado, ...mais } : { js: [], css: [], eco: cfg.economia, mercado: cfg.mercado, ...mais }; });
// A pessoa esta criando conta: abre o cadastro pelo link oficial de indicacao, uma vez, com o aviso a vista.
ipcMain.on('conta:novata', (e, onde) => {
  const id = idDe(e.sender); if (!indicar(id) || !ehJogo(e.sender.getURL())) return;
  if (onde === 'criar') reabrir.add(id);
  conta(id).indicada = true; cfg.foco = id; cfg.central = true; if (tela) tela = null; mudou();
  e.sender.loadURL(`${JOGO}?ref=${canal.CANAL.indicacao}`).catch(() => {});
});
ipcMain.on('conta:mercado', (e, lido) => {
  if (!idDe(e.sender) || !ehJogo(e.sender.getURL())) return;
  cfg.mercado = R.somarMercado(cfg.mercado, lido, Date.now()); gravar();
  for (const v of vistas.values()) v.webContents.send('conta:mercado', cfg.mercado);
});
let feiraFeita = { de: null, r: null };
/** As contas de revenda, refeitas quando chega leitura nova ou a cada minuto. */
function revenda() {
  const agora = Date.now(), de = `${cfg.feira.versao ?? 0}|${Math.floor(agora / 60000)}`;
  if (feiraFeita.de !== de) { const t = M.trocas(cfg.feira, agora), ems = Object.values(cfg.feira.itens).map((x) => x.em); feiraFeita = { de, r: { ida: t.ida.slice(0, 5), volta: t.volta.slice(0, 5), volteio: t.volteio, degraus: M.degraus(cfg.feira, agora).slice(0, 30), lido: ems.length ? Math.max(...ems) : null } }; }
  return feiraFeita.r;
}
ipcMain.on('conta:bestiario', (e, x) => {
  const id = idDe(e.sender); if (!id || !ehJogo(e.sender.getURL())) return;
  const b = B.sanear(x, fundo.TIPOS); if (b) { bestiarios.set(id, b); mostrar(); }
});
ipcMain.on('conta:feira', (e, lido) => {
  if (!idDe(e.sender) || !ehJogo(e.sender.getURL()) || !lido) return;
  const versao = (cfg.feira.versao ?? 0) + 1; cfg.feira = { ...M.somar(cfg.feira, lido, Date.now()), versao }; gravar(); mostrar();
});
ipcMain.on('conta:shiny', (e, x) => {
  const id = idDe(e.sender);
  if (!id || !x || !ehJogo(e.sender.getURL())) return;
  const s = R.anotarShiny(cfg.shinies, id, { ...x, cena: conta(id).cena }, Date.now());
  gravar(); mostrar();
  if (!s) return;
  const t = R.textoShiny(s, texto(x.nick, 30) || conta(id).nome);
  avisar(id, t.titulo, t.corpo, true);
  if (!win.isFocused()) win.flashFrame(true);
});
let medidor = null;
/** CPU e memoria do deck inteiro, e a live em separado, para ver se ela esta pesando no jogo. */
function medir() {
  const m = app.getAppMetrics(), pid = live?.vista.webContents.getOSProcessId();
  const soma = (l) => ({ cpu: l.reduce((t, p) => t + p.cpu.percentCPUUsage, 0), mb: l.reduce((t, p) => t + (p.memory.privateBytes || p.memory.workingSetSize) / 1024, 0) });
  medidor = { ...soma(m), live: live ? soma(m.filter((p) => p.pid === pid)) : null };
  mostrar();
}
/** De 5 em 5 s, anota o saldo que a live aberta mostra na tela. */
async function verPontos() {
  const l = live;
  if (!l || l.vista.webContents.isDestroyed() || l.vista.webContents.isLoadingMainFrame()) return;
  let t = null;
  try { t = await l.vista.webContents.executeJavaScriptInIsolatedWorld(997, [{ code: P.LER }]); } catch { return; }
  const x = P.lerPontos(t);
  if (live !== l) return;
  l.semPontos = !x;
  if (x) { cfg.pontos[`${l.conta}|${l.site}|${l.canal}`] = { ...x, em: Date.now(), nome: l.nome }; gravar(); }
  mostrar();
}
let fora = 0;
/** A cada 15 s: o canal da live continua no ar? Duas ausencias seguidas contam como fim. */
function vigiarLive() {
  const r = R.situacaoDaLive(live, [...resumos.values()].filter((x) => Date.now() - x.em < 60000 && x.lives).map((x) => x.lives));
  if (!r || r.noAr) { fora = 0; if (live && r) { live.acabou = false; live.proxima = null; } return; }
  if (++fora < 2 || live.acabou) { if (live.acabou) live.proxima = r.proxima; return; }
  live.acabou = true; live.proxima = r.proxima;
  mostrar(); // sem notificacao: quem conta e a barra da live
}
const texto = (v, n = 200) => String(v ?? '').slice(0, n);
ipcMain.on('conta:resumo', (e, r) => { const id = idDe(e.sender); if (!id || !r || !ehJogo(e.sender.getURL())) return; resumos.set(id, { ...r, em: Date.now() });
  const c = conta(id), cena = fundo.cenaDe(r, c.cena); if (c.cena !== cena) { c.cena = cena; gravar(); } fundo.vestir(e.sender, cena);
  if (r.shinyTotal) { const p = R.marcarPlacar(cfg.placar[id], r.shinyTotal, Date.now()); if (JSON.stringify(p) !== JSON.stringify(cfg.placar[id])) { cfg.placar[id] = p; gravar(); } }
  anotarDia(id, r);
  const ja = { has: (k) => avisados.has(`${id}|${k}`), add: (k) => avisados.add(`${id}|${k}`) };
  for (const t of R.avisosDeBonus(r.lives, ja, Date.now())) registrar(id, t); // so na lista de avisos, sem notificacao
  mostrar();
});
ipcMain.on('conta:aviso', (e, a) => {
  const id = idDe(e.sender);
  if (!id || !a) return;
  avisar(id, texto(a.titulo, 80), texto(a.texto));
});
function avisar(id, titulo, corpo, fica = false) {
  registrar(id, fica ? titulo : corpo);
  if (!cfg.avisos || !Notification.isSupported()) return;
  const n = new Notification({ title: titulo, body: corpo, icon: ICONE, ...(fica ? { timeoutType: 'never' } : {}) });
  n.on('click', () => { if (!trancado) { acoes.foco(id); mudou(); } if (win.isMinimized()) win.restore(); win.focus(); });
  n.show();
}

/** A edicao pessoal traz os icones de quem a fez e os guarda fora do programa: assim sobrevivem as atualizacoes. */
function prepararIcones() {
  const pasta = path.join(app.getPath('userData'), 'icones'), origem = path.join(__dirname, '../ui/icones');
  try {
    if (fs.existsSync(path.join(__dirname, 'pessoal.json'))) { fs.mkdirSync(pasta, { recursive: true }); for (const f of fs.readdirSync(origem)) if (f !== 'kindtv.png') fs.writeFileSync(path.join(pasta, f), fs.readFileSync(path.join(origem, f))); fs.writeFileSync(path.join(pasta, 'programa.png'), fs.readFileSync(ICONE)); }
    if (fs.existsSync(path.join(pasta, 'mascote.png'))) { icones = `${require('url').pathToFileURL(pasta).href}/`; if (fs.existsSync(path.join(pasta, 'programa.png'))) ICONE = path.join(pasta, 'programa.png'); }
  } catch (e) { console.error('icones', e.message); }
}
const cfgInicioLigado = () => ler()?.inicio === true && !inicio.ligado(app, arranque) && ler()?.inicioArquivo !== arranque?.path;
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  // O arquivo mudou de pasta desde que a pessoa ligou a opcao? Acerta o caminho.
  if (cfgInicioLigado() && arranque) inicio.mudar(app, arranque, true);
  nativeTheme.themeSource = 'dark';
  app.setAppUserModelId('io.cerebro.deck');
  cfg = R.sanear(ler());
  // Primeira abertura depois de atualizar: confirma na tela. Quem acabou de instalar ve o guia, e nao isto.
  if (alvo) { atual = { fase: 'trocando' }; telaAtual = true; }
  else if (cfg.usado && cfg.versao !== app.getVersion()) { atual = { fase: 'feita' }; telaAtual = true; }
  veioDe = cfg.versao; cfg.versao = app.getVersion(); gravar();
  prepararIcones();
  telaGuia = !cfg.guia;
  trancado = !!cfg.tranca; // com PIN, o deck ja abre trancado
  if (trancado) trancadoDesde = Date.now();
  try { hist = H.sanear(JSON.parse(fs.readFileSync(arqHist(), 'utf8')), cfg.contas); } catch { hist = {}; }
  fechado = H.deFechado(hist, Date.now()); setInterval(gravarHist, 30000); setInterval(verAusencia, process.env.DECK_TESTE ? 1000 : 10000);
  if (cfg.inicio) { cfg.inicioArquivo = arranque?.path; gravar(); }
  extensao = hunt.guardada(app.getPath('userData'));
  const j = cfg.janela ?? {};
  win = new BaseWindow({ width: Math.max(1000, Number(j.width) || 1440), height: Math.max(600, Number(j.height) || 860), minWidth: 1000, minHeight: 600, title: 'Kindness Deck', backgroundColor: '#141a3a', icon: ICONE });
  if (j.max) win.maximize();
  ui = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'barra.js'), sandbox: true, contextIsolation: true } });
  win.contentView.addChildView(ui);
  ui.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ui.webContents.on('before-input-event', atalho);
  ui.webContents.on('will-navigate', (e) => e.preventDefault());
  await ui.webContents.loadFile(path.join(__dirname, '../ui/index.html'));
  win.on('resize', arrumar);
  win.on('focus', () => { if (trancado) ui.webContents.focus(); win.flashFrame(false); });
  setInterval(() => { if (cfg.tranca?.auto && !trancado && powerMonitor.getSystemIdleTime() >= cfg.tranca.auto * 60) trancarJa(); }, 10000);
  win.on('close', () => { if (cfg.economia) cfg.ecoJanela = win.isMaximized() ? null : win.getNormalBounds(); else cfg.janela = { ...win.getNormalBounds(), max: win.isMaximized() }; gravarJa(); gravarHist(); });
  if (cfg.economia) { win.setMinimumSize(380, 320); if (cfg.ecoJanela) { win.unmaximize(); win.setBounds(R.janelaDaLive(cfg.ecoJanela, screen.getAllDisplays().map((d) => d.workArea), screen.getPrimaryDisplay().workArea)); } }
  win.on('closed', () => { fecharLive(); app.quit(); });
  arrumar(); mostrar();
  if (cfg.hunt && !extensao) await buscarHunt(); else if (cfg.hunt) buscarHunt().then(mostrar);
  for (const c of cfg.contas) { abrir(c.id); if (cfg.economia) await pausa(1500); }
  arrumar(); mostrar();
  const verCanal = async () => { video = (await canal.ultimo((u) => net.fetch(u))) ?? video; mostrar(); };
  verCanal(); setInterval(verCanal, 6 * 3600000);
  if (arquivoExe()) { marcaInicial = atz.marca(arquivoExe()); if (alvo) terminarTroca(); else setTimeout(() => { if (!['baixando', 'pronta'].includes(atual.fase)) atz.limpar(arquivoExe(), app.getPath('userData')); }, process.env.DECK_TESTE ? 100 : 20000); setInterval(verArquivo, process.env.DECK_TESTE ? 500 : 60000); procurarVersao(); setInterval(procurarVersao, 6 * 3600000); }
  ritmo(); setInterval(verPontos, process.env.DECK_TESTE ? 700 : 5000); setInterval(vigiarLive, process.env.DECK_TESTE ? 700 : 15000);
  powerSaveBlocker.start('prevent-app-suspension'); // o PC nao dorme com o deck aberto; a tela pode apagar
  if (process.env.DECK_TESTE) global.__deck = { win, ui, vistas, cfg, acoes, mudou, resumos, hist: () => hist, voltou, live: () => live, trancado: () => trancado };
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
