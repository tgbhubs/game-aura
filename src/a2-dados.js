/* ================== ESTADO ================== */
var B = null;
var S = {
  user: null, me: null, meOk: false, tab: 'inicio', admTab: 'temporada',
  rankModo: 'rodada', rankRodada: '', rankTemp: '', authTela: 'login', authErro: '', authInfo: '', ocupado: false,
  pergFiltro: 'Todos', pergBusca: '', admRodadaCorrida: '', pessoasFiltro: 'pendente', renderPendente: false
};
var D = {
  config: null, configOk: false, areas: {}, temporadas: {}, rodadas: {}, placares: {}, jogadores: {},
  meusQuiz: {}, minhasCorridas: {}, perguntas: {}, segredo: null, admCorridas: null, outrasTemp: {}, mesas: {}, partidas: {}, treinos: {}, transacoes: {}, garagem: null, carteira: null, anuncios: {}
};
var subUser = [], subTemp = [], subAdm = [];
function limpar(lista) { lista.forEach(function (u) { try { u(); } catch (e) { } }); lista.length = 0; }

function ativo() { return !!(S.me && S.me.status === 'ativo'); }
function ehMaster() { return !!(D.config && S.user && D.config.masterUid === S.user.uid); }
function ehAdm() { return ativo() && (S.me.papel === 'adm' || ehMaster()); }
function tempAtivaId() { return D.config && D.config.temporadaAtiva; }
function tempAtiva() { var id = tempAtivaId(); return id ? D.temporadas[id] : null; }
function areaNome(id) { var a = D.areas[id]; return a ? a.nome + (a.status === 'pendente' ? ' (em aprovação)' : '') : (id || '—'); }
function areasAtivas() {
  return Object.keys(D.areas).filter(function (k) { return D.areas[k].status === 'ativa'; })
    .sort(function (a, b) { return D.areas[a].nome.localeCompare(D.areas[b].nome); });
}
function rodadasDe(tid, fonte) {
  var R = fonte || D.rodadas;
  return Object.keys(R).filter(function (id) { return R[id].temporadaId === tid; })
    .map(function (id) { var r = JSON.parse(JSON.stringify(R[id])); r.id = id; return r; })
    .sort(function (a, b) { return a.n - b.n; });
}
function rodadaAtual() {
  var tid = tempAtivaId(); if (!tid) return null;
  var t = D.temporadas[tid]; if (t && t.status === 'encerrada') return null;
  var now = Date.now();
  var l = rodadasDe(tid).filter(function (r) { return now >= r.inicio && now <= r.fim; });
  return l[0] || null;
}
function proximaRodada() {
  var tid = tempAtivaId(); if (!tid) return null;
  var now = Date.now();
  return rodadasDe(tid).filter(function (r) { return r.inicio > now; })[0] || null;
}
function jogDe(uid, e) {
  var j = D.jogadores[uid];
  if (j) return j;
  if (e) return { nome: e.nm || '', apelido: e.ap || '', areaId: e.a };
  return null;
}

