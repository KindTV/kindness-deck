// Abrir junto com o Windows. O programa e um arquivo so, que se extrai numa pasta temporaria: o registro precisa
// apontar para o arquivo original, e nao para a copia que esta rodando.
const NOME = 'Kindness Deck';
const opcoes = (env, exe, empacotado) => {
  const arquivo = env.PORTABLE_EXECUTABLE_FILE || (empacotado ? exe : null);
  return arquivo ? { path: arquivo, args: ['--com-o-windows'], name: NOME } : null;
};
const ligado = (app, o) => { if (!o) return false; const s = app.getLoginItemSettings({ path: o.path, args: o.args }); return !!(s.executableWillLaunchAtLogin ?? s.openAtLogin); };
const mudar = (app, o, on) => { if (o) app.setLoginItemSettings({ openAtLogin: on, enabled: on, ...o }); };
module.exports = { opcoes, ligado, mudar };
