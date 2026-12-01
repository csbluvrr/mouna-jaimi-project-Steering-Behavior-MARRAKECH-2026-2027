/**
 * Mini-jeu 5 : The Legend of Moo — Plateformer 2D Zelda en 3 Niveaux + Boss à Réseau de Neurones !
 * - 3 temples distincts à difficulté croissante (Sunlit Sanctuary -> Twilight Shrine -> Ember Sanctum),
 *   chacun avec sa propre architecture, palette, disposition de plateformes et obstacles.
 * - Le Boss (FoxBoss / Renard Mage de Feu) combine Steering Behaviors (BehaviorManager)
 *   et un vrai Réseau de Neurones TensorFlow.js (8 -> 8 -> 4) qui évolue entre chaque niveau
 *   par algorithme génétique en s'adaptant au style de jeu réel de Moo (vitesse, sauts, tirs) !
 * - Bonus Zelda périodiques : Heart Container (Bouclier), Magic Potion (Triple Boomerang), Health Potion (+2 PV).
 * - Boomerang de Moo = vrai boomerang (Projectile : aller tout droit, puis seek() de retour en arc de cercle,
 *   à rattraper ; 4 maximum en vol).
 * - Combat de boss en 3 PHASES :
 *     Phase 1 (100-60 % PV) : duel (orbite + pursue/flee + réseau de neurones).
 *     Phase 2 (<= 60 %)     : le renard invoque un essaim de FireWisp (suivi de leader en formation en V,
 *                             separation, align, evade de la route du leader, puis piqués en pursue sur Moo).
 *     Phase 3 (<= 30 %)     : des cristaux (Obstacle, donc des Vehicle !) surgissent du sol avec arrive()
 *                             et patrouillent ; le renard touché applique HIDE derrière eux.
 *                             Pour le toucher caché : changer d'angle (courir / sauter) -> sa cachette est recalculée et il doit bouger.
 */
class FoxScene extends Scene {
  constructor(game) {
    super(game);
    this.state = 'INTRO'; // 'INTRO' | 'PLAYING' | 'EVOLVING' | 'LEVEL_UP' | 'WIN' | 'LOSE'
    this.seenIntro = false;

    this.level = 1;
    this.maxLevels = 3;
    this.bossBrain = null;
    this.bossGen = 1;
    this.bossFitness = 0;
    this.prevBossGen = 1;
    this.prevBossFitness = 0;
    this.totalTickets = 0;

    // Télémétrie du style de jeu de Moo pendant un niveau (alimente la neuro-évolution du boss !)
    this.telemetry = { samples: 0, sumX: 0, sumY: 0, sumSpeed: 0, jumps: 0 };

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
    this.wasHitThisLevel = false;

    this.fox = null;
    this.obstacles = [];
    this.projectiles = [];
    this.powerups = [];
    this.fx = [];
    this.powerupTimer = 360;

    // Phases du boss : essaim de feux follets (Phase 2) + cristaux de cachette (Phase 3)
    this.wisps = [];
    this.crystals = [];
    this.bossPhase = 1;
    this.phaseBanner = null;
    this.wispDiveTimer = 0;
    this.mooBody = null; // Cible "corps de Moo" (pos + vitesse 2D) pour pursue / retour du boomerang

    this.groundY = 240;
    this.platforms = [];
    this.stageTheme = null;

    this.earnedStars = 0;
    this.earnedTickets = 0;

    this.startBtn = { x: 180, y: 204, w: 120, h: 24 };
    this.retryEndBtn = PixelUI.RESULT_BTNS[0];
    this.hubEndBtn = PixelUI.RESULT_BTNS[1];
  }

  /** Définition des 3 niveaux progressifs (thème visuel, plateformes, piliers, génération IA). */
  getLevelConfig(lvl) {
    if (lvl === 1) {
      return {
        level: 1,
        name: 'SUNLIT SANCTUARY',
        subtitle: 'Sunlit Temple • AI Gen 1',
        skyMoodOverride: null,
        hills: [[156, 200, 140], [142, 190, 128], [132, 182, 120]],
        wall: [232, 220, 198],
        wallBrick: [216, 202, 178],
        crenel: [240, 230, 210],
        archFrame: [212, 196, 172],
        windowBg: [206, 228, 232],
        windowRay: [226, 240, 236],
        triforce: [252, 214, 100],
        pillar: [240, 230, 212],
        pillarShade: [222, 208, 186],
        vine: [120, 176, 106],
        vineBloom: [246, 168, 192],
        banner: [214, 120, 140],
        bannerTrim: [252, 214, 110],
        torchOuter: [255, 152, 84],
        torchGlow: [255, 200, 110],
        mote: [255, 240, 168],
        groundDirt: [196, 160, 122],
        groundPebble: [178, 142, 108],
        moss: [148, 204, 112],
        mossLight: [176, 222, 136],
        mossHang: [120, 176, 96],
        auraCol: [255, 168, 96],
        badgeCol: [122, 184, 116],
        platforms: [
          { x: 24,  y: 190, w: 96,  h: 14 },
          { x: 142, y: 158, w: 68,  h: 12 },
          { x: 184, y: 118, w: 112, h: 14 },
          { x: 270, y: 158, w: 68,  h: 12 },
          { x: 360, y: 190, w: 96,  h: 14 }
        ],
        jumpPads: [
          { x: 128, y: 240, power: -7.6, kind: 'mushroom' },
          { x: 352, y: 240, power: -7.6, kind: 'mushroom' }
        ],
        updrafts: [],
        obstacles: [
          [176, 224, 11],
          [304, 224, 11]
        ],
        powerupSpots: [[72, 172], [240, 100], [408, 172], [240, 222]],
        crystalSpots: [[150, 96], [330, 96]]
      };
    }
    if (lvl === 2) {
      return {
        level: 2,
        name: 'TWILIGHT SHRINE',
        subtitle: 'Amethyst Ruins • AI Gen 6',
        skyMoodOverride: 'sunset',
        hills: [[118, 134, 176], [104, 118, 162], [92, 106, 150]],
        wall: [208, 196, 226],
        wallBrick: [186, 172, 208],
        crenel: [222, 212, 238],
        archFrame: [182, 168, 206],
        windowBg: [138, 172, 222],
        windowRay: [176, 214, 244],
        triforce: [176, 242, 255],
        pillar: [220, 210, 236],
        pillarShade: [194, 182, 214],
        vine: [96, 196, 190],
        vineBloom: [212, 174, 252],
        banner: [152, 108, 198],
        bannerTrim: [176, 242, 255],
        torchOuter: [124, 216, 252],
        torchGlow: [150, 228, 255],
        mote: [178, 242, 255],
        groundDirt: [148, 136, 168],
        groundPebble: [128, 116, 150],
        moss: [112, 196, 186],
        mossLight: [154, 226, 218],
        mossHang: [84, 164, 160],
        auraCol: [168, 140, 255],
        badgeCol: [152, 116, 204],
        platforms: [
          { x: 22,  y: 194, w: 82, h: 14 },
          { x: 110, y: 142, w: 84, h: 14, moveY: 16, speed: 0.032, phase: 0 },
          { x: 204, y: 116, w: 72, h: 12, moveX: 34, speed: 0.028, phase: 1.2 },
          { x: 286, y: 142, w: 84, h: 14, moveY: 16, speed: 0.032, phase: Math.PI },
          { x: 376, y: 194, w: 82, h: 14 }
        ],
        jumpPads: [
          { x: 64,  y: 194, power: -7.2, kind: 'rune' },
          { x: 416, y: 194, power: -7.2, kind: 'rune' }
        ],
        updrafts: [],
        obstacles: [
          [144, 224, 11],
          [240, 224, 11],
          [336, 224, 11]
        ],
        powerupSpots: [[64, 174], [152, 122], [328, 122], [416, 174]],
        crystalSpots: [[118, 92], [362, 92]]
      };
    }
    return {
      level: 3,
      name: 'EMBER SANCTUM',
      subtitle: 'Solar Citadel • AI Gen 12',
      skyMoodOverride: 'sunset',
      hills: [[154, 104, 118], [136, 88, 104], [118, 76, 94]],
      wall: [202, 162, 152],
      wallBrick: [178, 138, 130],
      crenel: [218, 178, 166],
      archFrame: [174, 132, 126],
      windowBg: [242, 168, 128],
      windowRay: [255, 208, 156],
      triforce: [255, 232, 112],
      pillar: [214, 174, 162],
      pillarShade: [184, 144, 136],
      vine: [214, 148, 86],
      vineBloom: [255, 220, 116],
      banner: [204, 78, 92],
      bannerTrim: [255, 224, 112],
      torchOuter: [255, 112, 68],
      torchGlow: [255, 172, 92],
      mote: [255, 194, 110],
      groundDirt: [148, 104, 102],
      groundPebble: [124, 84, 86],
      moss: [216, 136, 88],
      mossLight: [246, 176, 116],
      mossHang: [176, 98, 72],
      auraCol: [255, 108, 76],
      badgeCol: [214, 96, 96],
      platforms: [
        { x: 22,  y: 138, w: 86,  h: 14 },
        { x: 164, y: 184, w: 152, h: 14, moveX: 28, speed: 0.026, phase: 0 },
        { x: 372, y: 138, w: 86,  h: 14 },
        { x: 196, y: 108, w: 88,  h: 14, moveX: 36, speed: 0.034, phase: Math.PI }
      ],
      jumpPads: [
        { x: 170, y: 240, power: -7.8, kind: 'rune' },
        { x: 310, y: 240, power: -7.8, kind: 'rune' }
      ],
      updrafts: [
        { x: 56,  w: 36, topY: 74, bottomY: 240 },
        { x: 388, w: 36, topY: 74, bottomY: 240 }
      ],
      obstacles: [
        [118, 224, 11],
        [240, 224, 11],
        [362, 224, 11]
      ],
      powerupSpots: [[65, 118], [240, 162], [415, 118], [240, 90]],
      crystalSpots: [[140, 80], [340, 80]]
    };
  }

