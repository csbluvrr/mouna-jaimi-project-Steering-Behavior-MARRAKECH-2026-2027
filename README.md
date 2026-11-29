# Moo's Funfair 🎡 — Steering Behaviors & Neuro-évolution (p5.js)

> Projet EMSI Marrakech 2025/2026 — cours *Steering Behaviors* (M. Buffa), d'après l'article de Craig W. Reynolds,
> *Steering Behaviors For Autonomous Characters* (GDC 1999).
>
> **Sujets traités :** Sujet 2 (neuro-évolution TensorFlow.js : *Bunny Derby*) **et** Sujet 4 (jeu libre utilisant bien plus de 4 comportements).

| | |
|---|---|
| **Auteur(s)** | ✏️ *À compléter : noms complets (et binôme éventuel)* |
| **Jeu en ligne** | ✏️ *À compléter : lien GitHub Pages ou itch.io* |
| **Vidéo de démo** | ✏️ *À compléter : lien YouTube (1 à 2 min)* |
| **Dépôt** | https://github.com/csbluvrr/mouna-jaimi-project-Steering-Behavior-MARRAKECH-2026-2027 |

---

## 1. Le jeu en bref

Moo, l'héroïne en sweat à capuche et oreilles de lapin, se promène dans une **fête foraine pixel-art** (le *Hub*, un monde
défilant de 3 ailes). Chaque stand ouvre un mini-jeu construit autour d'une famille de comportements vus en cours.
Les mini-jeux rapportent des **tickets** et des **étoiles**, dépensés à la *Prize Boutique* pour habiller Moo
(18 accessoires + 8 sweats). Toute la progression est sauvegardée dans `localStorage`.

| Mini-jeu | Idée | Comportements / IA mis en avant |
|---|---|---|
| **Bunny Derby** | Entraîner des lapins coureurs puis parier sur une course | Réseau de neurones TF.js + algorithme génétique, capteurs par rayons, `avoid` (bottes de foin cliquées) |
| **PokéMoo Feast!!** | Snake : Onix mange les Scorbunnies qui fuient (5 niveaux) | `arrive` (mode souris), `evade`, `wander`, `avoid`, `boundaries`, `pursue` (Gengars) |
| **Catch the Purins!** | Rabattre 32 Purins dans l'enclos avec un nuage « SHOO! » | Boids (`align`, `cohesion`, `separation`), `flee`, `arrive` sur `textToPoints`, `avoid`, `pursue` (l'oie) |
| **The Legend of Moo** | Plateformer : duel contre un mage de feu | Machine à états du boss (`wander`, `pursue`, `seek`, `flee`, `evade`, `avoid`, `boundaries`), boules de feu `seek` |
| **Hub** | Parc vivant : ~30 visiteurs avec routines | `wander`, `arrive`, `separation`, `avoid`, `boundaries`, `flee` (papillons) |

---

## 2. Lancer le jeu

Le jeu charge des images et du JSON : il faut un **serveur HTTP local** (sinon erreurs CORS).

```bash
cd projet
python -m http.server 8000      # ou : npx serve .   ou l'extension Live Server de VS Code
```

Puis ouvrir http://localhost:8000. **p5.js et TensorFlow.js sont copiés en local** dans `assets/lib/` :
le jeu fonctionne sans Internet (un secours CDN est prévu si `tf.min.js` manque).
Testé sous Firefox et Edge/Chrome.

### Commandes

| Touche | Action |
|---|---|
| Flèches / WASD / ZQSD | Déplacer Moo · piloter Onix · courir (Legend of Moo) |
| Clic | Marcher jusqu'au point cliqué (Hub) · lancer un boomerang (Legend) · poser une botte de foin (Derby) |
| Espace / Entrée | Interagir, valider, sauter |
| Shift | Courir dans le Hub |
| Échap | Ouvre / ferme le livre-menu. Dans un mini-jeu, il sert de **menu Pause** : le jeu est figé et le livre s'ouvre sur la page *PAUSED* (Resume, Restart, Back to Fair…) |
| M | Hub : carte du parc (téléportation) · ailleurs : livre-menu |
| P | Hub : affiche « Today's Games » |
| **H** | **Mode debug** : vecteurs vitesse (bleu) et force (orange), rayons de vision, obstacles, panneaux de curseurs |
| T | Hub : ciel ensoleillé / coucher de soleil |
| F | Plein écran |

