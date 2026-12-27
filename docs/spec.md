# Hybridex : spec

20 décembre 2026 · Mathieu

## Problème et solution

Le jeu est une PWA de collection et de génétique : on trouve des créatures autour de soi grâce au GPS, on lit leur code génétique de 28 chiffres et on les croise pour faire naître des espèces nouvelles, rangées dans un arbre phylogénétique.

**Problème.** Les jeux de créatures habituels proposent un catalogue fini : une fois le bestiaire complet, il n’y a plus rien à découvrir. Les croisements y sont souvent opaques et on ne comprend pas pourquoi un bébé ressemble à ses parents.

**Solution.** Chaque créature porte un génome lisible. Le croisement suit des règles simples de dominance, avec des mutations et des synergies cachées (queue plate + corne = ailes) qui font apparaître des caractères inédits. Le joueur devient généticien : il explore, il capture, il croise, il note ses découvertes dans un carnet et voit sa lignée grandir dans l’arbre.

**Joueurs.** Mathieu, Priam et Marion, chacun avec sa sauvegarde, en parties asynchrones. Le jeu est une appli à part, construite sur le modèle habituel : PWA sur GitHub Pages et sauvegarde Google Apps Script.

## Planche 1 : le génome

![Planche 1 : lecture d'un génome et d'une synergie](planches/1-genome.png)

On lit le code deux chiffres par deux chiffres. Les gènes en pointillés valent 00 : le caractère est absent. Les gènes en couleur déclenchent ensemble une synergie cachée, qui fait pousser des ailes et rend le vol possible.

## User stories

Les stories sont regroupées par écran ; « joueur » désigne Mathieu, Priam ou Marion.

**Exploration et carte**

1. En tant que joueur, je veux voir ma position sur une carte OpenStreetMap avec les biomes autour de moi, afin de savoir où chercher.
2. En tant que joueur, je veux voir des créatures apparaître sur des points de la carte selon le biome réel (parc, forêt, eau, ville), afin que l’endroit compte.
3. En tant que joueur, je veux retrouver les mêmes créatures que Priam au même endroit le même jour, afin de chasser ensemble.
4. En tant que joueur, je veux une exploration sans GPS avec 3 rencontres par jour au maximum, afin de jouer depuis le canapé.
5. En tant que parent, je veux qu’aucune créature n’apparaisse sur une route ou une voie ferrée, afin que Priam joue en sécurité.
6. En tant que joueur, je veux que la capture ne se lance qu’à l’arrêt, afin de ne pas jouer en marchant.
7. En tant que joueur, je veux que ma position ne quitte jamais mon téléphone, afin de protéger ma vie privée.

**Premier œuf**

- En tant que nouveau joueur, je veux taper 28 chiffres au hasard pour faire naître ma première bestiole, afin qu’elle soit vraiment la mienne.

**Capture**

8. En tant que joueur, je veux un mini-jeu de capture court et simple, afin qu’attraper reste un moment de jeu sans frustration.
9. En tant que joueur, je veux voir le génome d’une créature avant de la capturer, afin de choisir celles qui m’intéressent pour mes croisements.

**Labo et croisement**

10. En tant que joueur, je veux choisir deux parents et lancer un croisement dans un des 3 incubateurs, afin de créer une nouvelle créature.
11. En tant que joueur, je veux voir avant le croisement quels gènes peuvent être transmis, afin de viser un résultat.
12. En tant que joueur, je veux une petite chance de mutation, afin d’avoir des surprises.
13. En tant que joueur, je veux une incubation de 5 min à 1 h selon les parents, et une notification à l’éclosion, afin de revenir au bon moment.
14. En tant que joueur, je veux découvrir des synergies cachées et les voir notées dans mon carnet, afin de sentir que je perce les secrets du jeu.
15. En tant que joueur, je veux des indices vagues qui se débloquent peu à peu, afin d’être guidé sans qu’on fasse le travail à ma place.

**Bestiaire et arbre**

