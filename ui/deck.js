const DA_ACAO = { UPAR: 'luva', DROPAR: 'mochila', MEDIR: 'bussola', ULTRA: 'sono' };
let s = null, editando = null;
const foco = () => s.contas.find((c) => c.id === s.foco) ?? s.contas[0];
const resumo = (c) => (c.desligada ? null : s.resumos[c.id] ?? null);
const nick = (c) => resumo(c)?.nick || c.nome;
const velho = (r) => !!r && Date.now() - r.em > 60000;

$('#b-lado').append(traco('lado')); $('#b-lado').addEventListener('click', () => acao('central'));
$('#b-nova').append(traco('mais')); $('#b-nova').addEventListener('click', () => acao('nova'));
for (const b of document.querySelectorAll('[data-layout]')) { b.append(traco(b.dataset.layout)); b.setAttribute('aria-label', b.title); b.addEventListener('click', () => acao('layout', b.dataset.layout)); }

$('#b-eco').append(traco('economia'), el('span', { textContent: 'Economia' })); $('#b-eco').addEventListener('click', () => acao('economia'));

$('#b-trava').append(traco('trava'), el('span', { textContent: 'Trancar' })); $('#b-trava').addEventListener('click', () => acao('trancar'));
const hora = (em) => new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = (em) => (new Date(em).toDateString() === new Date().toDateString() ? hora(em) : `${new Date(em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora(em)}`);
const fraseShiny = (x) => `${x.nome || 'Shiny'} ${x.tipo === 'capturado' ? 'capturado' : 'apareceu'}`;
/** O aviso de shiny fica na tela ate a pessoa clicar. */
function botaoShiny(b) {
  const novos = s.shinies.filter((x) => x.novo), u = novos.at(-1);
  b.hidden = !u;
  if (!u) return b;
  const c = s.contas.find((x) => x.id === u.id);
  b.className = `shiny ${u.tipo}`; b.title = 'Clique para ver a conta e dispensar o aviso';
  b.replaceChildren(figura(u), el('span', { textContent: `Shiny! ${fraseShiny(u)} · ${c ? nick(c) : ''}${novos.length > 1 ? ` · mais ${novos.length - 1}` : ''}` }));
  b.onclick = () => acao('shinyVisto', u.id);
  return b;
}

// ---- trava: so a imagem; o PIN se digita no teclado e aparece em pontos ----
let digitado = '', recado = 0;
const pontos = (t) => { $('#tranca-pin').textContent = t; };
const dizer = (t, ms = 2500) => { clearTimeout(recado); pontos(t); recado = setTimeout(() => pontos('•'.repeat(digitado.length)), ms); };
async function tentarPin() {
  const pin = digitado; digitado = '';
  const r = await acao('destrancar', pin);
  if (r?.ok) return;
  dizer(r?.espera ? `Muitas tentativas. Espere ${r.espera} s.` : 'PIN errado');
}
document.addEventListener('keydown', (e) => {
  if (!s?.trancado) return;
  e.preventDefault();
  if (/^\d$/.test(e.key) && digitado.length < 8) digitado += e.key;
  else if (e.key === 'Backspace') digitado = digitado.slice(0, -1);
  else if (e.key === 'Escape') digitado = '';
  else if (e.key === 'Enter' && digitado) return void tentarPin();
  else return;
  clearTimeout(recado); pontos('•'.repeat(digitado.length));
});
$('#tranca').addEventListener('click', () => dizer('Digite o PIN e aperte Enter'));
function tranca() {
  if (s.trancado && !$('#tranca img')) $('#tranca').prepend(ic('mascote'));
  $('#tranca').hidden = !s.trancado;
  for (const x of document.body.children) if (x.id !== 'tranca') x.inert = !!s.trancado;
  if (!s.trancado) { digitado = ''; clearTimeout(recado); pontos(''); }
}
// ---- atualizacao ----
const ROTULO = { tem: (a) => `Atualizar para ${a.versao}`, baixando: (a) => `Baixando ${a.pct}%`, pronta: () => 'Reiniciar para atualizar', trocando: () => 'Terminando de atualizar', erro: () => 'Atualização falhou' };
function telaDaVersao() {
  const t = $('#atualizar'), a = s.atual;
  if (!s.telaAtual) { if (!t.hidden) { t.hidden = true; pintados.delete(t); t.replaceChildren(); } return; }
  t.hidden = false;
  const bt = (r, f, classe = '') => { const b = el('button', { type: 'button', textContent: r, className: classe }); b.addEventListener('click', f); return b; }, sair = () => acao('telaAtual', false);
  trocar(t, [a, s.versao, s.novidades], () => {
    const titulo = { tem: `Versão ${a.versao}`, baixando: `Baixando a versão ${a.versao}`, pronta: 'Pronto para reiniciar', trocando: 'Terminando de atualizar', erro: 'Não deu certo', emdia: 'O deck está em dia', feita: 'Deck atualizado!' }[a.fase];
    const texto = { tem: `Download de ${n(a.mb)} MB. Você está na ${s.versao}.`, baixando: 'Pode voltar ao jogo: o download continua e eu aviso na barra de baixo.', pronta: 'O deck fecha e abre de novo em alguns segundos. Suas contas continuam logadas.', trocando: 'Guardando a versão nova no lugar da antiga. Pode voltar ao jogo, só não feche o deck ainda.', erro: a.erro, emdia: `Você já usa a versão mais nova, a ${s.versao}.`, feita: `Agora você está na versão ${s.versao}. Suas contas e ajustes continuam como estavam.` }[a.fase];
    return [el('div', { className: 'guia' }, ic('kindtv'), el('h1', { textContent: titulo }), el('p', { textContent: texto, role: a.fase === 'erro' ? 'alert' : null }),
      a.notas?.length > 0 && a.fase !== 'erro' && el('ul', { className: 'notas' }, ...a.notas.map((x) => el('li', { textContent: x }))), s.novidades.length > 0 && el('div', { className: 'notas', tabIndex: 0, role: 'region', ariaLabel: 'O que mudou' }, ...s.novidades.flatMap((v) => [el('h2', { textContent: s.novidades.length > 1 ? `O que mudou na ${v.versao}` : 'O que mudou' }), el('ul', {}, ...v.itens.map((x) => el('li', { textContent: x })))])), a.fase === 'baixando' && trilho(a.pct / 100, 'baixa'),
      el('div', { className: 'botoes' }, el('span', { className: 'mola' }), bt(a.fase === 'baixando' ? 'Voltar ao jogo' : a.fase === 'emdia' ? 'Fechar' : ['feita', 'trocando'].includes(a.fase) ? 'Voltar ao jogo' : 'Depois', sair, a.fase === 'feita' ? 'principal' : ''),
        a.fase === 'tem' && bt('Baixar', () => acao('baixarVersao'), 'principal'), a.fase === 'pronta' && bt('Reiniciar agora', () => acao('reiniciarVersao'), 'principal'), a.fase === 'erro' && bt('Tentar de novo', () => acao(a.versao ? 'baixarVersao' : 'procurarVersao'), 'principal')))];
  });
}

