# Taquin

**La case libre.**

Le taquin classique, en grand et sans compte. Quinze tuiles numérotées, une case vide, cinq niveaux et un chrono. Tout tourne dans le navigateur.

Joue ici : [games.hylst.fr/taquin/](https://games.hylst.fr/taquin/)

![Taquin](og-image.png)

## Comment on joue

Le plateau est une grille de 4 sur 4. Les tuiles portent les nombres de 1 à 15, dans le désordre, et une case reste libre. Le but est de remettre les nombres dans l'ordre, de 1 à 15, avec la case vide en bas à droite.

Deux façons de jouer :

- **À la souris ou au doigt** : cliquez une tuile alignée avec la case vide. Toutes les tuiles entre les deux glissent d'un cran.
- **Au clavier** : les flèches font glisser la tuile voisine dans la case vide.

Le chrono démarre au premier déplacement. Les tuiles bien placées passent au vert. Le bouton Annuler, ou Ctrl+Z, revient sur le dernier coup.

## Les cinq niveaux

| Niveau | Mélange | Objectif |
|---|---|---|
| Initiation | 24 coups | 55 coups |
| Concentration | 54 coups | 95 coups |
| Stratégie | 92 coups | 140 coups |
| Maîtrise | 150 coups | 210 coups |
| Expert | 240 coups | 300 coups |

Le mélange part toujours du plateau résolu et n'applique que des coups légaux : chaque partie est donc soluble. L'objectif est une indication de rythme, pas une limite.

## Ce qu'il y a dedans

- Cinq niveaux, du mélange doux au brassage long.
- Chrono, compteur de coups et progression en tuiles bien placées.
- Records locaux par niveau, conservés dans le navigateur.
- Annulation, son des tuiles et ambiance musicale générée à la volée.
- Plein écran, clavier et tactile.
- Aucune requête réseau pendant la partie, aucun compte, aucun cookie.

## Technique

- React 19, TypeScript, Vite 7 et Tailwind CSS 4.
- Build en un seul fichier `index.html`, sans dépendance à l'exécution.
- Le son et la musique sont fabriqués avec l'API Web Audio, sans fichier audio.
- Les records utilisent `localStorage`, sous les clés `taquin-hylst-record-<niveau>`.

```bash
npm ci
npm run build
```

Le build sort dans `dist/`. Le fichier `index.html` suffit pour jouer. Vite recopie les icônes référencées dans le HTML avec un nom hashé ; `og-image.png` et `icon.webp` accompagnent la publication.

## Structure

```
src/App.tsx      interface, niveaux, sons, records
src/puzzle.ts    plateau, coups légaux, mélange, solubilité
src/index.css    thème, animations, mouvement réduit
```

## Licence

AGPL-3.0-or-later. Voir `LICENSE`.

Jeu créé par Geoffroy (Hylst) avec l'aide d'une IA.
