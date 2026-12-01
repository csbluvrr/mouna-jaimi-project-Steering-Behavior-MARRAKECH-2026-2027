# Moo's Funfair 🎡

> Projet Steering Behaviors – EMSI Marrakech 2026-2027 – M. Buffa

| | |
|---|---|
| **Autrice** | [ton nom complet] |
| **Repository GitHub** | https://github.com/csbluvrr/mouna-jaimi-project-Steering-Behavior-MARRAKECH-2026-2027 |
| **Jeu en ligne** | [lien GitHub Pages ou itch.io] |
| **Vidéo PokéMoo Feast!!** (1 min) | [lien YouTube] |
| **Vidéo The Legend of Moo** (1 min) | [lien YouTube] |
| **Vidéo tour de la fête** (optionnelle) | [lien YouTube] |

---

## 1. À regarder en priorité

[En 2-3 phrases : quels sont les deux jeux sur lesquels tu as mis le plus d'effort, et pourquoi il faut commencer par eux.]

1. **The Legend of Moo** (stand Legend, dans le hub)
2. **PokéMoo Feast!!** (stand PokéMoo)
3. Le reste : la fête foraine (hub), Catch the Purins, Bunny Derby, la maison secrète

Astuce : la touche **H** (mode Debug) affiche les vecteurs de force, les états des personnages et le réseau de neurones en direct.

---

## 2. Ce que j'ai fait

[Décris le projet en quelques phrases : une fête foraine où chaque stand est un mini-jeu. Pourquoi ce thème ? Pourquoi Moo ?]

Règle d'architecture respectée : **tout ce qui bouge est un `Vehicle`** (même les obstacles et les particules), et chaque déplacement utilise la formule de Reynolds : *force = vitesse désirée − vitesse actuelle*. Chaque Vehicle a un **BehaviorManager** qui additionne des comportements pondérés qu'on active ou désactive.

### The Legend of Moo

| Élément | Comportements |
|---|---|
| Hua Cheng (boss) | orbite, `pursue`, `flee`, `seek` (vole les bonus), `evade` + dash, `hide`, `avoid`, `boundaries` + force choisie par un réseau de neurones |
| Réseau de neurones | TF.js 8 → 8 → 4, évolué entre les niveaux par algorithme génétique (6 îles × 40 mutants) sur le style de jeu du joueur |
| Boomerang | `seek` de retour avec maxForce limitée → trajectoire en arc ; ricochet par réflexion de la vitesse |
| Wisps (phase 2) | leader following : `arrive` en formation en V + `separation` + `align` + `evade` de la route du leader, puis `pursue` en piqué |
| Cristaux (phase 3) | obstacles qui sont des Vehicles : `arrive` depuis le sol puis patrouille ; le boss se cache derrière (`hide`) |

[Explique avec tes mots comment se passe un combat, du début à la fin.]

### PokéMoo Feast!!

| Élément | Comportements |
|---|---|
| Onix (tête) | clavier, ou `arrive` vers la souris (touche M) |
| Corps d'Onix | segments à distance fixe (contrainte de distance, comme le TP 3) |
| Scorbunnies | `wander`, puis `evade` quand Onix entre dans leur champ de vision, + `avoidCorners`, `avoid`, `boundaries` |
| Gengars (niveau 3+) | `pursue` + `wander` + `avoid` |
| Obstacles | certains patrouillent (ce sont aussi des Vehicles) |

[Explique avec tes mots ce qui change d'un niveau à l'autre.]

### Le reste (rapidement)

| Jeu / zone | Comportements principaux |
|---|---|
| Hub | Moo (`arrive` au clic), visiteurs (state machine `wander` / `arrive` / groupe), Wei Ying & Lan Zhan (cercles puis leader following), papillons (`flee`), ballons (`arrive` + `separation`) |
| Catch the Purins | Boids (`align`, `cohesion`, `separation`) + `flee` de la souris, oie en `pursue`, intro "3 2 1 GO" en `arrive` |
| Bunny Derby | lapins à capteurs (rayons) + réseau de neurones TF.js entraîné par algorithme génétique, `avoid` des bottes de foin |
| Maison secrète | Pompompurin en leader following, lapins en `wander` + `separation`, Scorbunny en `flee` |

---

## 3. Pourquoi je l'ai fait comme ça

[Pourquoi une fête foraine ? Pourquoi Pokémon, Pompompurin, Zelda… ? Pourquoi ajouter un réseau de neurones au boss au lieu de simples comportements ?]

---

## 4. Points remarquables

[Choisis 3 ou 4 choses dont tu veux qu'il se souvienne, et explique-les en une ou deux phrases chacune. Par exemple : le boomerang en arc, les phases du boss, l'écran d'évolution entre les niveaux, le mode Debug…]

---

## 5. Ce qui m'a pris le plus de temps / le plus de difficultés

[Raconte avec tes mots. Quelques vrais problèmes du projet si tu veux t'en servir :]
- [Les wisps mouraient dès leur apparition à cause des boomerangs déjà en vol → je les ai rendus invulnérables en formation, vulnérables seulement quand ils attaquent]
- [Les cristaux ne protégeaient pas le boss (l'élan du boomerang le faisait passer derrière) → vrai ricochet par réflexion de la vitesse]
- [Le réseau n'apprenait jamais à gérer sa distance : le score récompensait la taille de la sortie au lieu de sa direction, les sigmoïdes saturaient → corrigé en notant seulement la direction]
- [Équilibrage du boomerang : la première version touchait 0 fois sur 51 lancers]
- [autre chose qui t'a pris du temps]

---

## 6. Ce dont je suis le plus fière

[Ta réponse.]

---

## 7. Versions ratées / intermédiaires

[Ajoute des screenshots ou des GIFs, avec une phrase pour chacun. Idées : les anciennes versions des cosmétiques, les premières versions de Zaynab, le premier boomerang, les wisps avant la correction. Tu peux retrouver les anciennes versions dans l'historique Git.]

![description](docs/screenshots/[fichier].png)

---

## 8. Assistants IA utilisés

| Outil | Modèle | Utilisé pour |
|---|---|---|
| Gemini | [nom exact du modèle] | [à quoi tu l'as utilisé] |
| Claude Code (VS Code) | Claude Opus 5.5 | [ex. : code, débogage, tests automatisés, équilibrage, refontes visuelles] |
| [autre ?] | | |

[Une phrase sur ta façon de travailler avec ces outils : qu'est-ce que tu as décidé toi-même, qu'est-ce que tu as dû corriger ou refaire ?]

---

## 9. Lancer le jeu en local

1. Cloner le repository
2. Lancer un serveur local dans le dossier (par ex. Live Server dans VS Code, ou `npx serve .`)
3. Ouvrir `index.html` (testé sur Firefox)

Contrôles principaux : flèches / ZQSD pour se déplacer, `Shift` pour alterner marche/course, clic pour aller quelque part, `Espace` pour interagir, `Tab` pour le Book Menu, `M` pour la carte, `H` pour le mode Debug.

---

## 10. Crédits & Ressources utilisées

- **Conception, Steering AI & Art personnalisé** : Mouna Jaimi (Master IA2) — Moo & ses cosmétiques, écran titre Switch, cabine Photo Booth, cottage secret & décor Miffy.
- **Cours & Bibliothèques** : Steering Behaviors (Craig Reynolds, cours de M. Buffa), `p5.js`, `TensorFlow.js`, Web Audio API (synthétiseur multi-pistes original & carillons doux).
- **Décors, Tuiles & Interfaces UI** :
  - *Sprout Lands* (tuiles, police pixel & UI) par Cup Nooble
  - *Humble Gift — Paper UI System* (Book Menu, parchemins, rubans & icônes)
  - *Tiny Swords* (accessoires d'arène & effets)
- **PNJ, Mascottes & Animaux** : *Tiny Neighbours Vol. 1* (villageois & émotes animées), *Minifolks*, *Mr. Carrot*, *Catboy*, renard (Hua Cheng), lapins (Wei Ying & Lan Zhan), canetons et faune ambiante.
- **Mini-Jeux** : sprites *Pokémon* (Caterpie, Scorbunny, Gengar), *Pompompurin* (Sanrio), *Legend of Zink* (arènes & effets).
- **Invités Crossover** : *Deltarune* (Kris, Ralsei, Susie), *OneShot* (Niko), *Hollow Knight* (The Knight), *The Legend of Zelda* (Link), *One Piece* (Luffy, Zoro, Chopper, Law, Perona), *Resident Evil 4* (Leon S. Kennedy & The Merchant).
- **Audio** : compositions procédurales Web Audio API + pack d'effets sonores rétro (`.wav`).
