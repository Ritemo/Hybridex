/* Hybridex : noyau sans écran (profil, génome de départ, choix de la sauvegarde la plus récente).
   Utilisable dans le navigateur (window.Hybridex) et dans Node (tests). */
(function (racine) {
  'use strict';

  const JOUEURS = [
    { id: 'mathieu', nom: 'Mathieu' },
    { id: 'priam', nom: 'Priam', facile: true }, // objectifs allégés
    { id: 'marion', nom: 'Marion' }
  ];

  // Les 3 chromosomes et leurs gènes (2 chiffres chacun) : 10 + 10 + 8 = 28 chiffres
  const CHROMOSOMES = [
    { nom: 'Morphologie', genes: ['Corps', 'Tête', 'Queue', 'Pattes', 'Ailes'] },
    { nom: 'Écologie', genes: ['Locomotion', 'Régime', 'Élément', 'Rythme', 'Tempérament'] },
    { nom: 'Aptitudes', genes: ['Taille', 'Force', 'Vitalité', 'Vitesse'] }
  ];
  const NB_CHIFFRES = 28;

  // Tirage d'un génome au hasard (rand : fonction qui renvoie un nombre dans [0, 1[)
  function genomeAleatoire(rand) {
    rand = rand || Math.random;
    let s = '';
    for (let i = 0; i < NB_CHIFFRES; i++) s += Math.floor(rand() * 10);
    return s;
  }

  function genomeValide(code) {
    return typeof code === 'string' && /^\d{28}$/.test(code);
  }

  // Découpe un génome en chromosomes : [{ nom, genes: [{ nom, valeur: '42' }] }]
  function decouper(code) {
    if (!genomeValide(code)) return null;
    let pos = 0;
    return CHROMOSOMES.map(c => ({
      nom: c.nom,
      genes: c.genes.map(g => { const v = code.slice(pos, pos + 2); pos += 2; return { nom: g, valeur: v }; })
    }));
  }

  function nouveauProfil(joueur, maintenant, rand) {
    const j = JOUEURS.find(x => x.id === joueur);
    if (!j) throw new Error('joueur inconnu : ' + joueur);
    const t = maintenant || Date.now();
    return {
      version: 1,
      joueur: j.id,
      pseudo: j.nom,
      cree: t,
      maj: t,
      // Premier œuf du labo : un génome tiré au hasard, qui servira au ticket du moteur
      oeuf: genomeAleatoire(rand),
      creatures: [],
      carnet: { synergies: [] },
      // Partie neuve, jamais modifiée : une sauvegarde existante ailleurs passe toujours devant
      vierge: true
    };
  }

  // Entre la sauvegarde de l'appareil et celle du script, on garde la plus récente (champ maj, en ms)
  function plusRecent(local, distant) {
    const ok = p => p && typeof p === 'object' && typeof p.maj === 'number';
    if (!ok(local)) return ok(distant) ? distant : null;
    if (!ok(distant)) return local;
    if (local.joueur && distant.joueur && local.joueur !== distant.joueur) return local; // jamais la partie d'un autre
    if (local.vierge) return distant; // appareil neuf : la partie déjà enregistrée ailleurs passe devant
    if (distant.vierge) return local;
    return distant.maj > local.maj ? distant : local;
  }

  // Applique une modification et date le profil (sans le muter)
  function modifier(profil, changements, maintenant) {
    const p = Object.assign({}, profil, changements, { maj: Math.max((maintenant || Date.now()), (profil.maj || 0) + 1) });
    delete p.vierge;
    return p;
  }

  const pluriel = new Intl.PluralRules('fr');
  function compter(n, singulier, plurielMot) {
    return n + ' ' + (pluriel.select(n) === 'one' ? singulier : (plurielMot || singulier + 's'));
  }

  const api = { JOUEURS, CHROMOSOMES, NB_CHIFFRES, genomeAleatoire, genomeValide, decouper, nouveauProfil, plusRecent, modifier, compter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Hybridex = api;
})(typeof self !== 'undefined' ? self : this);
