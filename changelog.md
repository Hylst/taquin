# Changelog

## 1.1.0 - 2026-12-30

- Défi du jour déterministe et daté : niveau cyclé sur les cinq niveaux, plateau identique pour tout le monde, résultat conservé par date, série de jours consécutifs.
- Médailles d'or, d'argent et de bronze selon le nombre de coups, affichées pendant la partie, sur la victoire et dans les statistiques.
- Statistiques persistantes par niveau (parties résolues, meilleure médaille, coups et temps cumulés), dans la clé versionnée `taquin-hylst-stats-v1`.
- Boucle de relance clarifiée : Rejouer, Niveau suivant et Relancer le défi restent sur le mode courant.
- Accessibilité : hiérarchie des titres corrigée (`heading-order`), nouveaux panneaux nommés.
- Tests : 24 tests Vitest et 5 parcours Playwright dont axe-core mobile 320 x 568, 390 x 844 et 844 x 390.
- Les records historiques `taquin-hylst-record-<niveau>` sont conservés et inchangés.

## 1.0.0 - 2026-11-25

Première version publique, reprise du prototype `interactive-15-puzzle-game`.

- Plateau 4 sur 4, quinze tuiles, case vide.
- Cinq niveaux : Initiation, Concentration, Stratégie, Maîtrise, Expert.
- Glissement multiple à la souris ou au doigt, déplacement simple aux flèches.
- Chrono au premier coup, compteur de coups, progression et objectif par niveau.
- Records locaux par niveau dans `localStorage`, annulation et Ctrl+Z.
- Son des tuiles, ambiance musicale générée avec Web Audio, plein écran.
- Mise en page responsive, clavier et tactile, mouvement réduit respecté.

Corrections apportées au prototype :

- progression à zéro avant le mélange, au lieu de 100 % sur le plateau résolu ;
- chrono rafraîchi une fois par seconde au lieu de chaque image ;
- sauvegarde des records protégée contre un stockage plein ou bloqué ;
- rôles ARIA corrigés, boutons de son et musique annoncés comme bascules ;
- libellés de niveau montrant l'objectif en coups plutôt que la profondeur de mélange ;
- bouton plein écran masqué quand le navigateur ne le permet pas ;
- effets de bord retirés de la mise à jour d'état du compteur de coups.
