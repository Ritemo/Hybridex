/* Tests de la logique de carte (ticket #7) : node tests/carte.js */
const assert = require('assert');
const K = require('../carte.js');
const C = require('../contenu.js');

let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }

// Un quartier imaginaire près de Besançon : un parc, un étang, une forêt, une route et une voie ferrée
const c0 = K.caseDe(47.2400, 6.0200), b = K.bornes(c0.i, c0.j);
const lat = t => b.sud + t * K.PAS_LAT, lng = t => b.ouest + t * K.PAS_LNG;
const rect = (a, b2, c, d) => [[lat(a), lng(b2)], [lat(a), lng(d)], [lat(c), lng(d)], [lat(c), lng(b2)], [lat(a), lng(b2)]];
const osm = { elements: [
  { type: 'way', tags: { leisure: 'park' }, geometry: rect(0.05, 0.05, 0.45, 0.45).map(([la, lo]) => ({ lat: la, lon: lo })) },
  { type: 'way', tags: { natural: 'water' }, geometry: rect(0.2, 0.2, 0.3, 0.3).map(([la, lo]) => ({ lat: la, lon: lo })) },
  { type: 'way', tags: { landuse: 'forest' }, geometry: rect(0.55, 0.55, 0.95, 0.95).map(([la, lo]) => ({ lat: la, lon: lo })) },
  { type: 'way', tags: { highway: 'residential' }, geometry: [{ lat: lat(0.5), lon: lng(-1) }, { lat: lat(0.5), lon: lng(2) }] },
  { type: 'way', tags: { railway: 'rail' }, geometry: [{ lat: lat(-1), lon: lng(0.5) }, { lat: lat(2), lon: lng(0.5) }] }
] };
const donnees = K.lireOsm(osm);

test('lecture des données OSM', () => {
  assert.strictEqual(donnees.zones.length, 3);
  assert.strictEqual(donnees.routes.length, 1);
  assert.strictEqual(donnees.rails.length, 1);
});

test('biomes : étang dans le parc = eau, puis parc, forêt, ville, champ', () => {
  assert.strictEqual(K.biomeDe([lat(0.25), lng(0.25)], donnees), 'eau');
  assert.strictEqual(K.biomeDe([lat(0.1), lng(0.1)], donnees), 'parc');
  assert.strictEqual(K.biomeDe([lat(0.8), lng(0.8)], donnees), 'foret');
  assert.strictEqual(K.biomeDe([lat(0.505), lng(0.2)], donnees), 'ville');   // au bord de la rue
  const vide = K.lireOsm({ elements: [] });
  assert.strictEqual(K.biomeDe([lat(0.5), lng(0.5)], vide), 'champ');      // rien autour : la campagne
});

test('même case, même jour : mêmes créatures pour deux joueurs', () => {
  const a = K.apparitions(c0.i, c0.j, '2026-12-20', K.lireOsm(osm));
  const b2 = K.apparitions(c0.i, c0.j, '2026-12-20', K.lireOsm(JSON.parse(JSON.stringify(osm))));
  assert.deepStrictEqual(a, b2);
  assert.ok(a.length > 0);
});

test('un autre jour, d\'autres créatures', () => {
  const a = K.apparitions(c0.i, c0.j, '2026-12-20', donnees), b2 = K.apparitions(c0.i, c0.j, '2026-12-21', donnees);
  assert.notDeepStrictEqual(a.map(x => x.code), b2.map(x => x.code));
});

test('aucune créature sur une route ou une voie ferrée (365 jours, 9 cases)', () => {
  let total = 0;
  for (let jour = 0; jour < 365; jour++) {
    const date = new Date(Date.UTC(2027, 0, 1 + jour)).toISOString().slice(0, 10);
    K.voisines(c0.i, c0.j).forEach(c => K.apparitions(c.i, c.j, date, donnees).forEach(a => {
      total++;
      const p = [a.lat, a.lng];
      assert.ok(donnees.routes.concat(donnees.rails).every(l => K.distanceLigne(p, l) >= K.ECART_ROUTE), 'trop près : ' + a.id);
    }));
  }
  assert.ok(total > 1000);
});

test('chaque créature vient du biome où elle apparaît', () => {
  for (let jour = 1; jour <= 60; jour++) {
    const date = '2027-02-' + String(((jour - 1) % 28) + 1).padStart(2, '0') + (jour > 28 ? 'b' : '');
    K.apparitions(c0.i, c0.j, date, donnees).forEach(a => {
      assert.strictEqual(C.FONDATRICES.find(f => f.id === a.fondatrice).biome, a.biome);
      assert.strictEqual(K.biomeDe([a.lat, a.lng], donnees), a.biome);
    });
  }
});

test('les rares sont rares', () => {
  const vide = K.lireOsm({ elements: [] });
  const compte = { 1: 0, 2: 0, 3: 0 };
  for (let k = 0; k < 400; k++) K.apparitions(1000 + k, 2000, '2027-03-01', vide).forEach(a => compte[a.rarete]++);
  assert.ok(compte[1] > compte[2] && compte[2] > compte[3] && compte[3] > 0, JSON.stringify(compte));
});

