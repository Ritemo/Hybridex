/* Tests du moteur de combat (ticket #10) : node tests/combat.js */
const assert = require('assert');
const K = require('../combat.js');
const C = require('../contenu.js');
const X = require('../croisement.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
const code = nom => C.FONDATRICES.find(f => f.nom === nom).code;
const avec = (c, i, v) => c.slice(0, i) + String(v).padStart(2, '0') + c.slice(i + 2);

test('les statistiques viennent du génome', () => {
  const s = K.stats('4247030000815215556430685477');
  assert.strictEqual(s.pv, 60 + 54 + 10);
  assert.strictEqual(s.vitesse, 77);
  assert.strictEqual(s.element, 'Feu');
});

test('triangle : Feu bat Plante, Plante bat Eau, Eau bat Feu', () => {
  const feu = K.stats(code('Matouflet')), plante = K.stats(code('Lapinard')), eau = K.stats(code('Grenouillard'));
  assert.ok(K.multiplicateur(feu, plante) > 1.4 && K.multiplicateur(plante, feu) < 0.7);
  assert.ok(K.multiplicateur(plante, eau) > 1.4 && K.multiplicateur(eau, feu) > 1.4);
});

test('le plus rapide joue en premier', () => {
  const lent = avec(code('Bœufrond'), 26, 10), vif = avec(code('Rataupe'), 26, 90);
  const e = K.creer([lent], [vif], { rand: X.graine('a') });
  assert.strictEqual(K.actif(e).camp, 1);
});

test('un combat se termine toujours, et en moins de 60 actions', () => {
  const rand = X.graine('fin');
  for (let i = 0; i < 300; i++) {
    const equipe = () => [0, 1, 2].map(() => X.individu(C.FONDATRICES[Math.floor(rand() * 40)], rand));
    const e = K.simuler(equipe(), equipe(), { rand, nuit: rand() < 0.5 });
    assert.ok(e.fini, 'combat ' + i + ' non fini');
    assert.ok(e.journal.filter(j => j.type === 'coup' || j.type === 'esquive').length < 60, 'combat ' + i + ' trop long');
  }
});

test('même graine, même combat', () => {
  const a = [code('Matouflet'), code('Lapinard'), code('Crabouille')], b = [code('Rataupe'), code('Hiboulin'), code('Méduselle')];
  const e1 = K.simuler(a, b, { rand: X.graine('x') }), e2 = K.simuler(a, b, { rand: X.graine('x') });
  assert.strictEqual(e1.gagnant, e2.gagnant);
  assert.strictEqual(e1.journal.length, e2.journal.length);
});

test('le vol fait esquiver les attaques au sol', () => {
  const volant = code('Ramureau'), terrestre = code('Mulotin');
  let esquives = 0, coups = 0;
  for (let i = 0; i < 200; i++) {
    const e = K.simuler([terrestre], [volant], { rand: X.graine('v' + i) });
    e.journal.filter(j => j.qui && j.qui.camp === 0 && (j.type === 'coup' || j.type === 'esquive')).forEach(j => { if (j.type === 'esquive') esquives++; else coups++; });
  }
  const taux = esquives / (esquives + coups);
  assert.ok(taux > 0.2 && taux < 0.45, 'taux d\'esquive ' + taux);
});

test('une équipe bien plus forte gagne presque toujours', () => {
  const fort = c => avec(avec(avec(c, 22, 95), 24, 95), 26, 95), faible = c => avec(avec(avec(c, 22, 10), 24, 10), 26, 10);
  const base = [code('Matouflet'), code('Rataupe'), code('Crabouille')];
  let victoires = 0;
  for (let i = 0; i < 100; i++) if (K.simuler(base.map(fort), base.map(faible), { rand: X.graine('f' + i) }).gagnant === 0) victoires++;
  assert.ok(victoires >= 95, victoires + ' victoires');
});

test('le venin empoisonne, le souffle de feu touche toute l\'équipe', () => {
  const venimeux = '6964392123875105707085351585'; // dard + carnivore : venin
  assert.ok(K.stats(venimeux).traits.indexOf('venin') >= 0);
  const e = K.simuler([venimeux], [code('Bœufrond')], { rand: X.graine('p') });
  assert.ok(e.journal.some(j => j.type === 'poison'));
  const souffle = avec(avec(code('Ronceline'), 14, 20), 0, 33); // mâchoires + Feu
  assert.ok(K.stats(souffle).traits.indexOf('souffle') >= 0);
  const e2 = K.creer([souffle], [code('Lapinard'), code('Épillon'), code('Taupinel')], { rand: X.graine('s') });
  while (K.actif(e2).camp !== 0) K.attaquer(e2, 0);
  K.attaquer(e2, 0);
  assert.ok(e2.journal.filter(j => j.type === 'coup' || j.type === 'esquive').filter(j => j.qui.camp === 0).length === 3);
});

test('maladies en combat : gigantisme plus résistant mais plus lent', () => {
  const sain = K.stats('4247031200815215555440415477'), geant = K.stats('4247031200815215555440405477');
  assert.ok(geant.pv > sain.pv && geant.vitesse < sain.vitesse);
  const albinos = '4070031200815215555430685477';
  assert.ok(K.creer([albinos], [albinos], { nuit: false }).equipes[0][0].pv < K.creer([albinos], [albinos], { nuit: true }).equipes[0][0].pv);
});

test('adversaires du jour : 3 créatures, les mêmes toute la journée', () => {
  const eq = [code('Matouflet'), code('Rataupe'), code('Crabouille')];
  const a = K.adversairesDuJour('2026-12-20', 'priam', eq), b = K.adversairesDuJour('2026-12-20', 'priam', eq);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.length, 3);
  assert.notDeepStrictEqual(a, K.adversairesDuJour('2026-12-21', 'priam', eq));
});