16. En tant que joueur, je veux un bestiaire des 40 espèces fondatrices et des hybrides découverts, afin de suivre ma collection.
17. En tant que joueur, je veux voir l’arbre de lignée de mes créations (parents vers enfants), afin de comprendre d’où vient chaque créature.
18. En tant que joueur, je veux qu’une combinaison inédite de gènes structurels crée une nouvelle espèce avec un nom pseudo-latin, afin de sentir que je l’ai inventée.
19. (Retiré en 3.0 : plus de surnom ni de nom d'espèce à saisir.)

**Combat**

20. En tant que joueur, je veux un combat quotidien au tour par tour contre l’ordi, avec des stats issues du génome, afin que mes croisements servent à quelque chose.
21. En tant que joueur, je veux affronter « l’ombre » de l’équipe d’un autre joueur, afin de me mesurer à Priam ou Marion sans jouer en même temps.
22. En tant que joueur, je veux un triangle d’éléments lisible, afin de choisir mes créatures selon l’adversaire.

**Échanges**

23. En tant que joueur, je veux proposer un échange 1 contre 1 qui attend la réponse de l’autre, afin d’échanger même sans être connectés en même temps.
24. En tant que joueur, je veux prêter une créature pour un croisement sans la céder, afin d’aider un autre joueur.

**Objectifs et saisons**

25. En tant que joueur, je veux 3 objectifs tirés chaque lundi plus un gros contrat, avec une notification ntfy, afin d’avoir un but chaque semaine.
26. En tant que joueur, je veux des saisons de 8 semaines qui ouvrent une nouvelle branche de l’arbre, afin que le jeu se renouvelle.

**Transversal**

27. En tant que joueur, je veux retrouver ma partie sur téléphone et ordinateur, afin de jouer où je veux.
28. En tant que joueur, je veux un retour haptique léger seulement, afin de ne pas être gêné par des vibrations.

## Décisions de conception

### Génome

Le génome compte 28 chiffres, soit 14 gènes de 2 chiffres rangés en 3 chromosomes : morphologie, écologie et aptitudes. Pour un gène de catégorie, la dizaine fixe la catégorie et l’unité une nuance (teinte, variante, envergure). Un gène chiffré va de 00 à 99. L’appli affiche le génome sur 3 lignes, une par chromosome. Une créature a toujours un corps et une tête. Pour tous les autres gènes de catégorie, 00 signifie que le caractère est absent, et cette absence se transmet comme une forme.

| Chromosome | Gène | Chiffres | 00 | Dizaine ou valeur | Effet en jeu |
| --- | --- | --- | --- | --- | --- |
| Morphologie | G1 Corps | 1-2 | Une forme comme une autre | 10 formes (rond, allongé, massif, serpentin...) ; unité = teinte | Dessin, espèce |
| Morphologie | G2 Tête | 3-4 | Une forme comme une autre | 10 formes (crête, corne, antennes, bec...) ; unité = variante | Dessin, espèce |
| Morphologie | G3 Queue | 5-6 | Pas de queue | 10 formes (fine, touffue, plate, dard...) ; unité = motif | Dessin, synergies |
| Morphologie | G4 Pattes | 7-8 | Pas de pattes | 0 deux pattes, 1 quatre, 2 six, 3 huit, 4 nageoires, 5 tentacules, 6 griffes fouisseuses, 7 sabots, 8 palmes, 9 forme rare ; unité = longueur | Dessin, locomotion possible |
| Morphologie | G5 Ailes | 9-10 | Pas d’ailes | 0 moignons, 1 plumes, 2 membranes, 3 élytres, 4 voile planeur, 5 à 9 formes rares de saison ; unité = envergure | Vol, esquive |
| Écologie | G6 Locomotion | 11-12 | Immobile, fixée au sol | 0 marche, 1 course, 2 saut, 3 reptation, 4 fouissage, 5 nage, 6 plongée, 7 plané, 8 vol, 9 lévitation | Lieu d’apparition, esquive |
| Écologie | G7 Régime | 13-14 | Ne mange pas, vit de son élément | 0 herbivore, 1 frugivore, 2 nectarivore, 3 insectivore, 4 piscivore, 5 carnivore, 6 omnivore, 7 charognard, 8 minéralivore, 9 photosynthèse | Appât qui l’attire, chaîne alimentaire en combat |
| Écologie | G8 Élément | 15-16 | Neutre, hors triangle | 01-33 Feu, 34-66 Eau, 67-99 Plante | Triangle d’éléments, espèce |
| Écologie | G9 Rythme | 17-18 | Valeur minimale | 00-39 diurne, 40-59 crépusculaire, 60-99 nocturne | Heure d’apparition sur la carte |
| Écologie | G10 Tempérament | 19-20 | Valeur minimale | 00 docile à 99 farouche | Difficulté de capture |
| Aptitudes | G11 Taille | 21-22 | Valeur minimale | 00 minuscule à 99 colossale | Taille du dessin ; petite = esquive, grande = vitalité |
| Aptitudes | G12 Force | 23-24 | Valeur minimale | 00 à 99 | Dégâts |
| Aptitudes | G13 Vitalité | 25-26 | Valeur minimale | 00 à 99 | Points de vie |
| Aptitudes | G14 Vitesse | 27-28 | Valeur minimale | 00 à 99 | Ordre de jeu dans le tour |

Depuis la version 1.6, une espèce est définie par 5 caractères visibles : élément, forme du corps, forme de la tête, forme de la queue (ou absence) et type d’ailes (ou absence), soit 30 800 espèces (400 × 11 queues × 7 ailes). La teinte, le motif, les pattes, l’écologie et les aptitudes font varier les individus d’une même espèce. Nom commun : nom de base (fondatrice, ou élément + corps + tête, par exemple Ruisseaucroc), puis les ailes et la queue (Ruisseaucroc plumé à queue plate) ; une variante de fondatrice ne cite que ce qui change (Hydrocauda plumé, Cornebrûle sans queue). Nom latin : binôme genre + épithète pour les 40 fondatrices (Hydrorhina longus), puis un 3e mot de sous-espèce pour toutes les autres, formé des ailes et de la queue (Hydrorhina longus penniplanurus, Hydrognathus brevis velifurcatus ; terminaisons variées selon la forme ; nudus sans queue ni ailes).

**Cohérence du corps.** La locomotion codée ne s’exprime que si le corps la permet : le vol et le plané demandent des ailes, la nage et la plongée des nageoires ou des palmes, le fouissage des griffes. Une créature sans pattes (00) rampe, nage ou vole selon le reste de son corps. Si le corps ne permet pas le mode codé, la créature utilise le mode compatible le plus proche et sa fiche indique « vol (non exprimé) ». Un gène non exprimé se transmet quand même aux descendants.

### Croisement

- Chaque gène de catégorie (morphologie, locomotion, régime) vient en entier de l’un ou l’autre parent, à 50/50. Une forme marquée « dominante » dans la table des espèces passe à 75 %.
- L’élément vient d’un des deux parents, à 50/50.
- Les gènes chiffrés (rythme, tempérament, taille, force, vitalité, vitesse) valent la moyenne des parents, plus ou moins 5, entre 00 et 99.
- Mutation : 5 % de chance par croisement qu’un chiffre bouge de 1 à 3 crans.
- Avant de valider, le labo montre pour chaque gène les deux valeurs possibles et leurs chances.
- 3 incubateurs au maximum. Durée d’incubation selon l’écart entre les parents : 5 min, plus 4 min par gène qui diffère (jusqu’à 1 h environ), puis une notification à l’éclosion. Mode test : éclosion instantanée.
- Pas de monnaie, pas d’énergie, rien de payant.

### Synergies cachées

Une synergie associe deux gènes ou plus et fait apparaître un trait émergent, visible sur le dessin et utile en combat. Elle peut aussi faire apparaître un caractère absent (00). La saison 1 en compte une vingtaine, par exemple :

- Queue plate + corne : des ailes poussent même si le gène Ailes vaut 00, et la créature peut voler.
- Nageoires + Eau + plongée : branchies, la créature apparaît aussi en eau profonde.
- Photosynthèse + diurne : elle regagne des points de vie pendant les combats de jour.
- Griffes fouisseuses + minéralivore : carapace de roche, qui réduit les dégâts reçus.
- Carnivore + nocturne + farouche : chasseur nocturne, qui joue en premier la nuit.

Chaque synergie découverte est notée dans le carnet du généticien. Des indices vagues se débloquent avec les objectifs, par exemple « Ce qui fend l’eau pourrait aussi fendre l’air ».

### Espèces et noms

- 40 espèces fondatrices dessinées et nommées, sauvages sur la carte.
- Toute autre combinaison structurelle est un hybride, dessiné automatiquement à partir du génome.
- Le nom pseudo-latin est généré : un genre tiré de l’élément et de la tête (Pyro + cornis), une épithète tirée du corps (brevis), remplacée par le trait émergent s’il y en a un (Pyrocornis alatus). Les noms sont tous générés automatiquement, sans champ à remplir.
- L’arbre phylogénétique montre la lignée réelle : chaque créature est reliée à ses deux parents.

### Carte et exploration (phase 1)

- Carte OpenStreetMap affichée avec Leaflet, mention « © OpenStreetMap » visible.
- Les biomes (parc, forêt, eau, ville) viennent des données OSM d’une zone d’environ 1 km, chargées une fois par jour et gardées en cache.
- Les points d’apparition sont calculés à partir de la case de carte (environ 500 m), de la date et de la saison. Deux joueurs au même endroit le même jour voient donc les mêmes créatures, sans serveur.
- Aucun point sur une route, un chemin de fer ou dans l’eau profonde : un point trop proche est écarté.
- La capture se lance à moins de 100 m de la créature (cercle affiché autour du joueur, version 2.1.2), et seulement à l’arrêt.
- La position reste dans le téléphone : la sauvegarde ne contient que le biome et l’espèce capturée.
- Mode canapé, sans GPS : 3 rencontres par jour au maximum (appât compris) dans un biome au choix, moins variées que sur la carte.

**L’écologie sur la carte.** Le rythme fixe l’heure de sortie : les nocturnes n’apparaissent qu’après le coucher du soleil, les crépusculaires à l’aube et le soir. La locomotion fixe le lieu : les nageurs près de l’eau, les fouisseurs en forêt et dans les champs, les volants partout. Le régime fixe l’appât : un appât à fruits attire les frugivores pendant 30 minutes.

### Capture

Le mini-jeu dure moins de 10 secondes : un anneau se resserre et il faut toucher au bon moment, avec 3 essais (2 pour une rare). La fenêtre se réduit avec la rareté (★ large, ★★ moyenne, ★★★ étroite avec un anneau qui accélère), et l’anneau tourne plus vite pour une créature farouche. Environ 24 points d’apparition par case et par jour ; un point trop près d’une voie est retiré ailleurs dans la case (5 essais) au lieu d’être perdu. Une fois capturée, la créature affiche son génome complet.

### Combat

- Équipes de 3, au tour par tour.
- Les dégâts dépendent de la force, les points de vie de la vitalité et de la taille, l’ordre de jeu de la vitesse.
- Triangle d’éléments : Feu bat Plante, Plante bat Eau, Eau bat Feu (dégâts × 1,5, ou × 0,67 dans l’autre sens).
- Le vol donne l’esquive contre les attaques au sol, un carnivore gagne 10 % de dégâts contre un herbivore, et chaque trait émergent ajoute une capacité.
- Un combat contre l’ordi chaque jour. Chaque joueur enregistre une équipe de défense, qui devient son « ombre » jouée par l’ordi chez les autres.

### Échanges et prêt

- Échange 1 contre 1 asynchrone : une proposition attend dans la boîte de l’autre joueur, qui accepte ou refuse.
- Prêt pour reproduction : le génome prêté sert de parent une seule fois, la créature reste à son propriétaire.
- La boîte d’échange passe par la sauvegarde Apps Script commune.

### Objectifs et saisons

- Chaque lundi, le robot GitHub Actions tire 3 objectifs et un gros contrat, puis envoie une notification ntfy.
- Exemples d’objectifs : créer une créature avec Force ≥ 80, découvrir 2 hybrides Eau, gagner 5 combats, capturer dans 3 biomes différents.
- Récompenses : un indice de synergie, un 4e incubateur pendant 24 h, un appât qui attire une espèce rare.
- Saison de 8 semaines : chaque nouvelle saison ouvre une branche de l’arbre (un nouvel élément ou un nouveau biome), de nouvelles fondatrices et de nouvelles synergies.

### Technique et IHM

- PWA sur GitHub Pages, sauvegarde par joueur via Google Apps Script, contenu du jeu (espèces, synergies, objectifs) en JSON dans le dépôt.
- Créatures dessinées en SVG à partir du génome : le même code donne toujours la même créature. Style cartoon façon Clash Royale.
- Écran en portrait, 5 onglets : Carte, Labo, Bestiaire, Combat, Carnet (objectifs, échanges, synergies).
- Retour haptique léger seulement, à la capture et à l’éclosion.

## Planche 2 : les écrans

![Planche 2 : maquettes des écrans](planches/2-ecrans.png)

Ces maquettes de principe montrent l’organisation et non le style final : les créatures seront dessinées en cartoon à partir de leur génome. Le Carnet, 5e onglet, regroupe les objectifs, les échanges et les synergies.

## Planche 3 : l’arbre phylogénétique

![Planche 3 : arbre de lignée](planches/3-arbre.png)

L’arbre se lit de gauche à droite, des fondatrices capturées vers les hybrides créés. Toucher une créature affiche son génome et ses deux parents. Les noms sont des exemples.

## Ajouts de la version 1.2

- **Parents utilisés une seule fois** : après un croisement, les deux parents restent dans la collection (bestiaire, combats, échanges) mais ne peuvent plus être croisés.
- **Niveaux** : 1 pour une créature sauvage, de départ ou capturée ; niveau du parent le plus élevé + 1 pour un enfant. Tous les niveaux se croisent entre eux.
- **Combinaisons impossibles** sauf condition : Feu × Plante (objet Cendre fertile), volante × plongeuse (moment : la nuit, 22 h à 6 h), minuscule × colossale (objet Potion d'harmonie), fouisseuse × nageuse ou plongeuse (lieu : biome Eau, position vérifiée avec la carte). Objets gagnés en capturant (environ 1 sur 5) et avec les objectifs de la semaine ; un objet est consommé par le croisement qu'il débloque.
- **Mutations graduées** (toujours 5 % des croisements) : légère (60 %), effacement d'un caractère (15 %), inversion de deux aptitudes (15 %), doublon : une aptitude +25 et une autre -15 (10 %).
- **Espèces créées dans la nature** : registre partagé des espèces nouvelles créées au labo ; environ une créature sauvage sur cinq peut appartenir à l'une d'elles, dans le biome qui lui correspond (eau pour les nageurs et l'élément Eau, champ pour les herbivores, sinon forêt, parc ou ville selon l'élément).

## Ajouts de la version 1.3

- **Niveau** = place dans l'arbre de lignée (génération) ; l'arbre range une colonne par niveau. Tous les niveaux se croisent entre eux.
- **Maladies génétiques visibles**, lues dans le génome (même code, même créature) :
  - Trisomie d'un chromosome : deux gènes voisins identiques et présents dans le même chromosome. Morphologie : la partie du second gène est dessinée en double (+5 % d'attaque). Écologie : aura double, +10 de vitesse, -5 % d'attaque. Aptitudes : gigantisme, +15 % de points de vie, -10 de vitesse.
  - Albinisme (unités du corps et de la tête à 0) : blanc aux yeux roses, -10 % de points de vie le jour, +10 % d'esquive la nuit.
  - Mélanisme (unités à 9) : tout noir, +15 % d'esquive la nuit.
  - Yeux vairons (unités de la tête et de la queue à 7) : un œil de chaque couleur, sans effet.
  - Environ 13 % des génomes au hasard en ont au moins une ; aucune fondatrice de référence n'en a.

## Ajouts de la version 2.0

- Espèces regroupées : une espèce = élément + corps + tête + avec ou sans ailes + avec ou sans queue, soit 1 600 espèces. La forme exacte de la queue et des ailes devient une variation individuelle. Une lignée (corps + tête + élément) a 4 variantes.
- Noms : Ruisseaucroc, Ruisseaucroc ailé, Ruisseaucroc sans queue ; variantes des fondatrices nommées d'après elles (Hydrocauda ailé). Latin : binôme pour les fondatrices, puis caudatus, volucer, pinnatus ou nudus.
- 44 synergies (24 nouvelles, découvertes seulement par croisement) ; les 40 fondatrices restent les mêmes.
- Saisons à thème (Pionniers : captures, Hybrideurs : espèces, Champions : combats), qui reviennent ensuite ; objectifs allégés pour Priam.
- Labo : « Ce qui peut naître » (300 croisements simulés, espèces les plus probables, nouvelles signalées) ; à l'éclosion, ce que le bébé tient de chaque parent.
- Bestiaire : lignées avec leurs 4 variantes. Arbre de famille centré sur une créature (grands-parents, parents, elle, enfants), navigation en touchant une créature, retour, recherche et bande de choix ; « Voir sa famille » depuis la fiche. Vue d'ensemble zoomable limitée aux créatures croisées (version 2.1).
- Carnet en trois onglets, classement de la famille (script de sauvegarde version 4), tutoriel de 4 écrans, petite fête et sons désactivables pour les découvertes.

## Ajouts de la version 2.2

- Sauvegarde commune installée (script version 4).
- Carte : à toute heure, chaque point d'apparition accueille une créature qui sort à ce moment-là (diurnes le jour, crépusculaires matin et soir, nocturnes la nuit) ; d'autres créatures prennent la place quand le moment change. Les biomes d'une zone sont gardés 7 jours sur le téléphone, et une ancienne copie sert si les serveurs OpenStreetMap ne répondent pas.
- Rangs : chaque combat rapporte de l'expérience aux créatures de l'équipe (8 si victoire, 3 sinon). Novice, Aguerrie (15), Experte (40), Championne (80), Légende (150) ; +4 % de points de vie et d'attaque par rang ; socle doré, étoiles et halo sur le dessin.
- 31 succès à collectionner (Carnet > Découvertes), annoncés une seule fois.

## Ajouts de la version 2.3

- Créatures vivantes : respiration, clignement des yeux, queue qui remue, ailes qui battent, vol en lévitation ; arrêtées dans les grandes grilles et si le téléphone demande moins d'animations.
- Incubation de l'instantané à 2 h selon l'écart entre les parents (environ un couple sur six éclot tout de suite) ; éclosion mise en scène (œuf qui tremble, se fissure, éclate ; rayons dorés pour une nouvelle espèce, irisés pour une chromatique).
- Carte façon jeu : biomes teintés, fond adouci, créatures qui flottent, lueur bleue (peu communes), dorée (rares) ou irisée (chromatiques), rebond et socle doré pour celles à portée.
- Capture : décor du biome (jour ou nuit) et trois jeux tirés au hasard (anneau au rythme changeant, balancier, cible mobile) ; deux réussites d'affilée pour les rares et les chromatiques ; surprises (saut, étoile dorée qui capture d'un coup) ; la créature esquive, s'enfuit ou disparaît dans un éclat.
- Chromatiques : 1 sur 200 dans la nature et en mode canapé, 1 sur 150 à l'éclosion (1 sur 40 si un parent l'est) ; signalées par ✨ sur la carte, dans le labo, la fiche et la capture ; succès « Chromatique ! ».
- Décor discret propre à chaque écran (labo, bestiaire, combat, carnet) et cartes qui arrivent l'une après l'autre.

