const { test } = require('node:test'), A = require('node:assert/strict'), C = require('../cerebro/core');
// Perto da conta principal: nivel 2.550, hunt de ~1 bi de XP/h sem evento, Outland com um decimo disso.
const conta = (x = {}) => ({ nivel: 2550, xp: C.xpTotal(2550), xpHuntH: 1e9, xpOutH: 1e8, abatesOutH: 3000, ...x });
const XP = { mult: 3.5, farm: 1.4, horas: 29 };
test('so o prazo fixo mandaria dropar; e o que fazia a conta estagnar', () => { A.equal(C.decidir({ ...conta(), dias: 30, evento: XP, fazendo: 'hunt' }).acao, 'DROPAR'); });
test('com evento de XP nenhum plano manda dropar', () => { for (const perfil of ['curto', 'medio', 'longo', 'meu']) for (const fazendo of ['outland', 'hunt', 'fora']) for (const nivel of [1281, 2341, 2550, 9000]) { const d = C.planejar({ ...conta({ nivel, xp: C.xpTotal(nivel) }), perfil, fazendo, evento: XP }); A.equal(`${d.acao} ${d.motivo}`, 'UPAR evento', `${perfil} ${fazendo} ${nivel}`); } });
test('curto prazo, sem evento: Gemas agora', () => { const d = C.planejar({ ...conta(), perfil: 'curto' }); A.equal(d.acao, 'DROPAR'); A.equal(d.dias, 7); });
test('medio prazo: upa no evento de XP e volta a dropar quando acaba', () => {
  const d = C.planejar({ ...conta(), perfil: 'medio', evento: XP, fazendo: 'outland' });
  A.equal(d.acao, 'UPAR'); A.equal(d.motivo, 'evento'); A.equal(d.alvo.nivel, 3000);
  A.ok(C.xpTotal(d.nivelEvento) <= C.xpTotal(2550) + 29 * 3.5e9 && d.nivelEvento > 2700);
  A.equal(C.planejar({ ...conta(), perfil: 'medio' }).acao, 'DROPAR');
  A.equal(C.planejar({ ...conta(), perfil: 'medio', evento: { mult: 1.2, farm: 1, horas: 20 } }).acao, 'DROPAR');
  A.equal(C.planejar({ ...conta(), perfil: 'medio', evento: { ...XP, horas: 0.2 }, fazendo: 'outland' }).acao, 'DROPAR');
});
test('longo prazo: upa ate a meta (5.000) e dali em diante dropa', () => {
  const em = (nivel, x = {}) => C.planejar({ ...conta({ nivel, xp: C.xpTotal(nivel) }), perfil: 'longo', ...x });
  for (const nivel of [1281, 2550, 4999]) for (const fazendo of ['outland', 'hunt']) { const d = em(nivel, { fazendo }); A.equal(d.acao, 'UPAR'); A.equal(d.alvo.nivel, 5000); A.equal(d.alvo.mult, 3); A.ok(d.horasAlvo > 0); }
  for (const nivel of [5000, 5001, 12000]) { const d = em(nivel, { fazendo: 'hunt' }); A.equal(`${d.acao} ${d.motivo}`, 'DROPAR meta'); }
  A.equal(em(6000, { evento: XP }).acao, 'UPAR'); A.equal(em(6000, { evento: XP }).alvo.nivel > 6000, true); A.equal(em(3000, { evento: XP }).alvo.nivel, 5000);
  A.equal(em(6000, { meta: 8000 }).alvo.nivel, 8000); A.equal(em(3000, { meta: 2500 }).acao, 'DROPAR');
});
test('longo prazo: antes da meta, so dropa no evento de farm', () => {
  A.equal(C.planejar({ ...conta(), perfil: 'longo' }).acao, 'UPAR');
  A.equal(C.planejar({ ...conta(), perfil: 'longo' }).motivo, 'crescer');
  A.equal(C.planejar({ ...conta(), perfil: 'longo', evento: { mult: 1, farm: 2, horas: 10 } }).acao, 'DROPAR');
  A.equal(C.planejar({ ...conta({ nivel: 66000, xp: C.xpTotal(66000) }), perfil: 'longo' }).acao, 'DROPAR');
});
test('conta nova nao vai para a Outland: nivel baixo, ou inicial sem o Ao2', () => {
  const em = (nivel, x = {}) => C.planejar({ ...conta({ nivel, xp: C.xpTotal(nivel) }), perfil: 'curto', ...x });
  const ini = (abates, aoe = false) => ({ abates, aoe });
  for (const perfil of ['curto', 'medio', 'longo', 'meu']) for (const nivel of [40, 150, 600, 999]) for (const evento of [undefined, { mult: 1, farm: 2, horas: 10 }]) { const d = em(nivel, { perfil, evento }); A.equal(`${d.acao} ${d.motivo} ${d.alvo.nivel}`, `UPAR novato ${perfil === 'longo' ? 5000 : 1000}`); A.ok(d.horasAlvo > 0); }
  A.equal(em(2550).acao, 'DROPAR'); A.equal(em(600, { nivelOut: 150 }).motivo === 'novato', false);
  for (const perfil of ['curto', 'medio', 'longo', 'meu']) { const d = em(2550, { perfil, inicial: ini(82000) }); A.equal(`${d.acao} ${d.motivo} ${d.faltaAbates}`, 'UPAR ao2 68000'); }
  A.equal(em(2550, { inicial: ini(150000) }).acao, 'DROPAR'); A.equal(em(2550, { inicial: ini(10, true) }).acao, 'DROPAR');
  A.equal(em(600, { abatesOutH: 0 }).acao, 'UPAR'); A.deepEqual(em(600, { abatesOutH: 0, xpHuntH: 0 }).falta, ['a melhor hunt de XP']); A.equal(em(2550, { abatesOutH: 0 }).acao, 'MEDIR');
  A.equal(em(600, { evento: XP }).acao, 'UPAR');
});
test('mostra onde a conta estaria em 30 dias', () => { const { nivel30: x } = C.planejar(conta()); A.equal(x.hunt, C.nivelDoXp(C.xpTotal(2550) + 720e9)); A.ok(x.outland > 2550 && x.outland < 2800 && x.hunt > 3500, JSON.stringify(x)); });
test('prazo digitado vale fora do evento, e sem numeros continua pedindo medicao', () => { A.equal(C.planejar({ ...conta(), perfil: 'meu', dias: 30 }).acao, 'DROPAR'); A.equal(C.planejar({ ...conta({ xpHuntH: 0 }), perfil: 'longo' }).acao, 'MEDIR'); });
