/* Tests du moteur du génome (ticket #2) : node tests/genetique.js */
const assert = require('assert');
const G = require('../genetique.js');
const H = require('../core.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

// Le génome de la planche 1 : corne, queue plate, pas de pattes ni d'ailes, codé « vol », Feu, nocturne
const PLANCHE = '4247230000815215726430685477';

test('lecture du génome de la planche 1 (sans synergie)', () => {
  const f = G.lire(PLANCHE, { synergies: false });
  assert.strictEqual(f.caracteres.tete, 'Tête à corne');
  assert.strictEqual(f.caracteres.queue, 'Queue plate annelée');
  assert.strictEqual(f.caracteres.pattes, 'Pas de pattes');
  assert.strictEqual(f.caracteres.ailes, 'Pas d\'ailes');
  assert.deepStrictEqual(f.absents, ['pattes', 'ailes']);
  assert.strictEqual(f.element, 'Feu');
  assert.strictEqual(f.regime, 'carnivore');
  assert.strictEqual(f.rythme, 'nocturne');
  assert.strictEqual(f.temperament, 'plutôt farouche');
  assert.strictEqual(f.taille, 'petite');
  assert.deepStrictEqual(f.aptitudes, { taille: 30, force: 68, vitalite: 54, vitesse: 77, temperament: 64, rythme: 72 });
  assert.strictEqual(f.espece.nom, 'Pyrocornis brevis');
});

test('« vol » sans ailes : non exprimé, la créature rampe', () => {
  const f = G.lire(PLANCHE, { synergies: false });
  assert.strictEqual(f.locomotion.code, 'vol');
  assert.strictEqual(f.locomotion.ok, false);
  assert.strictEqual(f.locomotion.exprime, 'reptation');
  assert.strictEqual(f.locomotion.texte, 'vol (non exprimé) : reptation');
});

test('un trait émergent fait pousser des ailes et le vol s\'exprime', () => {
  const f = G.lire(PLANCHE, { traits: [{ id: 'ailes', latin: 'alatus', ailes: 1 }] });
  assert.strictEqual(f.locomotion.ok, true);
  assert.strictEqual(f.locomotion.exprime, 'vol');
  assert.ok(f.caracteres.ailes.indexOf('trait émergent') > 0);
  assert.deepStrictEqual(f.absents, ['pattes']);
  assert.strictEqual(f.espece.nom, 'Pyrocornis alatus');
});

test('la synergie corne + queue plate s\'applique toute seule', () => {
  const f = G.lire(PLANCHE);
  assert.deepStrictEqual(f.traits, ['ailes', 'chasseur']); // carnivore, nocturne et farouche : chasseur aussi
  assert.strictEqual(f.locomotion.exprime, 'vol');
  assert.strictEqual(f.espece.nom, 'Pyrocornis alatus');
});

test('sans queue plate, pas d\'ailes', () => {
  const f = G.lire('4247030000815215726430685477');
  assert.ok(f.traits.indexOf('ailes') < 0);
  assert.strictEqual(f.locomotion.exprime, 'reptation');
});

test('corps et tête toujours présents, même à 00', () => {
  const f = G.lire('0000000000000000000000000000');
  assert.strictEqual(f.caracteres.corps, 'Corps rond rouge');
  assert.strictEqual(f.caracteres.tete, 'Tête ronde');
  assert.deepStrictEqual(f.absents, ['queue', 'pattes', 'ailes']);
  assert.strictEqual(f.locomotion.texte, 'immobile, fixée au sol');
  assert.strictEqual(f.regime, 'ne mange pas, vit de son élément');
  assert.strictEqual(f.element, 'Neutre');
});

test('éléments : 00 neutre, 01-33 Feu, 34-66 Eau, 67-99 Plante', () => {
  assert.deepStrictEqual([0, 1, 33, 34, 66, 67, 99].map(G.element), ['neutre', 'feu', 'feu', 'eau', 'eau', 'plante', 'plante']);
});

test('espèce définie par corps, tête et élément seulement', () => {
  const a = G.lire(PLANCHE, { synergies: false }), b = G.lire('4949239999815215726430685477', { synergies: false });
  assert.strictEqual(a.espece.cle, b.espece.cle);
  assert.notStrictEqual(a.caracteres.corps, b.caracteres.corps); // teinte différente, même espèce
});

test('nage : possible avec des nageoires, pas avec des pattes', () => {
  const avec = G.lire('0000004100' + '50' + '0050505050505050', { synergies: false });
  const sans = G.lire('0000000500' + '50' + '0050505050505050', { synergies: false });
  assert.strictEqual(avec.locomotion.exprime, 'nage');
  assert.strictEqual(sans.locomotion.exprime, 'reptation');
});

test('même code, même fiche (10 000 génomes)', () => {
  let s = 7; const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 10000; i++) {
    const c = H.genomeAleatoire(rand);
    const f = G.lire(c);
    assert.ok(f && f.espece.nom && f.locomotion.exprime);
    assert.deepStrictEqual(G.lire(c), f);
    assert.ok(!/undefined/.test(JSON.stringify(f)), 'valeur manquante pour ' + c);
  }
});

