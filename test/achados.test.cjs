const test = require('node:test'), A = require('node:assert/strict'); const X = require('../cerebro/achados.js'), R = require('../app/regras.js'), T = require('../app/trava.js');
test('shiny: as três pistas viram um aviso só, com nome, e a captura entra depois', () => {
  const s = new X.Shinies(); let t = 1e12; const velha = { id: 1, em: t - 9e6, shiny: true, nome: 'Velho' };
  A.deepEqual(s.passo('k', { vistos: 3 }, [velha], [{ id: '459', sv: 2, nome: 'Snover' }], t), [], 'o que já existia não avisa');
  A.deepEqual(s.passo('k', { vistos: 4 }, [velha], [{ id: '459', sv: 2, nome: 'Snover' }], t += 1000), [{ tipo: 'apareceu', nome: '' }]);
  A.deepEqual(s.passo('k', { vistos: 6 }, [velha], [{ id: '459', sv: 3, nome: 'Snover' }], t += 4000), [{ tipo: 'nome', nome: 'Snover' }], 'várias bolas no mesmo shiny contam uma vez');
  const nova = { id: 2, em: t, shiny: true, nome: 'Snover', level: 150, quality: 1.3 };
  A.deepEqual(s.passo('k', { vistos: 6 }, [nova, { id: 3, em: t, shiny: false, nome: 'Comum' }, velha], null, t += 1000), [{ tipo: 'capturado', nome: 'Snover', nivel: 150, q: 1.3 }]);
  A.deepEqual(s.passo('k', { vistos: 6 }, [nova], [{ id: '459', sv: 3, nome: 'Snover' }], t += 1000), []);
  A.deepEqual(s.passo('k', { vistos: 0 }, [nova], null, t += 9e5), [], 'zerar a sessão não avisa');
  A.equal(s.passo('k', { vistos: 1 }, [nova], null, t += 1000).length, 1);
  A.deepEqual(s.passo('outra', { vistos: 9 }, [{ id: 7, em: t, shiny: true, nome: 'X' }], null, t), [], 'trocar de conta não avisa');
});
test('shiny: apareceu e foi pego ficam numa linha', () => { const l = []; A.ok(R.anotarShiny(l, 'c1', { tipo: 'apareceu', nome: '' }, 1e6)); A.equal(R.anotarShiny(l, 'c1', { tipo: 'nome', nome: 'Snover' }, 1e6 + 5000), null); A.equal(l[0].nome, 'Snover'); A.ok(R.anotarShiny(l, 'c1', { tipo: 'capturado', nome: 'Snover', nivel: 150 }, 1e6 + 9000)); A.equal(l.length, 1); A.equal(l[0].tipo, 'capturado'); R.anotarShiny(l, 'c2', { tipo: 'apareceu' }, 1e6 + 9000); A.equal(l.length, 2); A.match(R.textoShiny(l[0], 'Kindness').titulo, /Shiny capturado: Snover/); });
test('preços: o que eu digito > mercado > guia, e o menor entre média e anúncio', () => {
  A.equal(X.lerPreco('1.234'), 1234); A.equal(X.lerPreco('7,5'), 7.5); A.equal(X.lerPreco('7,125', 7), 7.125); A.equal(X.lerPreco('1,234', 1000), 1234); A.equal(X.lerPreco('—'), null);
  const P = { token: 7, chave: 180, shiny: 80, bike: 125, osso: 11 }, t = 1e12; let m = R.somarMercado({}, { token: { anuncio: 9, media: 8 }, chave: { anuncio: 150 }, lixo: { media: 1 }, osso: { media: -3 } }, t);
  A.deepEqual(Object.keys(m), ['token', 'chave']); const r = X.precosDe({ bike: 99 }, m, P, t); A.deepEqual(r.precos, { token: 8, chave: 150, shiny: 80, bike: 99, osso: 11 }); A.equal(r.fonte.token.de, 'mercado'); A.equal(r.fonte.bike.de, 'meu'); A.equal(r.fonte.osso.de, 'padrao');
  A.equal(X.precosDe({}, m, P, t + 8 * 864e5).precos.token, 7, 'preço velho sai');
});
test('trava: guarda só o resumo, confere e segura quem chuta', () => {
  const t = T.criar('4821', 15); A.ok(!JSON.stringify(t).includes('4821')); A.ok(T.confere(t, '4821')); A.ok(!T.confere(t, '4822')); A.ok(!T.confere(t, '')); A.ok(!T.confere(null, '4821')); A.deepEqual(T.sanear(t), t); A.equal(T.sanear({ sal: 'x' }), null); A.ok(!T.valido('12a4') && !T.valido('123'));
  const p = new T.Porteiro(); for (let i = 0; i < 4; i++) A.deepEqual(p.tentar(t, '0000', 1000), { ok: false }); A.equal(p.tentar(t, '0000', 1000).espera, 30); A.equal(p.tentar(t, '4821', 5000).ok, false); A.ok(p.tentar(t, '4821', 32000).ok);
});