/* ================== ASSINATURAS ================== */
function assinarBase() {
  B.ouvirDoc('config/geral', function (d) { D.config = d; D.configOk = true; reassinarTemporada(); render(); });
  B.ouvirCol('areas', null, function (m) { D.areas = m; render(); });
  B.ouvirCol('temporadas', null, function (m) { D.temporadas = m; render(); });
  B.onAuth(function (u) {
    limpar(subUser); limpar(subTemp); limpar(subAdm);
    S.user = u; S.me = null; S.meOk = false; S.ativoAssinado = false; S.tidAssinado = null;
    D.jogadores = {}; D.meusQuiz = {}; D.minhasCorridas = {}; D.placares = {}; D.rodadas = {}; D.perguntas = {}; D.mesas = {}; D.partidas = {}; D.treinos = {}; D.transacoes = {}; D.garagem = null; D.carteira = null; D.anuncios = {};
    if (u) {
      subUser.push(B.ouvirDoc('jogadores/' + u.uid, function (d) {
        S.me = d; S.meOk = true;
        if (d && d.status === 'ativo' && !S.ativoAssinado) assinarAtivo();
        else if (ehAdm() && !subAdm.length) assinarAdm();
        render();
      }));
    }
    render(true);
  });
}
function assinarAtivo() {
  S.ativoAssinado = true;
  subUser.push(B.ouvirCol('jogadores', null, function (m) { D.jogadores = m; render(); }));
  subUser.push(B.ouvirDoc('garagens/' + S.user.uid, function (d) { D.garagem = d; render(); }));
  subUser.push(B.ouvirDoc('carteira/' + S.user.uid, function (d) { var mudou = D.carteira && d && JSON.stringify(d) !== JSON.stringify(D.carteira); D.carteira = d; if (mudou && typeof atualizarSaldo === 'function') atualizarSaldo(); render(); }));
  subUser.push(B.ouvirCol('anuncios', [['status', '==', 'ativo']], function (m) { D.anuncios = m; render(); }));
  subUser.push(B.ouvirCol('treinos', null, function (m) { D.treinos = m; render(); }));
  // todos os duelos (são poucos): os meus para jogar e os encerrados para o ranking e as conquistas
  subUser.push(B.ouvirCol('duelos', null, function (m) { D.duelos = m; render(); }));
  subUser.push(B.ouvirCol('transacoes', null, function (m) { D.transacoes = m; render(); }));
  subUser.push(B.ouvirCol('mesas', [['aberta', '==', true]], function (m) { D.mesas = m; render(); if (typeof placaAtualizarLista === 'function') placaAtualizarLista(); }));
  reassinarTemporada();
  assinarAdm();
}
function assinarAdm() {
  limpar(subAdm);
  if (!ehAdm()) return;
  subAdm.push(B.ouvirCol('perguntas', null, function (m) { D.perguntas = m; render(); }));
  subAdm.push(B.ouvirDoc('segredos/acesso', function (d) { D.segredo = d; render(); }));
}
function reassinarTemporada() {
  var tid = tempAtivaId();
  if (S.user && ativo() && tid && tid === S.tidAssinado && subTemp.length) { if (ehAdm() && !subAdm.length) assinarAdm(); return; }
  limpar(subTemp); S.tidAssinado = null;
  if (!S.user || !ativo() || !tid) return;
  S.tidAssinado = tid;
  var uid = S.user.uid;
  subTemp.push(B.ouvirCol('rodadas', [['temporadaId', '==', tid]], function (m) { D.rodadas = m; render(); }));
  subTemp.push(B.ouvirCol('placar', [['temporadaId', '==', tid]], function (m) { D.placares = m; render(); }));
  subTemp.push(B.ouvirCol('quiz', [['uid', '==', uid], ['temporadaId', '==', tid]], function (m) { D.meusQuiz = m; render(); }));
  subTemp.push(B.ouvirCol('corrida', [['uid', '==', uid], ['temporadaId', '==', tid]], function (m) { D.minhasCorridas = m; render(); }));
  subTemp.push(B.ouvirCol('placaPartidas', [['temporadaId', '==', tid]], function (m) { D.partidas = m; render(); }));
  if (ehAdm() && !subAdm.length) assinarAdm();
}

