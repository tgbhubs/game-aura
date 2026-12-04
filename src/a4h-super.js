/* ================== SUPER AURA (cartas no estilo Super Trunfo) ==================
   Mesa pública em mesas/{id} (tipo "super"); a carta do topo da sua pilha em maos/{id}_{uid}. Toda jogada passa pelo servidor. */
var SP = null;
var SA_COR = ['#B8860B', '#17935F', '#2F7FE0', '#7B4FD6', '#EC7000', '#D23F3F', '#0E2A6B', '#B8860B'];
function saNome(id) { return id === SuperAura.SUPER ? 'Super Aura' : ((Garagem.CATALOGO[id] || {}).nome || id); }
function saFoto(id) { var f = window.FOTOS_CARROS && FOTOS_CARROS[id]; return f ? '<img src="' + f.foto + '" alt="">' : ''; }
function superMesas() { return Object.keys(D.mesas).filter(function (k) { return D.mesas[k].tipo === 'super'; }); }

/* ---------- cartas ---------- */
// opts: {jogar: true} atributos viram botões; {atr: 'vel'} destaca um atributo; cls: classes extras
function saCarta(id, opts) {
  opts = opts || {};
  var c = SuperAura.carta(id); if (!c) return '';
  var h = '<div class="sa-c' + (c.super ? ' sup' : '') + (opts.cls ? ' ' + opts.cls : '') + '" style="--g:' + SA_COR[c.grupo] + '">' +
    '<div class="sa-h"><span class="sa-cod">' + c.cod + '</span><b>' + esc(saNome(id)) + '</b></div><div class="sa-f">' + saFoto(id) + '</div><div class="sa-at">';
  SuperAura.ATRS.forEach(function (a) {
    var on = opts.atr === a.k, tag = opts.jogar ? 'button' : 'div';
    h += '<' + tag + ' class="sa-a' + (on ? ' on' : '') + '"' + (opts.jogar ? ' data-a="superEscolher" data-v="' + a.k + '"' : '') + '><span>' + a.e + ' ' + a.nome + (a.menor ? ' <i>menor vence</i>' : '') + '</span><b>' + SuperAura.valorTxt(id, a.k) + '</b></' + tag + '>';
  });
  h += '</div>' + (c.super ? '<div class="sa-sup">★ Vence todas, menos as cartas A</div>' : '') + '</div>';
  return h;
}
// carta pequena da revelação: só o atributo escolhido
function saMini(id, atr, cls) {
  var c = SuperAura.carta(id);
  return '<div class="sa-m' + (c.super ? ' sup' : '') + (cls ? ' ' + cls : '') + '" style="--g:' + SA_COR[c.grupo] + '"><div class="sa-h"><span class="sa-cod">' + c.cod + '</span><b>' + esc(saNome(id)) + '</b></div><div class="sa-f">' + saFoto(id) + '</div>' +
    '<div class="sa-v">' + (c.super ? '★ SUPER' : SuperAura.valorTxt(id, atr)) + '</div></div>';
}
function saVerso(n) { return '<div class="sa-verso"><span>SUPER<br>AURA</span>' + (n != null ? '<i>' + n + '</i>' : '') + '</div>'; }
function saLeque() { return '<span class="sa-leque">' + saMini('vento', 'vel') + saMini(SuperAura.SUPER, 'vel') + saMini('besouro', 'vel') + '</span>'; }

