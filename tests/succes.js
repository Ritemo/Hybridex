const assert = require('assert');
const S = require('../succes.js');
const P = require('../partie.js');
const H = require('../core.js');
const X = require('../croisement.js');
let n = 0;
function test(nom, f) { f(); n++; }
Math.random = X.graine('tests-succes');
const T0 = Date.UTC(2026, 11, 20, 12);

test('36 succès bien formés, aucun obtenu au départ sauf ce qui est déjà fait', () => {
  assert.strictEqual(S.LISTE.length, 36);
  assert.strictEqual(new Set(S.LISTE.map(s => s.id)).size, 36);
  const p = P.completer(H.nouveauProfil('priam', T0));
  const e = S.etat(p);
  assert.ok(!e.find(s => s.id === 'capture1').obtenu);
  e.forEach(s => assert.ok(s.valeur <= s.cible && !/undefined|NaN/.test(s.valeur + s.texte)));
});

test('un succès obtenu n\'est annoncé qu\'une fois', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  p = P.resultatCombat(p, true, '2026-12-20', T0, false, ['c2']).profil;
  const a = S.nouveaux(p, T0);
  assert.ok(a.neufs.some(s => s.id === 'vic1'));
  const b = S.nouveaux(a.profil, T0 + 1);
  assert.strictEqual(b.neufs.length, 0);
  assert.ok(S.etat(b.profil).find(s => s.id === 'vic1').date);
});

test('les captures et éclosions sont comptées', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  let r = P.lancer(p, 'c2', 'c3', T0, X.graine('s1'));
  p = P.eclore(r.profil, 0, T0 + 3 * 3700e3).profil;
  assert.strictEqual(p.totaux.eclosions, 1);
  assert.ok(S.etat(p).find(s => s.id === 'oeuf1').obtenu);
});

console.log(n + ' tests réussis');
