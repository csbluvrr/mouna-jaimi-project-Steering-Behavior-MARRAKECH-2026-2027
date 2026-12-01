/**
 * Le Renard Mage de Feu dans The Legend of Moo (sous-classe de Vehicle).
 * Combine Steering Behaviors (BehaviorManager) + Réseau de Neurones TensorFlow.js (NeuralNetwork)
 * qui évolue par algorithme génétique d'un niveau à l'autre en apprenant du style de jeu de Moo !
 *
 * Topologie du cerveau neuronal (8 -> 8 -> 4, sigmoïde) :
 * - 8 entrées normalisées : dx, dy, distance à Moo, vitesse de Moo (vx, vy),
 *   distance & côté du boomerang le plus proche, ratio de PV restants.
 * - 4 sorties continues : force tactique (steerX, steerY), anticipation de tir (leadAim),
 *   et cadence / esquive agressive (aggression).
 * - Comportements Steering en parallèle : wander, pursue, seekPowerup, flee, evadeCarrot,
 *   neuralTactics (piloté par le réseau de neurones), hide, avoid et boundaries.
 * - 3 phases selon les PV : Phase 1 (duel), Phase 2 (<= 60 % : invoque un essaim de FireWisp qui le
 *   suivent en formation), Phase 3 (<= 30 % : des cristaux flottants surgissent et le renard blessé
 *   applique le comportement HIDE : il se cache derrière le cristal le plus proche, du côté opposé à Moo).
 */
class FoxBoss extends Vehicle {
  constructor(x, y, assets, options = {}) {
    const level = options.level || 1;
    const speedByLevel = level === 1 ? 1.75 : (level === 2 ? 1.95 : 2.25);
    const forceByLevel = level === 1 ? 0.20 : (level === 2 ? 0.22 : 0.26);
    super(x, y, speedByLevel, forceByLevel);

    this.assets = assets;
    this.level = level;
    this.baseMaxSpeed = speedByLevel;
    this.r = 9;
    this.maxHp = level === 1 ? 8 : (level === 2 ? 10 : 13);
    this.hp = this.maxHp;
    this.hasShield = false;
    this.tripleFrames = 0; // Le boss peut aussi voler les bonus Magic 3x !
    this.visionRadius = 380; // Toujours alerte sur toute l'arène !
    this.aheadScale = 18;

    this.state = 'STRAFE_THROW';
    this.throwCooldown = 44;
    this.dashCooldown = 0;
    this.orbitDir = Math.random() < 0.5 ? 1 : -1;
    this.orbitFlipTimer = 140;
    this.throwAnimFrames = 0;
    this.dashAnimFrames = 0;
    this.hurtFlash = 0;
    this.isKO = false;
    this.animTilt = 0;
    this.dashTrail = [];   // Silhouettes fantômes lumineuses lors des dashs & esquives
    this.emberTrail = [];  // Braises flottantes s'échappant de la queue du renard

    // Comportement HIDE (Phase 3) : se cacher derrière un cristal après avoir été touché
    this.hideTarget = createVector(x, y);
    this.hideCrystal = null;
    this.hideTimer = 0;
    this.hideCooldown = 0;
    this.lastHurtTimer = 0;

    this.mooRef = null;
    this.mooVyRef = 0;
    this.powerupRef = null;
    this.threatCarrot = null;
    this.obstaclesRef = [];

    // Cerveau neuronal TensorFlow.js (8 entrées -> 8 neurones cachés -> 4 sorties)
    this.generation = options.generation || 1;
    this.brainFitness = options.fitness || 0;
    this.brain = options.brain || (typeof NeuralNetwork !== 'undefined'
      ? new NeuralNetwork(8, 8, 4, { hiddenLayers: 1, activation: 'sigmoid' })
      : null);
    this.lastInputs = new Float32Array(8);
    this.lastOutputs = new Float32Array([0.5, 0.5, 0.5, 0.6]);
    this.neuralForce = createVector(0, 0);

    // Poids du réseau neuronal qui augmente à mesure que le boss apprend d'un niveau à l'autre !
    this.neuralWeight = level === 1 ? 1.15 : (level === 2 ? 1.55 : 2.0);

    this.vel = p5.Vector.random2D().mult(this.baseMaxSpeed * 0.9);

    // Enregistrement de tous les comportements dans BehaviorManager
    this.behaviors.add('orbitStrafe', (v) => v.computeOrbitStrafe(), 1.65, true);
    this.behaviors.add('pursue', (v) => v.mooRef ? v.pursue(v.mooRef, 12) : createVector(0, 0), 1.45, false);
    this.behaviors.add('seekPowerup', (v) => v.powerupRef ? v.seek(v.powerupRef.pos) : createVector(0, 0), 3.4, false);
    this.behaviors.add('flee', (v) => v.mooRef ? v.flee(v.mooRef.pos, 115) : createVector(0, 0), 1.35, false);
    this.behaviors.add('hide', (v) => v.arrive(v.hideTarget), 3.0, false);
    this.behaviors.add('neuralTactics', (v) => v.neuralForce.copy(), this.neuralWeight, true);
    this.behaviors.add('evadeCarrot', (v) => {
      if (!v.threatCarrot) return createVector(0, 0);
      return v.evade(v.threatCarrot, 7, 78 + v.level * 12);
    }, 3.1 + level * 0.35, true);
    this.behaviors.add('avoid', (v) => v.avoid(v.obstaclesRef), 2.4, true);
    this.behaviors.add('boundaries', (v) => v.boundaries(20, 34, 440, 198, 22), 2.5, true);
  }