> Sous Firefox en plein écran, le navigateur garde la touche Échap pour quitter le plein écran
> (Chrome/Edge permettent de la capturer). Utiliser **M** pour ouvrir le livre-menu dans ce cas.

---

## 3. Architecture

Règles du cours respectées : **une classe par fichier**, **tout objet animé est un `Vehicle`** (même les obstacles
fixes, les bonus, les projectiles et les effets visuels), les comportements de base sont **tous dans `Vehicle`**,
les sous-classes ne font que les combiner.

```
projet/
├── index.html                 Ordre strict des <script> (classes de base avant sous-classes)
├── sketch.js                  setup()/draw() p5, buffer pixel-art 480x272, plein écran, routage clavier/souris
├── behaviors/BehaviorManager.js   Gestionnaire de comportements pondérés (option « bien appréciée » du cours)
├── vehicles/
│   ├── Vehicle.js             seek, arrive, flee, pursue, evade, wander, avoid, follow,
│   │                          align, cohesion, separation, boundaries + intégration d'Euler
│   ├── Obstacle.js            Vehicle à maxSpeed = 0 (peut devenir mobile : patrouilles du Snake)
│   ├── Moo.js                 Joueur (clavier = steering, clic = arrive)
│   ├── FairVisitor.js, HubButterfly.js, HubDuckling.js       Faune et visiteurs du Hub
│   ├── Caterpillar.js, CaterpillarSegment.js, GardenFruit.js, GardenPredator.js   PokéMoo Feast
│   ├── BoidDuckling.js, GrumpyGoose.js                       Catch the Purins
│   ├── DerbyBunny.js                                         Bunny Derby
│   ├── FoxBoss.js, Projectile.js, PowerUp.js                 The Legend of Moo
│   └── SparkleFX.js           Étincelles / confettis / textes flottants (eux aussi des Vehicle)
├── ai/
│   ├── NeuralNetwork.js       Réseau TF.js (topologie réglable, mutation, croisement, (dé)sérialisation)
│   ├── GeneticAlgorithm.js    Roulette + élitisme + croisement + mutation (repris de ga.js du cours)
│   └── TrackBuilder.js        Générateur de circuits (spline Catmull-Rom -> image + masque + checkpoints)
├── scenes/                    Scene (classe abstraite), SceneManager (transitions), Title, Hub, 4 mini-jeux
├── ui/                        Assets, sauvegarde, sons (musique synthétisée Web Audio), menus, boutique
└── assets/                    Graphismes, sons, police, p5.min.js, tf.min.js
```

### 3.1 La classe `Vehicle` (reprise du cours)

Chaque comportement renvoie une **force de pilotage** selon la formule de Reynolds :

```
force = limit( vitesse_désirée - vitesse_actuelle , maxForce )
acc += force ;  vel = limit(vel + acc, maxSpeed) ;  pos += vel ;  acc = 0
```

- `seek` / `arrive` : vitesse désirée vers la cible ; `arrive` la réduit linéairement dans `rayonZoneDeFreinage`.
- `flee` : vitesse désirée opposée, seulement si la menace est dans `distanceDeDetection`.
- `pursue` / `evade` : visent / fuient la position future `pos + vel × T` (T = nombre de frames de prédiction).
- `wander` : point projeté sur un cercle devant le véhicule, angle perturbé de ±`displaceRange` à chaque frame.
- `avoid` : algorithme du cours (exemple 6) : deux points devant le véhicule (`ahead`, `ahead2`) + sa position ;
  si l'un entre dans le rayon élargi de l'obstacle le plus menaçant, on pousse depuis le centre de l'obstacle.
  Seule différence : la longueur d'anticipation dépend de la vitesse (`aheadScale`) car le monde fait 480 px de large.
- `align`, `cohesion`, `separation` : règles des Boids (exemple 7), séparation pondérée par 1/d².
- `boundaries` : vitesse désirée renvoyée vers l'intérieur d'un rectangle (exemples 7 et 8).
- `follow` : suivi de chemin par projection orthogonale (exemples 5-2 / 5-3).

### 3.2 Le `BehaviorManager`

