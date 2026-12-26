/* Tests des règles de partie (tickets #5 et #6) : node tests/partie.js */
const assert = require('assert');
const P = require('../partie.js');
const H = require('../core.js');
const X = require('../croisement.js');
const G = require('../genetique.js');
const C = require('../contenu.js');
const O = require('../objectifs.js');

let n = 0;
// Ajoute des créatures fraîches (capturées) pour pouvoir croiser plusieurs fois
let compteur = 0;
function renforts(p, noms) {
  const ids = [];
  noms.forEach(nom => { const f = C.FONDATRICES.find(x => x.nom === nom); const r = P.capturer(p, { id: 'r' + (compteur++), biome: f.biome, code: f.code }, '2026-12-20', T0); p = r.profil; ids.push(r.creature.id); });
  return { p, ids };
}
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
const T0 = Date.UTC(2026, 11, 20, 12);
// Le premier œuf d'un profil neuf est tiré au hasard : on fixe le hasard pour que les tests donnent toujours le même résultat
Math.random = X.graine('tests-partie');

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

test('croisement : l\'œuf éclot au bout de sa durée, pas avant', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  const r = P.lancer(p, 'c2', 'c3', T0, X.graine('x'));
  assert.ok(!r.erreur); p = r.profil;
  assert.strictEqual(p.croisements, 1);
  const fin = p.incubateurs[0].fin;
  assert.ok(fin - T0 >= 60e3 && fin - T0 <= 120 * 60e3, 'durée ' + (fin - T0) / 60e3 + ' min');
  assert.ok(P.eclore(p, 0, fin - 1000).erreur);
  const e = P.eclore(p, 0, fin);
  assert.ok(!e.erreur);
  assert.strictEqual(e.profil.creatures.length, 4);
  assert.deepStrictEqual(e.creature.parents, ['c2', 'c3']);
  assert.strictEqual(e.profil.incubateurs[0], null);
});

test('plus de mode test : un ancien réglage « rapide » ne raccourcit plus l\'incubation', () => {
  const p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  const q = Object.assign({}, p, { reglages: { rapide: true } });
  const r1 = P.lancer(p, 'c1', 'c2', T0, X.graine('y')).profil, r2 = P.lancer(q, 'c1', 'c2', T0, X.graine('y')).profil;
  assert.strictEqual(r2.incubateurs[0].fin, r1.incubateurs[0].fin);
});

test('durée : rapide entre créatures proches, plus longue entre créatures très différentes', () => {
  const p = P.completer(H.nouveauProfil('mathieu', T0));
  const a = C.FONDATRICES[0].code;
  assert.strictEqual(P.ecart(a, a), 0);
  assert.strictEqual(P.duree(p, a, a), 0);
  const toutes = [];
  C.FONDATRICES.forEach(x => C.FONDATRICES.forEach(y => { if (x !== y) toutes.push(P.duree(p, x.code, y.code) / 60e3); }));
  assert.ok(toutes.every(m => m >= 0 && m <= 120));
  assert.ok(toutes.filter(m => m === 0).length > toutes.length * 0.08, 'des éclosions immédiates');
  assert.ok(Math.max(...toutes) > 90, 'certaines prennent presque 2 h');
  assert.strictEqual(P.duree(p, C.FONDATRICES[1].code, C.FONDATRICES[2].code), P.duree(p, C.FONDATRICES[2].code, C.FONDATRICES[1].code));
});

test('premier œuf : 28 chiffres tapés au hasard deviennent la première bestiole', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  assert.ok(P.doitChoisirOeuf(p));
  assert.ok(P.choisirOeuf(p, '1234').erreur);
  const r = P.choisirOeuf(p, '12 34 56 78 90 12 34 56 78 90 12 34 56 78');
  p = r.profil;
  assert.strictEqual(p.oeuf, '1234567890123456789012345678');
  assert.strictEqual(p.creatures[0].code, p.oeuf);
  assert.ok(!P.doitChoisirOeuf(p));
  assert.ok(p.especes.indexOf(G.lire(p.oeuf).espece.cle) >= 0);
});

test('premier œuf : plus proposé une fois la partie commencée', () => {
  let p = P.completer(H.nouveauProfil('priam', T0)); p.croisements = 1;
  assert.ok(!P.doitChoisirOeuf(p));
});