// ---- guia: aparece na primeira abertura e pelo botao Ajuda ----
const PASSOS = [
  ['kindtv', 'Boas-vindas ao Kindness Deck', ['Suas contas de PokeIdle numa janela só, com um ajudante que calcula o que rende mais.', 'O login é feito na página do próprio jogo. O deck não lê sua senha e não manda dados das suas contas para ninguém.', 'O deck é grátis. Quem ainda não tem conta apoia o canal ao criar por aqui: o cadastro vai com a indicação do KindTV, sem custo.']],
  ['luva', 'Siga o UPAR ou DROPAR', ['O painel da esquerda diz se a conta deve ganhar XP ou dropar itens agora, e em qual hunt. As abas dele guardam shinies, lives, o seu dia a dia e os preços.', 'Na primeira vez, deixe uns 10 minutos em cada hunt: a previsão passa a usar o seu ritmo real.']],
  ['estrela', 'Shiny, economia e trava', ['Apareceu um shiny, o deck avisa na tela e no Windows.', 'Economia esconde os jogos e poupa memória enquanto as contas caçam. Trancar protege a tela com PIN.']],
  ['treinador', 'Quem joga é você', ['O deck só lê e avisa. Trocar de hunt, comprar e vender continua na sua mão, como as regras do jogo pedem.', 'O jogo é para maiores de 18 anos e permite até 4 contas por pessoa e por internet. Não use VPN.', 'Projeto de fã, não oficial, sem ligação com o PokeIdle, a Nintendo ou a The Pokémon Company.']],
];
let passo = 0;
function telaDoGuia() {
  const t = $('#guia');
  if (!s.telaGuia) { if (!t.hidden) { t.hidden = true; pintados.delete(t); t.replaceChildren(); } passo = 0; return; }
  t.hidden = false;
  trocar(t, [passo, s.canal.nome], () => {
    const [icone, titulo, textos] = PASSOS[passo], fim = passo === PASSOS.length - 1;
    const bt = (r, f, classe = '') => { const b = el('button', { type: 'button', textContent: r, className: classe }); b.addEventListener('click', f); return b; };
    const ir = (d) => { passo += d; telaDoGuia(); $('#guia .principal')?.focus(); };
    return [el('div', { className: 'guia' }, ic(icone), el('h1', { textContent: titulo }), ...textos.map((x) => el('p', { textContent: x })),
      el('div', { className: 'passos', role: 'img', ariaLabel: `Passo ${passo + 1} de ${PASSOS.length}` }, ...PASSOS.map((_, i) => el('i', { className: i === passo ? 'aqui' : '' }))),
      el('div', { className: 'botoes' }, fim ? bt(`Ver o canal ${s.canal.nome}`, () => acao('canal')) : bt('Pular', () => acao('guia', false)), el('span', { className: 'mola' }), passo > 0 && bt('Voltar', () => ir(-1)), bt(fim ? 'Começar' : 'Próximo', () => (fim ? acao('guia', false) : ir(1)), 'principal')))];
  });
}
function telaDoPin() {
  const abrir = !!s.telaPin, t = $('#pin');
  if (t.hidden === !abrir) return;
  t.hidden = !abrir;
  if (!abrir) return t.replaceChildren();
  const campo = (rotulo) => { const i = el('input', { type: 'password', inputMode: 'numeric', maxLength: 8, autocomplete: 'off' }); return [i, el('label', {}, rotulo, i)]; };
  const [a, la] = campo(s.temPin ? 'Novo PIN (em branco, fica o atual)' : 'PIN de 4 a 8 números'), [b, lb] = campo('Repita o PIN'), erro = el('p', { className: 'erro', role: 'alert' });
  const auto = el('select', {}, ...[[0, 'Só quando eu mandar'], [5, 'Depois de 5 min parado'], [15, 'Depois de 15 min parado'], [30, 'Depois de 30 min parado'], [60, 'Depois de 1 hora parado']].map(([v, r]) => el('option', { value: v, textContent: r, selected: v === s.autoTranca })));
  const bt = (r, f, classe = '', type = 'button') => { const x = el('button', { type, textContent: r, className: classe }); if (f) x.addEventListener('click', f); return x; };
  const f = el('form', {}, ic('mascote'), el('h1', { textContent: 'Trava com PIN' }), el('p', { className: 'fraco', textContent: 'As contas continuam caçando com a tela trancada. Com PIN, o deck também abre trancado.' }), la, lb, el('label', {}, 'Trancar sozinho', auto), erro,
    el('div', { className: 'botoes' }, s.temPin && bt('Tirar o PIN', () => acao('tirarPin'), 'perigo'), el('span', { className: 'mola' }), bt('Cancelar', () => acao('telaPin', false)), bt(s.temPin ? 'Salvar' : 'Criar e trancar', null, 'principal', 'submit')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (a.value !== b.value) return void (erro.textContent = 'Os dois PINs estão diferentes.');
    if ((a.value || !s.temPin) && !/^\d{4,8}$/.test(a.value)) return void (erro.textContent = 'Use de 4 a 8 números.');
    await acao('salvarPin', { pin: a.value, auto: Number(auto.value) });
  });
  t.replaceChildren(f); a.focus();
}

const estadoDe = (c) => { const r = resumo(c); return c.desligada ? 'desligada' : !r ? 'sem login' : velho(r) ? 'sem notícia' : r.acao; };

