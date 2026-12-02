// Desfaz o corte de tempos do treino de 30/11: recupera, em cada treinos/{uid}, o melhor tempo de todos os tempos
// (geral e por carro) a partir dos recordes semanais e do histórico guardados. Idempotente. SECO=1 só mostra o que faria.
const admin = require('firebase-admin');
const G = require('./garagem');
admin.initializeApp({ projectId: 'game-aura-59bf8' });
const db = admin.firestore();
const SECO = process.env.SECO === '1';
(async () => {
  const snap = await db.collection('treinos').get();
  let mud = 0;
  for (const d of snap.docs) {
    const doc = d.data(), cands = [];
    if (doc.melhor) cands.push(doc.melhor);
    Object.values(doc.semanas || {}).forEach((r) => cands.push(r));
    (doc.hist || []).forEach((h) => { if (h && h.cat && h.t > 0) cands.push({ t: h.t, cat: h.cat, em: h.em }); });
    const best = cands.filter((r) => r && r.t > 0).sort((a, b) => b.t - a.t || (a.em || 0) - (b.em || 0))[0];
    const porCarro = G.porCarroDe(Object.assign({}, doc, { melhor: best }), Date.now());
    (doc.hist || []).forEach((h) => { if (h && h.cat && G.CATALOGO[h.cat] && (!porCarro[h.cat] || h.t > porCarro[h.cat].t)) porCarro[h.cat] = { t: h.t, em: h.em }; });
    const antes = doc.melhor ? doc.melhor.t : 0;
    if (best && (best.t !== antes || JSON.stringify(porCarro) !== JSON.stringify(doc.porCarro || {}))) {
      mud++;
      console.log((doc.ap || d.id).padEnd(22), 'geral', antes.toFixed ? antes.toFixed(1) : antes, '→', best.t.toFixed(1), best.cat || '', new Date(best.em || 0).toISOString().slice(0, 10));
      if (!SECO) await d.ref.update({ melhor: best, porCarro });
    }
  }
  console.log((SECO ? '[simulação] ' : '') + mud + ' de ' + snap.size + ' recordes ajustados.');
})().catch((e) => { console.error(e); process.exit(1); });
