/* ================== PRIVACIDADE: termos, aceite obrigatório e exclusão da conta ================== */
var TERMO_HTML =
  '<h4>1. O que é o Game Aura</h4><p>O Game Aura é um jogo interno, recreativo e sem fins comerciais, criado para integrar e aproximar as pessoas que trabalham na ConectCar e no icarros. Ele é organizado por <b>Tarcísio Buzelin</b> ("organizador") e mantido por um pequeno grupo de administradores do jogo. Não é um sistema oficial da empresa.</p>' +
  '<h4>2. Participação voluntária</h4><p>Participar é opcional. Os resultados, rankings e conquistas do jogo <b>não são usados para avaliação de desempenho</b> nem para qualquer decisão de trabalho. Você pode parar de jogar ou excluir sua conta a qualquer momento.</p>' +
  '<h4>3. Quem pode participar</h4><p>Pessoas convidadas, com cadastro aprovado pela administração do jogo ou com o código de acesso divulgado internamente. Cada pessoa pode ter uma única conta.</p>' +
  '<h4>4. Créditos, carros e prêmios</h4><p>Créditos, carros, garagens e conquistas são <b>virtuais</b>: não têm valor em dinheiro, não podem ser trocados por dinheiro e só existem dentro do jogo. Quando houver brindes, as regras são divulgadas antes. As regras do jogo (pontuação, temporadas, preços) podem mudar para manter o jogo equilibrado.</p>' +
  '<h4>5. Conduta</h4><p>Use nome, apelido e foto respeitosos e verdadeiros. Não é permitido trapacear (scripts, automações, explorar falhas, várias contas) nem usar o jogo para ofender alguém. A administração pode corrigir resultados, suspender ou bloquear contas em caso de abuso.</p>' +
  '<h4>6. O que você envia</h4><p>Ao cadastrar foto, apelido, curiosidades e sugestões, você declara que pode usá-los e autoriza que apareçam dentro do jogo para os outros participantes (foto, apelido e área) ou para a administração (curiosidades e sugestões). As curiosidades podem virar perguntas do quiz "Quem do time…?".</p>' +
  '<h4>7. Disponibilidade</h4><p>O jogo é oferecido como está, pode ter falhas, ficar fora do ar ou ser encerrado a qualquer momento, sem obrigação de manter dados ou créditos.</p>' +
  '<h4>8. Encerramento da conta</h4><p>Você pode excluir sua conta em <b>Perfil › Privacidade e conta</b>. A exclusão apaga seus dados e todo o seu histórico, como descrito na Política de Privacidade.</p>' +
  '<h4>9. Mudanças nestes termos</h4><p>Se o Termo ou a Política mudarem, você verá a versão nova ao entrar no jogo e precisará aceitar de novo para continuar jogando.</p>' +
  '<h4>10. Contato</h4><p>Dúvidas, pedidos ou reclamações: <b>tgbhubs@gmail.com</b>.</p>';

