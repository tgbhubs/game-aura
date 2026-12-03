/* Privacidade — termos, aceite e exclusão de conta (compartilhado: Cloud Functions + navegador do demo). */
(function (root) {
  var PV = {};
  PV.VERSAO = '1.0';                 // versão do Termo de Adesão e da Política de Privacidade
  PV.DATA = '03/12/2026';
  PV.REMOVIDO = 'Jogador removido';
  // coleções cujo documento é da pessoa (id = uid, ou id contém o uid): apagadas inteiras
  PV.APAGAR_POR_ID = ['jogadores', 'garagens', 'carteira', 'treinos', 'quiz', 'corrida', 'maos', 'sugestoes'];
  // coleções com registros compartilhados com outras pessoas: o uid vira um código anônimo e o nome some
  PV.ANONIMIZAR = ['simulador', 'placar', 'mesas', 'montes', 'placaPartidas', 'duelos', 'transacoes', 'estoque', 'anuncios', 'areas'];
  var NOMES = ['ap', 'nm', 'apelido', 'nome'];

  // troca o uid pelo código anônimo em valores e chaves; apaga nome, foto e e-mail onde a pessoa aparece
  PV.anonimizar = function (obj, uid, anon) {
    var mudou = false;
    function limpar(o) { if (o && typeof o === 'object' && !Array.isArray(o)) { NOMES.forEach(function (n) { if (n in o) o[n] = PV.REMOVIDO; }); if ('foto' in o) o.foto = ''; if ('email' in o) o.email = ''; if ('a' in o) o.a = ''; } return o; }
    function walk(v) {
      if (typeof v === 'string') { if (v === uid) { mudou = true; return anon; } return v; }
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') {
        var o = {};
        Object.keys(v).forEach(function (k) { var k2 = k === uid ? anon : k; if (k2 !== k) { mudou = true; o[k2] = limpar(walk(v[k])); } else o[k2] = walk(v[k]); });
        if (o.uid === anon) limpar(o);
        Object.keys(o).forEach(function (k) {
          if (o[k] === anon) ['Ap', 'Nome'].forEach(function (suf) { if ((k + suf) in o) o[k + suf] = PV.REMOVIDO; });
          // mapas de apelidos por papel (ex.: duelo.ap = {de, para})
          if (o[k] === anon && o.ap && typeof o.ap === 'object' && k in o.ap) o.ap[k] = PV.REMOVIDO;
        });
        return o;
      }
      return v;
    }
    var r = walk(obj);
    return mudou ? r : null;
  };
  // perguntas "Quem é quem": o nome da pessoa nas alternativas vira "Jogador removido"; a pergunta sobre ela é desativada
  PV.anonimizarPergunta = function (q, uid, anon, nomes) {
    var mudou = false, o = JSON.parse(JSON.stringify(q));
    if (o.sobreUid === uid) { o.sobreUid = anon; o.curiosidade = ''; o.ativa = false; mudou = true; }
    var ns = (nomes || []).filter(function (n) { return n && n.length >= 2; }).map(function (n) { return n.trim().toLowerCase(); });
    if (Array.isArray(o.alts)) o.alts = o.alts.map(function (a) { if (typeof a === 'string' && ns.indexOf(a.trim().toLowerCase()) >= 0) { mudou = true; return PV.REMOVIDO; } return a; });
    return mudou ? o : null;
  };
  PV.docDaPessoa = function (col, id, uid) { return id === uid || id.indexOf(uid) >= 0; };
  // protocolo de exclusão: EXC-AAAAMMDD-XXXXXX (sem letras ambíguas)
  PV.protocolo = function (now, rnd) {
    var d = new Date(now - 3 * 3600000).toISOString().slice(0, 10).replace(/-/g, ''), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 6; i++) s += A.charAt(Math.floor(rnd() * A.length));
    return 'EXC-' + d + '-' + s;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = PV; else root.Privacidade = PV;
})(this);
