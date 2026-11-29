/**
 * Mini-jeu 3 : Duckling Herder (Boids + textToPoints).
 * - Intro : les 32 Purins volent en arrive() sur les points de textToPoints
 *   pour former "3", "2", "1", "GO!" puis éclatent en mode Boids.
 * - Volée : align + cohesion + separation + flee (bulle souris "shoo") + avoid + arrive(enclos).
 * - Quelques canetons rebelles (wander fort) + 1 oie grognon (pursue + wander).
 * - Objectif : rentrer au moins 24/32 Purins dans l'enclos avant le coucher du soleil (75s).
 */
class DucklingScene extends Scene {
  constructor(game) {
    super(game);
    this.state = 'INTRO_CARD'; // 'INTRO_CARD' | 'COUNTDOWN' | 'PLAYING' | 'WIN' | 'TIMEUP' (pause = livre-menu)
    this.seenIntro = false;

    this.totalDucklings = 32;
    this.goalCount = 24;
    this.totalTime = 75;
    this.timeLeft = this.totalTime;
    this.inPenCount = 0;

    this.ducklings = [];
    this.goose = null;
    this.obstacles = [];
    this.fx = [];

    // Compte à rebours textToPoints ("3", "2", "1", "GO!") — ultra lisible avec 32 canetons !
    this.countdownSteps = ['3', '2', '1', 'GO!'];
    this.countdownIdx = 0;
    this.countdownTimer = 0;

    this.penRect = { x: 368, y: 84, w: 96, h: 108 };
    this.pond = { x: 118, y: 176, rx: 34, ry: 20 };

    this.earnedStars = 0;
    this.earnedTickets = 0;

    this.startBtn = { x: 185, y: 182, w: 110, h: 22 };
    this.retryEndBtn = PixelUI.RESULT_BTNS[0];
    this.hubEndBtn = PixelUI.RESULT_BTNS[1];
  }

  init() {
    this.game.sound.playMusic('ducklings');
    this.game.sound.playSfx('jingle_ducklings', 0.7);
    this.resetRound(!this.seenIntro);
  }

  resetRound(showIntro = false) {
    this.state = showIntro ? 'INTRO_CARD' : 'COUNTDOWN';
    this.timeLeft = this.totalTime;
    this.inPenCount = 0;
    this.fx = [];
    this.countdownIdx = 0;
    this.countdownTimer = 0;

    // Obstacles circulaires : mare + coins/murs de l'enclos (sauf la porte ouverte à gauche !)
    this.obstacles = [
      new Obstacle(this.pond.x, this.pond.y, 26, 'pond'),
      new Obstacle(this.penRect.x, this.penRect.y + 8, 9, 'fence'),
      new Obstacle(this.penRect.x, this.penRect.y + this.penRect.h - 8, 9, 'fence'),
      new Obstacle(this.penRect.x + 48, this.penRect.y, 12, 'fence'),
      new Obstacle(this.penRect.x + 48, this.penRect.y + this.penRect.h, 12, 'fence')
    ];

    // Créer les 32 canetons sur la moitié gauche du pré (loin de l'enclos) dont 4 rebelles
    this.ducklings = [];
    for (let i = 0; i < this.totalDucklings; i++) {
      const isRebel = i >= this.totalDucklings - 4;
      const d = new BoidDuckling(random(30, 260), random(42, 232), this.game.assets, isRebel);
      this.ducklings.push(d);
    }

    // Une oie grognon patrouille dans le pré
    this.goose = new GrumpyGoose(96, 86, this.game.assets);

    this.assignTextTargets(this.countdownSteps[0]);
  }

