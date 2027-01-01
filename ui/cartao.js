// O cartao para postar: desenhado aqui mesmo, num canvas de tamanho fixo. Nada e publicado pelo deck: a pessoa copia ou salva.
const TAMANHOS = { story: [1080, 1920], quadrado: [1080, 1080] };
let formato = 'story', comNome = true, comPoke = true, semRetrato = false, recadoCartao = '', vezCartao = 0;
// O desenho do shiny nas listas: vem da pagina do jogo; enquanto nao chega, fica a estrela.
const figuras = new Map();
function figura(x) {
  const k = `${x.id}|${x.em}|${x.nome}`, tem = figuras.get(k);
  if (tem?.png) return el('img', { src: tem.png, alt: '', className: 'figura', draggable: false });
  const i = ic('estrela'); i.classList.add('figura');
  if (x.nome && !(tem && (tem.pedindo || Date.now() - tem.em < 30000))) {
    const p = { pedindo: true, em: Date.now() }; figuras.set(k, p); if (figuras.size > 120) figuras.delete(figuras.keys().next().value);
    acao('cartaoRetrato', { id: x.id, em: x.em }).then((r) => { p.pedindo = false; p.em = Date.now(); if (r?.ok) { p.png = r.png; for (const e of document.querySelectorAll('img[data-figura]')) if (e.dataset.figura === k) { e.src = r.png; } } }).catch(() => { p.pedindo = false; });
  }
  i.dataset.figura = k;
  return i;
}
const diaBr = (d) => d.split('-').reverse().join('/');
// As faixas de nota do jogo, com o nome e a cor que ele usa.
const FAIXA = { 'extremamente-fraco': ['Extremamente Fraco', '#b0b5bc'], fraco: ['Fraco', '#ff8a7a'], mediano: ['Mediano', '#f08830'], razoavel: ['Razoável', '#5cc480'], bom: ['Bom', '#9be8a8'], forte: ['Forte', '#5dff9a'], poderoso: ['Poderoso', '#c8b4ff'], mitico: ['Mítico', '#d896ff'], legendario: ['Lendário', '#ffb8dc'], divino: ['Divino', '#ff7ec8'] };
const notaDe = (x) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
/** "Forte 5,755" na cor da faixa. */
const seloNota = (x) => { if (x?.nota == null || !FAIXA[x.faixa]) return null; const b = el('b', { className: 'nota-pk', textContent: `${FAIXA[x.faixa][0]} ${notaDe(x.nota)}`, title: 'Faixa e nota, pela régua do jogo' }); b.style.color = FAIXA[x.faixa][1]; return b; };
/** Linhas de numero do cartao: so o que andou. */
const numeros = (t) => [[`+${curto(t.xp)}`, 'XP'], t.niveis > 0 && [`+${n(t.niveis)}`, t.niveis === 1 ? 'nível' : 'níveis'], t.capturas > 0 && [n(t.capturas), t.capturas === 1 ? 'captura' : 'capturas'], t.v > 0 && [n(t.v), t.v === 1 ? 'shiny apareceu' : 'shinies apareceram'], t.c > 0 && [n(t.c), t.c === 1 ? 'shiny capturado' : 'shinies capturados'], t.gemas > 0 && [`+${n(t.gemas)}`, t.gemas === 1 ? 'Gema' : 'Gemas']].filter(Boolean);
/** O que vai escrito, conforme o que a pessoa escolheu mostrar. */
function conteudo(t) {
  const c = s.contas.find((x) => x.id === t.id) ?? foco();
  if (t.tipo === 'shiny') {
    const x = s.shinies.find((y) => y.id === t.id && y.em === t.em);
    return x && { cena: x.tipos?.[0] || x.cena || c.cena, nota: x.nota != null && FAIXA[x.faixa] ? { valor: notaDe(x.nota), nome: FAIXA[x.faixa][0], cor: FAIXA[x.faixa][1] } : null, heroi: true, shiny: { id: x.id, em: x.em }, titulo: x.tipo === 'capturado' ? 'Shiny capturado!' : 'Apareceu um shiny!', nome: x.nome || 'Shiny', linhas: [[x.pot > 0 && `Potência ${['I', 'II', 'III', 'IV', 'V'][x.pot - 1]}`, x.q > 0 && `qualidade ${n(x.q, 3)}`].filter(Boolean).join(', '), [x.nivel > 0 && `nível ${n(x.nivel)}`, x.lugar && `hunt ${x.lugar}`].filter(Boolean).join(', '), new Date(x.em).toLocaleDateString('pt-BR')].filter(Boolean), quem: nick(c), arquivo: `shiny ${x.nome || ''}` };
  }
  if (t.tipo === 'volta') {
    const v = s.volta?.contas.find((x) => x.id === c.id), melhor = v && shiniesDaVolta(c.id).filter((x) => x.nota != null).sort((a, b) => b.nota - a.nota)[0];
    return v && { cena: c.cena, shiny: melhor && { id: melhor.id, em: melhor.em }, titulo: 'Enquanto eu estava fora', nome: tempo((s.volta.ate - s.volta.de) / 3600000), numeros: numeros(v), linhas: [melhor && `${melhor.nome}: ${FAIXA[melhor.faixa]?.[0]}, nota ${notaDe(melhor.nota)}`].filter(Boolean), quem: v.nick, arquivo: 'enquanto eu estava fora' };
  }
  const d = s.dias[c.id]?.find((x) => x.dia === t.dia);
  return d && { cena: c.cena, titulo: 'Meu dia no PokeIdle', nome: diaBr(d.dia), numeros: numeros(d), linhas: [`nível ${n(d.nivel)}`], quem: nick(c), arquivo: `dia ${d.dia}` };
}
const shiniesDaVolta = (id) => s.shinies.filter((x) => x.id === id && x.em > s.volta.de && x.em <= s.volta.ate);
const carregarImagem = (src) => new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
async function desenhar(tela, k) {
  const vez = ++vezCartao, im = await acao('cartaoImagens', k.cena); if (!im?.ok) return;
  const [cena, marca, estrela] = await Promise.all([im.cena, im.marca, im.estrela].map(carregarImagem));
  const rt = k.shiny ? await acao('cartaoRetrato', k.shiny) : null, poke = rt?.ok ? await carregarImagem(rt.png).catch(() => null) : null;
  if (vez === vezCartao && semRetrato !== (!!k.shiny && !poke)) { semRetrato = !poke; $('#cartao .marcar.poke')?.toggleAttribute('hidden', semRetrato); }
  await Promise.all(['600 60px Pixelify', '800 60px Nunito'].map((f) => document.fonts.load(f)));
  if (vez !== vezCartao) return;
  const [L, A] = TAMANHOS[formato], g = tela.getContext('2d'), story = formato === 'story', M = 64;
  tela.width = L; tela.height = A; g.imageSmoothingEnabled = false; g.textBaseline = 'alphabetic';
  // a imagem sai sempre nas cores do dia, mesmo com o deck no noturno
  const raiz = document.documentElement, noite = raiz.classList.contains('noite'); raiz.classList.remove('noite');
  const prova = el('i', { className: `c-${k.cena}` }); document.body.append(prova); const cs = getComputedStyle(prova), v = (nome) => cs.getPropertyValue(nome).trim(), cores = { topo: v('--topo'), tinta: v('--tinta'), sup: v('--sup'), fundo: v('--fundo'), fraco: v('--fraco') }; prova.remove(); raiz.classList.toggle('noite', noite);
  const px = (t) => `600 ${t}px Pixelify, Nunito, sans-serif`, nu = (t, p = 800) => `${p} ${t}px Nunito, sans-serif`;
  const escrever = (t, x, y, f, cor, max) => { let tam = f.tam; g.font = f.de(tam); while (max && g.measureText(t).width > max && tam > 24) g.font = f.de(tam -= 2); g.fillStyle = cor; g.fillText(t, x, y); return g.measureText(t).width; };
  // cenario: pixels inteiros, para nao borrar
  const z = Math.ceil(Math.max(L / cena.width, A / cena.height)), cl = cena.width * z, ca = cena.height * z;
  g.drawImage(cena, Math.round((L - cl) / 2), Math.round((A - ca) / 2), cl, ca);
  // faixa do topo, como a do deck
  g.fillStyle = cores.topo; g.fillRect(0, 0, L, 150); g.fillStyle = cores.fundo; g.fillRect(0, 150, L, 8);
  g.drawImage(marca, M - 8, 19, 112, 112); escrever('Kindness Deck', M + 126, 97, { tam: 62, de: px }, cores.tinta, L - 2 * M - 126);
  // rodape do canal
  g.fillStyle = cores.fundo; g.fillRect(0, A - 116, L, 116);
  escrever('Deck grátis no YouTube:', M, A - 44, { tam: 40, de: (t) => nu(t, 600) }, cores.fraco); g.font = nu(40, 600); const w = g.measureText('Deck grátis no YouTube: ').width; escrever('@KindTVbr', M + w, A - 44, { tam: 40, de: nu }, '#ffcb3d');
  // caixa de batalha, com o canto cortado
  const altNota = k.nota ? (story ? 128 : 104) : 0, linhas = (k.linhas ?? []).concat(comNome && k.quem ? [k.quem] : []), ns = k.numeros ?? [], livreN = A - 158 - 116 - 2 * M - (104 + 66 + (story ? 150 : 122) + linhas.length * 58 + 18), altN = Math.min(story ? 112 : 86, Math.floor(livreN / Math.max(1, ns.length))), alt = 104 + 66 + (story ? 150 : 122) + altNota + ns.length * altN + linhas.length * 58 + (ns.length && linhas.length ? 18 : 0), y0 = A - 116 - M - alt, lb = L - 2 * M, c = 52;
  g.beginPath(); g.moveTo(M, y0); g.lineTo(L - M, y0); g.lineTo(L - M, y0 + alt - c); g.lineTo(L - M - c, y0 + alt); g.lineTo(M, y0 + alt); g.closePath(); g.fillStyle = cores.sup; g.fill();
  g.fillStyle = cores.topo; g.fillRect(M, y0, 16, alt);
  // o pokemon: no alto, quando cabe; senao, do lado direito da caixa
  const mostra = comPoke && poke, noAlto = k.heroi && story, lado = mostra && !noAlto ? 300 : 0;
  const x = M + 64, lt = lb - 120 - (lado ? lado + 10 : 0); let y = y0 + 102;
  escrever(k.titulo, x, y, { tam: 58, de: px }, '#ffcb3d', lt); y += story ? 138 : 116;
  const numerico = /\d/.test(k.nome); escrever(k.nome, x, y, { tam: story ? 132 : 108, de: numerico ? (t) => nu(t, 900) : px }, '#f6f7ff', lt); y += 24;
  if (k.nota) { // faixa na cor do jogo, e a nota ao lado
    y += altNota - 20; const tam = story ? 60 : 50; g.font = px(tam); const lf = g.measureText(k.nota.nome).width + 56; g.fillStyle = k.nota.cor; g.beginPath(); g.roundRect(x, y - tam - 4, lf, tam + 28, 20); g.fill();
    escrever(k.nota.nome, x + 28, y, { tam, de: px }, '#1b1030'); escrever('nota', x + lf + 26, y, { tam: 42, de: (t) => nu(t, 700) }, cores.fraco); const wn = g.measureText('nota').width; escrever(k.nota.valor, x + lf + 44 + wn, y, { tam: story ? 78 : 64, de: (t) => nu(t, 900) }, k.nota.cor, lt - lf - 44 - wn); y += 20;
  }
  for (const [valor, rotulo] of ns) { y += altN; const lv = escrever(valor, x, y, { tam: Math.round(altN * 0.75), de: (t) => nu(t, 900) }, '#f6f7ff', lt * 0.6); escrever(rotulo, x + lv + 22, y, { tam: Math.round(Math.min(46, altN * 0.5)), de: (t) => nu(t, 700) }, cores.fraco, lt - lv - 22); }
  if (ns.length && linhas.length) y += 18;
  for (const t of linhas) { y += 58; escrever(t, x, y, { tam: 42, de: (q) => nu(q, 700) }, cores.fraco, lt); }
  const pintarPoke = (cx, base, larg, altu) => { const e = Math.max(1, Math.floor(Math.min(larg / poke.width, altu / poke.height))), w = poke.width * e, h = poke.height * e; g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(Math.round(cx - w * 0.36), base - e, Math.round(w * 0.72), e * 2); g.drawImage(poke, Math.round(cx - w / 2), base - h, w, h); return { w, h }; };
  if (lado) pintarPoke(L - M - 36 - lado / 2, y0 + Math.round((alt + lado) / 2), lado, lado);
  // o brilho: so no cartao de shiny
  if (k.heroi && noAlto && mostra) {
    const livre = y0 - 158, cx = L / 2, base = 158 + Math.round(livre * 0.86), t = pintarPoke(cx, base, 640, livre * 0.74);
    for (const [dx, dy, a] of [[-0.72, 0.95, 144], [0.7, 1.02, 96], [0.82, 0.42, 144], [-0.8, 0.34, 96]]) g.drawImage(estrela, Math.round(cx + dx * Math.max(t.w, 440) - a / 2), Math.round(base - dy * t.h - a / 2), a, a);
  } else if (k.heroi && !lado) { const livre = y0 - 158, e = Math.min(5, Math.floor((livre - 40) / 96)) * 96; if (e > 0) { const cx = L / 2, cy = 158 + livre / 2; g.drawImage(estrela, cx - e / 2, cy - e / 2, e, e); const p = e / 4; for (const [dx, dy, q] of [[-0.85, -0.45, 1], [0.8, -0.55, 0.75], [0.95, 0.35, 1], [-0.9, 0.4, 0.75]]) { const a = Math.round(p * q / 24) * 24 || 24; g.drawImage(estrela, cx + dx * e - a / 2, cy + dy * e - a / 2, a, a); } } }
  tela.dataset.pronto = '1';
}
function telaDoCartao() {
  const t = $('#cartao'), k = s.tela?.qual === 'cartao' ? conteudo(s.tela) : null;
  if (!k) { if (!t.hidden) { t.hidden = true; pintados.delete(t); t.replaceChildren(); vezCartao++; recadoCartao = ''; } return; }
  t.hidden = false;
  trocar(t, [s.tela, k.cena, k.nota, k.shiny, formato, comNome, comPoke, recadoCartao], () => {
    const tela = el('canvas', { ariaLabel: `${k.titulo} ${k.nome}` }), bt = (r, f, classe = '') => { const b = el('button', { type: 'button', textContent: r, className: classe }); b.addEventListener('click', f); return b; };
    const pronto = desenhar(tela, k);
    const mandar = async (nome, feito) => { await pronto; const r = await acao(nome, { png: tela.toDataURL('image/png'), nome: k.arquivo }); recadoCartao = r?.ok ? feito : r?.cancelado ? '' : 'Não consegui. Tente de novo.'; telaDoCartao(); };
    const op = (v, r) => { const b = bt(r, () => { formato = v; recadoCartao = ''; telaDoCartao(); }, 'modo'); b.setAttribute('aria-pressed', String(formato === v)); return b; };
    const nome = el('input', { type: 'checkbox', checked: comNome }); nome.addEventListener('change', () => { comNome = nome.checked; recadoCartao = ''; telaDoCartao(); });
    const pk = el('input', { type: 'checkbox', checked: comPoke }); pk.addEventListener('change', () => { comPoke = pk.checked; recadoCartao = ''; telaDoCartao(); });
    return [el('div', { className: 'mesa' }, tela, el('div', { className: 'guia' }, el('h1', { textContent: 'Cartão para postar' }), el('p', { textContent: 'O deck não publica nada: copie a imagem ou salve e poste onde quiser.' }),
      el('div', { className: 'modos' }, op('story', 'Em pé'), op('quadrado', 'Quadrado')), el('label', { className: 'marcar' }, nome, 'Mostrar o nome da conta'), k.shiny && el('label', { className: 'marcar poke', hidden: semRetrato }, pk, 'Mostrar o pokémon'),
      el('p', { className: 'recado', role: 'status', textContent: recadoCartao }),
      el('div', { className: 'botoes' }, bt('Voltar', () => acao('tela', s.tela.de === 'resumo' ? { qual: 'resumo' } : null)), el('span', { className: 'mola' }), bt('Copiar', () => mandar('cartaoCopiar', 'Copiada. É só colar com Ctrl+V.')), bt('Salvar', () => mandar('cartaoSalvar', 'Imagem salva.'), 'principal'))))];
  });
}

