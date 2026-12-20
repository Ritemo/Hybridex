/* Tests des règles de partie (tickets #5 et #6) : node tests/partie.js */
const assert = require('assert');
const P = require('../partie.js');
const H = require('../core.js');
const X = require('../croisement.js');
const G = require('../genetique.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
const T0 = Date.UTC(2026, 11, 20, 12);

test('une partie neuve reçoit 3 créatures, toujours les mêmes, sans changer de date', () => {
  const neuf = H.nouveauProfil('priam', T0, X.graine('oeuf'));
  const a = P.completer(neuf), b = P.completer(neuf);
  assert.strictEqual(a.creatures.length, 3);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.maj, neuf.maj);
  assert.ok(a.vierge);
  assert.deepStrictEqual(a.incubateurs, [null, null, null]);
});

test('les créatures de départ diffèrent d\'un joueur à l\'autre', () => {
  const a = P.completer(H.nouveauProfil('priam', T0, X.graine('1')));
  const b = P.completer(H.nouveauProfil('marion', T0, X.graine('1')));
  assert.notStrictEqual(a.creatures[1].code, b.creatures[1].code);
});

test('croisement : l\'œuf éclot après 4 h, pas avant', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  const r = P.lancer(p, 'c2', 'c3', T0, X.graine('x'));
  assert.ok(!r.erreur); p = r.profil;
  assert.strictEqual(p.croisements, 1);
  assert.ok(P.eclore(p, 0, T0 + 3 * 3600e3).erreur);
  const e = P.eclore(p, 0, T0 + 4 * 3600e3);
  assert.ok(!e.erreur);
  assert.strictEqual(e.profil.creatures.length, 4);
  assert.deepStrictEqual(e.creature.parents, ['c2', 'c3']);
  assert.strictEqual(e.profil.incubateurs[0], null);
});

test('mode rapide : 1 minute', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  p.reglages.rapide = true;
  p = P.lancer(p, 'c1', 'c2', T0, X.graine('y')).profil;
  assert.ok(!P.eclore(p, 0, T0 + 60e3).erreur);
});

test('3 incubateurs au maximum, deux parents différents', () => {
  let p = P.completer(H.nouveauProfil('marion', T0, X.graine('b')));
  for (let k = 0; k < 3; k++) p = P.lancer(p, 'c1', 'c2', T0, X.graine('z' + k)).profil;
  assert.ok(P.lancer(p, 'c2', 'c3', T0, X.graine('w')).erreur);
  assert.ok(P.lancer(P.completer(H.nouveauProfil('marion', T0)), 'c1', 'c1', T0).erreur);
});

test('l\'incubation continue appli fermée : seule l\'heure compte', () => {
  let p = P.completer(H.nouveauProfil('priam', T0, X.graine('c')));
  p = P.lancer(p, 'c2', 'c3', T0, X.graine('v')).profil;
  const relu = JSON.parse(JSON.stringify(p)); // comme après un rechargement
  assert.ok(!P.eclore(relu, 0, T0 + 5 * 3600e3).erreur);
});

test('Cornebrûle × Hydrocauda : les ailes finissent par s\'inscrire au carnet', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('d'))), t = T0, trouve = false;
  const rand = X.graine('carnet');
  for (let k = 0; k < 60 && !trouve; k++) {
    p = P.lancer(p, 'c2', 'c3', t, rand).profil;
    t += 4 * 3600e3;
    const e = P.eclore(p, 0, t); p = e.profil;
    if (e.nouvelles.indexOf('ailes') >= 0) trouve = true;
  }
  assert.ok(trouve);
  assert.strictEqual(p.carnet.synergies.filter(s => s.id === 'ailes').length, 1); // notée une seule fois
});

test('le carnet de chaque joueur est séparé', () => {
  const a = P.completer(H.nouveauProfil('priam', T0)), b = P.completer(H.nouveauProfil('marion', T0));
  P.noter(a, '4247230000815215556430685477', T0);
  assert.strictEqual(a.carnet.synergies.length, 1);
  assert.strictEqual(b.carnet.synergies.length, 0);
});

test('indices : un au départ, un de plus tous les 3 croisements, jamais une synergie connue', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  assert.strictEqual(P.indices(p).length, 1);
  p.croisements = 6; assert.strictEqual(P.indices(p).length, 3);
  p.carnet.synergies.push({ id: P.indices(p)[0].id, date: T0 });
  assert.ok(P.indices(p).every(i => i.id !== p.carnet.synergies[0].id));
});

test('surnom limité à 20 caractères', () => {
  const p = P.renommer(P.completer(H.nouveauProfil('priam', T0)), 'c1', '  Pikoupikoupikoupikou  ');
  assert.strictEqual(p.creatures[0].surnom.length, 20);
});

test('une partie ancienne (ticket #1) est complétée sans perdre son œuf', () => {
  const ancienne = { version: 1, joueur: 'mathieu', pseudo: 'M', cree: T0, maj: T0 + 5, oeuf: '4247230000815215726430685477', creatures: [], carnet: { synergies: [] } };
  const p = P.completer(ancienne);
  assert.strictEqual(p.creatures[0].code, ancienne.oeuf);
  assert.strictEqual(p.maj, ancienne.maj);
  assert.ok(G.lire(p.creatures[1].code));
});

console.log(n + ' tests réussis');
