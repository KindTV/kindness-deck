window.deck.aoMudar((s) => {
  iconesProprios = s.icones ?? '';
  const l = s.live;
  if (!l || document.activeElement?.matches('select:open')) return;
  const c = s.contas.find((x) => x.id === l.conta), r = s.resumos[l.conta], nick = r?.nick ?? c?.nome, b = s.bonus[l.conta]?.live, p = s.pontos[`${l.conta}|${l.site}|${l.canal}`];
  $('#live-barra').className = c ? cor(c, r) : '';
  document.documentElement.className = `${cena(c)}${r?.noite ? ' noite' : ''}`;
  trocar($('#live-barra'), [l, nick, c?.bonus, b?.como, fraseBonus(b, c?.bonus), p?.v, p?.aprox, s.liveMuda, s.liveFixa], () => [
    el('div', { className: 'linha' }, el('span', { className: `site ${l.site}`, textContent: SITE[l.site] }), el('strong', { textContent: l.nome }), el('span', { className: 'fraco cresce' }, l.acabou ? 'saiu do ar' : `assistindo com ${nick}`),
      l.proxima && comando('proxima', `Ir para ${l.proxima.nome}`, 'Trocar para o próximo canal no ar', () => acao('proximaLive'), 'destaque'),
      comando(s.liveMuda ? 'mudo' : 'som', s.liveMuda ? 'Ligar som' : 'Tirar som', 'Som da live', () => acao('liveMuda')),
      comando('fixar', s.liveFixa ? 'Soltar' : 'Fixar', 'Manter a live na frente das outras janelas', () => acao('liveFixa'), s.liveFixa ? 'ativo' : '')),
    el('div', { className: `linha bonus ${b?.como ?? ''}` }, c && escolheBonus(c), el('strong', { textContent: fraseBonus(b, c?.bonus) || 'bônus ainda não lido' }), el('span', { className: 'fraco cresce', textContent: ['acabando', 'sem'].includes(b?.como) ? 'resgate nos pontos do chat' : '' }),
      el('span', { title: 'O saldo que a página da live mostra', textContent: p ? `${pts(p)} pontos${l.semPontos ? ' na última leitura' : ''}` : l.semPontos ? 'pontos: veja no chat' : 'lendo pontos…' })),
  ]);
});