/* ---------- aba Jogar e Início ---------- */
function secaoSuper() {
  var me = S.user.uid, ids = superMesas().filter(function (k) { var m = D.mesas[k]; return m.status === 'aguardando' || m.uids.indexOf(me) >= 0; });
  ids.sort(function (a, b) { var A1 = D.mesas[a], B1 = D.mesas[b]; return (B1.uids.indexOf(me) >= 0) - (A1.uids.indexOf(me) >= 0) || (B1.atualizadaEm || 0) - (A1.atualizadaEm || 0); });
  var h = '<div class="sec" id="sec-super">Super Aura · cartas</div><div class="card sa-card"><div class="row" style="gap:12px;align-items:center">' + saLeque() +
    '<div style="flex:1;min-width:0"><h3 style="margin:0 0 2px">Quem tem o carro mais forte?</h3><p class="small mut" style="margin:0">Escolha um atributo e leve as cartas da mesa. 28 cartas, de 2 a 4 pessoas, partidas de 5 minutos.</p></div></div>' +
    '<button class="btn lar full" style="margin-top:12px" data-a="superCriar">Jogar Super Aura</button>';
  ids.forEach(function (k) {
    var m = D.mesas[k], minha = m.uids.indexOf(me) >= 0, dono = jogDe(m.dono, null) || m.jogadores[0];
    var st = (m.temRobo ? '<span class="tag" style="margin-right:4px">🤖 com robôs</span>' : '') + (m.status === 'aguardando' ? '<span class="tag nv">' + m.jogadores.length + ' de ' + m.lugares + ' lugares</span>' : '<span class="tag ok">Em jogo</span>');
    h += '<div class="pl-mesa"><div class="pl-avs">' + m.jogadores.slice(0, 4).map(function (j) { return avJ(j, 'sm'); }).join('') + '</div>' +
      '<div style="flex:1;min-width:0"><b class="small">Mesa de ' + esc(nomeExib(dono)) + '</b><div>' + st + '</div></div>' +
      (minha ? '<button class="btn sm' + (m.status === 'jogando' ? ' lar' : '') + '" data-a="superAbrir" data-v="' + k + '">' + (m.status === 'aguardando' ? 'Ver mesa' : 'Abrir') + '</button>' : '<button class="btn sm lar" data-a="superEntrar" data-v="' + k + '">Entrar</button>') +
      (ehAdm() && !minha ? '<button class="lnk tiny" data-a="superFecharMesa" data-v="' + k + '">Fechar</button>' : '') + '</div>';
  });
  var tid = tempAtivaId(), rk = tid ? calcSuper(tid).slice(0, 3) : [];
  if (rk.length) h += '<div class="sa-rk"><span class="tiny mut">Mais vitórias na temporada</span>' + rk.map(function (x) { var j = jogDe(x.uid, x); return '<span class="row" style="gap:6px;align-items:center">' + avatar(j, x.uid, 'sm') + '<b class="small">' + esc(nomeExib(j)) + '</b><span class="tiny mut">' + x.vitorias + 'V</span></span>'; }).join('') + '</div>';
  return h + '</div>';
}
function cartaoSuperInicio() {
  var me = S.user.uid, minhas = superMesas().filter(function (k) { return D.mesas[k].uids.indexOf(me) >= 0 && D.mesas[k].status !== 'aguardando'; }).length;
  var abertas = superMesas().filter(function (k) { var m = D.mesas[k]; return m.status === 'aguardando' && m.uids.indexOf(me) < 0; }).length;
  var sub = minhas ? 'Você tem partida em andamento' : abertas ? abertas + ' mesa' + (abertas > 1 ? 's' : '') + ' esperando gente' : 'Cartas no estilo Super Trunfo';
  return '<button class="pvez pl-ini sa-ini" data-a="superIr">' + saLeque() + '<span style="flex:1;text-align:left"><b>Super Aura · cartas</b><span>' + sub + '</span></span><span class="tag nv">Jogar</span></button>';
}

/* ---------- abrir / fechar ---------- */
function abrirSuper(mid) {
  if (typeof fecharMesaPlaca === 'function') fecharMesaPlaca(true);
  fecharSuper(true);
  SP = { mid: mid, mesa: null, carta: null, n: 0, unsub: [], revVista: 0 };
  var uid = S.user.uid;
  SP.unsub.push(B.ouvirDoc('mesas/' + mid, function (m) {
    if (!SP || SP.mid !== mid) return;
    var antes = SP.mesa; SP.mesa = m; superEventos(antes, m); desenharSuper(); agendarSuperRobo();
  }));
  SP.unsub.push(B.ouvirDoc('maos/' + mid + '_' + uid, function (d) {
    if (!SP || SP.mid !== mid) return;
    SP.carta = d && d.cartas && d.cartas[0] || null; SP.n = (d && d.n) || 0; desenharSuper();
  }));
  SP.relogio = setInterval(tiqueSuper, 1000);
  if (B.superRobos) B.superRobos(mid);
  abrirOv('<div class="pmesa"><div class="loading" style="color:#fff"><div class="spin"></div><div>Abrindo a mesa…</div></div></div>');
  $('#ov').classList.add('pl', 'sa');
}
function fecharSuper(semRender) {
  if (!SP) return;
  fecharShow(); limpar(SP.unsub); clearInterval(SP.relogio); clearTimeout(SP.tRobo); SP = null;
  var o = $('#ov'); o.className = ''; o.innerHTML = ''; document.body.style.overflow = '';
  if (!semRender) R();
}
/* revelação da rodada: quem escolheu, qual atributo, as cartas, quem levou e de quem é a próxima vez.
   Fica num elemento próprio (fora do #ov) para a animação não reiniciar quando a mesa é redesenhada. */
