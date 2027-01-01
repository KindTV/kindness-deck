<p align="center"><img src="imagens/logo.png" width="140" alt="Máscara do KindTV"></p>

# Kindness Deck

Deck gratuito para jogar PokeIdle com até 4 contas numa janela só. Feito pelo canal [KindTV](https://www.youtube.com/@KindTVbr).

**[Baixar para Windows](https://github.com/KindTV/kindness-deck/releases/latest)** (Windows 10 ou 11, 64 bits). Não precisa instalar: é só abrir o arquivo.

> Versão beta. Se algo der errado, abra uma [issue](https://github.com/KindTV/kindness-deck/issues) com um print.

## O que ele faz

- **Liga junto com o PC:** ao ligar ou reiniciar o PC ele liga junto pra vc não perder XP (Opcional).
- **UPAR ou DROPAR:** calcula por conta o que rende mais agora e em qual hunt.
- **Alerta de shiny:** avisa na tela e no Windows, e conta quantos apareceram e quantos você pegou.
- **Modo economia:** esconde os jogos e gasta menos memória enquanto as contas caçam.
- **Trava com PIN:** tranca a tela do deck.
- **Cenários:** o fundo e as cores mudam com o tipo do pokémon que você está caçando.

![Os 18 cenários, um por tipo](imagens/cenarios.png)

## O Windows mostrou um aviso azul?

É normal: o programa ainda não tem assinatura digital, que é paga. Clique em **Mais informações** e depois em **Executar assim mesmo**. Baixe sempre por esta página, nunca por arquivo que alguém te mandou.

## Suas contas

- O login é feito na página do próprio jogo. O deck não lê a sua senha.
- As sessões ficam só no seu PC, em `%APPDATA%\Cerebro Deck`. Nunca mande essa pasta para ninguém.
- O deck não envia dados das suas contas. Ele se conecta ao jogo, à loja do Firefox (para baixar a extensão de previsões), ao GitHub (para ver se há versão nova) e ao YouTube (para ver se há vídeo novo). As lives só abrem quando você clica.
- O botão **Criar conta nova** usa o link de indicação do KindTV. Quem cria conta por ele apoia o canal, sem custo.

## Regras do jogo

O deck só lê e avisa. Ele não joga, não clica, não troca de hunt e não compra nada por você, como pede a seção 5 dos [Termos do PokeIdle](https://pokeidle.io/terms). O jogo é para maiores de 18 anos, com no máximo 4 contas por pessoa e por internet, e sem VPN.

## Para quem programa

O código está aqui para qualquer pessoa conferir.

```
npm install
npm test
npm start
npx electron-builder --win --x64
```

Os cenários e ícones são originais, gerados por `arte/cenas.py` e `arte/icones.py`. As fontes Nunito e Pixelify Sans usam a licença OFL, incluída em `ui/fontes`. As previsões vêm da extensão [/hunt for PokeIdle](https://addons.mozilla.org/firefox/addon/hunt-for-pokeidle/), de outro autor, que o deck baixa da loja oficial e não redistribui.

## Aviso

Projeto de fã, gratuito e não oficial. Sem ligação com o PokeIdle, a Nintendo, a Game Freak, a Creatures ou a The Pokémon Company.
