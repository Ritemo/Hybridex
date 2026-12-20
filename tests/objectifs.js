/* Tests des objectifs de la semaine et des saisons (ticket #12) : node tests/objectifs.js */
const assert = require('assert');
const O = require('../objectifs.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

test('numéro de semaine ISO', () => {
  assert.strictEqual(O.semaine('2026-12-21'), '2026-S52');
  assert.strictEqual(O.semaine('2026-12-27'), '2026-S52');
  assert.strictEqual(O.semaine('2026-12-28'), '2026-S53');
  assert.strictEqual(O.semaine('2027-01-04'), '2027-S01');
  assert.strictEqual(O.lundi('2026-12-24'), '2026-12-21');
});

test('3 objectifs différents et un contrat, les mêmes pour tout le monde', () => {
  const a = O.tirer('2027-S05'), b = O.tirer('2027-S05');
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.objectifs.length, 3);
  assert.strictEqual(new Set(a.objectifs.map(o => o.type)).size, 3);
  assert.ok(a.contrat.contrat && a.contrat.recompense === 'incubateur');
  assert.notDeepStrictEqual(O.tirer('2027-S06').objectifs.map(o => o.texte), a.objectifs.map(o => o.texte));
});

test('textes et récompenses toujours remplis (2 ans de semaines)', () => {
  for (let an = 2027; an <= 2028; an++) for (let s = 1; s <= 52; s++) {
    const t = O.tirer(an + '-S' + String(s).padStart(2, '0'));
    t.tous.forEach(o => { assert.ok(o.texte && O.RECOMPENSES[o.recompense], JSON.stringify(o)); assert.ok(!/undefined|NaN/.test(o.texte)); });
  }
});

test('progression', () => {
  const o = { type: 'captures', n: 5 };
  assert.deepStrictEqual(O.progres(o, { captures: 3 }), { valeur: 3, cible: 5, fait: false });
  assert.ok(O.progres(o, { captures: 7 }).fait);
  assert.ok(O.progres({ type: 'record', gene: 'force', n: 80 }, { meilleur: { force: 81 } }).fait);
  assert.ok(!O.progres({ type: 'volant', element: 'Eau', n: 1 }, { volants: ['Feu'] }).fait);
});

test('saisons de 8 semaines', () => {
  assert.deepStrictEqual([O.saison('2026-12-21').numero, O.saison('2026-12-21').semaine], [1, 1]);
  assert.strictEqual(O.saison('2027-02-14').semaine, 8);
  assert.strictEqual(O.saison('2027-02-15').numero, 2);
  assert.strictEqual(O.saison('2026-12-01').numero, 1); // avant le début : saison 1
});


test('saisons : thème mis en avant, et objectifs allégés pour Priam', () => {
  ['2026-S52', '2027-S08', '2027-S16'].forEach(cle => {
    const t = O.tirer(cle), f = O.tirer(cle, true);
    const fav = O.saison(cle === '2026-S52' ? '2026-12-21' : cle === '2027-S08' ? '2027-02-22' : '2027-04-19').favori;
    assert.ok(t.objectifs.some(o => o.type === fav), cle + ' : objectif ' + fav);
    t.tous.forEach((o, i) => { assert.ok(f.tous[i].n <= o.n); assert.ok(!/undefined/.test(f.tous[i].texte)); });
  });
  assert.strictEqual(O.saison('2027-02-22').nom, 'Les Hybrideurs');
  assert.strictEqual(O.saison('2027-06-14').nom, 'Les Pionniers'); // les thèmes reviennent
});
console.log(n + ' tests réussis');