## Ajouts de la version 3.0

- Gènes cachés : un second exemplaire caché pour la queue, les ailes et la teinte. Chaque parent transmet au hasard son exemplaire visible ou caché ; « avec queue » domine « sans queue », « sans ailes » domine « avec ailes », la teinte la plus foncée domine. Un exemplaire caché se révèle quand il ressort chez un bébé, ou avec le séquenceur. Le labo ne compte, pour ses prévisions, que les gènes cachés déjà connus.
- ADN : gagné en capturant (5, 10 ou 20 selon la rareté, +50 si chromatique), à chaque éclosion (+3, +15 pour une espèce nouvelle), en combat (+5 ou +1), avec les objectifs (+20, contrat +40), les commandes, le projet familial (+100), le légendaire (+200) et en relâchant une créature. Niveau de généticien (10 niveaux) selon l'ADN gagné au total.
- Boutique du labo : accélérateur, appât, séquenceur, cendre fertile, potion d'harmonie, incubateur permanent (300 puis 800), sérum de mutation, fixateur ; débloqués selon le niveau.
- Commandes d'élevage : 3 par semaine (élément, ailes, queue, aptitude), jamais remplies par une fondatrice ; récompenses 60, 100 et 150 ADN ; plus simples pour Priam.
- Météo réelle (Open-Meteo) : pluie et neige favorisent l'Eau, la chaleur le Feu, le soleil la Plante, la brume les Neutres.
- Légendaire de la semaine (4 à tour de rôle, 4 000 PV communs) : un assaut automatique par jour avec son équipe ; dégâts additionnés par le script (version 5) ; seul, un tiers des PV. Récompense : 200 ADN et un bébé du légendaire.
- Projet familial de la semaine : un total commun (captures, éclosions, victoires ou espèces).
- Notification ntfy quand un œuf est prêt (script version 5, vérification toutes les 15 minutes).
- Rendu : contours teintés, texture de peau selon l'élément (braises, écailles, nervures, poils), liseré de lumière.

