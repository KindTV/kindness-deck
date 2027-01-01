// A aba Mercado: contas de revenda com a taxa ja descontada. O deck so calcula; quem compra e anuncia e a pessoa.
const MOEDA = { gold: 'Coins', orb: 'Gemas' };
const emMoeda = (v, m) => `${m === 'gold' ? curto(v) : n(v, 2)} ${m === 'gold' ? 'Coins' : v === 1 ? 'Gema' : 'Gemas'}`;
const pct = (g) => `${g > 0 ? '+' : ''}${n(g * 100, Math.abs(g) < 0.1 ? 1 : 0)}%`;
const saida = (d) => (d == null ? '' : d < 1 ? 'vende menos de 1 por dia' : `vende ~${n(d)} por dia`);
const calc = { tipo: 'item', moeda: 'gold', compra: '', venda: '', dias: '1' };

function trocaDeMoeda(f) {
  if (!f.ida.length && !f.volta.length) return null;
  const v = f.volteio, lista = (titulo, ls, linha) => ls.length > 0 && el('div', { className: 'rota' }, el('h3', { textContent: titulo }), el('ul', {}, ...ls.map(linha)));
  const um = (x, taxa, conta) => el('li', {}, el('span', { className: 'cresce', textContent: x.nome, title: x.nome }), el('b', { textContent: taxa }), el('small', { textContent: [conta, saida(x.dia)].filter(Boolean).join(' · ') }));
  return secao('Trocar de moeda', v && el('div', { className: `volteio ${v.ganho > 0 ? 'bom' : ''}` }, el('b', { textContent: pct(v.ganho) }), el('p', { textContent: v.ganho > 0 ? `Cada Gema sai por ${curto(v.ida.taxa)} Coins em ${v.ida.nome} e volta como ${curto(v.volta.taxa)} em ${v.volta.nome}.` : `Dar a volta Coins, Gemas e Coins não paga as duas taxas agora.` })),
    lista('Coins → Gemas', f.ida, (x) => um(x, `${curto(x.taxa)} por Gema`, `${curto(x.compra)} → ${n(x.venda, 2)} Gemas`)),
    lista('Gemas → Coins', f.volta, (x) => um(x, `${curto(x.taxa)} por Gema`, `${n(x.compra)} Gemas → ${curto(x.venda)}`)),
    [...f.ida, ...f.volta].some((x) => x.dia == null) && el('p', { className: 'fraco dica', textContent: 'Para saber se vende rápido, clique no item lá no Mercado, na moeda em que você vai vender.' }));
}
function subirDegrau(f) {
  if (!f.degraus.length) return null;
  const bons = f.degraus.filter((d) => !d.presa && d.sobra > 0), resto = f.degraus.length - bons.length;
  return secao('Comprar e anunciar', bons.length > 0 ? el('ul', { className: 'rota' }, ...bons.slice(0, 6).map((d) => el('li', {}, el('span', { className: 'cresce', textContent: d.nome, title: d.nome }), el('b', { className: 'bom', textContent: pct(d.ganho) }), el('small', { textContent: `${n(d.q)} un. por ${emMoeda(d.custo, d.moeda)}, anunciando a ${emMoeda(d.preco, d.moeda)} cada: sobram ${emMoeda(d.sobra, d.moeda)}${d.dia == null ? '' : ` · ${saida(d.dia)}`}` })))) : el('p', { className: 'fraco', textContent: 'Nos itens que você abriu, a diferença de preço não cobre a taxa.' }),
    bons.length > 0 && resto > 0 && el('p', { className: 'fraco dica', textContent: `${resto === 1 ? 'Outro item aberto não cobre' : `Outros ${n(resto)} itens abertos não cobrem`} a taxa ou são pedra, que fica presa a quem compra.` }));
}
function calculadora() {
  const fim = el('div', { className: 'resultado', role: 'status' });
  const contar = () => {
    const c = lerNumero(calc.compra), v = lerNumero(calc.venda), r = c ? CerebroMercado.conta({ compra: c, venda: v ?? 0, moeda: calc.moeda, tipo: calc.tipo, dias: lerNumero(calc.dias) ?? 1 }) : null;
    fim.replaceChildren(...(!r ? [el('p', { className: 'fraco', textContent: 'Ponha quanto pagou. Aceita 21M ou 3,4B.' })] : [r.sobra != null && el('p', { className: `sobra ${r.sobra > 0 ? 'bom' : 'ruim'}` }, el('b', { textContent: `${r.sobra > 0 ? 'Sobram' : 'Faltam'} ${emMoeda(Math.abs(r.sobra), calc.moeda)}` }), ` (${pct(r.ganho)})`), linhas([['Empata vendendo a', emMoeda(r.empate, calc.moeda)], r.taxa != null && ['Taxa', emMoeda(r.taxa, calc.moeda)], r.diaria > 0 && ['Diária do anúncio', `${curto(r.diaria)} Coins`]])].filter(Boolean)));
  };
  const esc = (k, ops) => { const x = el('select', {}, ...ops.map(([v, t]) => el('option', { value: v, textContent: t, selected: calc[k] === v }))); x.addEventListener('change', () => { calc[k] = x.value; dias.hidden = calc.tipo !== 'pokemon'; contar(); }); return x; };
  const campo = (k, rotulo, dica) => { const i = el('input', { value: calc[k], placeholder: dica, inputMode: 'text' }); i.addEventListener('input', () => { calc[k] = i.value; contar(); }); return el('label', {}, rotulo, i); };
  const dias = campo('dias', 'Dias anunciado', '1'); dias.hidden = calc.tipo !== 'pokemon';
  contar();
  return secao('Conta da revenda', el('div', { className: 'calc' }, el('div', { className: 'linha' }, esc('tipo', [['item', 'Item'], ['pokemon', 'Pokémon']]), esc('moeda', [['gold', 'Coins'], ['orb', 'Gemas']])), campo('compra', 'Paguei', 'ex.: 21M'), campo('venda', 'Vou anunciar a', 'ex.: 28M'), dias), fim);
}
function telaDoMercado() {
  const f = s.feira, velhoDemais = f.lido && Date.now() - f.lido > 3 * 3600000;
  const idade = f.lido && (Date.now() - f.lido) / 3600000;
  return [el('p', { className: `nota ${velhoDemais ? 'velha' : ''}`, textContent: !f.lido ? 'Abra o Mercado do jogo na aba Itens, em qualquer conta. Eu leio os preços que aparecerem. Clique num item para eu ler também a fila e a média vendida.' : `Preços lidos há ${tempo(idade)}.${velhoDemais ? ' Já podem ter mudado: abra o Mercado de novo.' : ''}` }),
    trocaDeMoeda(f), subirDegrau(f), calculadora(),
    f.lido && el('p', { className: 'nota', textContent: 'As contas já tiram a taxa de quem vende. São os preços pedidos agora: ninguém garante que alguém compre, e o valor pode cair antes. Pedra de evolução comprada não pode ser revendida.' })];
}
