# Hybridex

Trouve, capture et croise des génimaux (les bestioles du jeu) dont chaque caractère est écrit dans un génome de 28 chiffres. Un jeu familial pour Mathieu, Priam et Marion, en parties séparées et asynchrones.

La spec complète, avec ses planches, est dans [docs/spec.md](docs/spec.md). Les étapes de construction sont les [issues #1 à #12](../../issues).

## Comment ça marche

```
Téléphone ou ordinateur                Google Drive de Mathieu
┌──────────────────────┐   envoi    ┌──────────────────────────────┐
│ Appli Hybridex (PWA) │ ─────────> │ Script de sauvegarde          │
│ partie gardée aussi  │ <───────── │ (Google Apps Script)          │
│ sur l'appareil       │  lecture   │ dossier « Hybridex » :        │
└──────────────────────┘            │ un fichier par joueur         │
        ▲                           │ dossier « Hybridex secours » :│
        │ fichiers de l'appli       │ 7 jours de copies             │
  GitHub Pages (gratuit)            └──────────────────────────────┘
```

- L'appli fonctionne seule, sur un appareil, sans rien installer de plus.
- Le script de sauvegarde permet de retrouver **la même partie** sur le téléphone et sur l'ordinateur. Chaque joueur a sa clé secrète et sa partie.
- Quand deux appareils ne sont pas d'accord, c'est la modification la plus récente qui gagne. Un appareil neuf, ou qu'on vient de relier, reprend toujours la partie déjà enregistrée : il ne l'écrase jamais.

## Ce que fait l'appli (version 1.3)

- **Au premier lancement** : chaque joueur tape 28 chiffres au hasard, qui deviennent le code génétique de sa première bestiole.

- **Carte** : la carte OpenStreetMap, ta position et les génimaux autour de toi. Ils dépendent du lieu (parc, forêt, eau, ville, champ), du jour et de l'heure : les nocturnes ne sortent que la nuit. Deux joueurs au même endroit le même jour voient les mêmes créatures, et aucune n'apparaît sur une route ou une voie ferrée. Pour capturer : être à moins de 100 m (cercle bleu autour de toi), à l'arrêt, puis toucher l'écran quand l'anneau rose recouvre le cercle vert (3 essais, 2 pour une rare ; la fenêtre est plus courte pour les peu communes et les rares, et l'anneau va plus vite avec un génimal farouche). Raté, il s'enfuit pour la journée.
- **Mode canapé** (bouton jaune sur la carte) : 3 rencontres par jour au maximum dans le biome de ton choix, sans bouger. Un appât rend une rencontre peu commune ou rare, mais elle compte dans les 3.
- **Labo** : touche deux génimaux pour voir ce qu'ils peuvent transmettre, gène par gène, puis lance l'incubation (3 incubateurs). La durée dépend des parents : de tout de suite à 2 h, plus long quand ils sont très différents. On peut aussi croiser des génimaux chromatiques (✨), très rares. L'œuf éclot même appli fermée. Le premier qui crée une espèce nouvelle lui donne son nom. En bas : l'analyseur de génome.
- **Règles du labo** :
  - Un génimal ne se croise **qu'une fois** : ensuite il reste dans la collection (bestiaire, combats, échanges) mais n'apparaît plus dans le labo. Il faut donc capturer pour continuer à croiser.
  - **Niveaux** : la place dans l'arbre de lignée. Niveau 1 pour un génimal sauvage ou de départ, niveau du parent le plus élevé + 1 pour un enfant. Tous les niveaux se croisent entre eux (un hybride avec un hybride, ou avec un génimal de base). L'arbre range une colonne par niveau.
  - **Maladies génétiques**, visibles sur le génimal et dans sa fiche : trisomie du chromosome Morphologie (une partie du corps en double), Écologie (génimal survolté, aura double), Aptitudes (gigantisme), albinisme, mélanisme, yeux vairons, insomnie (rythme 99, petite lune), allergie (génimal de Feu au régime photosynthèse 97 ou plus, boutons rouges), nanisme (taille 00), os fragiles (force 95 ou plus et vitalité 09 ou moins, pansement). Elles se lisent dans le génome (deux gènes voisins identiques pour une trisomie), arrivent avec les croisements et les mutations, et ont des effets mêlés en combat.
  - **Combinaisons impossibles**, sauf condition : Feu × Plante (objet Cendre fertile), volante × plongeuse (la nuit, de 22 h à 6 h), minuscule × colossale (objet Potion d'harmonie), fouisseuse × nageuse (au bord de l'eau, position vérifiée avec la carte). Les objets se trouvent en capturant (environ une fois sur cinq) et avec les objectifs de la semaine.
  - **Mutations** (5 % des croisements) : légères le plus souvent (une nuance change), parfois un effacement (un caractère disparaît), une inversion (deux aptitudes s'échangent) ou un doublon (une aptitude +25, une autre -15).
  - **Espèces créées dans la nature** : une espèce nouvelle créée au labo entre au registre et peut ensuite apparaître dans la nature (environ un génimal sur cinq, dans le biome qui lui correspond), pour tous les joueurs si la sauvegarde commune est reliée.
- **Bestiaire** : les 40 fondatrices (en silhouette tant qu'on ne les a pas), tes lignées et leurs 4 variantes, et l'arbre de famille : un génimal au centre, ses parents et grands-parents au-dessus, ses enfants dessous. On touche un génimal pour le mettre au centre ; la recherche et la bande du haut permettent d'en choisir une autre. Une vue d'ensemble (zoomable) montre toutes les créatures croisées.
- **Combats** : ton équipe de 3 contre 3, au tour par tour (Feu bat Plante, Plante bat Eau, Eau bat Feu ; le plus rapide joue en premier ; les volants esquivent). Un combat du jour contre l'ordi (la première victoire rapporte un appât) et les « ombres » des autres joueurs : leur équipe de défense, jouée par l'ordi. Chaque combat donne de l'expérience aux génimaux de l'équipe : elles montent de rang (Novice, Aguerrie, Experte, Championne, Légende), gagnent 4 % de force par rang et leur dessin s'orne (socle doré, étoiles, halo).
- **Carnet**, en trois onglets :
  - *Saison* : la saison (8 semaines, avec un thème), les 3 objectifs de la semaine et le contrat (plus faciles pour Priam), le classement de la famille, les échanges et les prêts ;
  - *Découvertes* : les 31 succès, le premier œuf, les 44 synergies et les indices ;
  - *Réglages* : nom, sons, sujet ntfy pour être prévenu quand un œuf est prêt, revoir le tutoriel, sauvegarde commune, changer de joueur.
- **ADN et boutique** : la pastille 🧬 en haut montre ton ADN. On en gagne en jouant et on le dépense dans la boutique du labo (outils, incubateurs). Le niveau de généticien débloque la boutique petit à petit.
- **Génome par chromosome** : en bas de la fiche, les 28 chiffres sont rangés en trois chromosomes (Morphologie, Écologie, Aptitudes). Chaque maladie pose sa lettre sur son chromosome : **T** trisomie, **A** albinisme, **N** mélanisme, **V** yeux vairons (Morphologie), **I** insomnie, **L** allergie (Écologie), **P** nanisme, **F** os fragiles (Aptitudes). La lettre **M** marque le chromosome où le génimal a muté à sa naissance.
- **Gènes cachés** : chaque génimal peut porter une queue, des ailes ou une couleur cachées, qui peuvent ressortir chez ses bébés. La fiche montre ceux qu'on connaît ; le séquenceur les révèle tous.
- **Commandes d'élevage** (labo), **légendaire de la semaine** et **projet familial** (Carnet > Saison).
- **Suggestions de croisements** (labo) : le bouton 💡 propose les croisements les plus intéressants ; après le choix d'un parent, les meilleurs partenaires passent en premier.
- **Meilleure équipe** (Combats) : le bouton ✨ propose plusieurs équipes, ou tient l'équipe à jour automatiquement avec les 3 plus fortes.
- **Arène** (Combats) : 20 étages à gravir chaque semaine, avec des boss et des récompenses.
- **Duels en famille** (Combats) : défie un autre joueur ; chacun joue ses tours sur son téléphone.
- **Combat** : touche une des 3 attaques (4 au rang Expert) ou le sac d'objets du génimal qui joue, puis la cible. « Super efficace » s'affiche sur les adversaires que son élément bat.
- **Génimaux mythiques et collection de la saison** (Carnet > Saison) : les recettes des mythiques sont données comme des énigmes, avec la meilleure génération atteinte.
- **Journal d'équilibrage** (Carnet > Réglages) : ce que la partie rapporte et coûte chaque jour, pour régler les prix.
- **Musique d'ambiance** : se coupe dans Carnet > Réglages.
- **Mode passager** (bouton 🚗 sur la carte) : en voiture ou en train, si on ne conduit pas. On peut capturer même en roulant, comme à pied (génimal à moins de 100 m).

Les échanges, les prêts, les ombres et les noms d'espèces passent par la sauvegarde commune : il faut l'avoir installée et reliée (voir plus bas).

**Vie privée** : ta position ne quitte jamais le téléphone. Elle sert seulement à demander à OpenStreetMap (service Overpass) les parcs, bois, plans d'eau et rues de ton quartier, gardés en mémoire sur le téléphone pour la journée. La sauvegarde commune ne contient aucune coordonnée.

## Mise en route (une seule fois)

### 1. Publier l'appli

1. Sur GitHub, ouvrir le dépôt **Hybridex**, puis *Settings > Pages*.
2. Dans *Build and deployment*, choisir *Source : Deploy from a branch*, branche **main**, dossier **/ (root)**, puis *Save*.
3. Attendre une à deux minutes. L'appli est à l'adresse **https://ritemo.github.io/Hybridex/**.
4. Sur le téléphone, ouvrir cette adresse dans Chrome, puis menu ⋮ > *Ajouter à l'écran d'accueil*.

### 2. Créer le script de sauvegarde

1. Aller sur [script.google.com](https://script.google.com) avec le compte Google de Mathieu, puis *Nouveau projet*. Le renommer « Hybridex sauvegarde ».
2. Effacer le contenu de `Code.gs`, puis coller tout le fichier [sauvegarde/Code.gs](sauvegarde/Code.gs) du dépôt. Enregistrer.
3. En haut, choisir la fonction **creerLesCles**, puis *Exécuter*. Google demande une autorisation : l'accepter (le script n'utilise que le Drive de Mathieu).
4. Le *Journal d'exécution* affiche une clé pour chaque joueur, par exemple `priam : 3f9a1c0b7d2e`. Les noter et donner à chacun **sa** clé.
5. *Déployer > Nouveau déploiement*, type **Application Web** :
   - *Exécuter en tant que* : **Moi**
   - *Qui a accès* : **Tout le monde**
6. *Déployer*, puis copier l'**URL de l'application Web** (elle finit par `/exec`).
7. Vérification : ouvrir cette URL suivie de `?version=1`. La page doit afficher `"ok":true` et la liste des 3 joueurs.

### 3. Relier chaque appareil

Dans l'appli : choisir son prénom, onglet **Carnet > Réglages**, coller l'adresse du script et sa clé, puis **Relier cet appareil**. Le point à côté du prénom passe au vert quand la sauvegarde est à jour.

Pour vérifier : changer son nom de généticien sur le téléphone, puis ouvrir l'appli sur l'ordinateur. Le nom et le génome du premier œuf doivent être identiques.

## Gestes courants

| Je veux... | Je fais... |
| --- | --- |
| Jouer sur un nouvel appareil | J'ouvre l'appli, je choisis mon prénom, je relie l'appareil dans Carnet > Réglages |
| Prêter le téléphone à Priam | Je touche mon prénom en haut à droite, puis « Priam » (sa partie reste séparée) |
| Retrouver une partie d'hier | Dans le Drive, dossier « Hybridex secours », je copie le fichier du jour voulu à la place de celui du dossier « Hybridex » |
| Mettre à jour le script | Je recolle `sauvegarde/Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version* (l'adresse ne change pas). La version 6 est nécessaire pour les duels en famille ; la version 5 pour le légendaire en famille et les notifications d'éclosion (lancer une fois la fonction installerRappels dans l'éditeur Apps Script) ; la version 4 suffit pour le classement, les échanges, les prêts, les ombres et le registre des espèces créées |
| Proposer un échange | Carnet > Saison > Échanges et prêts > Proposer un échange : je choisis le joueur, son génimal, puis le mien. L'autre accepte ou refuse quand il ouvre l'appli |
| Prêter un génimal | Carnet > Prêter un génimal : son génome sert une fois de parent dans le labo de l'autre, et le génimal reste à moi |
| Ajouter une espèce ou une synergie | Une ligne dans `contenu.js` (les tests vérifient qu'elle est valide) |

## En cas de problème

- **Le point à côté du prénom est rose** : la clé ou l'adresse n'est pas bonne, ou l'appareil est hors ligne. Délier puis relier l'appareil dans Carnet > Réglages.
- **« Le script ne connaît pas encore... »** : relancer `creerLesCles` dans le script.
- **« Échanges indisponibles » ou « Ombres indisponibles »** : le script de sauvegarde est trop ancien (il faut la version 3). Le mettre à jour (voir Gestes courants).
- **Les tests ont échoué** (alerte ntfy ou croix rouge dans l'onglet *Actions*) : la dernière modification a cassé le noyau du jeu. L'appli déjà installée continue de marcher.
- **L'appli ne se met pas à jour sur le téléphone** : la fermer complètement et la rouvrir, deux fois si besoin. Les développeurs doivent changer `VERSION` dans `sw.js` et le `?v=` des scripts dans `index.html` à chaque modification.
- **« Biomes indisponibles »** sur la carte : les serveurs gratuits d'OpenStreetMap (Overpass) ne répondent pas. L'appli en essaie quatre, puis réessaie toute seule au bout d'une minute. Toucher le bandeau relance tout de suite et affiche la cause (par exemple « erreur 429 » : serveur surchargé). En attendant, le mode canapé fonctionne. Sans ces données, aucun génimal n'est posé sur la carte : c'est ce qui garantit qu'aucune n'apparaît sur une route.
- **La carte reste vide** : autoriser la localisation pour Chrome dans les réglages du téléphone.

### 4. Objectifs du lundi par notification (facultatif)

Chaque lundi vers 7 h 15, le robot GitHub annonce les objectifs de la semaine.
1. Choisir un nom de sujet ntfy avec un suffixe au hasard, par exemple `hybridex-famille-8f3k`.
2. Sur GitHub : *Settings > Secrets and variables > Actions > New repository secret*, nom **NTFY_SUJET**, valeur : ce nom.
3. Sur chaque téléphone, dans l'appli ntfy : *S'abonner* à ce sujet.
4. Pour essayer tout de suite : onglet *Actions > Objectifs du lundi > Run workflow*.

### Alerte en cas d'échec des tests (facultatif)

*Settings > Secrets and variables > Actions > New repository secret*, nom **NTFY_ALERTE**, valeur : le nom d'un sujet ntfy avec un suffixe au hasard (par exemple `hybridex-alerte-7k2q`). S'abonner à ce sujet dans l'appli ntfy.

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `index.html` | L'écran de l'appli et son style |
| `app.js` | Les écrans : joueurs, Labo, Carnet, Carte, sauvegarde |
| `core.js` | Noyau : profil, génome de départ, choix de la sauvegarde la plus récente |
| `contenu.js` | **Le contenu de la saison** : 40 espèces fondatrices, 20 synergies, formes dominantes (à modifier pour ajouter des espèces) |
| `genetique.js` | Lecture d'un génome de 28 chiffres : espèce, nom latin, caractères, synergies |
| `croisement.js` | Croisements (dominance, moyenne, mutations) et génimaux sauvages |
| `dessin.js` | Dessin d'un génimal à partir de son génome |
| `partie.js` | Règles : génimaux de départ, incubateurs, éclosion, carnet, indices |
| `carte.js` | Cases de la carte, biomes OpenStreetMap, apparitions |
| `combat.js` | Moteur de combat 3 contre 3 |
| `objectifs.js` | Objectifs de la semaine et saisons |
| `outils/objectifs.js` | Le robot du lundi (notification ntfy) |
| `sync.js` | Échanges avec le script de sauvegarde |
| `sw.js`, `manifest.json`, `icon.svg` | Ce qui rend l'appli installable et utilisable hors ligne |
| `sauvegarde/Code.gs` | Le script de sauvegarde à coller dans Google Apps Script (parties, échanges, prêts, noms d'espèces, registre des espèces créées) |
| `tests/` | Tests (lancés à chaque envoi sur GitHub) |
| `docs/spec.md` | La spec du jeu et ses planches |