## Ajouts de la version 3.1

- Combat : chaque créature a 3 attaques. La frappe, toujours prête ; une attaque de son élément (Flammèche, Trombe qui ralentit, Fouet-liane qui soigne, Charge), à recharger 2 tours ; une troisième tirée de ses gènes : Piqué (volantes, impossible à esquiver), Soin (Plante et soigneuses : 25 % des PV d'une alliée), Garde (carapaces et grandes créatures : dégâts divisés par deux jusqu'au prochain tour) ou Rugissement (baisse l'attaque). Les adversaires affichent « Super efficace » ou « Résiste » face à la créature qui joue. L'ordinateur utilise les mêmes attaques. Légendaire : 3 000 PV.
- Journal d'équilibrage (Carnet > Réglages) : par jour, ADN gagné et dépensé, captures, éclosions, victoires, défaites, commandes, créatures relâchées. 30 jours gardés, sauvegardés avec la partie.
- Profil de Priam : la boutique arrive au niveau 2 de généticien, les commandes au niveau 3, les gènes cachés au niveau 4. Chaque passage de niveau est annoncé.
- Rendu : 5 styles d'yeux et une bouche de chat possible (unité du gène de la tête), silhouette plus trapue ou plus élancée (unité du gène des pattes), décor de biome derrière la créature sur sa fiche et en combat.
- Créatures mythiques : Phénixia, Léviathe, Floraméa, Chimérix. Chacune s'éveille une seule fois, dans un œuf qui remplit sa recette (élément, morphologie, génération). Elles ne vont pas dans la nature. Succès « Éveil » et « Panthéon ».
- Collection de la saison : espèces découvertes pendant la saison, médailles bronze (10), argent (25), or (50) ; les saisons passées restent affichées.
- Musique d'ambiance générée : carte, labo, combat ; réglage pour la couper.

## Ajouts de la version 3.2

- Mode passager (bouton 🚗 sur la carte, après confirmation « Je suis passager ») : en voiture, en train ou en car, la condition « être à l'arrêt » est levée. On capture comme à pied (créature à moins de 100 m, mini-jeu habituel), même en roulant. Rien n'est capturé automatiquement. Le mode s'arrête seul au bout de 6 heures (version 3.2.4 : le filet automatique de la 3.2 est retiré).
- En mode passager, sans biomes déjà en mémoire, la carte ne télécharge rien : le biome de chaque point est tiré au hasard (surtout de la campagne), toujours le même pour un point donné. La carte suit la position.
- Au-delà d'environ 25 km/h hors mode passager, un message propose ce mode.
- La position n'est plus abandonnée après une perte de signal (tunnel) : seul un refus de localisation arrête le suivi.

## Corrections de la version 3.2.3 (audit du labo)

- Le sérum de mutation faisait planter le lancement de l'incubation (aucune source de hasard fournie par l'appli) : le bouton ne faisait rien.
- La récompense du légendaire ajoutait deux fois la même créature : la copie restait dans le labo sans pouvoir être choisie, et la croiser donnait « Une créature ne se croise qu'une fois ». Les parties touchées sont réparées à l'ouverture (copie fusionnée, état « déjà croisée » conservé).
- Le compteur de numéros de créatures passe toujours après le plus grand numéro existant.
- Prêt ou échange envoyé plusieurs fois quand on touchait le bouton pendant que le serveur répondait : un seul envoi désormais, les doublons déjà reçus sont nettoyés, et le script (version 5) refuse un prêt identique encore en attente.
- Une erreur imprévue s'affiche désormais à l'écran au lieu de passer inaperçue.
- Audit automatique (tests/audit.js) : croisements avec sérum, fixateur, cendre fertile, potion ; chaque article de la boutique ; accélérateur, séquenceur ; récompense du légendaire ; partie au hasard de 3 000 actions.