var POLITICA_HTML =
  '<h4>1. Quem cuida dos seus dados</h4><p>O responsável pelos dados tratados no Game Aura é o organizador do jogo, <b>Tarcísio Buzelin</b>. Contato para qualquer assunto de privacidade: <b>tgbhubs@gmail.com</b>.</p>' +
  '<h4>2. Quais dados usamos</h4><ul>' +
  '<li><b>Cadastro:</b> nome e sobrenome, apelido, e-mail, área em que trabalha, foto e, se você quiser, curiosidades sobre você.</li>' +
  '<li><b>Login:</b> o identificador da sua conta Google ou do seu e-mail. A senha (quando você entra com e-mail e senha) fica com o Google Firebase; o jogo não tem acesso a ela.</li>' +
  '<li><b>Jogo:</b> respostas e tempos do quiz, tempos das corridas (rodada, treino e duelo), pontos, partidas do Placa! e do Super Aura, duelos e apostas, créditos, carros, compras, vendas e anúncios, conquistas, temporadas e suas preferências (por exemplo, receber ou não e-mails).</li>' +
  '<li><b>Suporte:</b> sugestões e relatos de problema que você enviar, com a tela em que estava, a versão do app e o tipo de aparelho e navegador.</li>' +
  '<li><b>Registros:</b> data e hora das ações no jogo e do seu aceite destes termos (com o tipo de aparelho e navegador).</li></ul>' +
  '<p>Não coletamos CPF, telefone, endereço, localização nem dados sensíveis (como saúde, religião ou opinião política). Por favor, não coloque esse tipo de informação nas curiosidades ou nas sugestões.</p>' +
  '<h4>3. Para que usamos</h4><ul><li>Criar e manter sua conta e fazer o jogo funcionar.</li><li>Montar rankings, temporadas, conquistas, garagens e o mercado de carros.</li><li>Criar perguntas do quiz a partir das curiosidades do time.</li><li>Enviar e-mails do jogo (boas-vindas, duelos, rodadas, lançamentos, resultados). Você pode desligar em Perfil › Avisos por e-mail.</li><li>Evitar trapaças e manter a segurança.</li><li>Responder sugestões e corrigir problemas.</li><li>Comprovar seu aceite destes termos e, se for o caso, a exclusão da sua conta.</li></ul>' +
  '<h4>4. Base legal</h4><p>Tratamos seus dados com base no seu <b>consentimento</b>, dado ao aceitar estes termos (art. 7º, I, da LGPD), que você pode retirar a qualquer momento excluindo a conta. O registro mínimo de aceite e de exclusão é guardado para o <b>exercício regular de direitos</b> (art. 7º, VI).</p>' +
  '<h4>5. Quem vê e com quem compartilhamos</h4><ul>' +
  '<li><b>Outros participantes:</b> veem seu apelido, primeiro nome, foto, área, pontos, posições nos rankings, conquistas, garagem, partidas, duelos e anúncios.</li>' +
  '<li><b>Administração do jogo:</b> vê também seu nome completo, e-mail, status do cadastro, curiosidades e sugestões, para aprovar cadastros, criar perguntas e cuidar do jogo.</li>' +
  '<li><b>Google (Firebase e Gmail):</b> guarda os dados e roda o jogo (Firebase Authentication, Cloud Firestore e Cloud Functions, com servidores em São Paulo) e envia os e-mails (Gmail). O Google pode processar dados em outros países, com as proteções do próprio Google.</li>' +
  '<li><b>GitHub:</b> hospeda as páginas do site. Ele não recebe seus dados de cadastro, só os registros técnicos comuns de acesso a qualquer site, como o endereço IP.</li></ul>' +
  '<p>Não vendemos seus dados, não usamos para publicidade e não compartilhamos com a área de Pessoas, com gestores nem com terceiros para outras finalidades.</p>' +
  '<h4>6. Por quanto tempo</h4><p>Enquanto sua conta existir. Se o jogo for encerrado, os dados serão apagados. Ao excluir sua conta, apagamos seus dados na hora e trocamos seu nome por "Jogador removido" nos registros que também são de outras pessoas (partidas, duelos, vendas e rankings), para não mudar o resultado delas. Fica apenas um <b>registro mínimo de comprovação</b>: o número de protocolo, as datas de aceite e de exclusão e a versão dos termos, sem nome, e-mail ou foto.</p>' +
  '<h4>7. Seus direitos</h4><p>Você pode, a qualquer momento: ver e corrigir seus dados no Perfil; desligar os e-mails; pedir informações sobre o uso dos seus dados; retirar o consentimento e <b>excluir a conta e todos os seus dados</b> em Perfil › Privacidade e conta. Para outros pedidos, escreva para tgbhubs@gmail.com.</p>' +
  '<h4>8. Segurança</h4><p>O acesso aos dados é controlado por login e por regras que limitam o que cada pessoa pode ler. Os resultados são gravados só pelo servidor do jogo.</p>' +
  '<h4>9. Mudanças</h4><p>Quando esta política mudar, você verá a versão nova ao entrar e precisará aceitar de novo.</p>';

