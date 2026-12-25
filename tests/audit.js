/* Audit du labo et de la boutique, appelé comme le fait l'appli (sans source de hasard fournie) : node tests/audit.js */
const assert = require('assert');
const P = require('../partie.js'), H = require('../core.js'), X = require('../croisement.js'), C = require('../contenu.js'), G = require('../genetique.js');
let n = 0;
function test(nom, f) { f(); n++; console.log('ok  ' + nom); }
const T0 = Date.UTC(2026, 11, 24, 9);
const ids = p => p.creatures.map(c => c.id);
const uniques = p => assert.strictEqual(new Set(ids(p)).size, p.creatures.length, 'identifiants en double : ' + ids(p).join(','));

// Partie de départ riche : de l'ADN, tous les outils et objets, toutes les fondatrices
function partieRiche() {
  let p = P.completer(H.nouveauProfil('marion', T0, X.graine('audit')));
  p.adn = 100000; p.adnTotal = 100000;
  C.FONDATRICES.forEach((f, i) => p.creatures.push({ id: 'c' + (100 + i), code: X.individu(f, X.graine('f' + i)), origine: 'capture', parents: null, ne: T0, surnom: '', niveau: 1 }));
  p.outils = { accelerateur: 3, sequenceur: 3, serum: 3, fixateur: 3 };
  p.objets = { cendre: 3, potion: 3 };
  return P.completer(p);
}
// Deux créatures dont le croisement exige un objet (cendre fertile, potion…)
function paireAvecObjet(p, objet) {
  const libres = p.creatures.filter(c => !c.utilisee);
  const vide = Object.assign({}, p, { objets: {} });
  for (const a of libres) for (const b of libres) {
    if (a === b) continue;
    const c = P.compatibilite(vide, a.code, b.code, { heure: 12, biome: null });
    if (!c.ok && c.regle && c.regle.sauf.objet === objet) return [a.id, b.id];
  }
  return null;
}

