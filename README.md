# Moo's Funfair 🎡
### Fun little adventures using steering behaviors!

> **Steering Behaviors Project — EMSI Marrakech 2026–2027 — Michel Buffa**

| | |
|---|---|
| **Author** | Mouna Jaimi |
| **GitHub Repository** | [Moo's Funfair](https://github.com/csbluvrr/mouna-jaimi-project-Steering-Behavior-MARRAKECH-2026-2027) |
| **Play Online** | [PLAY!](https://csbluvrr.github.io/mouna-jaimi-project-Steering-Behavior-MARRAKECH-2026-2027/) |
| **Lil video snippet** | [WATCH!](https://www.youtube.com/watch?v=Px1XLzrLYwo) |

---

##  Welcome to Moo's Funfair!

Welcome to my game!! a little world full of wandering characters i love and tiny adventures.

I wanted to turn the concepts from our Steering Behaviors course into something fun to explore and play with. Instead of presenting algorithms as isolated exercises, I used them to create a world where characters move, interact, react, and have their own little personalities.

The funfair is the main hub, with several attractions:

- **The Legend of Moo:** a platformer adventure against Hua Cheng (the mighty fire fox mage lol), a boss with an evolving neural network.
- **PokéMoo Feast!!:** control Onix and try to catch those very uncooperative Scorbunnies (its a snake game but with my own lil twist :DDDD).
- **Catch the Purins:** herd a flock of Purins while dealing with rebellious ones and an annoying goose (don't ask why the goose i just really wanted to incorporate one).
- **Bunny Derby:** train racing bunnies using neural networks and genetic algorithms (perfect to visualize how neural networks work!!).

If you're short on time, I'd recommend starting with **The Legend of Moo** and **PokéMoo Feast!!**. I spent a lot of time making these especially fun to play!

---

## 🧠 The movement system

Most moving characters are implemented as `Vehicles`, using Reynolds' steering formula:

`steering force = desired velocity - current velocity`

Each Vehicle has a `BehaviorManager` that combines weighted behaviors, which can be activated or deactivated depending on the character's state.

The main behaviors include `seek`, `arrive`, `flee`, `pursue`, `evade`, `wander`, `avoid`, `separation`, `align`, `cohesion`, and `boundaries`.

State machines allow characters to switch between different behavior combinations, giving them more natural and varied movement.

---

## 🌳 The hub — Moo's Funfair

This is where I spent a huge amount of time trying to make the world feel alive.

I didn't want a static menu with characters waiting for you. I wanted a little funfair that kept doing its own thing, even when you weren't moving.

Moo uses keyboard steering or `arrive` when you click somewhere. Visitors have a `STROLL → PAUSE → CHAT` state machine, switching between wandering, visiting booths, and walking together.

Wei Ying and Lan Zhan (the black and white bunnies) can circle around each other or use leader following. Butterflies wander and flee from Moo, ducklings move around the pond using Boids behaviors, and balloons (if you talk to the balloon guy next to the game poster you can get balloons!!) follow her hand using `arrive` and separation.


---

## 🐍 PokéMoo Feast!!

Onix has to collect Scorbunnies. The problem? They really don't want to be collected.

You control Onix's head using the keyboard, or switch to mouse control with **M**, where it uses `arrive` to follow the cursor. Its body segments maintain a fixed distance from one another using distance constraints.

Scorbunnies wander until Onix enters their vision radius, then switch to `evade`. They also use `avoid`, `boundaries`, and an extra `avoidCorners` behavior to avoid getting trapped.

From level 3, Gengars join in using `pursue`, `wander`, and `avoid`(i'm using him as the evil guy here but i really find him adorably mischevious). There are five levels with increasing difficulty, more obstacles, and some patrolling obstacles that are Vehicles themselves.

---

## 🍮 Catch the Purins

The goal is to get **24 out of 32 Purins into the pen within 75 seconds**.

The Purins form a flock using the three Boids behaviors:

- `separation`: don't crowd each other.
- `align`: move in similar directions.
- `cohesion`: stay together.

You can herd them using the mouse's shoo bubble, which activates `flee`. Some Purins are rebellious, with stronger wandering and weaker cohesion. A goose pursues nearby Purins and happily ruins your plans.

The flock also avoids fences and the pond, and can only enter the pen through its gate.

**Technologies and concepts:** JavaScript, p5.js, Boids, `align`, `cohesion`, `separation`, `flee`, `pursue`, and `wander`.

---

## 🐰 Bunny Derby

Bunny Derby is my neuro-evolution experiment heavily based on the VoitureSuitCircuit genetic algo by Michael Buffa and Bruno Vasselle.

Each bunny casts rays onto a black-and-white track mask. The detected distances and its speed are passed to a neural network built with **TensorFlow.js**, which outputs steering and throttle values.

In training mode, a population races around the track. Fitness is based on checkpoints and time, and the best brains are copied and mutated using a genetic algorithm.

In Race Day, each lane uses either a saved neural-network brain or a simple rule-based driver. You can also place hay bales on the track, which the bunnies avoid using `avoid`.

---

## 🦊 The Legend of Moo

This is one of the biggest parts of the project: a platformer where Moo fights Hua Cheng the Fox Mage across three temples.

The temples introduce fixed platforms and bounce pads, moving platforms, and finally moving platforms with updrafts.

Moo uses platformer physics: gravity, double jumps, bounce pads, and moving platforms. She has five hearts, and winning a temple restores two hearts.

### The boomerang

The boomerang is a Vehicle. It flies straight when thrown, then uses `seek` to return to Moo with a capped steering force, creating a curved trajectory. It can ricochet off walls, crystals, and Hua Cheng by reflecting its velocity.

It can hit Hua Cheng on both the outgoing and returning journeys. He can dodge the outgoing boomerang, but doesn't notice the returning one. That's where the satisfying **"CURVE HIT!"** comes in.

### Hua Cheng's AI

Hua Cheng combines steering behaviors such as `orbitStrafe`, `pursue`, `flee`, `seek`, `evade`, and `avoid`. A state machine switches between pursuing, attacking, fleeing, seeking power-ups, and hiding.

His neural network is built with **TensorFlow.js (8 → 8 → 4)**. It receives information about Moo, nearby boomerangs, and his own health. Its outputs influence his movement, aiming, and aggression.

The network's steering force is mixed with his other behaviors rather than controlling everything on its own.

### Neuro-evolution

Between temples, Hua Cheng's brain evolves using a genetic algorithm and an island model.

The game records aspects of the player's style, such as average position, speed, and jump frequency. This information generates 12 practice situations.

Six independent islands each create 40 mutated copies per generation. The brains are evaluated on dodging, distance control, aiming, and aggression, and the best island becomes the next version of Hua Cheng's brain.

### The boss phases

- **Phase 1:** Hua Cheng fights using his steering behaviors and neural network.
- **Phase 2:** he summons 3–5 FireWisps, which use leader following to form a V formation before diving towards Moo with `pursue`.
- **Phase 3:** two moving crystals become obstacles and cover. Hua Cheng hides behind them, forcing the player to flank him.

Press **H** for debug mode to see steering vectors, the live neural network, boss states, wisp formations, and hiding positions.

---


## 🛠️ Challenges and debugging

One of my biggest challenges was getting Hua Cheng's neural network to learn distance control.

I eventually found three problems, one after another:

1. A scoring term that wasn't having any effect.
2. A weight that was too small.
3. Sigmoid saturation, which prevented the network from learning useful differences in its outputs.

I also discovered that the dodge score rewarded output magnitude even though the game used its direction. Fixing the scoring helped distance control improve from around 5.5 to between 7.6 and 11.6 out of 14.4.

This taught me that implementing an algorithm is only part of the job. Understanding how it behaves when combined with other systems is just as important!

---

## 💗 What I'm most proud of

I think my favourite part of this project was making the world feel alive.

I spent so much time on the hub, the little character interactions (a lot of them are characters i absolutely adore from a bunch of different franchises), the wandering visitors, the animals, and all the details that make the funfair feel like an actual place rather than just a menu.

I also loved making **The Legend of Moo** and **PokéMoo Feast!!**, because I got to turn the algorithms we studied into actual gameplay with aesthetics i enjoy.

I had TONS and TONS of fun making this. I hope anyone who tries it has just as much fun playing it, and maybe becomes a little curious about these algorithms too. They're genuinely interesting to work with, and I think they have a lot of exciting possibilities ahead of them!!!!!

---

## 🤖 AI assistants used

| Tool | Model | Used for |
|---|---|---|
| Gemini | neon | [design and coding assistance] |
| Claude Code (VS Code) | Claude Opus 5.5 | [design and coding assistance] |

---

## 🙏 Credits and resources

### Course and theory

- **Michel Buffa** — Steering Behaviors course and provided base code (`Vehicle`, `BehaviorManager`, and course examples).
- **Craig W. Reynolds** — *Steering Behaviors For Autonomous Characters* (1999) and *Flocks, Herds, and Schools: A Distributed Behavioral Model* (1987).

### Code and libraries

- **Mouna Jaimi** — Project design and development as well as a few drawings and main character pixel art.
- [p5.js](https://p5js.org) — Processing Foundation, LGPL 2.1.
- [TensorFlow.js](https://www.tensorflow.org/js) — Google, Apache 2.0.
- **Web Audio API** — Procedural music and chimes, implemented in `ui/SoundManager.js`.

### Graphics and assets

- [Sprout Lands](https://cupnooble.itch.io/sprout-lands-asset-pack) — Cup Nooble.
- [Tiny Swords](https://pixelfrog-assets.itch.io/tiny-swords) — Pixel Frog.
- **Tiny Neighbours Vol. 1** — Vryell.
- **Legend of Zink Asset Pack** — see `assets/minigames/legend_of_moo/zelda/LICENSE.txt`.
- **Mr. Carrot** — caozii.
- **Minifolks — Forest Animals** — [Complete author credit].
- **Paper UI System** — Humble Gift.
- Other downloaded backgrounds, cursors, and sound assets — [Complete sources].

Some elements were also created or modified for this project, including Moo and her cosmetics, the title screen, Photo Booth, secret house, and recolored animals.

### Characters and fictional universes

This is a non-commercial educational project. Characters and references belong to their respective owners:

- Pokémon — Nintendo, Game Freak, The Pokémon Company.
- Pompompurin — Sanrio.
- Miffy — Dick Bruna / Mercis.
- The Legend of Zelda and Nintendo Switch — Nintendo.
- Hua Cheng, Wei Ying, and Lan Zhan — Mo Xiang Tong Xiu.
- Deltarune — Toby Fox.
- OneShot — Future Cat.
- Hollow Knight — Team Cherry.
- One Piece — Eiichiro Oda / Shueisha.
- Resident Evil 4 — Capcom.

All third-party characters and assets remain the property of their respective owners and are included for educational, non-commercial purposes only.

---

*Thanks for visiting Moo's Funfair! May you have as much fun as i did!!*