  /** Phase du combat selon les PV restants (1 = duel, 2 = essaim de feux follets, 3 = cristaux + hide). */
  getPhase() {
    const ratio = this.hp / Math.max(1, this.maxHp);
    if (ratio <= 0.3) return 3;
    if (ratio <= 0.6) return 2;
    return 1;
  }

  /**
   * Comportement HIDE (Reynolds / Buckland) : pour chaque cristal, le point de cachette est
   * de l'autre côté du cristal par rapport à Moo : cachette = cristal + normalize(cristal - Moo) * (r + marge).
   * On choisit la cachette la plus proche du renard, puis on y va avec arrive().
   */
  computeHidingSpot(moo, crystals) {
    let best = Infinity;
    this.hideCrystal = null;
    for (const c of crystals) {
      const ax = c.pos.x - moo.pos.x;
      const ay = c.pos.y - (moo.pos.y - 14);
      const m = Math.max(1, Math.hypot(ax, ay));
      const hx = c.pos.x + (ax / m) * (c.r + 17);
      const hy = c.pos.y + (ay / m) * (c.r + 17);
      const d = (hx - this.pos.x) * (hx - this.pos.x) + (hy - this.pos.y) * (hy - this.pos.y);
      if (d < best) {
        best = d;
        this.hideTarget.set(hx, hy);
        this.hideCrystal = c;
      }
    }
    return this.hideCrystal !== null;
  }

  /** Force de contournement aérien dynamique autour de Moo (empêche le boss de jamais rester figé !). */
  computeOrbitStrafe() {
    if (!this.mooRef) return this.wander();
    const toBoss = createVector(this.pos.x - this.mooRef.pos.x, this.pos.y - (this.mooRef.pos.y - 26));
    const d = Math.max(1, toBoss.mag());
    const idealDist = this.level === 1 ? 135 : (this.level === 2 ? 120 : 108);
    // Composante tangentielle (tourne vivement au-dessus de Moo) + rappel vers la distance optimale
    const tx = (-toBoss.y / d) * this.orbitDir;
    const ty = (toBoss.x / d) * this.orbitDir * 0.72;
    const radial = constrain((idealDist - d) / 70, -0.75, 0.75);
    const desired = createVector(tx + (toBoss.x / d) * radial, ty + (toBoss.y / d) * radial);
    if (desired.magSq() < 0.01) desired.set(this.orbitDir, -0.4);
    desired.setMag(this.maxSpeed);
    const steer = p5.Vector.sub(desired, this.vel);
    steer.limit(this.maxForce);
    return steer;
  }