/* ================== CÁLCULOS ================== */
var BADGES = {
  gabaritou: { e: '🧠', t: 'Gabaritou', d: 'Acertou 10 de 10 no quiz' },
  relampago: { e: '⚡', t: 'Relâmpago', d: 'Gabarito mais rápido da rodada' },
  piloto: { e: '🏁', t: 'Piloto de Ouro', d: 'Passou de 120 s na corrida' },
  combo: { e: '💎', t: 'Combo Perfeito', d: '10/10 no quiz e 90 s+ na corrida na mesma rodada' },
  liderRodada: { e: '🥇', t: 'Líder da Rodada', d: '1º lugar no ranking da rodada' },
  liderTemporada: { e: '🏆', t: 'Líder da Temporada', d: '1º lugar no ranking final da temporada' },
  presenca: { e: '📅', t: 'Presença VIP', d: 'Jogou 4 rodadas seguidas' },
  virada: { e: '🚀', t: 'Virada', d: 'Subiu 5+ posições no ranking da temporada numa rodada' },
  timeCampeao: { e: '🤝', t: 'Time Campeão', d: 'Sua área foi a 1ª da rodada' }
};
var COMO_BADGES = {"gabaritou": "Acerte as 10 perguntas do quiz de uma rodada.", "relampago": "Gabarite o quiz (10 de 10) no menor tempo entre todos da rodada.", "piloto": "Passe de 120 s numa corrida valendo (a da rodada, não o treino).", "combo": "Na mesma rodada, faça 10 de 10 no quiz e 90 s ou mais na corrida valendo.", "liderRodada": "Termine a rodada em 1º lugar no ranking (quiz + corrida).", "liderTemporada": "Termine a temporada em 1º lugar no ranking geral.", "presenca": "Jogue 4 rodadas seguidas, sem pular nenhuma semana.", "virada": "Suba 5 posições ou mais no ranking da temporada de uma rodada para a outra.", "timeCampeao": "Ajude sua área a terminar a rodada em 1º no ranking por áreas: quanto mais gente da área jogando, melhor.", "placaPrimeira": "Vença uma partida de Placa! na temporada.", "placaSequencia": "Vença 3 partidas de Placa! seguidas.", "placaGuincheiro": "Acumule Guinchos até alguém ter que comprar 8 cartas ou mais por sua causa.", "placaSegurado": "Bata a partida usando uma carta Seguro como a última da mão.", "placaFiscal": "Pegue 5 jogadores que esqueceram de dizer “Placa!” com uma carta na mão.", "duelPrimeiro": "Desafie alguém em Duelos (na Garagem) e vença a melhor de 3.", "duelImbativel": "Vença 3 duelos seguidos, sem perder nenhum no meio.", "duelDuelista": "Vença 5 duelos na temporada.", "duelVarrida": "Vença um duelo por 2 a 0, sem precisar da terceira corrida.", "duelVirada": "Perca a primeira corrida de um duelo e vença as outras duas.", "duelChave": "Vença um duelo em que o outro apostou um carro: ele passa a ser seu.", "duelTudo": "Vença um duelo em que o outro apostou o máximo, 100 créditos."};
var ORDEM_BADGES = ['liderTemporada', 'liderRodada', 'combo', 'gabaritou', 'relampago', 'piloto', 'virada', 'presenca', 'timeCampeao'];
BADGES.placaPrimeira = { e: '🪪', t: 'Primeira Placa', d: 'Venceu a primeira partida de Placa! na temporada' };
BADGES.placaSequencia = { e: '🔥', t: 'Sequência', d: 'Venceu 3 partidas de Placa! seguidas' };
BADGES.placaGuincheiro = { e: '🚛', t: 'Guincheiro', d: 'Fez alguém comprar 8 ou mais com Guincho acumulado' };
BADGES.placaSegurado = { e: '🛡️', t: 'Segurado', d: 'Venceu jogando um Seguro como última carta' };
BADGES.placaFiscal = { e: '👮', t: 'Fiscal', d: 'Aplicou 5 multas de "Placa!" na temporada' };
BADGES.duelPrimeiro = { e: '⚔️', t: 'Primeiro duelo', d: 'Venceu o primeiro duelo na temporada' };
BADGES.duelImbativel = { e: '🗡️', t: 'Imbatível', d: 'Venceu 3 duelos seguidos' };
BADGES.duelDuelista = { e: '🏅', t: 'Duelista', d: 'Venceu 5 duelos na temporada' };
BADGES.duelVarrida = { e: '🧹', t: 'Varrida', d: 'Venceu um duelo por 2 a 0' };
BADGES.duelVirada = { e: '🔄', t: 'Virada no duelo', d: 'Perdeu a primeira corrida e venceu o duelo' };
BADGES.duelChave = { e: '🔑', t: 'Tomou a chave', d: 'Ganhou um carro num duelo' };
BADGES.duelTudo = { e: '💰', t: 'Tudo ou nada', d: 'Venceu um duelo em que o outro apostou 100 créditos' };
Object.keys(COMO_BADGES).forEach(function (k) { if (BADGES[k]) BADGES[k].como = COMO_BADGES[k]; });
var ORDEM_DUELO = ['duelPrimeiro', 'duelImbativel', 'duelDuelista', 'duelVarrida', 'duelVirada', 'duelChave', 'duelTudo'];
// ranking, estatísticas e conquistas dos duelos encerrados na temporada
function calcDuelos(tid) {
  var t = D.temporadas && D.temporadas[tid], ini = t ? t.inicio : 0, fim = t ? t.inicio + (t.semanas || 0) * 7 * 86400000 : Infinity;
  var lista = Object.keys(D.duelos || {}).map(function (k) { var d = D.duelos[k]; d._id = k; return d; })
    .filter(function (d) { return d.status === 'fim' && d.fimEm >= ini && d.fimEm < fim; }).sort(function (a, b) { return a.fimEm - b.fimEm; });
  var por = {}, badges = {};
  function add(uid, tipo, d) { (badges[uid] = badges[uid] || []).push({ tipo: tipo, rid: 'duelo|' + d._id, n: null, tid: tid }); }
  function px(uid, ap) { var x = por[uid] = por[uid] || { uid: uid, ap: ap, duelos: 0, vitorias: 0, derrotas: 0, empates: 0, creditos: 0, carrosGanhos: 0, carrosPerdidos: 0, seq: 0, maiorSeq: 0, varridas: 0, viradas: 0 }; x.ap = ap || x.ap; return x; }
  lista.forEach(function (d) {
    ['de', 'para'].forEach(function (lado) {
      var o = lado === 'de' ? 'para' : 'de', uid = d[lado], x = px(uid, d.ap[lado]);
      x.duelos++;
      if (!d.vencedor) { x.empates++; x.seq = 0; return; }
      if (d.vencedor === uid) {
        x.vitorias++; x.seq++; x.maiorSeq = Math.max(x.maiorSeq, x.seq);
        var ap = d.aposta[o];
        if (ap.tipo === 'carro') { x.carrosGanhos++; add(uid, 'duelChave', d); } else { x.creditos += ap.valor; if (ap.valor >= 100) add(uid, 'duelTudo', d); }
        if (x.vitorias === 1) add(uid, 'duelPrimeiro', d);
        if (x.seq === 3) add(uid, 'duelImbativel', d);
        if (x.vitorias === 5) add(uid, 'duelDuelista', d);
        if (d.placar && d.placar[lado] === 2 && d.placar[o] === 0) { x.varridas++; add(uid, 'duelVarrida', d); }
        if (d.venceu && d.venceu[0] === o) { x.viradas++; add(uid, 'duelVirada', d); }
      } else {
        x.derrotas++; x.seq = 0;
        var mp = d.aposta[lado];
        if (mp.tipo === 'carro') x.carrosPerdidos++; else x.creditos -= mp.valor;
      }
    });
  });
  var arr = Object.keys(por).map(function (k) { var x = por[k]; x.taxa = x.duelos ? x.vitorias / x.duelos : 0; return x; });
  arr.sort(function (a, b) { return b.vitorias - a.vitorias || b.taxa - a.taxa || b.creditos - a.creditos || (a.ap || '').localeCompare(b.ap || ''); });
  arr.forEach(function (x, i) { var p = arr[i - 1]; x.pos = (p && p.vitorias === x.vitorias && p.taxa === x.taxa && p.creditos === x.creditos) ? p.pos : i + 1; });
  return { ranking: arr, por: por, badges: badges, duelos: lista };
}
var ORDEM_PLACA = ['placaPrimeira', 'placaSequencia', 'placaGuincheiro', 'placaSegurado', 'placaFiscal'];
var PLACA_MIN = 5;
// ranking e conquistas do Placa! (separados do quiz e da corrida)
function calcPlaca(tid) {
  var lista = Object.keys(D.partidas).map(function (k) { return D.partidas[k]; })
    .filter(function (p) { return p.temporadaId === tid && p.tipo !== 'super'; }).sort(function (a, b) { return a.fimEm - b.fimEm; });
  var por = {}, badges = {}, seq = {}, multas = {};
  function add(uid, tipo, p) { (badges[uid] = badges[uid] || []).push({ tipo: tipo, rid: 'placa|' + p.mesaId, n: null, tid: tid }); }
  lista.forEach(function (p) {
    (p.jogadores || []).forEach(function (j) {
      var x = por[j.uid] = por[j.uid] || { uid: j.uid, partidas: 0, vitorias: 0, a: j.a, ap: j.ap, nm: j.nm };
      x.partidas++; x.ap = j.ap; x.nm = j.nm; x.a = j.a;
      var st = (p.stats || {})[j.uid] || {};
      if (st.guincho8) add(j.uid, 'placaGuincheiro', p);
      var antes = multas[j.uid] || 0; multas[j.uid] = antes + (st.multas || 0);
      if (antes < 5 && multas[j.uid] >= 5) add(j.uid, 'placaFiscal', p);
      if (p.vencedor === j.uid) {
        x.vitorias++;
        if (x.vitorias === 1) add(j.uid, 'placaPrimeira', p);
        seq[j.uid] = (seq[j.uid] || 0) + 1; if (seq[j.uid] === 3) add(j.uid, 'placaSequencia', p);
        if (p.segurado) add(j.uid, 'placaSegurado', p);
      } else seq[j.uid] = 0;
    });
  });
  var arr = Object.keys(por).map(function (k) { var x = por[k]; x.taxa = x.partidas ? x.vitorias / x.partidas : 0; x.elegivel = x.partidas >= PLACA_MIN; return x; });
  arr.sort(function (a, b) { return (b.elegivel - a.elegivel) || b.vitorias - a.vitorias || b.taxa - a.taxa || b.partidas - a.partidas || (a.ap || '').localeCompare(b.ap || ''); });
  var pos = 0; arr.forEach(function (x, i) { x.pos = x.elegivel ? ((i > 0 && arr[i - 1].elegivel && arr[i - 1].vitorias === x.vitorias && arr[i - 1].taxa === x.taxa) ? arr[i - 1].pos : i + 1) : null; });
  return { ranking: arr, badges: badges, partidas: lista };
}