Chaque `Vehicle` possède `this.behaviors`, un gestionnaire avec `add(name, fn, weight, active)`, `remove`,
`activate`, `deactivate`, `changeWeight`, `getBehavior`, `getSteeringForce()` (somme pondérée des forces actives)
et `toJSON` / `fromJSON` pour sauvegarder les poids. Exemple (`BoidDuckling`) :

```js
this.behaviors.add('separation', (v) => v.separation(v.flockRef, 16), 1.55, false);
this.behaviors.add('fleeMouse',  (v) => v.flee(v.shooPos, v.shooRadius), 3.1, false);
// ... puis au signal "GO!" :
this.behaviors.deactivate('textArrive');
this.behaviors.activate('align'); this.behaviors.activate('cohesion'); ...
```

Les véhicules **changent dynamiquement de comportement** selon leur état (aspect « dynamique » demandé) :
les Purins passent de `TEXT_INTRO` → `FLOCK` → `IN_PEN`, les visiteurs du Hub alternent entre les jeux
`free` / `spot` / `trio` (`FairVisitor.useBehaviorSet`), le boss de Legend of Moo active un comportement par état.

---

## 4. Les mini-jeux en détail

### 4.1 Bunny Derby — neuro-évolution (Sujet 2)

Reprise de l'exemple 9 du cours (*voiture qui suit un circuit*), avec des lapins.

**Capteurs (entrées du réseau).** `rayCount` rayons en éventail de ~153° devant le lapin. Chaque rayon avance par
pas de 4 px sur le **masque du circuit** (blanc = piste) jusqu'au bord ; l'entrée vaut `distance / rayLength`
(0 = mur collé, 1 = voie libre). Une entrée supplémentaire donne la vitesse normalisée.
Entrées = `rayCount + 1`.

**Sorties.** 2 neurones sigmoïdes : *Turn* (variation de cap `(out − 0.5) × 0.28` rad/frame) et
*Throttle* (vitesse `0.75 + out × (maxSpeed − 0.75)`).

**Fonction de fitness** (`DerbyBunny.computeFitness`) : comme conseillé en cours, elle mélange distance et temps
pour favoriser les lapins rapides :

```
fitness = (checkpoints² + 1) × 1 / (1 + 0.0018 × framesVécues)  +  bonusTour
bonusTour = 400 + max(0, 800 − framesDuTour)   si un tour complet est bouclé, sinon 0
```

Le carré récompense fortement la progression ; le facteur temps départage deux lapins au même checkpoint ;
le bonus pousse à finir le tour le plus vite possible. Un lapin meurt s'il sort de la piste ou s'il ne passe
aucun checkpoint pendant 220 frames (évite les lapins qui tournent en rond).

**Algorithme génétique** (`GeneticAlgorithm.nextGeneration`) : fitness normalisées → sélection par roulette
(`pickOne`), **élitisme** (le meilleur cerveau est recopié intact), croisement 1 point dans 50 % des cas,
mutation gaussienne (σ = 0.45) de chaque poids avec la probabilité `mutationRate`.

**Condition d'arrêt** : l'entraînement s'arrête quand **≥ 60 % des lapins bouclent un tour** (« graduation »).

**Curseurs (Training Lab, touche H)** : nombre de rayons, portée de vue, taille de population, nombre de couches
cachées, neurones par couche, taux de mutation, activation (sigmoid / relu), vitesse ×1/×5/×20, pause, pas-à-pas,
génération suivante forcée. Courbe de la meilleure fitness par génération. **Brain Inspector** : graphe cliquable
du réseau du leader avec, pour chaque neurone, le détail `z = Σ(aᵢ·wᵢ) + b`.

**Sauvegarde** : bouton *Save* → le cerveau (tous les poids) **et sa configuration** sont stockés dans
`localStorage` (8 emplacements, liste déroulante pour les recharger). Export / import JSON pour échanger des cerveaux.
La configuration enregistrée est celle du cerveau lui-même (lue sur sa topologie), pas celle des curseurs du moment.

**Scénarios d'entraînement** : *Evolve* (GA normal), *Observe* (cerveaux figés), *Broom* (une « voiture-balai »
élimine les lapins qui ont plus de 4 checkpoints de retard).