  init() {
    this.game.sound.playMusic('fox');
    this.game.sound.playSfx('jingle_fox', 0.7);
    this.resetCampaign(!this.seenIntro);
  }

  cleanup() {
    if (this.bossBrain && typeof this.bossBrain.dispose === 'function') {
      this.bossBrain.dispose();
    }
    this.bossBrain = null;
  }

  /** Démarre une campagne complète depuis le Niveau 1 (cerveau Gen 1 frais). */
  resetCampaign(showIntro = false) {
    if (this.bossBrain && typeof this.bossBrain.dispose === 'function') {
      this.bossBrain.dispose();
    }
    this.level = 1;
    this.bossGen = 1;
    this.prevBossGen = 1;
    this.bossFitness = 0;
    this.prevBossFitness = 0;
    this.totalTickets = 0;
    this.wasHit = false;

    // Cerveau neuronal Gen 1 initial (petit apprentissage de base de 1 génération pour des poids propres)
    const initEvo = FoxBoss.evolveBrain(null, null, 1, 8);
    this.bossBrain = initEvo.brain;
    this.bossFitness = initEvo.fitness;
    this.setupLevel(1, showIntro, true);
  }

  /** Prépare un niveau précis (stage, plateformes, piliers, stats et cerveau du boss). */
  setupLevel(lvl, showIntro = false, fullHeal = false) {
    this.level = lvl;
    this.stageTheme = this.getLevelConfig(lvl);
    this.platforms = this.stageTheme.platforms.map((pl) => ({
      ...pl,
      baseX: pl.x,
      baseY: pl.y,
      dx: 0,
      dy: 0
    }));
    this.jumpPads = (this.stageTheme.jumpPads || []).map((jp) => ({ ...jp, bounceTimer: 0 }));
    this.updrafts = (this.stageTheme.updrafts || []).map((u) => ({ ...u }));
    this.standingPlatform = null;
    this.state = showIntro ? 'INTRO' : 'PLAYING';

    this.moo = new Moo(86, this.groundY, this.game.assets);
    this.moo.maxSpeed = 2.28;
    this.mooVy = 0;
    this.onGround = true;
    this.jumpsLeft = 2;
    this.dropThroughTimer = 0;

    if (fullHeal) this.mooHp = this.mooMaxHp;
    else this.mooHp = Math.min(this.mooMaxHp, this.mooHp + 2); // +2 cœurs récupérés entre niveaux !
    this.mooShield = false;
    this.tripleFrames = 0;
    this.shootCooldown = 0;
    this.wasHitThisLevel = false;

    this.telemetry = { samples: 0, sumX: 0, sumY: 0, sumSpeed: 0, jumps: 0 };

    this.fox = new FoxBoss(376, 118, this.game.assets, {
      level: lvl,
      brain: this.bossBrain,
      generation: this.bossGen,
      fitness: this.bossFitness
    });
    this.projectiles = [];
    this.powerups = [];
    this.fx = [];
    this.powerupTimer = 280;

    this.obstacles = this.stageTheme.obstacles.map(([ox, oy, or]) => new Obstacle(ox, oy, or, 'rock'));

    this.wisps = [];
    this.crystals = [];
    this.bossPhase = 1;
    this.phaseBanner = null;
    this.wispDiveTimer = 120;
    this.evo = null; // Abandonne une éventuelle neuro-évolution en cours (restart pendant le chargement)
    this.mooBody = { pos: createVector(this.moo.pos.x, this.moo.pos.y - 14), vel: createVector(0, 0) };
  }

  /** Nombre de feux follets de l'essaim selon le niveau (3 / 4 / 5). */
  getWispCount() {
    return this.level + 2;
  }

  /** Phase 2 / 3 : le renard invoque (ou complète) son essaim de FireWisp. */
  summonWisps() {
    const want = this.getWispCount();
    this.wispDiveTimer = 150; // Laisse le temps à l'essaim de se mettre en formation
    this.wispRespawnTimer = 0;
    const used = new Set(this.wisps.map((w) => w.slot));
    let k = 0;
    for (let slot = 0; slot < want && this.wisps.length < want; slot++) {
      if (used.has(slot)) continue;
      // Éclosion en couronne autour du renard, avec une vitesse vers l'extérieur
      const a = (TWO_PI * k) / want + random(-0.2, 0.2);
      k++;
      const w = new FireWisp(this.fox.pos.x + Math.cos(a) * 22, this.fox.pos.y + Math.sin(a) * 22, slot, this.level);
      w.vel.set(Math.cos(a) * 2.2, Math.sin(a) * 2.2);
      this.wisps.push(w);
      for (let s = 0; s < 4; s++) this.fx.push(new SparkleFX(w.pos.x, w.pos.y, 'sparkle'));
    }
  }

  /** Phase 3 : les cristaux (Obstacle = Vehicle) surgissent du sol et montent à leur place avec arrive(). */
  raiseCrystals() {
    const spots = this.stageTheme.crystalSpots || [[150, 96], [330, 96]];
    spots.forEach(([cx, cy], i) => {
      const c = new Obstacle(cx, this.groundY + 30, 11, 'crystal');
      c.maxSpeed = 1.8;
      c.maxForce = 0.09;
      c.rayonZoneDeFreinage = 40;
      c.home = createVector(cx, cy);
      c.patrolTarget = createVector(cx, cy);
      c.phaseOff = i * Math.PI;
      c.isRisen = false;
      this.crystals.push(c);
      this.obstacles.push(c);
    });
  }

  /** Passage d'une phase à l'autre selon les PV du boss. */
  checkBossPhase() {
    const phase = this.fox.getPhase();
    if (phase <= this.bossPhase) return;
    this.bossPhase = phase;
    this.game.sound.playSfx('jingle_fox', 0.5);
    if (phase === 2) {
      this.summonWisps();
      this.phaseBanner = { title: 'PHASE 2 : WISP SWARM!', sub: 'Shielded in formation - hit a wisp when it dives at you!', timer: 130 };
    } else if (phase === 3) {
      this.summonWisps();
      if (this.crystals.length === 0) this.raiseCrystals();
      this.phaseBanner = { title: 'PHASE 3 : CRYSTAL HIDE & SEEK!', sub: 'Hua Cheng hides behind crystals - run or jump to flank him!', timer: 150 };
    }
  }

