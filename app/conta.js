// Gerado por montar.js. Nao edite aqui.
const { ipcRenderer, webFrame } = require('electron');
if (window.top === window && ipcRenderer.sendSync) {
  const h = ipcRenderer.sendSync('conta:scripts');
  for (const s of h.js) webFrame.executeJavaScript('try {\n' + s.codigo + '\n} catch (e) { console.error("/hunt", ' + JSON.stringify(s.nome) + ', e); }').catch(() => {});
  for (const c of h.css) { try { webFrame.insertCSS(c); } catch {} }
  globalThis.__cerebroDeck = { resumo: (r) => ipcRenderer.send('conta:resumo', JSON.parse(JSON.stringify(r))), aviso: (a) => ipcRenderer.send('conta:aviso', a), shiny: (x) => ipcRenderer.send('conta:shiny', x), mercado: (x) => ipcRenderer.send('conta:mercado', x), feira: (x) => ipcRenderer.send('conta:feira', x), bestiario: (x) => ipcRenderer.send('conta:bestiario', x), precos: h.mercado ?? {}, reabrir: !!h.reabrir, novata: h.indicar ? (x) => ipcRenderer.send('conta:novata', x) : null };
  ipcRenderer.on('conta:mercado', (_e, x) => { globalThis.__cerebroDeck.precos = x ?? {}; });
  ipcRenderer.on('conta:ajuste', (_e, k, v) => globalThis.__cerebroDeck.receber?.(k, v));
  let eco = !!h.eco;
  ipcRenderer.on('conta:calmo', (_e, on) => { eco = !!on; globalThis.__cerebroDeck.calmo?.(eco); });
  const iniciar = () => {
    if (!location.pathname.startsWith('/app')) return;
    const module = undefined; // o Cerebro usa isto para saber que nao esta no Node
    webFrame.executeJavaScript("// Roda na pagina do jogo e so LE: pede a extensao \"/hunt for PokeIdle\", se estiver ligada, a previsao de cada hunt\n// para o pokemon em campo, e entrega um resumo ao painel. Nao manda nada ao jogo.\n(() => {\n  if (window.top !== window || window.__cerebroPonte) return;\n  Object.defineProperty(window, '__cerebroPonte', { value: true });\n  let calmo = false; // no modo economia do deck: refaz a previsao a cada 10 min e le a cada 15 s\n  let previa = null, erro = null, feitoEm = 0, deQuem = '', ocupado = false;\n  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);\n\n  /** O XP/h do treinador numa linha; sem ele, o do pokemon (no jogo os dois rendem o mesmo por abate). */\n  function xpDe(l) {\n    const k = Object.keys(l).find((x) => /^xp(do)?_?tr(einador|ainer)?_?(h|porhora)$/i.test(x));\n    return num(k ? l[k] : 0) || num(l.xpPokemonH);\n  }\n  // Contra quais tipos cada tipo de ataque e forte (x2), fraco (x0,5) ou nulo.\n  const F = { NORMAL: '', FIRE: 'GRASS ICE BUG STEEL', WATER: 'FIRE GROUND ROCK', GRASS: 'WATER GROUND ROCK', ELECTRIC: 'WATER FLYING', ICE: 'GRASS GROUND FLYING DRAGON', FIGHTING: 'NORMAL ICE ROCK DARK STEEL', POISON: 'GRASS FAIRY', GROUND: 'FIRE ELECTRIC POISON ROCK STEEL', FLYING: 'GRASS FIGHTING BUG', PSYCHIC: 'FIGHTING POISON', BUG: 'GRASS PSYCHIC DARK', ROCK: 'FIRE ICE FLYING BUG', GHOST: 'PSYCHIC GHOST', DRAGON: 'DRAGON', DARK: 'PSYCHIC GHOST', STEEL: 'ICE ROCK FAIRY', FAIRY: 'FIGHTING DRAGON DARK' };\n  const f = { NORMAL: 'ROCK STEEL', FIRE: 'FIRE WATER ROCK DRAGON', WATER: 'WATER GRASS DRAGON', GRASS: 'FIRE GRASS POISON FLYING BUG DRAGON STEEL', ELECTRIC: 'ELECTRIC GRASS DRAGON', ICE: 'FIRE WATER ICE STEEL', FIGHTING: 'POISON FLYING PSYCHIC BUG FAIRY', POISON: 'POISON GROUND ROCK GHOST', GROUND: 'GRASS BUG', FLYING: 'ELECTRIC ROCK STEEL', PSYCHIC: 'PSYCHIC STEEL', BUG: 'FIRE FIGHTING POISON FLYING GHOST STEEL FAIRY', ROCK: 'FIGHTING GROUND STEEL', GHOST: 'DARK', DRAGON: 'STEEL', DARK: 'FIGHTING DARK FAIRY', STEEL: 'FIRE WATER ELECTRIC STEEL', FAIRY: 'FIRE POISON STEEL' };\n  const N = { NORMAL: 'GHOST', ELECTRIC: 'GROUND', FIGHTING: 'GHOST', POISON: 'STEEL', GROUND: 'FLYING', PSYCHIC: 'DARK', GHOST: 'NORMAL', DRAGON: 'FAIRY' };\n  const tem = (t, k, d) => (t[k] ?? '').split(' ').includes(d);\n  const efeito = (a, ds) => ds.reduce((m, d) => m * (tem(N, a, d) ? 0 : tem(F, a, d) ? 2 : tem(f, a, d) ? 0.5 : 1), 1);\n  const tiposDe = (x) => [x?.type1, x?.type2].filter(Boolean).map((t) => String(t).toUpperCase()).filter((t) => t in F);\n\n  /** Quanto o tipo ajuda numa hunt: o melhor golpe do seu pokemon dividido pelo pior golpe do selvagem. */\n  function tipoAjuda(l, meus, especies) {\n    const es = (l.hunt?.especies ?? []).map((e) => ({ t: tiposDe(especies?.get?.(Number(e.pokeId))), p: num(e.pontos) || 1 })).filter((e) => e.t.length);\n    if (!meus.length || !es.length) return { nota: 1, perigo: 1 };\n    const total = es.reduce((s, e) => s + e.p, 0);\n    const bato = es.reduce((s, e) => s + e.p * Math.max(...meus.map((t) => efeito(t, e.t))), 0) / total;\n    const perigo = es.reduce((s, e) => s + e.p * Math.max(...e.t.map((t) => efeito(t, meus))), 0) / total;\n    return { nota: bato / Math.max(0.25, perigo), perigo };\n  }\n\n  /** Das Outlands que rendem quase igual (ate 5% da melhor), a de tipo mais favoravel vem primeiro. */\n  function escolherOutland(ls, meus, especies) {\n    const topo = Math.max(0, ...ls.map((l) => num(l.kph)));\n    return ls.filter((l) => num(l.kph) > 0 && num(l.kph) >= topo * 0.95).map((l) => ({ l, ...tipoAjuda(l, meus, especies) }))\n      .sort((a, b) => b.nota - a.nota || num(b.l.kph) - num(a.l.kph));\n  }\n  // Shinies vistos por especie, da Pokedex da propria conta. O nome sai do catalogo que a /hunt ja carregou.\n  let catalogo = null;\n  function dex(eu) {\n    if (!eu?.pokedex || typeof eu.pokedex !== 'object') return null;\n    return Object.entries(eu.pokedex).filter(([, d]) => num(d?.sv) > 0 || num(d?.sc) > 0).map(([id, d]) => ({ id, sv: num(d.sv), sc: num(d.sc), tipos: tiposDe(catalogo?.get?.(Number(id))), nome: String(catalogo?.get?.(Number(id))?.name ?? catalogo?.get?.(Number(id))?.nome ?? '') }));\n  }\n  /** Total de shinies vistos e capturados na conta toda, somando a Pokedex. */\n  const totalShiny = (eu) => (eu?.pokedex && typeof eu.pokedex === 'object' ? Object.values(eu.pokedex).reduce((t, d) => ({ v: t.v + num(d?.sv), c: t.c + num(d?.sc), k: t.k + num(d?.c) }), { v: 0, c: 0, k: 0 }) : null);\n  // A nota de uma captura, pela regua do proprio jogo (os modulos publicos que a pagina ja usa).\n  // O Bestiario: a lista de especies e os degraus saem do modulo do jogo; os abates, da Pokedex da conta.\n  let hunts = null, best = null, listaBest = null, deHunts = null, buscandoBest = false;\n  const abatesDe = (eu, e) => num(eu.pokedex?.[e.chave]?.k) + (e.pokeId !== e.chave ? num(eu.pokedex?.[e.pokeId]?.k) : 0);\n  const nomeDe = (id) => String(catalogo?.get?.(Number(id))?.name ?? catalogo?.get?.(Number(id))?.nome ?? '');\n  async function prepararBestiario() {\n    if (best === null && !buscandoBest && hunts) { buscandoBest = true; try { best = await import('/shared/bestiario.mjs'); } catch { best = false; } buscandoBest = false; }\n    if (best && hunts && deHunts !== hunts) { deHunts = hunts; try { const l = [...(hunts.values?.() ?? hunts)]; listaBest = best.especiesDoBestiario(l, (id) => catalogo?.get?.(Number(id))); } catch { listaBest = null; } }\n  }\n  /** As especies da hunt de agora, com os abates; `parte` e quanto do que aparece la e dela. */\n  function bestiarioAqui(eu) {\n    if (!listaBest?.length || !eu?.huntSlug) return null;\n    const h = [...(hunts.values?.() ?? hunts)].find((x) => x?.slug === eu.huntSlug), es = h?.especies ?? [], total = es.reduce((s, e) => s + (num(e.pontos) || 1), 0) || 1;\n    return { fora: h?.area === 'outland', especies: es.map((x) => { const e = listaBest.find((y) => y.pokeId === Number(x.pokeId)); return e && { id: e.pokeId, nome: nomeDe(e.pokeId), k: abatesDe(eu, e), tipos: e.tipos, parte: (num(x.pontos) || 1) / total }; }).filter(Boolean).sort((a, b) => b.parte - a.parte).slice(0, 6) };\n  }\n  let bestEm = 0;\n  /** A lista inteira e grande: vai a cada 30 s. */\n  function bestiarioTodo(eu) {\n    if (!listaBest?.length || !eu?.pokedex || Date.now() - bestEm < 30000) return null;\n    bestEm = Date.now();\n    return { nick: String(eu.nick), degraus: (best.BESTIARIO_DEGRAUS ?? []).map((d) => ({ abates: d.abates, bp: d.bp })), lista: listaBest.map((e) => ({ id: e.pokeId, nome: nomeDe(e.pokeId), k: abatesDe(eu, e), tipos: e.tipos, nivel: num(e.nivel) })) };\n  }\n  let regua = null, preparando = false;\n  async function prepararRegua() {\n    if (regua !== null || preparando || !catalogo?.size) return;\n    preparando = true;\n    try {\n      const [N, L] = await Promise.all([import('/shared/nota-pokemon.mjs'), import('/shared/linhagem-nota.mjs')]);\n      const m = new Map([...catalogo].map(([k, v]) => [Number(k), { ...v }])); // copia: nada muda no que o jogo usa\n      if (![...m.values()].some((e) => e.notaAncestrais)) L.anotarLinhagemDaNota([...m.values()], (id) => m.get(Number(id)));\n      regua = { N, m, nomes: new Map([...m.values()].map((e) => [e.name, e])) };\n    } catch { regua = false; }\n    preparando = false;\n  }\n  /** Nota, faixa, potencia, qualidade e tipos dos shinies do historico de capturas. */\n  function fichas(nick) {\n    if (!regua) return [];\n    let caps = []; try { caps = JSON.parse(localStorage.getItem(`capturas-hist:${String(nick).toLowerCase()}`) ?? '[]'); } catch { }\n    return (Array.isArray(caps) ? caps : []).filter((c) => c?.shiny && num(c.em) > 0).slice(0, 40).map((c) => {\n      const e = regua.m.get(Number(c.speciesId)) ?? regua.nomes.get(c.nome);\n      let nota = null; try { if (e && num(e.baseHp) > 0 && c.ivs) nota = regua.N.notaDePokemon(c, e); } catch { }\n      return { em: num(c.em), nome: String(c.nome ?? ''), nota, faixa: nota == null ? '' : String(regua.N.faixaDaNota(nota)), pot: num(c.potencia), q: num(c.quality), pk: num(e?.pokeId ?? c.speciesId), look: num(c.lookShiny), tipos: tiposDe(e) };\n    });\n  }\n  /** Os tipos do que se esta cacando, do mais comum na hunt para o menos. */\n  function tiposDaHunt(l, especies) {\n    const soma = {};\n    for (const e of l?.hunt?.especies ?? []) tiposDe(especies?.get?.(Number(e.pokeId))).forEach((t, i) => { soma[t] = (soma[t] ?? 0) + (num(e.pontos) || 1) * (i ? 0.5 : 1); });\n    const v = Object.entries(soma).sort((a, b) => b[1] - a[1]);\n    return v.filter(([, p]) => p >= v[0][1] * 0.4).slice(0, 2).map(([t]) => t);\n  }\n  const area = (l) => l.hunt?.area ?? l.area ?? '';\n\n  /** Os canais oficiais no ar e ate quando vale cada bonus, como o painel do proprio jogo mostra. */\n  function site(x, campo) {\n    if (!x) return null;\n    const bonus = {};\n    for (const k of ['xp', 'captura', 'shiny']) bonus[k] = num(x.bonus?.[k]);\n    return { vinculado: !!x.vinculado, pct: num(x.pct), bonus,\n      canais: (Array.isArray(x.oficiais) ? x.oficiais : []).filter((o) => o?.aoVivo && o?.ativo && o[campo]).slice(0, 30)\n        .map((o) => ({ canal: String(o[campo]), nome: String(o.nome ?? o[campo]), gente: num(o.espectadores) })),\n      fora: (Array.isArray(x.oficiais) ? x.oficiais : []).filter((o) => o && !(o.aoVivo && o.ativo) && o[campo]).slice(0, 60).map((o) => ({ canal: String(o[campo]), nome: String(o.nome ?? o[campo]) })) };\n  }\n\n  function estado(eu) {\n    if (!eu?.nick) return null;\n    const ev = eu.evento;\n    return {\n      nick: String(eu.nick), nivel: num(eu.level), xp: num(eu.xp), gemas: num(eu.orbs), slug: eu.huntSlug ?? null,\n      tier: num(eu.outlandTier), fora: !!(eu.noCentro || eu.safari?.dentro || eu.torre || eu.boss?.arena || eu.mistico || eu.casa?.dentro),\n      auto: !!eu.huntAuto?.on,\n      lives: { twitch: site(eu.twitch, 'login'), kick: site(eu.kick, 'slug') },\n      evento: ev && num(ev.terminaEm) > Date.now()\n        ? { mult: 1 + num(ev.xpTreinadorPct) / 100, farm: 1 + num(ev.farmPct) / 100, fim: num(ev.terminaEm) } : null,\n    };\n  }\n\n  async function prever(P, eu, pk) {\n    const jogo = await P.carregarJogo();\n    const ctx = P.calculo.contexto(jogo, pk);\n    catalogo = ctx?.especies ?? catalogo; hunts = ctx?.huntsDoJogo ?? ctx?.hunts ?? hunts;\n    const r = P.engine.analisar(pk, ctx, { ...P.calculo.opcoes(), ordem: 'xp', soLiberadas: true });\n    const todas = (r?.linhas ?? []).filter((l) => l?.slug);\n    const boas = todas.filter((l) => l.liberada !== false && !l.inviavel);\n    const curta = (l) => l && { slug: l.slug, nome: String(l.nome ?? l.slug), xpH: xpDe(l), abatesH: num(l.kph) };\n    const eu1 = ctx?.especies?.get?.(Number(pk?.speciesId)), meus = tiposDe(pk?.type1 ? pk : eu1);\n    const outs = escolherOutland(boas.filter((l) => area(l) === 'outland'), meus, ctx?.especies);\n    const aqui = todas.find((l) => l.slug === eu.huntSlug);\n    return {\n      pokemon: String(pk?.nome ?? ''), tipos: meus,\n      // O inicial libera o Ao2 (cada golpe acerta 2) com 150 mil abates dele. Com AoE, de TM, ja mata em area.\n      inicial: pk?.starter && pk.abatesInicial != null ? { abates: num(pk.abatesInicial), aoe: !!(pk.tmAoe ?? pk.tm_aoe) } : null,\n      hunts: boas.filter((l) => area(l) !== 'outland').sort((a, b) => xpDe(b) - xpDe(a)).slice(0, 12).map(curta),\n      outland: outs[0] ? { ...curta(outs[0].l), iguais: outs.slice(1, 3).filter((o) => o.perigo < 2).map((o) => String(o.l.nome ?? o.l.slug)) } : null,\n      aqui: aqui ? { ...curta(aqui), outland: area(aqui) === 'outland', tipos: tiposDaHunt(aqui, ctx?.especies) } : null,\n    };\n  }\n\n  async function ciclo() {\n    const P = window.__pokeidleHunt;\n    let eu = null, pk = null;\n    try { if (P?.calculo?.pronto?.()) { eu = P.calculo.eu(); pk = P.calculo.pkAtivo(); } } catch { }\n    if (eu && pk && !ocupado) {\n      const chave = [eu.nick, pk.id, eu.huntSlug, eu.evento?.terminaEm].join('|');\n      if (chave !== deQuem || Date.now() - feitoEm > (calmo ? 600000 : 120000)) {\n        ocupado = true;\n        try { previa = await prever(P, eu, pk); erro = null; } catch (e) { previa = null; erro = String(e?.message ?? e).slice(0, 120); }\n        deQuem = chave; feitoEm = Date.now(); ocupado = false;\n      }\n    }\n    let est = null;\n    let sv = null, tot = null, fs = [];\n    prepararRegua(); prepararBestiario();\n    let bAqui = null, bTodo = null; try { if (eu) { bAqui = bestiarioAqui(eu); bTodo = bestiarioTodo(eu); } } catch { }\n    try { if (eu?.nick) fs = fichas(eu.nick); } catch { }\n    try { est = estado(eu); sv = dex(eu); tot = totalShiny(eu); } catch { }\n    window.postMessage({ tipo: 'cerebro:ponte', tem: !!P, estado: est, previa: est ? previa : null, erro, dex: sv, shinyTotal: tot, fichas: fs, bestiario: bAqui, bestiarioTodo: bTodo }, location.origin);\n  }\n  let relogio = 0;\n  const marcar = (ms) => { clearInterval(relogio); relogio = setInterval(ciclo, ms); };\n  window.addEventListener('message', (e) => {\n    if (e.source !== window || e.data?.tipo !== 'cerebro:calmo' || calmo === !!e.data.on) return;\n    calmo = !!e.data.on;\n    marcar(calmo ? 15000 : 5000);\n  });\n  marcar(5000);\n  setTimeout(ciclo, 1500);\n})();\n").catch(() => {});
// O calculo, sem tela: escada das Outlands, curva de XP e a decisao UPAR x DROPAR.
(function (raiz) {
  // Escada publicada pelo jogo (shared/outland-tiers.mjs), lida em 31/12/2026: [nivel do treinador, multiplicador].
  const ESCADA = [
    [150, 1], [500, 1.1], [750, 1.15], [1000, 1.25], [1250, 1.3], [1500, 1.5], [1800, 1.65], [2000, 1.85],
    [2250, 2], [2500, 2.15], [3000, 2.3], [3250, 2.45], [3500, 2.6], [4000, 2.75], [5000, 3], [6000, 3.25],
    [7000, 3.5], [8000, 3.75], [10000, 4], [11000, 4.25], [12000, 4.5], [14000, 5], [15000, 5.25], [17000, 6],
    [19000, 6.5], [21000, 7], [24000, 7.5], [28000, 8], [32000, 8.5], [36000, 9], [38000, 9.5], [40000, 10],
    [41000, 10.5], [43000, 11], [45000, 12], [48000, 13], [52000, 14], [58000, 16], [60000, 17], [65000, 20],
  ].map(([nivel, mult], i) => ({ n: i + 1, nivel, mult }));

  // Mesma curva do jogo (shared/boost-atrasados.mjs).
  const xpTotal = (L) => (L <= 1 ? 0 : Math.round((50 / 3) * (L ** 3 - 6 * L ** 2 + 17 * L - 12)));

  const degrauDoNivel = (nivel) => {
    let d = null;
    for (const x of ESCADA) if (nivel >= x.nivel) d = x;
    return d;
  };
  const degrauDoXp = (xp) => {
    let d = null;
    for (const x of ESCADA) if (xp >= xpTotal(x.nivel)) d = x;
    return d;
  };

  // Chance por abate na Outland 1 (x1).
  const CHANCE = { token: 1 / 10000, chave: 1 / 250000, shiny: 1 / 250000, bike: 1 / 250000, osso: 1 / 250000 };
  // Precos em Gemas citados num guia de jogador em dez/2026. O usuario ajusta no painel.
  const PRECOS = { token: 7, chave: 180, shiny: 80, bike: 125, osso: 11 };
  const COMISSAO = 0.15;
  const USD_GEMA = 0.009;

  /** Gemas liquidas esperadas por abate com multiplicador 1. */
  const gemasPorAbate = (precos = PRECOS) =>
    Object.keys(CHANCE).reduce((s, k) => s + CHANCE[k] * (Number(precos[k]) || 0), 0) * (1 - COMISSAO);

  const SEM_EVENTO = { mult: 1, farm: 1, horas: 0 };

  /** Horas para ganhar `dx` de XP a partir da hora `t0`, com o evento multiplicando o XP ate acabar. */
  function horasPara(dx, base, t0, ev) {
    if (dx <= 0) return 0;
    if (!(base > 0)) return Infinity;
    const sobra = Math.max(0, ev.horas - t0), rapido = base * ev.mult;
    return dx <= sobra * rapido ? dx / rapido : sobra + (dx - sobra * rapido) / base;
  }

  /**
   * Gemas dropando da hora `t0` ate `fim`, comecando com `xp`. A Outland tambem da XP, entao a conta pode abrir
   * degraus no caminho; e o evento muda o XP e o farm enquanto dura.
   */
  function gemasDropando(xp, t0, fim, abatesH, xpH, porAbate, ev = SEM_EVENTO) {
    let gemas = 0, t = t0, x = xp;
    for (let i = 0; i < 200 && t < fim - 1e-9; i++) {
      const d = degrauDoXp(x), prox = ESCADA[d ? d.n : 0];
      const noEvento = t < ev.horas - 1e-9;
      const xpAgora = xpH * (noEvento ? ev.mult : 1);
      const ate = prox && xpAgora > 0 ? Math.max(0, xpTotal(prox.nivel) - x) / xpAgora : Infinity;
      const passo = Math.min(fim - t, ate, noEvento ? ev.horas - t : Infinity);
      gemas += passo * abatesH * porAbate * (d ? d.mult : 0) * (noEvento ? ev.farm : 1);
      t += passo;
      x = passo === ate ? xpTotal(prox.nivel) : x + passo * xpAgora;
    }
    return gemas;
  }

  /**
   * Compara "dropar ja" com "upar ate cada degrau e so entao dropar", no mesmo prazo, e devolve o melhor.
   * `xpHuntH` e `xpOutH` sao SEM o evento. Upando nao conta drop nenhum: e o pior caso para quem upa.
   */
  function decidir({ nivel, xp, xpHuntH, xpOutH, abatesOutH, dias = 30, precos = PRECOS, margem = 0.03, evento = SEM_EVENTO, fazendo = null }) {
    const atual = degrauDoNivel(nivel);
    const prox = ESCADA[atual ? atual.n : 0] ?? null;
    const faltaXp = prox ? Math.max(0, xpTotal(prox.nivel) - xp) : 0;
    const base = { atual, prox, faltaXp, horasProx: prox && xpHuntH > 0 ? horasPara(faltaXp, xpHuntH, 0, evento) : null };
    if (!atual) return { ...base, acao: 'UPAR', alvo: ESCADA[0], motivo: 'A Outland abre no nível 150.' };
    if (!(xpHuntH > 0) || !(abatesOutH > 0) || !(xpOutH >= 0)) {
      const falta = [];
      if (!(xpHuntH > 0)) falta.push('a melhor hunt de XP');
      if (!(abatesOutH > 0)) falta.push('a Outland');
      return { ...base, acao: 'MEDIR', falta, motivo: `Falta medir ${falta.join(' e ')}.` };
    }
    const H = dias * 24;
    const porAbate = gemasPorAbate(precos);
    const ja = gemasDropando(xp, 0, H, abatesOutH, xpOutH, porAbate, evento);
    let melhor = { gemas: -1, alvo: null, horas: 0 };
    for (const d of ESCADA) {
      if (d.nivel <= nivel) continue;
      const horas = horasPara(xpTotal(d.nivel) - xp, xpHuntH, 0, evento);
      if (horas >= H) break;
      const gemas = gemasDropando(xpTotal(d.nivel), horas, H, abatesOutH, xpOutH, porAbate, evento);
      if (gemas > melhor.gemas) melhor = { gemas, alvo: d, horas };
    }
    const gemasDia = abatesOutH * 24 * porAbate * atual.mult * (evento.horas > 0 ? evento.farm : 1);
    const r = { ...base, dias, gemasDia, gemasJa: ja, gemasMelhor: Math.max(ja, melhor.gemas) };
    const ganho = ja > 0 && melhor.alvo ? melhor.gemas / ja - 1 : 0;
    // Quase empate nao vale uma troca: quem ja esta upando ou dropando so muda por uma diferenca clara.
    const corte = fazendo === 'hunt' ? -0.02 : fazendo === 'outland' ? 0.05 : margem;
    if (melhor.alvo && ganho > corte) return { ...r, acao: 'UPAR', alvo: melhor.alvo, horasAlvo: melhor.horas, ganho };
    return { ...r, acao: 'DROPAR', alvo: atual, horasAlvo: 0, ganho };
  }

  // O que a pessoa quer da conta. So o prazo nao basta: refeito todo dia, um prazo fixo nunca chega ao fim e pode
  // mandar dropar para sempre, com o nivel quase parado.
  const PERFIS = { curto: { dias: 7 }, medio: { dias: 30 }, longo: { dias: 180 } };
  const EVENTO_BOM = 1.5;
  const META = 5000; // nivel em que o plano longo comeca a dropar; cada conta pode mudar o seu

  const NIVEL_OUT = 1000; // antes dele o time costuma matar devagar na Outland; cada conta pode mudar o seu
  const ABATES_AO2 = 150000; // shared/habilidades-inicial.mjs

  /**
   * A conta ainda mata devagar na Outland? O calculo de Gemas nao ve isso: ele compara os multiplicadores como se o
   * ritmo de abates nunca fosse melhorar. 'novato': nivel baixo. 'ao2': quem caca e o inicial, ainda sem o Ao2.
   */
  const aindaLento = (nivel, nivelOut, inicial) => (nivel < nivelOut ? 'novato' : inicial && !inicial.aoe && inicial.abates < ABATES_AO2 ? 'ao2' : null);

  /**
   * A decisao pelo perfil. Com evento de XP na tela, todos mandam upar: na Outland o treinador quase nao sobe.
   * Sem ele: curto, o que paga em 7 dias; medio, em 30; `meu`, no prazo digitado; longo, crescer ate o
   * nivel `meta` e so entao dropar (antes dele, so quando o evento e de farm).
   */
  function planejar({ perfil = 'medio', dias = 30, meta = META, nivelOut = NIVEL_OUT, inicial = null, ...x }) {
    const d = decidir({ ...x, dias: PERFIS[perfil]?.dias ?? dias }), ev = x.evento ?? SEM_EVENTO;
    const vivo = ev.horas > (x.fazendo === 'hunt' ? 0 : 0.5), nivelEm = (h, xpH) => nivelDoXp(x.xp + h * xpH);
    const lento = aindaLento(x.nivel, nivelOut, inicial), ate = perfil === 'longo' ? Math.max(meta, nivelOut) : nivelOut;
    const ateNivel = (nv) => ({ acao: 'UPAR', alvo: { ...(degrauDoNivel(nv) ?? ESCADA[0]), nivel: nv }, horasAlvo: x.xpHuntH > 0 ? horasPara(xpTotal(nv) - x.xp, x.xpHuntH, 0, ev) : null });
    const falta = lento === 'ao2' ? { faltaAbates: ABATES_AO2 - inicial.abates } : {};
    if (d.acao === 'MEDIR' && lento) return x.xpHuntH > 0 ? { ...d, ...(lento === 'novato' ? ateNivel(ate) : { acao: 'UPAR', alvo: d.prox ?? d.atual, horasAlvo: d.horasProx }), ...falta, motivo: lento, perfil } : { ...d, falta: ['a melhor hunt de XP'], perfil };
    if (!d.atual) return lento === 'novato' ? { ...d, ...ateNivel(ate), motivo: lento, perfil } : { ...d, perfil };
    if (d.acao === 'MEDIR') return { ...d, perfil };
    const r = { ...d, perfil, nivel30: {
      hunt: nivelEm(720 + Math.min(720, ev.horas) * (ev.mult - 1), x.xpHuntH), outland: nivelEm(720 + Math.min(720, ev.horas) * (ev.mult - 1), x.xpOutH) } };
    if (!d.prox) return r;
    // No longo, o alvo e sempre a meta, e nao o proximo degrau.
    const chegou = x.nivel >= meta, aMeta = perfil === 'longo' && !chegou && ateNivel(meta);
    const subir = (motivo) => (aMeta ? { ...r, ...aMeta, motivo } : d.acao === 'UPAR' ? { ...r, motivo } : { ...r, acao: 'UPAR', alvo: d.prox, horasAlvo: d.horasProx, motivo });
    if (vivo && ev.mult >= EVENTO_BOM && ev.mult >= ev.farm) return { ...subir('evento'), horasEvento: ev.horas, nivelEvento: nivelEm(ev.horas * ev.mult, x.xpHuntH) };
    if (lento === 'novato') return { ...r, ...ateNivel(ate), motivo: lento };
    if (lento) return { ...subir(lento), ...falta };
    if (perfil === 'longo' && chegou) return { ...r, acao: 'DROPAR', alvo: d.atual, horasAlvo: 0, motivo: 'meta' };
    if (perfil === 'longo') return vivo && ev.farm >= EVENTO_BOM && ev.mult < EVENTO_BOM ? { ...r, acao: 'DROPAR', alvo: d.atual, horasAlvo: 0, motivo: 'farm', horasEvento: ev.horas } : subir('crescer');
    return r;
  }

  /** Le a faixa de evento: "EVENTO! +250% XP · +40% farm" e "⏱ 29:20:04" (ou "mm:ss"). */
  function lerEvento(texto, tempo) {
    const p = String(tempo ?? '').match(/\d+/g)?.map(Number) ?? [];
    if (p.length < 2) return null;
    const [h, m, s] = p.length >= 3 ? p : [0, ...p];
    const pct = (re) => Number(re.exec(String(texto ?? ''))?.[1]?.replace(/\D/g, '') ?? 0) || 0;
    return { mult: 1 + pct(/\+\s*([\d.]+)%\s*(?:de\s*)?XP(?!\s*pok)/i) / 100, farm: 1 + pct(/\+\s*([\d.]+)%\s*(?:de\s*)?farm/i) / 100, horas: h + m / 60 + s / 3600 };
  }

  /** O nivel de um XP total (a curva ao contrario). */
  function nivelDoXp(xp) {
    let a = 1, b = 400000;
    while (a < b) { const m = Math.ceil((a + b) / 2); if (xpTotal(m) <= xp) a = m; else b = m - 1; }
    return a;
  }

  /** Le o texto do lugar (#hud-hunt) e o id do pokemon da hunt. Ids 2001-2058 sao as variantes da Outland. */
  function lugar(texto, pokeId) {
    const id = Number(pokeId) || 0;
    const m = /outland\s*(\d+)/i.exec(String(texto ?? ''));
    if (m) return { tipo: 'outland', n: Number(m[1]), nome: String(texto) };
    if (id >= 2001 && id <= 2058) return { tipo: 'outland', n: 1, nome: String(texto) };
    if (id > 0) return { tipo: 'hunt', nome: String(texto).split(' · ')[0] };
    return { tipo: 'fora', nome: String(texto ?? '') };
  }

  /** Mede ritmo por hora com janela movel; so soma enquanto a conta fica no mesmo lugar. */
  class Medidor {
    constructor(janelaMs = 60 * 60000, buracoMs = 150000) {
      this.janela = janelaMs; this.buraco = buracoMs; this.ant = null; this.fatias = [];
    }
    /** `s`: { em, chave, xp, abates } acumulados da sessao do jogo. */
    amostra(s) {
      const a = this.ant;
      this.ant = s;
      if (!a || a.chave !== s.chave) { this.fatias = []; return; }
      const dt = s.em - a.em, dx = s.xp - a.xp, dk = s.abates - a.abates;
      // `liquido`: o XP e o da conta, que cai quando o time desmaia; senao, e um contador e so sobe.
      if (dt <= 0 || dt > this.buraco || (dx < 0 && !s.liquido) || dk < 0) return;
      this.fatias.push({ em: s.em, dt, dx, dk });
      while (this.fatias.length && this.fatias[0].em < s.em - this.janela) this.fatias.shift();
    }
    ritmo() {
      const t = this.fatias.reduce((o, f) => ({ dt: o.dt + f.dt, dx: o.dx + f.dx, dk: o.dk + f.dk }), { dt: 0, dx: 0, dk: 0 });
      const h = t.dt / 3600000;
      return { minutos: t.dt / 60000, xpH: h ? t.dx / h : 0, abatesH: h ? t.dk / h : 0 };
    }
  }

  /**
   * A melhor hunt de XP: a previsao de cada uma, corrigida pelo que ela ja rendeu de verdade (`reais[slug].f`) ou,
   * se nunca foi testada, pela media das testadas. So manda trocar se ganhar mais de `margem` da atual.
   */
  function escolherHunt(hunts, atual, reais = {}, margem = 0.05) {
    const fs = Object.values(reais).map((x) => x.f).sort((a, b) => a - b);
    const geral = fs.length ? fs[Math.floor((fs.length - 1) / 2)] : 1;
    const com = (h) => ({ ...h, xpReal: h.xpH * (reais[h.slug]?.f ?? geral), testada: !!reais[h.slug] });
    const lista = (hunts ?? []).map(com).sort((a, b) => b.xpReal - a.xpReal);
    if (!lista.length) return { lista, melhor: null, aqui: null, ganho: 0 };
    const aqui = atual ? com(atual) : null;
    const ganho = aqui?.xpReal > 0 ? lista[0].xpReal / aqui.xpReal - 1 : Infinity;
    return { lista, aqui, melhor: aqui && ganho <= margem ? aqui : lista[0], ganho };
  }

  const api = { escolherHunt, ESCADA, CHANCE, PRECOS, COMISSAO, USD_GEMA, xpTotal, degrauDoNivel, gemasPorAbate, gemasDropando, horasPara, lerEvento, nivelDoXp, SEM_EVENTO, PERFIS, META, NIVEL_OUT, ABATES_AO2, planejar, decidir, lugar, Medidor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.CerebroCore = api;
})(globalThis);

// Conta nova com a indicacao do canal. So age quando a pessoa esta criando a conta: abriu a aba "Criar conta" do jogo, ou esta
// escolhendo o nick depois de entrar pelo Google ou Discord. Login de conta que ja existe nunca passa por aqui.
// O painel do deck avisa. Indicacao de outra pessoa, se ja houver, fica como esta.
(function () {
  const D = globalThis.__cerebroDeck; if (!D || !(D.novata || D.reabrir)) return;
  const ve = (s) => { const x = document.querySelector(s); return !!x && x.getClientRects().length > 0; };
  const tem = () => { try { return localStorage.getItem('pokeidle_ref'); } catch { return 'sem acesso'; } };
  let pedi = false;
  const novata = (onde) => { if (!D.novata || pedi || tem()) return; pedi = true; D.novata(onde); };
  document.addEventListener('click', (e) => { if (e.isTrusted && e.target?.closest?.('.login-aba[data-aba="criar"]')) novata('criar'); }, true);
  let voltas = 0;
  const t = setInterval(() => {
    // Depois de abrir pelo link, a pagina volta na aba "Entrar": devolve a pessoa para a que ela tinha escolhido.
    if (D.reabrir && ve('#login-abas')) { const b = document.querySelector('.login-aba[data-aba="criar"]'); D.reabrir = false; if (b && !b.classList.contains('on')) b.click(); }
    if (ve('#nick-novo')) novata('nick');
    if (++voltas > 2400) clearInterval(t);
  }, 500);
})();

// Duas leituras, sem mandar nada ao jogo: os shinies da conta e os precos que o Mercado mostra na tela.
(function (raiz) {
  const ITENS = { token: 70000, chave: 70011, shiny: 70012, bike: 70013, osso: 70018 }; // ids do proprio jogo

  /**
   * Junta as tres pistas do jogo num acontecimento por shiny: a Pokedex da conta (visto, com nome), o contador da
   * sessao (bola jogada num shiny) e o historico de capturas (pego, com nome, nivel e qualidade).
   */
  class Shinies {
    constructor() { this.nick = null; }
    /** s: { vistos } da sessao; caps: historico de capturas; dex: [{ nome, sv }] ou null. Devolve os novos. */
    passo(nick, s, caps, dex, agora) {
      const novos = [], pegos = (caps ?? []).filter((c) => c?.shiny && Number(c.em) > 0);
      if (nick !== this.nick) { Object.assign(this, { nick, vistos: s?.vistos ?? null, desde: agora, ja: new Set(pegos.map((c) => `${c.id}|${c.em}`)), dex: null, ultimo: 0 }); }
      const visto = (nome, mais) => {
        // As pistas chegam com segundos de diferenca: dentro de 45 s e o mesmo shiny.
        if (agora - this.ultimo < 45000) { if (nome && !this.comNome) { this.comNome = true; novos.push({ tipo: 'nome', nome, ...mais }); } return; }
        this.ultimo = agora; this.comNome = !!nome; novos.push({ tipo: 'apareceu', nome, ...mais });
      };
      if (dex) {
        const m = new Map(dex.map((d) => [d.id, d]));
        if (this.dex) for (const [id, d] of m) if (d.sv > (this.dex.get(id)?.sv ?? 0)) visto(d.nome, d.tipos ? { tipos: d.tipos, pk: Number(id) || 0 } : {});
        this.dex = m;
      }
      if (s) { if (this.vistos != null && s.vistos > this.vistos) visto(''); this.vistos = s.vistos; }
      for (const c of pegos) {
        const k = `${c.id}|${c.em}`;
        if (this.ja.has(k)) continue;
        this.ja.add(k);
        if (Number(c.em) < this.desde - 60000) continue;
        this.ultimo = agora; this.comNome = true;
        novos.push({ tipo: 'capturado', nome: String(c.nome ?? ''), nivel: Number(c.level) || 0, q: Number(c.quality) || 0 });
      }
      return novos;
    }
  }

  /** "1.234" e "7,5" do jeito que o jogo escreve. Em "7,125", que serve aos dois, vale o mais perto do preco conhecido. */
  function lerPreco(txt, perto) {
    const t = String(txt ?? '').replace(/[^\d.,]/g, '');
    if (!/\d/.test(t)) return null;
    const milhar = Number(t.replace(/[.,]/g, '')), i = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
    const dec = i < 0 ? milhar : Number(`${t.slice(0, i).replace(/[.,]/g, '')}.${t.slice(i + 1)}`);
    let v = i >= 0 && t.length - i - 1 !== 3 ? dec : milhar;
    if (i >= 0 && t.length - i - 1 === 3 && perto > 0) v = Math.abs(Math.log(dec / perto)) < Math.abs(Math.log(milhar / perto)) ? dec : milhar;
    return Number.isFinite(v) && v > 0 ? v : null;
  }

  /** Le o Mercado quando a pessoa o abre: o menor anuncio em Gemas e, no item aberto, a media vendida em 7 dias. */
  function lerMercado(doc, conhecidos) {
    const r = {};
    if (!doc.querySelector('.cmi-tabela')) return r;
    const painel = doc.querySelector('.cmi-painel');
    for (const [k, id] of Object.entries(ITENS)) {
      const anuncio = lerPreco(doc.querySelector(`.cmi-linha[data-item="${id}"] .cm-preco.orb`)?.textContent, conhecidos[k]);
      let media = null;
      if (painel?.dataset.itemAberto === String(id)) {
        for (const p of painel.querySelectorAll('.cm-preco.orb')) if (!p.closest('.cmv-linha') && /\b7\s*(dias|d[ií]as|days)/i.test(p.parentElement?.textContent ?? '')) media = lerPreco(p.textContent, conhecidos[k]);
      }
      if (anuncio || media) r[k] = { ...(anuncio ? { anuncio } : {}), ...(media ? { media } : {}) };
    }
    return r;
  }

  const SEMANA = 7 * 86400000;
  /** O preco que vale: a media vendida ou o menor anuncio, o que for menor; passa de 7 dias, sai. */
  function precoDe(m, agora) {
    const v = [m?.media, m?.anuncio].filter((x) => x && agora - x.em < SEMANA && x.v > 0);
    return v.length ? v.reduce((a, b) => (b.v < a.v ? b : a)) : null;
  }
  /** Ordem: o que a pessoa digitou, o que o Mercado mostrou, o padrao do guia. */
  function precosDe(meus, mercado, padrao, agora = Date.now()) {
    const precos = {}, fonte = {};
    for (const k of Object.keys(padrao)) {
      const m = precoDe(mercado?.[k], agora);
      if (meus?.[k] > 0) { precos[k] = meus[k]; fonte[k] = { de: 'meu' }; } else if (m) { precos[k] = m.v; fonte[k] = { de: 'mercado', em: m.em }; } else { precos[k] = padrao[k]; fonte[k] = { de: 'padrao' }; }
    }
    return { precos, fonte };
  }
  const api = { ITENS, Shinies, lerPreco, lerMercado, precosDe };
  if (typeof module !== 'undefined' && module?.exports) module.exports = api; else raiz.CerebroAchados = api;
})(globalThis);

// Revenda: le a vitrine de itens que a pessoa abriu no Mercado e faz as contas da taxa. Nao pede nada ao jogo,
// nao compra e nao anuncia. Regras de pokeidle.io/terms, secao 13, e da Pokepedia, "Mercado da Comunidade".
(function (raiz) {
  const H = 3600000, TAXA = 0.15, DIARIA = 100000;
  const FAIXAS = [[500, 0.13], [5000, 0.10], [Infinity, 0.075]]; // pokemon em Gemas: cada pedaco paga a sua faixa
  const num = (t) => { const m = /\d[\d.,\u00a0\u202f ]*/.exec(String(t ?? '')); if (!m) return null; const s = m[0].replace(/[\s\u00a0\u202f]/g, '').replace(/[.,]$/, ''), d = /[.,](\d{1,2})$/.exec(s); const v = d ? Number(`${s.slice(0, -d[0].length).replace(/[.,]/g, '')}.${d[1]}`) : Number(s.replace(/[.,]/g, '')); return Number.isFinite(v) ? v : null; };
  /** Pedra de evolucao comprada fica presa a conta: nao serve para revenda. Fragmento de pedra nao e pedra. */
  const presa = (nome, cat = '') => /^(pedra de evolu|evolution stone|piedra de evolu)/i.test(cat) || (/\b(stone|pedra|piedra)\b/i.test(nome) && !/frag/i.test(nome));
  const taxaDe = (total, moeda, tipo = 'item') => {
    const t = Math.floor(total); if (!(t > 0)) return 0;
    if (moeda === 'gold' || tipo !== 'pokemon') return Math.min(t, Math.ceil(t * TAXA - 1e-9));
    let piso = 0, s = 0; for (const [ate, p] of FAIXAS) { const teto = Math.min(t, ate); if (teto <= piso) break; s += (teto - piso) * p; piso = teto; }
    return Math.min(t, Math.ceil(s - 1e-9));
  };
  const liquido = (total, moeda, tipo) => Math.max(0, Math.floor(total) - taxaDe(total, moeda, tipo));

  /** A tabela de itens (menor preco nas duas moedas) e, se houver um item aberto, a media vendida e a fila de anuncios. */
  function ler(doc) {
    if (!doc.querySelector('.cmi-tabela')) return null;
    const itens = {}; let aberto = null;
    for (const b of doc.querySelectorAll('.cmi-linha[data-item]')) {
      const [gold, orb] = [...b.querySelectorAll('.cmi-precos .cmi-de')].map((x) => num(x.querySelector('.cm-preco')?.getAttribute('title') ?? x.querySelector('.cm-preco')?.textContent));
      const conta = b.querySelector('.cmi-nome i')?.textContent?.match(/\d[\d.,]*/g) ?? [];
      itens[b.dataset.item] = { nome: b.querySelector('.cmi-nome b')?.textContent?.trim() ?? '', gold: gold ?? null, orb: orb ?? null, un: num(conta[1]) ?? 0 };
    }
    const p = doc.querySelector('.cmi-painel'), id = p?.dataset.itemAberto || doc.querySelector('.cmi-linha.on')?.dataset.item, moeda = p?.querySelector('.cmp-switch')?.dataset.moeda;
    if (p && id && (moeda === 'gold' || moeda === 'orb')) {
      const m = p.querySelector('.cmp-media'), mv = m?.querySelector('.cm-preco'), ofertas = [...p.querySelectorAll('.cmv-linha:not(.cmv-cx)')].slice(0, 60).map((l) => ({ p: num(l.querySelector('.cm-preco')?.getAttribute('title') ?? l.querySelector('.cm-preco')?.textContent), q: num(l.querySelector('.cmv-qtd')?.textContent), meu: l.classList.contains('meu') })).filter((o) => o.p > 0 && o.q > 0);
      let un = null; if (m) { const c = m.cloneNode(true); c.querySelectorAll('.cm-preco').forEach((e) => e.remove()); const ns = (c.textContent.match(/\d[\d.,]*/g) ?? []).map(num); un = mv ? ns.at(-1) ?? null : 0; }
      if (ofertas.length || mv) aberto = { id, moeda, cat: p.querySelector('.cmp-tit i')?.textContent?.trim() ?? '', media: num(mv?.getAttribute('title') ?? mv?.textContent), un, ofertas };
    }
    return { itens, aberto };
  }

  const chave = (id, m) => `${id}|${m}`, fresco = (em, agora, h = 24) => agora - em < h * H;
  /** Por quanto da para contar em vender: o menor anuncio, ou a media vendida se ela for menor. */
  const vende = (menor, ab) => (menor > 0 ? (ab?.media > 0 ? Math.min(menor, ab.media) : menor) : 0);
  /**
   * Trocar de moeda usando um item no meio. Em Coins -> Gemas, `taxa` e quantos Coins custa cada Gema que sobra;
   * em Gemas -> Coins, quantos Coins sobram para cada Gema gasta. A conta usa um lote de 20, porque a taxa arredonda para cima.
   */
  function trocas(f, agora) {
    const ida = [], volta = [];
    for (const [id, x] of Object.entries(f.itens ?? {})) {
      if (!(x.gold > 0 && x.orb > 0) || !fresco(x.em, agora)) continue;
      const g = f.abertos?.[chave(id, 'gold')], o = f.abertos?.[chave(id, 'orb')]; if (presa(x.nome, g?.cat ?? o?.cat)) continue;
      const gem = liquido(vende(x.orb, o) * 20, 'orb') / 20, coin = liquido(vende(x.gold, g) * 20, 'gold') / 20, mais = { id, nome: x.nome, em: x.em };
      if (gem > 0) ida.push({ ...mais, taxa: x.gold / gem, compra: x.gold, venda: vende(x.orb, o), dia: o?.un != null ? o.un / 7 : null });
      if (coin > 0) volta.push({ ...mais, taxa: coin / x.orb, compra: x.orb, venda: vende(x.gold, g), dia: g?.un != null ? g.un / 7 : null });
    }
    ida.sort((a, b) => a.taxa - b.taxa); volta.sort((a, b) => b.taxa - a.taxa);
    const a = ida[0], b = volta.find((v) => v.id !== a?.id);
    return { ida, volta, volteio: a && b ? { ida: a, volta: b, ganho: b.taxa / a.taxa - 1 } : null };
  }
  /** Comprar os anuncios baratos de um item e anunciar logo abaixo do proximo. Nao passa do que o item vende num dia. */
  function degrau(ab) {
    const os = (ab?.ofertas ?? []).filter((o) => !o.meu).sort((a, b) => a.p - b.p); if (os.length < 2) return null;
    const teto = ab.un != null ? Math.max(1, Math.round(ab.un / 7)) : 50; let q = 0, custo = 0, melhor = null;
    for (let i = 0; i < os.length - 1; i++) {
      const cabe = Math.min(os[i].q, teto - q); if (cabe <= 0) break;
      q += cabe; custo += cabe * os[i].p; if (os[i + 1].p <= os[i].p) continue;
      const preco = Math.min(os[i + 1].p - 1, ab.media > 0 ? Math.floor(ab.media) : Infinity); if (!(preco > 0)) continue;
      const sobra = liquido(preco * q, ab.moeda) - custo, r = { q, custo, preco, sobra, ganho: sobra / custo };
      if (!melhor || r.sobra > melhor.sobra) melhor = r;
      if (cabe < os[i].q) break;
    }
    return melhor;
  }
  function degraus(f, agora) {
    return Object.entries(f.abertos ?? {}).filter(([, a]) => fresco(a.em, agora)).map(([k, a]) => { const id = k.split('|')[0], x = f.itens?.[id]; return { id, moeda: a.moeda, nome: x?.nome ?? '', em: a.em, dia: a.un != null ? a.un / 7 : null, presa: presa(x?.nome ?? '', a.cat), ...(degrau(a) ?? { sobra: null }) }; }).sort((a, b) => (b.ganho ?? -9) - (a.ganho ?? -9));
  }
  /** Quanto sobra numa revenda, e o menor preco que empata. `dias`: diaria de pokemon, em Coins. */
  function conta({ compra, venda, moeda, tipo, dias = 1 }) {
    const diaria = tipo === 'pokemon' ? DIARIA * Math.max(1, Math.round(dias)) : 0, custo = compra + (moeda === 'gold' ? diaria : 0);
    let empate = null;
    if (custo > 0) { let a = Math.floor(custo), b = Math.ceil(custo * 1.5) + 10; while (a < b) { const m = Math.floor((a + b) / 2); if (liquido(m, moeda, tipo) >= custo) b = m; else a = m + 1; } empate = a; }
    const recebe = venda > 0 ? liquido(venda, moeda, tipo) : null;
    return { custo, diaria, empate, recebe, taxa: venda > 0 ? taxaDe(venda, moeda, tipo) : null, sobra: recebe == null || !(custo > 0) ? null : recebe - custo, ganho: recebe == null || !(custo > 0) ? null : recebe / custo - 1 };
  }

  const ok = (v) => (Number(v) > 0 && Number(v) < 1e15 ? Number(v) : null);
  const umItem = (x) => ({ nome: String(x?.nome ?? '').slice(0, 50), gold: ok(x?.gold), orb: ok(x?.orb), un: ok(x?.un) ?? 0, em: Number(x?.em) || 0 });
  const umAberto = (a) => ({ moeda: a?.moeda === 'orb' ? 'orb' : 'gold', cat: String(a?.cat ?? '').slice(0, 40), media: ok(a?.media), un: a?.un === 0 ? 0 : ok(a?.un), ofertas: (Array.isArray(a?.ofertas) ? a.ofertas : []).slice(0, 60).map((o) => ({ p: ok(o?.p), q: ok(o?.q), meu: !!o?.meu })).filter((o) => o.p && o.q), em: Number(a?.em) || 0 });
  const poda = (o, n) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1].em - a[1].em).slice(0, n));
  function sanear(f) {
    const itens = {}, abertos = {};
    for (const [k, x] of Object.entries(f?.itens ?? {})) if (/^\d{1,9}$/.test(k) && Number(x?.em) > 0) itens[k] = umItem(x);
    for (const [k, x] of Object.entries(f?.abertos ?? {})) if (/^\d{1,9}\|(gold|orb)$/.test(k) && Number(x?.em) > 0) abertos[k] = umAberto(x);
    return { itens: poda(itens, 200), abertos: poda(abertos, 80) };
  }
  /** Junta uma leitura. O Mercado e um so: vale para as quatro contas. */
  function somar(f, lido, agora) {
    const r = { itens: { ...f?.itens }, abertos: { ...f?.abertos } };
    for (const [k, x] of Object.entries(lido?.itens ?? {})) r.itens[k] = { ...x, em: agora };
    const a = lido?.aberto; if (a) r.abertos[chave(a.id, a.moeda)] = { ...a, em: agora };
    return sanear(r);
  }
  const api = { num, presa, taxaDe, liquido, ler, trocas, degrau, degraus, conta, sanear, somar, DIARIA };
  if (typeof module !== 'undefined' && module?.exports) module.exports = api; else raiz.CerebroMercado = api;
})(globalThis);

