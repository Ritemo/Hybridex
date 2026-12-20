/* Tests du contenu de la saison 1 (ticket #3) et des croisements (ticket #5) : node tests/contenu.js */
const assert = require('assert');
const C = require('../contenu.js');
const G = require('../genetique.js');
const X = require('../croisement.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

test('40 fondatrices, 8 par biome', () => {
  assert.strictEqual(C.FONDATRICES.length, 40);
  Object.keys(C.BIOMES).forEach(b => assert.strictEqual(C.FONDATRICES.filter(f => f.biome === b).length, 8, b));
});

test('chaque fondatrice donne une fiche valide et une espèce différente', () => {
  const especes = new Set();
  C.FONDATRICES.forEach(f => {
    assert.ok(/^\d{28}$/.test(f.code), f.nom + ' : code mal formé');
    assert.ok(C.BIOMES[f.biome], f.nom + ' : biome inconnu');
    assert.ok([1, 2, 3].indexOf(f.rarete) >= 0, f.nom + ' : rareté');
    const fiche = G.lire(f.code);
    assert.ok(fiche, f.nom);
    assert.ok(!especes.has(fiche.espece.cle), f.nom + ' : espèce en double ' + fiche.espece.cle);
    especes.add(fiche.espece.cle);
  });
});

test('les fondatrices se déplacent comme leur corps le permet', () => {
  const exceptions = ['Cornebrûle']; // codée « vol » sans ailes : c'est tout l'intérêt de la croiser
  C.FONDATRICES.filter(f => exceptions.indexOf(f.nom) < 0).forEach(f => {
    assert.ok(G.lire(f.code).locomotion.ok, f.nom + ' : ' + G.lire(f.code).locomotion.texte);
  });
});

test('seules les fondatrices rares ont déjà une synergie', () => {
  C.FONDATRICES.filter(f => f.rarete < 3).forEach(f => assert.deepStrictEqual(G.lire(f.code).traits, [], f.nom));
});

test('20 synergies bien formées, avec un indice et un effet', () => {
  assert.strictEqual(C.SYNERGIES.length, 20);
  const ids = new Set();
  C.SYNERGIES.forEach(s => {
    assert.ok(!ids.has(s.id)); ids.add(s.id);
    assert.ok(s.nom && s.latin && s.effet && s.indice && s.dessin, s.id);
    assert.ok(s.si.length >= 2, s.id + ' : au moins deux conditions');
    s.si.forEach(c => assert.ok(G.NOMS_GENES.indexOf(c.gene) >= 0, s.id + ' : gène inconnu ' + c.gene));
  });
});

test('chaque synergie peut être obtenue', () => {
  // On cherche au hasard un génome qui la déclenche (preuve qu'elle n'est pas impossible)
  const rand = X.graine('synergies');
  const trouve = new Set();
  for (let i = 0; i < 400000 && trouve.size < C.SYNERGIES.length; i++) {
    let c = ''; for (let k = 0; k < 28; k++) c += Math.floor(rand() * 10);
    G.lire(c).traits.forEach(t => trouve.add(t));
  }
  C.SYNERGIES.forEach(s => assert.ok(trouve.has(s.id), s.id + ' introuvable'));
});

test('Cornebrûle × Hydrocauda peut donner des ailes (planche 3)', () => {
  const corne = C.FONDATRICES.find(f => f.nom === 'Cornebrûle'), hydro = C.FONDATRICES.find(f => f.nom === 'Hydrocauda');
  const ch = X.chances(corne.code, hydro.code);
  const tete = ch.find(c => c.nom === 'tete'), queue = ch.find(c => c.nom === 'queue');
  assert.ok(tete.pA > 0 && queue.pB > 0);
  const rand = X.graine('ailes');
  let ailes = 0; for (let i = 0; i < 1000; i++) if (G.lire(X.croiser(corne.code, hydro.code, rand).code).traits.indexOf('ailes') >= 0) ailes++;
  assert.ok(ailes > 50, 'ailes obtenues ' + ailes + ' fois sur 1000');
});

test('individus sauvages : même espèce que leur fondatrice', () => {
  const rand = X.graine('individus');
  C.FONDATRICES.forEach(f => {
    for (let i = 0; i < 20; i++) {
      const c = X.individu(f, rand);
      assert.strictEqual(G.lire(c).espece.cle, G.lire(f.code).espece.cle, f.nom);
      assert.strictEqual(G.lire(c).rythme, G.lire(f.code).rythme, f.nom + ' : rythme');
      assert.deepStrictEqual(G.lire(c, { synergies: false }).absents, G.lire(f.code, { synergies: false }).absents, f.nom + ' : caractères absents');
      assert.strictEqual(G.lire(c).locomotion.code, G.lire(f.code).locomotion.code, f.nom + ' : locomotion');
    }
  });
});

test('1 000 croisements : 50/50, 75 % pour une forme dominante', () => {
  // A : tête à mâchoires (7, dominante) ; B : tête ronde (0). Queue : fine (0) contre plate (2), aucune dominante.
  const A = '1074030000815215505050505050', B = '1001230000815215505050505050';
  const rand = X.graine('stats');
  let tA = 0, qA = 0; const N = 1000;
  for (let i = 0; i < N; i++) {
    const e = X.croiser(A, B, rand).code;
    if (e.slice(2, 4) === '74') tA++;
    if (e.slice(4, 6) === '03') qA++;
  }
  assert.ok(Math.abs(tA / N - 0.75) <= 0.03, 'dominante : ' + tA);
  assert.ok(Math.abs(qA / N - 0.5) <= 0.03, '50/50 : ' + qA);
});

test('10 000 croisements : 5 % de mutations', () => {
  const rand = X.graine('mutations');
  let m = 0; const N = 10000;
  for (let i = 0; i < N; i++) if (X.croiser(C.FONDATRICES[0].code, C.FONDATRICES[1].code, rand).mutation) m++;
  assert.ok(Math.abs(m / N - 0.05) <= 0.01, 'mutations : ' + m);
});

test('mutations : légères surtout, parfois effacement, inversion ou doublon', () => {
  const rand = X.graine('types');
  const compte = {};
  for (let i = 0; i < 20000; i++) {
    const r = X.croiser(C.FONDATRICES[8].code, C.FONDATRICES[16].code, rand);
    if (!r.mutation) continue;
    compte[r.mutation.type] = (compte[r.mutation.type] || 0) + 1;
    assert.ok(r.mutation.texte && r.mutation.gravite, JSON.stringify(r.mutation));
    assert.ok(/^\d{28}$/.test(r.code));
  }
  const total = Object.values(compte).reduce((a, b) => a + b, 0);
  assert.ok(compte.legere / total > 0.5 && compte.legere / total < 0.7, JSON.stringify(compte));
  ['effacement', 'inversion', 'doublon'].forEach(t => assert.ok(compte[t] > 0, t));
});

test('effacement : le caractère passe à 00 ; doublon : +25 et -15', () => {
  const rand = X.graine('m2'); let eff = null, dbl = null;
  for (let i = 0; i < 5000 && (!eff || !dbl); i++) {
    const base = '4247233121815215505050505050', r = X.muter(base, rand);
    if (r.mutation.type === 'effacement') eff = { base, r };
    if (r.mutation.type === 'doublon') dbl = { base, r };
  }
  const g = c => { const l = []; for (let k = 0; k < 28; k += 2) l.push(+c.slice(k, k + 2)); return l; };
  const a = g(eff.base), b = g(eff.r.code);
  assert.strictEqual(a.filter((v, k) => v !== b[k]).length, 1);
  assert.ok(b.slice(2, 5).indexOf(0) >= 0);
  const c = g(dbl.base), d = g(dbl.r.code);
  assert.ok(d.some((v, k) => v - c[k] === 25) && d.some((v, k) => c[k] - v === 15));
});

test('gènes chiffrés : moyenne des parents ± 5', () => {
  const rand = X.graine('moyenne');
  for (let i = 0; i < 500; i++) {
    const r = X.croiser('0000000000000000002020202020', '0000000000000000006060606060', rand);
    if (r.mutation) continue;
    for (let k = 18; k < 28; k += 2) { const v = +r.code.slice(k, k + 2); assert.ok(v >= 35 && v <= 45, 'valeur ' + v); }
  }
});

test('chances affichées cohérentes', () => {
  const ch = X.chances(C.FONDATRICES[8].code, C.FONDATRICES[16].code);
  assert.strictEqual(ch.length, 14);
  ch.filter(c => c.type === 'categorie').forEach(c => assert.ok(Math.abs(c.pA + c.pB - 1) < 1e-9));
  ch.filter(c => c.type === 'chiffre').forEach(c => assert.ok(c.max - c.min <= 10));
});

console.log(n + ' tests réussis');