test('3 incubateurs au maximum, deux parents différents', () => {
  let { p, ids } = renforts(P.completer(H.nouveauProfil('marion', T0, X.graine('b'))), ['Mulotin', 'Rataupe', 'Lapinard', 'Taupinel', 'Mulotin', 'Rataupe', 'Lapinard', 'Taupinel']);
  for (let k = 0; k < 3; k++) { const r = P.lancer(p, ids[2 * k], ids[2 * k + 1], T0, X.graine('z' + k)); assert.ok(!r.erreur, r.erreur); p = r.profil; }
  assert.ok(P.lancer(p, ids[6], ids[7], T0, X.graine('w')).erreur);
  assert.ok(P.lancer(P.completer(H.nouveauProfil('marion', T0)), 'c1', 'c1', T0).erreur);
});

test('l\'incubation continue appli fermée : seule l\'heure compte', () => {
  let p = P.completer(H.nouveauProfil('priam', T0, X.graine('c')));
  p = P.lancer(p, 'c2', 'c3', T0, X.graine('v')).profil;
  const relu = JSON.parse(JSON.stringify(p)); // comme après un rechargement
  assert.ok(!P.eclore(relu, 0, T0 + 2 * 3600e3).erreur);
});

test('Cornebrûle × Hydrocauda : les ailes finissent par s\'inscrire au carnet', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('d'))), t = T0, trouve = false;
  const rand = X.graine('carnet');
  for (let k = 0; k < 60 && !trouve; k++) {
    const r = renforts(p, ['Cornebrûle', 'Hydrocauda']); p = r.p;
    p = P.lancer(p, r.ids[0], r.ids[1], t, rand).profil;
    t += 2 * 3600e3;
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

const JOUR = '2026-12-21', T1 = Date.parse('2026-12-21T10:00:00Z');
const sauvage = (nom, id) => ({ id: id || 'x', biome: C.FONDATRICES.find(f => f.nom === nom).biome, code: C.FONDATRICES.find(f => f.nom === nom).code });

test('capture : la créature rejoint la collection et peut aller au labo', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  const r = P.capturer(p, sauvage('Lapinard', 'a1'), JOUR, T1);
  assert.ok(!r.erreur); p = r.profil;
  assert.strictEqual(p.creatures.length, 4);
  assert.strictEqual(r.creature.origine, 'capture');
  assert.ok(!P.lancer(p, r.creature.id, 'c3', T1, X.graine('l')).erreur); // Lapinard (Plante) avec Hydrocauda (Eau)
  assert.ok(P.capturer(p, sauvage('Lapinard', 'a1'), JOUR, T1).erreur, 'pas deux fois la même');
  assert.strictEqual(p.semaine.captures, 1);
  assert.deepStrictEqual(p.semaine.biomes, ['champ']);
});

test('capture ratée : la créature s\'enfuit pour la journée seulement', () => {
  let p = P.rater(P.completer(H.nouveauProfil('priam', T0)), sauvage('Rataupe', 'b1'), JOUR);
  assert.ok(P.dejaVue(p, 'b1', JOUR));
  assert.ok(!P.dejaVue(p, 'b1', '2026-12-22'));
});

test('mode canapé : 3 rencontres par jour au maximum, appât compris', () => {
  const p = P.completer(H.nouveauProfil('marion', T0));
  for (let d = 1; d <= 28; d++) {
    const jour = '2027-02-' + String(d).padStart(2, '0');
    const r = P.rencontresDuJour(p, jour);
    assert.strictEqual(r.total, 3);
    assert.deepStrictEqual(r, P.rencontresDuJour(p, jour));
  }
  let q = p; const total = P.rencontresDuJour(q, JOUR).total;
  for (let k = 0; k < total; k++) {
    const a = P.rencontre(q, 'foret', JOUR);
    assert.strictEqual(C.FONDATRICES.find(f => f.nom === a.espece).biome, 'foret');
    q = P.consommer(q, JOUR);
  }
  assert.strictEqual(P.rencontresDuJour(q, JOUR).restantes, 0);
});

test('appât : rencontre peu commune ou rare', () => {
  let p = P.completer(H.nouveauProfil('marion', T0)); p.appats = 2;
  const a = P.rencontre(p, 'eau', JOUR, true);
  assert.ok(a.rarete >= 2);
  p = P.consommer(p, JOUR, true);
  assert.strictEqual(p.appats, 1);
});

test('équipe de combat : 3 créatures au plus, sans doublon', () => {
  const p = P.choisirEquipe(P.completer(H.nouveauProfil('priam', T0)), 'equipe', ['c1', 'c1', 'c2', 'c3', 'c9']);
  assert.deepStrictEqual(p.equipe, ['c1', 'c2', 'c3']);
});

