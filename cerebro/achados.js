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
