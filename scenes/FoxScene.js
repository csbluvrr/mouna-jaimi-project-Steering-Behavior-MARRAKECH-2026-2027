/**
 * Mini-jeu 5 : The Legend of Moo — Plateformer 2D Zelda (Legend_of_Zink_Asset_Pack) !
 * - Moo court (A/D ou Flèches) et saute / double-saute (W / Haut / Espace) sur les plateformes
 *   en pierre du temple d'Hyrule, et lance des boomerangs Zelda au clic !
 * - Le Boss (FoxBoss / Mage de Feu Zelda) utilise 100% Steering Behaviors via BehaviorManager
 *   (pursue, evade des boomerangs, flee, seek des bonus Zelda, avoid, boundaries).
 * - Bonus Zelda toutes les ~10s sur les plateformes : Heart Container (Bouclier),
 *   Magic Potion (Triple Boomerang), Health Potion (+2 PV).
 */
class FoxScene extends Scene {
  constructor(game) {
    super(game);
    this.state = 'INTRO'; // 'INTRO' | 'PLAYING' | 'WIN' | 'LOSE' (pause = livre-menu)
    this.seenIntro = false;

    this.moo = null;
    this.mooVy = 0;
    this.onGround = false;
    this.jumpsLeft = 2;
    this.dropThroughTimer = 0;

    this.mooHp = 5;
    this.mooMaxHp = 5;
    this.mooShield = false;
    this.tripleFrames = 0;
    this.shootCooldown = 0;
    this.wasHit = false;

    this.fox = null;
    this.obstacles = [];
    this.projectiles = [];
    this.powerups = [];
    this.fx = [];
    this.powerupTimer = 360;

    // Sol du temple + 3 plateformes flottantes de plateformer 2D
    this.groundY = 240;
    this.platforms = [
      { x: 36,  y: 186, w: 112, h: 14 }, // Plateforme gauche
      { x: 184, y: 136, w: 112, h: 14 }, // Plateforme haute centrale
      { x: 332, y: 186, w: 112, h: 14 }  // Plateforme droite
    ];

    this.earnedStars = 0;
    this.earnedTickets = 0;

    this.startBtn = { x: 180, y: 204, w: 120, h: 24 };
    this.retryEndBtn = PixelUI.RESULT_BTNS[0];
    this.hubEndBtn = PixelUI.RESULT_BTNS[1];
  }

  init() {
    this.game.sound.playMusic('fox');
    this.game.sound.playSfx('jingle_fox', 0.7);
    this.resetRound(!this.seenIntro);
  }

  resetRound(showIntro = false) {
    this.state = showIntro ? 'INTRO' : 'PLAYING';
    this.moo = new Moo(86, this.groundY, this.game.assets);
    this.moo.maxSpeed = 2.25;
    this.mooVy = 0;
    this.onGround = true;
    this.jumpsLeft = 2;
    this.dropThroughTimer = 0;

    this.mooHp = this.mooMaxHp;
    this.mooShield = false;
    this.tripleFrames = 0;
    this.shootCooldown = 0;
    this.wasHit = false;

    this.fox = new FoxBoss(376, 128, this.game.assets);
    this.projectiles = [];
    this.powerups = [];
    this.fx = [];
    this.powerupTimer = 300;

    // Piliers de pierre (Obstacle extends Vehicle) bloquant certains projectiles
    this.obstacles = [
      new Obstacle(152, 224, 11, 'rock'),
      new Obstacle(328, 224, 11, 'rock')
    ];
  }

  spawnPowerUp() {
    const types = ['shield', 'triple', 'heal'];
    const type = random(types);
    // Fait apparaître le bonus Zelda sur une des 3 plateformes ou au centre !
    const spots = [
      [92, 168],
      [240, 118],
      [388, 168],
      [240, 222]
    ];
    const sp = random(spots);
    this.powerups.push(new PowerUp(sp[0], sp[1], type, this.game.assets));
    const lbl = type === 'shield' ? 'HEART SHIELD!' : (type === 'triple' ? 'MAGIC 3x!' : 'HEAL POTION!');
    this.fx.push(new SparkleFX(sp[0], sp[1] - 10, 'text', lbl, color(255, 232, 110)));
  }