test('combat : la première victoire du jour rapporte un appât', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  let r = P.resultatCombat(p, true, JOUR, T1, true); p = r.profil;
  assert.strictEqual(r.recompense, 'appat'); assert.strictEqual(p.appats, 1);
  r = P.resultatCombat(p, true, JOUR, T1, true);
  assert.strictEqual(r.recompense, null);
  assert.strictEqual(r.profil.semaine.victoires, 2);
});

test('échange : appliqué une seule fois de chaque côté', () => {
  const a = P.completer(H.nouveauProfil('priam', T0)), b = P.completer(H.nouveauProfil('marion', T0));
  const ech = { id: 'e1', de: 'priam', a: 'marion', donne: { id: 'c2', code: a.creatures[1].code }, demande: { id: 'c3', code: b.creatures[2].code } };
  let ra = P.appliquerEchange(a, ech, 'priam', T1), rb = P.appliquerEchange(b, ech, 'marion', T1);
  assert.ok(ra.applique && rb.applique);
  assert.ok(!ra.profil.creatures.some(c => c.id === 'c2'));
  assert.ok(ra.profil.creatures.some(c => c.code === b.creatures[2].code));
  assert.ok(rb.profil.creatures.some(c => c.code === a.creatures[1].code));
  assert.strictEqual(P.appliquerEchange(ra.profil, ech, 'priam', T1).applique, false);
  assert.strictEqual(ra.profil.creatures.length, 3);
});

test('prêt : le génome sert une fois de parent puis disparaît', () => {
  let p = P.recevoirPret(P.completer(H.nouveauProfil('priam', T0)), { id: 'p1', code: C.FONDATRICES[5].code, de: 'marion' });
  p = P.recevoirPret(p, { id: 'p1', code: C.FONDATRICES[5].code, de: 'marion' });
  assert.strictEqual(p.prets.length, 1);
  const r = P.lancer(p, 'pret:p1', 'c2', T1, X.graine('pr'));
  assert.ok(!r.erreur);
  assert.strictEqual(r.profil.prets.length, 0);
  assert.strictEqual(r.profil.incubateurs[0].pretDe, 'marion');
  assert.strictEqual(r.profil.creatures.length, 3); // la créature prêtée n'est pas donnée
});

test('objectifs : récompense une seule fois, seulement quand c\'est fait', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  const sem = P.objectifsDeLaSemaine(p, T1);
  assert.strictEqual(sem.tous.length, 4);
  const o = sem.tous[0];
  assert.ok(P.reclamer(p, o.id, T1).erreur);
  // on remplit la semaine à la main
  p.semaine = { cle: sem.cle, captures: 99, biomes: ['parc', 'foret', 'eau', 'ville'], eclosions: 99, victoires: 99, especes: ['a', 'b', 'c', 'd'], synergies: 3, meilleur: { force: 99, vitalite: 99, vitesse: 99 }, volants: ['Feu', 'Eau', 'Plante'] };
  sem.tous.forEach(x => assert.ok(P.objectifsDeLaSemaine(p, T1).tous.find(y => y.id === x.id).progres.fait, x.texte));
  const r = P.reclamer(p, 'contrat', T1);
  assert.strictEqual(r.recompense, 'incubateur');
  assert.ok(P.reclamer(r.profil, 'contrat', T1).erreur);
  assert.strictEqual(P.nbIncubateurs(r.profil, T1 + 3600e3), 4);
  assert.strictEqual(P.nbIncubateurs(r.profil, T1 + 25 * 3600e3), 3);
});

test('4e incubateur : utilisable pendant le bonus', () => {
  let { p, ids } = renforts(P.completer(H.nouveauProfil('priam', T0)), ['Mulotin', 'Rataupe', 'Lapinard', 'Taupinel', 'Mulotin', 'Rataupe', 'Lapinard', 'Taupinel', 'Mulotin', 'Rataupe']);
  p.incubateurBonus = T1 + 3600e3;
  for (let k = 0; k < 4; k++) { const r = P.lancer(p, ids[2 * k], ids[2 * k + 1], T1, X.graine('q' + k)); assert.ok(!r.erreur, 'œuf ' + k + ' ' + r.erreur); p = r.profil; }
  assert.ok(P.lancer(p, ids[8], ids[9], T1, X.graine('q5')).erreur);
  const e = P.eclore(p, 3, T1 + 2 * 3600e3);
  assert.ok(!e.erreur);
  assert.strictEqual(e.profil.incubateurs.length, 3); // bonus fini : le 4e disparaît une fois vidé
});

