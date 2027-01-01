// Atualizacao do deck, sempre a pedido da pessoa. As versoes saem do GitHub do projeto; o arquivo so e trocado
// se o sha256 conferir com o que o GitHub publica. O deck antigo so e apagado depois que o novo abre.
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
/** Baixa ao lado do programa e confere antes de aceitar. */
async function baixar(buscar, nova, exe, aoAndar = () => {}) {
  const destino = `${exe}.baixando`, r = await buscar(nova.url);
  if (!r.ok || !r.body) throw new Error(`o download respondeu ${r.status}`);
  const conta = crypto.createHash('sha256'), f = await fs.promises.open(destino, 'w'); let n = 0, comeco = null;
  try {
    for await (const pedaco of r.body) { const b = Buffer.from(pedaco); comeco ??= b.subarray(0, 2).toString('latin1'); n += b.length; if (n > nova.tamanho) throw new Error('o arquivo veio maior que o esperado'); conta.update(b); await f.write(b); aoAndar(n / nova.tamanho); }
    await f.close();
    if (n !== nova.tamanho || conta.digest('hex') !== nova.sha || comeco !== 'MZ') throw new Error('o arquivo baixado não confere com o publicado');
  } catch (e) { await f.close().catch(() => {}); fs.rmSync(destino, { force: true }); throw e; }
  return destino;
}
/** Troca o programa. O Windows deixa renomear um exe aberto, mas nao sobrescrever. Se falhar, desfaz. */
function trocarArquivo(exe) {
  const velho = `${exe}.antigo`, novo = `${exe}.baixando`;
  fs.rmSync(velho, { force: true });
  fs.renameSync(exe, velho);
  try { fs.renameSync(novo, exe); } catch (e) { fs.renameSync(velho, exe); throw e; }
}
const limpar = (exe) => { for (const s of ['.antigo', '.baixando']) try { fs.rmSync(`${exe}${s}`, { force: true }); } catch { /* o antigo ainda esta fechando: fica para a proxima */ } };
const marca = (exe) => { try { const s = fs.statSync(exe); return `${s.size}|${Math.round(s.mtimeMs)}`; } catch { return null; } };
module.exports = { REPO, maisNova, lerVersao, procurar, baixar, trocarArquivo, limpar, marca };