**Généralisation** : 3 circuits — *Meadow Classic* (fourni), *Clover S-Curve* et *Twister Pro* générés par
`TrackBuilder` (spline Catmull-Rom → image, masque de collision et checkpoints). Un cerveau entraîné sur un circuit
peut être testé sur les autres.

**Race Day (option du sujet)** : 8 lapins au départ. Dans le panneau (H), section **Race Grid**, on choisit le
pilote de **chaque couloir** : un cerveau sauvegardé, le champion de la session, ou un *pilote à règles*
(sans réseau de neurones : il tourne vers le côté le plus dégagé — utilisé tant qu'aucun cerveau n'existe).
Le joueur parie des tickets (1er = ×3, podium = ×1.5). **Pendant la course, cliquer pose des bottes de foin** :
les lapins ajoutent alors le comportement `avoid` à la sortie de leur réseau (option du sujet).

### 4.2 PokéMoo Feast!! — Arrival, Evade (TP 3)

- **Onix** (`Caterpillar`) : au clavier, virage net façon Snake (vitesse fixée dans la direction, demi-tour
  interdit) ; en mode souris (touche C), comportement **`arrive`** vers le curseur. En debug, décocher
  « Instant Keyboard Turn » fait aussi passer le clavier par une force de steering (`keyboardSteer`) limitée par
  `maxForce` réglable. Les anneaux (`CaterpillarSegment`) suivent avec une contrainte de distance rigide.
- **Scorbunnies** (`GardenFruit`) : errance calme, puis **`evade(tête, 10)`** dès qu'Onix entre dans leur champ
  de vision, + évitement des coins, `boundaries` (murs) et `avoid` (obstacles) ; une barrière physique empêche de
  se bloquer dans les coins.
- **Bonus** (Quick Ball, Rare Candy) : `wander` (ne fuient jamais). **Toxic Orbs** : immobiles (`maxSpeed = 0`).
- **Gengars** (niveaux 3+) : `pursue` + `wander` + `avoid` + `boundaries`.
- **Obstacles patrouilleurs** : des `Obstacle` rendus mobiles, qui suivent leur point de patrouille avec `arrive`.
- 5 niveaux de difficulté croissante (nombre de proies, vitesses, rayon de vision, obstacles). Curseurs debug :
  vitesse, maxForce, rayon de freinage, écart des anneaux, vitesse/vision des proies, choix du niveau.

### 4.3 Catch the Purins! — Boids