/** Sinal discreto na aba: o bonus escolhido esta nos ultimos 10 min ou acabou ha menos de 1 hora. */
const bonusNaAba = (c) => { const b = s.bonus[c.id]?.tudo; return b?.como === 'acabando' ? 'Bônus de live acabando' : b?.como === 'sem' && b.ate > Date.now() - 3600000 ? 'Bônus de live acabou' : ''; };
function abas() {
  trocar($('#abas'), [s.foco, s.contas.map((c) => [c.id, nick(c), c.icone, c.mudo, estadoDe(c), !!resumo(c)?.alerta, bonusNaAba(c), cor(c, resumo(c))])], () => s.contas.map((c, i) => {
    const e = estadoDe(c), b = el('button', { type: 'button', className: `aba ${cor(c, resumo(c))}`, title: `${c.nome} (Ctrl+${i + 1}). Dois cliques: ampliar ou voltar à grade.` },
      el('span', { className: 'disco' }, ic(c.icone)), el('span', { className: 'aba-nome', textContent: nick(c) }), el('span', { className: `estado ${e}`, textContent: e }), resumo(c)?.alerta && el('span', { className: 'ponto', title: resumo(c).alerta }), bonusNaAba(c) && el('span', { className: 'ponto live', title: bonusNaAba(c) }), c.mudo && traco('mudo'));
    if (c.id === s.foco) b.setAttribute('aria-current', 'true');
    b.addEventListener('click', () => acao('foco', c.id));
    b.addEventListener('dblclick', () => acao('ampliar', c.id));
    return b;
  }));
  const cheio = s.contas.length >= s.max;
  $('#b-nova').disabled = cheio;
  $('#b-nova').title = cheio ? 'O jogo permite no máximo 4 contas por pessoa' : 'Nova conta';
  $('#b-lado').title = s.central ? 'Esconder o painel lateral' : 'Mostrar o painel lateral';
  $('#b-lado').setAttribute('aria-pressed', String(s.central));
  for (const b of document.querySelectorAll('[data-layout]')) b.setAttribute('aria-pressed', String(b.dataset.layout === s.layout));
}

function barra() {
  const c = foco(), r = resumo(c);
  $('#barra').className = `${cor(c, r)}${s.central && r?.nivel ? ' com-lado' : ''}`; // com o painel aberto, o nome ja esta na ficha
  trocar($('#barra'), [c, nick(c), r?.nivel, estadoDe(c), s.contas.length, editando], () => {
    const avatar = el('button', { type: 'button', className: 'avatar', title: 'Trocar o ícone da conta' }, el('span', { className: 'disco' }, ic(c.icone, 'Ícone da conta')));
    avatar.addEventListener('click', () => acao('icone', c.id));
    let nome;
    if (editando === c.id) {
      nome = el('input', { value: c.nome, maxLength: 30, ariaLabel: 'Nome da conta no deck' });
      const fim = (salvar) => { if (editando !== c.id) return; editando = null; if (salvar) acao('renomear', [c.id, nome.value]); barra(); };
      nome.addEventListener('keydown', (e) => { if (e.key === 'Enter') fim(true); if (e.key === 'Escape') fim(false); });
      nome.addEventListener('blur', () => fim(true));
      queueMicrotask(() => { nome.focus(); nome.select(); });
    } else nome = el('div', { className: 'quem' }, el('strong', { textContent: nick(c) }), el('span', { className: 'fraco', textContent: [c.nome !== nick(c) && c.nome, r?.nivel && `nível ${n(r.nivel)}`].filter(Boolean).join(' · ') || estadoDe(c) }));
    const sep = () => el('span', { className: 'sep' });
    return [avatar, nome, el('span', { className: 'mola' }),
      !c.desligada && comando('recarregar', 'Recarregar', 'Recarregar a página desta conta', () => acao('recarregar', c.id)),
      !c.desligada && comando(c.mudo ? 'mudo' : 'som', c.mudo ? 'Ligar som' : 'Tirar som', 'Som desta conta', () => acao('mudo', c.id), c.mudo ? 'ativo' : ''),
      !c.desligada && sep(),
      !c.desligada && el('div', { className: 'zoom', role: 'group', ariaLabel: 'Zoom desta conta' }, comando('menos', '', 'Diminuir o zoom', () => acao('zoom', [c.id, -0.1])), Object.assign(comando('foco', `${Math.round(c.zoom * 100)}%`, 'Voltar a 100%', () => acao('zoom', [c.id, 0]), 'valor'), {}), comando('mais', '', 'Aumentar o zoom', () => acao('zoom', [c.id, 0.1]))),
      sep(),
      comando('nome', 'Renomear', 'Mudar o nome desta conta no deck', () => { editando = c.id; barra(); }),
      comando('ligar', c.desligada ? 'Ligar' : 'Desligar', c.desligada ? 'Abrir o jogo desta conta' : 'Fechar o jogo desta conta sem tirar do deck', () => acao('energia', c.id), c.desligada ? 'destaque' : ''),
      s.contas.length > 1 && comando('remover', '', 'Remover esta conta do deck', () => acao('remover', c.id), 'perigo')];
  });
}

// ---- painel lateral: so a conta em foco ----
const DA_SECAO = { Rendimento: 'bussola', 'Caçando agora': 'lugar', 'Bônus por tipo': 'bicho-normal', 'Mais perto de subir': 'estrela', 'Dia a dia': 'treinador', 'Melhores hunts de XP': 'lugar', Outland: 'coroa', 'Trocar de moeda': 'cristal', 'Comprar e anunciar': 'mochila', 'Conta da revenda': 'luva', Shinies: 'estrela', 'Preços dos drops, em Gemas': 'mochila', 'Lives com bônus': 'raio', Avisos: 'sino' };
const secao = (titulo, ...filhos) => el('section', {}, el('h2', {}, DA_SECAO[titulo] && ic(DA_SECAO[titulo]), titulo), ...filhos);
const linhas = (ls) => el('dl', {}, ...ls.filter(Boolean).flatMap(([a, b, dica]) => [el('dt', { textContent: a, title: dica ?? '' }), el('dd', { textContent: b })]));
const trilho = (p, classe = '') => { const i = el('i'); i.style.width = `${Math.round(p * 1000) / 10}%`; return el('div', { className: `trilho ${classe}` }, i); };
/** A barra de XP ate o nivel alvo, no jeito de ficha de batalha. */
const barraXp = (r) => r.progresso != null && el('div', { className: 'xp', role: 'img', ariaLabel: `${n(r.progresso * 100)}% do caminho até o nível ${n(r.alvoNivel)}` }, el('b', { textContent: 'XP' }), trilho(r.progresso));
/** Ficha de batalha: quem e, nivel, pokemon em campo com os tipos, e a barra de XP. */
const ficha = (c, r, ...resto) => el('div', { className: `ficha ${cor(c, r)}` },
  el('div', { className: 'ficha-nome' }, el('strong', { textContent: nick(c) }), r?.nivel > 0 && el('span', { className: 'nivel' }, el('small', { textContent: 'Nv' }), n(r.nivel))),
  r?.pokemon && el('div', { className: 'ficha-campo' }, el('span', { className: 'cresce', textContent: r.pokemon, title: r.pokemon }), selos(r)),
  r && barraXp(r), ...resto);