test('indices : les objectifs en ajoutent', () => {
  let p = P.completer(H.nouveauProfil('priam', T0)); p.indicesBonus = 2;
  assert.strictEqual(P.indices(p).length, 3);
});

test('une créature obtenue cette semaine compte pour les espèces et les records', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  const r = P.capturer(p, { id: 'z', biome: 'foret', code: C.FONDATRICES.find(f => f.nom === 'Cerfeuille').code }, JOUR, T1);
  assert.ok(r.nouvelleEspece);
  assert.strictEqual(r.profil.semaine.especes.length, 1);
  assert.ok(r.profil.semaine.meilleur.vitesse >= 80);
});

test('un parent ne se croise qu\'une fois mais reste dans la collection', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  p = P.lancer(p, 'c2', 'c3', T0, X.graine('u')).profil;
  assert.ok(p.creatures.find(c => c.id === 'c2').utilisee);
  assert.ok(P.lancer(p, 'c2', 'c1', T0, X.graine('u2')).erreur);
  assert.strictEqual(p.creatures.length, 3);
  assert.deepStrictEqual(P.disponibles(p).map(c => c.id), ['c1']);
  assert.deepStrictEqual(P.choisirEquipe(p, 'equipe', ['c2']).equipe, ['c2']); // toujours utilisable en combat
});

test('niveaux : 1 pour le sauvage, parent le plus élevé + 1 pour l\'enfant', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  assert.ok(p.creatures.every(c => c.niveau === 1));
  p = P.lancer(p, 'c2', 'c3', T0, X.graine('n1')).profil;
  let e = P.eclore(p, 0, T0 + 2 * 3600e3); p = e.profil;
  assert.strictEqual(e.creature.niveau, 2);
  p = P.lancer(p, e.creature.id, 'c1', T0, X.graine('n2')).profil; // niveau 2 avec niveau 1
  e = P.eclore(p, 0, T0 + 4 * 3600e3);
  assert.strictEqual(e.creature.niveau, 3);
});

test('une espèce nouvelle créée au labo entre au registre (pas les fondatrices)', () => {
  let p = P.completer(H.nouveauProfil('priam', T0)), trouve = null;
  for (let k = 0; k < 30 && !trouve; k++) {
    const r = renforts(p, ['Mulotin', 'Ronceline']); p = r.p;
    p = P.lancer(p, r.ids[0], r.ids[1], T0, X.graine('reg' + k)).profil;
    const e = P.eclore(p, 0, T0 + 2 * 3600e3); p = e.profil;
    if (e.nouvelleEspece && !P.estFondatrice(e.nouvelleEspece)) trouve = e.nouvelleEspece;
  }
  assert.ok(trouve && p.creees[trouve] && p.creees[trouve].niveau === 2);
  Object.keys(p.creees).forEach(k => assert.ok(!P.estFondatrice(k)));
});

test('combinaison impossible : Feu × Plante, sauf avec une Cendre fertile (consommée)', () => {
  let { p, ids } = renforts(P.completer(H.nouveauProfil('priam', T0)), ['Matouflet', 'Lapinard', 'Matouflet', 'Lapinard']);
  const r = P.lancer(p, ids[0], ids[1], T0, X.graine('fp'), { heure: 12, biome: null });
  assert.ok(r.erreur && /Cendre fertile/.test(r.erreur), r.erreur);
  p.objets.cendre = 1;
  const r2 = P.lancer(p, ids[0], ids[1], T0, X.graine('fp'), { heure: 12, biome: null });
  assert.ok(!r2.erreur); assert.strictEqual(r2.profil.objets.cendre, 0); assert.strictEqual(r2.compat.par, 'objet');
  assert.ok(P.lancer(r2.profil, ids[2], ids[3], T0, X.graine('fp'), { heure: 12 }).erreur);
});

test('combinaison impossible : ciel × abysses, seulement la nuit', () => {
  const p0 = P.completer(H.nouveauProfil('priam', T0));
  const volant = C.FONDATRICES.find(f => f.nom === 'Ramureau').code, plongeur = C.FONDATRICES.find(f => f.nom === 'Méduselle').code;
  assert.ok(!P.compatibilite(p0, volant, plongeur, { heure: 14 }).ok);
  assert.ok(P.compatibilite(p0, plongeur, volant, { heure: 23 }).ok);
  assert.strictEqual(P.compatibilite(p0, volant, plongeur, { heure: 3 }).par, 'moment');
});