test('les espèces créées par les joueurs vivent aussi dans la nature', () => {
  const creees = [{ cle: '4-4-feu', code: '4247230000815215556430685477', niveau: 2 }, { cle: '1-5-eau', code: '1554258300544450303045405550', niveau: 3 }];
  let hybrides = 0, total = 0;
  for (let d = 1; d <= 28; d++) {
    const date = '2027-03-' + String(d).padStart(2, '0');
    const a = K.apparitions(c0.i, c0.j, date, donnees, creees);
    assert.deepStrictEqual(a, K.apparitions(c0.i, c0.j, date, donnees, creees.slice().reverse())); // même résultat pour tous
    a.forEach(x => { total++; if (x.cle) { hybrides++; assert.strictEqual(K.biomeHybride(x.code), x.biome); assert.ok(x.niveau >= 2); } });
  }
  assert.ok(hybrides > 0 && hybrides < total / 3, hybrides + ' sur ' + total);
  // sans espèce créée, rien ne change
  assert.deepStrictEqual(K.apparitions(c0.i, c0.j, '2027-03-01', donnees, []), K.apparitions(c0.i, c0.j, '2027-03-01', donnees));
});

test('rythme : diurne le jour, nocturne la nuit', () => {
  const diurne = C.FONDATRICES.find(f => f.nom === 'Ramureau').code, nocturne = C.FONDATRICES.find(f => f.nom === 'Hiboulin').code;
  const crepu = C.FONDATRICES.find(f => f.nom === 'Mousseron').code;
  assert.ok(K.sortie(diurne, 12) && !K.sortie(diurne, 23));
  assert.ok(K.sortie(nocturne, 23) && K.sortie(nocturne, 3) && !K.sortie(nocturne, 12));
  assert.ok(K.sortie(crepu, 7) && K.sortie(crepu, 19) && !K.sortie(crepu, 13));
});

test('géométrie : distance et point dans un polygone', () => {
  assert.ok(Math.abs(K.distance([47, 6], [47.001, 6]) - 111.2) < 1);
  assert.ok(K.dansPolygone([0.5, 0.5], [[0, 0], [0, 1], [1, 1], [1, 0]]));
  assert.ok(!K.dansPolygone([1.5, 0.5], [[0, 0], [0, 1], [1, 1], [1, 0]]));
});

test('la requête couvre 9 cases et une marge', () => {
  const q = K.requete(c0.i, c0.j);
  assert.ok(q.indexOf('out geom') > 0 && q.indexOf('highway') > 0 && q.indexOf('railway') > 0);
});

test('jour et heure de Paris', () => {
  assert.strictEqual(K.jourParis(new Date('2026-12-20T23:30:00Z')), '2026-12-21'); // 0 h 30 à Paris
  assert.strictEqual(K.heureParis(new Date('2026-07-01T12:00:00Z')), 14);         // heure d'été
});



test('avec l\'heure, chaque point a une créature qui sort à ce moment-là', () => {
  const vide = { zones: [], routes: [], rails: [], rivieres: [] };
  [3, 9, 12, 15, 19, 22].forEach(h => {
    const a = K.apparitions(1000, 2000, '2027-03-01', vide, [], h);
    assert.strictEqual(a.length, K.PAR_CASE);
    a.forEach(x => assert.ok(K.sortie(x.code, h), h + ' h : ' + x.espece));
  });
  const midi = K.apparitions(1000, 2000, '2027-03-01', vide, [], 12), nuit = K.apparitions(1000, 2000, '2027-03-01', vide, [], 2);
  assert.notStrictEqual(midi[0].id, nuit[0].id);
  assert.deepStrictEqual(midi, K.apparitions(1000, 2000, '2027-03-01', vide, [], 13)); // même moment : mêmes créatures
});


test('météo : la chaleur amène plus de créatures Feu', () => {
  const G = require('../genetique.js'), vide = { zones: [], routes: [], rails: [], rivieres: [] };
  const feu = m => { let n = 0; for (let k = 0; k < 60; k++) K.apparitions(1000 + k, 2000, '2027-03-01', vide, [], 12, m).forEach(a => { if (G.element(+a.code.slice(14, 16)) === 'feu') n++; }); return n; };
  assert.ok(feu('chaleur') > feu(null) * 1.4, feu('chaleur') + ' contre ' + feu(null));
  assert.strictEqual(K.meteoDe(61, 10, 1), 'pluie'); assert.strictEqual(K.meteoDe(0, 28, 1), 'chaleur'); assert.strictEqual(K.meteoDe(0, 28, 0), null);
});
test('mode passager : des créatures partout sur la route, biomes variés et stables', () => {
  const a = K.apparitions(10400, 380, '2026-12-23', K.EN_ROUTE, [], 14);
  assert.strictEqual(a.length, K.PAR_CASE, 'aucun point écarté : pas de routes connues');
  const biomes = new Set(a.map(x => x.biome));
  assert.ok(biomes.size >= 3);
  assert.deepStrictEqual(K.apparitions(10400, 380, '2026-12-23', K.EN_ROUTE, [], 14).map(x => x.id + x.biome), a.map(x => x.id + x.biome));
});
console.log(n + ' tests réussis');