  /** Calcule les 8 capteurs normalisés et exécute le forward-pass du réseau de neurones. */
  think(moo, mooVy, threat) {
    const dx = (moo.pos.x - this.pos.x) / 240;
    const dy = ((moo.pos.y - 14) - this.pos.y) / 140;
    const dMoo = Math.hypot(moo.pos.x - this.pos.x, (moo.pos.y - 14) - this.pos.y);

    let threatDist = 1.0;
    let threatSide = 0.5;
    if (threat) {
      const td = p5.Vector.dist(this.pos, threat.pos);
      threatDist = constrain(td / 120, 0, 1);
      // Produit vectoriel pour savoir de quel côté esquiver le boomerang
      const rx = this.pos.x - threat.pos.x;
      const ry = this.pos.y - threat.pos.y;
      const cross = threat.vel.x * ry - threat.vel.y * rx;
      threatSide = cross >= 0 ? 1.0 : 0.0;
    }

    this.lastInputs[0] = constrain((dx + 1) * 0.5, 0, 1);
    this.lastInputs[1] = constrain((dy + 1) * 0.5, 0, 1);
    this.lastInputs[2] = constrain(dMoo / 320, 0, 1);
    this.lastInputs[3] = constrain((moo.vel.x + 3) / 6, 0, 1);
    this.lastInputs[4] = constrain((mooVy + 6) / 12, 0, 1);
    this.lastInputs[5] = threatDist;
    this.lastInputs[6] = threatSide;
    this.lastInputs[7] = constrain(this.hp / Math.max(1, this.maxHp), 0, 1);

    if (this.brain) {
      const out = this.brain.predict(this.lastInputs);
      this.lastOutputs[0] = out[0];
      this.lastOutputs[1] = out[1];
      this.lastOutputs[2] = out[2];
      this.lastOutputs[3] = out[3];
    }

    // Conversion des 2 premiers neurones en direction tactique normalisée (ne freine JAMAIS le boss !)
    const nx = this.lastOutputs[0] * 2 - 1;
    const ny = this.lastOutputs[1] * 2 - 1;
    const nMag = Math.hypot(nx, ny);
    if (nMag > 0.08) {
      const desiredX = (nx / nMag) * this.maxSpeed;
      const desiredY = (ny / nMag) * this.maxSpeed;
      this.neuralForce.set(desiredX - this.vel.x, desiredY - this.vel.y);
      this.neuralForce.limit(this.maxForce);
    } else {
      this.neuralForce.set(0, 0);
    }
  }

  /** Choisit l'état courant et active/désactive les comportements correspondants. */
  updateStateMachine(moo, powerups, projectiles) {
    this.mooRef = moo;

    // À partir du Niveau 2, le boss apprend à voler les bonus sur toute l'arène !
    this.powerupRef = null;
    if (this.level >= 2 && powerups && powerups.length > 0) {
      let bestP = Infinity;
      for (const pu of powerups) {
        const d = p5.Vector.dist(this.pos, pu.pos);
        if (d < bestP) {
          bestP = d;
          this.powerupRef = pu;
        }
      }
    }

    // Détecte le boomerang le plus proche pour l'esquiver (evade + dash + entrée neuronale)
    this.threatCarrot = null;
    let bestC = 82 + this.level * 14;
    for (const p of projectiles) {
      // Angle mort voulu : le renard n'anticipe pas la courbe de retour du boomerang (à exploiter !)
      if (p.owner !== 'moo' || p.phase === 'RETURN') continue;
      const d = p5.Vector.dist(this.pos, p.pos);
      if (d < bestC) {
        bestC = d;
        this.threatCarrot = p;
      }
    }

    const dMoo = p5.Vector.dist(this.pos, moo.pos);

    // Phase 3 : touché récemment -> va se cacher derrière un cristal flottant (HIDE)
    if (this.hideCooldown > 0) this.hideCooldown--;
    if (this.lastHurtTimer > 0) this.lastHurtTimer--;
    const crystals = [];
    for (const o of this.obstaclesRef) if (o.label === 'crystal' && o.isRisen) crystals.push(o);
    if (this.hideTimer <= 0 && this.hideCooldown <= 0 && this.lastHurtTimer > 0 &&
        this.getPhase() === 3 && crystals.length > 0) {
      this.hideTimer = 150 + this.level * 15;
    }
    if (this.hideTimer > 0) {
      this.hideTimer--;
      if (this.hideTimer <= 0 || !this.computeHidingSpot(moo, crystals)) {
        this.hideTimer = 0;
        this.hideCooldown = 240 - this.level * 20;
      }
    }

    // Priorité absolue : se cacher, puis voler les bonus -> poursuite / strafe agressif (jamais passif !)
    if (this.hideTimer > 0) {
      this.state = 'HIDE';
      this.maxSpeed = this.baseMaxSpeed * 1.2;
    } else if (this.powerupRef) {
      this.state = 'SEEK_POWERUP';
      this.maxSpeed = this.baseMaxSpeed * 1.15; // Accélération modérée vers le boost (laisse une vraie chance à Moo !)
    } else {
      this.maxSpeed = this.baseMaxSpeed;
      if (dMoo > 175) {
        this.state = 'PURSUE';
      } else if (this.hp <= Math.ceil(this.maxHp * 0.28) && dMoo < 95) {
        this.state = 'FLEE';
      } else {
        this.state = 'STRAFE_THROW';
      }
    }

    this.behaviors.deactivate('orbitStrafe');
    this.behaviors.deactivate('pursue');
    this.behaviors.deactivate('seekPowerup');
    this.behaviors.deactivate('flee');
    this.behaviors.deactivate('hide');
    // Le réseau de neurones est mis en sourdine pendant qu'il se cache (sinon il sortirait de sa cachette)
    this.behaviors.changeWeight('neuralTactics', this.state === 'HIDE' ? 0.25 : this.neuralWeight);

    if (this.state === 'HIDE') {
      this.behaviors.activate('hide');
    } else if (this.state === 'SEEK_POWERUP') {
      this.behaviors.activate('seekPowerup');
    } else if (this.state === 'PURSUE') {
      this.behaviors.activate('pursue');
      this.behaviors.activate('orbitStrafe');
    } else if (this.state === 'FLEE') {
      this.behaviors.activate('flee');
      this.behaviors.activate('orbitStrafe');
    } else {
      this.behaviors.activate('orbitStrafe');
      if (dMoo < 70) this.behaviors.activate('flee');
    }
  }