test('combinaison impossible : fouisseur × nageur, seulement au bord de l\'eau', () => {
  const p0 = P.completer(H.nouveauProfil('priam', T0));
  const fouisseur = C.FONDATRICES.find(f => f.nom === 'Fouillerot').code, nageur = C.FONDATRICES.find(f => f.nom === 'Hydrocauda').code;
  assert.ok(!P.compatibilite(p0, fouisseur, nageur, { heure: 12, biome: 'foret' }).ok);
  assert.strictEqual(P.compatibilite(p0, fouisseur, nageur, { heure: 12, biome: 'eau' }).par, 'lieu');
});

test('le croisement de départ reste possible', () => {
  const p0 = P.completer(H.nouveauProfil('mathieu', T0));
  assert.ok(P.compatibilite(p0, p0.creatures[1].code, p0.creatures[2].code, { heure: 12 }).ok);
});

test('objets : environ une capture sur cinq en donne un', () => {
  let p = P.completer(H.nouveauProfil('marion', T0)), objets = 0;
  for (let k = 0; k < 500; k++) { const r = P.capturer(p, { id: 'o' + k, biome: 'parc', code: C.FONDATRICES[0].code }, '2026-12-20', T0); p = r.profil; if (r.objet) objets++; }
  assert.ok(objets > 60 && objets < 140, objets + ' objets');
  assert.strictEqual(Object.values(p.objets).reduce((a, b) => a + b, 0), objets);
});



test('rangs : l\'expérience des combats fait monter les créatures de l\'équipe', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  let montees = [];
  for (let k = 0; k < 2; k++) { const r = P.resultatCombat(p, true, '2026-12-2' + k, T0, false, ['c2']); p = r.profil; montees = montees.concat(r.montees); }
  assert.strictEqual(p.creatures.find(c => c.id === 'c2').xp, 16);
  assert.strictEqual(P.progression(p.creatures.find(c => c.id === 'c2')).nom, 'Aguerrie');
  assert.strictEqual(montees.length, 1);
  assert.ok(!p.creatures.find(c => c.id === 'c3').xp, 'hors de l\'équipe : rien');
  assert.strictEqual(P.rang(1000), 4); assert.strictEqual(P.progression({ xp: 1000 }).prochain, null);
});


test('gènes cachés : deux créatures sans ailes mais porteuses peuvent avoir un bébé ailé', () => {
  const X = require('../croisement.js');
  const sans = '4247230000815215556430685477'; // ailes 00
  let ailes = 0;
  for (let k = 0; k < 400; k++) { const r = X.croiser(sans, sans, X.graine('m' + k), { a: 21 }, { a: 21 }); if (+r.code.slice(8, 10) !== 0) ailes++; }
  assert.ok(ailes > 60 && ailes < 140, 'environ un quart ailés : ' + ailes);
  for (let k = 0; k < 100; k++) assert.strictEqual(+X.croiser(sans, sans, X.graine('p' + k)).code.slice(8, 10), 0, 'parents purs : jamais d\'ailes');
});
test('gènes cachés : la révélation à l\'éclosion', () => {
  let p = P.completer(H.nouveauProfil('priam', T0));
  p.creatures.find(c => c.id === 'c2').caches = { q: 0, a: 21, t: 3 };
  p.creatures.find(c => c.id === 'c3').caches = { q: 0, a: 21, t: 3 };
  p.creatures.find(c => c.id === 'c2').code = p.creatures.find(c => c.id === 'c2').code.slice(0, 8) + '00' + p.creatures.find(c => c.id === 'c2').code.slice(10);
  p.creatures.find(c => c.id === 'c3').code = p.creatures.find(c => c.id === 'c3').code.slice(0, 8) + '00' + p.creatures.find(c => c.id === 'c3').code.slice(10);
  let trouve = false;
  for (let k = 0; k < 40 && !trouve; k++) {
    const r = P.lancer(p, 'c2', 'c3', T0, X.graine('rv' + k));
    if (r.erreur) continue;
    const e = P.eclore(r.profil, 0, T0 + 3 * 3600e3);
    if (+e.creature.code.slice(8, 10) !== 0) { trouve = true; assert.ok(e.revelations.some(x => x.gene === 'ailes')); assert.ok(e.profil.creatures.find(c => c.id === 'c2').revele.a); }
  }
  assert.ok(trouve);
  assert.ok(P.genesCaches({ code: '4247230000815215556430685477', caches: { a: 21 } }).a.porteur);
});


