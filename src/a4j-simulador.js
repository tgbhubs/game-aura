/* ================== DESAFIO DO SIMULADOR (festa de fim de ano) ==================
   Automobilista 2 · Stock Car 2023 do icarros · Interlagos. Prestadores registram a melhor volta de cada pessoa
   na tela #nox (com PIN); o ranking (melhor volta por pessoa) aparece no Início para todo mundo acompanhar. */
var SIM = { titulo: 'Desafio do Simulador', sub: 'Stock Car icarros 2023 · Interlagos', ate: Date.UTC(2026, 11, 11, 3) };
function fmtVolta(ms) { ms = Math.round(ms); var m = Math.floor(ms / 60000), s = Math.floor(ms % 60000 / 1000), r = ms % 1000; return m + ':' + ('0' + s).slice(-2) + '.' + ('00' + r).slice(-3); }
// aceita 1:32.456, 1:32,456, 1.32.456, 92.456 ou 1:32 (milésimos opcionais)
function lerVolta(t) {
  t = String(t || '').trim().replace(/\s+/g, '').replace(/,/g, '.');
  var m = t.match(/^(\d{1,2})[:.](\d{1,2})(?:\.(\d{1,3}))?$/), ms;
  if (m && m[2].length === 2) ms = (+m[1]) * 60000 + (+m[2]) * 1000 + (m[3] ? +(m[3] + '00').slice(0, 3) : 0);
  else { var x = t.match(/^(\d{2,3})(?:\.(\d{1,3}))?$/); if (x) ms = (+x[1]) * 1000 + (x[2] ? +(x[2] + '00').slice(0, 3) : 0); }
  return ms >= 40000 && ms <= 300000 ? ms : 0;
}
function horaCurta(ms) { return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
// melhor volta por pessoa
function simRanking(voltas) {
  var por = {};
  (voltas || []).forEach(function (v) {
    var k = v.uid ? 'u:' + v.uid : 'c:' + String(v.nome || '').toLowerCase();
    var x = por[k] = por[k] || { k: k, uid: v.uid, nome: v.nome, ap: v.ap, area: v.area, convidado: v.convidado, n: 0, melhor: null };
    x.n++;
    if (!x.melhor || v.tempo < x.melhor.tempo || (v.tempo === x.melhor.tempo && v.em < x.melhor.em)) x.melhor = v;
  });
  var arr = Object.keys(por).map(function (k) { return por[k]; }).sort(function (a, b) { return a.melhor.tempo - b.melhor.tempo || a.melhor.em - b.melhor.em; });
  arr.forEach(function (x, i) { x.pos = i + 1; x.gap = i ? x.melhor.tempo - arr[0].melhor.tempo : 0; });
  return arr;
}
function simNome(x) { if (x.uid && D.jogadores && D.jogadores[x.uid]) return nomeExib(D.jogadores[x.uid]); return x.ap || x.nome || 'Convidado'; }

/* ---------- Início: acompanhamento ao vivo ---------- */
function simAtivo() { return Date.now() < SIM.ate; }
function cartaoSimuladorInicio() {
  if (!simAtivo()) return '';
  if (!S.subSim) S.subSim = B.ouvirCol('simulador', null, function (m) { D.simulador = m; if (S.tab === 'inicio') R(); });
  var st = simStatus();
  if (st === 'oculto') return '';
  var vs = D.simulador ? Object.keys(D.simulador).filter(function (k) { return k !== '_evento'; }).map(function (k) { return D.simulador[k]; }) : null;
  if (st === 'encerrado') return simResultadoFinal(vs);
  var h = '<div class="sec">🏁 Evento ao vivo</div><div class="card sim-card"><div class="sim-top"><div><b>' + SIM.titulo + '</b><span>' + SIM.sub + '</span></div><span class="sim-live">AO VIVO</span></div>' +
    '<p class="small sim-desc">Na festa de fim de ano da ConectCar tem simulador de corrida! Pilote o <b>Stock Car icarros 2023</b> no Automobilista 2 e faça sua melhor volta em <b>Interlagos</b>, todos com o mesmo acerto do carro. A equipe da Nox Concept registra seu tempo aqui no app, e vale a melhor volta de cada pessoa.</p>' +
    '<div class="sim-premio">🏆 <span>Os <b>3 melhores tempos</b> ganham brindes!</span></div>';
  if (!vs) return h + '<div class="tiny mut">Carregando…</div></div>';
  var rk = simRanking(vs), eu = S.user && rk.filter(function (x) { return x.uid === S.user.uid; })[0];
  if (!rk.length) h += '<p class="small mut" style="margin:8px 0 0">Ninguém registrou volta ainda. Vá até o simulador e faça a sua melhor volta em Interlagos!</p>';
  else {
    h += '<div class="sim-lista">' + rk.slice(0, 5).map(simLinha).join('') + '</div>';
    if (eu && eu.pos > 5) h += '<div class="sim-lista eu">' + simLinha(eu) + '</div>';
    h += '<div class="row between" style="margin-top:8px"><span class="tiny mut">' + rk.length + ' piloto' + (rk.length > 1 ? 's' : '') + ' · ' + vs.length + ' volta' + (vs.length > 1 ? 's' : '') + ' registrada' + (vs.length > 1 ? 's' : '') + '</span><button class="lnk small" data-a="simRanking">Ranking completo</button></div>';
  }
  return h + '</div>';
}
function simStatus() { return ((D.simulador || {})._evento || {}).status || 'aovivo'; }
function simResultadoFinal(vs) {
  var rk = vs ? simRanking(vs) : [], eu = S.user && rk.filter(function (x) { return x.uid === S.user.uid; })[0];
  var h = '<div class="sec">🏁 Evento encerrado</div><div class="card sim-card fim"><div class="sim-top"><div><b>' + SIM.titulo + ' · resultado final</b><span>' + SIM.sub + '</span></div><span class="sim-fim">ENCERRADO</span></div>';
  if (!rk.length) return h + '<p class="small mut">Nenhuma volta registrada.</p></div>';
  h += '<p class="small sim-desc">Obrigado a todos que aceleraram em Interlagos! Os 3 melhores tempos ganham brindes. 🏆</p><div class="sim-lista">' + rk.slice(0, 3).map(simLinha).join('') + '</div>';
  if (eu && eu.pos > 3) h += '<div class="sim-lista eu">' + simLinha(eu) + '</div>';
  return h + '<div class="row between" style="margin-top:8px"><span class="tiny mut">' + rk.length + ' piloto' + (rk.length > 1 ? 's' : '') + ' · ' + vs.length + ' volta' + (vs.length > 1 ? 's' : '') + '</span><button class="lnk small" data-a="simRanking">Ranking completo</button></div></div>';
}
function simLinha(x) {
  var j = x.uid && D.jogadores ? D.jogadores[x.uid] : null, eu = S.user && x.uid === S.user.uid;
  return '<div class="sim-l' + (eu ? ' eu' : '') + '"><span class="pos p' + x.pos + '">' + x.pos + '</span>' + (j ? avatar(j, x.uid, 'sm') : '<span class="av sm" style="background:#7A849E">' + esc((x.nome || '?').charAt(0).toUpperCase()) + '</span>') +
    '<div class="nm"><b>' + (x.pos <= 3 ? ['🥇', '🥈', '🥉'][x.pos - 1] + ' ' : '') + esc(simNome(x)) + (x.convidado ? ' <span class="tag" style="font-size:10px">convidado</span>' : '') + '</b><span>' + esc(x.area || '') + (x.area ? ' · ' : '') + 'às ' + horaCurta(x.melhor.em) + (x.n > 1 ? ' · ' + x.n + ' voltas' : '') + '</span></div>' +
    '<div class="sim-t"><b>' + fmtVolta(x.melhor.tempo) + '</b>' + (x.gap ? '<span>+' + (x.gap / 1000).toFixed(3).replace('.', ',') + '</span>' : '') + '</div></div>';
}

/* ---------- tela dos prestadores: #nox ---------- */
var SN = { pin: '', ok: false, pessoas: null, voltas: [], busca: '', sel: null, conv: false, msg: '', erro: '' };
try { SN.pin = sessionStorage.getItem('simPin') || ''; } catch (e) { }
function ehTelaNox() { return location.hash === '#nox'; }
function simCarregar() {
  return B.chamar('simulador', { op: 'lista', pin: SN.pin }).then(function (r) { SN.pessoas = r.pessoas; SN.voltas = r.voltas; SN.status = r.status || 'aovivo'; SN.ok = true; render(true); })
    .catch(function (e) { SN.erro = msgErro(e); SN.ok = false; render(true); });
}
function telaNox() {
  var h = '<div class="sim-nox"><div class="sim-hd">' + wm(30) + '<div style="flex:1"><b>Registro de voltas</b><span>' + SIM.sub + '</span></div>' + (ehAdmLogado() ? '<button class="btn sm gh" data-a="simSairNox">Voltar ao jogo</button>' : '') + '</div>';
  if (!SN.ok) {
    if (!SN.tentou && (SN.pin || ehAdmLogado())) { SN.tentou = true; setTimeout(simCarregar, 0); return h + '<div class="loading"><div class="spin"></div><div>Abrindo…</div></div></div>'; }
    return h + '<div class="card"><h3>Acesso dos operadores</h3><p class="small mut">Digite o PIN do simulador, informado pela organização.</p>' +
      '<input class="inp" id="simPin" inputmode="numeric" autocomplete="off" placeholder="PIN" value="' + esc(SN.pin) + '">' + (SN.erro ? '<div class="err">' + esc(SN.erro) + '</div>' : '') +
      '<button class="btn lar full" style="margin-top:12px" data-a="simEntrar">Entrar</button></div></div>';
  }
  if (!SN.pessoas) return h + '<div class="loading"><div class="spin"></div></div></div>';
  if (SN.status !== 'aovivo' && !ehAdmLogado()) {
    var rkf = simRanking(SN.voltas);
    return h + '<div class="card"><h3>Evento encerrado 🏁</h3><p class="small mut">A organização encerrou o desafio. Não é mais possível registrar voltas. Obrigado pelo trabalho!</p></div><div class="sec">Resultado final</div><div class="card" style="padding:6px 14px">' +
      rkf.slice(0, 10).map(function (x) { return '<div class="sim-l"><span class="pos p' + x.pos + '">' + x.pos + '</span><div class="nm"><b>' + esc(x.ap || x.nome) + '</b><span>' + esc(x.nome) + '</span></div><div class="sim-t"><b>' + fmtVolta(x.melhor.tempo) + '</b></div></div>'; }).join('') + '</div></div>';
  }
  if (SN.status !== 'aovivo') h += '<div class="paviso" style="margin-bottom:12px">O evento está encerrado. Como administrador, você ainda pode corrigir registros.</div>';
  h += '<div class="card"><h3 style="margin-bottom:8px">Nova volta</h3>';
  if (SN.msg) h += '<div class="sim-ok">' + SN.msg + '</div>';
  h += '<div class="seg" style="margin-bottom:10px"><button class="' + (SN.conv ? '' : 'on') + '" data-a="simConv" data-v="0">Pessoa cadastrada</button><button class="' + (SN.conv ? 'on' : '') + '" data-a="simConv" data-v="1">Sem cadastro</button></div>';
  if (!SN.conv) {
    if (SN.sel) { var p = SN.pessoas.filter(function (x) { return x.uid === SN.sel; })[0] || {}; h += '<div class="sim-sel"><div><b>' + esc(p.nome) + '</b><span>' + esc((p.ap ? p.ap + ' · ' : '') + (p.area || '')) + '</span></div><button class="lnk" data-a="simSel" data-v="">Trocar</button></div>'; }
    else h += '<label class="f">Buscar pessoa (nome ou apelido)</label><input class="inp" data-i="simBusca" id="simBusca" autocomplete="off" value="' + esc(SN.busca) + '" placeholder="Digite para buscar"><div id="simRes">' + simResultados() + '</div>';
  } else {
    var cv = simConvidados();
    h += '<label class="f">Nome da pessoa</label><input class="inp" id="simNome" maxlength="40" autocomplete="off" value="' + esc(SN.nomeConv || '') + '"><label class="f">Área ou empresa (opcional)</label><input class="inp" id="simArea" maxlength="40" autocomplete="off" value="' + esc(SN.areaConv || '') + '">';
    if (cv.length) h += '<div class="tiny mut" style="margin-top:10px">Já correu antes sem cadastro? Toque no nome para somar as tentativas na mesma pessoa:</div><div class="sim-chips">' + cv.map(function (c) { return '<button class="chip" data-a="simConvNome" data-v="' + esc(c.nome) + '">' + esc(c.nome) + ' · ' + c.n + 'x</button>'; }).join('') + '</div>';
  }
  h += '<label class="f">Melhor tempo de volta</label><input class="inp sim-tempo" id="simTempo" data-i="simTempo" inputmode="numeric" autocomplete="off" placeholder="1:32.456"><div class="tiny mut" style="margin-top:4px">Digite só os números (ex.: 132456 vira 1:32.456). A hora do registro é gravada automaticamente.</div>' +
    (SN.erro ? '<div class="err">' + esc(SN.erro) + '</div>' : '') +
    '<button class="btn lar full" style="margin-top:12px" data-a="simRegistrar">Registrar volta</button></div>';
  var rk = simRanking(SN.voltas);
  h += '<div class="sec">Ranking (melhor volta por pessoa)</div><div class="card" style="padding:6px 14px">' + (rk.length ? rk.slice(0, 10).map(function (x) {
    return '<div class="sim-l"><span class="pos p' + x.pos + '">' + x.pos + '</span><div class="nm"><b>' + esc(x.ap || x.nome) + '</b><span>' + esc(x.nome) + ' · às ' + horaCurta(x.melhor.em) + '</span></div><div class="sim-t"><b>' + fmtVolta(x.melhor.tempo) + '</b></div></div>';
  }).join('') : '<div class="empty">Nenhuma volta ainda.</div>') + '</div>';
  h += '<div class="sec">Últimos registros</div><div class="card" style="padding:6px 14px">' + (SN.voltas.length ? SN.voltas.slice(0, 15).map(function (v) {
    return '<div class="sim-l"><div class="nm"><b>' + esc(v.ap || v.nome) + '</b><span>' + horaCurta(v.em) + (v.convidado ? ' · sem cadastro' : '') + '</span></div><div class="sim-t"><b>' + fmtVolta(v.tempo) + '</b></div>' +
      '<button class="lnk tiny" data-a="simRemover" data-v="' + v.id + '">' + (SN.remover === v.id ? 'Confirmar remoção' : 'Remover') + '</button></div>';
  }).join('') : '<div class="empty">Nenhum registro.</div>') + '</div>';
  var cvs = simConvidados();
  if (cvs.length) {
    h += '<div class="sec">Vincular quem se cadastrou depois</div><div class="card"><p class="tiny mut" style="margin:0 0 8px">Se a pessoa correu sem cadastro e depois criou a conta no Game Aura (com cadastro aprovado), junte as voltas dela à conta.</p>';
    if (SN.vinc) {
      h += '<div class="sim-sel"><div><b>' + esc(SN.vinc) + '</b><span>voltas sem cadastro</span></div><button class="lnk" data-a="simVinc" data-v="">Cancelar</button></div><label class="f">Buscar a conta da pessoa</label><input class="inp" data-i="simBuscaV" autocomplete="off" value="' + esc(SN.buscaV || '') + '" placeholder="Nome ou apelido"><div id="simResV">' + simResultados(true) + '</div>';
    } else h += '<div class="sim-chips">' + cvs.map(function (c) { return '<button class="chip" data-a="simVinc" data-v="' + esc(c.nome) + '">🔗 ' + esc(c.nome) + ' · ' + c.n + 'x</button>'; }).join('') + '</div>';
    h += '</div>';
  }
  h += '<p class="tiny mut" style="text-align:center">Errou algum registro? Use "Remover" e registre de novo.</p><button class="btn gh full" data-a="simAtualizar">Atualizar</button></div>';
  return h;
}
function ehAdmLogado() { return !!(S.user && S.me && (ehAdm() || ehMaster())); }
function simConvidados() {
  var por = {};
  (SN.voltas || []).forEach(function (v) { if (!v.convidado) return; var k = String(v.nome || '').trim().toLowerCase(); var x = por[k] = por[k] || { nome: String(v.nome || '').trim(), n: 0, em: 0 }; x.n++; x.em = Math.max(x.em, v.em); });
  return Object.keys(por).map(function (k) { return por[k]; }).sort(function (a, b) { return b.em - a.em; });
}
// digita só números: 132456 -> 1:32.456
function formatarVolta(t) {
  var d = String(t || '').replace(/\D/g, '').slice(0, 7); if (!d) return '';
  if (d.length <= 3) return d;
  var ms = d.slice(-3), r = d.slice(0, -3);
  if (r.length <= 2) return r + '.' + ms;
  return r.slice(0, -2) + ':' + r.slice(-2) + '.' + ms;
}
function simResultados(vinc) {
  var q;
  var busca = vinc ? (SN.buscaV || '') : SN.busca;
  if (busca.trim().length < 2) return '<div class="tiny mut" style="margin-top:6px">Digite pelo menos 2 letras.</div>';
  var norm = function (s) { s = String(s || '').toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s; };
  q = norm(busca);
  var l = SN.pessoas.filter(function (p) { return norm(p.nome).indexOf(q) >= 0 || norm(p.ap).indexOf(q) >= 0; }).slice(0, 8);
  if (!l.length) return '<div class="tiny mut" style="margin-top:6px">Ninguém encontrado. Se a pessoa não tem cadastro, use "Sem cadastro".</div>';
  return '<div class="sim-res">' + l.map(function (p) { return '<button data-a="' + (vinc ? 'simVincular' : 'simSel') + '" data-v="' + p.uid + '"><b>' + esc(p.nome) + '</b><span>' + esc((p.ap ? p.ap + ' · ' : '') + (p.area || '')) + '</span></button>'; }).join('') + '</div>';
}
setInterval(function () { if (ehTelaNox() && SN.ok && !document.activeElement.matches('input')) simCarregar(); }, 20000);
window.addEventListener('hashchange', function () { render(true); });

var A_SIM = {
  simEntrar: function () { SN.pin = ($('#simPin') || {}).value || ''; SN.erro = ''; try { sessionStorage.setItem('simPin', SN.pin); } catch (e) { } B.chamar('simulador', { op: 'entrar', pin: SN.pin }).then(simCarregar).catch(function (e) { SN.erro = msgErro(e); render(true); }); },
  simConv: function (v) { SN.conv = v === '1'; SN.erro = ''; SN.nomeConv = ''; SN.areaConv = ''; render(true); },
  simConvNome: function (v) {
    var ult = (SN.voltas || []).filter(function (x) { return x.convidado && String(x.nome || '').trim().toLowerCase() === String(v).toLowerCase(); })[0] || {};
    var n = $('#simNome'), a = $('#simArea'); if (n) n.value = v; if (a) a.value = ult.area || ''; var t = $('#simTempo'); if (t) t.focus();
  },
  simVinc: function (v) { SN.vinc = v || ''; SN.buscaV = ''; render(true); },
  simVincular: function (uid) {
    var p = (SN.pessoas || []).filter(function (x) { return x.uid === uid; })[0] || {}, de = SN.vinc;
    abrirConfirma('Vincular as voltas?', 'As voltas registradas como "' + de + '" passam a ser de ' + (p.nome || 'esta pessoa') + (p.ap ? ' (' + p.ap + ')' : '') + ' e entram no ranking com a conta dela.', 'Vincular', function () {
      B.chamar('simulador', { op: 'vincular', pin: SN.pin, nome: de, uid: uid }).then(function (r) { SN.vinc = ''; SN.msg = '🔗 ' + r.n + ' volta' + (r.n > 1 ? 's' : '') + ' de "' + esc(de) + '" vinculada' + (r.n > 1 ? 's' : '') + ' a ' + esc(p.nome || '') + '.'; return simCarregar(); }).catch(function (e) { toast(msgErro(e)); });
    });
  },
  simSel: function (v) { SN.sel = v || null; SN.busca = ''; SN.erro = ''; render(true); },
  simAtualizar: function () { simCarregar(); },
  simRegistrar: function () {
    var ms = lerVolta(($('#simTempo') || {}).value), d = { op: 'registrar', pin: SN.pin, tempo: ms };
    SN.erro = '';
    if (!ms) { SN.erro = 'Tempo inválido. Use o formato 1:32.456.'; render(true); return; }
    if (SN.conv) { d.nome = ($('#simNome') || {}).value || ''; d.area = ($('#simArea') || {}).value || ''; if (d.nome.trim().length < 2) { SN.erro = 'Digite o nome da pessoa.'; render(true); return; } }
    else { if (!SN.sel) { SN.erro = 'Escolha a pessoa.'; render(true); return; } d.uid = SN.sel; }
    var nome = SN.conv ? d.nome : (SN.pessoas.filter(function (x) { return x.uid === SN.sel; })[0] || {}).nome;
    var bt = document.querySelector('[data-a="simRegistrar"]'); if (bt) { bt.disabled = true; bt.textContent = 'Registrando…'; }
    B.chamar('simulador', d).then(function (r) {
      SN.msg = '✓ ' + esc(nome) + ': <b>' + fmtVolta(ms) + '</b> registrado às ' + horaCurta(r.em) + '.'; SN.sel = null; SN.busca = ''; SN.conv = false;
      return simCarregar();
    }).catch(function (e) { SN.erro = msgErro(e); render(true); });
  },
  simRemover: function (v) {
    if (SN.remover !== v) { SN.remover = v; render(true); return; }
    SN.remover = null;
    B.chamar('simulador', { op: 'remover', id: v, pin: SN.pin }).then(function () { SN.msg = 'Registro removido.'; return simCarregar(); }).catch(function (e) { toast(msgErro(e)); });
  },
  simRanking: function () {
    var vs = Object.keys(D.simulador || {}).filter(function (k) { return k !== '_evento'; }).map(function (k) { return D.simulador[k]; }), rk = simRanking(vs);
    abrirModal('<h3>' + SIM.titulo + '</h3><p class="tiny mut">' + SIM.sub + ' · melhor volta de cada pessoa · 🏆 os 3 primeiros ganham brindes</p><div class="sim-lista" style="max-height:60vh;overflow:auto">' + (rk.length ? rk.map(simLinha).join('') : '<div class="empty">Nenhuma volta ainda.</div>') + '</div><div class="mact"><button class="btn lar" data-a="fecharModal">Fechar</button></div>');
  },
  simPinSalvar: function () {
    var p = (($('#fSimPin') || {}).value || '').trim();
    if (p && !/^\d{4,8}$/.test(p)) { toast('Use de 4 a 8 números.'); return; }
    B.set('segredos/simulador', { pin: p, atualizadoEm: Date.now() }).then(function () { toast(p ? 'PIN salvo.' : 'PIN removido: operadores sem acesso.'); }).catch(function (e) { toast(msgErro(e)); });
  },
  simStatus: function (v) {
    var txt = { encerrado: ['Encerrar o evento?', 'Os operadores não poderão mais registrar voltas e o Início passa a mostrar o resultado final.', 'Encerrar'], aovivo: ['Reabrir o evento?', 'O ranking volta a ficar ao vivo e os operadores podem registrar voltas de novo.', 'Reabrir'], oculto: ['Tirar do Início?', 'O cartão do simulador deixa de aparecer para todos.', 'Tirar do Início'] }[v];
    abrirConfirma(txt[0], txt[1], txt[2], function () { B.chamar('simulador', { op: 'status', status: v }).then(function () { toast('Pronto.'); }).catch(function (e) { toast(msgErro(e)); }); }, v === 'encerrado');
  },
  simAbrir: function () { location.hash = '#nox'; SN.tentou = false; SN.ok = false; render(true); },
  simSairNox: function () { location.hash = ''; render(true); }
};
// aba da administração
function admSimulador() {
  if (!S.simPinLido) { S.simPinLido = true; B.get('segredos/simulador').then(function (d) { S.simPin = (d && d.pin) || ''; if (S.tab === 'adm') R(); }).catch(function () { }); }
  var link = location.origin + location.pathname + '#nox';
  var st = simStatus(), nomes = { aovivo: '🔴 Ao vivo', encerrado: '🏁 Encerrado (resultado final no Início)', oculto: 'Fora do Início' };
  if (!S.subSim) S.subSim = B.ouvirCol('simulador', null, function (m) { D.simulador = m; if (S.tab === 'adm' || S.tab === 'inicio') R(); });
  var ctrl = '<div class="card"><b>Situação do evento</b><div class="small" style="margin:4px 0 10px">' + nomes[st] + '</div><div class="row" style="gap:8px;flex-wrap:wrap">' +
    (st === 'aovivo' ? '<button class="btn priv-del" data-a="simStatus" data-v="encerrado">Encerrar evento</button>' : '<button class="btn gh" data-a="simStatus" data-v="aovivo">Reabrir ao vivo</button>') +
    (st !== 'oculto' ? '<button class="btn gh" data-a="simStatus" data-v="oculto">Tirar do Início</button>' : '<button class="btn gh" data-a="simStatus" data-v="encerrado">Mostrar resultado no Início</button>') + '</div>' +
    '<p class="tiny mut" style="margin:10px 0 0">Ao encerrar, os operadores não registram mais voltas e o Início mostra o pódio final. "Tirar do Início" esconde o cartão para todos.</p></div>';
  return ctrl + '<div class="card"><h3>' + SIM.titulo + '</h3><p class="small mut">' + SIM.sub + '. Os operadores da Nox Concept registram as voltas pela tela abaixo, com o PIN. Você, como administrador, entra nela sem PIN.</p>' +
    '<label class="f">PIN dos operadores (4 a 8 números)</label><div class="row" style="gap:8px"><input class="inp" id="fSimPin" inputmode="numeric" value="' + esc(S.simPin || '') + '" style="flex:1"><button class="btn lar" data-a="simPinSalvar">Salvar</button></div>' +
    '<label class="f">Link da tela de registro</label><div class="sim-link">' + esc(link) + '</div>' +
    '<button class="btn lar full" style="margin-top:10px" data-a="simAbrir">Abrir tela de registro</button>' +
    '<p class="tiny mut" style="margin:10px 0 0">O ranking aparece no Início de todos até ' + new Date(SIM.ate - 1).toLocaleDateString('pt-BR') + '. Para corrigir um tempo, use "Remover" na tela de registro e registre de novo.</p></div>';
}
