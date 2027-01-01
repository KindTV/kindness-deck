// Partes sem Electron: layout, configuracao e a leitura da extensao /hunt. Testadas em test/.
const T = require('./trava');
const { valida: cenaValida, ecoValido, TIPOS } = require('./fundo');
const canal = require('./canal'); const M = require('../cerebro/mercado.js');
const MAX = 4;
const AVATARES = ['bicho-eletrico', 'bicho-fogo', 'bicho-dragao', 'bicho-psiquico', 'bicho-normal', 'bicho-veneno', 'treinador'];
const ANTIGOS = { pikachu: 'bicho-eletrico', charmander: 'bicho-fogo', dratini: 'bicho-dragao', mew: 'bicho-psiquico', snorlax: 'bicho-normal', rattata: 'bicho-veneno' }; // nomes ate a 0.8

function layout(modo, ids, foco, area) {
  const r = {};
  if (!ids.length || area.width < 1 || area.height < 1) return r;
  if (modo === 'foco') { r[ids.includes(foco) ? foco : ids[0]] = { ...area }; return r; }
  const vao = 4, n = ids.length;
  const cols = modo === 'colunas' ? n : n === 1 ? 1 : 2, lins = Math.ceil(n / cols);
  const w = Math.floor((area.width - vao * (cols - 1)) / cols), h = Math.floor((area.height - vao * (lins - 1)) / lins);
  ids.forEach((id, i) => {
    const c = i % cols, l = Math.floor(i / cols);
    const sozinho = l === lins - 1 && n % cols === 1 && cols === 2;
    r[id] = { x: area.x + c * (w + vao), y: area.y + l * (h + vao), width: sozinho ? area.width : w, height: h };
  });
  return r;
}