## Correction de la version 3.2.5

- 4e incubateur : quand le bonus de 24 h (récompense d'objectif) expirait, sa place vide restait affichée « Libre » sans pouvoir servir. Le labo n'affiche plus que les incubateurs utilisables ; un incubateur acheté s'affiche dès l'achat, et la place bonus indique jusqu'à quand elle sert.

## Corrections de la version 3.2.6 (audit)

- Créatures qui tremblaient : toutes les créatures affichées étaient animées en même temps (147 animations dans un labo de 40 créatures) ; sur un téléphone lent, l'affichage tombait vers 20 images par seconde et les animations saccadaient. Les créatures ne bougent plus que là où on les regarde de près (fiche, combat, capture, éclosion, croisement du labo). Mesure sur processeur ralenti 6 fois : 47 ms par image avant, 16,7 ms après.
- Le pivot de la respiration suivait la boîte englobante de la créature, qui change avec les ailes et la queue : il est maintenant fixé au sol.
- Marqueurs de la carte sur un calque à part (l'ombre n'est plus redessinée à chaque image).
- Un prêt déjà reçu ne revient plus, même si le serveur le montre encore en attente (il pouvait resservir et s'annonçait à chaque synchronisation).

## Ajouts de la version 3.3

- Bouton « ✨ Meilleure équipe » (et « Meilleure défense ») dans Combats : l'appli propose les plus fortes, une équipe équilibrée (éléments différents) et une équipe à faire progresser (pas encore Championnes), avec leur puissance ; un appui choisit l'équipe.
- Option « Automatique : toujours mes 3 plus fortes » : l'équipe de combat se met à jour à chaque sauvegarde.
- Puissance affichée (⚡) sur les créatures de l'équipe et dans le choix d'une créature : PV, attaque, vitesse et rang.

## Correction de la version 3.3.1

- Prêts dans le labo : ils s'appelaient tous « Prêt de Marion » ; ils portent maintenant le nom de leur espèce, avec une mention « 🤝 Prêt de … ». Un prêt choisi seul peut être rendu (bouton « Rendre ce prêt »), sans servir.

## Ajouts de la version 3.4 (combat)

- Statuts : Flammèche peut brûler (3 tours, 5 % des PV par tour, attaque réduite), Trombe peut geler (un tour perdu), Fouet-liane peut empoisonner, Charge peut étourdir. Après un gel ou un étourdissement, 2 tours d'immunité ; un légendaire ne gèle pas. Icônes de statut sous chaque créature.
- Attaque ultime apprise au rang Experte : Fournaise (Feu, toute l'équipe adverse), Raz-de-marée (Eau, toute l'équipe et ralentit), Floraison (Plante, soigne et guérit l'équipe), Frénésie (Neutre, coup dévastateur). Recharge de 4 tours.
- Objets de combat : Baie de soin (40 % des PV) et Élixir (guérit les statuts, 15 % des PV), achetés au labo ou gagnés dans l'arène ; 2 au plus par combat, utiliser un objet prend le tour.
- Combats animés : chiffres de dégâts et de soins, secousse de la cible, élan de l'attaquant.
- Arène à paliers (Combats) : 20 étages, les mêmes adversaires pour tout le monde la même semaine, de plus en plus forts ; boss aux étages 5, 10 et 15 (les mythiques) et 20 (le légendaire de la semaine). Récompenses en ADN à chaque étage, objets aux étages des boss. 3 défaites par jour au plus ; remise à zéro chaque lundi. Succès « Gladiateur » et « Maître de l'arène ».
- Duels en famille (script version 6) : défier un autre joueur avec son équipe ; chacun joue ses tours sur son téléphone. Le script garde les deux équipes, une graine de hasard commune et la liste des coups ; chaque téléphone rejoue le combat et obtient le même résultat. Notification ntfy « À toi de jouer ». Classement des victoires et défaites. 20 ADN pour une victoire, 5 pour une défaite.
- Légendaire de la semaine : 4 000 PV (les statuts augmentent les dégâts des assauts).

## Audit de la version 3.4.1 (interface)

- Bouton retour du téléphone : il ferme la fenêtre ouverte au lieu de quitter l'appli.
- Fenêtres : on peut les fermer en glissant la poignée vers le bas ; une fenêtre ouverte juste après en avoir fermé une ne disparaît plus.
- Cibles tactiles d'au moins 44 px partout (pastille ADN, prix de la boutique, filtres du bestiaire, liens).
- Textes minuscules agrandis (badges d'élément et d'efficacité, détails des attaques, arbre).
- Animations : seulement transform et opacity (jauge du mini-jeu, points du tutoriel, pastille ADN), plus d'accélération « ease-in ».
- Icônes PNG 192 et 512 px pour l'installation sur Android.

## Ajouts de la version 3.5 (labo)

- Bouton « 💡 Suggestions de croisements » : l'appli analyse tous les croisements possibles (par petits morceaux, avec une barre de progression) et propose les meilleurs pour éveiller une mythique, remplir une commande, obtenir des espèces nouvelles, ou avoir les bébés les plus forts. Un parent ne sert qu'à une suggestion. « Choisir ce croisement » remplit le labo.
- Filtres au-dessus des créatures du labo : élément, ailées, prêts.
- Avec un parent choisi, les autres créatures sont triées des meilleurs partenaires aux impossibles, avec un indice sous chacune (✨ % d'espèce nouvelle, 📦 commande, 🌟 mythique, « Impossible »).

## Ajouts de la version 3.6

- « 🧹 Relâcher des doublons » (labo) : pour chaque espèce sauvage possédée en plus de 2 exemplaires, l'appli propose de relâcher les exemplaires en trop contre de l'ADN, en gardant les 2 plus puissants. Jamais proposées : chromatiques, équipe, défense, parents d'un œuf, créatures séquencées ou de rang Experte. Espèces communes cochées d'office ; confirmation en deux appuis.
- Astuce séquenceur : sur la fiche d'une créature et dans le labo, une carte « 💡 Astuce » propose de séquencer une créature utile dont les gènes cachés ne sont pas connus (recette de Phénixia, commande de la semaine, lignée de génération 3 ou plus), avec le bouton Séquencer ou l'endroit où en acheter.

## Version 3.6.1 : les Génimaux

- Les bestioles du jeu s'appellent désormais les **génimaux** (un génimal, des génimaux). Tous les textes de l'appli sont accordés au masculin, rangs compris : Novice, Aguerri, Expert, Champion, Légende.

## Version 3.6.2 : lettres sur les chromosomes

- Le génome de la fiche est affiché par chromosome. T = trisomie (lue dans les gènes, donc aussi sur un code tapé au labo), M = mutation survenue à la naissance (mémorisée sur le génimal, ne se transmet pas comme lettre : ce sont les gènes modifiés qui se transmettent).

## Version 3.6.3 : maladies pour tous les chromosomes

| Lettre | Maladie | Chromosome | Se lit dans le génome | Effet en combat |
| --- | --- | --- | --- | --- |
| T | Trisomie | les trois | deux gènes voisins identiques | selon le chromosome |
| A, N, V | Albinisme, mélanisme, yeux vairons | Morphologie | teintes | inchangé |
| I | Insomnie | Écologie | rythme 99 | +10 vitesse, attaque -15 % dès son 4e tour |
| L | Allergie | Écologie | élément Feu et régime 97 ou plus | +8 % attaque, -3 % PV à chacun de ses tours |
| P | Nanisme | Aptitudes | taille 00 (pas avec le gigantisme) | +10 vitesse, -10 % PV |
| F | Os fragiles | Aptitudes | force 95+ et vitalité 09- | +10 % attaque, -15 % PV |

Environ un génome tiré au hasard sur six porte au moins une maladie ; aucune fondatrice n'en a.

## Critères de validation

- **Génome déterministe** : un même code de 28 chiffres donne le même dessin, le même nom et les mêmes stats sur deux téléphones.
- **Croisement conforme** : sur 1 000 croisements simulés entre deux parents connus, chaque forme sort à 50 % (75 % si dominante) à 3 points près, et les mutations tombent à 5 % à 1 point près.
- **Synergie** : un parent à queue plate croisé avec un parent à corne peut donner un enfant ailé, et la synergie s’inscrit alors dans le carnet. Une créature codée « vol » mais sans ailes se déplace autrement et transmet quand même le gène.
- **Apparitions partagées** : deux téléphones dans la même case le même jour affichent les mêmes créatures aux mêmes points.
- **Sécurité** : sur un trajet test autour de la maison, aucun point n’apparaît sur une route ou une voie ferrée, et la capture refuse de se lancer en mouvement.
- **Vie privée** : la sauvegarde Apps Script ne contient aucune coordonnée GPS.
- **Mode canapé** : le jeu reste jouable une semaine entière sans GPS.
- **Asynchrone** : un échange proposé par Priam le soir est visible et acceptable par Mathieu le lendemain.
- **Objectifs** : le lundi matin, chaque joueur a 3 objectifs plus un contrat et reçoit une notification ntfy.

## Hors périmètre et notes

**Hors périmètre**

- Combats en temps réel et en direct entre deux téléphones
- Suivi GPS en arrière-plan, appli fermée
- Serveur dédié, comptes publics, joueurs en dehors de la famille
- Achats, publicité et monnaie payante
- Créatures posées à la main sur la carte

**Questions ouvertes**

- Nom du jeu et du dépôt GitHub
- Liste des 10 formes de corps, de tête et de queue, et des 20 synergies de la saison 1
- Durée d’incubation (de 5 min à 1 h selon les parents) à ajuster après les premiers essais
- Charge des données OSM : vérifier que le service gratuit tient une requête par jour et par joueur

**Risques**

- Le dessin automatique des hybrides doit rester beau quelle que soit la combinaison : c’est le point le plus délicat, à prototyper en premier.
- Le rythme de jeu à la campagne dépend du nombre de biomes proches : à tester autour de chez toi.