const MULT = { '': 1, K: 1e3, M: 1e6, MI: 1e6, B: 1e9, BI: 1e9, T: 1e12, TRI: 1e12 };
function lerNumero(t) {
  const m = /^\s*([\d.,]+)\s*(k|mi?|bi?|t(?:ri)?)?\s*$/i.exec(t);
  if (!m) return null;
  const suf = (m[2] ?? '').toUpperCase(), v = Number(suf ? m[1].replace(',', '.') : m[1].replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? v * MULT[suf] : null;
}
let ajustesAbertos = false;
/** Curto, medio ou longo prazo: o que a pessoa quer desta conta agora. */
const PERFIS = [['curto', 'Curto', 'Gemas agora. Fora de evento de XP, só manda upar se o nível se pagar em 7 dias.'], ['medio', 'Médio', 'Equilíbrio. Fora de evento de XP, faz o que rende mais em 30 dias.'], ['longo', 'Longo', '']];
function perfis(c, r) {
  const op = ([k, rotulo]) => { const b = el('button', { type: 'button', textContent: rotulo }); b.setAttribute('aria-pressed', String(r.perfil === k)); b.addEventListener('click', () => acao('ajuste', [c.id, 'perfil', k])); return b; };
  const x = r.nivel30, parado = x && x.outland - r.nivel, dias = n(r.diasPlano ?? r.ajustes?.dias);
  return secao('Seu plano', el('div', { className: 'plano', role: 'group', ariaLabel: 'Prazo do plano desta conta' }, ...PERFIS.map(op)),
    el('p', { className: 'fraco', textContent: (r.perfil === 'longo' ? `Crescer. Upa até o nível ${n(r.ajustes.meta)} e, dali em diante, dropa. Antes disso, só dropa em evento de farm.` : PERFIS.find(([k]) => k === r.perfil)?.[2]) ?? `Prazo seu: fora de evento de XP, faz o que rende mais em ${dias} dias. Muda em Mercado, nos Ajustes do cálculo.` }),
    x && r.prox && linhas([['Em 30 dias, upando', `nível ${n(x.hunt)}`, 'Ficando o tempo todo na melhor hunt de XP, no ritmo de hoje'], ['Em 30 dias, na Outland', parado > 0 ? `nível ${n(x.outland)}` : 'mesmo nível', 'Ficando o tempo todo na Outland, no ritmo de hoje'], r.acao === 'UPAR' && r.gemasDia && ['Upando, deixa de dropar', `${n(r.gemasDia)} Gemas/dia`, 'Estimativa, com os preços dos Ajustes']]));
}

function ajustes(c, a) {
  const DE = { meu: () => 'Preço que você digitou', mercado: (f) => `Lido no Mercado: ${dia(f.em)}`, padrao: () => 'Valor de guia, ainda não lido no Mercado' };
  const campo = (rotulo, k, v, vazio, dica = '') => {
    const i = el('input', { value: v == null ? '' : n(v, 2), placeholder: vazio, title: dica });
    i.addEventListener('change', () => acao('ajuste', [c.id, k, lerNumero(i.value)]));
    return el('label', {}, rotulo, i);
  };
  const d = el('details', { open: ajustesAbertos }, el('summary', { textContent: 'Ajustes do cálculo' }),
    campo('Prazo em dias', 'dias', a.dias, '30'),
    campo('Plano longo: dropar a partir do nível', 'meta', a.meta, '5.000', 'Até esse nível, o plano longo manda upar'),
    campo('Outland só a partir do nível', 'nivelOut', a.nivelOut, '1.000', 'Antes dele, nenhum plano manda ir para a Outland'),
    ...[['token', 'Boss Token'], ['chave', 'Frag. Chave'], ['shiny', 'Frag. Shiny Stone'], ['bike', 'Frag. Bicicleta'], ['osso', 'Osso']].map(([k, t]) => campo(`${t}, em Gemas`, k, a.meus[k], n(a.precos[k], 2), DE[a.fonte[k].de](a.fonte[k]))),
    campo('XP/h na melhor hunt', 'xpHuntH', a.manual.xpHuntH, 'automático'), campo('XP/h na Outland', 'xpOutH', a.manual.xpOutH, 'automático'), campo('Abates/h na Outland', 'abatesOutH', a.manual.abatesOutH, 'automático'),
    el('p', { className: 'fraco', textContent: 'Aceita 740M ou 3,4B. Apague para voltar ao automático.' }));
  d.addEventListener('toggle', () => { ajustesAbertos = d.open; });
  return d;
}

/** De onde vem os precos dos drops, e como atualizar. */
function precos(a) {
  const f = Object.values(a.fonte), lidos = f.filter((x) => x.de === 'mercado');
  const falta = f.some((x) => x.de === 'padrao') || lidos.some((x) => Date.now() - x.em > 86400000);
  return secao('Preços dos drops, em Gemas', linhas([['token', 'Boss Token'], ['chave', 'Frag. Chave'], ['shiny', 'Frag. Shiny Stone'], ['bike', 'Frag. Bicicleta'], ['osso', 'Osso']].map(([k, t]) => [t, `${n(a.precos[k], 2)} · ${{ meu: 'seu', mercado: dia(a.fonte[k].em ?? 0), padrao: 'guia' }[a.fonte[k].de]}`])),
    falta && el('p', { className: 'fraco dica', textContent: 'Para atualizar, abra o Mercado do jogo na aba Itens, em qualquer conta. Eu leio os preços que aparecerem.' }));
}
/** Quantos shinies apareceram e quantos foram capturados: hoje e na conta toda. */
function shinies(c) {
  const p = s.placarShiny[c.id], meus = s.shinies.filter((x) => x.id === c.id).slice(-12).reverse();
  const num = (v, classe = '') => el('td', { className: v > 0 ? classe : 'zero', textContent: n(v) }), linha = (t, x, dica) => el('tr', { title: dica }, el('th', { scope: 'row', textContent: t }), num(x.v), num(x.c, 'pego'));
  return secao('Shinies', el('table', { className: 'placar' }, el('thead', {}, el('tr', {}, el('td'), el('th', { scope: 'col', textContent: 'Apareceram' }), el('th', { scope: 'col', textContent: 'Capturados' }))),
    el('tbody', {}, linha('Hoje', p.hoje, 'Conta a partir de quando o deck leu a conta hoje'), p.total && linha('Conta toda', p.total, 'O total da Pokédex do jogo'))),
    meus.length > 0 ? el('ul', { className: 'avisos com-botao' }, ...meus.map((x) => { const b = el('button', { type: 'button', textContent: 'Cartão', title: 'Fazer uma imagem para postar' }); b.addEventListener('click', () => acao('tela', { qual: 'cartao', tipo: 'shiny', id: c.id, em: x.em })); return el('li', {}, figura(x), el('span', { className: x.tipo, textContent: `${fraseShiny(x)}${x.nivel ? `, nível ${n(x.nivel)}` : ''}` }), b, el('small', {}, dia(x.em), seloNota(x))); })) : el('p', { className: 'fraco dica', textContent: 'Quando aparecer um shiny nesta conta, ele fica anotado aqui.' }));
}

/** Os bonus da conta e o saldo de pontos em cada canal, separados por plataforma. */
function lives(c, r) {
  const sites = Object.entries(r?.lives ?? {}).filter(([, x]) => x), sit = s.bonus[c.id]?.tudo;
  if (!sites.length) return [secao('Lives com bônus', el('p', { className: 'fraco', textContent: 'Ainda não li as lives desta conta. Isso depende da Previsão ligada, na barra de baixo.' }))];
  const bonus = sites.flatMap(([site, x]) => Object.entries(x.bonus ?? {}).filter(([, ate]) => ate > Date.now()).map(([k, ate]) => [`${BONUS[k]} · ${SITE[site]}`, tempo((ate - Date.now()) / 3600000)]));
  const canal = (site, k, noAr) => {
    const p = s.pontos[`${c.id}|${site}|${k.canal}`], aqui = s.live?.conta === c.id && s.live.site === site && s.live.canal === k.canal;
    const b = el('button', { type: 'button', textContent: aqui ? 'Aberta' : noAr ? 'Assistir' : 'Abrir', disabled: aqui, title: noAr ? `${n(k.gente)} assistindo` : 'Fora do ar. Abrir o canal para ler os seus pontos' });
    b.addEventListener('click', () => acao('assistir', { conta: c.id, site, canal: k.canal, nome: k.nome }));
    return el('li', { className: noAr ? 'no-ar' : '' }, el('span', { className: 'canal-nome' }, el('strong', { textContent: k.nome }), el('small', { textContent: [noAr ? 'no ar' : 'fora do ar', p && `visto ${dia(p.em)}`].filter(Boolean).join(', ') })), el('span', { className: `saldo ${p ? '' : 'zero'}`, title: p ? 'O último saldo que a página do canal mostrou' : 'Abra o canal uma vez para eu ler', textContent: p ? pts(p) : '–' }), b);
  };
  const plataforma = ([site, x]) => {
    const no = x.canais ?? [], sabe = new Set(no.map((k) => k.canal)), fora = (x.fora ?? []).filter((k) => !sabe.has(k.canal));
    // Canal que saiu da lista do jogo, mas com saldo lido, continua aparecendo.
    for (const k of fora) sabe.add(k.canal);
    const antigos = Object.entries(s.pontos).filter(([k]) => k.startsWith(`${c.id}|${site}|`)).map(([k, p]) => ({ canal: k.split('|')[2], nome: p.nome || k.split('|')[2] })).filter((k) => !sabe.has(k.canal));
    const v = (k) => s.pontos[`${c.id}|${site}|${k.canal}`]?.v ?? -1, ordem = (l) => [...l].sort((a, b) => v(b) - v(a) || (b.gente ?? 0) - (a.gente ?? 0) || a.nome.localeCompare(b.nome));
    return el('section', { className: 'plataforma' }, el('h2', {}, el('span', { className: `site ${site}`, textContent: SITE[site] }), 'Seus pontos'), !x.vinculado && el('p', { className: 'fraco dica', textContent: `Falta vincular a ${SITE[site]} no jogo para os pontos virarem bônus.` }),
      no.length + fora.length + antigos.length ? el('ul', { className: 'canais' }, ...ordem(no).map((k) => canal(site, k, true)), ...ordem([...fora, ...antigos]).map((k) => canal(site, k, false))) : el('p', { className: 'fraco', textContent: 'Nenhum canal oficial.' }));
  };
  return [secao('Lives com bônus', el('div', { className: `linha bonus ${sit?.como ?? ''}` }, escolheBonus(c), el('strong', { className: 'cresce', textContent: fraseBonus(sit, c.bonus) })), bonus.length ? linhas(bonus) : el('p', { className: 'fraco', textContent: 'Nenhum bônus de live valendo agora.' })),
    ...sites.map(plataforma), el('p', { className: 'nota', textContent: 'O saldo é lido quando você abre o canal por aqui. O traço quer dizer que ainda não vi.' })];
}

/** Quanto a conta andou em cada dia. */
function diario(c, avisos) {
  const ds = s.dias[c.id] ?? [], maior = Math.max(1, ...ds.map((d) => d.xp)), hoje = ds[0];
  const quando = (d, i) => { const x = new Date(`${d.dia}T12:00`), dif = Math.round((new Date().setHours(12, 0, 0, 0) - x) / 86400000); return dif === 0 ? 'Hoje' : dif === 1 ? 'Ontem' : x.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''); };
  const um = (d, i) => { const b = el('button', { type: 'button', textContent: 'Cartão', title: 'Fazer uma imagem deste dia para postar' }); b.addEventListener('click', () => acao('tela', { qual: 'cartao', tipo: 'dia', id: c.id, dia: d.dia }));
    const resto = [d.capturas > 0 && `${n(d.capturas)} ${d.capturas === 1 ? 'captura' : 'capturas'}`, d.niveis && `${d.niveis > 0 ? '+' : ''}${n(d.niveis)} ${Math.abs(d.niveis) === 1 ? 'nível' : 'níveis'}`, d.gemas && `${d.gemas > 0 ? '+' : ''}${n(d.gemas)} ${Math.abs(d.gemas) === 1 ? 'Gema' : 'Gemas'}`, d.v > 0 && `${n(d.v)} ${d.v === 1 ? 'shiny' : 'shinies'}, ${n(d.c)} ${d.c === 1 ? 'pego' : 'pegos'}`].filter(Boolean);
    return el('li', { title: d.desde ? `O deck estava fechado: soma tudo desde ${d.desde.split('-').reverse().join('/')}` : '' }, el('div', { className: 'linha' }, el('strong', { className: 'cresce', textContent: quando(d, i) }), el('b', { textContent: `+${curto(d.xp)} XP` }), b), trilho(d.xp / maior, 'fino'), el('p', { className: 'fraco', textContent: [...resto, d.desde && 'inclui dias com o deck fechado'].filter(Boolean).join(' · ') || 'Só XP por enquanto' })); };
  return [secao('Dia a dia', hoje ? el('ul', { className: 'dias' }, ...ds.slice(0, 14).map(um)) : el('p', { className: 'fraco', textContent: 'Começo a anotar assim que a conta der notícia. Os dias ficam guardados só neste PC.' })),
    s.volta && Object.assign(comando('certo', 'Ver o último resumo', 'O que aconteceu enquanto você estava fora', () => acao('tela', { qual: 'resumo' })), { className: 'cmd largo' }),
    avisos.length > 0 && secao('Avisos', el('ul', { className: 'avisos' }, ...avisos.map((d) => el('li', {}, el('time', { textContent: hora(d.em) }), el('span', { textContent: d.texto })))))];
}