const BONUS = ['xp', 'captura', 'shiny'];
const GUIAS = ['hunt', 'shiny', 'lives', 'diario', 'bestiario', 'precos']; // as abas do painel lateral
const ITENS = ['token', 'chave', 'shiny', 'bike', 'osso'];
function sanearMercado(m) {
  const r = {};
  for (const k of ITENS) for (const t of ['media', 'anuncio']) { const x = m?.[k]?.[t]; if (Number(x?.v) > 0 && Number(x?.em) > 0) (r[k] ??= {})[t] = { v: Number(x.v), em: Number(x.em) }; }
  return r;
}
/** Junta o que uma conta leu do Mercado ao que ja se sabia. Os precos valem para as quatro contas. */
function somarMercado(atual, lido, agora) {
  const novo = {};
  for (const k of ITENS) for (const t of ['media', 'anuncio']) if (Number(lido?.[k]?.[t]) > 0 && Number(lido[k][t]) < 1e7) (novo[k] ??= {})[t] = { v: Number(lido[k][t]), em: agora };
  const r = sanearMercado(atual);
  for (const k of Object.keys(novo)) r[k] = { ...r[k], ...novo[k] };
  return r;
}
/** Ultimo saldo visto em cada canal: { 'conta|site|canal': { v, aprox, em, nome } }. Ficam os 200 mais recentes. */
function sanearPontos(p, contas) {
  return Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([k, x]) => { const [id, site, canal] = k.split('|'); return contas.some((a) => a.id === id) && urlLive(site, canal) && Number(x?.v) >= 0 && Number(x?.em) > 0; })
    .sort((a, b) => b[1].em - a[1].em).slice(0, 200).map(([k, x]) => [k, { v: Number(x.v), aprox: !!x.aprox, em: Number(x.em), nome: String(x.nome ?? '').slice(0, 40) }]));
}
/** O bonus escolhido numa conta, num site ou no que durar mais: 'valendo', 'acabando' (10 min) ou 'sem'. */
function situacaoDoBonus(lives, tipo, site, agora) {
  const sites = Object.entries(lives ?? {}).filter(([k, x]) => x && (!site || k === site));
  if (!sites.length) return null;
  if (!sites.some(([, x]) => x.vinculado)) return { como: 'vincular', ate: 0 };
  const ate = Math.max(0, ...sites.filter(([, x]) => x.vinculado).map(([, x]) => Number(x.bonus?.[tipo]) || 0));
  return { como: ate <= agora ? 'sem' : ate - agora <= 600000 ? 'acabando' : 'valendo', ate };
}
const FAIXAS = ['extremamente-fraco', 'fraco', 'mediano', 'razoavel', 'bom', 'forte', 'poderoso', 'mitico', 'legendario', 'divino']; // as do jogo
const numId = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 1e6 ? Number(v) : 0); // id da especie ou do desenho
const fichaDe = (x) => ({ nota: Number(x.nota) > 0 && Number(x.nota) <= 10 ? Number(x.nota) : null, faixa: FAIXAS.includes(x.faixa) ? x.faixa : '', pot: Math.min(5, Math.max(0, Math.round(Number(x.pot) || 0))), tipos: (Array.isArray(x.tipos) ? x.tipos : []).filter((t) => TIPOS.includes(t)).slice(0, 2), pk: numId(x.pk), look: numId(x.look) });
const umShiny = (x) => ({ ...fichaDe(x), tipo: x.tipo === 'capturado' ? 'capturado' : 'apareceu', nome: String(x.nome ?? '').slice(0, 40), lugar: String(x.lugar ?? '').slice(0, 40), nivel: Number(x.nivel) || 0, q: Number(x.q) || 0, cena: x.cena ? cenaValida(x.cena) : '' });
/** Anota um shiny. O que apareceu ha ate 2 min e foi pego vira uma linha so. Devolve a linha quando ha o que avisar. */
function anotarShiny(lista, id, x, agora) {
  const ult = lista.findLast((s) => s.id === id), perto = ult && ult.tipo === 'apareceu' && agora - ult.em < 120000;
  if (x?.tipo === 'nome') { if (perto && !ult.nome) { ult.nome = String(x.nome ?? '').slice(0, 40); Object.assign(ult, { tipos: fichaDe(x).tipos, pk: fichaDe(x).pk }); } return null; }
  // A nota chega uns segundos depois da captura, na mesma linha.
  if (x?.tipo === 'ficha') { const s = lista.findLast((y) => y.id === id && y.tipo === 'capturado' && y.nome === x.nome && Math.abs(y.em - Number(x.em)) < 180000); if (s) Object.assign(s, fichaDe(x), { q: Number(x.q) || s.q }); return null; }
  if (!['apareceu', 'capturado'].includes(x?.tipo)) return null;
  const s = { ...umShiny(x), em: agora, id, novo: true };
  if (x.tipo === 'capturado' && perto) return Object.assign(ult, s);
  lista.push(s); if (lista.length > 50) lista.shift();
  return s;
}
const diaDe = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** Guarda o total da Pokedex no comeco do dia, para saber quanto andou hoje. */
function marcarPlacar(p, tot, agora) {
  const v = Number(tot?.v), c = Number(tot?.c), dia = diaDe(agora);
  if (!(v >= 0) || !(c >= 0)) return p ?? null;
  if (!p || v < p.v || c < p.c) return { dia, v0: v, c0: c, v, c };
  return p.dia === dia ? { ...p, v, c } : { dia, v0: p.v, c0: p.c, v, c };
}
/** Shinies de hoje e da conta toda. Sem a Pokedex, vale o que o deck anotou. */
function placarShiny(p, lista, id, agora) {
  const dia = diaDe(agora), meus = lista.filter((x) => x.id === id && diaDe(x.em) === dia), pegos = meus.filter((x) => x.tipo === 'capturado').length, d = p?.dia === dia ? p : null;
  const hojeC = Math.max(pegos, d ? d.c - d.c0 : 0);
  return { hoje: { v: Math.max(meus.length, hojeC, d ? d.v - d.v0 : 0), c: hojeC }, total: p ? { v: Math.max(p.v, p.c), c: p.c } : null };
}
const sanearPlacar = (x, contas) => Object.fromEntries(Object.entries(x ?? {}).filter(([id, p]) => contas.some((a) => a.id === id) && typeof p?.dia === 'string' && ['v0', 'c0', 'v', 'c'].every((k) => Number.isFinite(p[k]) && p[k] >= 0)).map(([id, p]) => [id, { dia: p.dia.slice(0, 10), v0: p.v0, c0: p.c0, v: p.v, c: p.c }]));
const textoShiny = (s, nick) => ({ titulo: s.tipo === 'capturado' ? `Shiny capturado: ${s.nome || 'novo pokémon'}!` : `Apareceu um shiny${s.nome ? `: ${s.nome}` : ''}!`, corpo: [nick, s.lugar && `hunt ${s.lugar}`, s.tipo === 'capturado' && s.nivel > 0 && `nível ${s.nivel}`].filter(Boolean).join(' · ') });

