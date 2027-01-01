const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...filhos) => { const n = Object.assign(document.createElement(tag), props); n.append(...filhos.filter((x) => x != null && x !== false)); return n; };
const n = (v, d = 0) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
const curto = (v) => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(v || 0);
const tempo = (h) => (h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${n(h, 1)} h` : `${n(h / 24, 1)} dias`);
const PCT = { xp: 'XP', captura: 'Captura', shiny: 'Shiny' };
const pts = (x) => `${x.aprox ? '~' : ''}${n(x.v)}`;
const fraseBonus = (b, tipo) => (!b ? '' : b.como === 'vincular' ? 'vincule esta conta no jogo' : b.como === 'sem' ? `sem ${PCT[tipo]} agora` : b.como === 'acabando' ? `${PCT[tipo]} acaba em ${tempo(Math.max(0, b.ate - Date.now()) / 3600000)}` : `${PCT[tipo]} por mais ${tempo((b.ate - Date.now()) / 3600000)}`);
/** Escolher o bonus que interessa nesta conta. */
function escolheBonus(c) { const x = el('select', { title: 'Bônus que você quer nesta conta', ariaLabel: 'Bônus desta conta' }, ...Object.entries(PCT).map(([v, r]) => el('option', { value: v, textContent: r, selected: v === c.bonus }))); x.addEventListener('change', () => acao('bonus', [c.id, x.value])); return x; }
const acao = (nome, arg) => window.deck.acao(nome, arg);
let iconesProprios = ''; // pasta com icones da pessoa; o que faltar nela vem do deck
const ic = (nome, alt = '') => { const i = el('img', { src: `${iconesProprios || 'icones/'}${nome}.png`, alt, draggable: false }); i.addEventListener('error', () => { i.src = `icones/${nome}.png`; }, { once: true }); return i; };
// Cada conta veste a cor do tipo do pokemon em campo; sem leitura ainda, a do avatar.
const TIPOS = { NORMAL: 'Normal', FIRE: 'Fogo', WATER: 'Água', GRASS: 'Planta', ELECTRIC: 'Elétrico', ICE: 'Gelo', FIGHTING: 'Lutador', POISON: 'Veneno', GROUND: 'Terra', FLYING: 'Voador', PSYCHIC: 'Psíquico', BUG: 'Inseto', ROCK: 'Pedra', GHOST: 'Fantasma', DRAGON: 'Dragão', DARK: 'Sombrio', STEEL: 'Aço', FAIRY: 'Fada' };
const DO_AVATAR = { 'bicho-eletrico': 'ELECTRIC', 'bicho-fogo': 'FIRE', 'bicho-dragao': 'DRAGON', 'bicho-psiquico': 'PSYCHIC', 'bicho-normal': 'NORMAL', 'bicho-veneno': 'POISON', treinador: 'WATER' };
const tiposDe = (r) => (r?.tipos ?? []).filter((t) => t in TIPOS);
const cor = (c, r) => { const t = tiposDe(r); const a = t[0] ?? DO_AVATAR[c.icone] ?? 'WATER'; return `t-${a} u-${t[1] ?? a}`; };
const selos = (r) => el('span', { className: 'selos' }, ...tiposDe(r).map((t) => el('span', { className: `tipo t-${t}`, textContent: TIPOS[t] })));
// O cenario e as cores da interface seguem o tipo do que a conta esta cacando (quem decide e app/fundo.js).
const cena = (c) => `c-${c?.cena in TIPOS ? c.cena : 'NORMAL'}`;
const SITE = { twitch: 'Twitch', kick: 'Kick' }, BONUS = { xp: 'XP', captura: 'Captura', shiny: 'Shiny' };
// Icones de comando: tracos simples, na cor do texto.
const TRACO = {
  recarregar: 'M13 5.5A5.5 5.5 0 1 0 13.5 9M13.5 2.5v3.2h-3.2', som: 'M2.5 6.2v3.6h2.6L8.5 13V3L5.1 6.2zM11 6a3 3 0 0 1 0 4M12.8 4a5.6 5.6 0 0 1 0 8', mudo: 'M2.5 6.2v3.6h2.6L8.5 13V3L5.1 6.2zM11 6l3.5 4M14.500 6 11 10',
  ligar: 'M8 2v5.500M4.700 4.300a5 5 0 1 0 6.600 0', nome: 'M10.800 2.700l2.500 2.500L6 12.500l-3.200.700.700-3.200zM9.300 4.200l2.500 2.500', remover: 'M3 4.500h10M6.300 4.500V3h3.400v1.500M4.300 4.500l.600 8.500h6.200l.600-8.500M6.800 7v3.500M9.200 7v3.500',
  mais: 'M8 3v10M3 8h10', menos: 'M3 8h10', lado: 'M2.500 3h11v10h-11zM6.300 3v10', foco: 'M2.500 3h11v10h-11z', grade: 'M2.500 3h11v10h-11zM8 3v10M2.500 8h11', colunas: 'M2.500 3h11v10h-11zM6.200 3v10M9.800 3v10',
  fixar: 'M6 2.500h4l-.500 4 2 2.500h-7l2-2.500zM8 9v4.500', proxima: 'M4 3.500 9.500 8 4 12.500zM12 3.500v9', fechar: 'M4 4l8 8M12 4l-8 8', economia: 'M13 3C7 3 3.500 5.500 3.500 9.500c0 1.900 1.300 3.200 3.200 3.200C11 12.700 13 9 13 3zM2.800 13.500C4.500 10.500 6.800 8.500 9.500 7.300',
  abrir: 'M9.500 3H13v3.500M13 3 8 8M7 3.500H3v9.500h9.500V9', certo: 'M3.500 8.500l3 3 6-7', fundo: 'M2.5 3.5h11v9h-11zM2.5 10.800l3.300-3.300 2.700 2.500 1.900-1.700 3.100 2.700M10.300 6h.100', trava: 'M3.8 7.3h8.400v6H3.800zM5.500 7.300V5a2.500 2.500 0 0 1 5 0v2.300',
};
function traco(nome) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'traco'); p.setAttribute('d', TRACO[nome]); s.append(p);
  return s;
}
/** Botao de comando: icone, rotulo curto (some em janela estreita) e dica. */
function comando(icone, rotulo, dica, f, classe = '') {
  const b = el('button', { type: 'button', className: `cmd ${classe}`, title: dica }, traco(icone), rotulo && el('span', { textContent: rotulo }));
  if (!rotulo) b.setAttribute('aria-label', dica);
  b.addEventListener('click', f);
  return b;
}
/** So troca o conteudo quando algo mudou: mantem o foco do teclado e evita piscar. */
const pintados = new WeakMap();
function trocar(alvo, chave, montar) { const k = JSON.stringify(chave); if (pintados.get(alvo) === k) return; pintados.set(alvo, k); alvo.replaceChildren(...montar().filter(Boolean)); }