// ranking e conquistas do Super Aura na temporada (partidas contra pessoas)
BADGES.superPrimeira = { e: '🃏', t: 'Primeira Carta', d: 'Venceu a primeira partida de Super Aura na temporada', como: 'Vença uma partida de Super Aura contra colegas.' };
BADGES.superSequencia = { e: '🔥', t: 'Mão Quente', d: 'Venceu 3 partidas de Super Aura seguidas', como: 'Vença 3 partidas de Super Aura seguidas.' };
BADGES.superTrunfo = { e: '⭐', t: 'Super Trunfo', d: 'Venceu uma rodada com a carta Super Aura', como: 'Jogue a carta ★ Super Aura e vença a rodada (sem carta A na mesa).' };
BADGES.superCacador = { e: '🎯', t: 'Caça ao Super', d: 'Derrubou o Super Aura com uma carta A', como: 'Vença uma rodada com uma carta A contra o ★ Super Aura.' };
BADGES.superBolada = { e: '💰', t: 'Bolada', d: 'Levou 8 cartas ou mais numa rodada só', como: 'Leve 8 cartas ou mais numa única rodada (vale o monte dos empates).' };
BADGES.superVirada = { e: '🔄', t: 'Volta por Cima', d: 'Venceu depois de ficar com 3 cartas ou menos', como: 'Chegue a 3 cartas ou menos e ainda vença a partida.' };
BADGES.superLimpa = { e: '🧹', t: 'Mesa Limpa', d: 'Venceu ficando com todas as cartas', como: 'Vença ficando com as 28 cartas, antes de acabar o tempo.' };
var ORDEM_SUPER = ['superPrimeira', 'superSequencia', 'superTrunfo', 'superCacador', 'superBolada', 'superVirada', 'superLimpa'];
function calcSuper(tid) {
  var por = {}, badges = {}, seq = {};
  function add(uid, tipo, p) { (badges[uid] = badges[uid] || []).push({ tipo: tipo, rid: 'super|' + p.mesaId, n: null, tid: tid }); }
  Object.keys(D.partidas).map(function (k) { return D.partidas[k]; }).filter(function (p) { return p.tipo === 'super' && p.temporadaId === tid; })
    .sort(function (a, b) { return a.fimEm - b.fimEm; }).forEach(function (p) {
    (p.jogadores || []).forEach(function (j) {
      if (j.bot) return;
      var x = por[j.uid] = por[j.uid] || { uid: j.uid, ap: j.ap, nm: j.nm, a: j.a, partidas: 0, vitorias: 0 };
      var st = (p.stats || {})[j.uid] || {};
      x.partidas++;
      if (st.sup) add(j.uid, 'superTrunfo', p);
      if (st.caca) add(j.uid, 'superCacador', p);
      if (st.bolada >= 8) add(j.uid, 'superBolada', p);
      if (p.vencedor === j.uid) {
        x.vitorias++;
        if (x.vitorias === 1) add(j.uid, 'superPrimeira', p);
        seq[j.uid] = (seq[j.uid] || 0) + 1; if (seq[j.uid] === 3) add(j.uid, 'superSequencia', p);
        if (st.min != null && st.min <= 3) add(j.uid, 'superVirada', p);
        if (p.limpa) add(j.uid, 'superLimpa', p);
      } else seq[j.uid] = 0;
    });
  });
  var arr = Object.keys(por).map(function (k) { return por[k]; });
  arr.sort(function (a, b) { return b.vitorias - a.vitorias || a.partidas - b.partidas || (a.ap || '').localeCompare(b.ap || ''); });
  arr.forEach(function (x, i) { var p = arr[i - 1]; x.pos = p && p.vitorias === x.vitorias && p.partidas === x.partidas ? p.pos : i + 1; });
  arr.badges = badges;
  return arr;
}