const GUIAS = [['hunt', 'Hunt', 'bussola'], ['shiny', 'Shiny', 'estrela'], ['lives', 'Lives', 'raio'], ['diario', 'Diário', 'treinador'], ['bestiario', 'Bestiário', 'bicho-normal'], ['precos', 'Mercado', 'mochila']];
/** Quanto falta para o inicial em campo liberar o Ao2. */
function linhaDoAo2(r) {
  const i = r.inicial, falta = i && !i.aoe ? 150000 - i.abates : 0;
  return falta > 0 && ['Ao2 do inicial', `${n(i.abates)} de 150 mil`, r.abatesAqui && r.tipo !== 'fora' ? `Neste ritmo, faltam ${tempo(falta / r.abatesAqui)}` : 'Com 150 mil abates, cada golpe dele acerta 2 alvos'];
}

/** O aviso da indicacao, sempre a vista enquanto a conta nao entrou. */
function indicacao(c) {
  return el('div', { className: `indicacao ${c.indicada ? 'ativa' : ''}` }, c.indicada && ic('kindtv'), el('p', { textContent: c.indicada ? `Sua conta nova vai com a indicação do ${s.canal.nome}. Valeu pelo apoio!` : `Ainda não tem conta? Clique em Criar conta, na página do jogo. Ela vai com a indicação do ${s.canal.nome}.` }),
    el('p', { className: 'fraco', textContent: 'O canal ganha uma comissão do jogo, sem custo para você.' }));
}

