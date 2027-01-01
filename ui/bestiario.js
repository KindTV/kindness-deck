// A aba Bestiario: o pokemon de agora, o bonus de cada tipo e as especies mais perto do proximo degrau.
let bstTipo = null;
const bonusBst = (bp) => `+${(bp / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const desenhos = new Map();
/** O desenho comum do pokemon, pedido a pagina do jogo; ate chegar, o icone do deck. */
function bichinho(pk) {
  const tem = desenhos.get(pk), i = tem?.png ? el('img', { src: tem.png, alt: '', draggable: false }) : ic('bicho-normal'); i.classList.add('figura');
  if (tem?.png || (tem && (tem.pedindo || Date.now() - tem.em < 30000))) { i.dataset.bicho = pk; return i; }
  const p = { pedindo: true, em: Date.now() }; desenhos.set(pk, p); i.dataset.bicho = pk;
  acao('desenho', pk).then((r) => { p.pedindo = false; p.em = Date.now(); if (r?.ok) { p.png = r.png; for (const e of document.querySelectorAll('img[data-bicho]')) if (Number(e.dataset.bicho) === pk) e.src = r.png; } }).catch(() => { p.pedindo = false; });
  return i;
}
const degrausDe = () => s.bestiario?.degraus ?? CerebroBestiario.PADRAO;
/** Barra de 0 ate o ultimo degrau, com um risco em cada um. */
function escada(k, ds) { const max = ds.at(-1).abates, i = el('i'); i.style.width = `${Math.min(100, (k / max) * 100)}%`; return el('div', { className: 'escada', role: 'img', ariaLabel: `${n(k)} de ${n(max)} abates` }, i, ...ds.slice(0, -1).map((d) => { const x = el('s'); x.style.left = `${(d.abates / max) * 100}%`; return x; })); }
/** Uma linha para a aba Hunt. */
function linhaDoBestiario(r) {
  const e = r?.bestiario?.especies?.[0]; if (!e) return null;
  const p = CerebroBestiario.progresso(e.k, degrausDe());
  return ['Bestiário', p.prox ? `${curto(e.k)} de ${curto(p.prox.abates)}` : 'completo', `${e.nome}: ${n(e.k)} abates${p.prox ? `, faltam ${n(p.falta)} para ${bonusBst(p.prox.bp)}` : ''}`];
}
function cacandoAgora(r) {
  const b = r.bestiario, ds = degrausDe(); if (!b) return null;
  if (b.fora) return secao('Caçando agora', el('p', { className: 'fraco', textContent: 'As espécies da Outland ficam fora do Bestiário: o jogo não conta os abates delas aqui. O bônus por tipo vale lá do mesmo jeito.' }));
  if (!b.especies.length) return null;
  return secao('Caçando agora', ...b.especies.slice(0, 4).map((e) => {
    const p = CerebroBestiario.progresso(e.k, ds), h = p.prox && r.abatesAqui > 0 ? p.falta / (r.abatesAqui * e.parte) : null;
    const d = el('div', { className: `bst t-${e.tipos[0]}` }, bichinho(e.id), el('div', {}, el('div', { className: 'linha' }, el('strong', { className: 'cresce', textContent: e.nome }), el('b', { className: 'num', textContent: p.bp ? bonusBst(p.bp) : 'sem bônus' })), escada(e.k, ds),
      el('p', { textContent: p.prox ? `Faltam ${n(p.falta)} para ${bonusBst(p.prox.bp)}` : 'Completo: já dá o bônus máximo.' }), el('p', { className: 'fraco', textContent: [`${n(e.k)} abates`, h != null && `uns ${tempo(h)} neste ritmo`].filter(Boolean).join(' · ') })));
    return d;
  }));
}
function telaDoBestiario(c, r) {
  const b = s.bestiario, agora = cacandoAgora(r);
  if (!b) return [agora, el('p', { className: 'nota', textContent: 'Ainda não li o Bestiário desta conta. Leva até um minuto depois que o jogo abre, e depende da Previsão ligada, na barra de baixo.' })];
  const ds = b.degraus, aqui = new Map((r.bestiario?.especies ?? []).map((e) => [e.id, e.k])), lista = b.lista.map((e) => (aqui.has(e.id) ? { ...e, k: Math.max(e.k, aqui.get(e.id)) } : e));
  const t = CerebroBestiario.porTipo(lista, ds), nota = `Cada espécie dá ${ds.map((d) => `${bonusBst(d.bp)} com ${curto(d.abates)}`).join(', ')} abates. É dano a mais contra aquele tipo, só nas hunts do mapa.`;
  const especie = (e) => { const p = CerebroBestiario.progresso(e.k, ds); return el('li', {}, el('span', { className: 'cresce', textContent: e.nome }), el('b', { textContent: p.prox ? `faltam ${n(p.falta)}` : 'completo' }), el('small', { textContent: [`${n(e.k)} abates`, p.bp > 0 && `já dá ${bonusBst(p.bp)}`, `hunt nível ${n(e.nivel)}${e.nivel > r.nivel ? ', ainda fechada' : ''}`].filter(Boolean).join(' · ') })); };
  if (bstTipo && t[bstTipo]) {
    const x = t[bstTipo], volta = el('button', { type: 'button', className: 'voltar', textContent: '‹ Todos os tipos' }); volta.addEventListener('click', () => { bstTipo = null; lado(); });
    const ordem = lista.filter((e) => e.tipos.includes(bstTipo)).sort((a, z) => { const p = CerebroBestiario.progresso(a.k, ds), q = CerebroBestiario.progresso(z.k, ds); return !p.prox - !q.prox || p.falta - q.falta || a.nivel - z.nivel; });
    return [secao(`${TIPOS[bstTipo]}: ${bonusBst(x.bp)}`, volta, el('p', { className: 'fraco', textContent: `${n(x.com)} de ${n(x.total)} espécies com bônus, ${n(x.cheias)} ${x.cheias === 1 ? 'completa' : 'completas'}. O máximo é ${bonusBst(x.max)}.` }), el('ul', { className: 'especies' }, ...ordem.map(especie)))];
  }
  const daqui = new Set(r.huntTipos ?? []), ordem = Object.keys(t).sort((a, z) => daqui.has(z) - daqui.has(a) || t[z].bp - t[a].bp || t[z].com / t[z].total - t[a].com / t[a].total), prox = CerebroBestiario.perto(lista, r.nivel, ds);
  return [agora, prox.length > 0 && secao('Mais perto de subir', el('ul', { className: 'especies' }, ...prox.map(especie))),
    secao('Bônus por tipo', el('div', { className: 'tipos-bst' }, ...ordem.map((k) => { const x = t[k], bt = el('button', { type: 'button', className: `t-${k}`, title: `${n(x.com)} de ${n(x.total)} espécies já dão bônus. Clique para ver quais` }, el('span', { className: 'nome', textContent: TIPOS[k] }), el('b', { textContent: bonusBst(x.bp) }), el('small', { textContent: `${n(x.com)} de ${n(x.total)} · ${n((x.bp / x.max) * 100, 1)}% do máx.` }), trilho(x.bp / x.max)); bt.addEventListener('click', () => { bstTipo = k; lado(); }); return bt; })), el('p', { className: 'fraco dica', textContent: nota }))];
}
