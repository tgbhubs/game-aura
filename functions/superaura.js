/* Super Aura — motor de regras (compartilhado: Cloud Functions + navegador).
   Jogo de cartas no estilo Super Trunfo com os carros do Game Aura. Baralho fixo, igual para todos.
   Quem tem a vez escolhe um atributo da carta do topo; a carta mais forte leva as cartas da rodada.
   A carta Super Aura vence todas, menos as cartas "A" de cada grupo. Partida de 5 min: no fim,
   vence quem tiver mais cartas (empate no número de cartas: morte súbita até alguém ficar na frente). */
(function (root) {
  var S = {};
  var L = (typeof module !== 'undefined' && module.exports) ? require('./logica') : root.Logica;

  S.MIN = 2; S.MAX = 4;
  S.DURACAO = 5 * 60 * 1000;          // tempo de partida
  S.VEZ_MS = 35 * 1000;               // tempo para escolher (inclui ~5 s da revelação da rodada); depois, o jogo escolhe pela pessoa
  S.ESPERA_ROBO = 5600;               // robô espera a revelação da rodada anterior terminar
  S.SUPER = 'aura';

  S.ATRS = [
    { k: 'vel', nome: 'Velocidade', un: 'km/h', e: '🏁' },
    { k: 'pot', nome: 'Potência', un: 'cv', e: '🐎' },
    { k: 'acel', nome: '0–100 km/h', un: 's', e: '⏱️', menor: true },
    { k: 'agi', nome: 'Agilidade', un: '%', e: '⚡' },
    { k: 'preco', nome: 'Preço', un: 'cr', e: '💰' }
  ];
  S.ATR = {}; S.ATRS.forEach(function (a) { S.ATR[a.k] = a; });

  // ficha de cada carro: velocidade (km/h), potência (cv), 0–100 (s), agilidade (% do treino), preço (créditos)
  var FICHA = [
    ['besouro', 135, 50, 18.5, 110, 400], ['viajante', 165, 110, 12.5, 100, 450], ['perua', 150, 90, 14.0, 100, 500],
    ['serra', 190, 210, 9.0, 115, 650], ['diplomata', 185, 160, 10.5, 110, 700], ['conceito', 230, 380, 4.8, 110, 850],
    ['cyberpunk', 210, 450, 4.5, 110, 900], ['conceito-marinho', 250, 520, 3.6, 140, 900], ['conceito-branco', 255, 540, 3.5, 140, 950],
    ['roadster', 240, 430, 4.6, 135, 1000], ['berlinetta', 265, 420, 4.4, 138, 1050], ['serpente', 265, 500, 4.1, 140, 1100],
    ['rali', 235, 330, 3.9, 140, 1150], ['granturismo', 290, 560, 3.9, 135, 1200], ['samurai', 285, 480, 4.0, 145, 1250],
    ['trilha', 210, 600, 3.8, 140, 1250], ['gaivota', 305, 580, 3.6, 145, 1300], ['trovao', 200, 830, 3.3, 130, 1300],
    ['felino', 325, 640, 3.1, 150, 1350], ['neon', 310, 700, 2.9, 155, 1400], ['brisa', 315, 620, 3.3, 150, 1450],
    ['veloce', 330, 720, 2.9, 155, 1500], ['touro', 350, 770, 2.8, 160, 1600], ['patrulha', 330, 760, 3.0, 162, 1700],
    ['hibrido', 350, 950, 2.5, 165, 1800], ['monoposto', 360, 1000, 2.6, 175, 2000], ['vento', 420, 1500, 2.3, 172, 2100]
  ];
  S.CARTAS = {};
  FICHA.forEach(function (f, i) {
    var g = Math.floor(i / 4) + 1, letra = 'ABCD'.charAt(i % 4);
    S.CARTAS[f[0]] = { id: f[0], cod: g + letra, grupo: g, letra: letra, vel: f[1], pot: f[2], acel: f[3], agi: f[4], preco: f[5] };
  });
  S.CARTAS[S.SUPER] = { id: S.SUPER, cod: '★', grupo: 0, letra: '', vel: 240, pot: 400, acel: 4.0, agi: 100, preco: 1000, super: true };
  S.baralho = function () { return FICHA.map(function (f) { return f[0]; }).concat([S.SUPER]); };
  S.carta = function (id) { return S.CARTAS[id]; };
  // força de cada atributo de uma carta: fração do baralho que ela vence (usada pelo robô)
  var FORCA = {};
  S.baralho().forEach(function (id) {
    var c = S.CARTAS[id]; FORCA[id] = {};
    S.ATRS.forEach(function (a) {
      var ganha = 0, tot = 0;
      S.baralho().forEach(function (o) { if (o === id) return; tot++; var x = c[a.k], y = S.CARTAS[o][a.k]; if (a.menor ? x < y : x > y) ganha++; });
      FORCA[id][a.k] = ganha / tot;
    });
  });
  S.forca = function (id, k) { return FORCA[id][k]; };
  S.valorTxt = function (id, k) { var c = S.CARTAS[id], a = S.ATR[k], v = c[k]; return (k === 'acel' ? v.toFixed(1).replace('.', ',') : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')) + (a.un === '%' ? '%' : ' ' + a.un); };

  function erro(m) { return L.erro(m); }
  function clone(o) { return L.clone(o); }
  function rngDe(E) { E.rc = (E.rc || 0) + 1; return L.rng(L.hash(E.seed + '|' + E.rc)); }
  function seatDe(E, uid) { for (var i = 0; i < E.jogadores.length; i++) if (E.jogadores[i].uid === uid) return i; return -1; }
  function apelido(E, uid) { var s = seatDe(E, uid); return s >= 0 ? (E.jogadores[s].ap || E.jogadores[s].nm || 'Alguém') : 'Alguém'; }
  function ehRobo(E, uid) { var s = seatDe(E, uid); return s >= 0 && !!E.jogadores[s].bot; }
  function humanos(E) { return E.uids.filter(function (u) { return !ehRobo(E, u); }); }
  function ativos(E) { return E.uids.filter(function (u) { return (E.pilhas[u] || []).length > 0; }); }
  function log(E, txt, extra) {
    E.seq = (E.seq || 0) + 1;
    var ev = { s: E.seq, t: txt };
    if (extra) Object.keys(extra).forEach(function (k) { ev[k] = extra[k]; });
    E.ultimo = ev;
    E.hist = (E.hist || []).concat([ev]).slice(-12);
  }

  // ---------- mesa (sala de espera) ----------
  S.jogadorDe = function (uid, jog) { return { uid: uid, ap: (jog && jog.apelido) || '', nm: String((jog && jog.nome) || '').trim().split(/\s+/)[0] || '', a: (jog && jog.areaId) || '' }; };
  S.novaMesa = function (o) {
    var lug = Math.floor(Number(o.lugares));
    if (!(lug >= S.MIN && lug <= S.MAX)) erro('Escolha de 2 a 4 lugares.');
    if (!o.jog || o.jog.status !== 'ativo') erro('Seu cadastro ainda não foi aprovado.');
    return { tipo: 'super', status: 'aguardando', aberta: true, lugares: lug, dono: o.uid, criadaEm: o.now, atualizadaEm: o.now,
      jogadores: [S.jogadorDe(o.uid, o.jog)], uids: [o.uid], temporadaId: o.temporadaId || '' };
  };
  S.entrar = function (m, uid, jog, now) {
    m = clone(m);
    if (!jog || jog.status !== 'ativo') erro('Seu cadastro ainda não foi aprovado.');
    if (m.status !== 'aguardando') erro('Esta mesa já começou.');
    if (m.uids.indexOf(uid) >= 0) return m;
    if (m.jogadores.length >= m.lugares) erro('A mesa está cheia.');
    m.jogadores.push(S.jogadorDe(uid, jog)); m.uids.push(uid); m.atualizadaEm = now;
    return m;
  };
  S.NOMES_ROBO = ['Robô Turbo', 'Robô Pistão', 'Robô Faísca'];
  S.addRobos = function (m, uid, now) {
    m = clone(m);
    if (m.status !== 'aguardando') erro('Esta mesa já começou.');
    if (m.dono !== uid) erro('Só quem criou a mesa pode chamar robôs.');
    var usados = m.jogadores.map(function (j) { return j.ap; }), k = 0;
    while (m.jogadores.length < m.lugares) {
      var nome = S.NOMES_ROBO.filter(function (x) { return usados.indexOf(x) < 0; })[0] || ('Robô ' + (k + 1));
      usados.push(nome); k++;
      var id = 'bot-' + m.jogadores.length + '-' + (now % 100000);
      m.jogadores.push({ uid: id, ap: nome, nm: nome, a: '', bot: true }); m.uids.push(id);
    }
    m.temRobo = true; m.atualizadaEm = now;
    return m;
  };
  S.sair = function (m, uid, now) {
    m = clone(m);
    if (m.status !== 'aguardando') erro('A partida já começou. Use "Propor encerrar" no menu da mesa.');
    var i = m.uids.indexOf(uid); if (i < 0) return m;
    m.jogadores.splice(i, 1); m.uids.splice(i, 1); m.atualizadaEm = now;
    if (!m.jogadores.some(function (j) { return !j.bot; })) { m.status = 'cancelada'; m.aberta = false; }
    else if (m.dono === uid) m.dono = m.uids[0];
    return m;
  };

  // ---------- início ----------
  S.iniciar = function (m, uid, seed, now) {
    if (m.status !== 'aguardando') erro('Esta mesa já começou.');
    if (uid && uid !== m.dono && m.jogadores.length < m.lugares) erro('Só quem criou a mesa pode começar antes de lotar.');
    if (m.jogadores.length < S.MIN) erro('Precisa de pelo menos 2 pessoas na mesa.');
    var E = clone(m);
    E.status = 'jogando'; E.seed = seed >>> 0; E.rc = 0; E.seq = 0; E.hist = [];
    E.lugares = E.jogadores.length; E.iniciadaEm = now; E.ultimaJogadaEm = now; E.atualizadaEm = now;
    E.terminaEm = now + S.DURACAO;
    var r = rngDe(E);
    E.jogadores = L.shuffle(E.jogadores, r);
    E.uids = E.jogadores.map(function (j) { return j.uid; });
    var b = L.shuffle(S.baralho(), r);
    E.pilhas = {}; E.uids.forEach(function (u) { E.pilhas[u] = []; });
    var n = E.uids.length, porPessoa = Math.floor(b.length / n);
    for (var i = 0; i < porPessoa * n; i++) E.pilhas[E.uids[i % n]].push(b[i]);
    E.monte = b.slice(porPessoa * n);                     // sobra vai para o monte e fica com quem vencer a 1ª rodada
    E.vez = 0; E.rodada = 0; E.vitR = {}; E.uids.forEach(function (u) { E.vitR[u] = 0; });
    E.votosEncerrar = []; E.vencedor = ''; E.rev = null; E.morteSubita = false;
    E.st = {}; E.uids.forEach(function (u) { E.st[u] = { sup: 0, caca: 0, bolada: 0, min: E.pilhas[u].length }; });
    log(E, 'Partida começou: ' + porPessoa + ' cartas para cada um. ' + apelido(E, E.uids[0]) + ' escolhe primeiro.');
    return E;
  };

  // ---------- rodada ----------
  function resolver(E, uid, k, now, auto) {
    var a = S.ATR[k]; if (!a) erro('Escolha um atributo.');
    var act = ativos(E), cartas = {};
    act.forEach(function (u) { cartas[u] = E.pilhas[u].shift(); });
    var cand = act.slice(), venc = null, regra = '';
    var sup = cand.filter(function (u) { return cartas[u] === S.SUPER; })[0];
    var temA = cand.some(function (u) { return S.CARTAS[cartas[u]].letra === 'A'; });
    if (sup) {
      if (!temA) { venc = [sup]; regra = 'super'; }
      else { cand = cand.filter(function (u) { return u !== sup; }); regra = 'superA'; }
    }
    if (!venc) {
      var melhor = null;
      cand.forEach(function (u) { var v = S.CARTAS[cartas[u]][k]; if (melhor === null || (a.menor ? v < melhor : v > melhor)) melhor = v; });
      venc = cand.filter(function (u) { return S.CARTAS[cartas[u]][k] === melhor; });
    }
    E.rodada++;
    var nmLev = 0, quem = apelido(E, uid), txt = (auto ? 'Tempo esgotado: o jogo escolheu ' : quem + ' escolheu ') + a.nome + '. ';
    var mesa = act.map(function (u) { return cartas[u]; });
    if (venc.length === 1) {
      var w = venc[0], ganhas = mesa.concat(E.monte), nm = E.monte.length; nmLev = nm;
      E.pilhas[w] = E.pilhas[w].concat(ganhas); E.monte = [];
      E.vitR[w] = (E.vitR[w] || 0) + 1;
      var sw = E.st[w] = E.st[w] || { sup: 0, caca: 0, bolada: 0, min: 99 };
      if (regra === 'super') sw.sup++;
      if (regra === 'superA' && S.CARTAS[cartas[w]].letra === 'A') sw.caca++;
      sw.bolada = Math.max(sw.bolada, ganhas.length);
      E.vez = seatDe(E, w);
      txt += regra === 'super' ? apelido(E, w) + ' jogou o SUPER AURA e levou ' + ganhas.length + ' cartas!' :
        (regra === 'superA' ? 'O Super Aura caiu para uma carta A! ' : '') + apelido(E, w) + ' levou ' + ganhas.length + ' cartas' + (nm ? ' (com o monte do empate)' : '') + '.';
    } else {
      E.monte = E.monte.concat(mesa);
      txt += (regra === 'superA' ? 'O Super Aura caiu para uma carta A, e deu ' : 'Deu ') + 'empate! As ' + mesa.length + ' cartas vão para o monte e ficam com quem vencer a próxima.';
      // quem escolheu escolhe de novo; se ficou sem cartas, passa para o próximo que ainda tem
      if (!(E.pilhas[uid] || []).length) proximaVez(E);
    }
    act.forEach(function (u) { var su = E.st[u] = E.st[u] || { sup: 0, caca: 0, bolada: 0, min: 99 }; su.min = Math.min(su.min, E.pilhas[u].length); });
    E.rev = { s: E.rodada, atr: k, por: uid, auto: !!auto, cartas: cartas, ordem: act, venc: venc.length === 1 ? venc[0] : '', empate: venc.length > 1 ? venc : [], regra: regra, levouMonte: venc.length === 1 ? nmLev : 0 };
    log(E, txt, { rodada: E.rodada });
    E.ultimaJogadaEm = now; E.atualizadaEm = now;
    checarFim(E, now);
    return E;
  }
  function proximaVez(E) {
    var N = E.uids.length;
    for (var i = 1; i <= N; i++) { var s = (E.vez + i) % N; if ((E.pilhas[E.uids[s]] || []).length) { E.vez = s; return; } }
  }
  function terminar(E, uid, now, txt) {
    E.status = 'fim'; E.aberta = false; E.vencedor = uid; E.fimEm = now;
    if (uid && E.monte.length) { E.pilhas[uid] = E.pilhas[uid].concat(E.monte); E.monte = []; }
    log(E, txt);
  }
  function checarFim(E, now) {
    var act = ativos(E);
    if (act.length === 1) { E.limpa = true; return terminar(E, act[0], now, apelido(E, act[0]) + ' ficou com todas as cartas e venceu!'); }
    if (!act.length) {
      var top = E.uids.slice().sort(function (a, b) { return (E.vitR[b] || 0) - (E.vitR[a] || 0); })[0];
      return terminar(E, top, now, 'As últimas cartas empataram. ' + apelido(E, top) + ' venceu mais rodadas e leva a partida!');
    }
    if (now >= E.terminaEm) {
      var cont = act.map(function (u) { return { u: u, n: E.pilhas[u].length }; }).sort(function (a, b) { return b.n - a.n; });
      if (cont[0].n > cont[1].n) return terminar(E, cont[0].u, now, 'Fim do tempo! ' + apelido(E, cont[0].u) + ' venceu com ' + cont[0].n + ' cartas.');
      if (!E.morteSubita) { E.morteSubita = true; log(E, 'Fim do tempo com empate no número de cartas: morte súbita! Quem vencer a próxima rodada sozinho leva.'); }
    }
  }

  // ---------- ações ----------
  S.acao = function (E0, uid, a, now) {
    var E = clone(E0);
    a = a || {};
    if (seatDe(E, uid) < 0) erro('Você não está nesta mesa.');
    if (E.status === 'fim' || E.status === 'encerrada') erro('Esta partida já terminou.');
    if (a.op === 'votarEncerrar') {
      var v = E.votosEncerrar.filter(function (x) { return x !== uid; });
      if (a.sim !== false) v.push(uid);
      E.votosEncerrar = v;
      if (humanos(E).every(function (u) { return v.indexOf(u) >= 0; })) {
        E.status = 'encerrada'; E.aberta = false; E.fimEm = now;
        log(E, 'Todos concordaram: partida encerrada sem resultado.');
      } else if (a.sim !== false) log(E, apelido(E, uid) + ' propôs encerrar a partida (' + v.length + ' de ' + humanos(E).length + ').');
      E.atualizadaEm = now; return E;
    }
    if (a.op === 'escolher') {
      if (E.status !== 'jogando') erro('A partida não está em andamento.');
      if (E.uids[E.vez] !== uid) erro('Não é a sua vez de escolher.');
      return resolver(E, uid, String(a.atr || ''), now, !!a.auto);
    }
    erro('Ação desconhecida.');
  };

  // ---------- estratégia do robô ----------
  S.bot = function (E, uid, r) {
    r = r || Math.random;
    var top = (E.pilhas[uid] || [])[0];
    var l = S.ATRS.map(function (a) { return { k: a.k, f: S.forca(top, a.k) + r() * 0.08 }; }).sort(function (x, y) { return y.f - x.f; });
    return l[r() < 0.85 ? 0 : 1].k;
  };
  // robô na vez, ou pessoa que estourou o tempo de escolha
  S.acaoRobo = function (E, now, ehRoboFn) {
    var eh = ehRoboFn || function (u) { return ehRobo(E, u); };
    if (E.status !== 'jogando') return null;
    var vez = E.uids[E.vez], parado = now - (E.ultimaJogadaEm || 0);
    if (eh(vez)) { if (parado < S.ESPERA_ROBO) return null; return S.acao(E, vez, { op: 'escolher', atr: S.bot(E, vez, rngDe(E)) }, now); }
    if (parado < S.VEZ_MS) return null;
    return S.acao(E, vez, { op: 'escolher', atr: S.bot(E, vez, rngDe(E)), auto: true }, now);
  };
  S.roboPendente = function (m) {
    if (!m || m.status !== 'jogando') return 0;
    var j = m.jogadores[m.vez];
    return (m.ultimaJogadaEm || 0) + (j && j.bot ? S.ESPERA_ROBO : S.VEZ_MS) + 300;
  };

  // ---------- separar o estado para o banco ----------
  // mesa (mesas/{id}): todos veem; montes/{id}: só o servidor; maos/{id}_{uid}: só o dono vê a carta do topo da própria pilha.
  var PRIVADOS = ['pilhas', 'monte', 'seed', 'rc'];
  S.publico = function (E) {
    var m = {};
    Object.keys(E).forEach(function (k) { if (PRIVADOS.indexOf(k) < 0) m[k] = clone(E[k]); });
    if (E.pilhas) { m.nCartas = {}; E.uids.forEach(function (u) { m.nCartas[u] = (E.pilhas[u] || []).length; }); m.nMonte = E.monte.length; }
    return m;
  };
  S.privado = function (E) { return { pilhas: clone(E.pilhas), monte: E.monte.slice(), seed: E.seed, rc: E.rc }; };
  S.mao = function (E, uid, mid) { var p = E.pilhas[uid] || []; return { uid: uid, mesaId: mid, cartas: p.slice(0, 1), n: p.length }; };
  S.compor = function (mesa, priv) {
    var E = clone(mesa);
    delete E.nCartas; delete E.nMonte;
    E.pilhas = clone(priv.pilhas); E.monte = priv.monte.slice(); E.seed = priv.seed; E.rc = priv.rc;
    return E;
  };
  S.resultado = function (E, mesaId) {
    var st = {};
    E.uids.forEach(function (u) { var x = (E.st || {})[u] || {}; st[u] = { rodadas: E.vitR[u] || 0, cartas: (E.pilhas[u] || []).length, sup: x.sup || 0, caca: x.caca || 0, bolada: x.bolada || 0, min: x.min == null ? 99 : x.min }; });
    return { tipo: 'super', mesaId: mesaId, temporadaId: E.temporadaId || '', fimEm: E.fimEm, iniciadaEm: E.iniciadaEm, vencedor: E.vencedor, limpa: !!E.limpa,
      uids: E.uids.slice(), jogadores: clone(E.jogadores), stats: st, temRobo: !!E.temRobo };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = S; else root.SuperAura = S;
})(this);