  /** Met à jour le renard et retourne un tableau de boules de feu lancées (ou null). */
  step(moo, powerups, projectiles, obstacles, mooVy = 0) {
    if (this.isKO) return null;

    this.obstaclesRef = obstacles;
    this.mooVyRef = mooVy;
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.throwAnimFrames > 0) this.throwAnimFrames--;
    if (this.dashAnimFrames > 0) this.dashAnimFrames--;
    if (this.tripleFrames > 0) this.tripleFrames--;
    if (this.dashCooldown > 0) this.dashCooldown--;

    // Mise à jour des traînées visuelles (afterimages de dash & braises de queue)
    for (let i = this.dashTrail.length - 1; i >= 0; i--) {
      this.dashTrail[i].life--;
      if (this.dashTrail[i].life <= 0) this.dashTrail.splice(i, 1);
    }
    for (let i = this.emberTrail.length - 1; i >= 0; i--) {
      const e = this.emberTrail[i];
      e.x += e.vx;
      e.y += e.vy;
      e.life--;
      if (e.life <= 0) this.emberTrail.splice(i, 1);
    }

    // Changement périodique de sens d'orbite pour rester imprévisible
    this.orbitFlipTimer--;
    if (this.orbitFlipTimer <= 0) {
      this.orbitDir *= -1;
      this.orbitFlipTimer = Math.floor(random(85, 165));
    }

    this.updateStateMachine(moo, powerups, projectiles);
    this.think(moo, mooVy, this.threatCarrot);

    // Dash d'esquive modéré quand un boomerang arrive trop près (guidé par le neurone threatSide !)
    if (this.threatCarrot && this.dashCooldown <= 0 && p5.Vector.dist(this.pos, this.threatCarrot.pos) < 56 + this.level * 6) {
      const perp = createVector(-this.threatCarrot.vel.y, this.threatCarrot.vel.x);
      if (perp.magSq() > 0.01) {
        perp.setMag(this.maxSpeed * 1.25);
        if (this.lastInputs[6] < 0.5) perp.mult(-1);
        this.vel.lerp(perp, 0.58);
        this.dashCooldown = Math.max(48, 86 - this.level * 12);
        this.dashAnimFrames = 14;
      }
    }

    this.applyManagedBehaviors();
    this.update();

