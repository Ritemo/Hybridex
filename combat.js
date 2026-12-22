/* Hybridex : moteur de combat au tour par tour, 3 contre 3 (ticket #10), sans écran.
   Les statistiques viennent du génome ; triangle Feu > Plante > Eau > Feu ; ordre de jeu selon la vitesse ;
   esquive en vol ; bonus du carnivore contre l'herbivore ; effets des synergies.
   Utilisable dans le navigateur (window.Combat) et dans Node (tests). */
(function (racine) {
  'use strict';
  const enNode = typeof module !== 'undefined' && module.exports;
  const G = () => enNode ? require('./genetique.js') : racine.Genetique;
  const C = () => enNode ? require('./contenu.js') : racine.Contenu;
  const X = () => enNode ? require('./croisement.js') : racine.Croisement;

  const BAT = { Feu: 'Plante', Plante: 'Eau', Eau: 'Feu' };
  const VOLANTS = ['vol', 'plané', 'lévitation'];

  // ---------- Statistiques de combat ----------
  function stats(code) {
    const f = G().lire(code), a = f.aptitudes, m = (f.maladies || []).map(x => x.id), mal = id => m.indexOf(id) >= 0;
    // Maladies génétiques : des effets mêlés, jamais seulement négatifs
    let pv = 60 + a.vitalite + Math.round(a.taille / 3), attaque = 12 + a.force * 0.35, vitesse = a.vitesse;
    if (mal('trisomie-m')) attaque *= 1.05;
    if (mal('trisomie-e')) { vitesse += 10; attaque *= 0.95; }
    if (mal('trisomie-a')) { pv = Math.round(pv * 1.15); vitesse -= 10; }
    // Synergies de la version 2.0 : bonus chiffrés, ou effet d'une autre synergie (« comme »)
    const defs = f.traits.map(id => (C().SYNERGIES || []).find(s => s.id === id)).filter(Boolean);
    defs.forEach(s => {
      if (!s.bonus) return;
      if (s.bonus.pv) pv = Math.round(pv * s.bonus.pv);
      if (s.bonus.attaque) attaque *= s.bonus.attaque;
      if (s.bonus.vitesse) vitesse += s.bonus.vitesse;
    });
    const traits = f.traits.concat(defs.filter(s => s.comme).map(s => s.comme));
    return {
      pv, attaque, vitesse,
      maladies: m,
      element: f.element,
      volant: VOLANTS.indexOf(f.locomotion.exprime) >= 0,
      regime: f.regime,
      petite: a.taille < 20,
      traits
    };
  }
  const a = (c, t) => c.traits.indexOf(t) >= 0;

  function combattant(code, camp, k, nom, nuit, rang) {
    const s = stats(code);
    if (rang) { s.pv = Math.round(s.pv * (1 + 0.04 * rang)); s.attaque *= 1 + 0.04 * rang; s.rang = rang; } // +4 % par rang
    if (!nuit && s.maladies.indexOf('albinisme') >= 0) s.pv = Math.round(s.pv * 0.9); // fragile au soleil
    return Object.assign(s, { code, camp, k, nom: nom || G().lire(code).espece.nom, max: s.pv, poison: 0, etourdi: false, controleUtilise: false, criUtilise: false, ralenti: 0 });
  }

  function creer(codesA, codesB, options) {
    options = options || {};
    const nomsA = options.nomsA || [], nomsB = options.nomsB || [], rangsA = options.rangsA || [], rangsB = options.rangsB || [];
    const e = {
      nuit: !!options.nuit,
      rand: options.rand || Math.random,
      equipes: [codesA.map((c, k) => combattant(c, 0, k, nomsA[k], options.nuit, rangsA[k])), codesB.map((c, k) => combattant(c, 1, k, nomsB[k], options.nuit, rangsB[k]))],
      file: [], tour: 0, journal: [], fini: false, gagnant: null
    };
    // Légendaire : énormément de points de vie et une attaque renforcée
    if (options.boss) e.equipes[1].forEach(c => {
      c.pv = c.max = Math.round(c.pv * options.boss.pv); c.attaque *= options.boss.attaque;
      c.traits = c.traits.filter(t => ['dormeur', 'heliophile', 'symbiose'].indexOf(t) < 0); // pas de soins pour un légendaire
    });
    return e;
  }

  const vivants = (e, camp) => e.equipes[camp].filter(c => c.pv > 0);
  function vitesseDe(e, c) {
    let v = c.vitesse - c.ralenti;
    if (a(c, 'eclair')) v += 15;
    if (a(c, 'chasseur') && e.nuit) v += 100; // joue en premier la nuit
    return v;
  }
  // Prépare un nouveau round : tous les vivants, du plus rapide au plus lent
  function nouveauRound(e) {
    e.tour++;
    e.file = e.equipes[0].concat(e.equipes[1]).filter(c => c.pv > 0)
      .sort((x, y) => vitesseDe(e, y) - vitesseDe(e, x) || x.camp - y.camp || x.k - y.k);
  }

  // Qui doit jouer maintenant (règle les effets de début de tour : poison, soins, étourdissement)
  function actif(e) {
    if (e.fini) return null;
    for (let garde = 0; garde < 50; garde++) {
      if (!e.file.length) nouveauRound(e);
      const c = e.file[0];
      if (c.pv <= 0) { e.file.shift(); continue; }
      if (!c.debutFait) {
        c.debutFait = true;
        if (c.poison > 0) { const d = Math.max(1, Math.round(c.max * 0.06)); c.pv = Math.max(0, c.pv - d); c.poison--; e.journal.push({ type: 'poison', qui: c, degats: d }); if (finir(e)) return null; if (c.pv <= 0) { e.file.shift(); continue; } }
        let soin = 0;
        if (a(c, 'dormeur')) soin += 0.05;
        if (a(c, 'heliophile') && !e.nuit) soin += 0.08;
        if (soin) { const s = Math.round(c.max * soin); c.pv = Math.min(c.max, c.pv + s); e.journal.push({ type: 'soin', qui: c, soin: s }); }
        if (a(c, 'symbiose')) {
          const allie = vivants(e, c.camp).filter(x => x !== c).sort((x, y) => x.pv / x.max - y.pv / y.max)[0];
          if (allie) { const s = Math.round(allie.max * 0.08); allie.pv = Math.min(allie.max, allie.pv + s); e.journal.push({ type: 'soin', qui: allie, soin: s }); }
        }
        if (c.etourdi) { c.etourdi = false; e.journal.push({ type: 'etourdi', qui: c }); passer(e); continue; }
      }
      return c;
    }
    return null;
  }
  function passer(e) { const c = e.file.shift(); if (c) c.debutFait = false; }

  function multiplicateur(att, def) {
    let m = 1;
    if (BAT[att.element] === def.element) m *= 1.5;
    else if (BAT[def.element] === att.element) m *= 0.67;
    if (att.regime === 'carnivore' && def.regime === 'herbivore') m *= 1.1;
    if (a(def, 'carapace') || a(def, 'cuirasse')) m *= 0.8;
    return m;
  }
  function esquive(e, att, def) {
    let p = 0.05;
    if (def.volant && !att.volant) p += 0.25;
    if (a(def, 'bond')) p += 0.2;
    if (a(def, 'camouflage')) p += 0.15;
    if (def.petite) p += 0.1;
    if (a(def, 'luminescence') && e.nuit) p += 0.2;
    if (e.nuit && def.maladies.indexOf('albinisme') >= 0) p += 0.1;
    if (e.nuit && def.maladies.indexOf('melanisme') >= 0) p += 0.15;
    return Math.min(p, 0.6);
  }

  function frapper(e, att, def, part) {
    if (e.rand() < esquive(e, att, def)) { e.journal.push({ type: 'esquive', qui: att, cible: def }); return; }
    const d = Math.max(1, Math.round(att.attaque * multiplicateur(att, def) * (0.85 + e.rand() * 0.3) * (part || 1)));
    def.pv = Math.max(0, def.pv - d);
    e.journal.push({ type: 'coup', qui: att, cible: def, degats: d, efficace: BAT[att.element] === def.element, peuEfficace: BAT[def.element] === att.element });
    if (a(def, 'epines') && att.pv > 0) { const r = Math.max(1, Math.round(d * 0.15)); att.pv = Math.max(0, att.pv - r); e.journal.push({ type: 'epines', qui: def, cible: att, degats: r }); }
    if (def.pv <= 0) { e.journal.push({ type: 'ko', qui: def }); return; }
    if (a(att, 'venin')) def.poison = 3;
    if (a(att, 'jet')) def.ralenti = 20;
    if (a(att, 'cri') && !att.criUtilise) { att.criUtilise = true; def.attaque *= 0.8; e.journal.push({ type: 'cri', qui: att, cible: def }); }
    if ((a(att, 'toile') || a(att, 'givre')) && !att.controleUtilise && e.rand() < 0.3) { att.controleUtilise = true; def.etourdi = true; e.journal.push({ type: 'immobilise', qui: att, cible: def }); }
  }

  // L'attaquant actif attaque la cible k de l'autre camp. Le souffle de feu touche toute l'équipe à 60 %.
  function attaquer(e, k) {
    const att = actif(e); if (!att) return false;
    const adverses = e.equipes[1 - att.camp];
    let cible = adverses[k];
    if (!cible || cible.pv <= 0) cible = vivants(e, 1 - att.camp)[0];
    if (!cible) return false;
    if (a(att, 'souffle')) vivants(e, 1 - att.camp).forEach(c => frapper(e, att, c, 0.6));
    else frapper(e, att, cible);
    passer(e);
    finir(e);
    return true;
  }

  // Choix de l'ordinateur : un adversaire qu'il bat, sinon le plus affaibli
  function choixIa(e) {
    const att = actif(e); if (!att) return 0;
    const cibles = e.equipes[1 - att.camp].map((c, k) => ({ c, k })).filter(x => x.c.pv > 0);
    cibles.sort((x, y) => (multiplicateur(att, y.c) - multiplicateur(att, x.c)) || (x.c.pv - y.c.pv));
    return cibles[0].k;
  }

  function finir(e) {
    if (e.fini) return true;
    const v0 = vivants(e, 0).length, v1 = vivants(e, 1).length;
    if (!v0 || !v1) { e.fini = true; e.gagnant = v0 ? 0 : 1; e.journal.push({ type: 'fin', gagnant: e.gagnant }); }
    return e.fini;
  }

  // Combat entièrement joué par l'ordinateur des deux côtés (tests, équilibrage)
  function simuler(codesA, codesB, options) {
    const e = creer(codesA, codesB, options);
    for (let i = 0; i < 500 && !e.fini; i++) { if (!actif(e)) break; attaquer(e, choixIa(e)); }
    return e;
  }

  // Assaut contre le légendaire de la semaine : combat automatique, renvoie les dégâts infligés
  function assaut(codesA, codeLegendaire, options) {
    const o = Object.assign({}, options || {}, { boss: { pv: 12, attaque: 1.4 } });
    const e = simuler(codesA, [codeLegendaire], o), b = e.equipes[1][0];
    return { degats: b.max - Math.max(0, b.pv), vaincu: b.pv <= 0, journal: e.journal };
  }

  // Adversaires du combat du jour : 3 créatures sauvages, au niveau de l'équipe du joueur
  function adversairesDuJour(jour, joueur, codesEquipe) {
    const rand = X().graine('combat:' + jour + ':' + joueur);
    const f = C().FONDATRICES.filter(x => x.rarete < 3);
    const moy = i => Math.round(codesEquipe.reduce((s, c) => s + (+c.slice(i, i + 2)), 0) / Math.max(1, codesEquipe.length));
    return [0, 1, 2].map(() => {
      let code = X().individu(f[Math.floor(rand() * f.length)], rand);
      [22, 24, 26].forEach(i => { // force, vitalité, vitesse proches de celles du joueur
        const v = Math.max(0, Math.min(99, moy(i) + Math.round((rand() - 0.5) * 14) - 7)); // un peu en dessous : le combat du jour se gagne 2 fois sur 3
        code = code.slice(0, i) + String(v).padStart(2, '0') + code.slice(i + 2);
      });
      return code;
    });
  }

  const api = { stats, creer, actif, attaquer, choixIa, simuler, assaut, adversairesDuJour, multiplicateur };
  if (enNode) module.exports = api;
  else racine.Combat = api;
})(typeof self !== 'undefined' ? self : this);