var SA_SHOW_MS = 4800;
function mostrarRodada(m) {
  fecharShow();
  var rv = m.rev, me = S.user.uid, a = SuperAura.ATR[rv.atr];
  var jDe = function (u) { return m.jogadores.filter(function (x) { return x.uid === u; })[0] || {}; };
  var nomeDe = function (u) { return u === me ? 'Você' : nomeJ(jDe(u)); };
  var nCartas = rv.ordem.length, res, cls;
  if (rv.venc) {
    res = (rv.regra === 'super' ? '★ SUPER AURA! ' : rv.regra === 'superA' ? 'Uma carta A derrubou o Super Aura! ' : '') + (rv.venc === me ? 'Você venceu a rodada!' : esc(nomeDe(rv.venc)) + ' venceu a rodada');
    cls = rv.venc === me ? 'ganhei' : 'perdi';
  } else { res = 'Empate! As cartas vão para o monte'; cls = 'empate'; }
  var prox = m.status === 'fim' ? '<b>Fim de partida!</b>' : 'Próxima vez: ' + (m.uids[m.vez] === me ? '<b class="eu">VOCÊ escolhe</b>' : '<b>' + esc(nomeDe(m.uids[m.vez])) + '</b>');
  var quem = rv.por === me ? 'Você' : esc(nomeDe(rv.por));
  var el = document.createElement('div');
  el.className = 'sa-show ' + cls;
  el.setAttribute('data-a', 'superFecharShow');
  el.innerHTML = '<div class="sa-sh-in">' +
    '<div class="sa-sh1">' + avJ(jDe(rv.por), 'sm') + '<span>' + (rv.auto ? 'Tempo esgotado: o jogo escolheu por <b>' + quem + '</b>' : '<b>' + quem + '</b> escolheu') + '</span></div>' +
    '<div class="sa-sh-atr">' + a.e + ' ' + a.nome + '<small>' + (a.menor ? 'O MENOR VENCE' : 'O MAIOR VENCE') + '</small></div>' +
    '<div class="sa-sh-cards">' + rv.ordem.map(function (u, i) {
      var c = rv.venc === u ? 'ganhou' : (rv.empate || []).indexOf(u) >= 0 ? 'empatou' : 'perdeu';
      return '<div class="sa-shc ' + c + '" style="--i:' + i + '">' + saMini(rv.cartas[u], rv.atr) + '<span>' + esc(nomeDe(u)) + '</span>' + (c === 'ganhou' ? '<i>👑</i>' : '') + '</div>';
    }).join('') + '</div>' +
    '<div class="sa-sh-res">' + res + (rv.venc ? '<small>' + (rv.venc === me ? 'Você leva' : 'Leva') + ' as ' + nCartas + ' cartas da mesa' + (rv.levouMonte ? ' + ' + rv.levouMonte + ' do monte' : '') + '</small>' : '<small>Quem vencer a próxima rodada leva tudo</small>') + '</div>' +
    '<div class="sa-sh-prox">' + prox + '</div><div class="sa-sh-tap">toque para continuar</div></div>';
  document.body.appendChild(el);
  SP.show = el;
  SP.tShow = setTimeout(fecharShow, SA_SHOW_MS);
}
function fecharShow() {
  if (!SP) return;
  clearTimeout(SP.tShow);
  if (SP.show && SP.show.parentNode) SP.show.parentNode.removeChild(SP.show);
  SP.show = null;
}
function superEventos(antes, m) {
  if (!m) return;
  var me = S.user.uid;
  SP.novaRev = !!(antes && m.rev && (!antes.rev || antes.rev.s !== m.rev.s));
  if (SP.novaRev) {
    if (m.status === 'fim') som('fim');
    else if (m.rev.venc === me) som('placa');
    else if (m.rev.empate && m.rev.empate.length) som('compra');
    else som('jogar');
    if (m.rev.venc === me || m.rev.regra === 'super') try { navigator.vibrate && navigator.vibrate(50); } catch (e) { }
    mostrarRodada(m);
  }
  var vez = m.status === 'jogando' && m.uids[m.vez] === me;
  if (vez && !SP.vezAntes && antes) setTimeout(function () { som('vez'); }, SP.novaRev ? SA_SHOW_MS - 600 : 300);
  SP.vezAntes = vez;
}
// robô na vez, ou alguém que estourou o tempo de escolha: quem está na mesa pede ao servidor
function agendarSuperRobo() {
  if (!SP) return;
  clearTimeout(SP.tRobo);
  var m = SP.mesa, quando = SuperAura.roboPendente(m); if (!quando) return;
  var mid = SP.mid, espera = Math.max(300, Math.min(31000, quando - Date.now()));
  if (SP.tent > 6) espera = Math.max(espera, 2000);
  SP.tRobo = setTimeout(function () {
    if (!SP || SP.mid !== mid) return;
    B.chamar('superAura', { op: 'robo', mesaId: mid }).then(function (r) {
      if (!SP || SP.mid !== mid) return;
      if (r && r.feito) SP.tent = 0; else { SP.tent = (SP.tent || 0) + 1; if (SP.tent < 40) agendarSuperRobo(); }
    }).catch(function () { if (SP && SP.mid === mid) { SP.tent = (SP.tent || 0) + 1; if (SP.tent < 40) setTimeout(agendarSuperRobo, 2500); } });
  }, espera);
}
function superChamar(op, extra) {
  if (!SP || SP.ocupado) return Promise.resolve();
  var d = { op: op, mesaId: SP.mid }; Object.keys(extra || {}).forEach(function (k) { d[k] = extra[k]; });
  SP.ocupado = true;
  return B.chamar('superAura', d).then(function (r) { if (SP) SP.ocupado = false; return r; })
    .catch(function (e) { if (SP) SP.ocupado = false; som('erro'); toast(msgErro(e)); });
}
function mmss(ms) { ms = Math.max(0, ms); var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function tiqueSuper() {
  if (!SP || !SP.mesa) return;
  var o = $('#ov'), now = Date.now();
  o.querySelectorAll('[data-ate]').forEach(function (el) {
    var t = Number(el.getAttribute('data-ate')) - now;
    el.textContent = el.getAttribute('data-fmt') === 's' ? Math.max(0, Math.ceil(t / 1000)) + 's' : mmss(t);
    if (t < 10000) el.classList.add('urg');
  });
}

/* ---------- desenho ---------- */
function desenharSuper() {
  if (!SP) return;
  var m = SP.mesa, me = S.user.uid, o = $('#ov');
  if (!m) { o.innerHTML = '<div class="pmesa"><div class="loading" style="color:#fff"><div>Mesa não encontrada.</div><button class="btn wh" data-a="superFechar">Voltar</button></div></div>'; return; }
  var jogo = m.status === 'jogando';
  var h = '<div class="pmesa"><div class="ptopo"><div class="row" style="align-items:center">' + wm(20) + '<span class="pill-game sa-pill">SUPER AURA</span>' +
    (jogo ? '<span class="sa-tempo" title="Tempo de partida">⏱ <span data-ate="' + m.terminaEm + '">' + mmss(m.terminaEm - Date.now()) + '</span></span>' : '') + '</div><div class="row" style="gap:8px">' +
    (jogo ? '<button class="xbtn" data-a="superMenu" aria-label="Menu da mesa">⋯</button>' : '') +
    '<button class="xbtn" data-a="superFechar" aria-label="Fechar">✕</button></div></div>';
  if (m.status === 'aguardando') h += salaSuper(m, me);
  else if (m.status === 'cancelada') h += fimSimples('Mesa cancelada', 'Todo mundo saiu antes de começar.').replace('placaFechar', 'superFechar');
  else h += mesaSuper(m, me);
  o.innerHTML = h + '</div>';
  SP.novaRev = false;
}
function salaSuper(m, me) {
  var dono = m.dono === me, dentro = m.uids.indexOf(me) >= 0;
  var h = '<div style="flex:1;display:flex;flex-direction:column;justify-content:center"><div class="qtema" style="text-align:center">Sala de espera</div>' +
    '<h2 style="font-size:24px;font-weight:900;text-align:center;margin:4px 0 16px">' + m.jogadores.length + ' de ' + m.lugares + ' lugares ocupados</h2><div class="plugares">';
  for (var i = 0; i < m.lugares; i++) {
    var j = m.jogadores[i];
    h += j ? '<div class="plugar">' + avJ(j) + '<b>' + esc(nomeJ(j)) + '</b>' + (j.uid === m.dono ? '<span>criou a mesa</span>' : j.bot ? '<span>robô</span>' : '<span>na mesa</span>') + '</div>'
      : '<div class="plugar vazio"><span class="av" style="background:rgba(255,255,255,.08)">+</span><b>Lugar livre</b><span>esperando</span></div>';
  }
  h += '</div><p class="small" style="opacity:.75;text-align:center;margin-top:14px">A partida começa sozinha quando a mesa lotar. As 28 cartas são embaralhadas e divididas entre todos.</p></div>';
  if (!dentro) h += '<button class="btn lar full" data-a="superEntrar" data-v="' + SP.mid + '">Sentar na mesa</button>';
  if (dono && m.jogadores.length >= 2) h += '<button class="btn lar full" data-a="superIniciar">Começar com ' + m.jogadores.length + ' pessoas</button>';
  if (dono && m.jogadores.length < m.lugares) h += '<button class="btn wh full" style="margin-top:10px" data-a="superRobos">🤖 Completar com robôs e começar</button><div class="tiny" style="opacity:.7;text-align:center;margin-top:6px">Partidas com robôs não dão créditos nem contam no ranking.</div>';
  if (dentro) h += '<button class="btn gh full" style="margin-top:10px;background:rgba(255,255,255,.1);color:#fff" data-a="superSair">Sair da mesa</button>';
  return h;
}
function mesaSuper(m, me) {
  var eu = m.uids.indexOf(me), minhaVez = m.status === 'jogando' && eu === m.vez, vezJ = m.jogadores[m.vez] || {};
  var h = '<div class="pops">';
  m.jogadores.forEach(function (j, idx) {
    var n = (m.nCartas || {})[j.uid] || 0;
    h += '<div class="pop' + (idx === m.vez && m.status === 'jogando' ? ' vez' : '') + (n ? '' : ' fora') + '">' + avJ(j, 'sm') + '<b>' + (j.uid === me ? 'Você' : esc(nomeJ(j))) + '</b><span class="pnc">' + (n ? n + ' carta' + (n === 1 ? '' : 's') : 'sem cartas') + '</span>' + (idx === m.vez && m.status === 'jogando' ? '<span class="sa-esc">🎯 escolhe</span>' : '') + '</div>';
  });
  h += '</div>';
  // última rodada
  var rv = m.rev;
  if (rv) {
    var a = SuperAura.ATR[rv.atr];
    h += '<div class="sa-rev' + (SP.novaRev ? ' nova' : '') + '"><div class="tiny" style="opacity:.75;text-align:center">Rodada ' + rv.s + ' · ' + a.e + ' ' + a.nome + (a.menor ? ' (menor vence)' : '') + '</div><div class="sa-revc">' +
      rv.ordem.map(function (u) {
        var j = m.jogadores.filter(function (x) { return x.uid === u; })[0] || {}, cls = rv.venc === u ? 'ganhou' : (rv.empate || []).indexOf(u) >= 0 ? 'empatou' : 'perdeu';
        return '<div class="sa-rj ' + cls + '">' + saMini(rv.cartas[u], rv.atr) + '<span>' + (u === me ? 'Você' : esc(nomeJ(j))) + '</span></div>';
      }).join('') + '</div></div>';
  }
  h += '<div class="plog" aria-live="polite">' + esc((m.ultimo && m.ultimo.t) || '') + (m.nMonte ? ' <span class="sa-monte">Monte do empate: ' + m.nMonte + '</span>' : '') + '</div>';
  var votos = m.votosEncerrar || [];
  if (votos.length && m.status === 'jogando') {
    var votei = votos.indexOf(me) >= 0, nh = m.jogadores.filter(function (j) { return !j.bot; }).length;
    h += '<div class="paviso">Proposta de <b>encerrar a partida</b> sem resultado: ' + votos.length + ' de ' + nh + ' concordam. ' +
      (votei ? '<button class="btn sm" data-a="superEncerrar" data-v="nao">Retirar meu voto</button>' : '<button class="btn sm lar" data-a="superEncerrar" data-v="sim">Concordar</button>') + '</div>';
  }
  if (m.status === 'fim' || m.status === 'encerrada') return h + fimSuper(m, me);
  if (eu < 0) return h + '<div class="paviso">Você não está nesta mesa.</div>';
  // minha carta
  var limite = (m.ultimaJogadaEm || 0) + SuperAura.VEZ_MS;
  var seg = '<b class="sa-vez" data-ate="' + limite + '" data-fmt="s">' + Math.max(0, Math.ceil((limite - Date.now()) / 1000)) + 's</b>';
  h += '<div class="pminha sa-minha' + (minhaVez ? ' vez' : '') + '">';
  if (m.status === 'jogando') {
    if (minhaVez) h += '<div class="sa-vezbar eu"><span class="sa-vb-ic">⭐</span><span class="sa-vb-t"><b>SUA VEZ!</b><span>Toque no atributo mais forte da sua carta</span></span>' + seg + '</div>';
    else h += '<div class="sa-vezbar">' + avJ(vezJ, 'sm') + '<span class="sa-vb-t"><b>Vez de ' + esc(nomeJ(vezJ)) + '</b><span>' + (vezJ.bot ? 'O robô está escolhendo o atributo…' : 'Escolhendo o atributo… espere a sua vez') + '</span></span>' + seg + '</div>';
    if (!SP.carta) h += '<div class="pstat" style="margin-top:6px">Você ficou sem cartas. Acompanhe até o fim.</div>';
  }
  if (SP.carta) h += '<div class="sa-pilha">' + saCarta(SP.carta, { jogar: minhaVez }) + '</div>';
  h += '</div>';
  if (SP.menu) h += '<div class="pfolha" role="dialog" aria-label="Menu da mesa"><div class="pfolha-in"><b>Mesa</b>' +
    ((m.votosEncerrar || []).indexOf(me) >= 0 ? '<button class="btn full" data-a="superEncerrar" data-v="nao">Retirar proposta de encerrar</button>' : '<button class="btn full" data-a="superEncerrar" data-v="sim">Propor encerrar a partida</button>') +
    '<p class="tiny" style="color:var(--mut);margin:4px 0 0">Encerrar só acontece com o aceite de todos e não conta no ranking.</p>' +
    '<button class="btn gh full" data-a="superRegras">Ver as regras do Super Aura</button><button class="btn gh full" data-a="superMenu">Fechar menu</button></div></div>';
  return h;
}
function fimSuper(m, me) {
  var bt = (m.uids.indexOf(me) >= 0 ? '<button class="btn lar full" data-a="superRevanche">' + (m.revanche ? 'Ir para a revanche' : 'Revanche') + '</button>' : '') +
    '<button class="btn gh full" style="margin-top:10px;background:rgba(255,255,255,.1);color:#fff" data-a="superFechar">Voltar</button>';
  if (m.status === 'encerrada') return '<div class="pfim"><h2>Partida encerrada</h2><p>Sem resultado: não conta no ranking.</p>' + bt + '</div>';
  var v = m.jogadores.filter(function (j) { return j.uid === m.vencedor; })[0], venci = m.vencedor === me;
  var h = '<div class="pfim"><div class="pfim-ic">' + (venci ? '🏆' : '🏁') + '</div><h2>' + (venci ? 'Você venceu!' : esc(v ? nomeJ(v) : 'Alguém') + ' venceu') + '</h2>';
  var ord = m.jogadores.slice().sort(function (a, b) { return ((m.nCartas || {})[b.uid] || 0) - ((m.nCartas || {})[a.uid] || 0); });
  h += '<div class="pfim-l">' + ord.map(function (j) { var n = (m.nCartas || {})[j.uid] || 0; return '<div class="row between"><span class="row" style="gap:8px">' + avJ(j, 'sm') + esc(nomeJ(j)) + '</span><b>' + n + ' carta' + (n === 1 ? '' : 's') + (j.uid === m.vencedor ? ' 🏆' : '') + '</b></div>'; }).join('') + '</div>';
  h += '<p class="small" style="opacity:.75;margin:0">' + (m.temRobo ? 'Partida com robôs: não dá créditos nem conta no ranking.' : venci ? '+' + Garagem.PONTOS_VITORIA_PLACA + ' créditos na sua Garagem.' : m.rodada + ' rodadas jogadas.') + '</p>';
  return h + bt + '</div>';
}

/* ---------- ações ---------- */
function superCriarMesa(n, robo) {
  fecharModal();
  B.chamar('superAura', { op: 'criar', lugares: n }).then(function (r) {
    if (!r || !r.mesaId) return;
    if (!robo) { abrirSuper(r.mesaId); return; }
    return B.chamar('superAura', { op: 'robos', mesaId: r.mesaId }).then(function () { abrirSuper(r.mesaId); });
  }).catch(function (e) { toast(msgErro(e)); });
}
var A_SUPER = {
  superCriar: function () {
    abrirModal('<h3>Nova partida de Super Aura</h3><p class="mut small" style="margin-bottom:4px"><b>Mesa com o time:</b> quantos lugares? Começa quando lotar, ou antes, se você quiser.</p><div class="pl-lug">' +
      [2, 3, 4].map(function (n) { return '<button class="btn ' + (n === 2 ? 'lar' : 'gh') + '" data-a="superCriarN" data-v="' + n + '">' + n + '</button>'; }).join('') +
      '</div><p class="mut small" style="margin:16px 0 4px"><b>🤖 Contra robôs, agora:</b> quantos jogadores no total, contando você? Não dá créditos.</p><div class="pl-lug">' +
      [2, 3, 4].map(function (n) { return '<button class="btn gh" data-a="superCriarRobo" data-v="' + n + '">' + n + '</button>'; }).join('') +
      '</div><div class="mact"><button class="btn gh" data-a="fecharModal">Cancelar</button></div>');
  },
  superCriarN: function (v) { superCriarMesa(parseInt(v, 10), false); },
  superCriarRobo: function (v) { superCriarMesa(parseInt(v, 10), true); },
  superEntrar: function (v) { B.chamar('superAura', { op: 'entrar', mesaId: v }).then(function () { abrirSuper(v); }).catch(function (e) { toast(msgErro(e)); }); },
  superAbrir: function (v) { abrirSuper(v); },
  superIr: function () { S.tab = 'jogar'; S.manterScroll = false; R(); setTimeout(function () { var x = $('#sec-super'); if (x) window.scrollTo({ top: x.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' }); }, 60); },
  superFechar: function () { fecharSuper(); },
  superFecharShow: function () { fecharShow(); },
  superSair: function () { superChamar('sair').then(function () { fecharSuper(); }); },
  superIniciar: function () { superChamar('iniciar'); },
  superRobos: function () { superChamar('robos'); },
  superEscolher: function (v) {
    var m = SP && SP.mesa; if (!m) return;
    if (m.status !== 'jogando' || m.uids[m.vez] !== S.user.uid) { toast('Espere a sua vez.'); return; }
    superChamar('escolher', { atr: v });
  },
  superMenu: function () { SP.menu = !SP.menu; desenharSuper(); },
  superEncerrar: function (v) { SP.menu = false; superChamar('votarEncerrar', { sim: v !== 'nao' }); },
  superRevanche: function () {
    var m = SP.mesa;
    if (m.revanche) { abrirSuper(m.revanche); return; }
    superChamar('revanche').then(function (r) { if (r && r.mesaId) abrirSuper(r.mesaId); });
  },
  superRegras: function () { fecharSuper(); S.tab = 'regras'; S.manterScroll = false; R(); setTimeout(function () { var x = $('#regras-super'); if (x) x.scrollIntoView(); }, 50); },
  superFecharMesa: function (v) {
    abrirConfirma('Fechar esta mesa?', 'A partida acaba sem resultado para quem está nela.', 'Fechar mesa', function () { B.chamar('superAura', { op: 'fecharMesa', mesaId: v }).then(function () { toast('Mesa fechada.'); }).catch(function (e) { toast(msgErro(e)); }); }, true);
  }
};