const nova = (n) => ({ id: `c${n}`, nome: `Conta ${n}`, mudo: false, bonus: 'xp', desligada: false, zoom: 1, icone: AVATARES[(n - 1) % 4] });
function sanear(bruto) {
  const c = bruto && typeof bruto === 'object' ? bruto : {};
  const vistos = new Set();
  const contas = (Array.isArray(c.contas) ? c.contas : [])
    .filter((a) => /^c\d{1,4}$/.test(a?.id) && !vistos.has(a.id) && vistos.add(a.id)).slice(0, MAX)
    .map((a) => ({ id: a.id, nome: String(a.nome ?? a.id).slice(0, 30), mudo: !!a.mudo, bonus: BONUS.includes(a.bonus) ? a.bonus : 'xp', cena: cenaValida(a.cena), ultraAntes: ['0', '1', null].includes(a.ultraAntes) ? a.ultraAntes : undefined, desligada: !!a.desligada, indicada: !!a.indicada, zoom: Math.min(1.5, Math.max(0.5, Number(a.zoom) || Number(c.zoom) || 1)), icone: AVATARES.includes(ANTIGOS[a.icone] ?? a.icone) ? ANTIGOS[a.icone] ?? a.icone : AVATARES[(Number(a.id.slice(1)) - 1) % 4] }));
  if (!contas.length) contas.push(nova(1));
  const maior = Math.max(...contas.map((a) => Number(a.id.slice(1))));
  return {
    contas, prox: Math.max(maior + 1, Number(c.prox) || 0),
    layout: ['foco', 'grade', 'colunas'].includes(c.layout) ? c.layout : 'foco',
    foco: contas.some((a) => a.id === c.foco) ? c.foco : contas[0].id,
    central: c.central !== false, guiaLado: GUIAS.includes(c.guiaLado) ? c.guiaLado : 'hunt', avisos: c.avisos !== false,
    hunt: c.hunt !== false, liveMuda: !!c.liveMuda, inicio: !!c.inicio, tranca: T.sanear(c.tranca), placar: sanearPlacar(c.placar, contas), pontos: sanearPontos(c.pontos, contas), mercado: sanearMercado(c.mercado), feira: M.sanear(c.feira), shinies: (Array.isArray(c.shinies) ? c.shinies : []).filter((x) => Number(x?.em) > 0 && contas.some((a) => a.id === x.id)).slice(-50).map((x) => ({ ...umShiny(x), em: Number(x.em), id: x.id, novo: !!x.novo })), guia: c.guia === true || (c.guia === undefined && Array.isArray(c.contas) && c.contas.length > 0), canalVisto: canal.idValido(c.canalVisto), versao: /^[\w.-]{1,30}$/.test(c.versao ?? '') ? c.versao : null, usado: Array.isArray(c.contas) && c.contas.length > 0, economia: !!c.economia, ecoFundo: ecoValido(c.ecoFundo), ecoAntes: Number(c.ecoAntes) > 0 ? Number(c.ecoAntes) : null, ecoJanela: c.ecoJanela && typeof c.ecoJanela === 'object' ? c.ecoJanela : null, liveFixa: !!c.liveFixa, liveJanela: c.liveJanela && typeof c.liveJanela === 'object' ? c.liveJanela : null, janela: c.janela && typeof c.janela === 'object' ? c.janela : null,
  };
}

/** Dos arquivos da extensao, so o que roda na pagina do jogo: scripts do mundo da pagina e o CSS. */
function lerHunt(arquivos) {
  const m = JSON.parse(arquivos['manifest.json']);
  if (!/hunt/i.test(m.name ?? '')) throw new Error('o arquivo não é a /hunt');
  const js = [], css = [];
  for (const c of m.content_scripts ?? []) {
    if (!(c.matches ?? []).some((x) => x.includes('pokeidle.io'))) continue;
    for (const f of c.css ?? []) css.push(arquivos[f] ?? '');
    if (c.world === 'MAIN') for (const f of c.js ?? []) { if (arquivos[f] == null) throw new Error(`falta ${f}`); js.push({ nome: f, codigo: arquivos[f] }); }
  }
  if (!js.length) throw new Error('a extensão não tem scripts para o jogo');
  return { versao: String(m.version), js, css };
}

