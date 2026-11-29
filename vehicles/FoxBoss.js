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
 *   neuralTactics (piloté par le réseau de neurones), avoid et boundaries.
 */
class FoxBoss extends Vehicle {
  constructor(x, y, assets, options = {}) {
    const level = options.level || 1;
    const speedByLevel = level === 1 ? 1.38 : (level === 2 ? 1.62 : 1.88);
    const forceByLevel = level === 1 ? 0.13 : (level === 2 ? 0.16 : 0.19);
    super(x, y, speedByLevel, forceByLevel);

    this.assets = assets;
    this.level = level;
    this.r = 9;
    this.maxHp = level === 1 ? 10 : (level === 2 ? 13 : 16);
    this.hp = this.maxHp;
    this.hasShield = false;
    this.visionRadius = level === 1 ? 175 : (level === 2 ? 210 : 250);
    this.aheadScale = 16;

    this.state = 'WANDER';
    this.throwCooldown = 62;
    this.throwAnimFrames = 0;
    this.hurtFlash = 0;
    this.isKO = false;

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
    this.lastOutputs = new Float32Array([0.5, 0.5, 0.35, 0.4]);
    this.neuralForce = createVector(0, 0);

    // Poids du réseau neuronal qui augmente à mesure que le boss apprend d'un niveau à l'autre !
    this.neuralWeight = level === 1 ? 0.85 : (level === 2 ? 1.35 : 1.85);

    this.vel = p5.Vector.random2D().mult(0.8);

    // Enregistrement de tous les comportements dans BehaviorManager
    this.behaviors.add('wander', (v) => v.wander(), 0.9, true);
    this.behaviors.add('pursue', (v) => v.mooRef ? v.pursue(v.mooRef, 10) : createVector(0, 0), 1.15, false);
    this.behaviors.add('seekPowerup', (v) => v.powerupRef ? v.seek(v.powerupRef.pos) : createVector(0, 0), 1.65, false);
    this.behaviors.add('flee', (v) => v.mooRef ? v.flee(v.mooRef.pos, 140) : createVector(0, 0), 1.4, false);
    this.behaviors.add('neuralTactics', (v) => v.neuralForce.copy(), this.neuralWeight, true);
    this.behaviors.add('evadeCarrot', (v) => {
      if (!v.threatCarrot) return createVector(0, 0);
      return v.evade(v.threatCarrot, 6, 62 + v.level * 10);
    }, 2.5 + level * 0.25, true);
    this.behaviors.add('avoid', (v) => v.avoid(v.obstaclesRef), 2.6, true);
    this.behaviors.add('boundaries', (v) => v.boundaries(18, 34, 444, 214, 18), 2.3, true);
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

    // Conversion des 2 premiers neurones en force de steering tactique (flanking / esquive)
    const sx = (this.lastOutputs[0] * 2 - 1) * this.maxSpeed;
    const sy = (this.lastOutputs[1] * 2 - 1) * this.maxSpeed;
    this.neuralForce.set(sx - this.vel.x, sy - this.vel.y);
    this.neuralForce.limit(this.maxForce);
  }

  /** Choisit l'état courant et active/désactive les comportements correspondants. */
  updateStateMachine(moo, powerups, projectiles) {
    this.mooRef = moo;
    this.powerupRef = powerups.length > 0 ? powerups[0] : null;

    // Détecte le boomerang le plus proche pour l'esquiver (evade + entrée neuronale)
    this.threatCarrot = null;
    let bestC = 64 + this.level * 12;
    for (const p of projectiles) {
      if (p.owner !== 'moo') continue;
      const d = p5.Vector.dist(this.pos, p.pos);
      if (d < bestC) {
        bestC = d;
        this.threatCarrot = p;
      }
    }

    const dMoo = p5.Vector.dist(this.pos, moo.pos);

    if (this.hp <= Math.ceil(this.maxHp * 0.25) && dMoo < 130) {
      this.state = 'FLEE';
    } else if (this.powerupRef && p5.Vector.dist(this.pos, this.powerupRef.pos) < 185) {
      this.state = 'SEEK_POWERUP';
    } else if (dMoo <= this.visionRadius) {
      this.state = dMoo > 110 ? 'PURSUE' : 'STRAFE_THROW';
    } else {
      this.state = 'WANDER';
    }

    this.behaviors.deactivate('wander');
    this.behaviors.deactivate('pursue');
    this.behaviors.deactivate('seekPowerup');
    this.behaviors.deactivate('flee');

    if (this.state === 'WANDER') this.behaviors.activate('wander');
    else if (this.state === 'PURSUE') this.behaviors.activate('pursue');
    else if (this.state === 'SEEK_POWERUP') this.behaviors.activate('seekPowerup');
    else if (this.state === 'FLEE') this.behaviors.activate('flee');
    else if (this.state === 'STRAFE_THROW') {
      if (dMoo < 72) this.behaviors.activate('flee');
      else this.behaviors.activate('wander');
    }
  }

