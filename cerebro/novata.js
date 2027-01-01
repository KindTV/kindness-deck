// Conta nova com a indicacao do canal. So age quando a pessoa esta criando a conta: abriu a aba "Criar conta" do jogo, ou esta
// escolhendo o nick depois de entrar pelo Google ou Discord. Login de conta que ja existe nunca passa por aqui.
// O painel do deck avisa. Indicacao de outra pessoa, se ja houver, fica como esta.
(function () {
  const D = globalThis.__cerebroDeck; if (!D || !(D.novata || D.reabrir)) return;
  const ve = (s) => { const x = document.querySelector(s); return !!x && x.getClientRects().length > 0; };
  const tem = () => { try { return localStorage.getItem('pokeidle_ref'); } catch { return 'sem acesso'; } };
  let pedi = false;
  const novata = (onde) => { if (!D.novata || pedi || tem()) return; pedi = true; D.novata(onde); };
  document.addEventListener('click', (e) => { if (e.isTrusted && e.target?.closest?.('.login-aba[data-aba="criar"]')) novata('criar'); }, true);
  let voltas = 0;
  const t = setInterval(() => {
    // Depois de abrir pelo link, a pagina volta na aba "Entrar": devolve a pessoa para a que ela tinha escolhido.
    if (D.reabrir && ve('#login-abas')) { const b = document.querySelector('.login-aba[data-aba="criar"]'); D.reabrir = false; if (b && !b.classList.contains('on')) b.click(); }
    if (ve('#nick-novo')) novata('nick');
    if (++voltas > 2400) clearInterval(t);
  }, 500);
})();
