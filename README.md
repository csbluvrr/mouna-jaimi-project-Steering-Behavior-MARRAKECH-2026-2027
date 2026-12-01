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

Contrôles principaux : flèches / ZQSD pour se déplacer, clic pour aller quelque part, Espace pour interagir, Échap pour le menu, H pour le mode Debug.

---

## 10. Crédits & ressources utilisées

### Cours & théorie
- **Enseignant du cours** : **Michel Buffa** — cours *Steering Behaviors* et code de base fourni (`Vehicle`, `BehaviorManager`, exemples 1 à 10 : seek, arrival, pursue/evade, wander, path following, obstacle avoidance, boids, neuro-évolution). Ma classe `Vehicle` reprend ce code.
- **Théorie des Steering Behaviors** : Craig W. Reynolds, *Steering Behaviors For Autonomous Characters* (Game Developers Conference, 1999) et *Flocks, Herds, and Schools: A Distributed Behavioral Model* (SIGGRAPH 1987, les Boids). Ce sont les articles de référence étudiés en cours.

### Code & bibliothèques
- **Conception, programmation & IA du jeu** : Mouna Jaimi (Master IA2).
- [`p5.js`](https://p5js.org) — Processing Foundation (licence LGPL 2.1).
- [`TensorFlow.js`](https://www.tensorflow.org/js) — Google (licence Apache 2.0) : réseaux de neurones du Bunny Derby et de Hua Cheng.
- **Web Audio API** du navigateur : musiques procédurales et carillons composés pour le jeu.

### Graphismes (packs d'assets)
- [*Sprout Lands*](https://cupnooble.itch.io/sprout-lands-asset-pack) par **Cup Nooble** : tuiles, objets, UI, police pixel, émotes, plantes, animaux, cadeaux & bonbons, et le PNJ **Catboy** (licence non commerciale, crédit obligatoire).
- [*Tiny Swords*](https://pixelfrog-assets.itch.io/tiny-swords) par **Pixel Frog** : moutons, canard, flammes, accessoires d'arène.
- *Tiny Neighbours Vol. 1* par **Vryell** : villageois du hub et émotes animées.
- *Legend of Zink Asset Pack* : décors, ennemis, objets et effets de The Legend of Moo (voir `assets/minigames/legend_of_moo/zelda/LICENSE.txt`).
- *Mr. Carrot* par **caozii** (Cao Duy).
- *Minifolks — Forest Animals* : lapins, renard, oiseau, cerf. [auteur à compléter]
- *Paper UI System* par **Humble Gift** : livre-menu, parchemins, rubans et icônes (voir `assets/ui/paper_ui/License.pdf`).
- [à compléter : fonds de ciel parallaxe, curseurs, et toute autre ressource téléchargée]
- **Créations personnelles** : Moo et ses cosmétiques, écran titre Switch, cabine Photo Booth, maison secrète, recolorations des lapins et canetons. [à vérifier / compléter]

### Audio
- Effets sonores `.wav` : [source à compléter].
- Musiques : générées en Web Audio API dans `ui/SoundManager.js`.

### Personnages et univers d'autres œuvres (fan art, projet scolaire non commercial)
Tous ces personnages appartiennent à leurs auteurs et ayants droit ; ils apparaissent ici comme clins d'œil, sans aucun usage commercial.
- **Pokémon** (Onix, Scorbunny, Gengar, Caterpie, Poké Ball) — Nintendo / Game Freak / The Pokémon Company.
- **Pompompurin** — Sanrio.
- **Miffy** — Dick Bruna / Mercis.
- **The Legend of Zelda** (Link, Triforce) et **Nintendo Switch** — Nintendo.
- **Hua Cheng** (*Tian Guan Ci Fu / Heaven Official's Blessing*) et **Wei Ying & Lan Zhan** (*Mo Dao Zu Shi / Grandmaster of Demonic Cultivation*) — Mo Xiang Tong Xiu.
- **Deltarune** (Kris, Ralsei, Susie) — Toby Fox.
- **OneShot** (Niko) — Future Cat.
- **Hollow Knight** (The Knight) — Team Cherry.
- **One Piece** (Luffy, Zoro, Chopper, Law, Perona) — Eiichiro Oda / Shueisha.
- **Resident Evil 4** (Leon S. Kennedy, The Merchant) — Capcom.

### Assistants IA
Voir la section 8.
---

*Tous les personnages appartiennent à leurs propriétaires respectifs. Ils sont utilisés uniquement dans le cadre d'un projet éducatif, sans aucun but commercial.*
