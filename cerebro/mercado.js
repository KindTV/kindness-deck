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