test('ADN, boutique, outils, relâcher et niveau de généticien', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0));
  assert.strictEqual(P.niveauJoueur(p).niveau, 1);
  assert.ok(P.acheter(p, 'accelerateur').erreur, 'pas assez d\'ADN');
  p.adn = 500; p.adnTotal = 700;
  assert.strictEqual(P.niveauJoueur(p).titre, 'Éleveur');
  p = P.acheter(p, 'incubateur').profil; assert.strictEqual(p.adn, 200);
  assert.strictEqual(P.prixDe(p, { id: 'incubateur' }), 800);
  assert.ok(P.acheter(p, 'fixateur').erreur, 'niveau 5 nécessaire');
  p = P.acheter(p, 'accelerateur').profil;
  let r = P.lancer(p, 'c2', 'c3', T0, X.graine('eco'));
  assert.strictEqual(r.profil.incubateurs.length >= 3, true);
  r = P.accelerer(r.profil, 0, T0 + 1000); assert.ok(!r.erreur);
  const e = P.eclore(r.profil, 0, T0 + 1000); assert.ok(!e.erreur, 'éclos tout de suite');
  assert.ok(e.profil.adn > p.adn - 30, 'ADN gagné à l\'éclosion');
  // relâcher
  let q = P.completer(H.nouveauProfil('mathieu', T0));
  assert.ok(P.relacher(q, 'c1').erreur, 'garder au moins 3');
});
test('commandes d\'élevage : 3 par semaine, jamais remplies par une fondatrice, livrables', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0));
  const cmds = P.commandes(p, T0);
  assert.strictEqual(cmds.length, 3);
  const C = require('../contenu.js');
  cmds.forEach(c => { assert.ok(c.texte && c.recompense > 0); assert.ok(!C.FONDATRICES.some(f => P.remplit(f.code, c))); });
  assert.deepStrictEqual(cmds.map(c => c.id), P.commandes(p, T0 + 3600e3).map(c => c.id));
  const facile = P.commandes(P.completer(H.nouveauProfil('priam', T0)), T0);
  assert.ok(!facile[0].apt && facile[0].queue === undefined, 'plus simple pour Priam');
  assert.ok(P.livrer(p, cmds[0].id, T0).erreur);
});