    // Inclinaison fluide selon la vitesse horizontale + émission de braises / afterimages
    const targetTilt = constrain(this.vel.x * 0.11, -0.26, 0.26);
    this.animTilt += (targetTilt - this.animTilt) * 0.22;
    if ((this.dashAnimFrames > 0 && frameCount % 2 === 0) || (this.vel.magSq() > 2.9 && frameCount % 4 === 0)) {
      this.dashTrail.push({
        x: this.pos.x,
        y: this.pos.y,
        tilt: this.animTilt,
        life: 10,
        maxLife: 10
      });
      if (this.dashTrail.length > 6) this.dashTrail.shift();
    }
    if (frameCount % 4 === 0 && this.emberTrail.length < 14) {
      this.emberTrail.push({
        x: this.pos.x - this.vel.x * 3 + random(-5, 5),
        y: this.pos.y - 4 + random(-4, 4),
        vx: -this.vel.x * 0.2 + random(-0.25, 0.25),
        vy: random(-0.55, -0.15),
        life: 18,
        maxLife: 18
      });
    }

    // Anti-immobilisation : si le boss ralentit trop dans un coin, impulsion de dégagement immédiate !
    // (sauf quand il est caché derrière un cristal : là, rester immobile est voulu)
    if (this.state !== 'HIDE' && this.vel.magSq() < 0.55) {
      const kick = createVector(240 - this.pos.x, 120 - this.pos.y);
      if (kick.magSq() < 4) kick.set(this.orbitDir, -0.5);
      kick.setMag(this.maxSpeed * 0.85);
      this.vel.lerp(kick, 0.45);
    }

    // Confinement et glissement doux hors des obstacles
    this.pos.x = constrain(this.pos.x, 20, 460);
    this.pos.y = constrain(this.pos.y, 36, 224);
    for (const obs of obstacles) {
      const d = p5.Vector.dist(this.pos, obs.pos);
      const minD = this.r + obs.r;
      if (d < minD) {
        const pushOut = p5.Vector.sub(this.pos, obs.pos).setMag(minD + 1);
        this.pos.set(obs.pos.x + pushOut.x, obs.pos.y + pushOut.y);
      }
    }

    // Cadence et style de tir équilibrés modulés par le niveau, les boosts volés et les neurones !
    // Caché : il recharge son sort plus lentement (il "reprend son souffle")
    this.throwCooldown -= this.state === 'HIDE' ? 0.5 : 1;
    const aggr = this.lastOutputs[3];
    if (this.throwCooldown <= 0) {
      const baseCd = this.level === 1 ? 62 : (this.level === 2 ? 58 : 54);
      const rageBonus = this.hp <= Math.ceil(this.maxHp * 0.4) ? 6 : 0;
      const nnBonus = Math.round(aggr * 8);
      this.throwCooldown = Math.max(34, baseCd - rageBonus - nnBonus);
      this.throwAnimFrames = 16;

      // Anticipation de visée (lead-aiming) apprise par le neurone 2 !
      const leadFrames = 3 + (this.level - 1) * 5 + this.lastOutputs[2] * 11;
      const aimX = moo.pos.x + moo.vel.x * leadFrames;
      const aimY = (moo.pos.y - 14) + mooVy * (leadFrames * 0.35);
      const aim = createVector(aimX - this.pos.x, aimY - this.pos.y);
      if (aim.magSq() < 1) aim.set(-1, 0);

      const homingChance = this.level === 1 ? 0.32 : (this.level === 2 ? 0.38 : 0.45);
      const projSpeed = this.level === 1 ? 2.75 : (this.level === 2 ? 2.95 : 3.15);
      const makeShot = (dirVec, homing) => {
        const pr = new Projectile(this.pos.x, this.pos.y, dirVec, 'fox', homing, this.assets);
        pr.maxSpeed = projSpeed;
        pr.vel.setMag(projSpeed);
        return pr;
      };

      const shots = [];
      if (this.tripleFrames > 0) {
        // Le boss a volé un bonus Magic 3x : éventail de 3 boules de feu !
        for (const da of [-0.22, 0, 0.22]) {
          shots.push(makeShot(aim.copy().rotate(da), da === 0 && random() < homingChance));
        }
      } else if (this.level >= 3 && this.hp <= 4 && random() < 0.45) {
        // Niveau 3 enragé (<= 4 PV) : occasionnellement un double tir en V (sinon 1 seul projectile !)
        for (const da of [-0.15, 0.15]) {
          shots.push(makeShot(aim.copy().rotate(da), da > 0 && random() < homingChance));
        }
      } else {
        // 1 seul projectile précis par défaut sur tous les niveaux (sauf bonus Magic 3x volé)
        shots.push(makeShot(aim, random() < homingChance));
      }
      return shots;
    }