// O painel na pagina do jogo. So LE: a tela (#tr-level, #hud-hunt...) e a sessao que o proprio jogo salva no
// navegador. Nao clica, nao manda comando e nao mexe na conexao: os Termos so aceitam consulta vinda de fora.
(() => {
  const C = globalThis.CerebroCore, A = globalThis.CerebroAchados;
  const DECK = globalThis.__cerebroDeck ?? null; // dentro do deck, o resumo vai tambem para a Central
  if (!C || window.top !== window || document.getElementById('cerebro-pokeidle')) return;
  const MIN_MEDIDA = 10; // minutos de medicao ate confiar no numero
  const $ = (id) => document.getElementById(id);
  const n = (v, d = 0) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
  const curto = (v) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(v || 0);
  const tempo = (h) => (h == null ? '–' : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${n(h, 1)} h` : `${n(h / 24, 1)} dias`);

  const med = new C.Medidor();
  let nick = '', salvo = null, ultima = '', candidata = '', vezes = 0;
  const chave = () => `cerebro:${nick.toLowerCase()}`;
  const padrao = () => ({ dias: 30, perfil: null, meus: {}, hunt: null, outland: null, manual: {}, aberto: !DECK });
  const carregar = () => {
    try { salvo = { ...padrao(), ...JSON.parse(localStorage.getItem(chave()) ?? '{}') }; } catch { salvo = padrao(); }
    // Quem ja tinha mudado o prazo na mao continua com ele; os outros comecam no medio.
    if (!(salvo.perfil in C.PERFIS) && salvo.perfil !== 'meu') salvo.perfil = salvo.dias !== 30 ? 'meu' : 'medio';
    // Ate a 0.6 os cinco precos iam juntos: fica so o que a pessoa mudou.
    if (salvo.precos) { for (const k of Object.keys(C.PRECOS)) if (salvo.precos[k] > 0 && salvo.precos[k] !== C.PRECOS[k]) salvo.meus[k] = salvo.precos[k]; delete salvo.precos; }
  };
  const gravar = () => { try { localStorage.setItem(chave(), JSON.stringify(salvo)); } catch { } };

  // O resumo que a ponte.js tira da extensao /hunt: a conta (mesmo no ULTRA) e a previsao para o pokemon em campo.
  let ponte = null;
  window.addEventListener('message', (e) => {
    if (e.source === window && e.data?.tipo === 'cerebro:ponte') { ponte = { ...e.data, em: Date.now() }; if (e.data.bestiarioTodo) DECK?.bestiario?.(e.data.bestiarioTodo); }
  });
  const viva = () => (ponte && Date.now() - ponte.em < 150000 ? ponte : null);

  const precos = () => A.precosDe(salvo?.meus, DECK?.precos, C.PRECOS);
  const ultra = () => document.documentElement.classList.contains('modo-ultra');
  const PRE = 'sessao-hunt:';
  let sessoes = {};
  const lerSessao = (nk) => {
    try {
      const s = JSON.parse(localStorage.getItem(PRE + nk) ?? 'null');
      return s ? { xp: Number(s.xpTreinador) || 0, abates: Number(s.abates) || 0 } : null;
    } catch { return null; }
  };
  /** No ULTRA a tela nao diz o nick: vale a sessao que esta andando (ou a unica que existe). */
  function nickDaSessao() {
    const nks = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(PRE)) nks.push(k.slice(PRE.length)); }
    const antes = sessoes; sessoes = {};
    let andou = null;
    for (const nk of nks) { sessoes[nk] = lerSessao(nk)?.xp ?? 0; if (antes[nk] != null && sessoes[nk] > antes[nk]) andou = nk; }
    return andou ?? (nks.length === 1 ? nks[0] : nick.toLowerCase() || null);
  }
  function lerEvento() {
    const f = $('evento-faixa');
    if (!f || f.classList.contains('hidden')) return null;
    const ev = C.lerEvento($('evento-texto')?.textContent, $('evento-tempo')?.textContent);
    return ev && ev.horas > 0 ? { mult: ev.mult, farm: ev.farm, fim: Date.now() + ev.horas * 3600000 } : null;
  }

  function ler() {
    const est = viva()?.estado;
    if (est && est.nivel > 0) {
      const aqui = ponte.previa?.aqui;
      const tipo = est.fora || !est.slug ? 'fora' : aqui?.outland ? 'outland' : 'hunt';
      // Os ids dos degraus no jogo sao 101, 102...; fora dessa faixa, sao os antigos e vale o degrau do nivel.
      const nOut = est.tier > 100 ? est.tier - 100 : C.degrauDoNivel(est.nivel)?.n ?? 1;
      return {
        nick: est.nick, nivel: est.nivel, xp: est.xp, gemas: est.gemas, evento: est.evento ?? (ultra() ? null : lerEvento()),
        lugar: { tipo, nome: aqui?.nome ?? est.slug ?? '', n: tipo === 'outland' ? nOut : undefined },
        sessao: lerSessao(est.nick.toLowerCase()), auto: est.auto, lives: est.lives, liquido: true,
      };
    }
    if (ultra()) {
      // O jogo para de atualizar nivel e hunt na tela: parte da ultima leitura e soma o XP da sessao.
      const nk = nickDaSessao();
      if (!nk) return null;
      let f = null;
      try { f = JSON.parse(localStorage.getItem(`cerebro:${nk}`) ?? 'null')?.foto ?? null; } catch { }
      const s = lerSessao(nk);
      if (!f || !s || s.xp < f.sessXp) return { nick: f?.nick ?? nk, cego: true };
      const xp = f.xp + (s.xp - f.sessXp);
      return { nick: f.nick, nivel: C.nivelDoXp(xp), xp, gemas: f.gemas, lugar: f.lugar, sessao: s, ultra: true };
    }
    const nk = $('tr-nick')?.textContent?.trim();
    const nivel = Number(String($('tr-level')?.textContent ?? '').replace(/\D/g, ''));
    if (!nk || nk === '—' || !(nivel > 1)) return null;
    const pct = Math.min(100, Math.max(0, parseFloat($('tr-xp-fill')?.style.width) || 0)) / 100;
    const base = C.xpTotal(nivel);
    const chip = $('hud-hunt');
    return {
      nick: nk, nivel, xp: base + pct * (C.xpTotal(nivel + 1) - base),
      gemas: Number(String($('tr-gemas')?.textContent ?? '').replace(/\D/g, '')) || 0,
      lugar: C.lugar(chip?.textContent?.trim(), chip?.dataset.pokeId),
      sessao: lerSessao(nk.toLowerCase()), evento: lerEvento(),
    };
  }

  // ---- tela (shadow DOM: nao mistura estilo com o jogo) ----
  const host = document.createElement('div');
  host.id = 'cerebro-pokeidle';
  host.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483000';
  const raiz = host.attachShadow({ mode: 'open' });
  raiz.innerHTML = `<style>
    *{box-sizing:border-box}
    .cx{width:290px;max-width:calc(100vw - 20px);background:#14181f;color:#e9edf3;border:1px solid #323b49;border-radius:8px;font:13px/1.45 system-ui,sans-serif}
    button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;text-align:left}
    button:focus-visible,input:focus-visible{outline:2px solid #7db7ff;outline-offset:1px}
    .topo{width:100%;display:flex;gap:8px;align-items:center;padding:9px 11px}
    .acao{font-weight:700;padding:1px 8px;border-radius:4px;background:#3a4352;white-space:nowrap}
    .acao.UPAR{background:#1f5fae}.acao.DROPAR{background:#1f7a4a}.acao.MEDIR{background:#76560f}
    .res{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .corpo{padding:0 11px 11px}.corpo[hidden]{display:none}
    p{margin:0 0 8px}.al{color:#ffcf70}
    dl{display:grid;grid-template-columns:1fr auto;gap:3px 10px;margin:0 0 8px}dt{color:#a9b4c4}dd{margin:0;font-variant-numeric:tabular-nums;text-align:right}
    summary{cursor:pointer;color:#a9b4c4}label{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:5px}
    input{width:110px;font:inherit;color:inherit;background:#0d1015;border:1px solid #323b49;border-radius:4px;padding:3px 6px;text-align:right}
    small{color:#a9b4c4;display:block;margin-top:7px}
  </style>
  <section class="cx" aria-label="Cérebro PokeIdle">
    <button class="topo" type="button"><span class="acao">…</span><span class="res">esperando o jogo</span><span class="seta" aria-hidden="true">▾</span></button>
    <div class="corpo"><p class="oque"></p><p class="al" hidden></p><dl></dl>
      <details><summary>Ajustes</summary><div class="aj"></div>
      <small>Em branco, vale a previsão pelo seu pokémon (extensão /hunt) ou o que foi medido. Aceita número inteiro, k, M, B ou T (ex.: 2,5B).</small></details></div>
  </section>`;
  const q = (s) => raiz.querySelector(s);
  // No <html>, e nao no <body>: o modo ULTRA esconde tudo o que esta no body.
  // No deck, quem mostra tudo e a barra lateral: o painel da pagina so calcula.
  if (DECK) host.style.display = 'none';
  const montar = () => document.documentElement.append(host);
  montar();

  const MULT = { '': 1, K: 1e3, M: 1e6, B: 1e9, BI: 1e9, T: 1e12 };
  const lerNumero = (t) => {
    const m = /^\s*([\d.,]+)\s*(k|m|bi?|t)?\s*$/i.exec(t);
    if (!m) return null;
    const suf = (m[2] ?? '').toUpperCase();
    // Com sufixo, ponto e virgula sao decimais; sem, "1.234" e milhar.
    const v = Number(suf ? m[1].replace(',', '.') : m[1].replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(v) && v > 0 ? v * MULT[suf] : null;
  };

  const vivo = (k) => (salvo.manual[k] ? Math.round(salvo.manual[k] * evAgora().mult) : null);

  function campos() {
    const L = [
      ['XP/h na melhor hunt', () => vivo('xpHuntH'), (v) => { salvo.manual.xpHuntH = v && v / evAgora().mult; }],
      ['XP/h na Outland', () => vivo('xpOutH'), (v) => { salvo.manual.xpOutH = v && v / evAgora().mult; }],
      ['Abates/h na Outland', () => salvo.manual.abatesOutH, (v) => { salvo.manual.abatesOutH = v; }],
      ['Prazo (dias)', () => C.PERFIS[salvo.perfil]?.dias ?? salvo.dias, (v) => prazo(v)],
      ...[['token', 'Boss Token'], ['chave', 'Frag. Chave'], ['shiny', 'Frag. Shiny Stone'], ['bike', 'Frag. Bicicleta'], ['osso', 'Osso']]
        .map(([k, nome]) => [`${nome} (Gemas)`, () => salvo.meus[k], (v) => { if (v) salvo.meus[k] = v; else delete salvo.meus[k]; }]),
    ];
    q('.aj').replaceChildren(...L.map(([nome, get, set]) => {
      const l = document.createElement('label'), i = document.createElement('input');
      i.value = get() == null ? '' : String(get()).replace('.', ',');
      i.inputMode = 'text';
      i.addEventListener('change', () => { set(lerNumero(i.value)); gravar(); i.value = get() == null ? '' : String(get()).replace('.', ','); ciclo(); });
      // O jogo tem atalhos de teclado: o que se digita aqui fica aqui.
      for (const ev of ['keydown', 'keyup', 'keypress']) i.addEventListener(ev, (e) => e.stopPropagation());
      l.append(nome, i);
      return l;
    }));
  }
  q('.topo').addEventListener('click', () => { if (!salvo) return; salvo.aberto = !salvo.aberto; gravar(); abrir(); });
  const abrir = () => {
    q('.corpo').hidden = !salvo.aberto;
    q('.topo').setAttribute('aria-expanded', String(salvo.aberto));
    q('.seta').textContent = salvo.aberto ? '▾' : '▸';
  };

  const prazo = (v) => { salvo.dias = Math.min(365, v ?? 30); salvo.perfil = v ? 'meu' : 'medio'; };
  const evAgora = () => {
    const v = salvo?.evento;
    return v && v.fim > Date.now() ? { mult: v.mult, farm: v.farm, horas: (v.fim - Date.now()) / 3600000 } : C.SEM_EVENTO;
  };

  function medir(e) {
    if (!e.sessao || e.lugar.tipo === 'fora') { med.ant = null; med.fatias = []; return; }
    med.amostra({ em: Date.now(), chave: `${e.liquido ? 'conta' : 'sessao'}|${e.nick}|${e.lugar.tipo}|${e.lugar.nome}`, ...e.sessao, ...(e.liquido ? { xp: e.xp, liquido: true } : {}) });
    const r = med.ritmo();
    if (r.minutos < MIN_MEDIDA) return;
    // Guarda o XP/h sem o evento, para nao achar que o bonus dura para sempre.
    const m = { xpH: r.xpH / evAgora().mult, abatesH: r.abatesH, nome: e.lugar.nome, em: Date.now() };
    if (e.lugar.tipo === 'outland') salvo.outland = m;
    else {
      // Fica a melhor hunt das ultimas 24 h; a mesma hunt sempre atualiza o proprio numero.
      const h = salvo.hunt;
      if (!h || h.nome === m.nome || m.xpH > h.xpH || Date.now() - h.em > 86400000) salvo.hunt = m;
    }
    gravar();
  }

  function avisar(e, d, v) {
    const agora = `${d.acao}|${d.alvo?.n ?? ''}|${d.acao === 'UPAR' ? v.slugHunt : ''}`;
    if (d.acao === 'MEDIR') return;
    // So avisa quando a mesma resposta se repete por 6 leituras (~30 s): evita ficar trocando de ideia.
    if (agora !== candidata) { candidata = agora; vezes = 0; }
    if (++vezes < 6 || agora === ultima) return;
    const primeira = !ultima;
    ultima = agora;
    if (primeira) return;
    const aviso = { nick: e.nick, titulo: `${e.nick}: ${d.acao === 'UPAR' && v.trocar ? `troque para ${v.nomeHunt}` : `agora é ${d.acao}`}`, texto: instrucao(e, d, v) };
    if (DECK) return DECK.aviso(aviso);
    try {
      chrome.runtime.sendMessage({ t: 'aviso', nick: e.nick, titulo: `${e.nick}: ${d.acao === 'UPAR' && v.trocar ? `troque para ${v.nomeHunt}` : `agora é ${d.acao}`}`, texto: instrucao(e, d, v) });
    } catch { }
  }

  const instrucao = (e, d, v = {}) => {
    if (d.acao === 'UPAR' && d.motivo === 'evento') return `Aproveite o XP ×${n(v.ev.mult, 2)}: ${e.lugar.tipo === 'hunt' && !v.trocar ? 'fique na' : 'vá para a'} hunt ${v.nomeHunt || 'de XP'} até o evento acabar. Dá para chegar perto do nível ${n(d.nivelEvento)}.`;
    if (d.acao === 'UPAR' && (d.motivo === 'novato' || d.motivo === 'ao2')) return `${e.lugar.tipo === 'hunt' && !v.trocar ? 'Fique na' : 'Vá para a'} hunt ${v.nomeHunt || 'de XP'} ${d.motivo === 'novato' ? `até o nível ${n(d.alvo.nivel)}. Antes do ${n(salvo.nivelOut ?? C.NIVEL_OUT)}, a Outland não compensa: o time ainda mata devagar lá.` : `até o seu inicial liberar o Ao2: faltam ${n(d.faltaAbates)} abates dele. Por enquanto, ele mata devagar na Outland.`}`;
    if (d.acao === 'UPAR') return `Vá para ${v.nomeHunt ? `a hunt ${v.nomeHunt}` : 'a melhor hunt de XP'} até o nível ${n(d.alvo.nivel)} (Outland ${d.alvo.n}, ×${n(d.alvo.mult, 2)}).`;
    if (d.acao === 'DROPAR') return `${e.lugar.tipo === 'outland' && e.lugar.n === d.atual.n ? 'Fique na' : 'Vá para a'} Outland ${d.atual.n} (×${n(d.atual.mult, 2)})${v.nomeOut ? `, em ${v.nomeOut}` : ''}.${v.iguais?.length ? ` ${v.iguais.join(' e ')} ${v.iguais.length > 1 ? 'rendem' : 'rende'} quase igual.` : ''}`;
    return `${viva()?.tem ? '' : 'Ligue a extensão /hunt para eu prever pelo seu pokémon. '}Falta medir ${d.falta.join(' e ')}: deixe a conta ${MIN_MEDIDA} min lá, ou digite o número do Hunt Analyser em Ajustes.`;
  };

  function mostrar(e, d, v) {
    q('.acao').className = `acao ${d.acao}`;
    q('.acao').textContent = d.acao;
    q('.res').textContent = d.acao === 'UPAR' ? `até o nível ${n(d.alvo.nivel)}` : d.acao === 'DROPAR' ? `Outland ${d.atual.n} · ×${n(d.atual.mult, 2)}` : 'faltam números';
    q('.oque').textContent = instrucao(e, d, v);
    let al = '';
    if (e.lugar.tipo === 'outland' && d.atual && e.lugar.n < d.atual.n) al = `Você está na Outland ${e.lugar.n}, mas já pode usar a ${d.atual.n}.`;
    else if (d.acao === 'UPAR' && v.trocar) al = `Troque para ${v.nomeHunt}: ${n(v.hunt.ganho * 100)}% mais XP que ${e.lugar.nome}.${e.auto ? ' A Melhor hunt do jogo está ligada e pode desfazer a troca.' : ''}`;
    else if (d.acao === 'UPAR' && e.lugar.tipo === 'outland') al = 'A conta está na Outland: troque para a hunt de XP.';
    else if (d.acao === 'DROPAR' && e.lugar.tipo === 'hunt') al = 'A conta está numa hunt comum: troque para a Outland.';
    else if (e.lugar.tipo === 'fora') al = 'A conta não está caçando agora.';
    const pa = q('p.al'); pa.hidden = !al; pa.textContent = al;
    const r = med.ritmo();
    const linhas = [['Nível', n(e.nivel)]];
    if (v.ev.horas > 0) linhas.push([`Evento XP ×${n(v.ev.mult, 2)}`, `acaba em ${tempo(v.ev.horas)}`]);
    if (d.prox) linhas.push([`Para o nível ${n(d.prox.nivel)} (×${n(d.prox.mult, 2)})`, d.horasProx == null ? `${curto(d.faltaXp)} XP` : tempo(d.horasProx)]);
    if (d.acao === 'UPAR' && d.horasAlvo) linhas.push(['Até o alvo, upando', tempo(d.horasAlvo)]);
    if (d.acao === 'UPAR' && d.ganho > 0) linhas.push([`Drops a mais em ${n(d.dias)} dias`, `+${n(d.ganho * 100)}%`]);
    if (d.gemasDia) linhas.push(['Dropando hoje (estimado)', `${n(d.gemasDia, 1)} Gemas/dia`], ['', `US$ ${n(d.gemasDia * C.USD_GEMA, 2)}/dia`]);
    linhas.push(['XP/h na hunt', v.xpHuntH ? curto(v.xpHuntH) : '–'], ['Abates/h na Outland', v.abatesOutH ? n(v.abatesOutH) : '–'],
      ['Gemas para sacar', e.gemas >= 1000 ? 'já dá' : `faltam ${n(1000 - e.gemas)}`]);
    if (v.previsto) linhas.push(['Previsto para', v.pokemon || 'pokémon em campo'], [v.real == null ? 'Testando esta hunt' : 'Real aqui × previsto', v.real == null ? `${n(Math.min(v.minutos, MIN_MEDIDA))} de ${MIN_MEDIDA} min` : `${curto(v.real)} × ${curto(v.prevAqui)}`]);
    if (d.acao === 'UPAR' && v.hunt) for (const h of v.hunt.lista.slice(0, 3)) linhas.push([`${h.nome}${h.testada ? ' ✓' : ''}`, `${curto(h.xpReal)} XP/h`]);
    else if (r.minutos < MIN_MEDIDA && e.lugar.tipo !== 'fora') linhas.push(['Medindo aqui', `${n(r.minutos)} de ${MIN_MEDIDA} min`]);
    q('dl').replaceChildren(...linhas.flatMap(([a, b]) => {
      const t = document.createElement('dt'), x = document.createElement('dd');
      t.textContent = a; x.textContent = b;
      return [t, x];
    }));
  }

  /** De onde vem cada numero: o que a pessoa digitou, a previsao da /hunt (acertada pelo real) ou a medicao. */
  function numeros(e) {
    const p = viva()?.previa, mult = evAgora().mult, r = med.ritmo(), aqui = p?.aqui;
    const pronto = r.minutos >= MIN_MEDIDA;
    // Com 10 min de medicao, o ritmo real desta hunt vale mais que a previsao, e fica guardado por 24 h.
    // Ate a 0.5.1 um pico de leitura podia dobrar o rendimento guardado: descarta o que veio de la.
    if (salvo.reaisV !== 2) { salvo.reais = {}; salvo.ajusteOut = null; salvo.reaisV = 2; }
    salvo.reais ??= {};
    for (const [k, x] of Object.entries(salvo.reais)) if (Date.now() - x.em > 86400000 || x.pk !== p?.pokemon && p?.pokemon) delete salvo.reais[k];
    if (pronto && aqui && !e.ultra) {
      const k = aqui.abatesH > 0 && r.abatesH > 0 ? Math.min(2, Math.max(0.2, r.abatesH / aqui.abatesH)) : null;
      if (aqui.outland && k) salvo.ajusteOut = { k, pk: p.pokemon };
      if (!aqui.outland && aqui.xpH > 0) salvo.reais[aqui.slug] = { f: Math.min(1.5, Math.max(0, r.xpH / aqui.xpH)), k, em: Date.now(), pk: p.pokemon };
      gravar();
    }
    // Na Outland vale o que foi medido la; antes disso, a hunt testada em que o time matou melhor.
    const ks = Object.values(salvo.reais).map((x) => x.k).filter(Boolean);
    const f = (salvo.ajusteOut?.pk === p?.pokemon ? salvo.ajusteOut?.k : null) ?? (ks.length ? Math.max(...ks) : 1), m = salvo.manual;
    const h = p?.hunts?.length ? C.escolherHunt(p.hunts, aqui && !aqui.outland ? aqui : null, salvo.reais) : null;
    return {
      xpHuntH: m.xpHuntH ?? (h?.melhor ? h.melhor.xpReal / mult : salvo.hunt?.xpH ?? 0),
      xpOutH: m.xpOutH ?? (p?.outland ? (p.outland.xpH / mult) * f : salvo.outland?.xpH ?? 0),
      abatesOutH: m.abatesOutH ?? (p?.outland ? p.outland.abatesH * f : salvo.outland?.abatesH ?? 0),
      hunt: h, nomeHunt: h?.melhor?.nome ?? '', slugHunt: h?.melhor?.slug ?? '',
      trocar: !!h?.melhor && aqui && !aqui.outland && h.melhor.slug !== aqui.slug, nomeOut: !m.abatesOutH && p?.outland?.nome || '', iguais: !m.abatesOutH && p?.outland?.iguais || [],
      pokemon: p?.pokemon ?? '', previsto: !!(h && p?.outland), minutos: r.minutos,
      real: pronto && aqui && !aqui.outland ? r.xpH : null, prevAqui: aqui?.xpH ?? 0, abatesAqui: pronto && r.abatesH > 0 ? r.abatesH : aqui?.abatesH ?? 0,
    };
  }

  function cego() {
    q('.acao').className = 'acao'; q('.acao').textContent = 'ULTRA';
    q('.res').textContent = 'preciso ver o jogo 1 vez';
    q('.oque').textContent = 'No modo ULTRA o jogo não mostra o nível nem a hunt. Clique em "Voltar ao jogo" por alguns segundos; depois pode ligar o ULTRA de novo.';
    q('p.al').hidden = true; q('dl').replaceChildren();
  }

  function ciclo() {
    if (!host.isConnected) montar();
    const e = ler();
    if (!e) return;
    if (e.nick.toLowerCase() !== nick.toLowerCase()) { nick = e.nick; med.ant = null; med.fatias = []; ultima = candidata = ''; carregar(); campos(); abrir(); }
    if (e.cego) { DECK?.resumo({ nick: e.nick, acao: 'ULTRA', ordem: 'No ULTRA, preciso ver o jogo uma vez para começar.' }); return cego(); }
    if (!e.ultra) {
      salvo.evento = e.evento;
      if (e.sessao) salvo.foto = { nick: e.nick, xp: e.xp, gemas: e.gemas, lugar: e.lugar, sessXp: e.sessao.xp };
      gravar();
    }
    medir(e);
    const v = numeros(e);
    const ev = evAgora();
    v.ev = ev;
    const d = C.planejar({ perfil: salvo.perfil, nivel: e.nivel, xp: e.xp, ...v, dias: salvo.dias, meta: salvo.meta ?? C.META, nivelOut: salvo.nivelOut ?? C.NIVEL_OUT, inicial: viva()?.previa?.inicial ?? null, precos: precos().precos, evento: ev, fazendo: e.lugar.tipo });
    v.xpHuntH *= ev.mult;
    mostrar(e, d, v);
    DECK?.resumo({
      nick: e.nick, nivel: e.nivel, xp: e.xp, gemas: e.gemas, lugar: e.lugar.nome, tipo: e.lugar.tipo, ultra: ultra(), auto: !!e.auto,
      acao: d.acao, ordem: instrucao(e, d, v), alerta: q('p.al').hidden ? '' : q('p.al').textContent,
      perfil: salvo.perfil, motivo: d.motivo ?? null, inicial: viva()?.previa?.inicial ?? null, horasEvento: d.horasEvento ?? null, nivel30: d.nivel30 ?? null, diasPlano: d.dias ?? null,
      alvoNivel: d.alvo?.nivel ?? null, horas: d.acao === 'UPAR' ? d.horasAlvo ?? d.horasProx ?? null : null,
      ganho: d.ganho ?? null, outland: d.atual?.n ?? null, mult: d.atual?.mult ?? null, gemasDia: d.gemasDia ?? null,
      xpPrevisto: v.hunt?.melhor?.xpReal ?? null, xpReal: v.real, minutos: Math.min(MIN_MEDIDA, v.minutos ?? 0),
      evento: v.ev.horas > 0 ? { mult: v.ev.mult, horas: v.ev.horas } : null, temHunt: !!viva()?.tem,
      pokemon: v.pokemon ?? '', shinyTotal: viva()?.shinyTotal ?? null, noite: document.documentElement.classList.contains('night-mode'), tipos: (viva()?.previa?.tipos ?? []).slice(0, 2), huntTipos: e.lugar.tipo === 'fora' ? [] : viva()?.previa?.aqui?.tipos ?? [], xpOutH: v.xpOutH ? v.xpOutH * v.ev.mult : null, abatesOutH: v.abatesOutH || null, prevAqui: v.prevAqui || null, abatesAqui: v.abatesAqui || null, bestiario: viva()?.bestiario ?? null,
      hunts: (v.hunt?.lista ?? []).slice(0, 6).map((h) => ({ nome: h.nome, xp: h.xpReal, testada: h.testada, aqui: h.slug === v.hunt.aqui?.slug })),
      prox: d.prox ? { n: d.prox.n, nivel: d.prox.nivel, mult: d.prox.mult, horas: d.horasProx } : null,
      progresso: d.alvo && d.acao === 'UPAR' ? Math.max(0, Math.min(1, (e.xp - C.xpTotal(d.atual?.nivel ?? 1)) / Math.max(1, C.xpTotal(d.alvo.nivel) - C.xpTotal(d.atual?.nivel ?? 1)))) : null,
      ajustes: { meta: salvo.meta ?? C.META, nivelOut: salvo.nivelOut ?? C.NIVEL_OUT, dias: C.PERFIS[salvo.perfil]?.dias ?? salvo.dias, ...precos(), meus: { ...salvo.meus }, manual: { xpHuntH: vivo('xpHuntH'), xpOutH: vivo('xpOutH'), abatesOutH: salvo.manual.abatesOutH ?? null } },
      lives: e.lives ?? null,
    });
    avisar(e, d, v);
  }
  // Ajustes digitados na barra lateral do deck.
  if (DECK) DECK.receber = (k, v) => {
    if (!salvo) return;
    if (k === 'perfil') { if (!Object.hasOwn(C.PERFIS, v)) return; salvo.perfil = v; gravar(); campos(); return ciclo(); }
    const num = v == null ? null : Number(v);
    if (num != null && !(num > 0)) return;
    if (k === 'meta' || k === 'nivelOut') { if (num) salvo[k] = Math.min(100000, Math.max(150, Math.round(num))); else delete salvo[k]; }
    else if (k === 'dias') prazo(num);
    else if (Object.hasOwn(C.PRECOS, k)) { if (num) salvo.meus[k] = num; else delete salvo.meus[k]; }
    else if (k === 'abatesOutH') salvo.manual.abatesOutH = num ?? undefined;
    else if (k === 'xpHuntH' || k === 'xpOutH') salvo.manual[k] = num ? num / evAgora().mult : undefined;
    gravar(); campos(); ciclo();
  };
  // Shinies e precos: de segundo em segundo (5 s na economia), porque as duas coisas passam rapido.
  const achados = new A.Shinies();
  const lerJson = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
  function espiar() {
    if (!nick || !DECK) return;
    const nk = nick.toLowerCase(), s = lerJson(PRE + nk), caps = lerJson(`capturas-hist:${nk}`);
    for (const x of achados.passo(nk, s ? { vistos: Number(s.shiniesVistos) || 0 } : null, Array.isArray(caps) ? caps : [], viva()?.dex ?? null, Date.now())) DECK.shiny({ ...x, nick, lugar: salvo?.foto?.lugar?.nome ?? '' });
    for (const f of viva()?.fichas ?? []) { const k = `${nk}|${f.em}`; if (fichasDitas.has(k)) continue; fichasDitas.add(k); DECK.shiny({ ...f, tipo: 'ficha' }); }
    const m = A.lerMercado(document, precos().precos), txt = JSON.stringify(m);
    if (txt !== '{}' && (txt !== mercadoDito || Date.now() - mercadoEm > 60000)) { mercadoDito = txt; mercadoEm = Date.now(); DECK.mercado(m); }
    const fe = globalThis.CerebroMercado?.ler(document), ft = fe ? JSON.stringify(fe) : '';
    if (ft && (ft !== feiraDita || Date.now() - feiraEm > 60000)) { feiraDita = ft; feiraEm = Date.now(); DECK.feira(fe); }
  }
  const fichasDitas = new Set();
  let feiraDita = '', feiraEm = 0;
  let mercadoDito = '', mercadoEm = 0;
  ciclo(); espiar();
  let olho = setInterval(espiar, 1000);
  let relogio = setInterval(ciclo, 5000);
  if (DECK) DECK.calmo = (on) => {
    clearInterval(relogio);
    relogio = setInterval(ciclo, on ? 15000 : 5000);
    clearInterval(olho); olho = setInterval(espiar, on ? 5000 : 1000);
    window.postMessage({ tipo: 'cerebro:calmo', on: !!on }, location.origin);
  };
})();

    if (eco) setTimeout(() => globalThis.__cerebroDeck.calmo?.(eco), 30000); // primeiro le tudo no ritmo normal
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
}