- Compte à rebours : les 32 Purins font **`arrive`** sur les points de `font.textToPoints("3")`, "2", "1", "GO!".
- Puis volée de Boids : `align` 1.15, `cohesion` 0.95, `separation` 1.55, `wander` 0.45, **`flee` du nuage
  souris** 3.1 (rayon 60), `flee` de l'oie 2.3, `avoid` (mare, poteaux) 2.4, `boundaries` 2.2.
  4 Purins « rebelles » ont des poids différents (peu d'alignement/cohésion, beaucoup de `wander`).
- L'**oie** (`GrumpyGoose`) fait `pursue` sur le Purin libre le plus proche pour disperser le troupeau.
- Entrée dans l'enclos uniquement par la porte ; une fois dedans, les Purins passent en mode `IN_PEN`
  (`wander` lent + `boundaries` de l'enclos). Objectif : 24/32 avant le coucher du soleil (75 s).

### 4.4 The Legend of Moo — boss à machine à états

Moo est piloté par une **physique de plateformer** (gravité, double saut, plateformes traversables) : c'est un
choix de gameplay, le steering n'a pas de sens pour un saut. Toute l'IA est du côté du boss (`FoxBoss`) :

| État | Condition | Comportement actif |
|---|---|---|
| `FLEE` | PV ≤ 3 et Moo à moins de 130 px | `flee` |
| `SEEK_POWERUP` | un bonus est à moins de 170 px | `seek` |
| `PURSUE` | Moo vu, à plus de 105 px | `pursue` |
| `STRAFE_THROW` | Moo vu et proche | `flee` si < 70 px, sinon `wander` |
| `WANDER` | Moo hors du champ de vision (165 px) | `wander` |

En permanence : `evade` sur le boomerang le plus proche, `avoid` sur les piliers, `boundaries`.
35 % des boules de feu sont chercheuses (`seek` avec une très faible `maxForce`, donc esquivables).

### 4.5 Le Hub

- **Moo** : le clavier donne une vitesse désirée (force de steering avec une `maxForce` élevée pour rester
  réactif), le clic déclenche `arrive` vers le point cliqué ; collision par glissement contre le décor.
- **Visiteurs** (`FairVisitor`) : routine STROLL → PAUSE (admire une attraction, émote) → CHAT (deux visiteurs qui
  se croisent s'arrêtent pour discuter). Trois jeux de comportements via le BehaviorManager : `free`
  (`wander` + `boundaries`), `spot` (`arrive` vers une attraction peu fréquentée) et `trio` (le trio Kris / Ralsei /
  Susie marche en formation avec `arrive` + `separation`), toujours avec `avoid` et `separation`.
- **Papillons** : `wander` + `flee` (Moo) + `boundaries` de leur aile. **Canetons** : `wander` + `separation` +
  `boundaries` de la mare.

---

## 5. Réglages et choix techniques

- **Pixel-art net** : tout est dessiné dans un buffer `createGraphics` 480×272 (`pixelDensity(1)`, pas de lissage),
  agrandi sur le canvas. Les textes sont redessinés en haute définition par-dessus (`PixelUI.flushText`).
- **Performance du Derby** : appeler `model.predict()` de TF.js pour 45 lapins × 20 pas par frame était trop lent.
  Les poids sont donc copiés une fois dans des `Float32Array` (`syncWeightsCache`) et la propagation avant est
  calculée à la main — mathématiquement identique, sans allocation de tenseur. TF.js reste utilisé pour créer,
  copier, muter, croiser et sérialiser les modèles. Budget de 10 ms par frame en vitesse ×20.
- **Ramasse-miettes** : capteurs et sorties dans des tampons pré-alloués, tests de proximité en distance au carré.
- **Sons** : effets `.wav` + une musique différente par lieu, synthétisée en Web Audio (aucun fichier musical).

---

## 6. MON EXPÉRIENCE

> ✏️ **Section personnelle à écrire par l'auteur** (pourquoi ce jeu, comportements choisis, réglages,
> difficultés rencontrées et solutions). Pistes tirées du code, à reformuler avec vos propres mots :
>
> - Pourquoi une fête foraine : un hub qui relie plusieurs mini-jeux permet de montrer chaque famille de
>   comportements du cours dans un contexte de jeu différent.
> - Réglage des Boids : trouver l'équilibre entre `flee` (nuage souris) et `cohesion` pour que le troupeau reste
>   groupé sans être impossible à guider ; ajout d'un léger biais pour que les Purins n'entrent pas seuls.
> - Le Derby était trop lent avec `predict()` de TF.js → propagation avant manuelle sur les poids en cache.
> - Les Scorbunnies se coinçaient dans les coins → répulsion des coins + barrière physique.
> - Choix de la fonction de fitness (progression² × facteur temps + bonus de tour).

---

## 7. Outils utilisés

- **IDE** : ✏️ *à compléter (ex. VS Code + Live Server)*
- **Assistants IA** : ✏️ *à compléter (outils et modèles utilisés, et pour quoi)*. Les fichiers d'instructions
  donnés aux assistants (`CLAUDE.md`, `GEMINI.md`, `AGENTS.md`, `CODEX.md`, `ARCHITECTURE.md`) sont dans le dépôt
  du cours parent.
- **Bibliothèques** : p5.js, TensorFlow.js 4.17.0.

## 8. Crédits

- Code du cours : Michel Buffa (Master IA2 / EMSI) — `Vehicle`, exemples 1 à 10 ; Craig W. Reynolds (GDC 1999).
- Graphismes : *Sprout Lands* (Cup Nooble), *Tiny Swords* (Pixel Frog), *Minifolks*, *Tiny Neighbours*,
  *Legend of Zink Asset Pack*, *Paper UI* (Humble Gift), packs de lapins, renard et PNJ (voir `assets/docs/CREDITS.txt`).
- Personnages invités (Pokémon, Pompompurin, Deltarune, OneShot, Hollow Knight, Zelda, One Piece) : propriété de
  leurs ayants droit, utilisés uniquement dans ce projet scolaire non commercial.
