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
