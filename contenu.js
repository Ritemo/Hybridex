/* Hybridex : contenu de la saison 1 (ticket #3).
   40 espèces fondatrices, 20 synergies, formes dominantes et biomes.
   Données pures : pour ajouter une espèce ou une synergie, il suffit d'ajouter une ligne ici. */
(function (racine) {
  'use strict';

  const BIOMES = {
    parc: { nom: 'Parc', couleur: '#b6f23c' },
    foret: { nom: 'Forêt', couleur: '#3fbf6f' },
    eau: { nom: 'Eau', couleur: '#39d0ff' },
    ville: { nom: 'Ville', couleur: '#c9cbe0' },
    champ: { nom: 'Champ', couleur: '#ffc94a' }
  };

  // Rareté : 1 commune, 2 peu commune, 3 rare (poids d'apparition 10, 4, 1)
  const POIDS_RARETE = { 1: 10, 2: 4, 3: 1 };

  // Une ligne par fondatrice : nom, biome, rareté, puis les 14 gènes (2 chiffres chacun) :
  // corps, tête, queue, pattes, ailes, locomotion, régime, élément, rythme, tempérament, taille, force, vitalité, vitesse
  const LIGNES = [
    // ----- Parc -----
    ['Pétalou', 'parc', 1, 7, 21, 12, 5, 0, 21, 22, 80, 20, 25, 32, 30, 45, 55],
    ['Mulotin', 'parc', 1, 48, 52, 3, 14, 0, 13, 15, 0, 30, 50, 22, 35, 40, 70],
    ['Ramureau', 'parc', 1, 13, 11, 61, 6, 12, 84, 33, 72, 15, 70, 30, 40, 35, 80],
    ['Mousseron', 'parc', 1, 73, 4, 0, 0, 0, 32, 91, 88, 50, 10, 35, 20, 70, 15],
    ['Scarabraise', 'parc', 2, 60, 41, 31, 23, 32, 81, 74, 20, 30, 65, 12, 55, 30, 60],
    ['Lumignole', 'parc', 3, 52, 95, 92, 7, 25, 86, 36, 10, 80, 85, 15, 30, 31, 85],
    ['Bourdonnet', 'parc', 1, 62, 27, 36, 22, 21, 83, 25, 69, 10, 45, 8, 25, 26, 75],
    ['Pigeonard', 'parc', 1, 29, 5, 60, 8, 18, 80, 66, 0, 25, 30, 45, 35, 50, 51],
    // ----- Forêt -----
    ['Cornebrûle', 'foret', 2, 42, 47, 3, 0, 0, 81, 52, 15, 72, 55, 30, 68, 54, 77],
    ['Sylvestre', 'foret', 2, 23, 53, 14, 74, 0, 5, 4, 85, 45, 35, 65, 66, 80, 35],
    ['Hiboulin', 'foret', 1, 8, 6, 65, 3, 16, 85, 53, 70, 85, 30, 35, 45, 40, 60],
    ['Fouillerot', 'foret', 1, 18, 56, 2, 65, 0, 44, 31, 77, 55, 35, 28, 40, 45, 46],
    ['Ronceline', 'foret', 2, 33, 72, 84, 0, 0, 36, 57, 95, 55, 82, 50, 70, 45, 55],
    ['Champilou', 'foret', 1, 70, 21, 0, 4, 0, 5, 83, 0, 42, 50, 15, 20, 60, 30],
    ['Cerfeuille', 'foret', 2, 51, 84, 11, 76, 0, 12, 7, 74, 30, 80, 75, 55, 60, 80],
    ['Ombrelune', 'foret', 3, 86, 96, 76, 36, 28, 75, 38, 30, 90, 70, 25, 50, 35, 70],
    // ----- Eau -----
    ['Hydrocauda', 'eau', 1, 15, 54, 25, 83, 0, 54, 44, 50, 30, 31, 45, 40, 55, 50],
    ['Canardeau', 'eau', 1, 44, 33, 13, 85, 0, 52, 46, 45, 20, 45, 35, 36, 45, 55],
    ['Méduselle', 'eau', 1, 77, 1, 0, 55, 0, 65, 42, 60, 70, 10, 30, 31, 40, 25],
    ['Anguillon', 'eau', 2, 35, 73, 7, 42, 0, 53, 48, 39, 75, 72, 55, 60, 50, 65],
    ['Crabouille', 'eau', 1, 81, 23, 0, 34, 0, 6, 71, 55, 50, 55, 25, 55, 60, 30],
    ['Grenouillard', 'eau', 1, 43, 3, 0, 87, 0, 26, 34, 48, 55, 35, 30, 35, 40, 60],
    ['Ondine', 'eau', 2, 54, 15, 66, 47, 0, 57, 90, 62, 45, 50, 50, 40, 50, 70],
    ['Cristalac', 'eau', 3, 95, 45, 22, 45, 0, 68, 85, 36, 80, 88, 75, 76, 70, 40],
    // ----- Ville -----
    ['Rataupe', 'ville', 1, 19, 58, 1, 12, 0, 14, 76, 0, 50, 55, 20, 40, 41, 75],
    ['Néonis', 'ville', 2, 56, 29, 99, 2, 26, 73, 21, 25, 55, 60, 12, 30, 31, 80],
    ['Ferraille', 'ville', 2, 98, 79, 49, 18, 0, 3, 88, 0, 35, 25, 72, 70, 75, 20],
    ['Moustiquet', 'ville', 1, 69, 64, 39, 21, 23, 87, 23, 5, 70, 85, 5, 35, 15, 85],
    ['Matouflet', 'ville', 1, 1, 57, 16, 10, 0, 22, 54, 28, 52, 65, 30, 50, 45, 70],
    ['Gargouillot', 'ville', 3, 29, 44, 70, 62, 22, 71, 81, 0, 85, 90, 50, 75, 76, 35],
    ['Pavelin', 'ville', 1, 78, 25, 0, 91, 0, 31, 2, 58, 48, 5, 22, 15, 60, 5],
    ['Moineline', 'ville', 1, 8, 16, 61, 5, 10, 82, 11, 0, 15, 45, 15, 20, 30, 70],
    // ----- Champ -----
    ['Lapinard', 'champ', 1, 9, 53, 10, 11, 0, 28, 6, 68, 45, 70, 30, 31, 45, 80],
    ['Taupinel', 'champ', 1, 78, 55, 4, 63, 0, 45, 32, 83, 62, 30, 28, 45, 50, 30],
    ['Épillon', 'champ', 1, 52, 18, 19, 9, 0, 24, 3, 79, 10, 50, 34, 25, 35, 60],
    ['Bœufrond', 'champ', 1, 28, 42, 13, 72, 0, 1, 9, 71, 30, 12, 88, 70, 90, 20],
    ['Pointillou', 'champ', 1, 70, 2, 0, 24, 30, 82, 35, 12, 20, 30, 6, 25, 30, 50],
    ['Corbrâle', 'champ', 2, 16, 37, 64, 1, 22, 88, 75, 31, 58, 62, 42, 50, 40, 72],
    ['Vipérelle', 'champ', 2, 32, 7, 0, 0, 0, 35, 58, 18, 32, 75, 48, 60, 45, 60],
    ['Solaris', 'champ', 3, 92, 87, 93, 3, 44, 92, 95, 22, 5, 92, 65, 80, 65, 70]
  ];

  const deux = n => String(n).padStart(2, '0');
  const FONDATRICES = LIGNES.map((l, i) => ({
    id: 'f' + String(i + 1).padStart(2, '0'),
    nom: l[0], biome: l[1], rarete: l[2],
    code: l.slice(3).map(deux).join('')
  }));

  // ---------- Synergies ----------
  // Conditions (toutes doivent être vraies) sur les gènes bruts :
  //   formes : la dizaine fait partie de la liste (un 00, caractère absent, n'en fait jamais partie)
  //   element : 'feu' | 'eau' | 'plante' | 'neutre' ; min / max : bornes d'un gène chiffré
  // dessin : ce qui change sur le dessin ; ailes : forme d'ailes qui pousse si elles étaient absentes
  const SYNERGIES = [
    { id: 'ailes', nom: 'Ailes', latin: 'alatus', si: [{ gene: 'queue', formes: [2] }, { gene: 'tete', formes: [4] }], ailes: 2, dessin: 'ailes',
      effet: 'Des ailes poussent : la créature peut voler et esquive les attaques au sol.', indice: 'Ce qui fend l\'eau pourrait aussi fendre l\'air, si l\'on garde la tête haute.' },
    { id: 'branchies', nom: 'Branchies', latin: 'branchiatus', si: [{ gene: 'pattes', formes: [4] }, { gene: 'element', element: 'eau' }, { gene: 'locomotion', formes: [6] }], dessin: 'branchies',
      effet: 'Respire sous l\'eau : apparaît aussi en eau profonde.', indice: 'Les plongeurs de l\'eau qui ont des nageoires cachent un secret sous les joues.' },
    { id: 'heliophile', nom: 'Héliophile', latin: 'heliophilus', si: [{ gene: 'regime', formes: [9] }, { gene: 'rythme', max: 39 }], dessin: 'halo',
      effet: 'Regagne des points de vie pendant les combats de jour.', indice: 'Qui se nourrit de lumière et vit le jour en tire une force nouvelle.' },
    { id: 'carapace', nom: 'Carapace de roche', latin: 'petrosus', si: [{ gene: 'pattes', formes: [6] }, { gene: 'regime', formes: [8] }], dessin: 'carapace',
      effet: 'Réduit les dégâts reçus.', indice: 'Creuser en mangeant des pierres finit par donner une peau de pierre.' },
    { id: 'chasseur', nom: 'Chasseur nocturne', latin: 'nyctivenator', si: [{ gene: 'regime', formes: [5] }, { gene: 'rythme', min: 60 }, { gene: 'temperament', min: 60 }], dessin: 'yeux',
      effet: 'Joue en premier la nuit.', indice: 'Un carnivore farouche qui sort la nuit ne laisse rien passer.' },
    { id: 'venin', nom: 'Venin', latin: 'venenatus', si: [{ gene: 'queue', formes: [3] }, { gene: 'regime', formes: [3, 5] }], dessin: 'venin',
      effet: 'Ses attaques empoisonnent l\'adversaire pendant 3 tours.', indice: 'Un dard au bout de la queue, et un appétit pour la chair ou les insectes...' },
    { id: 'luminescence', nom: 'Bioluminescence', latin: 'luminosus', si: [{ gene: 'queue', formes: [9] }, { gene: 'rythme', min: 60 }], dessin: 'halo',
      effet: 'Éblouit : l\'adversaire rate plus souvent la nuit.', indice: 'Une queue qui brille ne sert à rien le jour.' },
    { id: 'epines', nom: 'Épines', latin: 'spinosus', si: [{ gene: 'corps', formes: [2] }, { gene: 'tete', formes: [8] }], dessin: 'epines',
      effet: 'Renvoie une partie des dégâts au corps à corps.', indice: 'Un corps massif couronné ne se laisse pas toucher.' },
    { id: 'camouflage', nom: 'Camouflage', latin: 'occultus', si: [{ gene: 'corps', formes: [8] }, { gene: 'element', element: 'plante' }], dessin: 'camouflage',
      effet: 'Plus difficile à toucher, plus difficile à repérer sur la carte.', indice: 'Plat comme une feuille, vert comme une feuille...' },
    { id: 'cuirasse', nom: 'Cuirasse', latin: 'loricatus', si: [{ gene: 'corps', formes: [4] }, { gene: 'pattes', formes: [7] }], dessin: 'carapace',
      effet: 'Défense renforcée.', indice: 'Un corps trapu bien campé sur ses sabots.' },
    { id: 'souffle', nom: 'Souffle de feu', latin: 'ignivomus', si: [{ gene: 'tete', formes: [7] }, { gene: 'element', element: 'feu' }], dessin: 'flamme',
      effet: 'Attaque de feu qui touche toute l\'équipe adverse.', indice: 'Des mâchoires et du feu dans le ventre.' },
    { id: 'jet', nom: 'Jet d\'eau', latin: 'spargens', si: [{ gene: 'tete', formes: [6] }, { gene: 'element', element: 'eau' }], dessin: 'goutte',
      effet: 'Attaque à distance qui ralentit l\'adversaire.', indice: 'Une trompe pleine d\'eau.' },
    { id: 'toile', nom: 'Toile', latin: 'textor', si: [{ gene: 'pattes', formes: [3] }, { gene: 'tete', formes: [9] }], dessin: 'toile',
      effet: 'Immobilise l\'adversaire un tour.', indice: 'Huit pattes et un seul œil pour guetter.' },
    { id: 'eclair', nom: 'Nage éclair', latin: 'velox', si: [{ gene: 'queue', formes: [6] }, { gene: 'pattes', formes: [8] }], dessin: 'vitesse',
      effet: 'Toujours première dans l\'eau.', indice: 'Une queue en éventail et des pieds palmés.' },
    { id: 'cri', nom: 'Cri strident', latin: 'clamator', si: [{ gene: 'tete', formes: [3] }, { gene: 'ailes', formes: [1] }], dessin: 'cri',
      effet: 'Fait baisser la force de l\'adversaire.', indice: 'Un bec et des plumes : de quoi chanter très fort.' },
    { id: 'dormeur', nom: 'Grand dormeur', latin: 'dormiens', si: [{ gene: 'taille', min: 70 }, { gene: 'rythme', min: 40, max: 59 }], dessin: 'halo',
      effet: 'Regagne des points de vie à chaque tour.', indice: 'Les grands animaux du crépuscule savent se reposer.' },
    { id: 'symbiose', nom: 'Symbiose', latin: 'symbioticus', si: [{ gene: 'regime', formes: [9] }, { gene: 'pattes', formes: [9] }], dessin: 'feuilles',
      effet: 'Soigne un allié à chaque tour.', indice: 'Se nourrir de soleil et s\'accrocher aux autres.' },
    { id: 'antennes', nom: 'Sixième sens', latin: 'sentiens', si: [{ gene: 'tete', formes: [2] }, { gene: 'ailes', formes: [3] }], dessin: 'ondes',
      effet: 'Repère les créatures rares sur la carte.', indice: 'Des antennes et des élytres captent ce que les autres ne voient pas.' },
    { id: 'bond', nom: 'Bond', latin: 'saltator', si: [{ gene: 'locomotion', formes: [2] }, { gene: 'taille', max: 29 }], dessin: 'vitesse',
      effet: 'Esquive souvent.', indice: 'Petit et sauteur : bien malin qui l\'attrape.' },
    { id: 'givre', nom: 'Givre', latin: 'glacialis', si: [{ gene: 'corps', formes: [9] }, { gene: 'element', element: 'eau' }], dessin: 'givre',
      effet: 'Gèle l\'adversaire un tour.', indice: 'Un corps de cristal plongé dans l\'eau.' }
  ];

  // Formes dominantes (dizaines) : elles passent à 75 % face à une forme qui ne l'est pas
  const DOMINANTS = {
    corps: [2, 4], tete: [4, 7], queue: [1], pattes: [1], ailes: [], locomotion: [0], regime: [6]
  };

  // ---------- Maladies génétiques (visibles sur la créature) ----------
  // Elles se lisent dans le génome (même code, même créature) et viennent des croisements et des mutations.
  // Trisomie : deux gènes voisins identiques (et présents) dans un même chromosome, comme un chromosome en trois exemplaires.
  const MALADIES = [
    { id: 'trisomie-m', nom: 'Trisomie du chromosome Morphologie', texte: 'Une partie du corps est en double.', effet: 'Attaque un peu plus forte (+5 %).' },
    { id: 'trisomie-e', nom: 'Trisomie du chromosome Écologie', texte: 'Créature survoltée, entourée d\'une aura double.', effet: 'Plus rapide (+10), mais frappe un peu moins fort (-5 %).' },
    { id: 'trisomie-a', nom: 'Trisomie du chromosome Aptitudes', texte: 'Gigantisme : elle est beaucoup plus grande que ses semblables.', effet: 'Plus de points de vie (+15 %), mais plus lente (-10).' },
    { id: 'albinisme', nom: 'Albinisme', texte: 'Corps tout blanc et yeux roses.', effet: 'Fragile au soleil (-10 % de points de vie le jour), plus discrète la nuit (+10 % d\'esquive).' },
    { id: 'melanisme', nom: 'Mélanisme', texte: 'Corps tout noir.', effet: 'Esquive mieux la nuit (+15 %).' },
    { id: 'vairons', nom: 'Yeux vairons', texte: 'Un œil de chaque couleur.', effet: 'Aucun effet en combat.' }
  ];

  // ---------- Combinaisons impossibles, sauf avec un objet, à un moment ou dans un lieu précis ----------
  // a / b : conditions sur chacun des deux parents (dans un sens ou dans l'autre)
  //   element : 'Feu' | 'Eau' | 'Plante' | 'Neutre' ; locomotion : liste des modes exprimés ; tailleMax / tailleMin
  // sauf : { objet } | { moment: 'nuit' } | { lieu: biome où le joueur doit se trouver }
  const INCOMPATIBILITES = [
    { id: 'feu-plante', nom: 'Le feu brûle les plantes', a: { element: 'Feu' }, b: { element: 'Plante' }, sauf: { objet: 'cendre' } },
    { id: 'ciel-abysses', nom: 'Le ciel et les abysses ne se croisent jamais', a: { locomotion: ['vol', 'plané', 'lévitation'] }, b: { locomotion: ['plongée'] }, sauf: { moment: 'nuit' } },
    { id: 'geant-minuscule', nom: 'Trop grande différence de taille', a: { tailleMax: 19 }, b: { tailleMin: 80 }, sauf: { objet: 'potion' } },
    { id: 'terre-eau', nom: 'Les fouisseurs et les nageurs vivent trop loin les uns des autres', a: { locomotion: ['fouissage'] }, b: { locomotion: ['nage', 'plongée'] }, sauf: { lieu: 'eau' } }
  ];
  const OBJETS = {
    cendre: { nom: 'Cendre fertile', texte: 'Permet de croiser une créature de Feu avec une créature Plante.' },
    potion: { nom: 'Potion d\'harmonie', texte: 'Permet de croiser une créature minuscule avec une colossale.' }
  };
  const MOMENTS = { nuit: { nom: 'la nuit, entre 22 h et 6 h', de: 22, a: 6 } };

  // Créatures de départ : l'œuf du joueur, plus une Cornebrûle et une Hydrocauda (de quoi découvrir les ailes)
  const DEPART = ['Cornebrûle', 'Hydrocauda'];

  const api = { BIOMES, POIDS_RARETE, FONDATRICES, SYNERGIES, DOMINANTS, DEPART, INCOMPATIBILITES, OBJETS, MOMENTS, MALADIES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Contenu = api;
})(typeof self !== 'undefined' ? self : this);