// lembra quais textos completos estão abertos, para não fecharem quando a tela for atualizada
document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('priv-doc')) { S.privAberto = S.privAberto || {}; S.privAberto[d.getAttribute('data-k')] = d.open; } }, true);
function precisaAceite() {
  if (!S.me) return false;
  var a = S.me.aceite;
  return !(a && a.versao === Privacidade.VERSAO);
}
function telaAceite() {
  var ok = !!S.aceiteMarcado;
  return bannerDemo() + '<div class="auth"><div class="wrap">' + wm(44) +
    '<div class="card"><h3>Termo de Adesão e Política de Privacidade</h3>' +
    '<p class="mut small">Para ' + (S.me.aceite ? 'continuar' : 'começar') + ' a jogar, leia e aceite os termos do Game Aura (versão ' + Privacidade.VERSAO + ', de ' + Privacidade.DATA + ').' + (S.me.aceite ? ' Os termos foram atualizados desde o seu último aceite.' : '') + '</p>' +
    '<div class="priv-resumo"><b>Em resumo</b><ul>' +
    '<li>O jogo é interno, recreativo e voluntário. Resultados não são usados para avaliação de desempenho.</li>' +
    '<li>Usamos seu nome, apelido, e-mail, área, foto e seus resultados para fazer o jogo funcionar, montar rankings e enviar e-mails do jogo.</li>' +
    '<li>Outros participantes veem seu apelido, foto, área e resultados. A administração vê também nome completo e e-mail.</li>' +
    '<li>Os dados ficam no Google Firebase e os e-mails saem pelo Gmail. Nada é vendido nem usado para publicidade.</li>' +
    '<li>Você pode excluir sua conta e todos os seus dados quando quiser, no Perfil.</li></ul></div>' +
    '<details class="priv-doc" data-k="termo"' + (S.privAberto && S.privAberto.termo ? ' open' : '') + '><summary>Ler o Termo de Adesão completo</summary>' + TERMO_HTML + '</details>' +
    '<details class="priv-doc" data-k="politica"' + (S.privAberto && S.privAberto.politica ? ' open' : '') + '><summary>Ler a Política de Privacidade completa</summary>' + POLITICA_HTML + '</details>' +
    (S.authErro ? '<div class="err">' + esc(S.authErro) + '</div>' : '') +
    '<label class="priv-ok"><input type="checkbox" id="fAceiteTermos" data-c="aceiteMarcar"' + (ok ? ' checked' : '') + '> <span>Li e aceito o <b>Termo de Adesão</b> e a <b>Política de Privacidade</b> do Game Aura.</span></label>' +
    '<button class="btn lar full" style="margin-top:14px" data-a="aceitarTermos"' + (ok && !S.ocupado ? '' : ' disabled') + '>Aceitar e continuar</button>' +
    '<p class="small" style="text-align:center;margin:12px 0 0"><button class="lnk" data-a="sair">Não aceito, sair</button></p>' +
    '<p class="tiny mut" style="text-align:center;margin:8px 0 0">Sem o aceite você não joga, mas seus dados continuam guardados. Se preferir apagá-los, <button class="lnk tiny" data-a="excluirConta">exclua sua conta</button>.</p></div></div></div>';
}
// caixa de aceite dentro do formulário de cadastro
function aceiteCadastro() {
  return '<label class="priv-ok" style="margin-top:14px"><input type="checkbox" id="fAceite"> <span>Li e aceito o <button class="lnk" type="button" data-a="verTermos" data-v="termo">Termo de Adesão</button> e a <button class="lnk" type="button" data-a="verTermos" data-v="politica">Política de Privacidade</button>.</span></label>';
}
function fmtDataHora(ms) { var d = new Date(ms); return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
// seção do perfil
function secaoPrivacidade() {
  var a = S.me.aceite;
  return '<div class="sec">Privacidade e conta</div><div class="card">' +
    '<div class="row between" style="gap:10px;flex-wrap:wrap"><div style="min-width:0"><b class="small">Termos aceitos</b><div class="tiny mut">' + (a ? 'Versão ' + esc(a.versao) + ' · aceito em ' + fmtDataHora(a.em) + (a.id ? ' · registro ' + esc(a.id.slice(0, 8)) : '') : 'Ainda não aceitos') + '</div></div></div>' +
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn gh sm" data-a="verTermos" data-v="termo">Termo de Adesão</button><button class="btn gh sm" data-a="verTermos" data-v="politica">Política de Privacidade</button></div>' +
    '<div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px"><b class="small">Excluir minha conta e meus dados</b><p class="tiny mut" style="margin:4px 0 10px">Apaga seu cadastro e todo o seu histórico no jogo. Não dá para desfazer.</p>' +
    '<button class="btn sm priv-del" data-a="excluirConta">Excluir minha conta</button></div></div>';
}

var A_PRIV = {
  verTermos: function (v) {
    abrirModal('<h3>' + (v === 'politica' ? 'Política de Privacidade' : 'Termo de Adesão e Uso') + '</h3><p class="tiny mut">Versão ' + Privacidade.VERSAO + ' · ' + Privacidade.DATA + '</p><div class="priv-texto">' + (v === 'politica' ? POLITICA_HTML : TERMO_HTML) + '</div><div class="mact"><button class="btn lar" data-a="fecharModal">Fechar</button></div>');
  },
  aceitarTermos: function () {
    var c = $('#fAceiteTermos'); if (!c || !c.checked) { toast('Marque que você leu e aceita os termos.'); return; }
    S.ocupado = true; S.authErro = ''; R();
    B.chamar('aceitarTermos', { versao: Privacidade.VERSAO, origem: 'popup' }).then(function () { S.aceiteMarcado = false; toast('Obrigado! Bom jogo.'); })
      .catch(function (e) { S.authErro = msgErro(e); }).then(function () { S.ocupado = false; R(); });
  },
  excluirConta: function () {
    abrirModal('<h3>Excluir sua conta?</h3>' +
      '<div class="priv-alerta"><b>Atenção: isso apaga a sua conta inteira.</b> Você vai perder todo o seu histórico: pontos e posições nas rodadas e temporadas, conquistas, garagem, carros, créditos, tempos de treino, partidas, duelos e sugestões. Não dá para desfazer.</div>' +
      '<p class="small">Nos registros que também são de outras pessoas (partidas, duelos, vendas e rankings), seu nome vira "Jogador removido". Fica só um registro mínimo da exclusão, sem nome, e-mail ou foto, com um <b>número de protocolo</b> que você vai receber na tela e por e-mail.</p>' +
      '<p class="small">Se entrar de novo, você começa do zero.</p>' +
      '<label class="f">Para confirmar, digite <b>EXCLUIR</b></label><input class="inp" id="fExcluir" autocomplete="off" autocapitalize="characters" placeholder="EXCLUIR">' +
      '<div class="mact"><button class="btn gh" data-a="fecharModal">Cancelar</button><button class="btn priv-del" data-a="excluirContaConfirma">Sim, excluir tudo</button></div>');
  },
  excluirContaConfirma: function () {
    var v = ($('#fExcluir') || {}).value || '';
    if (v.trim().toUpperCase() !== 'EXCLUIR') { toast('Digite EXCLUIR para confirmar.'); return; }
    var bt = document.querySelector('[data-a="excluirContaConfirma"]'); if (bt) { bt.disabled = true; bt.textContent = 'Excluindo…'; }
    B.chamar('excluirConta', { confirmar: 'EXCLUIR' }).then(function (r) {
      var prot = r && r.protocolo;
      S.protocoloExclusao = prot;
      abrirModal('<h3>Conta excluída</h3><p class="small">Seus dados foram apagados do Game Aura. Guarde o número de protocolo abaixo: com ele você pode confirmar, no futuro, que a exclusão foi feita e quando. Também enviamos uma cópia para o seu e-mail.</p>' +
        '<div class="priv-prot"><span class="tiny mut">Protocolo da exclusão</span><b id="pProt">' + esc(prot || '') + '</b><span class="tiny mut">' + fmtDataHora((r && r.em) || Date.now()) + '</span></div>' +
        '<div class="mact"><button class="btn gh" data-a="copiarProtocolo">Copiar protocolo</button><button class="btn lar" data-a="sairDepoisExcluir">Concluir</button></div>');
    }).catch(function (e) { if (bt) { bt.disabled = false; bt.textContent = 'Sim, excluir tudo'; } toast(msgErro(e)); });
  },
  copiarProtocolo: function () {
    var t = S.protocoloExclusao || '';
    try { navigator.clipboard.writeText(t).then(function () { toast('Protocolo copiado.'); }, function () { toast(t); }); } catch (e) { toast(t); }
  },
  sairDepoisExcluir: function () { fecharModal(); B.sair(); }
};
