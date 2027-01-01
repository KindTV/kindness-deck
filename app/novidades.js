// O que mudou em cada versao, para mostrar dentro do deck. A mais nova primeiro. Toda versao publicada precisa de uma entrada (ha teste).
const { maisNova } = require('./atualizar');
const LISTA = [
  { versao: '1.0.0-beta.12', itens: ['Seu plano, na aba Hunt: escolha curto, médio ou longo prazo para cada conta, e o UPAR ou DROPAR segue a sua escolha', 'Com evento de XP na tela, o deck manda upar até ele acabar, em qualquer plano', 'O plano longo manda upar até o nível 5.000 e só então começa a dropar. Esse nível muda em Mercado, nos Ajustes do cálculo', 'Conta nova não é mais mandada para a Outland cedo demais: só a partir do nível 1.000 (dá para mudar) e, se quem caça é o seu inicial, depois do Ao2', 'Mostra em que nível a conta estaria em 30 dias upando e em 30 dias na Outland', 'Quem cria uma conta nova pelo deck agora entra com a indicação do KindTV. Para quem já tem conta, nada muda'] },
  { versao: '1.0.0-beta.11', itens: ['Bestiário: quanto falta para o próximo bônus do pokémon que você está caçando, e em quanto tempo', 'O bônus que você já tem em cada tipo, e as espécies que estão mais perto de subir'] },
  { versao: '1.0.0-beta.10', itens: ['A aba Preços virou Mercado: mostra onde a diferença de preço cobre a taxa, em Coins e em Gemas, e tem uma conta de revenda', 'Para usar, abra o Mercado do jogo na aba Itens. O deck só lê a tela: quem compra e anuncia é você'] },
  { versao: '1.0.0-beta.9', itens: ['O shiny que apareceu ou foi capturado agora aparece desenhado, na lista da aba Shiny e no cartão para postar', 'O cartão sai com as cores normais mesmo com o Night Mode ligado'] },
  { versao: '1.0.0-beta.8', itens: ['Depois de atualizar, o deck mostra o que mudou. Para rever, clique no número da versão, na barra de baixo'] },
  { versao: '1.0.0-beta.7', itens: [
    'O painel lateral agora é dividido em abas: Hunt, Shiny, Lives, Diário e Preços',
    'Lives: seus pontos em cada canal da Twitch e da Kick. O saldo aparece depois que você abre o canal pelo deck',
    'Diário: XP, níveis, capturas, Gemas e shinies de cada dia',
    'Resumo por conta do que aconteceu enquanto você estava fora',
    'Cartão para postar, com a raridade e a nota do seu shiny'] },
  { versao: '1.0.0-beta.6', itens: ['Corrigida a atualização pelo próprio deck'] },
  { versao: '1.0.0-beta.3', itens: ['Primeira versão pública: UPAR ou DROPAR por conta, alerta de shiny, modo economia, trava com PIN e 18 cenários'] },
];
/** As novidades de quem veio de `anterior`, somando as versoes puladas. Sem saber de onde veio, so as da versao atual. */
function desde(anterior, atual) {
  const ate = LISTA.filter((x) => !maisNova(x.versao, atual));
  return (anterior ? ate.filter((x) => maisNova(x.versao, anterior)) : ate.slice(0, 1)).slice(0, 6);
}
module.exports = { LISTA, desde };