function lado() {
  $('#lado').hidden = !s.central;
  if (!s.central) return;
  // Enquanto a pessoa digita num ajuste, o painel espera.
  if ($('#lado').contains(document.activeElement) && document.activeElement.matches('input,select:open')) return;
  const c = foco(), r = resumo(c), avisos = s.diario.filter((d) => d.id === c.id).slice(0, 10), guia = s.guiaLado;
  const { em, ...semHora } = r ?? {};
  trocar($('#lado'), [guia, c.id, c.cena, c.indicada, guia === 'diario' && [s.dias[c.id], s.volta?.ate], guia === 'precos' && s.feira, guia === 'bestiario' && [s.bestiario, bstTipo], c.desligada, semHora, s.shinies, s.placarShiny[c.id], s.pontos, s.bonus[c.id], velho(r), s.live?.conta, s.live?.canal, avisos, Math.floor(Date.now() / 60000)], () => {
    const marca = `${guia}|${c.id}`, rolo = $('#conteudo'), topo = rolo?.dataset.marca === marca ? rolo.scrollTop : 0; queueMicrotask(() => { const x = $('#conteudo'); if (x) { x.dataset.marca = marca; x.scrollTop = topo; } });
    $('#lado').className = `${cor(c, r)} ${cena(c)}`;
    if (!r) return [el('div', { className: 'vazio' }, ic(c.desligada ? 'sono' : 'treinador'), el('strong', { textContent: c.desligada ? 'Conta desligada' : 'Entre no PokeIdle' }), el('p', { className: 'fraco', textContent: c.desligada ? 'Use Ligar, na barra de cima, para abrir o jogo de novo.' : 'Assim que esta conta entrar no jogo, o Cérebro começa a calcular.' }), !c.desligada && indicacao(c))];
    const alerta = velho(r) ? 'Sem notícia desta conta há mais de 1 minuto.' : r.alerta;
    const maior = Math.max(1, ...(r.hunts ?? []).map((h) => h.xp));
    const sinal = { shiny: s.shinies.some((x) => x.id === c.id && x.novo) && 'Shiny novo', lives: bonusNaAba(c) };
    const abaDe = ([k, rotulo, icone]) => { const b = el('button', { type: 'button', role: 'tab', id: `guia-${k}` }, ic(icone), el('span', { textContent: rotulo }), sinal[k] && el('i', { className: 'ponto', title: sinal[k] })); b.setAttribute('aria-selected', String(k === guia)); b.addEventListener('click', () => acao('guiaLado', k)); return b; };
    const dentro = {
      shiny: () => [shinies(c)], lives: () => lives(c, r), diario: () => diario(c, avisos), precos: () => [...telaDoMercado(), r.ajustes && precos(r.ajustes), r.ajustes && ajustes(c, r.ajustes)],
      bestiario: () => telaDoBestiario(c, r),
      hunt: () => [
      el('section', { className: `agora ${r.acao}` }, el('div', { className: 'selo' }, ic(DA_ACAO[r.acao] ?? 'bussola'), r.acao), el('p', { textContent: r.ordem }), alerta && el('p', { className: 'alerta', textContent: alerta }),
        r.motivo === 'evento' && el('p', { className: 'fraco', textContent: `O evento acaba em ${tempo(r.horasEvento)}. Depois eu calculo de novo.` }),
        r.ganho != null && !r.motivo && r.acao !== 'MEDIR' && Math.abs(r.ganho) < 0.05 && el('p', { className: 'fraco', textContent: `Quase empate: upar e dropar ficam a ${n(Math.max(1, Math.abs(r.ganho) * 100))}% um do outro.` })),
      r.nivel && r.perfil && perfis(c, r),
      r.nivel && secao('Rendimento', linhas([r.xpReal != null ? ['XP/h real', curto(r.xpReal)] : r.tipo === 'hunt' && ['XP/h real', `em teste, ${n(r.minutos)}/10 min`], r.prevAqui && ['XP/h previsto aqui', curto(r.prevAqui)], ['Gemas', n(r.gemas)], r.gemas < 1000 && ['Faltam para sacar', n(1000 - r.gemas)], linhaDoBestiario(r), linhaDoAo2(r)])),
      r.hunts?.length > 0 && secao('Melhores hunts de XP', el('ol', { className: 'hunts' }, ...r.hunts.map((h) => el('li', { className: h.aqui ? 'aqui' : '' }, el('span', { className: 'cresce', textContent: h.nome }), h.testada && Object.assign(el('span', { className: 'ok', title: 'Já testada: vale o rendimento real' }, traco('certo'))), el('span', { textContent: curto(h.xp) }), trilho(h.xp / maior, 'fino'))))),
      r.outland && secao('Outland', linhas([['Sua melhor', `${r.outland} · ×${n(r.mult, 2)}`], r.prox && [`Próxima, no ${n(r.prox.nivel)}`, `${r.prox.n} · ×${n(r.prox.mult, 2)}`], r.prox?.horas && ['Falta', tempo(r.prox.horas)], r.abatesOutH && ['Abates/h previstos', n(r.abatesOutH)], r.gemasDia && ['Se dropar agora', `${n(r.gemasDia)} Gemas/dia`, 'Estimativa para 24 h, com os preços dos Ajustes']])),
      ],
    };
    return [el('div', { className: 'cabeca' },
      el('div', { className: 'janela' }, r.lugar && r.tipo !== 'fora' && el('div', { className: 'selvagem', title: 'O que esta conta está caçando' }, el('strong', { textContent: r.lugar }), selos({ tipos: r.huntTipos }))),
      r.nivel > 0 && ficha(c, r, r.horas != null && el('p', { className: 'fraco', textContent: `Faltam ${tempo(r.horas)} para o nível ${n(r.alvoNivel)}` }))),
      el('div', { className: 'guias', role: 'tablist', ariaLabel: 'O que ver desta conta' }, ...GUIAS.map(abaDe)),
      Object.assign(el('div', { id: 'conteudo', role: 'tabpanel' }, ...dentro[guia]().filter(Boolean)), {}),
    ];
  });
}

