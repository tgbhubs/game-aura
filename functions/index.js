/* Game icarros — Cloud Functions (corrigem o quiz e validam a corrida no servidor).
   O gabarito nunca vai para o navegador do jogador. */
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const L = require('./logica');

admin.initializeApp();
const db = admin.firestore();
// com a empresa toda jogando: mais instâncias e várias chamadas por instância (antes era 1 por vez, até 10 instâncias, e as chamadas faziam fila)
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 30, memory: '512MiB', cpu: 1, concurrency: 20 });

function uidDe(req) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Faça login para jogar.');
  return req.auth.uid;
}
function texto(v, nome) {
  if (typeof v !== 'string' || !v || v.length > 80 || v.indexOf('/') >= 0) throw new HttpsError('invalid-argument', 'Parâmetro inválido: ' + nome);
  return v;
}
function dados(s) { return s.exists ? s.data() : null; }
async function rodar(fn) {
  try { return await fn(); }
  catch (e) {
    if (e instanceof HttpsError) throw e;
    if (e && e.erroJogo) throw new HttpsError('failed-precondition', e.message);
    console.error(e);
    throw new HttpsError('internal', 'Erro no servidor. Tente de novo.');
  }
}
function gravarPlacar(tx, rodada, uid, entrada) {
  const p = {}; p[uid] = entrada;
  tx.set(db.doc('placar/' + rodada.id), { temporadaId: rodada.temporadaId, rodadaId: rodada.id, p: p }, { merge: true });
}

async function quiz(req, tipo) {
  const uid = uidDe(req);
  const rid = texto(req.data && req.data.rodadaId, 'rodadaId');
  return rodar(() => db.runTransaction(async (tx) => {
    const refs = [db.doc('jogadores/' + uid), db.doc('rodadas/' + rid), db.doc('gabarito/' + rid), db.doc('quiz/' + rid + '_' + uid)];
    const [j, r, g, q] = await Promise.all(refs.map((x) => tx.get(x)));
    const rodada = dados(r); if (rodada) rodada.id = rid;
    const ctx = { now: Date.now(), uid, jog: dados(j), rodada, gab: dados(g), quiz: dados(q), idx: req.data.idx, alt: req.data.alt };
    const res = tipo === 'iniciar' ? L.iniciarQuiz(ctx) : L.responderQuiz(ctx);
    if (res.quiz) tx.set(refs[3], res.quiz);
    if (res.placar) gravarPlacar(tx, rodada, uid, res.placar);
    return res.resp;
  }));
}
exports.iniciarQuiz = onCall((req) => quiz(req, 'iniciar'));
exports.responderQuiz = onCall((req) => quiz(req, 'responder'));

function refsTentativas(rid, uid) { return [1, 2, 3].map((n) => db.doc('corrida/' + rid + '_' + uid + '_' + n)); }

exports.iniciarCorrida = onCall((req) => {
  const uid = uidDe(req);
  const rid = texto(req.data && req.data.rodadaId, 'rodadaId');
  return rodar(() => db.runTransaction(async (tx) => {
    const tr = refsTentativas(rid, uid);
    const snaps = await Promise.all([db.doc('jogadores/' + uid), db.doc('rodadas/' + rid)].concat(tr).map((x) => tx.get(x)));
    const rodada = dados(snaps[1]); if (rodada) rodada.id = rid;
    const res = L.iniciarCorrida({ now: Date.now(), uid, jog: dados(snaps[0]), rodada, tent: snaps.slice(2).map(dados) });
    tx.set(tr[res.n - 1], res.doc);
    gravarPlacar(tx, rodada, uid, res.placar);
    return res.resp;
  }));
});

exports.finalizarCorrida = onCall((req) => {
  const uid = uidDe(req);
  const rid = texto(req.data && req.data.rodadaId, 'rodadaId');
  const n = Number(req.data.n);
  if (![1, 2, 3].includes(n)) throw new HttpsError('invalid-argument', 'Tentativa inválida.');
  return rodar(() => db.runTransaction(async (tx) => {
    const tr = refsTentativas(rid, uid);
    const snaps = await Promise.all([db.doc('jogadores/' + uid), db.doc('rodadas/' + rid)].concat(tr).map((x) => tx.get(x)));
    const multas = Math.floor(Number(req.data.multas) || 0), segs = Math.floor(Number(req.data.segExtra) || 0);
    const [cart, gar] = multas > 0 || segs > 0 ? await Promise.all([tx.get(db.doc('carteira/' + uid)), tx.get(db.doc('garagens/' + uid))]) : [null, null];
    const rodada = dados(snaps[1]); if (rodada) rodada.id = rid;
    const now = Date.now();
    const res = L.finalizarCorrida({ now, uid, jog: dados(snaps[0]), rodada, tent: snaps.slice(2).map(dados), n, tempo: req.data.tempo });
    tx.set(tr[n - 1], res.doc);
    gravarPlacar(tx, rodada, uid, res.placar);
    if (multas > 0) {
      const carro = String(req.data.carro || 'aura'), cat = G.catDoCarro(carro, dados(gar));
      const m = G.registrarMultas(dados(cart), Math.min(multas, G.maxMultas(res.resp.tempo)), cat === 'aura' && carro !== 'aura' ? 'aura' : carro, cat, 'corrida', now);
      if (m.novas) tx.set(db.doc('carteira/' + uid), m.carteira);
      res.resp.multas = m.novas;
      if (m.novas) cart.__c = m.carteira;
    }
    if (segs > 0 && res.resp.valido !== false) {
      const s = G.creditarSeguros((cart && cart.__c) || dados(cart), segs, res.resp.tempo, 'corrida', now);
      if (s.creditos) { tx.set(db.doc('carteira/' + uid), s.carteira); res.resp.segCreditos = s.creditos; }
    }
    return res.resp;
  }));
});

