# Changelog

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
