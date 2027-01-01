// O canal de quem faz o deck. So le a lista publica de videos do YouTube, no maximo a cada 6 h; nao envia nada das contas.
const CANAL = { nome: 'KindTV', url: 'https://www.youtube.com/@KindTVbr', id: 'UCbAjrTufwBVf8h5Hp0U5xVQ', indicacao: 'GRUC464' };
const feed = () => process.env.DECK_TESTE ? process.env.DECK_TESTE_FEED : `https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL.id}`;
const texto = (t) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]).slice(0, 120);
/** O video mais novo do feed, ou null. */
function lerFeed(xml) {
  const e = /<entry>([\s\S]*?)<\/entry>/.exec(String(xml ?? ''))?.[1];
  const id = /<yt:videoId>([\w-]{11})<\/yt:videoId>/.exec(e ?? '')?.[1], titulo = /<title>([^<]*)<\/title>/.exec(e ?? '')?.[1], em = Date.parse(/<published>([^<]+)<\/published>/.exec(e ?? '')?.[1] ?? '');
  return id && titulo && em ? { id, titulo: texto(titulo), em } : null;
}
const idValido = (v) => (/^[\w-]{11}$/.test(v ?? '') ? v : null);
/** So chama de novo o que saiu ha menos de 7 dias e a pessoa ainda nao abriu. */
const ehNovo = (video, visto, agora) => !!video && video.id !== visto && agora - video.em < 7 * 86400000;
const link = (video) => (idValido(video?.id) ? `https://www.youtube.com/watch?v=${video.id}` : CANAL.url);
async function ultimo(buscar) { const onde = feed(); if (!onde) return null; try { const r = await buscar(onde); return r.ok ? lerFeed(await r.text()) : null; } catch { return null; } }
module.exports = { CANAL, lerFeed, ehNovo, link, idValido, ultimo };