exports.anularTentativa = onCall((req) => {
  const uid = uidDe(req);
  const rid = texto(req.data && req.data.rodadaId, 'rodadaId');
  const alvo = texto(req.data && req.data.uid, 'uid');
  const n = Number(req.data.n);
  if (![1, 2, 3].includes(n)) throw new HttpsError('invalid-argument', 'Tentativa inválida.');
  return rodar(() => db.runTransaction(async (tx) => {
    const tr = refsTentativas(rid, alvo);
    const snaps = await Promise.all([db.doc('config/geral'), db.doc('jogadores/' + uid), db.doc('jogadores/' + alvo), db.doc('rodadas/' + rid)].concat(tr).map((x) => tx.get(x)));
    const cfg = dados(snaps[0]), eu = dados(snaps[1]);
    const adm = (cfg && cfg.masterUid === uid) || (eu && eu.status === 'ativo' && eu.papel === 'adm');
    if (!adm) throw new HttpsError('permission-denied', 'Apenas administradores.');
    const rodada = dados(snaps[3]); if (!rodada) throw new HttpsError('not-found', 'Rodada não encontrada.');
    rodada.id = rid;
    const res = L.anularTentativa({ jog: dados(snaps[2]) || {}, tent: snaps.slice(4).map(dados), n, anular: !!req.data.anular });
    tx.set(tr[n - 1], res.doc);
    gravarPlacar(tx, rodada, alvo, res.placar);
    return { ok: true };
  }));
});

/* ================== PLACA! ==================
   Mesa online de cartas. Monte e mãos ficam no servidor: cada pessoa só lê a própria mão. */
const P = require('./placa');
const crypto = require('crypto');

function semente() { return crypto.randomInt(1, 2147483647); }
function gravarEstado(tx, mid, E, antes) {
  tx.set(db.doc('mesas/' + mid), P.publico(E));
  tx.set(db.doc('montes/' + mid), P.privado(E));
  E.uids.forEach((u) => tx.set(db.doc('maos/' + mid + '_' + u), { uid: u, mesaId: mid, cartas: E.maos[u] }));
  (E.removidos || []).forEach((u) => tx.delete(db.doc('maos/' + mid + '_' + u)));
  // partidas com robô não contam para o ranking
  if (E.status === 'fim' && !E.temRobo && (!antes || antes.status !== 'fim')) tx.set(db.doc('placaPartidas/' + mid), P.resultado(E, mid));
}

exports.placa = onCall((req) => {
  const uid = uidDe(req);
  const d = req.data || {};
  const op = String(d.op || '');
  return rodar(async () => {
    if (op === 'criar') {
      const [j, cfg] = await Promise.all([db.doc('jogadores/' + uid).get(), db.doc('config/geral').get()]);
      const m = P.novaMesa({ uid, jog: dados(j), lugares: d.lugares, now: Date.now(), temporadaId: (dados(cfg) || {}).temporadaAtiva || '' });
      const ref = db.collection('mesas').doc();
      await ref.set(m);
      return { mesaId: ref.id };
    }
    const mid = texto(d.mesaId, 'mesaId');
    return db.runTransaction(async (tx) => {
      const mRef = db.doc('mesas/' + mid);
      const mesa = dados(await tx.get(mRef));
      if (!mesa || mesa.tipo === 'super') throw new HttpsError('not-found', 'Mesa não encontrada.');
      const now = Date.now();

      if (op === 'entrar' || op === 'sair' || op === 'iniciar') {
        const j = dados(await tx.get(db.doc('jogadores/' + uid)));
        if (op === 'entrar') {
          const m2 = P.entrar(mesa, uid, j, now);
          if (m2.jogadores.length === m2.lugares) gravarEstado(tx, mid, P.iniciar(m2, null, semente(), now));
          else tx.set(mRef, m2);
        } else if (op === 'sair') tx.set(mRef, P.sair(mesa, uid, now));
        else gravarEstado(tx, mid, P.iniciar(mesa, uid, semente(), now));
        return { ok: true };
      }
      if (op === 'robos') {
        const m2 = P.addRobos(mesa, uid, now);
        gravarEstado(tx, mid, P.iniciar(m2, null, semente(), now));
        return { ok: true };
      }
      if (op === 'robo') {
        // alguém da mesa pede a vez dos robôs; o servidor decide se é hora de algum robô jogar
        if (mesa.uids.indexOf(uid) < 0) throw new HttpsError('permission-denied', 'Você não está nesta mesa.');
        if (!mesa.temRobo || mesa.status !== 'jogando') return { feito: false };
        const privR = dados(await tx.get(db.doc('montes/' + mid)));
        const snapsR = await Promise.all(mesa.uids.map((u) => tx.get(db.doc('maos/' + mid + '_' + u))));
        const maosR = {};
        mesa.uids.forEach((u, i) => { maosR[u] = (dados(snapsR[i]) || {}).cartas || []; });
        const ER = P.acaoRobo(P.compor(mesa, privR, maosR), now);
        if (!ER) return { feito: false };
        gravarEstado(tx, mid, ER, mesa);
        return { feito: true };
      }
      if (op === 'revanche') {
        if (mesa.uids.indexOf(uid) < 0) throw new HttpsError('permission-denied', 'Você não estava nesta mesa.');
        if (mesa.revanche) return { mesaId: mesa.revanche };
        if (mesa.status !== 'fim' && mesa.status !== 'encerrada') throw new HttpsError('failed-precondition', 'A partida ainda não terminou.');
        const [j, cfg] = await Promise.all([tx.get(db.doc('jogadores/' + uid)), tx.get(db.doc('config/geral'))]);
        let nova = P.novaMesa({ uid, jog: dados(j), lugares: mesa.lugares, now, temporadaId: (dados(cfg) || {}).temporadaAtiva || '' });
        const ref = db.collection('mesas').doc();
        // mesa só com você e robôs: a revanche já começa com robôs de novo
        const outrosHumanos = mesa.jogadores.filter((x) => !x.bot && x.uid !== uid).length;
        if (mesa.temRobo && !outrosHumanos) {
          nova = P.addRobos(nova, uid, now);
          gravarEstado(tx, ref.id, P.iniciar(nova, null, semente(), now));
        } else tx.set(ref, nova);
        tx.update(mRef, { revanche: ref.id });
        return { mesaId: ref.id };
      }
      if (op === 'fecharMesa') {
        const [cfg, eu] = await Promise.all([tx.get(db.doc('config/geral')), tx.get(db.doc('jogadores/' + uid))]);
        const c = dados(cfg), e = dados(eu);
        const adm = (c && c.masterUid === uid) || (e && e.status === 'ativo' && e.papel === 'adm');
        if (!adm) throw new HttpsError('permission-denied', 'Apenas administradores.');
        tx.update(mRef, { status: 'encerrada', aberta: false, fimEm: now, atualizadaEm: now });
        return { ok: true };
      }
      // jogada
      if (mesa.status === 'aguardando' || mesa.status === 'cancelada') throw new HttpsError('failed-precondition', 'A partida ainda não começou.');
      const priv = dados(await tx.get(db.doc('montes/' + mid)));
      const snaps = await Promise.all(mesa.uids.map((u) => tx.get(db.doc('maos/' + mid + '_' + u))));
      const maos = {};
      mesa.uids.forEach((u, i) => { maos[u] = (dados(snaps[i]) || {}).cartas || []; });
      const E = P.compor(mesa, priv, maos);
      const acao = { op, carta: d.carta, cor: d.cor, alvo: d.alvo, sim: d.sim };
      const E2 = P.acao(E, uid, acao, now);
      gravarEstado(tx, mid, E2, mesa);
      return { ok: true };
    });
  });
});