// ---- modo economia: o basico das quatro contas, sem nenhum jogo na tela ----
let fundosAbertos = false;
/** Escolher o fundo da economia: seguir a hunt, tudo preto ou um cenario fixo. */
function fundos() {
  const t = $('#fundos'), abrir = fundosAbertos && s.economia;
  t.hidden = !abrir;
  if (!abrir) { fundosAbertos = false; return; }
  const op = (v, rotulo, classe) => { const b = el('button', { type: 'button', className: classe, textContent: rotulo }); b.setAttribute('aria-pressed', String(s.ecoFundo === v)); b.addEventListener('click', () => acao('ecoFundo', v)); return b; };
  trocar(t, [s.ecoFundo], () => [el('h2', { textContent: 'Fundo do modo economia' }),
    el('div', { className: 'modos' }, op('HUNT', 'Seguir a hunt', 'modo'), op('PRETO', 'Tudo preto', 'modo')),
    el('div', { className: 'cenas' }, ...Object.entries(TIPOS).map(([k, nome]) => { const b = op(k, '', `cartao c-${k}`); b.append(el('i'), el('span', { textContent: nome })); return b; }))]);
}
const fecharFundos = () => { if (!fundosAbertos) return; fundosAbertos = false; fundos(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharFundos(); });
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#fundos,.b-fundo')) fecharFundos(); });
function eco() {
  fundos();
  $('#eco').hidden = !s.economia;
  document.body.classList.toggle('em-eco', s.economia);
  if (!s.economia) return;
  const m = s.medidor, gb = (mb) => `${n(mb / 1024, 1)} GB`, poupou = s.ecoAntes && m && s.ecoPronto ? s.ecoAntes - m.mb : 0;
  const ram = !m ? 'medindo…' : poupou > 50 ? `RAM ${gb(m.mb)}, ${gb(poupou)} a menos` : s.ecoAntes && !s.ecoPronto ? `RAM ${gb(m.mb)}, liberando…` : `RAM ${gb(m.mb)}`;
  trocar($('#eco'), [s.contas.map((c) => { const { em, ajustes: _a, lives: _l, hunts: _h, ...r } = resumo(c) ?? {}; return [c, r, velho(resumo(c)), fraseBonus(s.bonus[c.id]?.tudo, c.bonus)]; }), ram, s.shinies, s.placarShiny, s.ecoFundo, s.volta?.ate, s.volta?.vista], () => [
    el('header', {}, el('strong', { textContent: 'Modo economia' }), el('span', { className: 'fraco cresce', textContent: ram }), botaoVolta(el('button', { type: 'button' })), botaoShiny(el('button', { type: 'button' })), comando('fundo', 'Fundo', 'Escolher o fundo do modo economia', () => { fundosAbertos = !fundosAbertos; fundos(); }, 'b-fundo'), comando('trava', 'Trancar', 'Trancar a tela com PIN (Ctrl+L)', () => acao('trancar')), comando('economia', 'Sair da economia', 'Voltar a mostrar os jogos', () => acao('economia'), 'fixo destaque')),
    el('div', { className: 'eco-contas' }, ...s.contas.map((c) => {
      const r = resumo(c), e = estadoDe(c), alerta = r && (velho(r) ? 'Sem notícia há mais de 1 minuto.' : r.alerta);
      return el('article', { className: `${cor(c, r)} ${s.ecoFundo === 'PRETO' ? 'c-PRETO' : cena(c)}` }, el('div', { className: 'eco-cab' }, el('span', { className: 'disco' }, ic(c.icone)), ficha(c, r)), el('span', { className: `estado ${e}`, textContent: e }),
        r?.nivel ? linhas([['Hunt', r.lugar || '–'], ['XP/h', r.xpReal != null ? curto(r.xpReal) : r.prevAqui ? `~${curto(r.prevAqui)}` : '–'], r.horas != null ? [`Até o ${n(r.alvoNivel)}`, tempo(r.horas)] : r.gemasDia && ['Por dia', `~${n(r.gemasDia)} Gemas`], ['Shinies hoje', ((h) => `${n(h.v)} ${h.v === 1 ? 'visto' : 'vistos'}, ${n(h.c)} ${h.c === 1 ? 'pego' : 'pegos'}`)(s.placarShiny[c.id].hoje)], ['Gemas', n(r.gemas)], bonusNaAba(c) && ['Live', fraseBonus(s.bonus[c.id].tudo, c.bonus)]])
          : el('p', { className: 'fraco', textContent: c.desligada ? 'Desligada.' : r ? r.ordem : 'Abra o jogo e entre nesta conta, ou espere ela carregar.' }),
        ((x) => x && el('p', { className: `linha-shiny ${x.tipo}` }, figura(x), el('span', { textContent: `${fraseShiny(x)}, ${dia(x.em)}` })))(s.shinies.findLast((x) => x.id === c.id)),
        alerta && el('p', { className: 'alerta', textContent: alerta }),
        c.desligada ? comando('ligar', 'Ligar', 'Abrir o jogo desta conta', () => acao('energia', c.id), 'fixo') : comando('abrir', 'Abrir o jogo', 'Sair da economia e mostrar esta conta', () => acao('abrirJogo', c.id), 'fixo'));
    }))]);
}