    return null;
  }

  takeDamage(amount = 1) {
    if (this.hasShield) {
      this.hasShield = false;
      return false;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.hurtFlash = 14;
    this.lastHurtTimer = 45;
    if (this.hp <= 0) this.isKO = true;
    return true;
  }

  /** Version immédiate (tout d'un coup) de la neuro-évolution : utilisée au démarrage et en mode Debug. */
  static evolveBrain(parentBrain, playerProfile, generations = 5, popSize = 14, islands = 1) {
    const it = FoxBoss.evolveBrainSteps(parentBrain, playerProfile, generations, popSize, islands);
    let r = it.next();
    while (!r.done) r = it.next();
    return r.value;
  }

  /**
   * Neuro-évolution réelle entre les niveaux (Algorithme Génétique sur NeuralNetwork) !
   * - Évalue chaque cerveau sur 12 situations de combat simulées, calibrées sur le profil de jeu de Moo
   *   (esquive des boomerangs, distance tactique, anticipation de tir, agressivité).
   * - Stratégie élitiste (1 + popSize) : à chaque génération, popSize copies mutées du meilleur ;
   *   un mutant ne remplace le meilleur que s'il fait strictement mieux.
   * - "Îles" (islands) : plusieurs lignées indépendantes partent du même parent (première mutation
   *   plus forte pour les diversifier) et on garde la meilleure. Une lignée seule reste coincée dans
   *   un optimum local (esquive parfaite mais distance ignorée) ; plusieurs lignées s'en échappent.
   * - C'est une fonction GÉNÉRATRICE (function*) : elle rend la main (yield) après chaque génération,
   *   ce qui permet à FoxScene de l'exécuter petit à petit derrière un écran de chargement animé.
   */
  static *evolveBrainSteps(parentBrain, playerProfile, generations = 5, popSize = 14, islands = 1) {
    if (typeof NeuralNetwork === 'undefined') {
      return { brain: null, fitness: 0, history: [] };
    }

    const avgMooX = playerProfile && playerProfile.avgX ? playerProfile.avgX : 160;
    const avgMooY = playerProfile && playerProfile.avgY ? playerProfile.avgY : 195;
    const avgSpeed = playerProfile && playerProfile.avgSpeed ? playerProfile.avgSpeed : 1.6;
    const jumpRate = playerProfile && playerProfile.jumpRate ? playerProfile.jumpRate : 0.25;

    // 12 situations de combat synthétiques inspirées du style de Moo au niveau précédent
    const scenarios = [];
    for (let s = 0; s < 12; s++) {
      const side = s % 2 === 0 ? 1 : -1;
      const threatClose = s < 6;
      const threatSide = (s % 4) < 2 ? 1.0 : 0.0;
      const dx = constrain(((avgMooX - (240 + side * 90)) / 240 + 1) * 0.5, 0, 1);
      const dy = constrain(((avgMooY - 125) / 140 + 1) * 0.5, 0, 1);
      const distNorm = constrain(0.25 + (s % 5) * 0.14, 0, 1);
      const mvx = constrain((side * avgSpeed + 3) / 6, 0, 1);
      const mvy = constrain((-jumpRate * 4 * (s % 2) + 6) / 12, 0, 1);
      const tDist = threatClose ? 0.2 + (s % 3) * 0.12 : 0.95;
      const hpR = 0.2 + (s / 12) * 0.8;
      scenarios.push({
        inputs: [dx, dy, distNorm, mvx, mvy, tDist, threatSide, hpR],
        threatClose,
        threatSide,
        distNorm,
        speedNorm: Math.abs(mvx - 0.5) * 2
      });
    }

    // terms (optionnel) : détail du score par critère (esquive, distance, visée, agressivité)
    const scoreBrain = (nn, terms = null) => {
      let fit = 0;
      const add = (key, v) => { fit += v; if (terms) terms[key] += v; };
      for (let i = 0; i < scenarios.length; i++) {
        const sc = scenarios[i];
        const out = nn.predict(sc.inputs);
        const steerX = out[0] * 2 - 1;
        const steerY = out[1] * 2 - 1;
        const leadAim = out[2];
        const aggr = out[3];

        // 1. Esquive efficace quand un boomerang approche (se décaler du bon côté !)
        if (sc.threatClose) {
          // Noté sur la DIRECTION unitaire (le jeu normalise la sortie du réseau, seule la direction compte).
          // Récompenser la norme poussait les sigmoïdes à saturer : le réseau sortait alors la même
          // direction partout et les mutations n'avaient plus d'effet (piège de saturation).
          const desiredDodge = sc.threatSide > 0.5 ? 1 : -1;
          const sMag = Math.hypot(steerX, steerY);
          if (sMag > 0.08) add('dodge', Math.max(0, (steerY / sMag) * desiredDodge) * 2.4);
          add('aggression', aggr * 0.7);
        } else {
          // 2. Maintien d'une distance tactique optimale (~0.35..0.55) : on note la DIRECTION choisie
          //    par le réseau. Composante radiale = produit scalaire (direction de steering · direction vers Moo).
          //    Trop loin -> récompense s'il se rapproche ; trop près -> s'il s'éloigne ;
          //    à bonne distance -> s'il tourne autour (composante radiale proche de 0 = orbite).
          const relX = (sc.inputs[0] * 2 - 1) * 240;
          const relY = (sc.inputs[1] * 2 - 1) * 140;
          const relMag = Math.hypot(relX, relY);
          const steerMag = Math.hypot(steerX, steerY);
          if (relMag > 1 && steerMag > 0.08) {
            const radial = (steerX * relX + steerY * relY) / (steerMag * relMag); // -1 (s'éloigne) .. +1 (fonce sur Moo)
            const wanted = sc.distNorm > 0.55 ? 1 : (sc.distNorm < 0.35 ? -1 : 0);
            if (wanted !== 0) add('distance', Math.max(0, radial * wanted) * 2.4);
            else add('distance', (1 - Math.abs(radial)) * 2.4);
          }
        }
        // 3. Anticipation de visée adaptée à la vitesse de Moo
        add('aim', (1 - Math.abs(leadAim - Math.min(0.95, 0.45 + sc.speedNorm * 0.5))) * 1.8);
        // 4. Réactivité offensive quand en bonne position
        add('aggression', aggr * (sc.distNorm < 0.65 ? 1.3 : 0.5));
      }
      return fit;
    };

    const base = parentBrain || new NeuralNetwork(8, 8, 4, { hiddenLayers: 1, activation: 'sigmoid' });
    const totalSteps = Math.max(1, islands * generations);
    let step = 0;
    let champ = null;
    let champFit = -Infinity;
    let champHistory = [];
    const islandFits = [];

    for (let isl = 0; isl < islands; isl++) {
      let best = base.copy();
      let bestFit = scoreBrain(best);
      const history = [bestFit];

      for (let g = 0; g < generations; g++) {
        let genBest = best;
        let genBestFit = bestFit;
        const toDispose = [];
        // Première génération : mutation plus forte quand il y a plusieurs îles (diversité)
        const rate = g === 0 ? (islands > 1 ? 0.3 : 0.22) : 0.14;

        for (let p = 0; p < popSize; p++) {
          const cand = best.copy();
          cand.mutate(rate);
          const f = scoreBrain(cand);
          if (f > genBestFit) {
            if (genBest !== best) toDispose.push(genBest);
            genBest = cand;
            genBestFit = f;
          } else {
            toDispose.push(cand);
          }
        }

        if (genBest !== best) {
          best.dispose();
          best = genBest;
          bestFit = genBestFit;
        }
        for (const old of toDispose) old.dispose();
        history.push(bestFit);

        step++;
        yield {
          step,
          totalSteps,
          island: isl + 1,
          islands,
          generation: g + 1,
          generations,
          islandFitness: bestFit,
          bestFitness: Math.max(champFit, bestFit),
          islandFits: islandFits.concat([bestFit])
        };
      }

      islandFits.push(bestFit);
      if (bestFit > champFit) {
        if (champ) champ.dispose();
        champ = best;
        champFit = bestFit;
        champHistory = history;
      } else {
        best.dispose();
      }
    }

    if (!parentBrain) base.dispose();
    const terms = { dodge: 0, distance: 0, aim: 0, aggression: 0 };
    scoreBrain(champ, terms);
    return { brain: champ, fitness: champFit, history: champHistory, terms, islandFits };
  }
}
