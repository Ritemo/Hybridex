# Hybridex

Trouve, capture et croise des créatures dont chaque caractère est écrit dans un génome de 28 chiffres. Un jeu familial pour Mathieu, Priam et Marion, en parties séparées et asynchrones.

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

## Ce que fait l'appli (version 0.3)

- **Labo** : tes créatures (au départ ton œuf, une Cornebrûle et une Hydrocauda). Touche-en deux pour voir ce qu'elles peuvent transmettre, gène par gène, puis lance l'incubation (3 incubateurs, 4 h). L'œuf éclot même appli fermée : seule l'heure compte. L'analyseur de génome et une galerie de 50 génomes au hasard sont en bas.
- **Carnet** : ton premier œuf, les synergies découvertes (20 à trouver) et les indices (un de plus tous les 3 croisements). Réglage « Incubation rapide » pour tester en 1 minute.
- **Carte** : la carte OpenStreetMap, ta position et les créatures autour de toi. Elles dépendent du lieu (parc, forêt, eau, ville, champ), du jour et de l'heure : les nocturnes ne sortent que la nuit. Deux joueurs au même endroit le même jour voient les mêmes créatures. Aucune n'apparaît sur une route ou une voie ferrée. La capture arrive avec le ticket #8.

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

Dans l'appli : choisir son prénom, onglet **Carnet**, coller l'adresse du script et sa clé, puis **Relier cet appareil**. Le point à côté du prénom passe au vert quand la sauvegarde est à jour.

Pour vérifier : changer son nom de généticien sur le téléphone, puis ouvrir l'appli sur l'ordinateur. Le nom et le génome du premier œuf doivent être identiques.

## Gestes courants

| Je veux... | Je fais... |
| --- | --- |
| Jouer sur un nouvel appareil | J'ouvre l'appli, je choisis mon prénom, je relie l'appareil dans le Carnet |
| Prêter le téléphone à Priam | Je touche mon prénom en haut à droite, puis « Priam » (sa partie reste séparée) |
| Retrouver une partie d'hier | Dans le Drive, dossier « Hybridex secours », je copie le fichier du jour voulu à la place de celui du dossier « Hybridex » |
| Mettre à jour le script | Je recolle `sauvegarde/Code.gs`, puis *Déployer > Gérer les déploiements > Modifier > Nouvelle version* (l'adresse ne change pas) |

## En cas de problème

- **Le point à côté du prénom est rose** : la clé ou l'adresse n'est pas bonne, ou l'appareil est hors ligne. Délier puis relier l'appareil dans le Carnet.
- **« Le script ne connaît pas encore... »** : relancer `creerLesCles` dans le script.
- **Les tests ont échoué** (alerte ntfy ou croix rouge dans l'onglet *Actions*) : la dernière modification a cassé le noyau du jeu. L'appli déjà installée continue de marcher.
- **L'appli ne se met pas à jour sur le téléphone** : la fermer complètement et la rouvrir, deux fois si besoin. Les développeurs doivent changer `VERSION` dans `sw.js` et le `?v=` des scripts dans `index.html` à chaque modification.
- **« Biomes indisponibles »** sur la carte : le service gratuit Overpass est surchargé. L'appli réessaie toute seule au bout d'une minute.
- **La carte reste vide** : autoriser la localisation pour Chrome dans les réglages du téléphone.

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
| `croisement.js` | Croisements (dominance, moyenne, mutations) et créatures sauvages |
| `dessin.js` | Dessin d'une créature à partir de son génome |
| `partie.js` | Règles : créatures de départ, incubateurs, éclosion, carnet, indices |
| `carte.js` | Cases de la carte, biomes OpenStreetMap, apparitions |
| `sync.js` | Échanges avec le script de sauvegarde |
| `sw.js`, `manifest.json`, `icon.svg` | Ce qui rend l'appli installable et utilisable hors ligne |
| `sauvegarde/Code.gs` | Le script de sauvegarde à coller dans Google Apps Script |
| `tests/` | Tests (lancés à chaque envoi sur GitHub) |
| `docs/spec.md` | La spec du jeu et ses planches |