const doJogo = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'pokeidle.io'; } catch { return false; } };
// Paginas de entrar na conta que o jogo abre; o resto dos links vai para o navegador normal.
const deLogin = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && ['accounts.google.com', 'discord.com', 'www.discord.com', 'id.twitch.tv', 'id.kick.com', 'kick.com'].includes(x.hostname); } catch { return false; } };

// So canais com nome valido, e so nos dois sites.
const urlLive = (site, canal) => (/^[a-z0-9_-]{2,40}$/i.test(canal ?? '') ? { twitch: `https://www.twitch.tv/${canal}`, kick: `https://kick.com/${canal}` }[site] ?? null : null);
const deLive = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(twitch\.tv|kick\.com)$/.test(x.hostname); } catch { return false; } };

/** Onde abrir a janela da live: onde ela estava, se ainda cabe num monitor; senao no segundo monitor; senao no canto. */
function janelaDaLive(guardada, telas, principal) {
  const g = guardada, ok = g && [g.x, g.y, g.width, g.height].every(Number.isFinite);
  if (ok && telas.some((t) => g.x + 80 < t.x + t.width && g.x + g.width - 80 > t.x && g.y >= t.y - 10 && g.y + 60 < t.y + t.height)) return { x: g.x, y: g.y, width: Math.max(420, g.width), height: Math.max(320, g.height) };
  const outra = telas.find((t) => t.x !== principal.x || t.y !== principal.y), t = outra ?? principal;
  const width = Math.min(1100, t.width - 80), height = Math.min(720, t.height - 80);
  return outra ? { x: t.x + 40, y: t.y + 40, width, height } : { x: t.x + t.width - Math.min(640, width) - 24, y: t.y + t.height - Math.min(460, height) - 24, width: Math.min(640, width), height: Math.min(460, height) };
}

/** A live aberta saiu da lista de canais no ar? Devolve tambem a proxima, do mesmo site se der. */
function situacaoDaLive(live, listas) {
  if (!live || !listas.length) return null;
  const todos = new Map();
  for (const l of listas) for (const [site, x] of Object.entries(l ?? {})) for (const k of x?.canais ?? []) todos.set(`${site}|${k.canal}`, { site, canal: k.canal, nome: k.nome, gente: k.gente });
  if (todos.has(`${live.site}|${live.canal}`)) return { noAr: true, proxima: null };
  const v = [...todos.values()].sort((a, b) => (b.site === live.site) - (a.site === live.site) || b.gente - a.gente);
  return { noAr: false, proxima: v[0] ?? null };
}

const NOME_BONUS = { xp: 'XP', captura: 'captura', shiny: 'shiny' };
/**
 * Os avisos de bonus de uma conta: um quando faltam 10 min, outro quando acaba. `ja` guarda o que foi avisado.
 * So avisa de site vinculado e com canal no ar, porque sem isso nao ha o que resgatar.
 */
function avisosDeBonus(lives, ja, agora) {
  const saida = [];
  for (const [site, x] of Object.entries(lives ?? {})) {
    if (!x?.vinculado) continue;
    for (const [tipo, ate] of Object.entries(x.bonus ?? {})) {
      if (!(ate > 0) || !NOME_BONUS[tipo]) continue;
      const falta = ate - agora, quando = falta <= 0 ? 'fim' : falta <= 600000 ? 'perto' : null;
      const chave = `${site}|${tipo}|${ate}|${quando}`;
      if (!quando || ja.has(chave) || falta < -3600000) continue;
      ja.add(chave);
      if (!x.canais?.length) continue;
      const nomeSite = site === 'kick' ? 'Kick' : 'Twitch';
      saida.push(quando === 'fim' ? `O bônus de ${NOME_BONUS[tipo]} da ${nomeSite} acabou. Abra a live e resgate de novo.` : `O bônus de ${NOME_BONUS[tipo]} da ${nomeSite} acaba em ${Math.max(1, Math.round(falta / 60000))} min. Resgate na live para emendar.`);
    }
  }
  return saida;
}

module.exports = { GUIAS, marcarPlacar, placarShiny, BONUS, situacaoDoBonus, somarMercado, anotarShiny, textoShiny, janelaDaLive, situacaoDaLive, urlLive, deLive, avisosDeBonus, MAX, AVATARES, layout, sanear, nova, lerHunt, doJogo, deLogin };