  /** Met à jour le renard et retourne un tableau de boules de feu lancées (ou null). */
  step(moo, powerups, projectiles, obstacles, mooVy = 0) {
    if (this.isKO) return null;

    this.obstaclesRef = obstacles;
    this.mooVyRef = mooVy;
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.throwAnimFrames > 0) this.throwAnimFrames--;

    this.updateStateMachine(moo, powerups, projectiles);
    this.think(moo, mooVy, this.threatCarrot);
    this.applyManagedBehaviors();
    this.update();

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

    // Cadence et style de tir modulés par le niveau et les neurones (leadAim + aggression)
    this.throwCooldown--;
    const dMoo = p5.Vector.dist(this.pos, moo.pos);
    const aggr = this.lastOutputs[3];
    if (this.throwCooldown <= 0 && dMoo <= this.visionRadius + 25) {
      const baseCd = this.level === 1 ? 74 : (this.level === 2 ? 60 : 48);
      const rageBonus = this.hp <= Math.ceil(this.maxHp * 0.4) ? 10 : 0;
      const nnBonus = Math.round(aggr * 12);
      this.throwCooldown = Math.max(28, baseCd - rageBonus - nnBonus);
      this.throwAnimFrames = 18;

      // Anticipation de visée (lead-aiming) apprise par le neurone 2 !
      const leadFrames = (this.level - 1) * 6 + this.lastOutputs[2] * 14;
      const aimX = moo.pos.x + moo.vel.x * leadFrames;
      const aimY = (moo.pos.y - 14) + mooVy * (leadFrames * 0.35);
      const aim = createVector(aimX - this.pos.x, aimY - this.pos.y);
      if (aim.magSq() < 1) aim.set(-1, 0);

      const homingChance = this.level === 1 ? 0.30 : (this.level === 2 ? 0.42 : 0.52);
      const shots = [];

      // Niveau 3 : éventail de 3 boules de feu si le neurone d'agression est élevé (ou PV bas)
      if (this.level >= 3 && (aggr > 0.56 || this.hp <= 6)) {
        for (const da of [-0.26, 0, 0.26]) {
          shots.push(new Projectile(this.pos.x, this.pos.y, aim.copy().rotate(da), 'fox', da === 0 && random() < homingChance, this.assets));
        }
      } else if (this.level >= 2 && (aggr > 0.58 || random() < 0.38)) {
        // Niveau 2 : double tir en V
        for (const da of [-0.15, 0.15]) {
          shots.push(new Projectile(this.pos.x, this.pos.y, aim.copy().rotate(da), 'fox', da > 0 && random() < homingChance, this.assets));
        }
      } else {
        shots.push(new Projectile(this.pos.x, this.pos.y, aim, 'fox', random() < homingChance, this.assets));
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
    if (this.hp <= 0) this.isKO = true;
    return true;
  }

  /**
   * Neuro-évolution réelle entre les niveaux (Algorithme Génétique sur NeuralNetwork) !
   * Crée une population mutée à partir du cerveau précédent, évalue chaque candidat
   * sur des scénarios de combat simulés calibrés sur le profil de jeu de Moo (esquive des boomerangs,
   * maintien de la distance tactique et anticipation de tir), puis conserve le meilleur champion.
   */
  static evolveBrain(parentBrain, playerProfile, generations = 5, popSize = 14) {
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

    const scoreBrain = (nn) => {
      let fit = 0;
      for (let i = 0; i < scenarios.length; i++) {
        const sc = scenarios[i];
        const out = nn.predict(sc.inputs);
        const steerX = out[0] * 2 - 1;
        const steerY = out[1] * 2 - 1;
        const leadAim = out[2];
        const aggr = out[3];

        // 1. Esquive efficace quand un boomerang approche (se décaler du bon côté !)
        if (sc.threatClose) {
          const desiredDodge = sc.threatSide > 0.5 ? 1 : -1;
          fit += Math.max(0, steerY * desiredDodge) * 2.4 + Math.abs(steerX) * 0.8;
          fit += aggr * 0.7;
        } else {
          // 2. Maintien d'une distance tactique optimale (~0.35..0.55)
          const idealRange = 1 - Math.abs(sc.distNorm - 0.45) * 1.5;
          fit += Math.max(0, idealRange) * 1.2;
        }
        // 3. Anticipation de visée adaptée à la vitesse de Moo
        fit += (1 - Math.abs(leadAim - Math.min(0.95, 0.45 + sc.speedNorm * 0.5))) * 1.8;
        // 4. Réactivité offensive quand en bonne position
        fit += aggr * (sc.distNorm < 0.65 ? 1.3 : 0.5);
      }
      return fit;
    };

    let best = parentBrain
      ? parentBrain.copy()
      : new NeuralNetwork(8, 8, 4, { hiddenLayers: 1, activation: 'sigmoid' });
    let bestFit = scoreBrain(best);
    const history = [bestFit];

    for (let g = 0; g < generations; g++) {
      let genBest = best;
      let genBestFit = bestFit;
      const toDispose = [];

      for (let p = 0; p < popSize; p++) {
        const cand = best.copy();
        cand.mutate(g === 0 ? 0.22 : 0.14);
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
    }

    return { brain: best, fitness: bestFit, history };
  }
}