test('croisement simple, sans hasard fourni', () => {
  const p = partieRiche(), [a, b] = p.creatures.filter(c => !c.utilisee).slice(0, 2).map(c => c.id);
  const r = P.lancer(p, a, b, T0, undefined, { heure: 12, biome: null });
  assert.ok(!r.erreur, r.erreur); uniques(r.profil);
});
test('croisement avec sérum (plantait avant la 3.2.3)', () => {
  const p = partieRiche(), [a, b] = p.creatures.filter(c => !c.utilisee).slice(0, 2).map(c => c.id);
  const r = P.lancer(p, a, b, T0, undefined, { heure: 12, biome: null, serum: true });
  assert.ok(!r.erreur, r.erreur);
  assert.ok(r.profil.incubateurs[r.incubateur].mutation, 'mutation assurée');
  assert.ok([2, 3].indexOf(r.profil.outils.serum) >= 0, 'sérum dépensé, sauf si une mutation naturelle a eu lieu');
});
test('croisement avec fixateur, et avec sérum + fixateur', () => {
  const p = partieRiche(), [a, b] = p.creatures.filter(c => !c.utilisee).slice(0, 2).map(c => c.id);
  const r = P.lancer(p, a, b, T0, undefined, { heure: 12, biome: null, fixer: { gene: X.NOMS[2], parent: 'B' } });
  assert.ok(!r.erreur, r.erreur); assert.strictEqual(r.profil.outils.fixateur, 2);
  const r2 = P.lancer(r.profil, ...r.profil.creatures.filter(c => !c.utilisee).slice(0, 2).map(c => c.id), T0, undefined, { heure: 12, biome: null, serum: true, fixer: { gene: X.NOMS[0], parent: 'A' } });
  assert.ok(!r2.erreur, r2.erreur);
});
['cendre', 'potion'].forEach(objet => test('croisement débloqué par l\'objet « ' + objet + ' », avec et sans sérum', () => {
  const p = partieRiche(), paire = paireAvecObjet(p, objet);
  if (!paire) { console.log('    (aucune règle n\'utilise cet objet)'); return; }
  const r = P.lancer(p, paire[0], paire[1], T0, undefined, { heure: 12, biome: null });
  assert.ok(!r.erreur, r.erreur); assert.strictEqual(r.profil.objets[objet], 2, 'objet utilisé');
  const p2 = partieRiche(), paire2 = paireAvecObjet(p2, objet);
  const r2 = P.lancer(p2, paire2[0], paire2[1], T0, undefined, { heure: 12, biome: null, serum: true });
  assert.ok(!r2.erreur, r2.erreur);
  const sans = Object.assign({}, partieRiche(), { objets: {} });
  assert.ok(P.lancer(sans, paire[0], paire[1], T0, undefined, { heure: 12, biome: null }).erreur, 'refusé sans l\'objet');
}));
test('boutique : chaque article s\'achète', () => {
  let p = partieRiche();
  C.BOUTIQUE.forEach(art => { const r = P.acheter(p, art.id); assert.ok(!r.erreur, art.id + ' : ' + r.erreur); p = r.profil; });
});
test('accélérateur puis éclosion, séquenceur', () => {
  let p = partieRiche();
  const [a, b] = p.creatures.filter(c => !c.utilisee).slice(0, 2).map(c => c.id);
  p = P.lancer(p, a, b, T0, undefined, {}).profil;
  const k = p.incubateurs.findIndex(x => x);
  p = P.accelerer(p, k, T0 + 1000).profil;
  const e = P.eclore(p, k, T0 + 1000); assert.ok(!e.erreur, e.erreur); uniques(e.profil);
  const s = P.sequencer(e.profil, e.creature.id); assert.ok(!s.erreur, s.erreur);
  assert.ok(P.lancer(s.profil, e.creature.id, s.profil.creatures.find(c => !c.utilisee && c.id !== e.creature.id).id, T0 + 2000, undefined, {}).profil, 'le bébé se croise');
});
test('récompense du légendaire : la créature n\'est ajoutée qu\'une fois', () => {
  let p = partieRiche();
  const leg = P.legendaire(T0);
  p = P.noterAssaut(p, '2026-12-24', 5000, T0).profil;
  const r = P.recompenseLegendaire(p, 5000, true, T0);
  assert.ok(!r.erreur, r.erreur); uniques(r.profil);
  assert.ok(leg);
});
test('réparation des anciennes parties : doublons fusionnés ou renumérotés', () => {
  const p = partieRiche(), x = p.creatures[5];
  const q = JSON.parse(JSON.stringify(p));
  q.creatures.push(Object.assign({}, x, { utilisee: true }));                        // copie exacte (ancien bug du légendaire)
  q.creatures.push(Object.assign({}, p.creatures[6], { code: p.creatures[7].code, ne: T0 + 5 })); // même numéro, autre créature
  const r = P.completer(q);
  uniques(r);
  assert.strictEqual(r.creatures.length, p.creatures.length + 1);
  assert.ok(r.creatures.find(c => c.id === x.id).utilisee, 'la copie croisée garde l\'état croisé');
  const libres = r.creatures.filter(c => !c.utilisee).map(c => c.id);
  libres.forEach(id => assert.ok(!P.completer(r).creatures.find(c => c.id === id).utilisee, 'chaque créature du labo se sélectionne'));
});
test('partie au hasard : 3 000 actions comme dans l\'appli, sans plantage ni doublon', () => {
  let p = partieRiche(), t = T0; const r = X.graine('jeu');
  for (let i = 0; i < 3000; i++) {
    t += 20 * 60e3;
    const k = Math.floor(r() * 7), libres = p.creatures.filter(c => !c.utilisee);
    let res = null;
    if (k === 0 && libres.length > 1) { const a = libres[Math.floor(r() * libres.length)], b = libres[Math.floor(r() * libres.length)]; if (a !== b) res = P.lancer(p, a.id, b.id, t, undefined, { heure: 12, biome: null, serum: r() < 0.2, fixer: r() < 0.1 ? { gene: X.NOMS[1], parent: 'A' } : null }); }
    if (k === 1) p.incubateurs.forEach((o, j) => { if (o && !res) res = P.eclore(p, j, t + 3 * 3600e3); });
    if (k === 2) res = P.acheter(p, C.BOUTIQUE[Math.floor(r() * C.BOUTIQUE.length)].id);
    if (k === 3 && p.creatures.length > 8) res = P.relacher(p, p.creatures[Math.floor(r() * p.creatures.length)].id);
    if (k === 4) { const f = C.FONDATRICES[Math.floor(r() * C.FONDATRICES.length)]; res = P.capturer(p, { id: 'w' + i, code: X.individu(f, r), biome: 'parc', rarete: 1 }, '2026-12-24', t); }
    if (k === 5) { const j = p.incubateurs.findIndex(x => x); if (j >= 0) res = P.accelerer(p, j, t); }
    if (k === 6 && libres.length) res = P.sequencer(p, libres[0].id);
    if (res && res.profil) p = JSON.parse(JSON.stringify(res.profil));
    uniques(p);
  }
});
test('prêt reçu en triple (bouton touché trois fois) : un seul dans le labo', () => {
  let p = partieRiche(); const code = p.creatures[4].code;
  ['p1', 'p2', 'p3'].forEach(id => { p = P.recevoirPret(p, { id, code, de: 'marion', surnom: '' }); });
  assert.strictEqual(p.prets.length, 1);
  const q = JSON.parse(JSON.stringify(p)); q.prets.push({ id: 'p9', code, de: 'marion' }, { id: 'p8', code, de: 'marion' });
  assert.strictEqual(P.completer(q).prets.length, 1, 'les anciens doublons sont nettoyés');
  assert.strictEqual(P.recevoirPret(p, { id: 'p4', code: p.creatures[5].code, de: 'marion' }).prets.length, 2, 'un autre génome passe');
});
test('4e incubateur : bonus, incubateur acheté, bonus expiré', () => {
  let p = partieRiche();
  const libres = () => p.creatures.filter(c => !c.utilisee).map(c => c.id);
  const remplir = (n, t) => { for (let i = 0; i < n; i++) { const [a, b] = libres(); const r = P.lancer(p, a, b, t, undefined, {}); if (r.erreur) return r.erreur; p = r.profil; } return null; };
  p.incubateurBonus = T0 + 3600e3;                          // bonus actif : 4 places
  assert.strictEqual(remplir(4, T0), null, 'le 4e incubateur bonus sert');
  assert.ok(remplir(1, T0), 'pas de 5e');
  p = partieRiche(); p.outils.incubateur = 1;              // incubateur acheté : 4 places, pour toujours
  assert.strictEqual(remplir(4, T0 + 9e9), null, 'l\'incubateur acheté sert');
  p = partieRiche(); p.outils.incubateur = 1; p.incubateurBonus = T0 + 3600e3; // les deux : 5 places
  assert.strictEqual(remplir(5, T0), null, 'acheté + bonus = 5');
});
test('un prêt déjà reçu puis utilisé ne revient pas', () => {
  let p = partieRiche(); const code = p.creatures[4].code;
  p = P.recevoirPret(p, { id: 'px', code, de: 'marion' }); delete p.nouveauPret;
  const [a] = p.creatures.filter(c => !c.utilisee).map(c => c.id);
  p = P.lancer(p, a, 'pret:px', T0, undefined, {}).profil || p;
  p.prets = []; // utilisé
  const q = P.recevoirPret(p, { id: 'px', code, de: 'marion' });
  assert.strictEqual(q.prets.length, 0); assert.strictEqual(q.nouveauPret, false);
});
console.log(n + ' tests réussis');
