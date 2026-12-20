/* Tests du dessin (ticket #4) : node tests/dessin.js */
const assert = require('assert');
const D = require('../dessin.js');
const C = require('../contenu.js');
const X = require('../croisement.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
const propre = s => !/NaN|undefined|Infinity/.test(s);

test('chaque fondatrice a un dessin complet', () => {
  C.FONDATRICES.forEach(f => {
    const s = D.svg(f.code);
    assert.ok(s.startsWith('<svg') && s.endsWith('</svg>'), f.nom);
    assert.ok(propre(s), f.nom + ' : valeur cassée dans le dessin');
  });
});

test('5 000 génomes au hasard : aucun dessin cassé', () => {
  const rand = X.graine('dessins');
  for (let i = 0; i < 5000; i++) {
    let c = ''; for (let k = 0; k < 28; k++) c += Math.floor(rand() * 10);
    const s = D.svg(c);
    assert.ok(s && propre(s), c);
    assert.strictEqual((s.match(/<svg/g) || []).length, 1);
  }
});

test('même code, même dessin', () => {
  const c = C.FONDATRICES[8].code;
  assert.strictEqual(D.svg(c), D.svg(c));
});

test('rien de dessiné pour un caractère absent', () => {
  const avec = D.svg('4247230000815215726430685477'); // queue plate présente
  const sans = D.svg('4247000000815215726430685477'); // queue 00
  assert.ok(avec.length > sans.length);
});

test('les ailes poussent sur le dessin avec la synergie', () => {
  const sans = D.svg('4247030000815215556430685477'); // queue fine : pas de synergie
  const avec = D.svg('4247230000815215556430685477'); // queue plate + corne : ailes
  assert.ok(/C0|L/.test(avec) && avec !== sans);
});

test('les maladies se voient sur le dessin', () => {
  const sain = D.svg('4247030000815215555430685477');
  ['4223230000815215555430685477', '4247031200815215727230685477', '4070031200815215555430685477', '4979031200815215555430685477', '4247271200815215555430685477']
    .forEach(c => assert.notStrictEqual(D.svg(c).replace(/h\d{28}/g, ''), sain.replace(/h\d{28}/g, ''), c));
  assert.ok(/#f4f1ea/.test(D.svg('4070031200815215555430685477')), 'albinisme : blanc');
  assert.ok(/#34374f/.test(D.svg('4979031200815215555430685477')), 'mélanisme : noir');
});

test('un code invalide ne dessine rien', () => {
  assert.strictEqual(D.svg('12'), '');
});

console.log(n + ' tests réussis');