function linhasRodada(placar, k, temp) {
  var P = (placar && placar.p) || {}, out = [];
  Object.keys(P).forEach(function (uid) {
    var e = P[uid];
    var jogou = e.qf || typeof e.q === 'number' || (e.tn || 0) > 0;
    if (!jogou) return;
    var q = e.q || 0, c = e.c || 0, cp = temp ? Logica.pontosCorrida(c, temp) : Logica.curva(c, k);
    out.push({ uid: uid, q: q, qms: e.qms || 0, qf: !!e.qf, c: c, cp: cp, qp: q * 10, total: q * 10 + cp, a: e.a || '', ap: e.ap, nm: e.nm, tn: e.tn || 0 });
  });
  out.sort(function (a, b) { return b.total - a.total || a.qms - b.qms || (a.ap || '').localeCompare(b.ap || ''); });
  posicoes(out, function (a, b) { return a.total === b.total && a.qms === b.qms; });
  return out;
}
function posicoes(arr, igual) {
  arr.forEach(function (l, i) { l.pos = (i > 0 && igual(arr[i - 1], l)) ? arr[i - 1].pos : i + 1; });
}
function rankingAcumulado(acum) {
  var arr = Object.keys(acum).map(function (uid) { return acum[uid]; });
  arr.sort(function (a, b) { return b.total - a.total || b.rodadas - a.rodadas || b.quiz - a.quiz || (a.ap || '').localeCompare(b.ap || ''); });
  posicoes(arr, function (a, b) { return a.total === b.total && a.rodadas === b.rodadas && a.quiz === b.quiz; });
  return arr;
}
function areasDe(linhas, campo) {
  var g = {};
  linhas.forEach(function (l) {
    var j = D.jogadores[l.uid]; var a = (campo === 'atual' && j) ? j.areaId : l.a;
    if (!a) return;
    var x = g[a] = g[a] || { areaId: a, n: 0, soma: 0 };
    x.n++; x.soma += l.total;
  });
  var arr = Object.keys(g).map(function (k) { var x = g[k]; x.media = Math.round(x.soma / x.n * 10) / 10; x.elegivel = x.n >= 3; return x; });
  arr.sort(function (a, b) { return (b.elegivel - a.elegivel) || b.media - a.media; });
  var pos = 0; arr.forEach(function (x) { x.pos = x.elegivel ? ++pos : null; });
  return arr;
}