// ---- barra de status: geral a esquerda, sistema a direita ----
function rodape() {
  const rs = s.contas.map(resumo).filter(Boolean), gemas = rs.reduce((t, r) => t + (r.gemas || 0), 0), ev = rs.map((r) => r.evento).find(Boolean), m = s.medidor, h = s.hunt;
  trocar($('#rodape'), [gemas, rs.length, ev && tempo(ev.horas), ev?.mult, m && [n(m.cpu), n(m.mb / 1024, 1), m.live && n(m.live.cpu)], h, s.avisos, s.versao, s.inicio, s.inicioPode, s.canal, s.atual, s.temPin, s.autoTranca, s.placarShiny], () => {
    const bt = (t, dica, f) => { const b = el('button', { type: 'button', textContent: t, title: dica }); b.addEventListener('click', f); return b; };
    const kind = el('button', { type: 'button', className: `canal ${s.canal.novo ? 'novo' : ''}`, title: s.canal.novo ? `Vídeo novo: ${s.canal.titulo}` : `Abrir o canal ${s.canal.nome} no navegador` }, ic('kindtv'), s.canal.novo ? `${s.canal.nome}: vídeo novo` : s.canal.nome); kind.addEventListener('click', () => acao('canal'));
    return [el('span', { title: `US$ ${n(gemas * 0.009, 2)} no saque` }, ic('cristal'), `${n(gemas)} Gemas em ${rs.length} ${rs.length === 1 ? 'conta' : 'contas'}`), ev && el('span', {}, ic('raio'), `XP ×${n(ev.mult, 2)} por mais ${tempo(ev.horas)}`), ((h) => el('span', { title: 'Shinies de hoje, somando as contas' }, ic('estrela'), `Shinies hoje: ${n(h.v)} ${h.v === 1 ? 'apareceu' : 'apareceram'}, ${n(h.c)} ${h.c === 1 ? 'capturado' : 'capturados'}`))(Object.values(s.placarShiny).reduce((t, p) => ({ v: t.v + p.hoje.v, c: t.c + p.hoje.c }), { v: 0, c: 0 })), el('span', { className: 'mola' }),
      h.erro && h.ligada ? bt('Previsão: tentar de novo', `Não consegui baixar a /hunt: ${h.erro}`, () => acao('baixarHunt')) : bt(h.ligada ? 'Previsão ligada' : 'Previsão desligada', h.ligada ? `Usa a extensão /hunt ${h.versao ?? ''}, da loja do Firefox` : 'Sem a /hunt, o Cérebro mede 10 min em cada lugar', () => acao('hunt')),
      ROTULO[s.atual.fase] && Object.assign(bt(ROTULO[s.atual.fase](s.atual), 'Ver a atualização do deck', () => acao('telaAtual', true)), { className: 'versao-nova' }),
      kind, bt('Ajuda', 'Rever como o deck funciona', () => acao('guia', true)),
      s.inicioPode && bt(s.inicio ? 'Abre com o Windows' : 'Abrir com o Windows: não', s.inicio ? 'O deck abre sozinho quando você entra no Windows. Clique para desligar.' : 'Clique para o deck abrir sozinho quando você entrar no Windows', () => acao('inicio')),
      s.temPin && bt(s.autoTranca ? `Trava em ${s.autoTranca} min` : 'Trava', 'Mudar o PIN ou a trava automática', () => acao('telaPin', true)),
      bt(s.avisos ? 'Avisos ligados' : 'Avisos desligados', 'Avisos do Windows', () => acao('avisos')),
      m && el('span', { className: 'opcional', title: 'Uso do deck inteiro', textContent: `CPU ${n(m.cpu)}% · ${n(m.mb / 1024, 1)} GB${m.live ? ` · live ${n(m.live.cpu)}%` : ''}` }), bt(`v${s.versao}`, 'Ver o que mudou e procurar atualização', () => acao('procurarVersao'))];
  });
}

window.deck.aoMudar((novo) => {
  s = novo;
  iconesProprios = s.icones ?? '';
  tranca();
  telaDoPin();
  if (s.trancado) return;
  telaDaVersao();
  telaDoGuia();
  telaDoResumo(); telaDoCartao(); botaoVolta($('#b-volta'));
  document.documentElement.className = `${s.economia && s.ecoFundo !== 'HUNT' ? `c-${s.ecoFundo}` : cena(foco())}${resumo(foco())?.noite ? ' noite' : ''}`; // acompanha o Night Mode do jogo
  botaoShiny($('#b-shiny'));
  if (editando && editando !== s.foco) editando = null;
  eco(); rodape();
  if (s.economia) return;
  abas(); if (!editando) barra(); lado();
  const q = $('#quadro'); q.hidden = !s.quadro;
  if (s.quadro) Object.assign(q.style, { left: `${s.quadro.x - 2}px`, top: `${s.quadro.y - 2}px`, width: `${s.quadro.width + 4}px`, height: `${s.quadro.height + 4}px` });
});