test('live: lê o saldo como a página escreve e sabe quando o bônus escolhido acaba', () => {
  const { lerPontos } = require('../app/pontos.js'); A.deepEqual(lerPontos('1.250'), { v: 1250, aprox: false }); A.deepEqual(lerPontos('Saldo: 1,250 pontos'), { v: 1250, aprox: false }); A.deepEqual(lerPontos('1,2 mil'), { v: 1200, aprox: true }); A.deepEqual(lerPontos('12.5K'), { v: 12500, aprox: true }); A.equal(lerPontos('sem número'), null);
  const t = 1e12, l = { twitch: { vinculado: true, bonus: { xp: t + 3e5 } }, kick: { vinculado: false, bonus: { xp: t + 9e6 } } };
  A.equal(R.situacaoDoBonus(l, 'xp', null, t).como, 'acabando'); A.equal(R.situacaoDoBonus(l, 'shiny', null, t).como, 'sem'); A.equal(R.situacaoDoBonus(l, 'xp', 'kick', t).como, 'vincular'); A.equal(R.situacaoDoBonus(null, 'xp', null, t), null);
  const c = R.sanear({ contas: [{ id: 'c1', bonus: 'hack' }], pontos: { 'c1|twitch|matta': { v: 5, em: 1 }, 'c9|twitch|x': { v: 5, em: 1 }, 'c1|outro|abc': { v: 5, em: 1 } } }); A.equal(c.contas[0].bonus, 'xp'); A.deepEqual(Object.keys(c.pontos), ['c1|twitch|matta']);
});

test('placar de shiny: hoje e conta toda', () => {
  const t = new Date(2026, 11, 31, 20).getTime(); let p = R.marcarPlacar(null, { v: 14, c: 6 }, t); A.deepEqual(R.placarShiny(p, [], 'c1', t), { hoje: { v: 0, c: 0 }, total: { v: 14, c: 6 } });
  p = R.marcarPlacar(p, { v: 17, c: 7 }, t + 1e6); A.deepEqual(R.placarShiny(p, [], 'c1', t + 1e6).hoje, { v: 3, c: 1 }); const am = t + 864e5; p = R.marcarPlacar(p, { v: 18, c: 7 }, am); A.deepEqual(R.placarShiny(p, [], 'c1', am).hoje, { v: 1, c: 0 }, 'virou o dia');
  A.deepEqual(R.placarShiny(null, [{ id: 'c1', em: t, tipo: 'capturado' }, { id: 'c1', em: t, tipo: 'apareceu' }, { id: 'c2', em: t, tipo: 'apareceu' }, { id: 'c1', em: t - 2 * 864e5, tipo: 'capturado' }], 'c1', t), { hoje: { v: 2, c: 1 }, total: null }, 'sem Pokédex, vale o anotado'); A.equal(R.marcarPlacar(p, null, t), p); });