test('maladies génétiques : trisomies, albinisme, mélanisme, yeux vairons', () => {
  const ids = c => G.lire(c).maladies.map(m => m.id + (m.partie ? ':' + m.partie : ''));
  assert.deepStrictEqual(ids('4247030000815215555430685477'), []);
  assert.deepStrictEqual(ids('4223230000815215555430685477'), ['trisomie-m:queue']);
  assert.deepStrictEqual(ids('4247031200815215727230685477'), ['trisomie-e']);
  assert.deepStrictEqual(ids('4247031200815215555440405477'), ['trisomie-a']);
  assert.deepStrictEqual(ids('4070031200815215555430685477'), ['albinisme']);
  assert.deepStrictEqual(ids('4979031200815215555430685477'), ['melanisme']);
  assert.deepStrictEqual(ids('4247271200815215555430685477'), ['vairons']);
  assert.deepStrictEqual(ids('4247000000815215555430685477'), [], 'des caractères absents (00) ne font pas de trisomie');
  G.lire('4223230000815215555430685477').maladies.forEach(m => assert.ok(m.nom && m.texte && m.effet));
});

test('maladies rares : moins d\'une créature sur six au hasard, aucune fondatrice', () => {
  let s = 3, n = 0; const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let i = 0; i < 20000; i++) { let c = ''; for (let k = 0; k < 28; k++) c += Math.floor(rand() * 10); if (G.lire(c).maladies.length) n++; }
  assert.ok(n / 20000 < 0.17 && n / 20000 > 0.05, n / 200 + ' %');
  require('../contenu.js').FONDATRICES.forEach(f => assert.deepStrictEqual(G.lire(f.code).maladies, [], f.nom));
});

test('noms : un nom latin et un nom commun pour chacune des 400 espèces', () => {
  const C = require('../contenu.js');
  C.FONDATRICES.forEach(f => assert.strictEqual(G.lire(f.code).espece.nomCommun, f.nom));
  const vus = new Set();
  for (let cp = 0; cp < 10; cp++) for (let t = 0; t < 10; t++) ['feu', 'eau', 'plante', 'neutre'].forEach(el => {
    const n = G.nomCommun(cp + '-' + t + '-' + el);
    assert.ok(n && !/undefined/.test(n), cp + t + el);
    vus.add(n);
  });
  assert.strictEqual(vus.size, 400, 'deux espèces ont le même nom commun');
  assert.strictEqual(G.nomCommun('4-4-feu'), 'Cornebrûle');
  assert.strictEqual(G.nomCommun('7-3-eau'), 'Marée' + 'bec');
});

test('un code mal formé ne donne pas de fiche', () => {
  assert.strictEqual(G.lire('42'), null);
  assert.strictEqual(G.lire(null), null);
});

console.log(n + ' tests réussis');