  triggerJump() {
    if (this.jumpsLeft > 0) {
      this.mooVy = this.jumpsLeft === 2 ? -5.15 : -4.65;
      this.onGround = false;
      this.jumpsLeft--;
      this.game.sound.playSfx('ui_click', 0.45);
      for (let k = 0; k < 4; k++) {
        this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 2, 'sparkle'));
      }
    }
  }

  fireBoomerang(mx, my) {
    if (this.shootCooldown > 0) return;
    this.shootCooldown = 16;
    const baseDir = createVector(mx - this.moo.pos.x, my - (this.moo.pos.y - 14));
    if (baseDir.magSq() < 1) baseDir.set(this.moo.dir === 1 ? -1 : 1, 0);

    if (this.tripleFrames > 0) {
      const angles = [-0.22, 0, 0.22];
      for (const da of angles) {
        const dir = baseDir.copy().rotate(da);
        this.projectiles.push(new Projectile(this.moo.pos.x, this.moo.pos.y - 14, dir, 'moo', false, this.game.assets));
      }
    } else {
      this.projectiles.push(new Projectile(this.moo.pos.x, this.moo.pos.y - 14, baseDir, 'moo', false, this.game.assets));
    }
    this.game.sound.playSfx('hit_4', 0.55);
  }

  /** Physique 2D de plateformer pour Moo (course, gravité, saut/double-saut, plateformes). */
  updatePlatformerMoo() {
    let kx = 0;
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65) || keyIsDown(81)) kx -= 1;
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) kx += 1;

    if (keyIsDown(DOWN_ARROW) || keyIsDown(83)) {
      this.dropThroughTimer = 10;
    } else if (this.dropThroughTimer > 0) {
      this.dropThroughTimer--;
    }

    this.moo.vel.x = kx * this.moo.maxSpeed;
    this.moo.pos.x = constrain(this.moo.pos.x + this.moo.vel.x, 18, 462);
    if (kx < 0) this.moo.dir = 1;
    else if (kx > 0) this.moo.dir = 2;
    this.moo.isMoving = Math.abs(kx) > 0 && this.onGround;

    // Gravité
    const prevY = this.moo.pos.y;
    this.mooVy = Math.min(6.2, this.mooVy + 0.24);
    this.moo.pos.y += this.mooVy;
    this.onGround = false;

    // Atterrissage sur les plateformes (uniquement en descendant, sauf si S/Bas maintenu)
    if (this.mooVy >= 0 && this.dropThroughTimer <= 0) {
      for (const pl of this.platforms) {
        if (this.moo.pos.x >= pl.x - 4 && this.moo.pos.x <= pl.x + pl.w + 4) {
          if (prevY <= pl.y + 3 && this.moo.pos.y >= pl.y) {
            this.moo.pos.y = pl.y;
            this.mooVy = 0;
            this.onGround = true;
            this.jumpsLeft = 2;
            break;
          }
        }
      }
    }

    // Sol du temple
    if (this.moo.pos.y >= this.groundY) {
      this.moo.pos.y = this.groundY;
      this.mooVy = 0;
      this.onGround = true;
      this.jumpsLeft = 2;
    }
  }

  update() {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].update();
      if (this.fx[i].isDead) this.fx.splice(i, 1);
    }

    if (this.state !== 'PLAYING') return;

    if (this.shootCooldown > 0) this.shootCooldown--;
    if (this.tripleFrames > 0) this.tripleFrames--;

    // 1. Déplacement 2D plateformer de Moo
    this.updatePlatformerMoo();

    // 2. Apparition périodique de bonus Zelda (~10s)
    this.powerupTimer--;
    if (this.powerupTimer <= 0 && this.powerups.length < 2) {
      this.spawnPowerUp();
      this.powerupTimer = 600;
    }

    // 3. Boss Mage de Feu Zelda (IA Steering Behaviors complète)
    const fired = this.fox.step(this.moo, this.projectiles, this.powerups, this.obstacles);
    if (fired) {
      this.projectiles.push(fired);
      this.game.sound.playSfx('hit_1', 0.45);
    }

    // 4. Mise à jour des projectiles (boomerangs & boules de feu)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.step(p.owner === 'fox' ? this.moo : this.fox, this.obstacles);

      if (!p.isDead && p.owner === 'moo' && !this.fox.isKO) {
        if (p5.Vector.dist(p.pos, this.fox.pos) < this.fox.r + p.r + 3) {
          p.isDead = true;
          const dealt = this.fox.takeDamage(1);
          this.game.sound.playSfx(dealt ? 'hit_2' : 'ui_click', 0.8);
          for (let k = 0; k < 6; k++) this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y, 'sparkle'));
          this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y - 12, 'text', dealt ? '-1' : 'SHIELD!', color(255, 224, 120)));
          if (this.fox.isKO) {
            this.finishDuel(true);
            return;
          }
        }
      } else if (!p.isDead && p.owner === 'fox') {
        if (dist(p.pos.x, p.pos.y, this.moo.pos.x, this.moo.pos.y - 14) < 12) {
          p.isDead = true;
          if (this.mooShield) {
            this.mooShield = false;
            this.game.sound.playSfx('ui_click', 0.8);
            this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 20, 'text', 'BLOCKED!', color(140, 220, 255)));
          } else {
            this.mooHp = Math.max(0, this.mooHp - 1);
            this.wasHit = true;
            this.game.sound.playSfx('fail_soft_1', 0.8);
            this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 20, 'text', '-1', color(255, 130, 140)));
            if (this.mooHp <= 0) {
              this.finishDuel(false);
              return;
            }
          }
        }
      }

      if (p.isDead) this.projectiles.splice(i, 1);
    }

    // 5. Ramassage des bonus Zelda (Moo ET le Boss font la course !)
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      if (dist(this.moo.pos.x, this.moo.pos.y - 14, pu.pos.x, pu.pos.y) < 18) {
        this.applyPowerUp('moo', pu.type);
        this.powerups.splice(i, 1);
      } else if (p5.Vector.dist(this.fox.pos, pu.pos) < 18) {
        this.applyPowerUp('fox', pu.type);
        this.powerups.splice(i, 1);
      }
    }
  }

  applyPowerUp(who, type) {
    this.game.sound.playSfx('success_bell', 0.7);
    if (who === 'moo') {
      if (type === 'shield') this.mooShield = true;
      else if (type === 'triple') this.tripleFrames = 420;
      else if (type === 'heal') this.mooHp = Math.min(this.mooMaxHp, this.mooHp + 2);
      this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 24, 'text', type.toUpperCase() + '!', color(223, 240, 187)));
    } else {
      if (type === 'shield') this.fox.hasShield = true;
      else if (type === 'heal') this.fox.hp = Math.min(this.fox.maxHp, this.fox.hp + 2);
      this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y - 14, 'text', 'BOSS ' + type.toUpperCase() + '!', color(255, 180, 130)));
    }
  }

  finishDuel(won) {
    if (won) {
      this.state = 'WIN';
      this.earnedStars = !this.wasHit ? 3 : (this.mooHp >= 3 ? 2 : 1);
      this.earnedTickets = this.earnedStars === 3 ? 20 : (this.earnedStars === 2 ? 14 : 9);
      this.game.save.recordGameResult('fox', this.earnedStars, this.earnedTickets);
      this.game.sound.playSfx('success_bell', 0.95);
      for (let i = 0; i < 28; i++) {
        this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y, 'confetti'));
      }
    } else {
      this.state = 'LOSE';
      this.earnedStars = 0;
      this.earnedTickets = 3;
      this.game.save.addTickets(this.earnedTickets);
      this.game.sound.playSfx('fail_soft_2', 0.8);
    }
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const zBase = 'minigames/legend_of_moo/zelda/';

    // 1. Ciel Zelda + Temple d'Hyrule en arrière-plan
    const skyMood = this.game.save && this.game.save.data.skyMood === 'sunset' ? 'sunset' : 'day';
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.draw(g, assets, skyMood, 480, 0, 0);
    } else {
      g.background(126, 178, 212);
    }

    // Temple pastel en ruines (arrière-plan) puis sol, plateformes et piliers de couverture
    this.drawTempleBackdrop(g, frameCount);
    this.drawTempleStage(g, assets, zBase);

    // 4. Bonus Zelda + Projectiles + Boss Mage de Feu + Moo (avec sa tenue sauvegardée !)
    for (const pu of this.powerups) pu.show(g);
    for (const p of this.projectiles) p.show(g);

    this.drawZeldaBoss(g, assets);

    if (this.moo) {
      if (this.mooShield) {
        g.noFill();
        g.stroke(120, 224, 255, 220);
        g.strokeWeight(1.5);
        g.circle(Math.round(this.moo.pos.x), Math.round(this.moo.pos.y) - 16, 28);
      }
      this.moo.show(g, this.game.save.data.equippedOutfit);
    }

    // Réticule de visée boomerang
    if (this.state === 'PLAYING') {
      const { mx, my } = this.game.getMouseBufferPos();
      g.push();
      g.noFill();
      g.stroke(255, 240, 140, 210);
      g.strokeWeight(1);
      g.circle(Math.round(mx), Math.round(my), 10);
      g.line(Math.round(mx) - 7, Math.round(my), Math.round(mx) + 7, Math.round(my));
      g.line(Math.round(mx), Math.round(my) - 7, Math.round(mx), Math.round(my) + 7);
      g.pop();
    }

    for (const fx of this.fx) fx.show(g, assets);

    // Éclairage coucher de soleil cohérent sur le temple Zelda
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.drawMoodGlaze(g, skyMood, 480, 272);
    }

    // 5. HUD Zelda (Cœurs de Moo + Vie du Boss)
    this.drawHud(g);

    if (this.state === 'INTRO') this.drawIntroCard(g);
    else if (this.state === 'WIN' || this.state === 'LOSE') { PixelUI.flushLayer(g); this.drawEndCard(g); }
  }

  /** Arrière-plan : collines douces + temple pastel en ruines (pierre crème, vignes, bannières, torches). */
  drawTempleBackdrop(g, t) {
    g.push();
    g.noStroke();

    // Collines pastel au pied de l'horizon
    g.fill(156, 200, 140);
    g.rect(0, 94, 480, 178);
    g.fill(142, 190, 128);
    g.ellipse(70, 124, 220, 60);
    g.ellipse(410, 120, 240, 66);
    g.fill(132, 182, 120);
    g.ellipse(240, 134, 360, 52);

    // Mur du temple en pierre crème avec joints de briques décalés
    const wx = 56;
    const ww = 368;
    const wy = 112;
    g.fill(107, 75, 91);
    g.rect(wx - 2, wy - 2, ww + 4, this.groundY - wy + 2);
    g.fill(232, 220, 198);
    g.rect(wx, wy, ww, this.groundY - wy);
    g.fill(216, 202, 178);
    for (let row = 0, y = wy + 9; y < this.groundY; y += 10, row++) {
      g.rect(wx, y, ww, 1);
      for (let x = wx + (row % 2) * 12; x < wx + ww; x += 24) g.rect(x, y - 9, 1, 9);
    }
    // Créneaux en ruine sur le haut du mur
    for (let x = wx; x < wx + ww; x += 22) {
      const h = 6 + ((x * 7) % 5);
      g.fill(107, 75, 91);
      g.rect(x, wy - h - 1, 13, h + 1);
      g.fill(240, 230, 210);
      g.rect(x + 1, wy - h, 11, h);
    }
    // Ombre douce au pied du mur
    g.fill(150, 120, 120, 50);
    g.rect(wx, this.groundY - 18, ww, 18);

    // Grande arche centrale : vitrail lumineux avec la Triforce
    const ax = 240;
    const aTop = 124;
    g.fill(107, 75, 91);
    g.rect(ax - 46, aTop + 24, 92, this.groundY - aTop - 24);
    g.arc(ax, aTop + 26, 92, 92, PI, TWO_PI);
    g.fill(212, 196, 172);
    g.rect(ax - 44, aTop + 24, 88, this.groundY - aTop - 24);
    g.arc(ax, aTop + 26, 88, 88, PI, TWO_PI);
    g.fill(206, 228, 232);
    g.rect(ax - 38, aTop + 26, 76, this.groundY - aTop - 26);
    g.arc(ax, aTop + 27, 76, 76, PI, TWO_PI);
    g.fill(226, 240, 236);
    g.rect(ax - 30, aTop + 30, 18, this.groundY - aTop - 30);
    const winBoost = this.state === 'WIN' ? 90 : 0;
    const pulse = Math.round(40 + Math.sin(t * 0.07) * 18 + winBoost * 0.6);
    g.fill(255, 226, 118, pulse);
    g.circle(ax, 160, this.state === 'WIN' ? 80 : 50);
    g.fill(107, 75, 91);
    g.triangle(ax, 141, ax - 19, 175, ax + 19, 175);
    g.fill(252, 214, 100, Math.min(255, 190 + winBoost));
    g.triangle(ax, 145, ax - 8, 159, ax + 8, 159);
    g.triangle(ax - 8, 159, ax - 16, 173, ax, 173);
    g.triangle(ax + 8, 159, ax, 173, ax + 16, 173);

    // Colonnes en pierre crème avec vignes menthe, bannières roses et torches
    const cols = [30, 150, 314, 434];
    for (let i = 0; i < cols.length; i++) {
      const cx = cols[i];
      g.fill(107, 75, 91);
      g.rect(cx - 1, 100, 18, this.groundY - 100);
      g.fill(240, 230, 212);
      g.rect(cx, 101, 16, this.groundY - 101);
      g.fill(222, 208, 186);
      g.rect(cx + 11, 101, 5, this.groundY - 101);
      g.fill(107, 75, 91);
      g.rect(cx - 4, 96, 24, 7, 1);
      g.rect(cx - 4, this.groundY - 7, 24, 7, 1);
      g.fill(250, 242, 226);
      g.rect(cx - 3, 97, 22, 5);
      g.rect(cx - 3, this.groundY - 6, 22, 5);

      // Vigne grimpante
      g.fill(120, 176, 106);
      for (let y = 106; y < this.groundY - 10; y += 7) {
        const vx = cx + 3 + Math.round(Math.sin(y * 0.3 + i) * 4);
        g.rect(vx, y, 2, 5);
        if (y % 21 === 1) {
          g.fill(246, 168, 192);
          g.rect(vx + 2, y + 1, 2, 2);
          g.fill(120, 176, 106);
        }
      }

      // Bannière rose & or
      g.fill(107, 75, 91);
      g.rect(cx + 2, 108, 12, 24);
      g.fill(214, 120, 140);
      g.rect(cx + 3, 108, 10, 22);
      g.triangle(cx + 3, 130, cx + 8, 135, cx + 13, 130);
      g.fill(252, 214, 110);
      g.rect(cx + 6, 113, 4, 9);

      // Torche avec halo chaud
      const ty = 176;
      const flick = Math.sin(t * 0.25 + i * 1.9);
      g.fill(255, 200, 110, Math.round(40 + flick * 14));
      g.circle(cx + 8, ty - 3, 26 + flick * 3);
      g.fill(107, 75, 91);
      g.rect(cx + 6, ty, 4, 8);
      g.fill(255, 152, 84);
      g.triangle(cx + 4, ty + 1, cx + 8, ty - 8 - Math.round(flick), cx + 12, ty + 1);
      g.fill(255, 238, 160);
      g.rect(cx + 7, ty - 4, 2, 4);
    }

    // Poussière de mana dorée qui flotte dans le temple
    for (let i = 0; i < 12; i++) {
      const mx = Math.round(((i * 53 + t * (0.14 + (i % 3) * 0.05)) % 470) + 5);
      const my = Math.round(106 + ((i * 31) % 124) + Math.sin(t * 0.06 + i) * 5);
      g.fill(255, 240, 168, Math.round(90 + Math.sin(t * 0.1 + i) * 70));
      g.rect(mx, my, 2, 2);
    }
    g.pop();
  }

  /** Sol herbeux, plateformes en pierre fleurie, piliers de couverture, vases et braseros. */
  drawTempleStage(g, assets, zBase) {
    const gy = this.groundY;
    g.push();
    g.noStroke();

    // Sol : liseré d'herbe + terre chaude avec cailloux
    g.fill(107, 75, 91);
    g.rect(0, gy - 1, 480, 33);
    g.fill(196, 160, 122);
    g.rect(0, gy + 4, 480, 28);
    g.fill(178, 142, 108);
    for (let x = 6; x < 480; x += 26) {
      g.rect(x, gy + 12 + (x % 3) * 4, 6, 3, 1);
      g.rect(x + 13, gy + 22 - (x % 2) * 3, 4, 2, 1);
    }
    g.fill(148, 204, 112);
    g.rect(0, gy, 480, 5);
    g.fill(176, 222, 136);
    g.rect(0, gy, 480, 2);
    g.fill(120, 176, 96);
    for (let x = 3; x < 480; x += 9) g.rect(x, gy + 5, 2, (x % 3) + 1);

    // Plateformes flottantes : pierre crème + herbe fleurie + mousse qui pend
    for (const pl of this.platforms) {
      g.fill(90, 70, 80, 60);
      g.rect(pl.x + 3, pl.y + 6, pl.w, pl.h);
      g.fill(107, 75, 91);
      g.rect(pl.x - 1, pl.y - 1, pl.w + 2, pl.h + 2, 2);
      g.fill(228, 214, 190);
      g.rect(pl.x, pl.y + 3, pl.w, pl.h - 3, 1);
      g.fill(206, 190, 166);
      g.rect(pl.x, pl.y + pl.h - 3, pl.w, 3);
      for (let x = pl.x + 14; x < pl.x + pl.w; x += 16) g.rect(x, pl.y + 4, 1, pl.h - 6);
      g.fill(148, 204, 112);
      g.rect(pl.x, pl.y, pl.w, 4, 1);
      g.fill(176, 222, 136);
      g.rect(pl.x, pl.y, pl.w, 1);
      g.fill(120, 176, 96);
      for (let x = pl.x + 6; x < pl.x + pl.w - 4; x += 13) g.rect(x, pl.y + 4, 2, 3 + (x % 3));
      for (let x = pl.x + 9; x < pl.x + pl.w - 6; x += 27) {
        g.fill(252, 236, 140);
        g.rect(x, pl.y - 2, 2, 2);
        g.fill(246, 168, 192);
        g.rect(x + 11, pl.y - 2, 2, 2);
      }
    }

    // Piliers de couverture (Obstacle extends Vehicle) : petits socles en pierre moussue
    for (const obs of this.obstacles) {
      const ox = Math.round(obs.pos.x - 11);
      const oy = Math.round(obs.pos.y - 12);
      g.fill(107, 75, 91);
      g.rect(ox - 1, oy - 1, 24, 18 + (gy - obs.pos.y), 2);
      g.fill(232, 220, 198);
      g.rect(ox, oy, 22, 16 + (gy - obs.pos.y), 1);
      g.fill(214, 198, 174);
      g.rect(ox + 15, oy, 7, 16 + (gy - obs.pos.y));
      g.fill(148, 204, 112);
      g.rect(ox, oy, 22, 3);
      obs.showDebug(g);
    }
    g.pop();

    // Vases décoratifs et braseros animés aux bords du temple
    const fancyPot = assets.getImage(zBase + 'Props/PNG/sprFancyPot.png');
    const pinkPot = assets.getImage(zBase + 'Props/PNG/sprPinkPot.png') || assets.getImage(zBase + 'Props/PNG/sprBluePot.png');
    const fireImg = assets.getSheetFrame('packs/tiny_swords/fx/Fire_01.png', 64, 64, Math.floor(frameCount / 5) % 8, 0);
    if (fancyPot) {
      g.image(fancyPot, 8, gy - 15, 16, 16);
      g.image(fancyPot, 456, gy - 15, 16, 16);
    }
    if (fireImg) {
      g.image(fireImg, 4, gy - 34, 24, 24);
      g.image(fireImg, 452, gy - 34, 24, 24);
    }
    if (pinkPot) {
      g.image(pinkPot, 26, gy - 14, 14, 14);
      g.image(pinkPot, 440, gy - 14, 14, 14);
    }
  }

  /**
   * Boss : le Renard Mage de Feu (sprite fox_new_sheet agrandi) entouré d'une aura et de
   * flammes en orbite. La position et l'animation viennent de FoxBoss (steering behaviors).
   */
  drawZeldaBoss(g, assets) {
    const f = this.fox;
    if (!f) return;
    const px = Math.round(f.pos.x);
    const py = Math.round(f.pos.y);
    const t = frameCount;

    // Ligne d'animation du renard selon son état
    let row = 0;
    let col = Math.floor(t / 8) % 5;
    if (f.isKO) { row = 5; col = Math.floor(t / 10) % 6; }
    else if (f.hurtFlash > 0) { row = 4; col = Math.floor(t / 3) % 5; }
    else if (f.throwAnimFrames > 0) { row = 3; col = Math.floor(t / 3) % 11; }
    else if (f.vel.magSq() > 0.04) { row = 2; col = Math.floor(t / 5) % 8; }
    const img = assets.getSheetFrame('characters/animals/fox/fox_new_sheet.png', 32, 32, col, row);
    const faceLeft = this.moo ? this.moo.pos.x < f.pos.x : f.vel.x < 0;

    g.push();
    g.translate(px, py);
    g.noStroke();
    if (!f.isKO) {
      // Aura de feu pulsante
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.15);
      g.fill(255, 168, 96, Math.round(30 + pulse * 30));
      g.circle(0, -6, 34 + pulse * 4);
      g.fill(255, 214, 140, Math.round(24 + pulse * 20));
      g.circle(0, -6, 22);
      // 3 petites flammes en orbite
      for (let i = 0; i < 3; i++) {
        const a = t * 0.06 + (TWO_PI * i) / 3;
        const fx = Math.round(Math.cos(a) * 17);
        const fy = Math.round(-6 + Math.sin(a) * 7);
        g.fill(107, 75, 91);
        g.rect(fx - 2, fy - 3, 5, 6, 1);
        g.fill(255, 150, 80);
        g.rect(fx - 1, fy - 2, 3, 4);
        g.fill(255, 236, 150);
        g.rect(fx, fy - 1, 1, 2);
      }
    }
    if (f.hasShield) {
      g.noFill();
      g.stroke(120, 224, 255, 210);
      g.strokeWeight(1.5);
      g.circle(0, -6, 34);
      g.noStroke();
    }
    if (f.hurtFlash > 0 && Math.floor(t / 2) % 2 === 0 && g.drawingContext) {
      g.drawingContext.globalAlpha = 0.5;
    }
    g.scale(faceLeft ? -1.6 : 1.6, 1.6);
    if (img) g.image(img, -16, -24);
    if (g.drawingContext) g.drawingContext.globalAlpha = 1;
    g.pop();

    if (f.isKO) {
      const star = assets.getImage('fx/dizzy_star.png');
      for (let i = 0; i < 3; i++) {
        const a = t * 0.1 + (TWO_PI * i) / 3;
        if (star) g.image(star, Math.round(px + Math.cos(a) * 13) - 4, Math.round(py - 30 + Math.sin(a) * 4) - 4);
      }
    }

    if (Vehicle.debug && !f.isKO) {
      g.push();
      g.noFill();
      g.stroke(210, 150, 240, 130);
      g.strokeWeight(1);
      g.circle(f.pos.x, f.pos.y, f.visionRadius * 2);
      g.pop();
      PixelUI.drawTag(g, assets.font, f.state, px, py - 34, g.color(247, 235, 170));
      f.drawDebugVectors(g);
    }
  }

  drawHud(g) {
    const font = this.game.assets.font;

    // Cœurs de Moo
    PixelUI.panel(g, 8, 4, 128, 17, g.color(250, 242, 212));
    g.push();
    g.noStroke();
    g.fill(214, 120, 140);
    g.rect(8, 4, 4, 17, 1, 0, 0, 1);
    g.pop();
    PixelUI.txt(g, font, 'MOO', 16, 9, g.color(168, 106, 112), LEFT, 6.5);
    const heartFrame = (Math.floor(frameCount / 14) % 4) + 1;
    const heartImg = this.game.assets.getImage('ui/book_menu/heart_hp/heart idle' + heartFrame + '.png');
    for (let i = 0; i < this.mooMaxHp; i++) {
      if (i < this.mooHp && heartImg) {
        g.image(heartImg, 40 + i * 18, 6, 13, 13);
      } else {
        g.push();
        g.noStroke();
        g.fill(107, 75, 91, 120);
        g.circle(46 + i * 18, 12, 9);
        g.fill(222, 206, 196);
        g.circle(46 + i * 18, 12, 6);
        g.pop();
      }
    }

    // Barre de vie du Renard Mage de Feu
    PixelUI.panel(g, 290, 4, 142, 17, g.color(250, 242, 212));
    g.push();
    g.noStroke();
    g.fill(238, 134, 82);
    g.rect(290, 4, 4, 17, 1, 0, 0, 1);
    const ratio = this.fox ? constrain(this.fox.hp / this.fox.maxHp, 0, 1) : 0;
    g.fill(107, 75, 91);
    g.rect(342, 9, 84, 8, 2);
    g.fill(238, 134, 82);
    g.rect(343, 10, Math.round(82 * ratio), 6, 2);
    g.fill(255, 220, 170);
    g.rect(343, 10, Math.round(82 * ratio), 2);
    if (this.fox && this.fox.hasShield) {
      g.fill(120, 224, 255);
      g.rect(343, 10, 82, 1);
    }
    g.pop();
    PixelUI.txt(g, font, 'FOX MAGE', 298, 9, g.color(168, 106, 112), LEFT, 6.5);

    // Bonus actifs de Moo (sous la barre de cœurs)
    const tags = [];
    if (this.mooShield) tags.push('SHIELD');
    if (this.tripleFrames > 0) tags.push('TRIPLE x' + Math.ceil(this.tripleFrames / 60) + 's');
    tags.forEach((tg, i) => PixelUI.hudChip(g, font, 8 + i * 84, 25, 78, '', tg, [120, 200, 240]));
  }

  drawIntroCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    this.startBtn = { x: 180, y: 204, w: 120, h: 24 };
    PixelUI.drawRulesCard(g, font, {
      title: 'THE LEGEND OF MOO',
      headerCol: g.color(96, 160, 112),
      rules: [
        'Run & double-jump across the flowery temple ledges!',
        'Click to throw spinning boomerangs at the Fox Fire-Mage!',
        'Dodge fireballs (purple ones home in!) & grab Hearts, Magic 3x & Potions.',
        'Win without taking a single hit for the 3-star bonus!'
      ],
      controls: 'A/D: Run  |  W/Up/Space: Double-Jump  |  S: Drop  |  Click: Boomerang',
      ai: 'Fox state machine: wander / pursue / seek bonus / flee  •  evade boomerangs  •  avoid  •  seek fireballs',
      btnRect: this.startBtn,
      btnLabel: 'QUEST! (Space)',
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
      title: won ? 'THE TEMPLE IS SAFE!' : 'SO CLOSE! TRY AGAIN?',
      mood: won ? (this.earnedStars === 3 ? 'gold' : 'win') : 'lose',
      stars: won ? this.earnedStars : null,
      lines: won
        ? [!this.wasHit ? 'Flawless — no hits taken!' : 'Hearts left: ' + this.mooHp + ' / ' + this.mooMaxHp, 'The Fox Fire-Mage is taking a nap...']
        : ['The Fox Fire-Mage won this round.', 'Tip: double-jump & use the ledges to dodge!'],
      tickets: this.earnedTickets,
      labels: ['Play Again', 'Back to Fair'],
      selIdx: this.endIdx
    });
  }

  backToHub() {
    this.game.sound.playSfx('ui_click');
    this.game.scenes.switchTo('hub', { fromBooth: 'fox' });
  }

  mousePressed(mx, my) {
    if (this.state === 'INTRO') {
      if (PixelUI.pointInRect(mx, my, this.startBtn)) {
        this.seenIntro = true;
        this.state = 'PLAYING';
      }
      return;
    }
    if (this.state === 'PLAYING') {
      this.fireBoomerang(mx, my);
      return;
    }
    if (this.state === 'WIN' || this.state === 'LOSE') {
      if (PixelUI.pointInRect(mx, my, this.retryEndBtn)) this.resetRound(false);
      else if (PixelUI.pointInRect(mx, my, this.hubEndBtn)) this.backToHub();
    }
  }

  /** Actions de la page PAUSED du livre-menu (Resume et Back to Fair sont ajoutés par PauseMenu). */
  getPauseActions() {
    return [{ label: 'Restart', action: () => this.resetRound(false) }];
  }

  keyPressed(k, kc) {
    if (this.state === 'INTRO') {
      if (k === ' ' || kc === ENTER) {
        this.seenIntro = true;
        this.state = 'PLAYING';
      }
      return;
    }
    if (this.state === 'PLAYING') {
      if (kc === UP_ARROW || k === 'w' || k === 'W' || k === 'z' || k === 'Z' || k === ' ') {
        this.triggerJump();
      }
      return;
    }
    if (this.state === 'WIN' || this.state === 'LOSE') {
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
