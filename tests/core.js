/* Tests du noyau : node tests/core.js */
const assert = require('assert');
const H = require('../core.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

// Générateur pseudo-aléatoire reproductible
function graine(s) { return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }

test('le génome compte 28 chiffres', () => {
  const g = H.genomeAleatoire(graine(1));
  assert.strictEqual(g.length, 28);
  assert.ok(H.genomeValide(g));
});

test('3 chromosomes de 5, 5 et 4 gènes', () => {
  const d = H.decouper('4247230000815215726430685477');
  assert.deepStrictEqual(d.map(c => c.genes.length), [5, 5, 4]);
  assert.strictEqual(d[0].genes[1].nom, 'Tête');
  assert.strictEqual(d[0].genes[1].valeur, '47');
  assert.strictEqual(d[0].genes[4].valeur, '00');
  assert.strictEqual(d[2].genes[3].valeur, '77');
});

test('un génome mal formé est refusé', () => {
  assert.strictEqual(H.decouper('123'), null);
  assert.ok(!H.genomeValide('42472300008152157264306854a7'));
});

test('nouveau profil pour chacun des 3 joueurs', () => {
  for (const j of ['mathieu', 'priam', 'marion']) {
    const p = H.nouveauProfil(j, 1000, graine(2));
    assert.strictEqual(p.joueur, j);
    assert.strictEqual(p.maj, 1000);
    assert.ok(H.genomeValide(p.oeuf));
  }
  assert.throws(() => H.nouveauProfil('inconnu'));
});

test('on garde la sauvegarde la plus récente', () => {
  const a = { joueur: 'priam', maj: 10, pseudo: 'A' }, b = { joueur: 'priam', maj: 20, pseudo: 'B' };
  assert.strictEqual(H.plusRecent(a, b), b);
  assert.strictEqual(H.plusRecent(b, a), b);
  assert.strictEqual(H.plusRecent(null, a), a);
  assert.strictEqual(H.plusRecent(a, null), a);
  assert.strictEqual(H.plusRecent({}, a), a);
});

test('jamais la partie d\'un autre joueur', () => {
  const moi = { joueur: 'priam', maj: 10 }, autre = { joueur: 'marion', maj: 99 };
  assert.strictEqual(H.plusRecent(moi, autre), moi);
});

test('une modification avance toujours la date', () => {
  const p = { joueur: 'mathieu', maj: 5000, pseudo: 'M' };
  const q = H.modifier(p, { pseudo: 'Dr M' }, 4000);
  assert.strictEqual(q.pseudo, 'Dr M');
  assert.ok(q.maj > p.maj);
  assert.strictEqual(p.pseudo, 'M');
});

test('une partie neuve ne remplace jamais une partie existante', () => {
  const ancienne = { joueur: 'priam', maj: 10, pseudo: 'Priam le grand' };
  const neuve = H.nouveauProfil('priam', 99999, graine(3));
  assert.strictEqual(H.plusRecent(neuve, ancienne), ancienne);
  assert.strictEqual(H.plusRecent(ancienne, neuve), ancienne);
  const modifiee = H.modifier(neuve, { pseudo: 'P' }, 100000);
  assert.ok(!('vierge' in modifiee));
  assert.strictEqual(H.plusRecent(modifiee, ancienne), modifiee);
});

test('deux appareils neufs gardent le même œuf', () => {
  const premier = H.nouveauProfil('marion', 1000, graine(4));
  const second = H.nouveauProfil('marion', 2000, graine(5));
  assert.strictEqual(H.plusRecent(second, premier), premier);
});

test('pluriels en français', () => {
  assert.strictEqual(H.compter(1, 'créature'), '1 créature');
  assert.strictEqual(H.compter(0, 'créature'), '0 créature');
  assert.strictEqual(H.compter(3, 'créature'), '3 créatures');
});

console.log(n + ' tests réussis');