// ---- enquanto voce estava fora: uma ficha por conta ----
function telaDoResumo() {
  const t = $('#volta'), v = s.tela?.qual === 'resumo' ? s.volta : null;
  if (!v) { if (!t.hidden) { t.hidden = true; pintados.delete(t); t.replaceChildren(); } return; }
  t.hidden = false;
  trocar(t, [v, s.shinies], () => {
    const h = (v.ate - v.de) / 3600000, bt = (r, f, classe = '') => { const b = el('button', { type: 'button', textContent: r, className: classe }); b.addEventListener('click', f); return b; };
    const destaque = (valor, rotulo) => el('div', { className: 'destaque-num' }, el('b', { textContent: valor }), el('span', { textContent: rotulo }));
    const ficha = (x) => {
      const c = s.contas.find((y) => y.id === x.id); if (!c) return null;
      const meus = shiniesDaVolta(c.id).slice(-5).reverse();
      return el('article', { className: cor(c, resumo(c)) }, el('div', { className: 'ficha-nome' }, el('span', { className: 'disco' }, ic(c.icone)), el('strong', { textContent: x.nick }), el('span', { className: 'nivel' }, el('small', { textContent: 'Nv' }), n(x.nivel))),
        el('div', { className: 'par' }, destaque(`+${curto(x.xp)}`, 'XP'), destaque(x.capturas == null ? '–' : n(x.capturas), x.capturas === 1 ? 'captura' : 'capturas')),
        linhas([h > 0 && ['XP por hora', curto(x.xp / h)], ['Níveis', x.niveis > 0 ? `+${n(x.niveis)}` : n(x.niveis)], ['Shinies', x.v ? `${n(x.v)} (${n(x.c)} ${x.c === 1 ? 'pego' : 'pegos'})` : 'nenhum'], x.gemas !== 0 && ['Gemas', `${x.gemas > 0 ? '+' : ''}${n(x.gemas)}`]]),
        meus.length > 0 && el('ul', { className: 'pegos' }, ...meus.map((y) => el('li', { className: y.tipo }, figura(y), el('span', { textContent: y.tipo === 'capturado' ? y.nome || 'Shiny' : fraseShiny(y) }), seloNota(y)))),
        bt('Cartão para postar', () => acao('tela', { qual: 'cartao', tipo: 'volta', id: c.id, de: 'resumo' })));
    };
    return [el('div', { className: 'guia larga' }, el('h1', { textContent: 'Enquanto você estava fora' }), el('p', { textContent: `${tempo(h)}, de ${dia(v.de)} até ${dia(v.ate)}.${v.fechado ? ' O deck ficou fechado; o jogo continuou.' : ''}` }),
      el('div', { className: 'voltas' }, ...v.contas.map(ficha).filter(Boolean)), el('div', { className: 'botoes' }, el('span', { className: 'mola' }), bt('Voltar ao jogo', () => acao('tela', null), 'principal')))];
  });
}
/** Chamada discreta no topo: some depois de vista. */
function botaoVolta(b) {
  b.hidden = !s.volta || s.volta.vista;
  if (!b.hidden) { b.className = 'shiny volta'; b.title = 'Ver o que aconteceu'; b.replaceChildren(ic('sino'), el('span', { textContent: `Você ficou ${tempo((s.volta.ate - s.volta.de) / 3600000)} fora: ver resumo` })); b.onclick = () => acao('tela', { qual: 'resumo' }); }
  return b;
}
