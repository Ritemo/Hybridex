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
      effet: 'Des ailes poussent : le génimal peut voler et esquive les attaques au sol.', indice: 'Ce qui fend l\'eau pourrait aussi fendre l\'air, si l\'on garde la tête haute.' },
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
      effet: 'Repère les génimaux rares sur la carte.', indice: 'Des antennes et des élytres captent ce que les autres ne voient pas.' },
    { id: 'bond', nom: 'Bond', latin: 'saltator', si: [{ gene: 'locomotion', formes: [2] }, { gene: 'taille', max: 29 }], dessin: 'vitesse',
      effet: 'Esquive souvent.', indice: 'Petit et sauteur : bien malin qui l\'attrape.' },
    { id: 'givre', nom: 'Givre', latin: 'glacialis', si: [{ gene: 'corps', formes: [9] }, { gene: 'element', element: 'eau' }], dessin: 'givre',
      effet: 'Gèle l\'adversaire un tour.', indice: 'Un corps de cristal plongé dans l\'eau.' },
    // ----- Ajoutées en version 2.0 : « comme » reprend l'effet de combat d'une autre synergie, « bonus » modifie les statistiques -----
    { id: 'magma', nom: 'Peau de magma', latin: 'magmaticus', si: [{ gene: 'corps', formes: [2] }, { gene: 'element', element: 'feu' }, { gene: 'regime', formes: [8] }], dessin: 'etincelles', comme: 'epines',
      effet: 'Brûle ceux qui la frappent.', indice: 'Un corps massif, du feu, et des pierres au menu.' },
    { id: 'bulles', nom: 'Bulles protectrices', latin: 'bullatus', si: [{ gene: 'tete', formes: [0] }, { gene: 'element', element: 'eau' }, { gene: 'locomotion', formes: [5] }], dessin: 'bulles', bonus: { pv: 1.12 },
      effet: 'Points de vie augmentés (+12 %).', indice: 'Une tête toute ronde qui nage dans son élément fait des bulles.' },
    { id: 'spores', nom: 'Spores', latin: 'sporifer', si: [{ gene: 'regime', formes: [7] }, { gene: 'element', element: 'plante' }], dessin: 'spores', comme: 'venin',
      effet: 'Ses spores empoisonnent l\'adversaire.', indice: 'Une plante qui se nourrit de ce qui pourrit.' },
    { id: 'massue', nom: 'Coup de massue', latin: 'clavator', si: [{ gene: 'queue', formes: [4] }, { gene: 'force', min: 80 }], dessin: 'etincelles', bonus: { attaque: 1.15 },
      effet: 'Attaque augmentée (+15 %).', indice: 'Une queue en massue ne vaut que par la force qui la balance.' },
    { id: 'butineur', nom: 'Butineur', latin: 'nectarius', si: [{ gene: 'tete', formes: [6] }, { gene: 'regime', formes: [2] }, { gene: 'ailes', formes: [1] }], dessin: 'feuilles', comme: 'symbiose',
      effet: 'Soigne un allié à chaque tour.', indice: 'Une trompe, du nectar, et des plumes pour voler de fleur en fleur.' },
    { id: 'pique', nom: 'Piqué', latin: 'praeceps', si: [{ gene: 'ailes', formes: [1] }, { gene: 'locomotion', formes: [8] }, { gene: 'vitesse', min: 88 }], dessin: 'vitesse', bonus: { vitesse: 15 },
      effet: 'Vitesse augmentée (+15).', indice: 'Des plumes, le vol, et une vitesse hors du commun.' },
    { id: 'exosquelette', nom: 'Exosquelette', latin: 'chitinosus', si: [{ gene: 'corps', formes: [6] }, { gene: 'pattes', formes: [2] }, { gene: 'force', min: 65 }], dessin: 'carapace', comme: 'cuirasse',
      effet: 'Défense renforcée.', indice: 'Un corps en anneaux sur six pattes, et de la force.' },
    { id: 'oeilnuit', nom: 'Œil de nuit', latin: 'nyctops', si: [{ gene: 'tete', formes: [9] }, { gene: 'rythme', min: 60 }], dessin: 'ondes', comme: 'luminescence',
      effet: 'L\'adversaire rate plus souvent la nuit.', indice: 'Un seul œil, grand ouvert dans le noir.' },
    { id: 'acrobate', nom: 'Acrobate', latin: 'acrobata', si: [{ gene: 'queue', formes: [8] }, { gene: 'locomotion', formes: [2] }], dessin: 'vitesse', comme: 'bond',
      effet: 'Esquive souvent.', indice: 'Une queue pour s\'accrocher, des pattes pour sauter.' },
    { id: 'colosse', nom: 'Colosse', latin: 'colossus', si: [{ gene: 'corps', formes: [7] }, { gene: 'taille', min: 75 }], dessin: 'aura', bonus: { pv: 1.2, vitesse: -8 },
      effet: 'Beaucoup de points de vie (+20 %), mais plus lent.', indice: 'Un corps tout rond qui n\'a jamais arrêté de grandir.' },
    { id: 'etreinte', nom: 'Étreinte', latin: 'amplexor', si: [{ gene: 'pattes', formes: [5] }, { gene: 'element', element: 'eau' }, { gene: 'force', min: 60 }], dessin: 'bulles', comme: 'toile',
      effet: 'Immobilise l\'adversaire un tour.', indice: 'Des tentacules puissants dans l\'eau ne lâchent rien.' },
    { id: 'constricteur', nom: 'Constricteur', latin: 'constrictor', si: [{ gene: 'corps', formes: [3] }, { gene: 'tete', formes: [7] }, { gene: 'queue', formes: [5] }], dessin: 'aura', bonus: { attaque: 1.1 },
      effet: 'Attaque augmentée (+10 %).', indice: 'Un long corps de serpent, des mâchoires et une queue enroulée.' },
    { id: 'echo', nom: 'Écholocation', latin: 'echolocans', si: [{ gene: 'ailes', formes: [2] }, { gene: 'rythme', min: 60 }, { gene: 'locomotion', formes: [8] }, { gene: 'taille', min: 40 }], dessin: 'ondes', comme: 'antennes',
      effet: 'Repère les génimaux rares sur la carte.', indice: 'Les grands volants de nuit aux ailes de peau entendent tout.' },
    { id: 'calin', nom: 'Câlin', latin: 'blandus', si: [{ gene: 'queue', formes: [1] }, { gene: 'temperament', max: 25 }, { gene: 'taille', max: 30 }], dessin: 'coeurs', comme: 'symbiose',
      effet: 'Soigne un allié à chaque tour.', indice: 'Petite, très douce, avec une queue touffue.' },
    { id: 'crete', nom: 'Crête ardente', latin: 'cristatus', si: [{ gene: 'tete', formes: [1] }, { gene: 'element', element: 'feu' }, { gene: 'temperament', min: 70 }], dessin: 'flamme', bonus: { attaque: 1.12 },
      effet: 'Attaque augmentée (+12 %).', indice: 'Une crête, du feu, et un sale caractère.' },
    { id: 'sprint', nom: 'Sprinteur', latin: 'cursor', si: [{ gene: 'corps', formes: [5] }, { gene: 'pattes', formes: [1] }, { gene: 'locomotion', formes: [1] }], dessin: 'vitesse', comme: 'eclair',
      effet: 'Joue plus tôt dans le tour.', indice: 'Élancé, quatre pattes, et toujours en train de courir.' },
    { id: 'terrier', nom: 'Terrier', latin: 'fossor', si: [{ gene: 'pattes', formes: [6] }, { gene: 'locomotion', formes: [4] }, { gene: 'force', min: 70 }], dessin: 'aura', comme: 'bond',
      effet: 'Se cache sous terre : esquive souvent.', indice: 'Des griffes puissantes pour creuser, et l\'envie de s\'en servir.' },
    { id: 'samare', nom: 'Graine planeuse', latin: 'samaroides', si: [{ gene: 'ailes', formes: [4] }, { gene: 'element', element: 'plante' }], dessin: 'feuilles', comme: 'bond',
      effet: 'Esquive souvent en se laissant porter par le vent.', indice: 'Un voile de plante, comme une graine d\'érable.' },
    { id: 'fourche', nom: 'Double frappe', latin: 'bifurcus', si: [{ gene: 'queue', formes: [7] }, { gene: 'regime', formes: [5] }, { gene: 'force', min: 60 }], dessin: 'etincelles', bonus: { attaque: 1.1, vitesse: 5 },
      effet: 'Attaque (+10 %) et vitesse (+5) augmentées.', indice: 'Une queue fourchue au service d\'un carnivore costaud.' },
    { id: 'prisme', nom: 'Prisme', latin: 'prismaticus', si: [{ gene: 'corps', formes: [9] }, { gene: 'element', element: 'feu' }], dessin: 'etincelles', comme: 'luminescence',
      effet: 'Éblouit : l\'adversaire rate plus souvent la nuit.', indice: 'Un corps de cristal traversé de feu.' },
    { id: 'floraison', nom: 'Floraison', latin: 'florens', si: [{ gene: 'regime', formes: [9] }, { gene: 'ailes', formes: [5, 6, 7, 8, 9] }], dessin: 'feuilles', comme: 'heliophile',
      effet: 'Regagne des points de vie pendant les combats de jour.', indice: 'Des ailes qui changent avec les saisons, nourries de soleil.' },
    { id: 'pollen', nom: 'Pollinisateur', latin: 'pollinator', si: [{ gene: 'tete', formes: [2] }, { gene: 'regime', formes: [2] }, { gene: 'ailes', formes: [3] }], dessin: 'spores', comme: 'symbiose',
      effet: 'Soigne un allié à chaque tour.', indice: 'Des antennes et des élytres qui cherchent les fleurs.' },
    { id: 'ventouse', nom: 'Ventouses', latin: 'adhaerens', si: [{ gene: 'pattes', formes: [9] }, { gene: 'locomotion', formes: [3] }, { gene: 'vitalite', min: 70 }], dessin: 'bulles', comme: 'carapace',
      effet: 'Bien accrochée : réduit les dégâts reçus.', indice: 'Ramper avec des ventouses quand on est solide, c\'est ne jamais tomber.' },
    { id: 'nature', nom: 'Force de la nature', latin: 'robustissimus', si: [{ gene: 'force', min: 85 }, { gene: 'vitalite', min: 85 }], dessin: 'aura', bonus: { pv: 1.1, attaque: 1.1 },
      effet: 'Points de vie et attaque augmentés (+10 %).', indice: 'Très forte et très résistante à la fois : c\'est rare.' }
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
    { id: 'trisomie-e', nom: 'Trisomie du chromosome Écologie', texte: 'Génimal survolté, entouré d\'une aura double.', effet: 'Plus rapide (+10), mais frappe un peu moins fort (-5 %).' },
    { id: 'trisomie-a', nom: 'Trisomie du chromosome Aptitudes', texte: 'Gigantisme : il est beaucoup plus grand que ses semblables.', effet: 'Plus de points de vie (+15 %), mais plus lent (-10).' },
    { id: 'albinisme', nom: 'Albinisme', texte: 'Corps tout blanc et yeux roses.', effet: 'Fragile au soleil (-10 % de points de vie le jour), plus discret la nuit (+10 % d\'esquive).' },
    { id: 'melanisme', nom: 'Mélanisme', texte: 'Corps tout noir.', effet: 'Esquive mieux la nuit (+15 %).' },
    { id: 'vairons', nom: 'Yeux vairons', texte: 'Un œil de chaque couleur.', effet: 'Aucun effet en combat.' },
    // Version 3.6.3 : des maladies pour les chromosomes Écologie et Aptitudes
    { id: 'insomnie', nom: 'Insomnie', texte: 'Son rythme est au maximum (99) : il ne dort jamais.', effet: 'Toujours en alerte (+10 de vitesse), mais il se fatigue : attaque -15 % à partir de son 4e tour.' },
    { id: 'allergie', nom: 'Allergie', texte: 'Un génimal de Feu qui se nourrit de lumière comme une plante : il se couvre de boutons.', effet: 'Énervé (+8 % d\'attaque), mais il perd 3 % de ses points de vie à chacun de ses tours.' },
    { id: 'nanisme', nom: 'Nanisme', texte: 'Taille minuscule : il est bien plus petit que ses semblables.', effet: 'Plus rapide (+10), mais moins de points de vie (-10 %).' },
    { id: 'fragilite', nom: 'Os fragiles', texte: 'Une force énorme dans un corps sans résistance : il porte un pansement.', effet: 'Frappe plus fort (+10 %), mais moins de points de vie (-15 %).' }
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
    cendre: { nom: 'Cendre fertile', texte: 'Permet de croiser un génimal de Feu avec un génimal Plante.' },
    potion: { nom: 'Potion d\'harmonie', texte: 'Permet de croiser un génimal minuscule avec un colossal.' }
  };
  // Légendaires : un par semaine (à tour de rôle), à affronter à toute la famille. pv : points de vie communs.
  const LEGENDAIRES = [
    { nom: 'Pyrodrakon', code: '2043322228835520509095929770', pv: 4000, texte: 'Un dragon de braise aux ailes de cuir. Ses écailles fument encore.' },
    { nom: 'Abyssaure', code: '3513624100674550857092889575', pv: 4000, texte: 'Le serpent des profondeurs. On dit qu\'il avale les tempêtes.' },
    { nom: 'Sylvaréa', code: '9385127155179280703090949665', pv: 4000, texte: 'La reine de la forêt, couronnée de fleurs qui changent avec les saisons.' },
    { nom: 'Nimbalor', code: '7692950046938000501096909460', pv: 4000, texte: 'Un œil immense qui flotte dans la brume et voit tout.' }
  ];
  // Projet familial de la semaine : un total à atteindre ensemble (tous les joueurs additionnés)
  const PROJETS_FAMILLE = [
    { type: 'captures', cible: 30, texte: 'Capturer 30 génimaux à trois' },
    { type: 'eclosions', cible: 15, texte: 'Faire éclore 15 œufs à trois' },
    { type: 'victoires', cible: 12, texte: 'Gagner 12 combats à trois' },
    { type: 'especes', cible: 8, texte: 'Découvrir 8 espèces à trois' }
  ];
  // Météo réelle : quel élément profite du temps qu'il fait (codes WMO d'Open-Meteo)
  const METEO = {
    pluie: { symbole: '🌧️', nom: 'Pluie', element: 'eau', bonus: 3, texte: 'plus de génimaux Eau' },
    neige: { symbole: '❄️', nom: 'Neige', element: 'eau', bonus: 2, texte: 'plus de génimaux Eau' },
    chaleur: { symbole: '🔥', nom: 'Chaleur', element: 'feu', bonus: 3, texte: 'plus de génimaux Feu' },
    soleil: { symbole: '☀️', nom: 'Soleil', element: 'plante', bonus: 2.5, texte: 'plus de génimaux Plante' },
    brume: { symbole: '🌫️', nom: 'Brume', element: 'neutre', bonus: 2.5, texte: 'plus de génimaux Neutres' }
  };
  // Boutique du labo (payée en ADN). niveau : niveau de généticien nécessaire. max : nombre d'achats possibles (0 = sans limite)
  const BOUTIQUE = [
    { id: 'accelerateur', nom: 'Accélérateur', symbole: '⏩', prix: 30, niveau: 1, max: 0, texte: 'Fait éclore un œuf tout de suite.' },
    { id: 'baie', nom: 'Baie de soin', symbole: '🍓', prix: 20, niveau: 1, max: 0, texte: 'En combat : rend 40 % des PV à un allié.' },
    { id: 'elixir', nom: 'Élixir', symbole: '🧪', prix: 35, niveau: 2, max: 0, texte: 'En combat : guérit les statuts d\'un allié et rend 15 % des PV.' },
    { id: 'appat', nom: 'Appât', symbole: '🍖', prix: 25, niveau: 1, max: 0, texte: 'Le prochain passage en mode canapé amène un génimal peu commun ou rare.' },
    { id: 'sequenceur', nom: 'Séquenceur', symbole: '🔬', prix: 40, niveau: 2, max: 0, texte: 'Révèle les gènes cachés d\'un génimal.' },
    { id: 'cendre', nom: 'Cendre fertile', symbole: '🔥', prix: 50, niveau: 3, max: 0, texte: 'Permet de croiser un génimal de Feu avec un génimal Plante.' },
    { id: 'potion', nom: 'Potion d\'harmonie', symbole: '🧴', prix: 50, niveau: 3, max: 0, texte: 'Permet de croiser un génimal minuscule avec un colossal.' },
    { id: 'incubateur', nom: 'Incubateur permanent', symbole: '🥚', prix: 300, niveau: 3, max: 2, texte: 'Un incubateur de plus, pour toujours (le second coûte 800).' },
    { id: 'serum', nom: 'Sérum de mutation', symbole: '💉', prix: 60, niveau: 4, max: 0, texte: 'Le prochain croisement mute à coup sûr.' },
    { id: 'fixateur', nom: 'Fixateur', symbole: '🧲', prix: 80, niveau: 5, max: 0, texte: 'Au prochain croisement, tu choisis de quel parent vient un caractère.' }
  ];
  // Niveaux de généticien : ADN gagné au total (dépenser ne fait pas baisser le niveau)
  const NIVEAUX = [
    { adn: 0, titre: 'Apprenti' }, { adn: 100, titre: 'Préparateur' }, { adn: 300, titre: 'Laborantin' }, { adn: 600, titre: 'Éleveur' },
    { adn: 1000, titre: 'Biologiste' }, { adn: 1600, titre: 'Chercheur' }, { adn: 2400, titre: 'Docteur ès gènes' },
    { adn: 3500, titre: 'Professeur' }, { adn: 5000, titre: 'Maître des lignées' }, { adn: 7000, titre: 'Légende du labo' }
  ];
  const MOMENTS = { nuit: { nom: 'la nuit, entre 22 h et 6 h', de: 22, a: 6 } };

  // Créatures de départ : l'œuf du joueur, plus une Cornebrûle et une Hydrocauda (de quoi découvrir les ailes)
  const DEPART = ['Cornebrûle', 'Hydrocauda'];

  // Créatures mythiques (version 3.1) : chacune s'éveille une seule fois par joueur, quand naît au labo
  // une créature qui remplit sa recette (élément, morphologie, génération). L'œuf devient alors la mythique.
  const MYTHIQUES = [
    { id: 'phenixia', nom: 'Phénixia', code: '5133928112835520504070888490', cond: { element: 'Feu', ailes: true, niveau: 4 },
      indice: 'Fais naître un génimal de Feu avec des ailes, à la 4e génération ou plus.', texte: 'Un oiseau de braise qui renaît de ses cendres.' },
    { id: 'leviathe', nom: 'Léviathe', code: '3163220000674550856092908872', cond: { element: 'Eau', pattes: false, niveau: 5 },
      indice: 'Fais naître un génimal d\'Eau sans pattes, à la 5e génération ou plus.', texte: 'Un serpent des grands fonds, aussi vieux que les marées.' },
    { id: 'floramea', nom: 'Floraméa', code: '7315615444179280701260709566', cond: { element: 'Plante', vitalite: 85, niveau: 5 },
      indice: 'Fais naître un génimal Plante avec une vitalité d\'au moins 85, à la 5e génération ou plus.', texte: 'Partout où elle passe, la mousse repousse.' },
    { id: 'chimerix', nom: 'Chimérix', code: '2181396122833000508585928680', cond: { troisElements: true, niveau: 6 },
      indice: 'Fais naître un génimal dont la lignée mêle Feu, Eau et Plante, à la 6e génération ou plus.', texte: 'Elle porte en elle un peu de chaque élément.' }
  ];

  // Arène à paliers (version 3.4) : 20 étages, un boss tous les 5 étages, remise à zéro chaque lundi
  const ARENE = {
    etages: 20, defaitesParJour: 3,
    boss: { 5: 'phenixia', 10: 'leviathe', 15: 'floramea', 20: 'legendaire' },
    recompenses: { 5: { baie: 2 }, 10: { elixir: 1, appat: 1 }, 15: { serum: 1, baie: 2 }, 20: { adn: 150, elixir: 2 } }
  };

  const api = { ARENE, MYTHIQUES, LEGENDAIRES, PROJETS_FAMILLE, METEO, BOUTIQUE, NIVEAUX, BIOMES, POIDS_RARETE, FONDATRICES, SYNERGIES, DOMINANTS, DEPART, INCOMPATIBILITES, OBJETS, MOMENTS, MALADIES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Contenu = api;
})(typeof self !== 'undefined' ? self : this);