  /** Dégât sur Moo (boule de feu ou feu follet). Retourne true si Moo est K.O. */
  hurtMoo() {
    if (this.mooShield) {
      this.mooShield = false;
      this.game.sound.playSfx('ui_click', 0.8);
      this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 20, 'text', 'BLOCKED!', color(140, 220, 255)));
      return false;
    }
    this.mooHp = Math.max(0, this.mooHp - 1);
    this.wasHit = true;
    this.wasHitThisLevel = true;
    this.game.sound.playSfx('fail_soft', 0.8);
    this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 20, 'text', '-1', color(255, 130, 140)));
    if (this.mooHp <= 0) {
      this.finishDuel(false);
      return true;
    }
    return false;
  }

  /** Nombre de boomerangs en vol et maximum autorisé (4, ou 7 avec Magic 3x). */
  getBoomerangStock() {
    let inFlight = 0;
    for (const p of this.projectiles) if (p.owner === 'moo') inFlight++;
    const cap = this.tripleFrames > 0 ? 7 : 4;
    return { inFlight, cap };
  }

  /** Alias conservé pour le bouton Restart du livre-menu. */
  resetRound(showIntro = false) {
    this.resetCampaign(showIntro);
  }

  /** Saut direct vers le niveau 1, 2 ou 3 en mode Debug [H] (avec évolution neuronale correspondante !). */
  debugJumpToLevel(lvl) {
    const target = constrain(lvl, 1, this.maxLevels);
    if (this.bossBrain && typeof this.bossBrain.dispose === 'function') {
      this.bossBrain.dispose();
    }
    const targetGens = target === 1 ? 1 : (target === 2 ? 6 : 12);
    const evo = FoxBoss.evolveBrain(null, null, targetGens, 12);
    this.bossBrain = evo.brain;
    this.bossGen = targetGens;
    this.prevBossGen = targetGens;
    this.bossFitness = evo.fitness;
    this.prevBossFitness = evo.fitness;
    this.seenIntro = true;
    this.setupLevel(target, false, true);
    this.game.sound.playSfx('ui_click', 0.7);
  }

  /** Boutons de sélection rapide de niveau [LV1] [LV2] [LV3] en mode Debug [H]. */
  getDebugLevelRects() {
    return [1, 2, 3].map((lvl, i) => ({
      lvl,
      x: 150 + i * 44,
      y: 25,
      w: 40,
      h: 15
    }));
  }

  spawnPowerUp() {
    const types = ['shield', 'triple', 'heal'];
    const type = random(types);
    const spots = this.stageTheme ? this.stageTheme.powerupSpots : [[92, 168], [240, 118], [388, 168], [240, 222]];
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
      this.telemetry.jumps++;
      this.game.sound.playSfx('ui_click', 0.45);
      for (let k = 0; k < 4; k++) {
        this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 2, 'sparkle'));
      }
    }
  }

  fireBoomerang(mx, my) {
    if (this.shootCooldown > 0) return;
    const stock = this.getBoomerangStock();
    if (stock.inFlight >= stock.cap) return; // Il faut rattraper un boomerang avant d'en relancer un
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

  /** Physique 2D de plateformer pour Moo (course, gravité, saut/double-saut, plateformes mobiles, tremplins & courants ascendants). */
  updatePlatformerMoo() {
    // 0. Mise à jour des plateformes mobiles (Twilght Shrine & Ember Sanctum)
    const t = frameCount;
    for (const pl of this.platforms) {
      const oldX = pl.x;
      const oldY = pl.y;
      if (pl.moveX) pl.x = pl.baseX + Math.sin(t * (pl.speed || 0.03) + (pl.phase || 0)) * pl.moveX;
      if (pl.moveY) pl.y = pl.baseY + Math.sin(t * (pl.speed || 0.03) + (pl.phase || 0)) * pl.moveY;
      pl.dx = pl.x - oldX;
      pl.dy = pl.y - oldY;
    }

    // Si Moo se tient sur une plateforme mobile, elle suit son mouvement naturellement
    if (this.onGround && this.standingPlatform) {
      this.moo.pos.x += this.standingPlatform.dx;
      this.moo.pos.y += this.standingPlatform.dy;
    }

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

    // Courants d'air chauds ascendants (Ember Sanctum) : soulèvent Moo en douceur !
    let inUpdraft = false;
    for (const u of this.updrafts) {
      if (this.moo.pos.x >= u.x && this.moo.pos.x <= u.x + u.w &&
          this.moo.pos.y >= u.topY && this.moo.pos.y <= u.bottomY) {
        this.mooVy = Math.max(-3.8, this.mooVy - 0.34);
        this.jumpsLeft = Math.max(1, this.jumpsLeft);
        inUpdraft = true;
      }
    }

    const prevY = this.moo.pos.y;
    if (!inUpdraft) {
      this.mooVy = Math.min(6.2, this.mooVy + 0.24);
    }
    this.moo.pos.y += this.mooVy;
    this.onGround = false;
    this.standingPlatform = null;

    if (this.mooVy >= 0 && this.dropThroughTimer <= 0) {
      for (const pl of this.platforms) {
        if (this.moo.pos.x >= pl.x - 4 && this.moo.pos.x <= pl.x + pl.w + 4) {
          if (prevY <= pl.y + 4 + Math.max(0, pl.dy) && this.moo.pos.y >= pl.y - 1) {
            this.moo.pos.y = pl.y;
            this.mooVy = 0;
            this.onGround = true;
            this.standingPlatform = pl;
            this.jumpsLeft = 2;
            break;
          }
        }
      }
    }

    if (this.moo.pos.y >= this.groundY) {
      this.moo.pos.y = this.groundY;
      this.mooVy = 0;
      this.onGround = true;
      this.standingPlatform = null;
      this.jumpsLeft = 2;
    }

    // Tremplins rebondissants (champignons / runes) : propulsent Moo dans les airs !
    for (const jp of this.jumpPads) {
      if (jp.bounceTimer > 0) jp.bounceTimer--;
      if (Math.abs(this.moo.pos.x - jp.x) < 13 && Math.abs(this.moo.pos.y - jp.y) < 8 && this.mooVy >= -0.5) {
        this.mooVy = jp.power || -7.5;
        this.onGround = false;
        this.standingPlatform = null;
        this.jumpsLeft = 1;
        jp.bounceTimer = 16;
        if (this.game.sound) this.game.sound.playSfx('ui_click', 0.8);
        for (let k = 0; k < 5; k++) {
          this.fx.push(new SparkleFX(jp.x + random(-8, 8), jp.y - 4, 'sparkle'));
        }
      }
    }

    // Enregistrement discret du style de Moo pour la neuro-évolution du niveau suivant
    this.telemetry.samples++;
    this.telemetry.sumX += this.moo.pos.x;
    this.telemetry.sumY += this.moo.pos.y;
    this.telemetry.sumSpeed += Math.abs(this.moo.vel.x);
  }

  update() {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].update();
      if (this.fx[i].isDead) this.fx.splice(i, 1);
    }

    if (this.state === 'EVOLVING') {
      this.updateEvolution();
      return;
    }
    if (this.state !== 'PLAYING') return;

    if (this.shootCooldown > 0) this.shootCooldown--;
    if (this.tripleFrames > 0) this.tripleFrames--;

    // 1. Déplacement 2D plateformer de Moo
    this.updatePlatformerMoo();

    // 2. Apparition périodique de bonus Zelda (~9-10s)
    this.powerupTimer--;
    if (this.powerupTimer <= 0 && this.powerups.length < 2) {
      this.spawnPowerUp();
      this.powerupTimer = 560;
    }

    // Corps de Moo (centre du sprite + vitesse 2D réelle) : cible de pursue et du retour des boomerangs
    this.mooBody.pos.set(this.moo.pos.x, this.moo.pos.y - 14);
    this.mooBody.vel.set(this.moo.vel.x, this.mooVy);

    // Cristaux de Phase 3 : montent du sol puis patrouillent (arrive vers une cible qui oscille)
    for (const c of this.crystals) {
      c.patrolTarget.set(c.home.x, c.home.y + Math.sin(frameCount * 0.025 + c.phaseOff) * 12);
      c.applyForce(c.arrive(c.patrolTarget));
      c.update();
      if (!c.isRisen && c.pos.y < c.home.y + 24) c.isRisen = true;
    }

    // 3. Boss Mage de Feu Zelda (Steering Behaviors + Réseau de Neurones TensorFlow.js !)
    this.checkBossPhase();
    const firedShots = this.fox.step(this.moo, this.powerups, this.projectiles, this.obstacles, this.mooVy);
    if (firedShots && firedShots.length > 0) {
      for (const s of firedShots) this.projectiles.push(s);
      this.game.sound.playSfx('hit_1', 0.45);
    }

    // 3b. Essaim de feux follets : suivi de leader + piqués (pursue) cadencés
    this.wispDiveTimer--;
    if (this.wisps.length > 0 && this.wispDiveTimer <= 0) {
      const maxDivers = this.level >= 3 ? 2 : 1;
      let diving = 0;
      for (const w of this.wisps) if (w.state !== 'ESCORT') diving++;
      if (diving < maxDivers) {
        let pick = null;
        let best = Infinity;
        for (const w of this.wisps) {
          if (w.state !== 'ESCORT' || w.spawnFrames > 0) continue;
          const d = p5.Vector.dist(w.pos, this.mooBody.pos);
          if (d < best) { best = d; pick = w; }
        }
        if (pick) pick.startDive();
      }
      this.wispDiveTimer = 150 - this.level * 20;
    }
    // Essaim entièrement détruit : le renard en ré-invoque un ~8 s plus tard (Phases 2 et 3)
    if (this.bossPhase >= 2 && this.wisps.length === 0) {
      this.wispRespawnTimer = (this.wispRespawnTimer || 0) + 1;
      if (this.wispRespawnTimer >= 480) {
        this.summonWisps();
        this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y - 22, 'text', 'WISPS RETURN!', color(255, 200, 140)));
        this.game.sound.playSfx('jingle_fox', 0.35);
      }
    }
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const w = this.wisps[i];
      w.step(this.fox, this.wisps, this.obstacles, this.mooBody);
      // Seul un feu follet en piqué blesse Moo ; il rebondit puis rejoint la formation (il ne meurt pas)
      if (w.spawnFrames <= 0 && w.state === 'DIVE' && p5.Vector.dist(w.pos, this.mooBody.pos) < w.r + 9) {
        w.bounceOff(this.mooBody.pos);
        for (let k = 0; k < 4; k++) this.fx.push(new SparkleFX(w.pos.x, w.pos.y, 'sparkle'));
        if (this.hurtMoo()) return;
      }
    }

    // 4. Mise à jour des projectiles (boomerangs & boules de feu)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.step(p.owner === 'fox' ? this.moo : this.mooBody, this.obstacles);

      if (p.caught) {
        this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 16, 'sparkle'));
      }

      if (!p.isDead && p.owner === 'moo') {
        // Le boomerang touche un feu follet seulement quand il attaque (WINDUP / DIVE) : 1 coup l'éteint
        // (en formation, il est protégé par son anneau magique et le boomerang le traverse)
        for (let j = this.wisps.length - 1; j >= 0; j--) {
          const w = this.wisps[j];
          if (!w.canBeHit() || p5.Vector.dist(p.pos, w.pos) >= w.r + p.r + 3) continue;
          const killed = w.takeHit(p.vel);
          this.game.sound.playSfx('hit_3', 0.55);
          for (let k = 0; k < 4; k++) this.fx.push(new SparkleFX(w.pos.x, w.pos.y, 'sparkle'));
          if (killed) {
            this.wisps.splice(j, 1);
            this.fx.push(new SparkleFX(w.pos.x, w.pos.y - 10, 'text', 'POOF!', color(255, 236, 160)));
          }
        }
      }

      if (!p.isDead && p.owner === 'moo' && !this.fox.isKO && p.canHit()) {
        if (p5.Vector.dist(p.pos, this.fox.pos) < this.fox.r + p.r + 3) {
          const wasReturning = p.phase === 'RETURN';
          p.registerHit();
          const dealt = this.fox.takeDamage(1);
          this.game.sound.playSfx(dealt ? 'hit_2' : 'ui_click', 0.8);
          for (let k = 0; k < 6; k++) this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y, 'sparkle'));
          this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y - 12, 'text', dealt ? (wasReturning ? 'CURVE HIT! -1' : '-1') : 'SHIELD!', color(255, 224, 120)));
          if (this.fox.isKO) {
            this.handleLevelWin();
            return;
          }
        }
      } else if (!p.isDead && p.owner === 'fox') {
        if (dist(p.pos.x, p.pos.y, this.moo.pos.x, this.moo.pos.y - 14) < 12) {
          p.isDead = true;
          if (this.hurtMoo()) return;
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
      } else if (this.level >= 2 && p5.Vector.dist(this.fox.pos, pu.pos) < 18) {
        this.applyPowerUp('fox', pu.type);
        this.powerups.splice(i, 1);
      }
    }
  }

  /**
   * Écran de chargement entre deux niveaux : fait avancer le générateur FoxBoss.evolveBrainSteps
   * pendant ~10 ms par frame (le jeu reste fluide), puis applique le nouveau cerveau.
   * L'écran reste au moins 2,5 s pour qu'on ait le temps de le lire.
   */
  updateEvolution() {
    const evo = this.evo;
    if (!evo) return;
    evo.frames++;
    if (!evo.result) {
      const t0 = performance.now();
      while (performance.now() - t0 < 10) {
        const r = evo.iter.next();
        if (r.done) {
          evo.result = r.value;
          break;
        }
        evo.progress = r.value;
        evo.steps.push(r.value); // Historique pour rejouer la progression au rythme de la barre
      }
    }
    if (evo.result && evo.frames >= 150) {
      const evolved = evo.result;
      if (this.bossBrain && this.bossBrain !== evolved.brain && typeof this.bossBrain.dispose === 'function') {
        this.bossBrain.dispose();
      }
      this.bossBrain = evolved.brain;
      if (this.fox) this.fox.brain = this.bossBrain; // La carte LEVEL UP affiche le NOUVEAU cerveau
      this.bossGen += evo.gensToAdd;
      this.bossFitness = evolved.fitness;
      this.lastEvoTerms = evolved.terms;
      this.evo = null;
      this.endIdx = 0;
      this.state = 'LEVEL_UP';
      this.game.sound.playSfx('success_bell', 0.6);
    }
  }

  /** Carte "Hua Cheng évolue..." : barre de progression, île / génération en cours et fitness de chaque île. */
  drawEvolvingCard(g) {
    const evo = this.evo;
    if (!evo) return;
    const font = this.game.assets.font;
    const nextCfg = this.getLevelConfig(this.level + 1);
    const pr = evo.progress;
    const realFrac = evo.result ? 1 : (pr ? pr.step / pr.totalSteps : 0);
    const shown = Math.min(realFrac, evo.frames / 150);

    g.push();
    g.noStroke();
    g.fill(26, 20, 32, 170);
    g.rect(0, 0, 480, 272);
    g.pop();

    PixelUI.panel(g, 66, 36, 348, 198, g.color(250, 242, 212));
    PixelUI.ribbon(g, font, 240, 34, 214, 'LEVEL ' + this.level + ' CLEARED!', g.color(...nextCfg.badgeCol));
    const dots = '.'.repeat(1 + (Math.floor(frameCount / 20) % 3));
    PixelUI.txt(g, font, 'Hua Cheng is evolving his neural network' + dots, 240, 58, g.color(92, 62, 78), CENTER, 8.6);
    PixelUI.txt(g, font, 'Genetic algorithm trained on YOUR playstyle', 240, 73, g.color(134, 92, 102), CENTER, 7.2);

    // Barre de progression
    g.push();
    g.noStroke();
    g.fill(107, 75, 91);
    g.rect(92, 89, 296, 12, 4);
    g.fill(232, 220, 196);
    g.rect(93, 90, 294, 10, 3);
    g.fill(...nextCfg.badgeCol);
    g.rect(93, 90, Math.round(294 * shown), 10, 3);
    g.fill(255, 255, 255, 90);
    g.rect(93, 90, Math.round(294 * shown), 3, 3);
    g.pop();
    PixelUI.txt(g, font, Math.round(shown * 100) + '%', 240, 90, g.color(82, 54, 68), CENTER, 6.6);

    // Détails rejoués au rythme de la barre : on affiche l'étape (île, génération) correspondant au %
    const total = pr ? pr.totalSteps : 1;
    const shownIdx = Math.min(evo.steps.length, Math.floor(shown * total));
    const snap = shownIdx > 0 ? evo.steps[shownIdx - 1] : null;
    const isl = snap ? snap.island : 1;
    const gen = snap ? snap.generation : 0;
    const tested = snap ? snap.step * 40 : 0;
    PixelUI.txt(g, font, 'Island ' + isl + ' / 6   •   Generation ' + gen + ' / ' + evo.gensToAdd + '   •   ' + tested + ' brains tested', 240, 108, g.color(82, 54, 68), CENTER, 7);
    PixelUI.txt(g, font, 'Best fitness so far: ' + (snap ? snap.bestFitness.toFixed(1) : '...'), 240, 122, g.color(72, 126, 82), CENTER, 7.4);

    // Une barre par île (lignée indépendante) : la plus haute devient le nouveau cerveau (dorée à 100 %)
    const fits = snap ? snap.islandFits : [];
    const finalFits = evo.result ? evo.result.islandFits : fits;
    const lo = finalFits.length ? Math.min(...finalFits) - 4 : 0;
    const hi = finalFits.length ? Math.max(...finalFits) : 1;
    const done = shown >= 1 && evo.result;
    const champIdx = done ? finalFits.indexOf(hi) : -1;
    g.push();
    g.noStroke();
    for (let i = 0; i < 6; i++) {
      const bx = 128 + i * 40;
      const f = fits[i];
      g.fill(107, 75, 91, 70);
      g.rect(bx, 144, 24, 48, 2);
      if (f !== undefined) {
        const h = Math.max(4, Math.round(((f - lo) / Math.max(1, hi - lo)) * 46));
        const running = !done && i === isl - 1;
        if (i === champIdx) g.fill(255, 206, 92);
        else g.fill(nextCfg.badgeCol[0], nextCfg.badgeCol[1], nextCfg.badgeCol[2], running ? 150 + Math.round(Math.sin(frameCount * 0.2) * 60) : 255);
        g.rect(bx, 192 - h, 24, h, 2);
      }
    }
    g.pop();
    if (done) PixelUI.txt(g, font, 'Best island wins: I' + (champIdx + 1), 240, 132, g.color(176, 120, 40), CENTER, 6.6);
    for (let i = 0; i < 6; i++) {
      PixelUI.txt(g, font, 'I' + (i + 1), 140 + i * 40, 194, g.color(134, 92, 102), CENTER, 6);
    }
    const p = evo.profile;
    PixelUI.txt(g, font, 'Your style: speed ' + p.avgSpeed.toFixed(1) + '  •  jumps ' + (p.jumpRate * 60).toFixed(1) + '/min  •  avg x ' + Math.round(p.avgX), 240, 210, g.color(134, 92, 102), CENTER, 6.6);
  }

  /** Gère la victoire sur un niveau : neuro-évolution du boss pour le niveau suivant ou victoire finale ! */
  handleLevelWin() {
    this.game.sound.playSfx('success_bell', 0.95);
    for (let i = 0; i < 24; i++) {
      this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y, 'confetti'));
    }
    // L'essaim disparaît avec son leader
    for (const w of this.wisps) {
      for (let k = 0; k < 3; k++) this.fx.push(new SparkleFX(w.pos.x, w.pos.y, 'sparkle'));
    }
    this.wisps = [];
    this.phaseBanner = null;

    if (this.level < this.maxLevels) {
      // Bonus intermédiaire + Neuro-évolution réelle du cerveau du boss basée sur le combat de Moo !
      const stageBonus = this.level === 1 ? 8 : 12;
      this.totalTickets += stageBonus;
      this.game.save.addTickets(stageBonus);

      const n = Math.max(1, this.telemetry.samples);
      const profile = {
        avgX: this.telemetry.sumX / n,
        avgY: this.telemetry.sumY / n,
        avgSpeed: this.telemetry.sumSpeed / n,
        jumpRate: constrain(this.telemetry.jumps / Math.max(1, n / 60), 0, 1)
      };

      const gensToAdd = this.level === 1 ? 5 : 6;
      this.prevBossGen = this.bossGen;
      this.prevBossFitness = this.bossFitness;

      // Neuro-évolution par "îles" (6 lignées x 40 mutants par génération), exécutée petit à petit
      // derrière un écran de chargement (voir updateEvolution / drawEvolvingCard)
      this.evo = {
        iter: FoxBoss.evolveBrainSteps(this.bossBrain, profile, gensToAdd, 40, 6),
        gensToAdd,
        profile,
        progress: null,
        steps: [],
        result: null,
        frames: 0
      };
      this.state = 'EVOLVING';
    } else {
      this.finishDuel(true);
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
      else if (type === 'triple') this.fox.tripleFrames = 240;
      else if (type === 'heal') this.fox.hp = Math.min(this.fox.maxHp, this.fox.hp + (this.level <= 2 ? 2 : 3));
      this.fx.push(new SparkleFX(this.fox.pos.x, this.fox.pos.y - 14, 'text', 'BOSS STOLE ' + type.toUpperCase() + '!', color(255, 160, 120)));
    }
  }

  finishDuel(won) {
    this.endIdx = 0;
    if (won) {
      this.state = 'WIN';
      this.earnedStars = !this.wasHit ? 3 : (this.mooHp >= 3 ? 2 : 1);
      const finalBonus = this.earnedStars === 3 ? 24 : (this.earnedStars === 2 ? 18 : 12);
      this.earnedTickets = this.totalTickets + finalBonus;
      this.game.save.recordGameResult('fox', this.earnedStars, finalBonus);
      this.game.sound.playSfx('success_bell', 0.95);
    } else {
      this.state = 'LOSE';
      this.earnedStars = this.level >= 3 ? 2 : (this.level === 2 ? 1 : 0);
      this.earnedTickets = this.totalTickets + 3;
      if (this.earnedStars > 0) this.game.save.recordGameResult('fox', this.earnedStars, 3);
      else this.game.save.addTickets(3);
      this.game.sound.playSfx('fail_soft_2', 0.8);
    }
  }

  draw(g) {
    const assets = this.game.assets;
    const zBase = 'minigames/legend_of_moo/zelda/';
    const theme = this.stageTheme || this.getLevelConfig(this.level);

    // 1. Ciel Zelda adapté au niveau (jour pour Lv.1, crépuscule / braise pour Lv.2 & Lv.3)
    const userMood = this.game.save && this.game.save.data.skyMood === 'sunset' ? 'sunset' : 'day';
    const skyMood = theme.skyMoodOverride || userMood;
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.draw(g, assets, skyMood, 480, 0, 0);
    } else {
      g.background(126, 178, 212);
    }

    // 2. Temple thématique du niveau + plateformes & piliers
    this.drawTempleBackdrop(g, frameCount, theme);
    this.drawTempleStage(g, assets, zBase, theme);

    // 3. Bonus Zelda + Projectiles + Boss Mage de Feu + Moo
    for (const pu of this.powerups) pu.show(g);
    for (const p of this.projectiles) p.show(g);

    this.drawCrystals(g, theme);
    this.drawZeldaBoss(g, assets, theme);
    for (const w of this.wisps) w.show(g, theme.torchOuter);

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

    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.drawMoodGlaze(g, skyMood, 480, 272);
    }

    // 4. HUD + Visualiseur neuronal en direct (mode Debug [H])
    this.drawHud(g, theme);
    this.drawPhaseBanner(g, theme);
    if (Vehicle.debug && this.state === 'PLAYING' && this.fox && this.fox.brain) {
      this.drawMiniBrainHud(g, 360, 186, 112, 78);
    }

    if (this.state === 'INTRO') this.drawIntroCard(g);
    else if (this.state === 'EVOLVING') { PixelUI.flushLayer(g); this.drawEvolvingCard(g); }
    else if (this.state === 'LEVEL_UP') { PixelUI.flushLayer(g); this.drawLevelUpCard(g); }
    else if (this.state === 'WIN' || this.state === 'LOSE') { PixelUI.flushLayer(g); this.drawEndCard(g); }
  }

  /** Arrière-plan thématique qui change visuellement à chaque niveau ! */
  drawTempleBackdrop(g, t, th) {
    g.push();
    g.noStroke();

    // Collines pastel thématiques
    g.fill(...th.hills[0]);
    g.rect(0, 94, 480, 178);
    g.fill(...th.hills[1]);
    g.ellipse(70, 124, 220, 60);
    g.ellipse(410, 120, 240, 66);
    g.fill(...th.hills[2]);
    g.ellipse(240, 134, 360, 52);

    // Mur du temple en briques décalées
    const wx = 56;
    const ww = 368;
    const wy = 112;
    g.fill(107, 75, 91);
    g.rect(wx - 2, wy - 2, ww + 4, this.groundY - wy + 2);
    g.fill(...th.wall);
    g.rect(wx, wy, ww, this.groundY - wy);
    g.fill(...th.wallBrick);
    for (let row = 0, y = wy + 9; y < this.groundY; y += 10, row++) {
      g.rect(wx, y, ww, 1);
      for (let x = wx + (row % 2) * 12; x < wx + ww; x += 24) g.rect(x, y - 9, 1, 9);
    }
    // Créneaux
    for (let x = wx; x < wx + ww; x += 22) {
      const h = 6 + ((x * 7 + this.level * 3) % 5);
      g.fill(107, 75, 91);
      g.rect(x, wy - h - 1, 13, h + 1);
      g.fill(...th.crenel);
      g.rect(x + 1, wy - h, 11, h);
    }
    g.fill(90, 64, 80, 52);
    g.rect(wx, this.groundY - 18, ww, 18);

    // Grande arche centrale : vitrail lumineux avec Triforce
    const ax = 240;
    const aTop = 124;
    g.fill(107, 75, 91);
    g.rect(ax - 46, aTop + 24, 92, this.groundY - aTop - 24);
    g.arc(ax, aTop + 26, 92, 92, PI, TWO_PI);
    g.fill(...th.archFrame);
    g.rect(ax - 44, aTop + 24, 88, this.groundY - aTop - 24);
    g.arc(ax, aTop + 26, 88, 88, PI, TWO_PI);
    g.fill(...th.windowBg);
    g.rect(ax - 38, aTop + 26, 76, this.groundY - aTop - 26);
    g.arc(ax, aTop + 27, 76, 76, PI, TWO_PI);
    g.fill(...th.windowRay);
    g.rect(ax - 30, aTop + 30, 18, this.groundY - aTop - 30);

    const winBoost = (this.state === 'WIN' || this.state === 'LEVEL_UP') ? 90 : 0;
    const pulse = Math.round(42 + Math.sin(t * 0.07) * 18 + winBoost * 0.6);
    g.fill(th.triforce[0], th.triforce[1], th.triforce[2], pulse);
    g.circle(ax, 160, winBoost ? 80 : 52);
    g.fill(107, 75, 91);
    g.triangle(ax, 141, ax - 19, 175, ax + 19, 175);
    g.fill(th.triforce[0], th.triforce[1], th.triforce[2], Math.min(255, 195 + winBoost));
    g.triangle(ax, 145, ax - 8, 159, ax + 8, 159);
    g.triangle(ax - 8, 159, ax - 16, 173, ax, 173);
    g.triangle(ax + 8, 159, ax, 173, ax + 16, 173);

    // Colonnes + vignes / runes + bannières + torches thématiques
    const cols = [30, 150, 314, 434];
    for (let i = 0; i < cols.length; i++) {
      const cx = cols[i];
      g.fill(107, 75, 91);
      g.rect(cx - 1, 100, 18, this.groundY - 100);
      g.fill(...th.pillar);
      g.rect(cx, 101, 16, this.groundY - 101);
      g.fill(...th.pillarShade);
      g.rect(cx + 11, 101, 5, this.groundY - 101);
      g.fill(107, 75, 91);
      g.rect(cx - 4, 96, 24, 7, 1);
      g.rect(cx - 4, this.groundY - 7, 24, 7, 1);
      g.fill(...th.crenel);
      g.rect(cx - 3, 97, 22, 5);
      g.rect(cx - 3, this.groundY - 6, 22, 5);

      g.fill(...th.vine);
      for (let y = 106; y < this.groundY - 10; y += 7) {
        const vx = cx + 3 + Math.round(Math.sin(y * 0.3 + i) * 4);
        g.rect(vx, y, 2, 5);
        if (y % 21 === 1) {
          g.fill(...th.vineBloom);
          g.rect(vx + 2, y + 1, 2, 2);
          g.fill(...th.vine);
        }
      }

      g.fill(107, 75, 91);
      g.rect(cx + 2, 108, 12, 24);
      g.fill(...th.banner);
      g.rect(cx + 3, 108, 10, 22);
      g.triangle(cx + 3, 130, cx + 8, 135, cx + 13, 130);
      g.fill(...th.bannerTrim);
      g.rect(cx + 6, 113, 4, 9);

      const ty = 176;
      const flick = Math.sin(t * 0.25 + i * 1.9);
      g.fill(th.torchGlow[0], th.torchGlow[1], th.torchGlow[2], Math.round(42 + flick * 14));
      g.circle(cx + 8, ty - 3, 26 + flick * 3);
      g.fill(107, 75, 91);
      g.rect(cx + 6, ty, 4, 8);
      g.fill(...th.torchOuter);
      g.triangle(cx + 4, ty + 1, cx + 8, ty - 8 - Math.round(flick), cx + 12, ty + 1);
      g.fill(255, 244, 188);
      g.rect(cx + 7, ty - 4, 2, 4);
    }

    // Particules d'ambiance du niveau (mana doré / feux follets cyan / braises montantes)
    for (let i = 0; i < 14; i++) {
      const mx = Math.round(((i * 53 + t * (0.14 + (i % 3) * 0.05)) % 470) + 5);
      const my = this.level === 3
        ? Math.round(236 - ((t * (0.45 + (i % 3) * 0.15) + i * 27) % 140))
        : Math.round(106 + ((i * 31) % 124) + Math.sin(t * 0.06 + i) * 5);
      g.fill(th.mote[0], th.mote[1], th.mote[2], Math.round(95 + Math.sin(t * 0.1 + i) * 70));
      g.rect(mx, my, 2, 2);
    }
    g.pop();
  }

  /** Sol, plateformes et piliers de couverture adaptés au niveau actif. */
  drawTempleStage(g, assets, zBase, th) {
    const gy = this.groundY;
    g.push();
    g.noStroke();

    g.fill(107, 75, 91);
    g.rect(0, gy - 1, 480, 33);
    g.fill(...th.groundDirt);
    g.rect(0, gy + 4, 480, 28);
    g.fill(...th.groundPebble);
    for (let x = 6; x < 480; x += 26) {
      g.rect(x, gy + 12 + (x % 3) * 4, 6, 3, 1);
      g.rect(x + 13, gy + 22 - (x % 2) * 3, 4, 2, 1);
    }
    g.fill(...th.moss);
    g.rect(0, gy, 480, 5);
    g.fill(...th.mossLight);
    g.rect(0, gy, 480, 2);
    g.fill(...th.mossHang);
    for (let x = 3; x < 480; x += 9) g.rect(x, gy + 5, 2, (x % 3) + 1);

    for (const pl of this.platforms) {
      const px = Math.round(pl.x);
      const py = Math.round(pl.y);
      const isMoving = Boolean(pl.moveX || pl.moveY);
      g.fill(90, 70, 80, 60);
      g.rect(px + 3, py + 6, pl.w, pl.h);
      g.fill(107, 75, 91);
      g.rect(px - 1, py - 1, pl.w + 2, pl.h + 2, 2);
      g.fill(...th.wall);
      g.rect(px, py + 3, pl.w, pl.h - 3, 1);
      g.fill(...th.wallBrick);
      g.rect(px, py + pl.h - 3, pl.w, 3);
      for (let x = px + 14; x < px + pl.w; x += 16) g.rect(x, py + 4, 1, pl.h - 6);
      g.fill(...th.moss);
      g.rect(px, py, pl.w, 4, 1);
      g.fill(...th.mossLight);
      g.rect(px, py, pl.w, 1);
      // Lueur runique animée sous les plateformes lévitantes !
      if (isMoving) {
        const rg = 0.55 + 0.45 * Math.sin(frameCount * 0.12 + (pl.phase || 0));
        g.fill(th.triforce[0], th.triforce[1], th.triforce[2], Math.round(135 + rg * 100));
        g.rect(px + 6, py + pl.h - 2, pl.w - 12, 2);
        g.fill(th.torchGlow[0], th.torchGlow[1], th.torchGlow[2], Math.round(60 * rg));
        g.ellipse(px + pl.w / 2, py + pl.h + 4, pl.w * 0.7, 5);
      } else {
        g.fill(...th.mossHang);
        for (let x = px + 6; x < px + pl.w - 4; x += 13) g.rect(x, py + 4, 2, 3 + (x % 3));
      }
      for (let x = px + 9; x < px + pl.w - 6; x += 27) {
        g.fill(...th.triforce);
        g.rect(x, py - 2, 2, 2);
        g.fill(...th.vineBloom);
        g.rect(x + 11, py - 2, 2, 2);
      }
    }

    // Courants d'air chauds ascendants (Ember Sanctum)
    for (const u of (this.updrafts || [])) {
      const ux = u.x;
      const h = u.bottomY - u.topY;
      g.fill(255, 210, 140, 22);
      g.rect(ux, u.topY, u.w, h);
      // Grille de braise au sol
      g.fill(107, 75, 91);
      g.rect(ux + 2, u.bottomY - 3, u.w - 4, 4, 1);
      g.fill(255, 168, 86);
      g.rect(ux + 4, u.bottomY - 2, u.w - 8, 2);
      // Filets de vent & braises montantes
      for (let s = 0; s < 5; s++) {
        const sy = u.bottomY - ((frameCount * 2.1 + s * (h / 5)) % h);
        const sx = ux + 5 + ((s * 9) % (u.w - 10)) + Math.sin(frameCount * 0.1 + s) * 2;
        g.fill(255, 240, 190, 135);
        g.rect(Math.round(sx), Math.round(sy), 2, 7, 1);
      }
    }

    // Tremplins rebondissants (champignons pastel au Niv.1, runes lumineuses aux Niv.2-3)
    for (const jp of (this.jumpPads || [])) {
      const jx = Math.round(jp.x);
      const jy = Math.round(jp.y);
      const boing = jp.bounceTimer > 0 ? Math.sin((jp.bounceTimer / 16) * Math.PI) * 3.5 : 0;
      if (jp.kind === 'mushroom') {
        // Champignon rebondissant mignon !
        g.fill(107, 75, 91);
        g.rect(jx - 5, jy - 6 - Math.round(boing * 0.4), 10, 6 + Math.round(boing * 0.4));
        g.fill(248, 236, 206);
        g.rect(jx - 4, jy - 5 - Math.round(boing * 0.4), 8, 5 + Math.round(boing * 0.4));
        g.fill(107, 75, 91);
        g.ellipse(jx, jy - 8 - boing, 22, 10);
        g.fill(236, 98, 126);
        g.ellipse(jx, jy - 8 - boing, 20, 8);
        g.fill(255, 250, 232);
        g.circle(jx - 5, jy - 9 - boing, 3);
        g.circle(jx + 4, jy - 9 - boing, 3);
        g.circle(jx, jy - 11 - boing, 2.5);
      } else {
        // Socle runique rebondissant (Twilight & Ember)
        const pulse = 0.5 + 0.5 * Math.sin(frameCount * 0.14);
        g.fill(107, 75, 91);
        g.rect(jx - 11, jy - 5, 22, 5, 2);
        g.fill(th.triforce[0], th.triforce[1], th.triforce[2], Math.round(180 + pulse * 75));
        g.rect(jx - 9, jy - 4 - boing, 18, 3, 1);
        g.fill(255, 252, 230, Math.round(110 + pulse * 110));
        g.triangle(jx - 4, jy - 7 - boing, jx + 4, jy - 7 - boing, jx, jy - 12 - boing);
      }
    }

    for (const obs of this.obstacles) {
      if (obs.label === 'crystal') continue; // Dessinés à part (drawCrystals)
      const ox = Math.round(obs.pos.x - 11);
      const oy = Math.round(obs.pos.y - 12);
      g.fill(107, 75, 91);
      g.rect(ox - 1, oy - 1, 24, 18 + (gy - obs.pos.y), 2);
      g.fill(...th.wall);
      g.rect(ox, oy, 22, 16 + (gy - obs.pos.y), 1);
      g.fill(...th.wallBrick);
      g.rect(ox + 15, oy, 7, 16 + (gy - obs.pos.y));
      g.fill(...th.moss);
      g.rect(ox, oy, 22, 3);
      obs.showDebug(g);
    }
    g.pop();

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

  /** Boss : le Renard Mage de Feu super animé (inclinaison, squash/stretch, afterimages de dash, charge de sort & braises !). */
  drawZeldaBoss(g, assets, th) {
    const f = this.fox;
    if (!f) return;
    const t = frameCount;
    const hoverY = f.isKO ? 0 : Math.sin(t * 0.14) * 3.4;
    const px = Math.round(f.pos.x);
    const py = Math.round(f.pos.y + hoverY);

    let row = 0;
    let col = Math.floor(t / 7) % 5;
    if (f.isKO) { row = 5; col = Math.floor(t / 10) % 6; }
    else if (f.hurtFlash > 0) { row = 4; col = Math.floor(t / 2) % 5; }
    else if (f.throwAnimFrames > 0) { row = 3; col = Math.floor(t / 2) % 11; }
    else if (f.vel.magSq() > 0.04) { row = 2; col = Math.floor(t / 4) % 8; }
    const img = assets.getSheetFrame('characters/animals/fox/fox_new_sheet.png', 32, 32, col, row);
    const faceLeft = this.moo ? this.moo.pos.x < f.pos.x : f.vel.x < 0;
    const isRage = !f.isKO && f.hp <= Math.ceil(f.maxHp * 0.4);

    // 0. Braises flottantes échappées de la queue + silhouettes fantômes de dash !
    g.push();
    g.noStroke();
    for (const em of (f.emberTrail || [])) {
      const ea = Math.round((em.life / em.maxLife) * 220);
      g.fill(th.torchOuter[0], th.torchOuter[1], th.torchOuter[2], ea);
      g.rect(Math.round(em.x) - 1, Math.round(em.y) - 1, 3, 3, 1);
      g.fill(255, 244, 180, ea);
      g.rect(Math.round(em.x), Math.round(em.y), 1, 1);
    }
    if (img && f.dashTrail && f.dashTrail.length > 0) {
      for (const dt of f.dashTrail) {
        const frac = dt.life / dt.maxLife;
        g.push();
        g.translate(Math.round(dt.x), Math.round(dt.y));
        g.rotate(dt.tilt || 0);
        if (g.drawingContext) g.drawingContext.globalAlpha = frac * 0.36;
        g.scale(faceLeft ? -1.6 : 1.6, 1.6);
        g.image(img, -16, -24);
        if (g.drawingContext) g.drawingContext.globalAlpha = 1;
        g.pop();
      }
    }
    g.pop();

    g.push();
    g.translate(px, py);
    g.noStroke();
    if (!f.isKO) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (isRage ? 0.24 : 0.15));
      const aura = th.auraCol;
      g.fill(aura[0], aura[1], aura[2], Math.round((isRage ? 48 : 32) + pulse * 36));
      g.circle(0, -6, 36 + this.level * 3 + pulse * (isRage ? 7 : 4));
      g.fill(255, 224, 160, Math.round(24 + pulse * 24));
      g.circle(0, -6, 22 + (isRage ? 4 : 0));

      // Nombre de flammes en orbite = 2 + niveau (tournent plus vite en mode Rage !)
      const flameCount = 2 + this.level;
      const orbitSpd = (0.06 + this.level * 0.014) * (isRage ? 1.55 : 1);
      for (let i = 0; i < flameCount; i++) {
        const a = t * orbitSpd + (TWO_PI * i) / flameCount;
        const fx = Math.round(Math.cos(a) * (18 + this.level));
        const fy = Math.round(-6 + Math.sin(a) * 8);
        g.fill(107, 75, 91);
        g.rect(fx - 2, fy - 3, 5, 6, 1);
        g.fill(...th.torchOuter);
        g.rect(fx - 1, fy - 2, 3, 4);
        g.fill(255, 240, 166);
        g.rect(fx, fy - 1, 1, 2);
      }

      // Télégraphe visuel de charge de sort juste avant le tir (throwCooldown 18 -> 1) !
      if (f.throwCooldown > 0 && f.throwCooldown <= 18) {
        const ch = 1 - f.throwCooldown / 18;
        const orbX = faceLeft ? -15 : 15;
        const orbY = -8;
        g.noFill();
        g.stroke(th.torchGlow[0], th.torchGlow[1], th.torchGlow[2], Math.round(120 + ch * 130));
        g.strokeWeight(1);
        g.circle(orbX, orbY, 4 + ch * 12);
        g.noStroke();
        g.fill(255, 244, 178, Math.round(160 + ch * 95));
        g.circle(orbX, orbY, 2 + ch * 5);
      }
    }
    if (f.hasShield) {
      g.noFill();
      g.stroke(120, 224, 255, 210);
      g.strokeWeight(1.5);
      g.circle(0, -6, 36);
      g.noStroke();
    }

    // Inclinaison dynamique + squash & stretch expressif (dash, lancer de sort, coup reçu) !
    let sx = 1.6;
    let sy = 1.6;
    let rot = f.animTilt || 0;
    if (f.hurtFlash > 0) {
      const wobble = Math.sin(t * 1.4) * 0.24;
      rot += wobble;
      sx = 1.82;
      sy = 1.38;
    } else if (f.throwAnimFrames > 0) {
      const snap = f.throwAnimFrames / 16;
      sx = 1.6 + snap * 0.28;
      sy = 1.6 - snap * 0.16;
      rot += (faceLeft ? -0.18 : 0.18) * snap;
    } else if (f.dashAnimFrames > 0) {
      sx = 1.85;
      sy = 1.38;
    } else {
      const breath = Math.sin(t * 0.18) * 0.06;
      sx = 1.6 + breath;
      sy = 1.6 - breath;
    }

    if (f.hurtFlash > 0 && Math.floor(t / 2) % 2 === 0 && g.drawingContext) {
      g.drawingContext.globalAlpha = 0.5;
    }
    g.rotate(rot);
    g.scale(faceLeft ? -sx : sx, sy);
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
      if (f.state === 'HIDE' && f.hideCrystal && this.moo) {
        // Ligne de vue Moo -> cristal -> cachette (comportement HIDE)
        g.push();
        g.strokeWeight(1);
        g.stroke(140, 220, 255, 170);
        g.line(this.moo.pos.x, this.moo.pos.y - 14, f.hideCrystal.pos.x, f.hideCrystal.pos.y);
        g.stroke(255, 236, 140, 200);
        g.line(f.hideCrystal.pos.x, f.hideCrystal.pos.y, f.hideTarget.x, f.hideTarget.y);
        g.noFill();
        g.circle(f.hideTarget.x, f.hideTarget.y, 8);
        g.pop();
      }
      PixelUI.drawTag(g, assets.font, f.state + ' • P' + this.bossPhase + ' • GEN ' + f.generation, px, py - 34, g.color(247, 235, 170));
      f.drawDebugVectors(g);
    }
  }

  /** Cristaux flottants de Phase 3 (des Obstacle, donc des Vehicle qui se déplacent par steering). */
  drawCrystals(g, th) {
    if (this.crystals.length === 0) return;
    const t = frameCount;
    g.push();
    g.noStroke();
    for (const c of this.crystals) {
      const x = Math.round(c.pos.x);
      const y = Math.round(c.pos.y);
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.08 + c.phaseOff);
      // Ombre portée au sol + halo
      g.fill(60, 40, 60, 40);
      g.ellipse(x, this.groundY + 1, Math.max(6, 18 - (this.groundY - y) * 0.04), 4);
      g.fill(th.triforce[0], th.triforce[1], th.triforce[2], Math.round(40 + pulse * 40));
      g.circle(x, y, 30 + pulse * 4);
      // Losange de cristal
      g.fill(107, 75, 91);
      g.quad(x, y - 16, x + 10, y, x, y + 16, x - 10, y);
      g.fill(th.windowRay[0], th.windowRay[1], th.windowRay[2]);
      g.quad(x, y - 14, x + 8, y, x, y + 14, x - 8, y);
      g.fill(th.triforce[0], th.triforce[1], th.triforce[2]);
      g.quad(x, y - 14, x + 8, y, x, y + 14, x, y);
      g.fill(255, 255, 255, 200);
      g.quad(x - 3, y - 7, x - 1, y - 10, x - 1, y - 2, x - 4, y);
      // Petites runes en orbite
      for (let k = 0; k < 3; k++) {
        const a = t * 0.05 + k * 2.1 + c.phaseOff;
        g.fill(255, 252, 230, 200);
        g.rect(Math.round(x + Math.cos(a) * 15), Math.round(y + Math.sin(a) * 6), 2, 2);
      }
    }
    g.pop();
    for (const c of this.crystals) c.showDebug(g);
  }

  /** Grande bannière annonçant le changement de phase du boss. */
  drawPhaseBanner(g, th) {
    const b = this.phaseBanner;
    if (!b || this.state !== 'PLAYING') return;
    b.timer--;
    if (b.timer <= 0) {
      this.phaseBanner = null;
      return;
    }
    const font = this.game.assets.font;
    PixelUI.ribbon(g, font, 240, 50, 236, b.title, g.color(...th.badgeCol), 8.5);
    PixelUI.panel(g, 104, 70, 272, 15, g.color(250, 242, 212));
    PixelUI.txt(g, font, b.sub, 240, 73, g.color(92, 62, 78), CENTER, 6.6, 264);
  }

  /** Dessine le graphe en direct du réseau de neurones (8 -> 8 -> 4) du boss (poids & activations). */
  drawMiniBrainHud(g, x, y, w, h) {
    const font = this.game.assets.font;
    const nn = this.fox && this.fox.brain ? this.fox.brain : this.bossBrain;
    if (!nn || !nn._cachedLayers || nn._cachedLayers.length < 2) return;

    PixelUI.panel(g, x, y, w, h, g.color(42, 32, 48, 225));
    PixelUI.txt(g, font, 'BOSS NN  GEN ' + this.bossGen, x + Math.round(w / 2), y + 3, g.color(255, 236, 148), CENTER, 6.2);

    const l0 = nn._cachedLayers[0]; // 8 -> 8
    const l1 = nn._cachedLayers[1]; // 8 -> 4
    const xs = [x + 14, x + Math.round(w / 2), x + w - 14];
    const counts = [l0.inSize, l0.outSize, l1.outSize];
    const topY = y + 16;
    const availH = h - 22;

    const nodeY = (layerIdx, idx) => {
      const c = counts[layerIdx];
      return topY + Math.round(((idx + 0.5) / c) * availH);
    };

    g.push();
    // Synapses couche 0 -> 1 et 1 -> 2 (vert = poids positif, rose = poids négatif)
    g.strokeWeight(0.8);
    for (let i = 0; i < l0.inSize; i++) {
      for (let j = 0; j < l0.outSize; j++) {
        const wt = l0.w[i * l0.outSize + j];
        if (Math.abs(wt) < 0.25) continue;
        const a = Math.min(180, Math.round(Math.abs(wt) * 110));
        if (wt >= 0) g.stroke(142, 236, 168, a);
        else g.stroke(246, 134, 168, a);
        g.line(xs[0], nodeY(0, i), xs[1], nodeY(1, j));
      }
    }
    for (let i = 0; i < l1.inSize; i++) {
      for (let j = 0; j < l1.outSize; j++) {
        const wt = l1.w[i * l1.outSize + j];
        if (Math.abs(wt) < 0.2) continue;
        const a = Math.min(200, Math.round(Math.abs(wt) * 120));
        if (wt >= 0) g.stroke(142, 236, 168, a);
        else g.stroke(246, 134, 168, a);
        g.line(xs[1], nodeY(1, i), xs[2], nodeY(2, j));
      }
    }

    // Neurones illuminés selon leur activation courante
    g.noStroke();
    const inVals = this.fox ? this.fox.lastInputs : null;
    const hidVals = l0.buf;
    const outVals = this.fox ? this.fox.lastOutputs : l1.buf;
    const allVals = [inVals, hidVals, outVals];
    for (let li = 0; li < 3; li++) {
      for (let i = 0; i < counts[li]; i++) {
        const v = allVals[li] ? constrain(allVals[li][i], 0, 1) : 0.5;
        g.fill(255, Math.round(180 + v * 75), Math.round(120 + v * 120));
        g.circle(xs[li], nodeY(li, i), 4.5);
      }
    }
    g.pop();
  }

  drawHud(g, th) {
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

    // Badge central Niveau + Génération neuronale du Boss
    PixelUI.panel(g, 144, 4, 138, 17, g.color(250, 242, 212));
    g.push();
    g.noStroke();
    g.fill(...th.badgeCol);
    g.rect(144, 4, 4, 17, 1, 0, 0, 1);
    g.pop();
    PixelUI.txt(g, font, 'LV.' + this.level + '/' + this.maxLevels + '  •  AI GEN ' + this.bossGen, 215, 9, g.color(92, 62, 78), CENTER, 6.8);

    // Barre de vie du Renard Mage de Feu
    PixelUI.panel(g, 290, 4, 142, 17, g.color(250, 242, 212));
    g.push();
    g.noStroke();
    g.fill(...th.auraCol);
    g.rect(290, 4, 4, 17, 1, 0, 0, 1);
    const ratio = this.fox ? constrain(this.fox.hp / this.fox.maxHp, 0, 1) : 0;
    g.fill(107, 75, 91);
    g.rect(342, 9, 84, 8, 2);
    g.fill(...th.auraCol);
    g.rect(343, 10, Math.round(82 * ratio), 6, 2);
    g.fill(255, 224, 180);
    g.rect(343, 10, Math.round(82 * ratio), 2);
    if (this.fox && this.fox.hasShield) {
      g.fill(120, 224, 255);
      g.rect(343, 10, 82, 1);
    }
    // Repères des phases 2 (60 %) et 3 (30 %) sur la barre de vie
    g.fill(250, 242, 212);
    g.rect(343 + Math.round(82 * 0.6), 9, 1, 8);
    g.rect(343 + Math.round(82 * 0.3), 9, 1, 8);
    g.pop();
    PixelUI.txt(g, font, 'HUA CHENG', 298, 9, g.color(168, 106, 112), LEFT, 6.5);

    // Bonus actifs de Moo
    const tags = [];
    if (this.state === 'PLAYING') {
      const stock = this.getBoomerangStock();
      tags.push('RANG ' + Math.max(0, stock.cap - stock.inFlight) + '/' + stock.cap);
    }
    if (this.mooShield) tags.push('SHIELD');
    if (this.tripleFrames > 0) tags.push('TRIPLE x' + Math.ceil(this.tripleFrames / 60) + 's');
    tags.forEach((tg, i) => PixelUI.hudChip(g, font, 8 + i * 84, 25, 78, '', tg, [120, 200, 240]));

    // Mode Debug [H] : sélecteur de niveau cliquable [LV1] [LV2] [LV3] (ou touches 1/2/3)
    if (Vehicle.debug) {
      const { mx, my } = this.game.getMouseBufferPos();
      for (const r of this.getDebugLevelRects()) {
        const active = this.level === r.lvl;
        const hov = PixelUI.pointInRect(mx, my, r);
        PixelUI.drawButton(
          g, font, r, 'LV' + r.lvl, active || hov,
          active ? g.color(223, 240, 187) : g.color(250, 242, 212),
          g.color(246, 232, 152)
        );
      }
    }
  }

  drawIntroCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    this.startBtn = { x: 180, y: 204, w: 120, h: 24 };
    PixelUI.drawRulesCard(g, font, {
      title: 'THE LEGEND OF MOO',
      headerCol: g.color(96, 160, 112),
      rules: [
        'Conquer 3 evolving temples: Sunlit Sanctuary, Twilight Shrine & Ember Sanctum!',
        'Click to throw boomerangs: they curve back to you, catch them to throw again (max 4)!',
        'Boss phases: a Wisp Swarm at 60% HP, then Crystal Hide & Seek at 30% HP!',
        'Its Neural Network evolves from your playstyle each level. Grab shields & potions!'
      ],
      controls: 'A/D: Run  |  W/Up/Space: Double-Jump  |  S: Drop  |  Click: Boomerang  |  H: Neural HUD',
      ai: 'TF.js NN (8->8->4) + GA - Steering: pursue, evade, hide, leader-following flock, seek boomerang',
      btnRect: this.startBtn,
      btnLabel: 'QUEST! (Space)',
      mx,
      my
    });
  }

  /** Écran de transition entre niveaux montrant le cerveau neuronal du boss qui vient d'évoluer ! */
  drawLevelUpCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const nextCfg = this.getLevelConfig(this.level + 1);

    g.push();
    g.noStroke();
    g.fill(26, 20, 32, 155);
    g.rect(0, 0, 480, 272);
    g.pop();

    PixelUI.panel(g, 66, 36, 348, 198, g.color(250, 242, 212));
    PixelUI.ribbon(g, font, 240, 34, 214, 'LEVEL ' + this.level + ' CLEARED!', g.color(...nextCfg.badgeCol));

    PixelUI.txt(g, font, 'NEXT STAGE: ' + nextCfg.name, 240, 58, g.color(92, 62, 78), CENTER, 9);
    PixelUI.txt(g, font, 'Hua Cheng the Fox Mage studied your moves and evolved!', 240, 74, g.color(134, 92, 102), CENTER, 7.6);

    // Visualisation directe du réseau de neurones 8 -> 8 -> 4 qui vient d'évoluer !
    this.drawMiniBrainHud(g, 84, 92, 146, 84);

    // Statistiques d'évolution à droite du graphe
    PixelUI.panel(g, 240, 92, 158, 84, g.color(242, 230, 196));
    PixelUI.txt(g, font, 'NEURO-EVOLUTION', 319, 98, g.color(142, 82, 104), CENTER, 7.5);
    PixelUI.txt(g, font, 'AI Gen: ' + this.prevBossGen + '  ->  ' + this.bossGen, 250, 116, g.color(82, 54, 68), LEFT, 8);
    PixelUI.txt(g, font, 'Fitness: ' + this.prevBossFitness.toFixed(1) + ' -> ' + this.bossFitness.toFixed(1), 250, 132, g.color(72, 126, 82), LEFT, 8);
    PixelUI.txt(g, font, 'New Skill: ' + (this.level === 1 ? 'Boost Steal + Smart Dodge' : 'Multi-Shot + Lead Aim'), 250, 148, g.color(162, 78, 92), LEFT, 7);
    PixelUI.txt(g, font, 'Moo healed +2 Hearts!', 250, 162, g.color(96, 142, 88), LEFT, 7.2);

    // Boutons Next Level / Back to Fair
    const nextBtn = { x: 108, y: 190, w: 136, h: 24 };
    const hubBtn  = { x: 254, y: 190, w: 120, h: 24 };
    this._lvlNextBtn = nextBtn;
    this._lvlHubBtn = hubBtn;

    if (this.endIdx === undefined) this.endIdx = 0;
    if (PixelUI.pointInRect(mx, my, nextBtn)) this.endIdx = 0;
    else if (PixelUI.pointInRect(mx, my, hubBtn)) this.endIdx = 1;

    const nextLbl = this.level + 1 === this.maxLevels ? 'FINAL LEVEL (Space)' : 'LEVEL 2 (Space)';
    PixelUI.drawButton(g, font, nextBtn, (this.endIdx === 0 ? '> ' : '') + nextLbl, this.endIdx === 0, g.color(223, 240, 187), g.color(246, 232, 152));
    PixelUI.drawButton(g, font, hubBtn, (this.endIdx === 1 ? '> ' : '') + 'Back to Fair', this.endIdx === 1, g.color(238, 224, 186), g.color(246, 214, 198));
  }

  drawEndCard(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const won = this.state === 'WIN';

    if (this.endIdx === undefined) this.endIdx = 0;
    if (PixelUI.pointInRect(mx, my, this.retryEndBtn)) this.endIdx = 0;
    else if (PixelUI.pointInRect(mx, my, this.hubEndBtn)) this.endIdx = 1;

    PixelUI.drawResultCard(g, font, {
      title: won ? 'ALL 3 TEMPLES CLEARED!' : 'DEFEATED AT LEVEL ' + this.level,
      mood: won ? (this.earnedStars === 3 ? 'gold' : 'win') : 'lose',
      stars: won ? this.earnedStars : (this.earnedStars > 0 ? this.earnedStars : null),
      lines: won
        ? [!this.wasHit ? 'Flawless run across all 3 stages!' : 'Outsmarted Hua Cheng the Fox Mage (Gen ' + this.bossGen + ')!', 'Hearts left: ' + this.mooHp + ' / ' + this.mooMaxHp]
        : ['Hua Cheng the Fox Mage (Gen ' + this.bossGen + ') adapted fast!', this.bossPhase >= 3 ? 'Tip: when Hua Cheng hides, run or jump to flank him!' : 'Tip: hit a wisp when it flashes and dives at you!'],
      tickets: this.earnedTickets,
      labels: [won ? 'Play Again' : 'Retry Lv.' + this.level, 'Back to Fair'],
      selIdx: this.endIdx
    });
  }

  backToHub() {
    this.game.sound.playSfx('ui_click');
    this.game.scenes.switchTo('hub', { fromBooth: 'fox' });
  }

  mousePressed(mx, my) {
    if (Vehicle.debug) {
      const hit = this.getDebugLevelRects().find((r) => PixelUI.pointInRect(mx, my, r));
      if (hit) {
        this.debugJumpToLevel(hit.lvl);
        return;
      }
    }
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
    if (this.state === 'LEVEL_UP') {
      if (this._lvlNextBtn && PixelUI.pointInRect(mx, my, this._lvlNextBtn)) {
        this.setupLevel(this.level + 1, false, false);
      } else if (this._lvlHubBtn && PixelUI.pointInRect(mx, my, this._lvlHubBtn)) {
        this.backToHub();
      }
      return;
    }
    if (this.state === 'WIN' || this.state === 'LOSE') {
      if (PixelUI.pointInRect(mx, my, this.retryEndBtn)) {
        if (this.state === 'WIN') this.resetCampaign(false);
        else this.setupLevel(this.level, false, true);
      } else if (PixelUI.pointInRect(mx, my, this.hubEndBtn)) {
        this.backToHub();
      }
    }
  }

  /** Actions de la page PAUSED du livre-menu. */
  getPauseActions() {
    return [{ label: 'Restart Lv.1', action: () => this.resetCampaign(false) }];
  }

  keyPressed(k, kc) {
    if (Vehicle.debug && (k === '1' || k === '2' || k === '3')) {
      this.debugJumpToLevel(Number(k));
      return;
    }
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
    if (this.state === 'LEVEL_UP' || this.state === 'WIN' || this.state === 'LOSE') {
      if (this.endIdx === undefined) this.endIdx = 0;
      if (kc === LEFT_ARROW || kc === RIGHT_ARROW || kc === UP_ARROW || kc === DOWN_ARROW ||
          k === 'a' || k === 'A' || k === 'd' || k === 'D' || k === 'q' || k === 'Q') {
        this.endIdx = (this.endIdx + 1) % 2;
        this.game.sound.playSfx('ui_click', 0.5);
      } else if (k === ' ' || kc === ENTER) {
        if (this.endIdx === 0) {
          if (this.state === 'LEVEL_UP') this.setupLevel(this.level + 1, false, false);
          else if (this.state === 'WIN') this.resetCampaign(false);
          else this.setupLevel(this.level, false, true);
        } else {
          this.backToHub();
        }
        this.endIdx = 0;
      }
    }
  }
}
