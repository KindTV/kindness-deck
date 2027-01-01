// As contas do Bestiario: tres degraus por especie; o bonus das especies de um tipo soma. Os degraus vem do proprio jogo.
(function (raiz) {
  const PADRAO = [{ abates: 25000, bp: 5 }, { abates: 50000, bp: 15 }, { abates: 100000, bp: 50 }]; // bp: 50 = 0,50%
  const bpDe = (k, ds = PADRAO) => ds.reduce((b, d) => (k >= d.abates ? d.bp : b), 0);
  /** Onde a especie esta: quantos degraus tem, qual o proximo e quanto falta. */
  function progresso(k, ds = PADRAO) { const prox = ds.find((d) => k < d.abates) ?? null; return { k, tem: ds.filter((d) => k >= d.abates).length, bp: bpDe(k, ds), prox, falta: prox ? prox.abates - k : 0, todo: Math.min(1, k / ds.at(-1).abates) }; }
  /** Por tipo: o bonus de agora, o maximo possivel, quantas especies ja dao bonus e quantas estao completas. */
  function porTipo(lista, ds = PADRAO) {
    const r = {}, max = ds.at(-1).bp;
    for (const e of lista) for (const t of e.tipos) { const x = (r[t] ??= { bp: 0, max: 0, com: 0, cheias: 0, total: 0 }), b = bpDe(e.k, ds); x.bp += b; x.max += max; x.total++; if (b) x.com++; if (b === max) x.cheias++; }
    return r;
  }
  /** As que faltam menos para o proximo degrau, entre as hunts que o nivel da conta ja abre. */
  const perto = (lista, nivel, ds = PADRAO, quantas = 5) => lista.filter((e) => e.k > 0 && e.nivel <= nivel).map((e) => ({ ...e, ...progresso(e.k, ds) })).filter((e) => e.prox).sort((a, b) => a.falta - b.falta).slice(0, quantas);
  const n = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
  function sanear(x, tipos) {
    const ds = (Array.isArray(x?.degraus) ? x.degraus : []).map((d) => ({ abates: n(d?.abates), bp: n(d?.bp) })).filter((d) => d.abates > 0 && d.bp > 0).sort((a, b) => a.abates - b.abates).slice(0, 10);
    const lista = (Array.isArray(x?.lista) ? x.lista : []).slice(0, 1500).map((e) => ({ id: n(e?.id), nome: String(e?.nome ?? '').slice(0, 40), k: n(e?.k), nivel: n(e?.nivel), tipos: (Array.isArray(e?.tipos) ? e.tipos : []).filter((t) => tipos.includes(t)).slice(0, 2) })).filter((e) => e.id && e.nome && e.tipos.length);
    return lista.length ? { degraus: ds.length ? ds : PADRAO, lista } : null;
  }
  const api = { PADRAO, bpDe, progresso, porTipo, perto, sanear };
  if (typeof module !== 'undefined' && module?.exports) module.exports = api; else raiz.CerebroBestiario = api;
})(globalThis);