test('légendaire de la semaine : un assaut par jour, récompense une fois vaincu', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0));
  const leg = P.legendaire(T0); assert.ok(leg.nom && leg.pv > 0);
  p = P.noterAssaut(p, '2026-12-20', 400, T0).profil;
  assert.ok(P.noterAssaut(p, '2026-12-20', 400, T0).erreur);
  assert.ok(P.recompenseLegendaire(p, 400, false, T0).erreur, 'pas encore vaincu');
  const r = P.recompenseLegendaire(p, 1400, true, T0); // seul : un tiers des points de vie
  assert.ok(!r.erreur); assert.strictEqual(r.creature.origine, 'legendaire');
  assert.ok(P.recompenseLegendaire(r.profil, 1400, true, T0).erreur, 'une seule fois');
});
test('projet familial : récompense quand le total est atteint', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0));
  const pr = P.projetFamille(T0);
  assert.ok(P.reclamerFamille(p, pr.cible - 1, T0).erreur);
  const r = P.reclamerFamille(p, pr.cible, T0); assert.strictEqual(r.gain, 100);
  assert.ok(P.reclamerFamille(r.profil, pr.cible, T0).erreur);
});
test('journal d\'équilibrage : cumule les gains et dépenses par jour', () => {
  const a = ({ joueur: 'mathieu', adn: 50, adnTotal: 50, totaux: { captures: 1, eclosions: 0 } });
  const b = Object.assign({}, a, { adn: 30, adnTotal: 70, totaux: Object.assign({}, a.totaux, { captures: 2 }) });
  const r = P.noterJournal(a, b, '2026-12-23');
  assert.deepStrictEqual(r.journal['2026-12-23'], { adnGagne: 20, adnDepense: 40, captures: 1 });
  assert.strictEqual(P.noterJournal(r, r, '2026-12-23'), r, 'rien de neuf, rien noté');
});
test('déblocage progressif : seulement pour Priam, selon le niveau', () => {
  const m = { joueur: 'mathieu', adnTotal: 0 }, pr = { joueur: 'priam', adnTotal: 0 };
  assert.ok(P.debloque(m, 'boutique') && P.debloque(m, 'genesCaches'));
  assert.ok(!P.debloque(pr, 'boutique') && !P.debloque(pr, 'commandes'));
  assert.ok(P.debloque({ joueur: 'priam', adnTotal: 120 }, 'boutique'));
  assert.deepStrictEqual(P.nouveautes(pr, 1, 3).map(d => d.id), ['boutique', 'commandes']);
  assert.strictEqual(P.prochainDeblocage(pr).id, 'boutique');
  assert.strictEqual(P.prochainDeblocage(m), null);
});
test('mythiques : la recette remplie à la bonne génération éveille la mythique, une seule fois', () => {
  const ailee = C.FONDATRICES.find(f => G.lire(f.code).element === 'Feu' && +f.code.slice(8, 10) !== 0).code;
  let p = P.completer(H.nouveauProfil('mathieu', T0));
  const ids = p.creatures.slice(0, 2).map(c => c.id);
  p.incubateurs[0] = { code: ailee, parents: ids, niveau: 3, fin: T0 };
  let r = P.eclore(p, 0, T0 + 1);
  assert.ok(!r.mythique, 'génération trop basse');
  assert.strictEqual(P.progresMythiques(r.profil).find(m => m.id === 'phenixia').meilleur, 3);
  p = r.profil; p.incubateurs[0] = { code: ailee, parents: ids, niveau: 4, fin: T0 };
  r = P.eclore(p, 0, T0 + 2);
  assert.strictEqual(r.mythique.id, 'phenixia');
  assert.strictEqual(r.creature.code, C.MYTHIQUES[0].code);
  assert.ok(!r.profil.creees[G.lire(C.MYTHIQUES[0].code).espece.cle], 'une mythique ne va pas dans la nature');
  p = r.profil; p.incubateurs[0] = { code: ailee, parents: ids, niveau: 6, fin: T0 };
  assert.ok(!P.eclore(p, 0, T0 + 3).mythique, 'une seule fois');
});
test('collection de la saison : espèces découvertes et médaille', () => {
  const col = P.collections({ collection: { 1: new Array(26).fill('x'), 2: ['a'] } });
  assert.strictEqual(col[0].saison, 2);
  assert.strictEqual(col[1].medaille.nom, 'argent');
  assert.strictEqual(col[1].suivante.nom, 'or');
  assert.strictEqual(col[0].medaille, null);
});
test('croiser une créature déjà croisée : refus qui dit laquelle', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  p = P.lancer(p, 'c1', 'c2', T0, X.graine('y')).profil;
  const r = P.lancer(p, 'c1', 'c3', T0, X.graine('z'));
  assert.ok(r.erreur);
  assert.deepStrictEqual(r.dejaCroisees, ['c1']);
});
test('équipes proposées : les plus fortes, équilibrée, à faire progresser', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  C.FONDATRICES.slice(0, 20).forEach((f, i) => p.creatures.push({ id: 'c' + (10 + i), code: X.individu(f, X.graine('x' + i)), origine: 'capture', parents: null, ne: T0, niveau: 1, xp: i * 9 }));
  const props = P.equipesProposees(p), B = require('../combat.js');
  assert.ok(props.length >= 2);
  const fortes = props.find(e => e.id === 'fortes');
  const pu = id => { const c = p.creatures.find(x => x.id === id); return B.puissance(c.code, P.rang(c.xp)); };
  const min = Math.min.apply(null, fortes.ids.map(pu));
  p.creatures.filter(c => fortes.ids.indexOf(c.id) < 0).forEach(c => assert.ok(pu(c.id) <= min, 'aucune créature hors équipe n\'est plus forte'));
  const eq = props.find(e => e.id === 'equilibree');
  if (eq) assert.ok(new Set(eq.ids.map(id => B.stats(p.creatures.find(c => c.id === id).code).element)).size >= Math.min(3, new Set(p.creatures.map(c => B.stats(c.code).element)).size));
  props.forEach(e => assert.strictEqual(new Set(e.ids).size, e.ids.length));
});
test('arène : étages, récompenses, défaites limitées, remise à zéro le lundi', () => {
  const lundi = Date.UTC(2026, 11, 21, 10), jeudi = Date.UTC(2026, 11, 24, 10);
  let p = P.completer(H.nouveauProfil('mathieu', lundi, X.graine('a')));
  assert.strictEqual(P.etatArene(p, jeudi).etage, 1);
  assert.deepStrictEqual(P.adversairesArene(3, jeudi).codes, P.adversairesArene(3, jeudi).codes, 'mêmes adversaires pour tous la même semaine');
  assert.ok(P.adversairesArene(5, jeudi).estBoss && P.adversairesArene(20, jeudi).estBoss && !P.adversairesArene(4, jeudi).estBoss);
  for (let et = 1; et <= 5; et++) { const r = P.resultatArene(p, true, et, jeudi); assert.ok(!r.erreur, r.erreur); p = r.profil; }
  assert.strictEqual(P.etatArene(p, jeudi).etage, 6);
  assert.strictEqual(p.outils.baie, 2, 'récompense de l\'étage 5');
  assert.ok(P.resultatArene(p, true, 3, jeudi).erreur, 'pas d\'étage déjà passé');
  for (let i = 0; i < 3; i++) p = P.resultatArene(p, false, 6, jeudi).profil;
  assert.strictEqual(P.etatArene(p, jeudi).reste, 0);
  assert.strictEqual(P.etatArene(p, jeudi + 864e5).reste, 3, 'nouvelles tentatives le lendemain');
  assert.strictEqual(P.etatArene(p, Date.UTC(2026, 11, 28, 10)).etage, 1, 'remise à zéro le lundi suivant');
});
test('suggestions de croisements : paires possibles, évaluation, un parent par suggestion', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  C.FONDATRICES.slice(0, 14).forEach((f, i) => p.creatures.push({ id: 'c' + (10 + i), code: X.individu(f, X.graine('x' + i)), origine: 'capture', parents: null, ne: T0, niveau: 1 + (i % 5) }));
  p = P.completer(p);
  const ctx = { heure: 12, commandes: P.commandes(p, T0) };
  const paires = P.pairesPossibles(p, ctx);
  assert.ok(paires.length > 20);
  paires.forEach(([a, b]) => assert.ok(P.compatibilite(p, a.code, b.code, ctx).ok));
  const evals = paires.map(([a, b]) => P.evaluerPaire(p, a, b, 30, ctx));
  evals.forEach(e => { assert.ok(e.nouvelle >= 0 && e.nouvelle <= 1); assert.ok(e.puissance > 0); });
  const s = P.classerSuggestions(evals, ctx), vus = [];
  s.forEach(x => { assert.ok(vus.indexOf(x.e.a) < 0 && vus.indexOf(x.e.b) < 0, 'parent réutilisé'); vus.push(x.e.a, x.e.b); });
  assert.ok(s.some(x => x.type === 'nouvelle'));
  // Une espèce déjà connue ne compte pas comme nouvelle
  const e = evals[0], q = Object.assign({}, p, { especes: p.especes.concat(Object.keys(e.nouvelles)) });
  const [a, b] = paires.find(pa => pa[0].id === e.a && pa[1].id === e.b);
  assert.ok(P.evaluerPaire(q, a, b, 30, ctx).nouvelle <= e.nouvelle);
});
test('doublons : on garde les 2 plus puissants et les créatures protégées', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  const f = C.FONDATRICES.find(x => (x.rarete || 1) === 1);
  for (let i = 0; i < 6; i++) p.creatures.push({ id: 'd' + i, code: X.individu(f, X.graine('d' + i)), origine: 'capture', parents: null, ne: T0, niveau: 1, chroma: i === 5, xp: i === 4 ? 60 : 0 });
  p = P.completer(p); p.equipe = ['d3'];
  const d = P.doublons(p), ids = d.map(x => x.id);
  ['d3', 'd4', 'd5'].forEach(id => assert.ok(ids.indexOf(id) < 0, id + ' est protégée'));
  assert.ok(d.every(x => x.coche), 'espèce commune cochée');
  const r = P.relacherPlusieurs(p, ids);
  assert.strictEqual(r.n, ids.length);
  assert.ok(r.profil.creatures.filter(c => G.lire(c.code).espece.cle === G.lire(f.code).espece.cle).length >= 2);
  assert.strictEqual(P.doublons(r.profil).length, 0);
});
test('astuce séquenceur : seulement pour une créature utile pas encore séquencée', () => {
  let p = P.completer(H.nouveauProfil('mathieu', T0, X.graine('a')));
  const feu = C.FONDATRICES.find(x => G.lire(x.code).element === 'Feu');
  p.creatures.push({ id: 'f1', code: X.individu(feu, X.graine('q')), parents: null, ne: T0, niveau: 1 });
  p = P.completer(p);
  const c = p.creatures.find(x => x.id === 'f1');
  assert.strictEqual(P.interetSequencage(p, c, T0).raison, 'mythique');
  assert.strictEqual(P.interetSequencage(p, Object.assign({}, c, { revele: { q: true, a: true, t: true } }), T0), null);
  assert.strictEqual(P.interetSequencage(p, Object.assign({}, c, { utilisee: true }), T0), null);
});
console.log(n + ' tests réussis');
