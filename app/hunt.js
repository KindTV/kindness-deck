// A extensao "/hunt for PokeIdle", baixada da loja do Firefox na primeira vez. O codigo dela nao vem com o deck.
const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const { net } = require('electron'); const { unzipSync, strFromU8 } = require('fflate'); const { lerHunt } = require('./regras');
const API = 'https://addons.mozilla.org/api/v5/addons/addon/hunt-for-pokeidle/';

const guardada = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'hunt.json'), 'utf8')); } catch { return null; } };

async function atualizar(dir) {
  const info = await (await net.fetch(API)).json();
  const v = info?.current_version, url = v?.file?.url;
  if (!v?.version || !String(url).startsWith('https://addons.mozilla.org/')) throw new Error('a loja não respondeu como esperado');
  const tem = guardada(dir);
  if (tem?.versao === v.version) return tem;
  const bytes = Buffer.from(await (await net.fetch(url)).arrayBuffer());
  if (bytes.length > 20 * 1024 * 1024) throw new Error('arquivo grande demais');
  const [alg, hash] = String(v.file.hash ?? '').split(':');
  if (alg === 'sha256' && crypto.createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error('o arquivo baixado não confere');
  const zip = unzipSync(new Uint8Array(bytes)), arquivos = {};
  for (const [nome, b] of Object.entries(zip)) if (/\.(json|js|css)$/i.test(nome)) arquivos[nome] = strFromU8(b);
  const pronta = lerHunt(arquivos);
  fs.writeFileSync(path.join(dir, 'hunt.json'), JSON.stringify(pronta));
  return pronta;
}
module.exports = { guardada, atualizar };