test('le rang donne +4 % de points de vie et d\'attaque par palier', () => {
  const code = require('../contenu.js').FONDATRICES[0].code;
  const e0 = K.creer([code], [code], {}), e4 = K.creer([code], [code], { rangsA: [4] });
  assert.ok(e4.equipes[0][0].pv > e0.equipes[0][0].pv);
  assert.ok(e4.equipes[0][0].attaque > e0.equipes[0][0].attaque);
});
test('3 attaques par créature : frappe, attaque d\'élément avec recharge, attaque tirée des gènes', () => {
  const F = C.FONDATRICES;
  const e = K.creer([F[0].code, F[1].code, F[2].code], [F[3].code, F[4].code, F[5].code], { rand: () => 0.5 });
  const c = K.actif(e), liste = K.attaques(c);
  assert.strictEqual(liste.length, 3);
  assert.strictEqual(liste[0].id, 'frappe');
  const sig = liste[1];
  assert.ok(K.attaquer(e, 0, sig.id));
  const apres = K.attaques(e.equipes[c.camp][c.k]).find(x => x.id === sig.id);
  assert.ok(apres.attente > 0, 'en recharge après usage');
  // Une attaque en recharge devient une frappe
  const e2 = K.creer([F[0].code], [F[3].code], { rand: () => 0.99 });
  const a2 = K.actif(e2); a2.recharges[K.attaques(a2)[1].id] = 2;
  K.attaquer(e2, 0, K.attaques(a2)[1].id);
  assert.strictEqual(e2.journal.filter(j => j.type === 'coup')[0].attaque, 'Frappe');
});
test('la garde divise les dégâts par deux, le soin rend des PV à une alliée', () => {
  const F = C.FONDATRICES;
  const plante = F.find(f => K.stats(f.code).element === 'Plante').code;
  const ex = K.creer([plante, plante], [F[0].code], { rand: () => 0.99 });
  const soigneuse = ex.equipes[0].find(c => K.attaques(c)[2].id === 'soin');
  assert.ok(soigneuse);
  const alliee = ex.equipes[0].find(c => c !== soigneuse); alliee.pv = 10;
  while (K.actif(ex) !== soigneuse) { const ia = K.choixIaComplet(ex); K.attaquer(ex, ia.k, 'frappe'); }
  K.attaquer(ex, ex.equipes[0].indexOf(alliee), 'soin');
  assert.ok(alliee.pv > 10);
  // Même combat deux fois, la cible en garde la seconde fois : dégâts divisés par deux
  const coupDe = garde => { const e = K.creer([F[0].code], [F[1].code], { rand: () => 0.99 }); const att = K.actif(e); const cible = e.equipes[1 - att.camp][0]; cible.garde = garde; K.attaquer(e, 0); return e.journal.find(x => x.type === 'coup').degats; };
  assert.ok(Math.abs(coupDe(true) - coupDe(false) / 2) <= 1);
});
test('l\'ordinateur sait se soigner et utiliser son attaque d\'élément', () => {
  const F = C.FONDATRICES, e = K.creer([F[0].code, F[1].code, F[2].code], [F[3].code, F[4].code, F[5].code], { rand: () => 0.5 });
  const ia = K.choixIaComplet(e);
  assert.ok(['frappe', 'flamme', 'trombe', 'liane', 'charge', 'pique', 'rugissement', 'soin', 'garde'].indexOf(ia.id) >= 0);
  assert.notStrictEqual(ia.id, 'frappe', 'au premier tour, l\'attaque d\'élément est prête');
});
test('allergie : perd des PV à chacun de ses tours ; insomnie : fatigue au 4e tour', () => {
  const base = '4247031200815215555430685477';
  const allergique = base.slice(0, 12) + '9820' + base.slice(16);
  const e = K.simuler([allergique, allergique, allergique], [base, base, base], { graine: 7 });
  const insomniaque = base.slice(0, 16) + '99' + base.slice(18);
  const f = K.simuler([insomniaque, insomniaque, insomniaque], [base, base, base], { graine: 7 });
  assert.ok(f.journal.some(j => j.type === 'fatigue'));
  assert.ok(e.journal.some(j => j.type === 'allergie'));
});

console.log(n + ' tests réussis');
