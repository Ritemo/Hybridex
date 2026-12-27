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
  // Puissance d'une créature (pour comparer et proposer une équipe) : PV, attaque, vitesse et rang
  function puissance(code, rang) {
    const s = stats(code);
    return Math.round(Math.sqrt(s.pv * s.attaque) * (1 + s.vitesse / 300) * (1 + 0.04 * (rang || 0)));
  }
  function stats(code) {
    const f = G().lire(code), a = f.aptitudes, m = (f.maladies || []).map(x => x.id), mal = id => m.indexOf(id) >= 0;
    // Maladies génétiques : des effets mêlés, jamais seulement négatifs
    let pv = 60 + a.vitalite + Math.round(a.taille / 3), attaque = 12 + a.force * 0.35, vitesse = a.vitesse;
    if (mal('trisomie-m')) attaque *= 1.05;
    if (mal('trisomie-e')) { vitesse += 10; attaque *= 0.95; }
    if (mal('trisomie-a')) { pv = Math.round(pv * 1.15); vitesse -= 10; }
    if (mal('insomnie')) vitesse += 10;
    if (mal('allergie')) attaque *= 1.08;
    if (mal('nanisme')) { vitesse += 10; pv = Math.round(pv * 0.9); }
    if (mal('fragilite')) { attaque *= 1.1; pv = Math.round(pv * 0.85); }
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
      grande: a.taille >= 60,
      traits
    };
  }
  const a = (c, t) => c.traits.indexOf(t) >= 0;

  // ---------- Attaques (version 3.1) ----------
  // Chaque créature a 3 attaques : la frappe, une attaque de son élément (recharge), et une troisième tirée de ses gènes.
  // Version 3.4 : chaque attaque d'élément peut infliger un statut (brûlure, gel, poison, étourdissement)
  const SIGNATURES = {
    Feu: { id: 'flamme', nom: 'Flammèche', puissance: 1.45, recharge: 2, statut: { brulure: 0.3 }, texte: 'Gros dégâts, peut brûler' },
    Eau: { id: 'trombe', nom: 'Trombe', puissance: 1.35, recharge: 2, ralentit: 20, statut: { gel: 0.25 }, texte: 'Ralentit, peut geler' },
    Plante: { id: 'liane', nom: 'Fouet-liane', puissance: 1.3, recharge: 2, draine: 0.4, statut: { poison: 0.25 }, texte: 'Récupère des PV, peut empoisonner' },
    Neutre: { id: 'charge', nom: 'Charge', puissance: 1.55, recharge: 2, statut: { etourdi: 0.2 }, texte: 'Très gros dégâts, peut étourdir' }
  };
  // Attaque ultime, apprise au rang Experte (rang 2)
  const ULTIMES = {
    Feu: { id: 'fournaise', nom: 'Fournaise', puissance: 0.75, recharge: 4, zone: true, statut: { brulure: 0.2 }, texte: 'Touche toute l\'équipe adverse, peut brûler' },
    Eau: { id: 'maree', nom: 'Raz-de-marée', puissance: 0.7, recharge: 4, zone: true, ralentit: 15, texte: 'Touche toute l\'équipe adverse et la ralentit' },
    Plante: { id: 'floraison', nom: 'Floraison', recharge: 4, cible: 'equipe', texte: 'Soigne toute l\'équipe (20 %) et la guérit' },
    Neutre: { id: 'frenesie', nom: 'Frénésie', puissance: 2.1, recharge: 4, texte: 'Une attaque dévastatrice' }
  };
  const RANG_ULTIME = 2;
  // Objets utilisables en combat (2 au plus par combat) ; utiliser un objet prend le tour de la créature
  const OBJETS_COMBAT = {
    baie: { id: 'baie', nom: 'Baie de soin', emoji: '🍓', texte: 'Rend 40 % des PV à un allié' },
    elixir: { id: 'elixir', nom: 'Élixir', emoji: '🧪', texte: 'Guérit les statuts d\'un allié et rend 15 % des PV' }
  };
  const MAX_OBJETS = 2;
  const FRAPPE = { id: 'frappe', nom: 'Frappe', puissance: 1, recharge: 0, texte: 'Attaque simple, toujours prête' };
  const SPECIALES = {
    pique: { id: 'pique', nom: 'Piqué', puissance: 1.2, recharge: 1, sansEsquive: true, texte: 'Ne peut pas être esquivé' },
    soin: { id: 'soin', nom: 'Soin', recharge: 3, cible: 'allie', texte: 'Rend 25 % des PV à un allié' },
    garde: { id: 'garde', nom: 'Garde', recharge: 2, cible: 'soi', texte: 'Divise par deux les dégâts reçus jusqu\'à son prochain tour' },
    rugissement: { id: 'rugissement', nom: 'Rugissement', recharge: 3, texte: 'Baisse l\'attaque de la cible' }
  };
  function speciale(c) {
    if (c.boss) return SPECIALES.rugissement;
    if (c.volant) return SPECIALES.pique;
    if (c.element === 'Plante' || a(c, 'heliophile') || a(c, 'symbiose') || a(c, 'dormeur')) return SPECIALES.soin;
    if (a(c, 'carapace') || a(c, 'cuirasse') || c.grande) return SPECIALES.garde;
    return SPECIALES.rugissement;
  }
  // Les 3 attaques d'un combattant, avec le nombre de tours avant d'être prête (0 = prête)
  function attaques(c) {
    const liste = [FRAPPE, SIGNATURES[c.element] || SIGNATURES.Neutre, speciale(c)];
    if ((c.rang || 0) >= RANG_ULTIME && !c.boss) liste.push(ULTIMES[c.element] || ULTIMES.Neutre);
    return liste
      .map(x => Object.assign({}, x, { cible: x.cible || 'adversaire', attente: (c.recharges && c.recharges[x.id]) || 0 }));
  }

  function combattant(code, camp, k, nom, nuit, rang) {
    const s = stats(code);
    if (rang) { s.pv = Math.round(s.pv * (1 + 0.04 * rang)); s.attaque *= 1 + 0.04 * rang; s.rang = rang; } // +4 % par rang
    if (!nuit && s.maladies.indexOf('albinisme') >= 0) s.pv = Math.round(s.pv * 0.9); // fragile au soleil
    return Object.assign(s, { code, camp, k, nom: nom || G().lire(code).espece.nom, max: s.pv, recharges: { fournaise: 2, maree: 2, floraison: 2, frenesie: 2 }, garde: false, poison: 0, brulure: 0, gele: false, immunise: 0, etourdi: false, controleUtilise: false, criUtilise: false, ralenti: 0 });
  }

  function creer(codesA, codesB, options) {
    options = options || {};
    const nomsA = options.nomsA || [], nomsB = options.nomsB || [], rangsA = options.rangsA || [], rangsB = options.rangsB || [];
    const e = {
      nuit: !!options.nuit,
      rand: options.rand || Math.random,
      equipes: [codesA.map((c, k) => combattant(c, 0, k, nomsA[k], options.nuit, rangsA[k])), codesB.map((c, k) => combattant(c, 1, k, nomsB[k], options.nuit, rangsB[k]))],
      file: [], tour: 0, journal: [], fini: false, gagnant: null, objets: [0, 0]
    };
    // Arène : adversaires renforcés (sans être des légendaires)
    if (options.renfort) e.equipes[1].forEach(c => { c.pv = c.max = Math.round(c.pv * options.renfort.pv); c.attaque *= options.renfort.attaque; });
    // Légendaire : énormément de points de vie et une attaque renforcée
    if (options.boss) e.equipes[1].forEach(c => {
      c.pv = c.max = Math.round(c.pv * options.boss.pv); c.attaque *= options.boss.attaque;
      c.traits = c.traits.filter(t => ['dormeur', 'heliophile', 'symbiose'].indexOf(t) < 0); // pas de soins pour un légendaire
      c.boss = true;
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
        c.garde = false;
        Object.keys(c.recharges).forEach(id => { if (c.recharges[id] > 0) c.recharges[id]--; });
        if (c.immunise > 0) c.immunise--;
        c.toursJoues = (c.toursJoues || 0) + 1;
        if (c.toursJoues === 4 && c.maladies.indexOf('insomnie') >= 0) { c.attaque *= 0.85; e.journal.push({ type: 'fatigue', qui: c }); }
        if (c.maladies.indexOf('allergie') >= 0) { const d = Math.max(1, Math.round(c.max * 0.03)); c.pv = Math.max(0, c.pv - d); e.journal.push({ type: 'allergie', qui: c, degats: d }); if (finir(e)) return null; if (c.pv <= 0) { e.file.shift(); continue; } }
        if (c.poison > 0) { const d = Math.max(1, Math.round(c.max * 0.06)); c.pv = Math.max(0, c.pv - d); c.poison--; e.journal.push({ type: 'poison', qui: c, degats: d }); if (finir(e)) return null; if (c.pv <= 0) { e.file.shift(); continue; } }
        if (c.brulure > 0) { const d = Math.max(1, Math.round(c.max * 0.05)); c.pv = Math.max(0, c.pv - d); c.brulure--; e.journal.push({ type: 'brulure', qui: c, degats: d }); if (finir(e)) return null; if (c.pv <= 0) { e.file.shift(); continue; } }
        let soin = 0;
        if (a(c, 'dormeur')) soin += 0.05;
        if (a(c, 'heliophile') && !e.nuit) soin += 0.08;
        if (soin) { const s = Math.round(c.max * soin); c.pv = Math.min(c.max, c.pv + s); e.journal.push({ type: 'soin', qui: c, soin: s }); }
        if (a(c, 'symbiose')) {
          const allie = vivants(e, c.camp).filter(x => x !== c).sort((x, y) => x.pv / x.max - y.pv / y.max)[0];
          if (allie) { const s = Math.round(allie.max * 0.08); allie.pv = Math.min(allie.max, allie.pv + s); e.journal.push({ type: 'soin', qui: allie, soin: s }); }
        }
        if (c.etourdi) { c.etourdi = false; c.immunise = 2; e.journal.push({ type: 'etourdi', qui: c }); passer(e); continue; }
        if (c.gele) { c.gele = false; c.immunise = 2; e.journal.push({ type: 'gel', qui: c }); passer(e); continue; }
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

  function frapper(e, att, def, part, coup) {
    coup = coup || FRAPPE;
    if (!coup.sansEsquive && e.rand() < esquive(e, att, def)) { e.journal.push({ type: 'esquive', qui: att, cible: def, attaque: coup.nom }); return; }
    const d = Math.max(1, Math.round(att.attaque * (att.brulure > 0 ? 0.85 : 1) * (coup.puissance || 1) * multiplicateur(att, def) * (0.85 + e.rand() * 0.3) * (part || 1) * (def.garde ? 0.5 : 1)));
    def.pv = Math.max(0, def.pv - d);
    e.journal.push({ type: 'coup', qui: att, cible: def, degats: d, attaque: coup.nom, garde: def.garde, efficace: BAT[att.element] === def.element, peuEfficace: BAT[def.element] === att.element });
    if (coup.draine && att.pv > 0) { const s = Math.min(att.max - att.pv, Math.round(d * coup.draine)); if (s > 0) { att.pv += s; e.journal.push({ type: 'soin', qui: att, soin: s }); } }
    if (coup.ralentit) def.ralenti = Math.max(def.ralenti, coup.ralentit);
    if (a(def, 'epines') && att.pv > 0) { const r = Math.max(1, Math.round(d * 0.15)); att.pv = Math.max(0, att.pv - r); e.journal.push({ type: 'epines', qui: def, cible: att, degats: r }); }
    if (def.pv <= 0) { e.journal.push({ type: 'ko', qui: def }); return; }
    if (coup.statut) infliger(e, att, def, coup.statut);
    if (a(att, 'venin')) def.poison = 3;
    if (a(att, 'jet')) def.ralenti = 20;
    if (a(att, 'cri') && !att.criUtilise) { att.criUtilise = true; def.attaque *= 0.8; e.journal.push({ type: 'cri', qui: att, cible: def }); }
    if ((a(att, 'toile') || a(att, 'givre')) && !att.controleUtilise && e.rand() < 0.3) { att.controleUtilise = true; def.etourdi = true; e.journal.push({ type: 'immobilise', qui: att, cible: def }); }
  }

  // Statuts : brûlure (3 tours, 5 % des PV par tour et attaque réduite), gel et étourdissement (un tour perdu,
  // puis 2 tours sans pouvoir être regelé ni étourdi), poison (3 tours, 6 % des PV). Un légendaire ne gèle pas.
  function infliger(e, att, def, statut) {
    Object.keys(statut).forEach(s => {
      if (e.rand() >= statut[s] || def.pv <= 0) return;
      if (s === 'brulure' && !def.brulure && def.element !== 'Feu') { def.brulure = 3; e.journal.push({ type: 'brule', qui: att, cible: def }); }
      if (s === 'poison' && !def.poison) { def.poison = 3; e.journal.push({ type: 'empoisonne', qui: att, cible: def }); }
      if ((s === 'gel' || s === 'etourdi') && !def.boss && !def.immunise && !def.gele && !def.etourdi) {
        if (s === 'gel') def.gele = true; else def.etourdi = true;
        e.journal.push({ type: s === 'gel' ? 'gele' : 'immobilise', qui: att, cible: def });
      }
    });
  }
  // Statuts en cours d'un combattant (pour l'affichage)
  function statuts(c) {
    const l = [];
    if (c.brulure > 0) l.push({ id: 'brulure', emoji: '🔥', nom: 'Brûlure' });
    if (c.poison > 0) l.push({ id: 'poison', emoji: '☠️', nom: 'Poison' });
    if (c.gele) l.push({ id: 'gel', emoji: '❄️', nom: 'Gelé' });
    if (c.etourdi) l.push({ id: 'etourdi', emoji: '💫', nom: 'Étourdi' });
    if (c.garde) l.push({ id: 'garde', emoji: '🛡️', nom: 'En garde' });
    if (c.ralenti > 0) l.push({ id: 'ralenti', emoji: '🐌', nom: 'Ralenti' });
    return l;
  }
  // Utiliser un objet pendant son tour (camp de la créature qui joue) sur l'alliée k
  function utiliserObjet(e, id, k) {
    const att = actif(e); if (!att) return false;
    const o = OBJETS_COMBAT[id]; if (!o || e.objets[att.camp] >= MAX_OBJETS) return false;
    let al = e.equipes[att.camp][k]; if (!al || al.pv <= 0) al = att;
    e.objets[att.camp]++;
    const avant = al.pv;
    if (id === 'baie') al.pv = Math.min(al.max, al.pv + Math.round(al.max * 0.4));
    if (id === 'elixir') { al.poison = 0; al.brulure = 0; al.gele = false; al.etourdi = false; al.ralenti = 0; al.pv = Math.min(al.max, al.pv + Math.round(al.max * 0.15)); }
    e.journal.push({ type: 'objet', qui: att, cible: al, objet: o.nom, soin: al.pv - avant });
    passer(e);
    return true;
  }

  // L'attaquant actif utilise l'attaque id (frappe par défaut) sur la cible k : de l'autre camp, ou de son camp pour un soin.
  // Le souffle de feu touche toute l'équipe à 60 %.
  function attaquer(e, k, id) {
    const att = actif(e); if (!att) return false;
    let coup = attaques(att).find(x => x.id === (id || 'frappe'));
    if (!coup || coup.attente > 0) coup = attaques(att)[0];
    if (coup.recharge) att.recharges[coup.id] = coup.recharge + 1; // +1 : le compteur baisse dès son prochain tour
    if (coup.cible === 'soi') {
      att.garde = true; e.journal.push({ type: 'garde', qui: att });
      passer(e); return true; // la garde dure jusqu'au prochain tour : on ne la retire pas à la fin de celui-ci
    }
    if (coup.cible === 'equipe') {
      vivants(e, att.camp).forEach(al => {
        const s = Math.min(al.max - al.pv, Math.round(al.max * 0.2));
        al.pv += s; al.poison = 0; al.brulure = 0;
        e.journal.push({ type: 'soin', qui: al, soin: s, par: att });
      });
      passer(e); return true;
    }
    if (coup.cible === 'allie') {
      let al = e.equipes[att.camp][k]; if (!al || al.pv <= 0) al = att;
      const s = Math.min(al.max - al.pv, Math.round(al.max * 0.25));
      al.pv += s; e.journal.push({ type: 'soin', qui: al, soin: s, par: att });
      passer(e); return true;
    }
    const adverses = e.equipes[1 - att.camp];
    let cible = adverses[k];
    if (!cible || cible.pv <= 0) cible = vivants(e, 1 - att.camp)[0];
    if (!cible) return false;
    if (coup.id === 'rugissement') {
      cible.attaque *= 0.85; e.journal.push({ type: 'cri', qui: att, cible });
    } else if (coup.zone) vivants(e, 1 - att.camp).forEach(c => frapper(e, att, c, 1, coup));
    else if (a(att, 'souffle')) vivants(e, 1 - att.camp).forEach(c => frapper(e, att, c, 0.6, coup));
    else frapper(e, att, cible, 1, coup);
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

  // Choix complet de l'ordinateur : quelle attaque, sur qui
  function choixIaComplet(e) {
    const att = actif(e); if (!att) return { k: 0, id: 'frappe' };
    const pret = id => { const x = attaques(att).find(y => y.id === id); return x && x.attente === 0; };
    const sp = speciale(att);
    if (sp.id === 'soin' && pret('soin')) {
      const blesse = e.equipes[att.camp].map((c, k) => ({ c, k })).filter(x => x.c.pv > 0 && x.c.pv / x.c.max < 0.45).sort((x, y) => x.c.pv / x.c.max - y.c.pv / y.c.max)[0];
      if (blesse) return { k: blesse.k, id: 'soin' };
    }
    if (sp.id === 'garde' && pret('garde') && att.pv / att.max < 0.35) return { k: 0, id: 'garde' };
    const ult = (ULTIMES[att.element] || ULTIMES.Neutre).id;
    if (pret(ult)) {
      const nbAdv = vivants(e, 1 - att.camp).length, blessees = vivants(e, att.camp).filter(c => c.pv / c.max < 0.6).length;
      if (ult === 'floraison' ? blessees >= 2 : ult === 'frenesie' || nbAdv >= 2) return { k: choixIa(e), id: ult };
    }
    const k = choixIa(e), sig = (SIGNATURES[att.element] || SIGNATURES.Neutre).id;
    if (pret(sig)) return { k, id: sig };
    if (sp.id === 'rugissement' && pret('rugissement') && e.tour <= 2) return { k, id: 'rugissement' };
    if (sp.id === 'pique' && pret('pique')) return { k, id: 'pique' };
    return { k, id: 'frappe' };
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
    for (let i = 0; i < 500 && !e.fini; i++) { if (!actif(e)) break; const c = choixIaComplet(e); attaquer(e, c.k, c.id); }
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

  const api = { OBJETS_COMBAT, MAX_OBJETS, RANG_ULTIME, ULTIMES, statuts, utiliserObjet, puissance, BAT, attaques, choixIaComplet, stats, creer, actif, attaquer, choixIa, simuler, assaut, adversairesDuJour, multiplicateur };
  if (enNode) module.exports = api;
  else racine.Combat = api;
})(typeof self !== 'undefined' ? self : this);
