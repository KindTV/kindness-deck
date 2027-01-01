// Roda na pagina do jogo e so LE: pede a extensao "/hunt for PokeIdle", se estiver ligada, a previsao de cada hunt
// para o pokemon em campo, e entrega um resumo ao painel. Nao manda nada ao jogo.
(() => {
  if (window.top !== window || window.__cerebroPonte) return;
  Object.defineProperty(window, '__cerebroPonte', { value: true });
  let calmo = false; // no modo economia do deck: refaz a previsao a cada 10 min e le a cada 15 s
  let previa = null, erro = null, feitoEm = 0, deQuem = '', ocupado = false;
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  /** O XP/h do treinador numa linha; sem ele, o do pokemon (no jogo os dois rendem o mesmo por abate). */
  function xpDe(l) {
    const k = Object.keys(l).find((x) => /^xp(do)?_?tr(einador|ainer)?_?(h|porhora)$/i.test(x));
    return num(k ? l[k] : 0) || num(l.xpPokemonH);
  }
  // Contra quais tipos cada tipo de ataque e forte (x2), fraco (x0,5) ou nulo.
  const F = { NORMAL: '', FIRE: 'GRASS ICE BUG STEEL', WATER: 'FIRE GROUND ROCK', GRASS: 'WATER GROUND ROCK', ELECTRIC: 'WATER FLYING', ICE: 'GRASS GROUND FLYING DRAGON', FIGHTING: 'NORMAL ICE ROCK DARK STEEL', POISON: 'GRASS FAIRY', GROUND: 'FIRE ELECTRIC POISON ROCK STEEL', FLYING: 'GRASS FIGHTING BUG', PSYCHIC: 'FIGHTING POISON', BUG: 'GRASS PSYCHIC DARK', ROCK: 'FIRE ICE FLYING BUG', GHOST: 'PSYCHIC GHOST', DRAGON: 'DRAGON', DARK: 'PSYCHIC GHOST', STEEL: 'ICE ROCK FAIRY', FAIRY: 'FIGHTING DRAGON DARK' };
  const f = { NORMAL: 'ROCK STEEL', FIRE: 'FIRE WATER ROCK DRAGON', WATER: 'WATER GRASS DRAGON', GRASS: 'FIRE GRASS POISON FLYING BUG DRAGON STEEL', ELECTRIC: 'ELECTRIC GRASS DRAGON', ICE: 'FIRE WATER ICE STEEL', FIGHTING: 'POISON FLYING PSYCHIC BUG FAIRY', POISON: 'POISON GROUND ROCK GHOST', GROUND: 'GRASS BUG', FLYING: 'ELECTRIC ROCK STEEL', PSYCHIC: 'PSYCHIC STEEL', BUG: 'FIRE FIGHTING POISON FLYING GHOST STEEL FAIRY', ROCK: 'FIGHTING GROUND STEEL', GHOST: 'DARK', DRAGON: 'STEEL', DARK: 'FIGHTING DARK FAIRY', STEEL: 'FIRE WATER ELECTRIC STEEL', FAIRY: 'FIRE POISON STEEL' };
  const N = { NORMAL: 'GHOST', ELECTRIC: 'GROUND', FIGHTING: 'GHOST', POISON: 'STEEL', GROUND: 'FLYING', PSYCHIC: 'DARK', GHOST: 'NORMAL', DRAGON: 'FAIRY' };
  const tem = (t, k, d) => (t[k] ?? '').split(' ').includes(d);
  const efeito = (a, ds) => ds.reduce((m, d) => m * (tem(N, a, d) ? 0 : tem(F, a, d) ? 2 : tem(f, a, d) ? 0.5 : 1), 1);
  const tiposDe = (x) => [x?.type1, x?.type2].filter(Boolean).map((t) => String(t).toUpperCase()).filter((t) => t in F);

  /** Quanto o tipo ajuda numa hunt: o melhor golpe do seu pokemon dividido pelo pior golpe do selvagem. */
  function tipoAjuda(l, meus, especies) {
    const es = (l.hunt?.especies ?? []).map((e) => ({ t: tiposDe(especies?.get?.(Number(e.pokeId))), p: num(e.pontos) || 1 })).filter((e) => e.t.length);
    if (!meus.length || !es.length) return { nota: 1, perigo: 1 };
    const total = es.reduce((s, e) => s + e.p, 0);
    const bato = es.reduce((s, e) => s + e.p * Math.max(...meus.map((t) => efeito(t, e.t))), 0) / total;
    const perigo = es.reduce((s, e) => s + e.p * Math.max(...e.t.map((t) => efeito(t, meus))), 0) / total;
    return { nota: bato / Math.max(0.25, perigo), perigo };
  }

  /** Das Outlands que rendem quase igual (ate 5% da melhor), a de tipo mais favoravel vem primeiro. */
  function escolherOutland(ls, meus, especies) {
    const topo = Math.max(0, ...ls.map((l) => num(l.kph)));
    return ls.filter((l) => num(l.kph) > 0 && num(l.kph) >= topo * 0.95).map((l) => ({ l, ...tipoAjuda(l, meus, especies) }))
      .sort((a, b) => b.nota - a.nota || num(b.l.kph) - num(a.l.kph));
  }
  // Shinies vistos por especie, da Pokedex da propria conta. O nome sai do catalogo que a /hunt ja carregou.
  let catalogo = null;
  function dex(eu) {
    if (!eu?.pokedex || typeof eu.pokedex !== 'object') return null;
    return Object.entries(eu.pokedex).filter(([, d]) => num(d?.sv) > 0 || num(d?.sc) > 0).map(([id, d]) => ({ id, sv: num(d.sv), sc: num(d.sc), tipos: tiposDe(catalogo?.get?.(Number(id))), nome: String(catalogo?.get?.(Number(id))?.name ?? catalogo?.get?.(Number(id))?.nome ?? '') }));
  }
  /** Total de shinies vistos e capturados na conta toda, somando a Pokedex. */
  const totalShiny = (eu) => (eu?.pokedex && typeof eu.pokedex === 'object' ? Object.values(eu.pokedex).reduce((t, d) => ({ v: t.v + num(d?.sv), c: t.c + num(d?.sc), k: t.k + num(d?.c) }), { v: 0, c: 0, k: 0 }) : null);
  // A nota de uma captura, pela regua do proprio jogo (os modulos publicos que a pagina ja usa).
  // O Bestiario: a lista de especies e os degraus saem do modulo do jogo; os abates, da Pokedex da conta.
  let hunts = null, best = null, listaBest = null, deHunts = null, buscandoBest = false;
  const abatesDe = (eu, e) => num(eu.pokedex?.[e.chave]?.k) + (e.pokeId !== e.chave ? num(eu.pokedex?.[e.pokeId]?.k) : 0);
  const nomeDe = (id) => String(catalogo?.get?.(Number(id))?.name ?? catalogo?.get?.(Number(id))?.nome ?? '');
  async function prepararBestiario() {
    if (best === null && !buscandoBest && hunts) { buscandoBest = true; try { best = await import('/shared/bestiario.mjs'); } catch { best = false; } buscandoBest = false; }
    if (best && hunts && deHunts !== hunts) { deHunts = hunts; try { const l = [...(hunts.values?.() ?? hunts)]; listaBest = best.especiesDoBestiario(l, (id) => catalogo?.get?.(Number(id))); } catch { listaBest = null; } }
  }
  /** As especies da hunt de agora, com os abates; `parte` e quanto do que aparece la e dela. */
  function bestiarioAqui(eu) {
    if (!listaBest?.length || !eu?.huntSlug) return null;
    const h = [...(hunts.values?.() ?? hunts)].find((x) => x?.slug === eu.huntSlug), es = h?.especies ?? [], total = es.reduce((s, e) => s + (num(e.pontos) || 1), 0) || 1;
    return { fora: h?.area === 'outland', especies: es.map((x) => { const e = listaBest.find((y) => y.pokeId === Number(x.pokeId)); return e && { id: e.pokeId, nome: nomeDe(e.pokeId), k: abatesDe(eu, e), tipos: e.tipos, parte: (num(x.pontos) || 1) / total }; }).filter(Boolean).sort((a, b) => b.parte - a.parte).slice(0, 6) };
  }
  let bestEm = 0;
  /** A lista inteira e grande: vai a cada 30 s. */
  function bestiarioTodo(eu) {
    if (!listaBest?.length || !eu?.pokedex || Date.now() - bestEm < 30000) return null;
    bestEm = Date.now();
    return { nick: String(eu.nick), degraus: (best.BESTIARIO_DEGRAUS ?? []).map((d) => ({ abates: d.abates, bp: d.bp })), lista: listaBest.map((e) => ({ id: e.pokeId, nome: nomeDe(e.pokeId), k: abatesDe(eu, e), tipos: e.tipos, nivel: num(e.nivel) })) };
  }
  let regua = null, preparando = false;
  async function prepararRegua() {
    if (regua !== null || preparando || !catalogo?.size) return;
    preparando = true;
    try {
      const [N, L] = await Promise.all([import('/shared/nota-pokemon.mjs'), import('/shared/linhagem-nota.mjs')]);
      const m = new Map([...catalogo].map(([k, v]) => [Number(k), { ...v }])); // copia: nada muda no que o jogo usa
      if (![...m.values()].some((e) => e.notaAncestrais)) L.anotarLinhagemDaNota([...m.values()], (id) => m.get(Number(id)));
      regua = { N, m, nomes: new Map([...m.values()].map((e) => [e.name, e])) };
    } catch { regua = false; }
    preparando = false;
  }
  /** Nota, faixa, potencia, qualidade e tipos dos shinies do historico de capturas. */
  function fichas(nick) {
    if (!regua) return [];
    let caps = []; try { caps = JSON.parse(localStorage.getItem(`capturas-hist:${String(nick).toLowerCase()}`) ?? '[]'); } catch { }
    return (Array.isArray(caps) ? caps : []).filter((c) => c?.shiny && num(c.em) > 0).slice(0, 40).map((c) => {
      const e = regua.m.get(Number(c.speciesId)) ?? regua.nomes.get(c.nome);
      let nota = null; try { if (e && num(e.baseHp) > 0 && c.ivs) nota = regua.N.notaDePokemon(c, e); } catch { }
      return { em: num(c.em), nome: String(c.nome ?? ''), nota, faixa: nota == null ? '' : String(regua.N.faixaDaNota(nota)), pot: num(c.potencia), q: num(c.quality), pk: num(e?.pokeId ?? c.speciesId), look: num(c.lookShiny), tipos: tiposDe(e) };
    });
  }
  /** Os tipos do que se esta cacando, do mais comum na hunt para o menos. */
  function tiposDaHunt(l, especies) {
    const soma = {};
    for (const e of l?.hunt?.especies ?? []) tiposDe(especies?.get?.(Number(e.pokeId))).forEach((t, i) => { soma[t] = (soma[t] ?? 0) + (num(e.pontos) || 1) * (i ? 0.5 : 1); });
    const v = Object.entries(soma).sort((a, b) => b[1] - a[1]);
    return v.filter(([, p]) => p >= v[0][1] * 0.4).slice(0, 2).map(([t]) => t);
  }
  const area = (l) => l.hunt?.area ?? l.area ?? '';

  /** Os canais oficiais no ar e ate quando vale cada bonus, como o painel do proprio jogo mostra. */
  function site(x, campo) {
    if (!x) return null;
    const bonus = {};
    for (const k of ['xp', 'captura', 'shiny']) bonus[k] = num(x.bonus?.[k]);
    return { vinculado: !!x.vinculado, pct: num(x.pct), bonus,
      canais: (Array.isArray(x.oficiais) ? x.oficiais : []).filter((o) => o?.aoVivo && o?.ativo && o[campo]).slice(0, 30)
        .map((o) => ({ canal: String(o[campo]), nome: String(o.nome ?? o[campo]), gente: num(o.espectadores) })),
      fora: (Array.isArray(x.oficiais) ? x.oficiais : []).filter((o) => o && !(o.aoVivo && o.ativo) && o[campo]).slice(0, 60).map((o) => ({ canal: String(o[campo]), nome: String(o.nome ?? o[campo]) })) };
  }

  function estado(eu) {
    if (!eu?.nick) return null;
    const ev = eu.evento;
    return {
      nick: String(eu.nick), nivel: num(eu.level), xp: num(eu.xp), gemas: num(eu.orbs), slug: eu.huntSlug ?? null,
      tier: num(eu.outlandTier), fora: !!(eu.noCentro || eu.safari?.dentro || eu.torre || eu.boss?.arena || eu.mistico || eu.casa?.dentro),
      auto: !!eu.huntAuto?.on,
      lives: { twitch: site(eu.twitch, 'login'), kick: site(eu.kick, 'slug') },
      evento: ev && num(ev.terminaEm) > Date.now()
        ? { mult: 1 + num(ev.xpTreinadorPct) / 100, farm: 1 + num(ev.farmPct) / 100, fim: num(ev.terminaEm) } : null,
    };
  }

  async function prever(P, eu, pk) {
    const jogo = await P.carregarJogo();
    const ctx = P.calculo.contexto(jogo, pk);
    catalogo = ctx?.especies ?? catalogo; hunts = ctx?.huntsDoJogo ?? ctx?.hunts ?? hunts;
    const r = P.engine.analisar(pk, ctx, { ...P.calculo.opcoes(), ordem: 'xp', soLiberadas: true });
    const todas = (r?.linhas ?? []).filter((l) => l?.slug);
    const boas = todas.filter((l) => l.liberada !== false && !l.inviavel);
    const curta = (l) => l && { slug: l.slug, nome: String(l.nome ?? l.slug), xpH: xpDe(l), abatesH: num(l.kph) };
    const eu1 = ctx?.especies?.get?.(Number(pk?.speciesId)), meus = tiposDe(pk?.type1 ? pk : eu1);
    const outs = escolherOutland(boas.filter((l) => area(l) === 'outland'), meus, ctx?.especies);
    const aqui = todas.find((l) => l.slug === eu.huntSlug);
    return {
      pokemon: String(pk?.nome ?? ''), tipos: meus,
      // O inicial libera o Ao2 (cada golpe acerta 2) com 150 mil abates dele. Com AoE, de TM, ja mata em area.
      inicial: pk?.starter && pk.abatesInicial != null ? { abates: num(pk.abatesInicial), aoe: !!(pk.tmAoe ?? pk.tm_aoe) } : null,
      hunts: boas.filter((l) => area(l) !== 'outland').sort((a, b) => xpDe(b) - xpDe(a)).slice(0, 12).map(curta),
      outland: outs[0] ? { ...curta(outs[0].l), iguais: outs.slice(1, 3).filter((o) => o.perigo < 2).map((o) => String(o.l.nome ?? o.l.slug)) } : null,
      aqui: aqui ? { ...curta(aqui), outland: area(aqui) === 'outland', tipos: tiposDaHunt(aqui, ctx?.especies) } : null,
    };
  }

  async function ciclo() {
    const P = window.__pokeidleHunt;
    let eu = null, pk = null;
    try { if (P?.calculo?.pronto?.()) { eu = P.calculo.eu(); pk = P.calculo.pkAtivo(); } } catch { }
    if (eu && pk && !ocupado) {
      const chave = [eu.nick, pk.id, eu.huntSlug, eu.evento?.terminaEm].join('|');
      if (chave !== deQuem || Date.now() - feitoEm > (calmo ? 600000 : 120000)) {
        ocupado = true;
        try { previa = await prever(P, eu, pk); erro = null; } catch (e) { previa = null; erro = String(e?.message ?? e).slice(0, 120); }
        deQuem = chave; feitoEm = Date.now(); ocupado = false;
      }
    }
    let est = null;
    let sv = null, tot = null, fs = [];
    prepararRegua(); prepararBestiario();
    let bAqui = null, bTodo = null; try { if (eu) { bAqui = bestiarioAqui(eu); bTodo = bestiarioTodo(eu); } } catch { }
    try { if (eu?.nick) fs = fichas(eu.nick); } catch { }
    try { est = estado(eu); sv = dex(eu); tot = totalShiny(eu); } catch { }
    window.postMessage({ tipo: 'cerebro:ponte', tem: !!P, estado: est, previa: est ? previa : null, erro, dex: sv, shinyTotal: tot, fichas: fs, bestiario: bAqui, bestiarioTodo: bTodo }, location.origin);
  }
  let relogio = 0;
  const marcar = (ms) => { clearInterval(relogio); relogio = setInterval(ciclo, ms); };
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.tipo !== 'cerebro:calmo' || calmo === !!e.data.on) return;
    calmo = !!e.data.on;
    marcar(calmo ? 15000 : 5000);
  });
  marcar(5000);
  setTimeout(ciclo, 1500);
})();
