// Atualizacao do deck, sempre a pedido da pessoa. As versoes saem do GitHub do projeto; o arquivo so e aceito
// se o sha256 conferir com o que o GitHub publica.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const REPO = 'KindTV/kindness-deck'; // "usuario/projeto" no GitHub. Vazio: nao procura na internet.
const LIMITE = 400 * 1024 * 1024;
const repo = () => (process.env.DECK_TESTE ? process.env.DECK_TESTE_REPO ?? '' : REPO);
const api = () => (process.env.DECK_TESTE ? process.env.DECK_TESTE_API : 'https://api.github.com');
const daqui = (u) => (process.env.DECK_TESTE ? String(u).startsWith(`${process.env.DECK_TESTE_API}/`) : String(u).toLowerCase().startsWith(`https://github.com/${repo()}/releases/download/`.toLowerCase()));

const partes = (v) => { const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9a-z.-]+))?$/i.exec(String(v ?? '').trim()); return m && { n: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ? m[4].split('.') : null }; };
/** `a` e mais nova que `b`? Versao final vale mais que a beta dela. */
function maisNova(a, b) {
  const x = partes(a), y = partes(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x.n[i] !== y.n[i]) return x.n[i] > y.n[i];
  if (!x.pre || !y.pre) return !x.pre && !!y.pre;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i], q = y.pre[i];
    if (p === q) continue;
    if (p === undefined || q === undefined) return q === undefined;
    return /^\d+$/.test(p) && /^\d+$/.test(q) ? Number(p) > Number(q) : p > q;
  }
  return false;
}
/** O que interessa de uma versao do GitHub, ou null se ela nao serve. */
function lerVersao(j, atual) {
  const a = (j?.assets ?? []).find((x) => /^Kindness-Deck[\w.-]*\.exe$/i.test(x?.name ?? '')), sha = /^sha256:([0-9a-f]{64})$/i.exec(a?.digest ?? '')?.[1]?.toLowerCase();
  if (!a || !sha || j.draft || j.prerelease || !maisNova(j.tag_name, atual) || !daqui(a.browser_download_url) || !(a.size > 0 && a.size < LIMITE)) return null;
  const notas = String(j.body ?? '').split(/\r?\n/).map((l) => l.replace(/^[\s#>*+-]+/, '').replace(/[*_`]/g, '').trim()).filter(Boolean).slice(0, 10).map((l) => l.slice(0, 200));
  return { versao: String(j.tag_name).replace(/^v/i, ''), url: a.browser_download_url, tamanho: a.size, sha, notas };
}
async function procurar(buscar, atual) {
  if (!repo()) return null;
  const r = await buscar(`${api()}/repos/${repo()}/releases/latest`, { headers: { accept: 'application/vnd.github+json' } });
  if (r.status === 404) return null; // ainda nao ha versao publicada
  if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`);
  return lerVersao(await r.json(), atual);
}
/** Baixa na pasta de dados e confere antes de aceitar. */
async function baixar(buscar, nova, final, aoAndar = () => {}) {
  const destino = `${final}.parte`; fs.mkdirSync(path.dirname(final), { recursive: true }); const r = await buscar(nova.url);
  if (!r.ok || !r.body) throw new Error(`o download respondeu ${r.status}`);
  const conta = crypto.createHash('sha256'), f = await fs.promises.open(destino, 'w'); let n = 0, comeco = null;
  try {
    for await (const pedaco of r.body) { const b = Buffer.from(pedaco); comeco ??= b.subarray(0, 2).toString('latin1'); n += b.length; if (n > nova.tamanho) throw new Error('o arquivo veio maior que o esperado'); conta.update(b); await f.write(b); aoAndar(n / nova.tamanho); }
    await f.close();
    if (n !== nova.tamanho || conta.digest('hex') !== nova.sha || comeco !== 'MZ') throw new Error('o arquivo baixado não confere com o publicado');
  } catch (e) { await f.close().catch(() => {}); fs.rmSync(destino, { force: true }); throw e; }
  fs.rmSync(final, { force: true }); fs.renameSync(destino, final); return final;
}
// O Windows segura o arquivo do programa enquanto ele esta aberto: nao da para renomear nem sobrescrever.
// Entao o novo e baixado na pasta de dados, o deck fecha e abre por la, e o novo se copia por cima do antigo,
// que a essa altura ja fechou. Na proxima vez a pessoa abre pelo arquivo de sempre, ja atualizado.
const pastaNova = (dados) => path.join(dados, 'atualizacao');
const arquivoNovo = (dados, versao) => path.join(pastaNova(dados), `Kindness-Deck-${String(versao).replace(/[^\w.-]/g, '')}.exe`);
const recado = (dados) => path.join(pastaNova(dados), 'troca.json');
/** Anota para o novo qual arquivo ele deve substituir. */
const combinar = (dados, alvo) => fs.writeFileSync(recado(dados), JSON.stringify({ alvo }));
/** Estou rodando da pasta de atualizacao? Devolve o arquivo que a pessoa usa; senao, null. */
function alvoDaTroca(dados, rodando) {
  if (!rodando || path.resolve(path.dirname(rodando)).toLowerCase() !== path.resolve(pastaNova(dados)).toLowerCase()) return null;
  try { const { alvo } = JSON.parse(fs.readFileSync(recado(dados), 'utf8')); return typeof alvo === 'string' && path.isAbsolute(alvo) && /\.exe$/i.test(alvo) && path.resolve(alvo).toLowerCase() !== path.resolve(rodando).toLowerCase() ? alvo : null; } catch { return null; }
}
/** Copia ao lado e so entao troca: o arquivo da pessoa nunca fica pela metade. Insiste, porque o antigo demora a fechar e o OneDrive pode estar lendo. */
async function instalar(rodando, alvo, { vezes = 90, pausa = 2000 } = {}) {
  const meio = `${alvo}.baixando`; let erro;
  for (let i = 0; i < vezes; i++) {
    try { await fs.promises.copyFile(rodando, meio); await fs.promises.rename(meio, alvo); return; }
    catch (e) { erro = e; if (e.code === 'ENOENT' && !fs.existsSync(path.dirname(alvo))) break; await new Promise((r) => setTimeout(r, pausa)); }
  }
  fs.rmSync(meio, { force: true }); throw erro;
}
const limpar = (exe, dados) => { for (const a of [`${exe}.antigo`, `${exe}.baixando`, pastaNova(dados)]) try { fs.rmSync(a, { force: true, recursive: true }); } catch { /* ainda em uso: fica para a proxima */ } };
const marca = (exe) => { try { const s = fs.statSync(exe); return `${s.size}|${Math.round(s.mtimeMs)}`; } catch { return null; } };
module.exports = { REPO, maisNova, lerVersao, procurar, baixar, arquivoNovo, combinar, alvoDaTroca, instalar, limpar, marca };