/* ================== DESAFIO DO SIMULADOR (festa de fim de ano) ==================
   Prestadores (Nox Concept) registram a melhor volta de cada pessoa em Interlagos, com um PIN definido pela administração.
   Administradores também podem registrar sem PIN. O ranking (melhor volta por pessoa) aparece no Início. */
const SIM_MIN = 40000, SIM_MAX = 300000;
async function simAutorizado(req, d) {
  if (req.auth && req.auth.uid) {
    const [cfg, eu] = await Promise.all([db.doc('config/geral').get(), db.doc('jogadores/' + req.auth.uid).get()]);
    const c = dados(cfg) || {}, e = dados(eu) || {};
    if (c.masterUid === req.auth.uid || (e.status === 'ativo' && e.papel === 'adm')) return 'adm:' + req.auth.uid;
  }
  const s = dados(await db.doc('segredos/simulador').get());
  if (s && s.pin && typeof d.pin === 'string' && d.pin.trim() === String(s.pin)) return 'operador';
  throw new HttpsError('permission-denied', 'PIN inválido.');
}
exports.simulador = onCall(async (req) => {
  const d = req.data || {}, op = String(d.op || '');
  const quem = await simAutorizado(req, d);
  if (op === 'entrar') return { ok: true, adm: quem !== 'operador' };
  // situação do evento (só administração): aovivo | encerrado (mostra o resultado final) | oculto (sai do Início)
  if (op === 'status') {
    if (quem === 'operador') throw new HttpsError('permission-denied', 'Só a administração pode encerrar ou reabrir o evento.');
    const st = String(d.status || '');
    if (['aovivo', 'encerrado', 'oculto'].indexOf(st) < 0) throw new HttpsError('invalid-argument', 'Situação inválida.');
    await db.doc('simulador/_evento').set({ status: st, em: Date.now(), por: quem });
    return { ok: true };
  }
  const evSnap = dados(await db.doc('simulador/_evento').get()) || {};
  const encerrado = evSnap.status === 'encerrado' || evSnap.status === 'oculto';
  if (encerrado && ['registrar', 'remover', 'vincular'].indexOf(op) >= 0 && quem === 'operador') throw new HttpsError('failed-precondition', 'O evento foi encerrado. Não é possível registrar ou alterar voltas.');
  if (op === 'lista') {
    const [js, ar, vs] = await Promise.all([db.collection('jogadores').get(), db.collection('areas').get(), db.collection('simulador').get()]);
    const areas = {}; ar.docs.forEach((x) => { areas[x.id] = (x.data() || {}).nome || ''; });
    const pessoas = js.docs.map((x) => ({ uid: x.id, j: x.data() })).filter((x) => x.j.status === 'ativo')
      .map((x) => ({ uid: x.uid, nome: x.j.nome || '', ap: x.j.apelido || '', area: areas[x.j.areaId] || '' }))
      .sort((a, b) => (a.nome || a.ap).localeCompare(b.nome || b.ap));
    const voltas = vs.docs.filter((x) => x.id !== '_evento').map((x) => Object.assign({ id: x.id }, x.data())).sort((a, b) => b.em - a.em);
    return { pessoas, voltas, status: evSnap.status || 'aovivo' };
  }
  if (op === 'registrar') {
    const tempo = Math.round(Number(d.tempo));
    if (!(tempo >= SIM_MIN && tempo <= SIM_MAX)) throw new HttpsError('invalid-argument', 'Tempo fora do esperado (entre 0:40 e 5:00).');
    let reg;
    if (d.uid) {
      const j = dados(await db.doc('jogadores/' + texto(d.uid, 'uid')).get());
      if (!j || j.status !== 'ativo') throw new HttpsError('not-found', 'Pessoa não encontrada.');
      const ar = j.areaId ? dados(await db.doc('areas/' + j.areaId).get()) : null;
      reg = { uid: d.uid, nome: j.nome || '', ap: j.apelido || '', area: (ar && ar.nome) || '', convidado: false };
    } else {
      const nome = String(d.nome || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (nome.length < 2) throw new HttpsError('invalid-argument', 'Escolha a pessoa ou digite o nome.');
      reg = { uid: '', nome, ap: '', area: String(d.area || '').trim().slice(0, 40), convidado: true };
    }
    reg.tempo = tempo; reg.em = Date.now(); reg.por = quem; reg.evento = 'festa2026';
    const ref = await db.collection('simulador').add(reg);
    return { id: ref.id, em: reg.em };
  }
  if (op === 'remover') { await db.doc('simulador/' + texto(d.id, 'id')).delete(); return { ok: true }; }
  if (op === 'vincular') {
    // junta as voltas registradas sem cadastro (pelo nome) a uma pessoa que se cadastrou depois
    const de = String(d.nome || '').trim().toLowerCase(), j = dados(await db.doc('jogadores/' + texto(d.uid, 'uid')).get());
    if (!de) throw new HttpsError('invalid-argument', 'Informe o nome usado no registro.');
    if (!j || j.status !== 'ativo') throw new HttpsError('not-found', 'Pessoa não encontrada ou com cadastro ainda não aprovado.');
    const ar = j.areaId ? dados(await db.doc('areas/' + j.areaId).get()) : null;
    const vs = (await db.collection('simulador').where('convidado', '==', true).get()).docs.filter((v) => String(v.data().nome || '').trim().toLowerCase() === de);
    if (!vs.length) throw new HttpsError('not-found', 'Nenhuma volta sem cadastro com esse nome.');
    const b = db.batch(), now = Date.now();
    vs.forEach((v) => b.update(v.ref, { uid: d.uid, nome: j.nome || '', ap: j.apelido || '', area: (ar && ar.nome) || '', convidado: false, nomeAvulso: v.data().nome, vinculadoEm: now, vinculadoPor: quem }));
    await b.commit();
    return { n: vs.length };
  }
  throw new HttpsError('invalid-argument', 'Ação desconhecida.');
});

/* ================== PRIVACIDADE: aceite dos termos e exclusão da conta ================== */
const PV = require('./privacidade');
exports.aceitarTermos = onCall(async (req) => {
  const uid = uidDe(req), d = req.data || {};
  if (d.versao !== PV.VERSAO) throw new HttpsError('failed-precondition', 'Os termos foram atualizados. Recarregue a página e leia a versão nova.');
  const ref = db.doc('jogadores/' + uid), j = dados(await ref.get());
  if (!j) throw new HttpsError('failed-precondition', 'Complete seu cadastro primeiro.');
  const now = Date.now(), ua = String((req.rawRequest && req.rawRequest.headers && req.rawRequest.headers['user-agent']) || '').slice(0, 180);
  const log = db.collection('aceites').doc();
  await db.runTransaction(async (tx) => {
    tx.update(ref, { aceite: { versao: PV.VERSAO, em: now, id: log.id } });
    tx.set(log, { uid, versao: PV.VERSAO, em: now, origem: d.origem === 'cadastro' ? 'cadastro' : 'popup', aparelho: ua });
  });
  return { ok: true, id: log.id, em: now };
});
exports.excluirConta = onCall({ timeoutSeconds: 300 }, async (req) => {
  const uid = uidDe(req), d = req.data || {};
  if (d.confirmar !== 'EXCLUIR') throw new HttpsError('invalid-argument', 'Digite EXCLUIR para confirmar.');
  const [jSnap, cfgSnap] = await Promise.all([db.doc('jogadores/' + uid).get(), db.doc('config/geral').get()]);
  const j = dados(jSnap) || {}, cfg = dados(cfgSnap) || {};
  if (cfg.masterUid === uid || j.papel === 'master') throw new HttpsError('failed-precondition', 'A conta master não pode ser excluída por aqui.');
  // pendências que envolvem outras pessoas precisam terminar antes
  const [duelos, mesas] = await Promise.all([db.collection('duelos').where('uids', 'array-contains', uid).get(), db.collection('mesas').where('uids', 'array-contains', uid).get()]);
  if (duelos.docs.some((x) => ['pendente', 'andamento'].indexOf(x.data().status) >= 0)) throw new HttpsError('failed-precondition', 'Você tem um duelo em aberto. Termine, recuse ou cancele o duelo antes de excluir a conta.');
  if (mesas.docs.some((x) => ['aguardando', 'jogando'].indexOf(x.data().status) >= 0)) throw new HttpsError('failed-precondition', 'Você está numa mesa do Placa! ou do Super Aura. Saia da mesa ou termine a partida antes de excluir a conta.');
  const now = Date.now(), hash = crypto.createHash('sha256').update(uid).digest('hex'), anon = 'removido-' + hash.slice(0, 10);
  const protocolo = PV.protocolo(now, () => crypto.randomInt(0, 1e9) / 1e9);
  const aceites = await db.collection('aceites').where('uid', '==', uid).get();
  // 1) registro mínimo de comprovação (sem nome, e-mail ou foto)
  await db.doc('exclusoes/' + protocolo).set({ protocolo, ref: hash.slice(0, 16), excluidoEm: now, contaCriadaEm: j.criadoEm || null,
    aceites: aceites.docs.map((x) => ({ versao: x.data().versao, em: x.data().em })).sort((a, b) => a.em - b.em), versaoTermos: PV.VERSAO });
  // 2) e-mail com o protocolo, antes de apagar o endereço
  const quando = new Date(now - 3 * 3600000).toISOString().replace('T', ' ').slice(0, 16).split(' ');
  const qtxt = quando[0].split('-').reverse().join('/') + ' às ' + quando[1];
  await Email.enviar(j.email || (req.auth.token && req.auth.token.email) || '', Email.contaExcluida(String(j.nome || '').split(' ')[0] || 'jogador', protocolo, qtxt));
  // 3) apaga os documentos da pessoa e anonimiza os registros compartilhados
  let apagados = 0, anonimizados = 0, lote = db.batch(), n = 0;
  async function flush(force) { if (n >= 400 || (force && n)) { await lote.commit(); lote = db.batch(); n = 0; } }
  for (const col of PV.APAGAR_POR_ID.concat(PV.ANONIMIZAR)) {
    const snap = await db.collection(col).get();
    for (const doc of snap.docs) {
      if (PV.APAGAR_POR_ID.indexOf(col) >= 0 && PV.docDaPessoa(col, doc.id, uid)) { lote.delete(doc.ref); apagados++; n++; await flush(); continue; }
      const novo = PV.anonimizar(doc.data(), uid, anon);
      if (novo) { lote.set(doc.ref, novo); anonimizados++; n++; await flush(); }
    }
  }
  for (const doc of (await db.collection('perguntas').get()).docs) {
    const novo = PV.anonimizarPergunta(doc.data(), uid, anon, [j.nome, j.apelido]);
    if (novo) { lote.set(doc.ref, novo); anonimizados++; n++; await flush(); }
  }
  aceites.docs.forEach((x) => { lote.delete(x.ref); n++; });
  await flush(true);
  // 4) remove o login (quem entrar de novo começa do zero)
  try { await admin.auth().deleteUser(uid); } catch (e) { console.error('deleteUser', e && e.message); }
  console.log('conta excluída', protocolo, 'apagados', apagados, 'anonimizados', anonimizados);
  return { protocolo, em: now };
});

/* ================== SUPER AURA ==================
   Cartas no estilo Super Trunfo. Usa as mesmas coleções do Placa! (mesas, montes, maos, placaPartidas) com tipo "super".
   A pilha de cada pessoa fica no servidor; cada um só lê a carta do topo da própria pilha. */
const SA = require('./superaura');
function gravarSuper(tx, mid, E, antes) {
  tx.set(db.doc('mesas/' + mid), SA.publico(E));
  tx.set(db.doc('montes/' + mid), SA.privado(E));
  E.uids.forEach((u) => tx.set(db.doc('maos/' + mid + '_' + u), SA.mao(E, u, mid)));
  if (E.status === 'fim' && !E.temRobo && (!antes || antes.status !== 'fim')) tx.set(db.doc('placaPartidas/' + mid), SA.resultado(E, mid));
}
exports.superAura = onCall((req) => {
  const uid = uidDe(req);
  const d = req.data || {};
  const op = String(d.op || '');
  return rodar(async () => {
    if (op === 'criar') {
      const [j, cfg] = await Promise.all([db.doc('jogadores/' + uid).get(), db.doc('config/geral').get()]);
      const m = SA.novaMesa({ uid, jog: dados(j), lugares: d.lugares, now: Date.now(), temporadaId: (dados(cfg) || {}).temporadaAtiva || '' });
      const ref = db.collection('mesas').doc();
      await ref.set(m);
      return { mesaId: ref.id };
    }
    const mid = texto(d.mesaId, 'mesaId');
    return db.runTransaction(async (tx) => {
      const mRef = db.doc('mesas/' + mid);
      const mesa = dados(await tx.get(mRef));
      if (!mesa || mesa.tipo !== 'super') throw new HttpsError('not-found', 'Mesa não encontrada.');
      const now = Date.now();
      if (op === 'entrar' || op === 'sair' || op === 'iniciar') {
        const j = dados(await tx.get(db.doc('jogadores/' + uid)));
        if (op === 'entrar') {
          const m2 = SA.entrar(mesa, uid, j, now);
          if (m2.jogadores.length === m2.lugares) gravarSuper(tx, mid, SA.iniciar(m2, null, semente(), now));
          else tx.set(mRef, m2);
        } else if (op === 'sair') tx.set(mRef, SA.sair(mesa, uid, now));
        else gravarSuper(tx, mid, SA.iniciar(mesa, uid, semente(), now));
        return { ok: true };
      }
      if (op === 'robos') {
        gravarSuper(tx, mid, SA.iniciar(SA.addRobos(mesa, uid, now), null, semente(), now));
        return { ok: true };
      }
      if (op === 'revanche') {
        if (mesa.uids.indexOf(uid) < 0) throw new HttpsError('permission-denied', 'Você não estava nesta mesa.');
        if (mesa.revanche) return { mesaId: mesa.revanche };
        if (mesa.status !== 'fim' && mesa.status !== 'encerrada') throw new HttpsError('failed-precondition', 'A partida ainda não terminou.');
        const [j, cfg] = await Promise.all([tx.get(db.doc('jogadores/' + uid)), tx.get(db.doc('config/geral'))]);
        let nova = SA.novaMesa({ uid, jog: dados(j), lugares: mesa.lugares, now, temporadaId: (dados(cfg) || {}).temporadaAtiva || '' });
        const ref = db.collection('mesas').doc();
        const outrosHumanos = mesa.jogadores.filter((x) => !x.bot && x.uid !== uid).length;
        if (mesa.temRobo && !outrosHumanos) gravarSuper(tx, ref.id, SA.iniciar(SA.addRobos(nova, uid, now), null, semente(), now));
        else tx.set(ref, nova);
        tx.update(mRef, { revanche: ref.id });
        return { mesaId: ref.id };
      }
      if (op === 'fecharMesa') {
        const [cfg, eu] = await Promise.all([tx.get(db.doc('config/geral')), tx.get(db.doc('jogadores/' + uid))]);
        const c = dados(cfg), e = dados(eu);
        const adm = (c && c.masterUid === uid) || (e && e.status === 'ativo' && e.papel === 'adm');
        if (!adm) throw new HttpsError('permission-denied', 'Apenas administradores.');
        tx.update(mRef, { status: 'encerrada', aberta: false, fimEm: now, atualizadaEm: now });
        return { ok: true };
      }
      if (mesa.uids.indexOf(uid) < 0) throw new HttpsError('permission-denied', 'Você não está nesta mesa.');
      if (mesa.status === 'aguardando' || mesa.status === 'cancelada') throw new HttpsError('failed-precondition', 'A partida ainda não começou.');
      const priv = dados(await tx.get(db.doc('montes/' + mid)));
      const E = SA.compor(mesa, priv);
      if (op === 'robo') {
        // vez de robô, ou pessoa que estourou o tempo: quem está na mesa pede e o servidor decide
        const ER = SA.acaoRobo(E, now);
        if (!ER) return { feito: false };
        gravarSuper(tx, mid, ER, mesa);
        return { feito: true };
      }
      if (op === 'escolher' || op === 'votarEncerrar') {
        gravarSuper(tx, mid, SA.acao(E, uid, { op, atr: d.atr, sim: d.sim }, now), mesa);
        return { ok: true };
      }
      throw new HttpsError('invalid-argument', 'Ação desconhecida.');
    });
  });
});

/* ================== GARAGEM (créditos, 0 km, Retomados Porto e mercado entre pessoas) ==================
   Saldo = pontos de todas as rodadas + vitórias no Placa! contra pessoas + vendas − compras.
   Carteira, garagem, lote e anúncios são gravados só aqui. */
const G = require('./garagem');
const Email = require('./email');

async function lerSaldo(tx, uid) {
  const [plac, temps, vit, cart, gar, trn] = await Promise.all([
    tx.get(db.collection('placar')),
    tx.get(db.collection('temporadas')),
    tx.get(db.collection('placaPartidas').where('vencedor', '==', uid)),
    tx.get(db.doc('carteira/' + uid)),
    tx.get(db.doc('garagens/' + uid)),
    tx.get(db.doc('treinos/' + uid))
  ]);
  const tmap = {};
  temps.forEach((d) => { tmap[d.id] = d.data(); });
  const vitorias = vit.docs.filter((d) => !d.data().temRobo).length;
  const ganhos = G.ganhos(uid, plac.docs.map((d) => d.data()), tmap, vitorias, (dados(trn) || {}).creditos || 0);
  const carteira = dados(cart) || {};
  return { uid, ganhos, carteira, garagem: dados(gar) || { carros: {} }, saldo: G.saldo(ganhos, carteira) };
}

// lote de retomados da semana: cresce com o número da rodada da temporada ativa e evita repetir os modelos da semana anterior
async function novoLote(tx, now) {
  let n = 1;
  try {
    const cfg = dados(await tx.get(db.doc('config/geral'))) || {}, t = cfg.temporadaAtiva ? dados(await tx.get(db.doc('temporadas/' + cfg.temporadaAtiva))) : null;
    if (t && t.inicio) n = Math.max(1, Math.floor((L.inicioSemana(now) - L.inicioSemana(t.inicio + 3600000)) / (7 * 86400000)) + 1);
  } catch (e) { }
  let evitar = [];
  try { const ant = dados(await tx.get(db.doc('estoque/' + G.semana(now - 7 * 86400000)))); if (ant && ant.itens) evitar = ant.itens.map((i) => i.cat); } catch (e) { }
  return G.lote(now, { n, evitar });
}
exports.garagem = onCall(async (req) => {
  const r = await garagemOp(req);
  const d = req.data || {};
  if (String(d.op || '') === 'comprarUsado' && r) {
    try {
      const an = dados(await db.doc('anuncios/' + String(d.anuncioId || '')).get());
      const j = an && an.status === 'vendido' ? await jogEmail(an.vendedor) : null;
      const comp = an ? dados(await db.doc('jogadores/' + an.compradoPor).get()) : null;
      if (j) await Email.enviar(j.email, Email.carroVendido((G.CATALOGO[an.cat] || {}).nome || 'carro', an.preco, (comp && (comp.apelido || String(comp.nome || '').split(/\s+/)[0])) || 'um colega'));
    } catch (e) { console.error('email venda', e && e.message); }
  }
  return r;
});
function garagemOp(req) {
  const uid = uidDe(req);
  const d = req.data || {};
  const op = String(d.op || '');
  return rodar(async () => db.runTransaction(async (tx) => {
    const eu = dados(await tx.get(db.doc('jogadores/' + uid)));
    if (!eu || eu.status !== 'ativo') throw new HttpsError('permission-denied', 'Seu cadastro ainda não foi aprovado.');
    const now = Date.now();
    const loteRef = db.doc('estoque/' + G.semana(now));

    if (op === 'saldo') {
      const st = await lerSaldo(tx, uid);
      return { saldo: st.saldo, ganhos: st.ganhos, gasto: st.carteira.gasto || 0, recebido: st.carteira.recebido || 0, mov: st.carteira.mov || [] };
    }
    if (op === 'pagarMulta') {
      const st = await lerSaldo(tx, uid);
      const r = G.pagarMulta(st, String(d.id || ''), now);
      tx.set(db.doc('carteira/' + uid), r.carteira);
      return { valor: r.valor, saldo: st.saldo - r.valor };
    }
    if (op === 'vitrine') {
      const lt = await tx.get(loteRef);
      if (!lt.exists) { const novo = await novoLote(tx, now); tx.set(loteRef, novo); return { semana: novo.semana }; }
      return { semana: lt.id };
    }
    if (op === 'comprar0km') {
      const st = await lerSaldo(tx, uid); st.apelido = eu.apelido || eu.nome || '';
      const r = G.comprar0km(st, String(d.cat || ''), now);
      tx.set(db.collection('transacoes').doc(), r.transacao);
      tx.set(db.doc('garagens/' + uid), r.garagem);
      tx.set(db.doc('carteira/' + uid), r.carteira);
      return { iid: r.iid, saldo: st.saldo - G.CATALOGO[d.cat].preco };
    }
    if (op === 'comprarRetomado') {
      const lt = await tx.get(loteRef);
      const st = await lerSaldo(tx, uid); st.apelido = eu.apelido || eu.nome || '';
      const lote = dados(lt) || await novoLote(tx, now);
      const r = G.comprarRetomado(st, lote, String(d.item || ''), now);
      tx.set(db.collection('transacoes').doc(), r.transacao);
      tx.set(loteRef, r.lote);
      tx.set(db.doc('garagens/' + uid), r.garagem);
      tx.set(db.doc('carteira/' + uid), r.carteira);
      return { iid: r.iid };
    }
    if (op === 'anunciar') {
      const [gar, ans, cart] = await Promise.all([tx.get(db.doc('garagens/' + uid)), tx.get(db.collection('anuncios').where('vendedor', '==', uid)), tx.get(db.doc('carteira/' + uid))]);
      const st = { uid, apelido: eu.apelido || eu.nome || '', garagem: dados(gar) || { carros: {} }, carteira: dados(cart) || {} };
      const an = G.anunciar(st, String(d.iid || ''), d.preco, ans.docs.map((x) => x.data()), now);
      const ref = db.collection('anuncios').doc();
      tx.set(ref, an);
      return { anuncioId: ref.id };
    }
    if (op === 'cancelarAnuncio') {
      const ref = db.doc('anuncios/' + String(d.anuncioId || ''));
      const an = dados(await tx.get(ref));
      if (!an || an.vendedor !== uid) throw new HttpsError('permission-denied', 'Esse anúncio não é seu.');
      if (an.status !== 'ativo') return { ok: true };
      tx.update(ref, { status: 'cancelado', canceladoEm: now });
      return { ok: true };
    }
    if (op === 'comprarUsado') {
      const ref = db.doc('anuncios/' + String(d.anuncioId || ''));
      const an = dados(await tx.get(ref));
      if (!an) throw new HttpsError('not-found', 'Anúncio não encontrado.');
      const comprador = await lerSaldo(tx, uid); comprador.apelido = eu.apelido || eu.nome || '';
      const [gv, cv] = await Promise.all([tx.get(db.doc('garagens/' + an.vendedor)), tx.get(db.doc('carteira/' + an.vendedor))]);
      const vendedor = { uid: an.vendedor, garagem: dados(gv) || { carros: {} }, carteira: dados(cv) || {} };
      const r = G.comprarUsado(comprador, vendedor, an, now);
      tx.set(db.doc('garagens/' + uid), r.garagemComprador);
      tx.set(db.doc('garagens/' + an.vendedor), r.garagemVendedor);
      tx.set(db.doc('carteira/' + uid), r.carteiraComprador);
      tx.set(db.doc('carteira/' + an.vendedor), r.carteiraVendedor);
      tx.set(ref, r.anuncio);
      tx.set(db.collection('transacoes').doc(), r.transacao);
      return { iid: r.iid, taxa: r.taxa };
    }
    throw new HttpsError('invalid-argument', 'Operação desconhecida.');
  }));
}

/* ================== TREINO COM RECORDE ==================
   O treino continua livre, mas o tempo só entra no ranking de treinos se bater com o tempo real decorrido. */
exports.treino = onCall((req) => {
  const uid = uidDe(req);
  const d = req.data || {};
  return rodar(() => db.runTransaction(async (tx) => {
    const ref = db.doc('treinos/' + uid);
    const [j, t, g, cart] = await Promise.all([tx.get(db.doc('jogadores/' + uid)), tx.get(ref), tx.get(db.doc('garagens/' + uid)), tx.get(db.doc('carteira/' + uid))]);
    const now = Date.now();
    if (d.op === 'iniciar') {
      const r = G.iniciarTreino({ now, uid, jog: dados(j), doc: dados(t), carro: String(d.carro || ''), garagem: dados(g) });
      tx.set(ref, r.doc);
      return r.resp;
    }
    if (d.op === 'finalizar') {
      const r = G.finalizarTreino({ now, doc: dados(t), tempo: d.tempo });
      tx.set(ref, r.doc);
      if (r.resp.valido && Number(d.multas) > 0) {
        const m = G.registrarMultas(dados(cart), Math.min(Number(d.multas), G.maxMultas(r.resp.tempo)), r.sessao.carro || r.sessao.cat, r.sessao.cat, 'treino', now);
        if (m.novas) tx.set(db.doc('carteira/' + uid), m.carteira);
        r.resp.multas = m.novas;
        if (m.novas) cart.__c = m.carteira;
      }
      if (r.resp.valido && Number(d.segExtra) > 0) {
        const s = G.creditarSeguros(cart.__c || dados(cart), d.segExtra, r.resp.tempo, 'treino', now);
        if (s.creditos) { tx.set(db.doc('carteira/' + uid), s.carteira); r.resp.segCreditos = s.creditos; }
      }
      return r.resp;
    }
    throw new HttpsError('invalid-argument', 'Operação desconhecida.');
  }));
});

/* ================== DUELOS (melhor de 3 corridas, valendo créditos ou carro) ==================
   Tudo gravado só aqui: o convite, as apostas reservadas, as corridas e a entrega do prêmio. */
// boas-vindas: o app chama logo depois do cadastro ativo; envia uma vez só
exports.bemVindo = onCall(async (req) => {
  const uid = uidDe(req);
  const ref = db.doc('jogadores/' + uid);
  const j = dados(await ref.get());
  if (!j || j.status !== 'ativo' || j.boasVindasEm) return { ok: false };
  await ref.set({ boasVindasEm: Date.now() }, { merge: true });
  if (j.emails === false) return { ok: false };
  const nome = j.apelido || String(j.nome || '').split(/\s+/)[0];
  return { ok: await Email.enviar(j.email, Email.boasVindas(nome)) };
});
exports.duelo = onCall(async (req) => {
  const r = await dueloOp(req);
  const d = req.data || {};
  try { await emailsDuelo(String(d.op || ''), r && r.id ? r.id : String(d.id || '')); } catch (e) { console.error('email duelo', e && e.message); }
  return r;
});
async function jogEmail(uid) { const j = dados(await db.doc('jogadores/' + uid).get()); return j && j.status === 'ativo' && j.emails !== false && j.email ? j : null; }
// e-mails de duelo depois de cada operação: desafio, aceite e resultado (cada um uma vez só)
async function emailsDuelo(op, id) {
  if (!id) return;
  const ref = db.doc('duelos/' + id), du = dados(await ref.get());
  if (!du) return;
  if (op === 'desafiar') { const j = await jogEmail(du.para); if (j) await Email.enviar(j.email, Email.desafio(du.ap.de, G.apostaTxt(du.aposta.de), Math.round(G.DUELO.prazoAceite / 3600000))); return; }
  if (op === 'aceitar' && du.status === 'andamento') { const j = await jogEmail(du.de); if (j) await Email.enviar(j.email, Email.dueloAceito(du.ap.para, G.apostaTxt(du.aposta.para))); return; }
  if (op === 'contrapropor' && du.contra) { const j = await jogEmail(du.de); if (j) await Email.enviar(j.email, Email.contraproposta(du.ap.para, du.aposta.de.valor, du.contra.valor)); return; }
  if (op === 'aceitarContra' && du.status === 'andamento') { const j = await jogEmail(du.para); if (j) await Email.enviar(j.email, Email.dueloAceito(du.ap.de, G.apostaTxt(du.aposta.de))); return; }
  if (du.status === 'fim' && !du.emailFim) {
    await ref.set({ emailFim: Date.now() }, { merge: true });
    for (const s of ['de', 'para']) {
      const j = await jogEmail(du[s]); if (!j) continue;
      const o = s === 'de' ? 'para' : 'de', pl = du.placar ? du.placar[s] + '×' + du.placar[o] : '';
      const res = !du.vencedor ? 'empate' : du.vencedor === du[s] ? 'venceu' : 'perdeu';
      const ap = res === 'venceu' ? G.apostaTxt(du.aposta[o]) : res === 'perdeu' ? G.apostaTxt(du.aposta[s]) : '';
      await Email.enviar(j.email, Email.dueloResultado(res, du.ap[o], du.vencedor === du[s] ? pl : (du.placar ? du.placar[o] + '×' + du.placar[s] : ''), ap));
    }
  }
}
function dueloOp(req) {
  const uid = uidDe(req);
  const d = req.data || {};
  const op = String(d.op || '');
  return rodar(async () => db.runTransaction(async (tx) => {
    const now = Date.now();
    const eu = dados(await tx.get(db.doc('jogadores/' + uid)));
    if (!eu || eu.status !== 'ativo') throw new HttpsError('permission-denied', 'Seu cadastro ainda não foi aprovado.');
    const apelido = (j) => (j && (j.apelido || String(j.nome || '').split(/\s+/)[0])) || '';
    const anunciadosDe = async (u) => (await tx.get(db.collection('anuncios').where('vendedor', '==', u))).docs.map((x) => x.data()).filter((a) => a.status === 'ativo').map((a) => a.iid);
    // lê as carteiras e garagens dos dois lados de um duelo
    const lerLados = async (du) => {
      const s = await Promise.all([du.de, du.para].flatMap((u) => [tx.get(db.doc('carteira/' + u)), tx.get(db.doc('garagens/' + u))]));
      return { carts: { de: dados(s[0]) || {}, para: dados(s[2]) || {} }, gars: { de: dados(s[1]) || { carros: {} }, para: dados(s[3]) || { carros: {} } } };
    };
    const gravarLados = (du, carts, gars) => {
      tx.set(db.doc('carteira/' + du.de), carts.de); tx.set(db.doc('carteira/' + du.para), carts.para);
      tx.set(db.doc('garagens/' + du.de), gars.de); tx.set(db.doc('garagens/' + du.para), gars.para);
    };

    if (op === 'desafiar') {
      const para = String(d.para || '');
      const outro = dados(await tx.get(db.doc('jogadores/' + para)));
      const meus = await tx.get(db.collection('duelos').where('uids', 'array-contains', uid));
      const abertos = meus.docs.map((x) => x.data()).filter((x) => G.duelAtivo(x));
      const st = await lerSaldo(tx, uid);
      const anunciados = await anunciadosDe(uid);
      const ref = db.collection('duelos').doc();
      const r = G.desafiar({ id: ref.id, now, uid, ap: apelido(eu), para, paraAp: apelido(outro), paraAtivo: !!outro && outro.status === 'ativo', aposta: d.aposta, st, anunciados,
        meusAtivos: abertos.length, entreNos: abertos.some((x) => x.uids.indexOf(para) >= 0) });
      tx.set(ref, r.doc); tx.set(db.doc('carteira/' + uid), r.carteira); tx.set(db.doc('garagens/' + uid), r.garagem);
      return { id: ref.id };
    }
    const ref = db.doc('duelos/' + String(d.id || ''));
    const du = dados(await tx.get(ref));
    if (!du) throw new HttpsError('not-found', 'Duelo não encontrado.');

    if (op === 'aceitar') {
      const st = await lerSaldo(tx, uid);
      const anunciados = await anunciadosDe(uid);
      const r = G.aceitar({ id: ref.id, now, uid, d: du, aposta: d.aposta, st, anunciados });
      tx.set(ref, r.doc); tx.set(db.doc('carteira/' + uid), r.carteira); tx.set(db.doc('garagens/' + uid), r.garagem);
      return { ok: true };
    }
    if (op === 'contrapropor') {
      const st = await lerSaldo(tx, uid);
      const r = G.contrapropor({ now, uid, d: du, valor: d.valor, st });
      tx.set(ref, r.doc);
      return { ok: true };
    }
    if (op === 'aceitarContra') {
      const stDe = await lerSaldo(tx, du.de), stPara = await lerSaldo(tx, du.para);
      const r = G.aceitarContra({ id: ref.id, now, uid, d: du, stDe, stPara });
      tx.set(ref, r.doc); tx.set(db.doc('carteira/' + du.de), r.carteiraDe); tx.set(db.doc('carteira/' + du.para), r.carteiraPara);
      return { ok: true };
    }
    if (op === 'recusar' || op === 'cancelar') {
      if (op === 'recusar' && du.para !== uid) throw new HttpsError('permission-denied', 'Esse desafio não é para você.');
      if (op === 'cancelar' && du.de !== uid) throw new HttpsError('permission-denied', 'Só quem desafiou pode cancelar.');
      const [c, g] = await Promise.all([tx.get(db.doc('carteira/' + du.de)), tx.get(db.doc('garagens/' + du.de))]);
      const r = G.desfazer({ now, d: du, motivo: op === 'recusar' ? 'recusado' : 'cancelado', cartDe: dados(c), garDe: dados(g) });
      tx.set(ref, r.doc); tx.set(db.doc('carteira/' + du.de), r.carteira); tx.set(db.doc('garagens/' + du.de), r.garagem);
      return { ok: true };
    }
    if (op === 'iniciar') {
      const g = dados(await tx.get(db.doc('garagens/' + uid)));
      const r = G.iniciarDuelo({ now, uid, d: du, n: d.n, carro: String(d.carro || ''), garagem: g });
      tx.set(ref, r.doc);
      return r.resp;
    }
    if (op === 'finalizar' || op === 'atualizar') {
      if (!G.lado(du, uid)) throw new HttpsError('permission-denied', 'Esse duelo não é seu.');
      const lados = await lerLados(du);
      let doc = du, resp = {}, treinoDuelo = null;
      if (op === 'finalizar') {
        const f = G.finalizarDuelo({ now, uid, d: du, n: d.n, tempo: d.tempo });
        doc = f.doc; resp = { tempo: f.tempo, valido: f.valido };
        // o tempo do duelo também vale para o ranking do treino (sem créditos de treino: o duelo já paga)
        if (f.valido) {
          const lado0 = G.lado(du, uid), x0 = doc.corridas[lado0][Math.floor(Number(d.n))] || {};
          const tref = db.doc('treinos/' + uid), tdoc = dados(await tx.get(tref)) || {};
          if (tdoc.sessao === undefined) delete tdoc.sessao;
          const rr = G.gravarRecordes(tdoc, { t: f.tempo, cat: x0.cat || 'aura', em: now, duelo: true }, now);
          treinoDuelo = { ref: tref, doc: tdoc }; resp.recorde = rr.recorde; resp.recordeSemana = rr.recordeSemana;
          const cc = G.creditarCorridaDuelo(lados.carts[lado0], f.tempo, x0.cat || 'aura', du.ap[G.outro(lado0)], now);
          lados.carts[lado0] = cc.carteira; resp.creditos = cc.creditos;
        }
        const nm = Math.floor(Number(d.multas) || 0);
        if (nm > 0 && f.valido) {
          const lado = G.lado(du, uid), x = doc.corridas[lado][Math.floor(Number(d.n))];
          const m = G.registrarMultas(lados.carts[lado], Math.min(nm, G.maxMultas(f.tempo)), x.carro, x.cat, 'duelo', now);
          if (m.novas) { lados.carts[lado] = m.carteira; resp.multas = m.novas; }
        }
        if (Number(d.segExtra) > 0 && f.valido) {
          const lado = G.lado(du, uid), s = G.creditarSeguros(lados.carts[lado], d.segExtra, f.tempo, 'duelo', now);
          if (s.creditos) { lados.carts[lado] = s.carteira; resp.segCreditos = s.creditos; }
        }
      }
      if (doc.status === 'pendente' && now > doc.prazo) {
        const r = G.desfazer({ now, d: doc, motivo: 'expirado', cartDe: lados.carts.de, garDe: lados.gars.de });
        doc = r.doc; lados.carts.de = r.carteira; lados.gars.de = r.garagem;
      }
      const liq = G.liquidarDuelo(doc, lados.carts, lados.gars, now);
      if (liq) { doc = liq.doc; lados.carts = liq.carteiras; lados.gars = liq.garagens; }
      tx.set(ref, doc); gravarLados(doc, lados.carts, lados.gars);
      if (treinoDuelo) tx.set(treinoDuelo.ref, treinoDuelo.doc);
      resp.status = doc.status; resp.vencedor = doc.vencedor || ''; resp.placar = G.placarDuelo(doc, now);
      return resp;
    }
    throw new HttpsError('invalid-argument', 'Operação desconhecida.');
  }));
}