  /**
   * Utilise textToPoints() sur la police pixel (cf. cours slide 24) pour
   * répartir les 32 canetons bien espacés sur "3", "2", "1", "GO!".
   */
  assignTextTargets(word) {
    const font = this.game.assets.font;
    let pts = [];
    if (font && typeof font.textToPoints === 'function') {
      const sz = word.length > 1 ? 74 : 102;
      const bounds = font.textBounds(word, 0, 0, sz);
      const tx = 192 - bounds.w / 2;
      const ty = 148 + bounds.h / 2;
      pts = font.textToPoints(word, tx, ty, sz, { sampleFactor: 0.35 });
    }

    if (pts.length === 0) {
      for (let i = 0; i < this.ducklings.length; i++) {
        const a = (TWO_PI * i) / this.ducklings.length;
        pts.push({ x: 192 + Math.cos(a) * 44, y: 140 + Math.sin(a) * 36 });
      }
    }

    for (let i = 0; i < this.ducklings.length; i++) {
      const p = pts[Math.floor((i * pts.length) / this.ducklings.length)];
      this.ducklings[i].textTarget.set(p.x, p.y);
    }
  }

  update() {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].update();
      if (this.fx[i].isDead) this.fx.splice(i, 1);
    }

    if (this.state === 'INTRO_CARD') return;

    // Phase d'intro textToPoints ("3" -> "2" -> "1" -> "START!")
    if (this.state === 'COUNTDOWN') {
      this.countdownTimer++;
      const { mx, my } = this.game.getMouseBufferPos();
      const shoo = createVector(mx, my);
      for (const d of this.ducklings) {
        d.step(this.ducklings, this.obstacles, shoo, null);
      }

      if (this.countdownTimer >= 52) {
        this.countdownTimer = 0;
        this.countdownIdx++;
        if (this.countdownIdx < this.countdownSteps.length) {
          this.game.sound.playSfx('countdown_tick', 0.7);
          this.assignTextTargets(this.countdownSteps[this.countdownIdx]);
        } else {
          // Début de la partie : tous les canetons éclatent en mode Boids !
          this.game.sound.playSfx('squeak_double_2', 0.8);
          this.state = 'PLAYING';
          for (const d of this.ducklings) {
            d.startFlockMode();
          }
        }
      }
      return;
    }

    if (this.state === 'WIN' || this.state === 'TIMEUP') {
      // Les canetons dans l'enclos continuent de sautiller joyeusement
      const noShoo = createVector(-999, -999);
      for (const d of this.ducklings) {
        if (d.mode === 'IN_PEN') d.step(this.ducklings, this.obstacles, noShoo, null);
      }
      return;
    }

    // Phase PLAYING : chrono de coucher du soleil
    this.timeLeft = Math.max(0, this.timeLeft - deltaTime / 1000);
    if (this.timeLeft <= 0) {
      this.finishRound(this.inPenCount >= this.goalCount);
      return;
    }

    const { mx, my } = this.game.getMouseBufferPos();
    const shooPos = createVector(mx, my);

    this.goose.step(this.ducklings, this.obstacles);

    for (const d of this.ducklings) {
      const justEntered = d.step(this.ducklings, this.obstacles, shooPos, this.goose);
      if (justEntered) {
        this.inPenCount++;
        this.game.sound.playSfx('squeak_1', 0.7);
        this.fx.push(new SparkleFX(d.pos.x, d.pos.y - 6, 'text', '+1', color(223, 240, 187)));
        for (let k = 0; k < 4; k++) {
          this.fx.push(new SparkleFX(d.pos.x, d.pos.y, 'sparkle'));
        }
      }
    }

    // Victoire immédiate si tous les Purins sont rentrés !
    if (this.inPenCount >= this.totalDucklings) {
      this.finishRound(true);
    }
  }

  finishRound(won) {
    if (won) {
      this.state = 'WIN';
      if (this.inPenCount >= this.totalDucklings - 2 || this.timeLeft >= 20) {
        this.earnedStars = 3;
        this.earnedTickets = 16;
      } else if (this.inPenCount >= this.goalCount + 3 || this.timeLeft >= 10) {
        this.earnedStars = 2;
        this.earnedTickets = 11;
      } else {
        this.earnedStars = 1;
        this.earnedTickets = 7;
      }
      this.game.save.recordGameResult('ducklings', this.earnedStars, this.earnedTickets);
      this.game.sound.playSfx('success_bell', 0.9);
      for (let i = 0; i < 24; i++) {
        this.fx.push(new SparkleFX(this.penRect.x + 48, this.penRect.y + 40, 'confetti'));
      }
    } else {
      this.state = 'TIMEUP';
      this.earnedStars = 0;
      this.earnedTickets = 2;
      this.game.save.addTickets(this.earnedTickets);
      this.game.sound.playSfx('fail_soft_2', 0.8);
    }
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;

    // 1. Pré + transition de ciel vers le crépuscule selon le temps restant
    this.drawPasture(g);

    // 2. Enclos des canetons (à droite, porte ouverte à gauche)
    this.drawPen(g);

    // Silhouette douce du chiffre/mot pendant le compte à rebours textToPoints pour une lisibilité parfaite
    if (this.state === 'COUNTDOWN') {
      const word = this.countdownSteps[this.countdownIdx] || '';
      g.push();
      g.textFont('Verdana, Trebuchet MS, sans-serif');
      g.textStyle(BOLD);
      g.textAlign(CENTER, CENTER);
      g.textSize(word.length > 1 ? 66 : 92);
      g.noStroke();
      g.fill(255, 250, 215, 72);
      g.text(word, 192, 146);
      g.pop();
    }

    // 3. Oie grognon + canetons
    if (this.state !== 'COUNTDOWN') {
      this.goose.show(g);
    }
    for (const d of this.ducklings) {
      d.show(g);
    }

    // 4. Nuage mignon "SHOO!" autour de la souris pendant le jeu
    if (this.state === 'PLAYING') {
      const { mx, my } = this.game.getMouseBufferPos();
      this.drawShooCloud(g, Math.round(mx), Math.round(my));
    }

    // 5. Effets visuels
    for (const fx of this.fx) {
      fx.show(g, assets);
    }

    // 6. Teinte douce de coucher de soleil progressive
    const duskRatio = 1 - this.timeLeft / this.totalTime;
    if (duskRatio > 0.15) {
      g.noStroke();
      g.fill(120, 62, 118, Math.round((duskRatio - 0.15) * 95));
      g.rect(0, 0, 480, 272);
    }

    // 7. Debug [H]
    if (Vehicle.debug) {
      for (const obs of this.obstacles) obs.showDebug(g);
      PixelUI.drawTag(g, font, 'DEBUG [H]: Boids + flee + avoid', 378, 266, g.color(223, 240, 187));
    }

    // 8. HUD + Overlays
    this.drawHud(g);
    if (this.state === 'COUNTDOWN') {
      PixelUI.drawTag(g, font, "Get ready! Herd Purins into Moo's Purin Farm ->", 240, 256, g.color(247, 235, 170));
    } else if (this.state === 'INTRO_CARD') {
      this.drawIntroCard(g);
    } else if (this.state === 'WIN' || this.state === 'TIMEUP') {
      PixelUI.flushLayer(g);
      this.drawEndCard(g);
    }
  }

  /** Dessine le nuage doux et animé "SHOO!" qui suit la souris pour guider les Pompompurins. */
  drawShooCloud(g, cx, cy) {
    const bob = Math.round(Math.sin(frameCount * 0.14) * 1.5);
    g.push();
    // Rayon d'influence doux en pointillés
    g.noFill();
    g.stroke(255, 248, 210, 130);
    g.strokeWeight(1);
    g.circle(cx, cy, 112);

    // Nuage moelleux crème-blanc + contour chocolat caramel
    g.translate(cx, cy + bob);
    g.noStroke();
    g.fill(118, 72, 52, 160);
    g.circle(-7, 2, 13);
    g.circle(7, 2, 13);
    g.circle(0, -3, 15);
    g.rect(-7, 0, 14, 8);

    g.fill(255, 252, 242);
    g.circle(-6, 1, 11);
    g.circle(6, 1, 11);
    g.circle(0, -3, 13);
    g.rect(-6, 0, 12, 7);

    // Petit visage kawaii sur le nuage
    g.fill(107, 68, 52);
    g.rect(-3, -1, 1.5, 2);
    g.rect(2, -1, 1.5, 2);
    g.fill(252, 166, 184);
    g.rect(-5, 1, 2, 1.5);
    g.rect(3.5, 1, 2, 1.5);
    g.pop();

    PixelUI.txt(g, this.game.assets.font, 'SHOO!', cx, cy - 19 + bob, g.color(118, 72, 52), CENTER, 7.5);
  }

  /** Décor fixe de la prairie (calculé une seule fois : aucun tirage aléatoire dans draw()). */
  getMeadowDecor() {
    if (this.meadowDecor) return this.meadowDecor;
    const names = ['tuft_a', 'tuft_b', 'flower_yellow_s', 'flower_pink_s', 'tuft_a', 'flower_blue', 'tuft_b', 'flower_yellow', 'flower_pink'];
    const list = [];
    for (let i = 0; i < 46; i++) {
      const x = 22 + ((i * 97 + 31) % 330);
      const y = 36 + ((i * 59 + 17) % 214);
      const nearPond = Math.hypot(x - this.pond.x, y - this.pond.y) < 46;
      const onPath = y > 118 && y < 158 && x > 180;
      if (nearPond || onPath) continue;
      list.push({ sprite: names[i % names.length], x, y, phase: i * 0.7 });
    }
    this.meadowDecor = list;
    return list;
  }

  drawPasture(g) {
    const assets = this.game.assets;
    const t = frameCount;
    g.noStroke();

    // Herbe extérieure (au-delà de la clôture) + prairie tondue en bandes douces
    g.fill(132, 182, 96);
    g.rect(0, 0, 480, 272);
    for (let y = 26; y < 262; y += 18) {
      g.fill(((y - 26) / 18) % 2 === 0 ? g.color(172, 214, 124) : g.color(163, 207, 116));
      g.rect(10, y, 460, Math.min(18, 262 - y));
    }

    // Chemin de terre qui mène les Purins jusqu'à la porte de la ferme
    const gateY = this.penRect.y + 54;
    g.fill(206, 178, 128);
    g.rect(196, gateY - 15, this.penRect.x - 196 + 4, 30, 10);
    g.fill(228, 206, 160);
    g.rect(199, gateY - 12, this.penRect.x - 199 + 4, 24, 8);
    g.fill(214, 190, 142);
    for (let x = 210; x < this.penRect.x - 6; x += 22) {
      g.rect(x, gateY - 4 + ((x / 22) % 2) * 5, 4, 2, 1);
    }

    // Touffes d'herbe et fleurs Sprout Lands qui ondulent dans la brise
    for (const d of this.getMeadowDecor()) {
      const sp = assets.getSprite(d.sprite);
      if (sp) g.image(sp, d.x + Math.round(Math.sin(t * 0.045 + d.phase) * 0.8), d.y);
    }

    // Bottes de foin & buissons de baies dans les coins
    const bush = assets.getSprite('bush_berry');
    if (bush) {
      g.image(bush, 18, 228);
      g.image(bush, 304, 34);
    }
    for (const [hx, hy] of [[22, 36], [44, 40], [318, 228]]) {
      g.fill(107, 75, 91);
      g.rect(hx - 1, hy - 1, 18, 12, 2);
      g.fill(236, 198, 112);
      g.rect(hx, hy, 16, 10, 2);
      g.fill(204, 160, 80);
      g.rect(hx + 4, hy, 2, 10);
      g.rect(hx + 10, hy, 2, 10);
      g.fill(252, 228, 150);
      g.rect(hx + 1, hy + 1, 14, 2);
    }

    // Mare caramel-lait / bleue douce avec ondulations, nénuphars et reflet coucher de soleil
    g.fill(118, 182, 206);
    g.ellipse(this.pond.x, this.pond.y + 1, this.pond.rx * 2 + 2, this.pond.ry * 2 + 2);
    g.fill(134, 198, 218);
    g.ellipse(this.pond.x, this.pond.y, this.pond.rx * 2, this.pond.ry * 2);
    g.fill(174, 224, 240);
    g.ellipse(this.pond.x - 6, this.pond.y - 3, this.pond.rx * 1.1, this.pond.ry * 0.9);
    // Reflet chaud progressif sur l'eau
    const duskRatio = 1 - this.timeLeft / this.totalTime;
    if (duskRatio > 0.2) {
      g.fill(255, 192, 142, Math.round((duskRatio - 0.2) * 115));
      g.ellipse(this.pond.x + 4, this.pond.y + 2, this.pond.rx * 0.9, this.pond.ry * 0.5);
    }
    // Ondulation animée + nénuphar + roseaux
    const rip = (t % 48) / 48;
    g.noFill();
    g.stroke(236, 250, 255, Math.round((1 - rip) * 150));
    g.strokeWeight(1);
    g.ellipse(this.pond.x, this.pond.y, 10 + rip * 26, 6 + rip * 16);
    g.noStroke();
    g.fill(118, 182, 104);
    g.circle(this.pond.x + 12, this.pond.y + 6, 7);
    g.fill(248, 174, 198);
    g.rect(this.pond.x + 11, this.pond.y + 5, 2, 2);
    // Petits roseaux sur le bord gauche de la mare + vraie grenouille & abeilles animées !
    g.fill(114, 162, 92);
    g.rect(this.pond.x - this.pond.rx + 2, this.pond.y - 8, 2, 10);
    g.rect(this.pond.x - this.pond.rx + 6, this.pond.y - 6, 2, 8);
    g.fill(138, 86, 56);
    g.rect(this.pond.x - this.pond.rx + 2, this.pond.y - 10, 2, 3);

    const frogCol = Math.floor(t / 10) % 14;
    const frogImg = this.game.assets.getSheetFrame('characters/animals/ambient/frog_sheet.png', 16, 16, frogCol, 2);
    if (frogImg) g.image(frogImg, this.pond.x - this.pond.rx - 10, this.pond.y + 4, 14, 14);

    const beeCol = Math.floor(t / 5) % 8;
    const beeImg = this.game.assets.getSheetFrame('characters/animals/ambient/bee_small_sheet.png', 16, 16, beeCol, 0);
    if (beeImg) {
      g.image(beeImg, Math.round(76 + Math.cos(t * 0.04) * 18), Math.round(64 + Math.sin(t * 0.07) * 8), 11, 11);
      g.image(beeImg, Math.round(256 + Math.cos(t * 0.035 + 2) * 20), Math.round(224 + Math.sin(t * 0.06 + 1) * 7), 11, 11);
    }

    // Clôture en bois Sprout Lands tout autour du pré (rails + poteaux)
    this.drawWoodFence(g, 10, 26, 460, 236);
  }

  /** Clôture en bois (2 rails + poteaux réguliers) le long d'un rectangle. */
  drawWoodFence(g, x, y, w, h) {
    g.push();
    g.noStroke();
    const rail = (x0, y0, x1, y1) => {
      g.fill(107, 75, 91);
      if (y0 === y1) g.rect(x0, y0 - 2, x1 - x0, 4);
      else g.rect(x0 - 2, y0, 4, y1 - y0);
      g.fill(214, 168, 118);
      if (y0 === y1) g.rect(x0, y0 - 1, x1 - x0, 2);
      else g.rect(x0 - 1, y0, 2, y1 - y0);
    };
    rail(x, y, x + w, y);
    rail(x, y + h, x + w, y + h);
    rail(x, y, x, y + h);
    rail(x + w, y, x + w, y + h);
    const post = (px, py) => {
      g.fill(107, 75, 91);
      g.rect(px - 3, py - 5, 6, 9, 1);
      g.fill(226, 184, 132);
      g.rect(px - 2, py - 4, 4, 7);
      g.fill(246, 216, 170);
      g.rect(px - 2, py - 4, 4, 2);
    };
    for (let px = x; px <= x + w; px += 24) {
      post(px, y);
      post(px, y + h);
    }
    for (let py = y + 24; py < y + h; py += 24) {
      post(x, py);
      post(x + w, py);
    }
    g.pop();
  }

  drawPen(g) {
    const p = this.penRect;
    const font = this.game.assets.font;
    g.push();
    g.noStroke();

    // Sol de paille dorée de la ferme
    g.fill(232, 200, 126);
    g.rect(p.x, p.y, p.w, p.h);
    g.fill(246, 222, 150);
    g.rect(p.x + 3, p.y + 3, p.w - 6, p.h - 6);
    g.fill(226, 192, 112);
    for (let i = 0; i < 26; i++) {
      const sx = p.x + 6 + ((i * 37) % (p.w - 14));
      const sy = p.y + 8 + ((i * 23) % (p.h - 14));
      g.rect(sx, sy, 5, 1);
      g.rect(sx + 2, sy + 2, 4, 1);
    }

    // Grange kawaii (murs crème, toit caramel, porte et fenêtre ronde)
    const bx = p.x + p.w - 40;
    const by = p.y + 8;
    g.fill(107, 75, 91);
    g.rect(bx - 1, by + 9, 34, 25, 2);
    g.fill(252, 240, 210);
    g.rect(bx, by + 10, 32, 23, 1);
    g.fill(107, 75, 91);
    g.triangle(bx - 5, by + 12, bx + 16, by - 3, bx + 37, by + 12);
    g.fill(196, 122, 82);
    g.triangle(bx - 2, by + 11, bx + 16, by - 1, bx + 34, by + 11);
    g.fill(226, 152, 104);
    g.rect(bx + 2, by + 9, 28, 2);
    g.fill(150, 92, 62);
    g.rect(bx + 11, by + 19, 10, 14, 3, 3, 0, 0);
    g.fill(196, 122, 82);
    g.rect(bx + 12, by + 20, 8, 13, 3, 3, 0, 0);
    g.fill(107, 75, 91);
    g.circle(bx + 16, by + 6, 6);
    g.fill(252, 228, 128);
    g.circle(bx + 16, by + 6, 4);

    // Gamelles de crème pour les Purins
    for (const [cx, cy] of [[p.x + 18, p.y + p.h - 16], [p.x + 34, p.y + p.h - 14]]) {
      g.fill(107, 75, 91);
      g.ellipse(cx, cy, 13, 7);
      g.fill(252, 248, 236);
      g.ellipse(cx, cy - 1, 10, 4);
    }
    g.pop();

    // Clôture de la ferme : pleine en haut, à droite, en bas ; ouverte à gauche (porte y+30..y+78)
    g.push();
    g.noStroke();
    const hRail = (x0, x1, y) => {
      g.fill(107, 75, 91); g.rect(x0, y - 2, x1 - x0, 4);
      g.fill(150, 98, 70); g.rect(x0, y - 1, x1 - x0, 2);
    };
    const vRail = (x, y0, y1) => {
      g.fill(107, 75, 91); g.rect(x - 2, y0, 4, y1 - y0);
      g.fill(150, 98, 70); g.rect(x - 1, y0, 2, y1 - y0);
    };
    hRail(p.x, p.x + p.w, p.y);
    hRail(p.x, p.x + p.w, p.y + p.h);
    vRail(p.x + p.w, p.y, p.y + p.h);
    vRail(p.x, p.y, p.y + 30);
    vRail(p.x, p.y + 78, p.y + p.h);
    const post = (px, py, gold) => {
      g.fill(107, 75, 91);
      g.rect(px - 3, py - 4, 6, 8, 1);
      g.fill(gold ? g.color(252, 210, 100) : g.color(176, 118, 84));
      g.rect(px - 2, py - 3, 4, 6);
    };
    for (let px = p.x; px <= p.x + p.w; px += 16) {
      post(px, p.y, false);
      post(px, p.y + p.h, false);
    }
    for (let py = p.y + 16; py < p.y + p.h; py += 16) post(p.x + p.w, py, false);
    post(p.x, p.y + 30, true);
    post(p.x, p.y + 78, true);

    // Lanternes sur les poteaux de la porte + chevrons animés vers l'entrée
    const glow = 150 + Math.round(Math.sin(frameCount * 0.12) * 60);
    for (const ly of [p.y + 22, p.y + 70]) {
      g.fill(107, 75, 91); g.rect(p.x - 3, ly, 6, 6, 1);
      g.fill(255, 236, 150, glow); g.rect(p.x - 2, ly + 1, 4, 4);
    }
    const ax = p.x - 20 + Math.round(Math.sin(frameCount * 0.14) * 3);
    const ay = p.y + 54;
    for (let k = 0; k < 2; k++) {
      const x0 = ax + k * 7;
      g.fill(107, 75, 91);
      g.triangle(x0, ay - 6, x0 + 6, ay, x0, ay + 6);
      g.fill(252, 224, 128);
      g.triangle(x0 + 1, ay - 3, x0 + 4, ay, x0 + 1, ay + 3);
    }
    g.pop();

    // Enseigne en ruban au-dessus de la ferme
    PixelUI.ribbon(g, font, p.x + p.w / 2, p.y - 22, 84, 'PURIN FARM', [198, 134, 72], 8.5);
  }

  drawHud(g) {
    const font = this.game.assets.font;
    const reached = this.inPenCount >= this.goalCount;
    PixelUI.hudChip(
      g, font, 8, 4, 150, 'FARM', this.inPenCount + ' / ' + this.totalDucklings + '   goal ' + this.goalCount,
      [198, 134, 72], reached ? g.color(70, 130, 78) : null
    );

    // Minuterie "coucher de soleil" : barre qui passe du jaune au corail
    PixelUI.panel(g, 164, 4, 168, 17, g.color(250, 242, 212));
    const ratio = constrain(this.timeLeft / this.totalTime, 0, 1);
    g.push();
    g.noStroke();
    g.fill(107, 75, 91);
    g.rect(186, 9, 110, 8, 2);
    g.fill(236 + 18 * ratio, 136 + 88 * ratio, 112 + 12 * ratio);
    g.rect(187, 10, Math.round(108 * ratio), 6, 2);
    g.fill(255, 255, 255, 70);
    g.rect(187, 10, Math.round(108 * ratio), 2);
    // Petit soleil qui descend avec le temps
    g.fill(252, 196, 92);
    g.circle(174, 12 + Math.round((1 - ratio) * 3), 9);
    g.fill(255, 232, 150);
    g.circle(174, 12 + Math.round((1 - ratio) * 3), 5);
    g.pop();
    PixelUI.txt(g, font, Math.ceil(this.timeLeft) + 's', 302, 7, g.color(92, 62, 76), LEFT, 8.5);

    PixelUI.hudChip(g, font, 338, 4, 94, 'HERD', 'Mouse', [146, 204, 232]);
  }

  drawIntroCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    this.startBtn = { x: 180, y: 204, w: 120, h: 24 };
    PixelUI.drawRulesCard(g, font, {
      title: 'CATCH THE PURINS! (BOIDS)',
      headerCol: g.color(198, 134, 72),
      rules: [
        'Use your fluffy SHOO! cloud cursor to herd the Pompompurins!',
        "Guide at least " + this.goalCount + '/' + this.totalDucklings + " Purins into Moo's Purin Farm before sunset.",
        'Purins can ONLY enter through the open left gate (>>)!',
        'Watch out for the grumpy goose & cheeky rebel Purins!'
      ],
      controls: 'Mouse: Fluffy SHOO! Cloud  |  [H] Debug Boids  |  [M] Menu',
      ai: 'Boids: align + cohesion + separation  •  flee (cloud, goose)  •  avoid  •  arrive (countdown)',
      btnRect: this.startBtn,
      btnLabel: 'START! (Space)',
      mx,
      my
    });
  }

  drawEndCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const won = this.state === 'WIN';

    if (this.endIdx === undefined) this.endIdx = 0;
    if (PixelUI.pointInRect(mx, my, this.retryEndBtn)) this.endIdx = 0;
    else if (PixelUI.pointInRect(mx, my, this.hubEndBtn)) this.endIdx = 1;

    PixelUI.drawResultCard(g, font, {
      title: won ? 'ALL SAFE FOR BEDTIME!' : 'SUNSET! TRY AGAIN?',
      mood: won ? (this.earnedStars === 3 ? 'gold' : 'win') : 'lose',
      stars: won ? this.earnedStars : null,
      lines: won
        ? [this.inPenCount + ' / ' + this.totalDucklings + ' Purins tucked in safely!', Math.ceil(this.timeLeft) + 's of daylight left']
        : ['You herded ' + this.inPenCount + ' / ' + this.goalCount + ' Purins.', 'Tip: sweep them along the dirt path to the gate!'],
      tickets: this.earnedTickets,
      labels: ['Play Again', 'Back to Fair'],
      selIdx: this.endIdx
    });
  }

  backToHub() {
    this.game.sound.playSfx('ui_click');
    this.game.scenes.switchTo('hub', { fromBooth: 'ducklings' });
  }

  mousePressed(mx, my) {
    if (this.state === 'INTRO_CARD') {
      if (PixelUI.pointInRect(mx, my, this.startBtn)) {
        this.game.sound.playSfx('ui_click');
        this.seenIntro = true;
        this.state = 'COUNTDOWN';
        this.game.sound.playSfx('countdown_tick', 0.7);
      }
      return;
    }
    if (this.state === 'WIN' || this.state === 'TIMEUP') {
      if (PixelUI.pointInRect(mx, my, this.retryEndBtn)) this.resetRound(false);
      else if (PixelUI.pointInRect(mx, my, this.hubEndBtn)) this.backToHub();
    }
  }

  /** Actions de la page PAUSED du livre-menu (Resume et Back to Fair sont ajoutés par PauseMenu). */
  getPauseActions() {
    return [{ label: 'Restart', action: () => this.resetRound(false) }];
  }

  keyPressed(k, kc) {
    if (this.state === 'INTRO_CARD') {
      if (k === ' ' || kc === ENTER) {
        this.seenIntro = true;
        this.state = 'COUNTDOWN';
        this.game.sound.playSfx('countdown_tick', 0.7);
      }
      return;
    }
    if (this.state === 'WIN' || this.state === 'TIMEUP') {
      if (this.endIdx === undefined) this.endIdx = 0;
      if (kc === LEFT_ARROW || kc === RIGHT_ARROW || kc === UP_ARROW || kc === DOWN_ARROW ||
          k === 'a' || k === 'A' || k === 'd' || k === 'D' || k === 'q' || k === 'Q') {
        this.endIdx = (this.endIdx + 1) % 2;
        this.game.sound.playSfx('ui_click', 0.5);
      } else if (k === ' ' || kc === ENTER) {
        if (this.endIdx === 0) this.resetRound(false);
        else this.backToHub();
        this.endIdx = 0;
      }
    }
  }
}