var _cache = { chave: '', val: null };
function calcTemporada(tid, fonteRod, fontePlac) {
  var temp = D.temporadas[tid] || D.outrasTemp[tid] || {};
  var rods = rodadasDe(tid, fonteRod);
  var P = fontePlac || D.placares;
  var chave = tid + '|' + JSON.stringify(P).length + '|' + rods.length + '|' + Math.floor(Date.now() / 60000) + '|' + (temp.status || '') + '|' + Object.keys(D.jogadores).length;
  if (!fonteRod && _cache.chave === chave) return _cache.val;
  var k = temp.k || 40, now = Date.now();
  var res = { temp: temp, k: k, rods: rods, rod: {}, areaRod: {}, badges: {}, final: [], acumAte: {} };
  var acum = {}, antes = null, streak = {};
  function add(uid, tipo, r) { (res.badges[uid] = res.badges[uid] || []).push({ tipo: tipo, rid: r ? r.id : tid, n: r ? r.n : null, tid: tid }); }
  rods.forEach(function (r) {
    if (now < r.inicio) return;
    var linhas = linhasRodada(P[r.id], k, temp);
    res.rod[r.id] = linhas;
    res.areaRod[r.id] = areasDe(linhas, 'rodada');
    linhas.forEach(function (l) {
      var x = acum[l.uid] = acum[l.uid] || { uid: l.uid, total: 0, rodadas: 0, quiz: 0, corrida: 0, a: l.a, ap: l.ap, nm: l.nm };
      x.total += l.total; x.rodadas++; x.quiz += l.qp; x.corrida += l.cp; x.a = l.a; x.ap = l.ap; x.nm = l.nm;
      if (l.q === 10) add(l.uid, 'gabaritou', r);
      if (l.c >= 120) add(l.uid, 'piloto', r);
      if (l.q === 10 && l.c >= 90) add(l.uid, 'combo', r);
    });
    var fechada = now > r.fim;
    r.fechada = fechada;
    var rk = rankingAcumulado(acum);
    res.acumAte[r.id] = rk;
    if (!fechada) return;
    if (linhas.length && linhas[0].total > 0) linhas.forEach(function (l) { if (l.total === linhas[0].total) add(l.uid, 'liderRodada', r); });
    var gab = linhas.filter(function (l) { return l.q === 10; });
    if (gab.length) { var mn = Math.min.apply(null, gab.map(function (l) { return l.qms; })); gab.forEach(function (l) { if (l.qms === mn) add(l.uid, 'relampago', r); }); }
    var ar = res.areaRod[r.id].filter(function (x) { return x.elegivel; });
    if (ar.length >= 2) linhas.forEach(function (l) { if (l.a === ar[0].areaId) add(l.uid, 'timeCampeao', r); });
    var jogaram = {}; linhas.forEach(function (l) { jogaram[l.uid] = true; });
    Object.keys(streak).forEach(function (u) { if (!jogaram[u]) streak[u] = 0; });
    linhas.forEach(function (l) { streak[l.uid] = (streak[l.uid] || 0) + 1; if (streak[l.uid] % 4 === 0) add(l.uid, 'presenca', r); });
    var agora = {}; rk.forEach(function (x) { agora[x.uid] = x.pos; });
    if (antes) Object.keys(agora).forEach(function (u) { if (antes[u] && antes[u] - agora[u] >= 5) add(u, 'virada', r); });
    antes = agora;
  });
  res.final = rankingAcumulado(acum);
  var ultima = rods[rods.length - 1];
  res.encerrada = temp.status === 'encerrada' || (ultima && now > ultima.fim);
  if (res.encerrada && res.final.length && res.final[0].total > 0) res.final.forEach(function (x) { if (x.total === res.final[0].total) add(x.uid, 'liderTemporada', null); });
  if (!fonteRod) _cache = { chave: chave, val: res };
  return res;
}
function badgeChave(b) { return b.tipo + '|' + b.rid; }
function meusBadges() {
  var tid = tempAtivaId(); if (!tid || !S.user) return [];
  var res = calcTemporada(tid);
  var l = (res.badges[S.user.uid] || []).concat(calcPlaca(tid).badges[S.user.uid] || []).concat(calcDuelos(tid).badges[S.user.uid] || []).concat(calcSuper(tid).badges[S.user.uid] || []);
  l.sort(function (a, b) { return (b.n || 99) - (a.n || 99) || ORDEM_BADGES.indexOf(a.tipo) - ORDEM_BADGES.indexOf(b.tipo); });
  return l;
}
function badgesNovos() {
  var vistos = lerLS('gi_vistos_' + S.user.uid, null);
  var todos = meusBadges();
  if (vistos === null) { gravarLS('gi_vistos_' + S.user.uid, todos.map(badgeChave)); return []; }
  return todos.filter(function (b) { return vistos.indexOf(badgeChave(b)) < 0; });
}
function marcarBadgesVistos() { gravarLS('gi_vistos_' + S.user.uid, meusBadges().map(badgeChave)); }

function minhaRodada(rid) {
  var uid = S.user.uid;
  var quiz = D.meusQuiz[rid + '_' + uid] || null;
  var tent = [];
  for (var n = 1; n <= 3; n++) tent.push(D.minhasCorridas[rid + '_' + uid + '_' + n] || null);
  var usadas = tent.filter(function (t) { return !!t; }).length;
  return { quiz: quiz, tent: tent, usadas: usadas, restantes: 3 - usadas, melhor: Logica.melhorTempo(tent) };
}
