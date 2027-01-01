const { test } = require('node:test'); const A = require('node:assert/strict'); const fs = require('fs'); const vm = require('vm');
const C = require('../cerebro/core.js');
async function prever(linhas, pk, especies) {
  let msg = null; const w = { __pokeidleHunt: { calculo: { pronto: () => true, eu: () => ({ nick: 'x', level: 2364, xp: 1, huntSlug: 'h' }), pkAtivo: () => pk, contexto: () => ({ especies }), opcoes: () => ({}) }, carregarJogo: async () => ({}), engine: { analisar: () => ({ linhas }) } } };
  Object.assign(w, { postMessage: (m) => { msg = m; }, addEventListener() {}, location: { origin: 'x' }, setInterval: (f) => { w.f = f; return 1; }, clearInterval() {}, setTimeout() {} }); w.window = w; w.top = w;
  vm.createContext(w); vm.runInContext(fs.readFileSync(__dirname + '/../cerebro/ponte.js', 'utf8'), w); await w.f(); return msg.previa;
}
const especies = new Map([[1, { type1: 'grass', type2: 'ice' }], [2010, { type1: 'fire' }], [2011, { type1: 'ground', type2: 'water' }], [2012, { type1: 'dragon' }], [2013, { type1: 'steel' }]]);
const o = (slug, id, kph) => ({ slug, nome: slug, liberada: true, kph, xpTreinadorH: 1e8, hunt: { area: 'outland', especies: [{ pokeId: id, pontos: 10 }] } });
test('Grama e Gelo não vai para a Outland de Fogo quando todas rendem igual', async () => {
  const p = await prever([o('Fogo', 2010, 1800), o('Terra', 2011, 1800), o('Dragao', 2012, 1780), o('Aco', 2013, 1800)], { id: 1, nome: 'Mega', speciesId: 1 }, especies);
  A.equal(p.outland.nome, 'Terra'); A.deepEqual([...p.outland.iguais], ['Dragao']); });
test('se a favorável rende bem menos, o rendimento manda', async () => A.equal((await prever([o('Fogo', 2010, 1800), o('Terra', 2011, 900)], { id: 1, speciesId: 1 }, especies)).outland.nome, 'Fogo'));
test('sem saber os tipos, não quebra', async () => A.equal((await prever([o('A', 9, 10), o('B', 9, 10)], { id: 1 }, undefined)).outland.nome, 'A'));
test('quase empate não fica trocando de ideia', () => { const xp = C.xpTotal(2364); let achou = 0;
  for (let k = 0.05; k < 0.3; k += 0.005) { const b = { nivel: 2364, xp, xpHuntH: 4e9 / 3.5, xpOutH: 4e9 / 3.5 * k, abatesOutH: 1845, evento: { mult: 3.5, farm: 1.4, horas: 27 } }; const h = C.decidir({ ...b, fazendo: 'hunt' }), d = C.decidir({ ...b, fazendo: 'outland' }); if (h.acao === 'UPAR' && d.acao === 'DROPAR') achou++; A.ok(!(h.acao === 'DROPAR' && d.acao === 'UPAR')); } A.ok(achou > 0); });
