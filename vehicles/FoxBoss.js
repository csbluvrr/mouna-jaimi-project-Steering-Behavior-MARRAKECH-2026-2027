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
    const speedByLevel = level === 1 ? 1.85 : (level === 2 ? 2.25 : 2.65);
    const forceByLevel = level === 1 ? 0.22 : (level === 2 ? 0.27 : 0.32);
    super(x, y, speedByLevel, forceByLevel);

    this.assets = assets;
    this.level = level;
    this.baseMaxSpeed = speedByLevel;
    this.r = 9;
    this.maxHp = level === 1 ? 12 : (level === 2 ? 16 : 20);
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
    this.behaviors.add('neuralTactics', (v) => v.neuralForce.copy(), this.neuralWeight, true);
    this.behaviors.add('evadeCarrot', (v) => {
      if (!v.threatCarrot) return createVector(0, 0);
      return v.evade(v.threatCarrot, 7, 78 + v.level * 12);
    }, 3.1 + level * 0.35, true);
    this.behaviors.add('avoid', (v) => v.avoid(v.obstaclesRef), 2.4, true);
    this.behaviors.add('boundaries', (v) => v.boundaries(20, 34, 440, 198, 22), 2.5, true);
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

    // Cherche le bonus le plus proche sur TOUTE l'arène (le boss veut absolument voler les boosts !)
    this.powerupRef = null;
    if (powerups && powerups.length > 0) {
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
      if (p.owner !== 'moo') continue;
      const d = p5.Vector.dist(this.pos, p.pos);
      if (d < bestC) {
        bestC = d;
        this.threatCarrot = p;
      }
    }

    const dMoo = p5.Vector.dist(this.pos, moo.pos);

    // Priorité absolue : voler les bonus -> poursuite / strafe agressif (jamais passif !)
    if (this.powerupRef) {
      this.state = 'SEEK_POWERUP';
      this.maxSpeed = this.baseMaxSpeed * 1.28; // Sprint pour griller Moo sur le boost !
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

    if (this.state === 'SEEK_POWERUP') {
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
    if (this.tripleFrames > 0) this.tripleFrames--;
    if (this.dashCooldown > 0) this.dashCooldown--;

    // Changement périodique de sens d'orbite pour rester imprévisible
    this.orbitFlipTimer--;
    if (this.orbitFlipTimer <= 0) {
      this.orbitDir *= -1;
      this.orbitFlipTimer = Math.floor(random(85, 165));
    }

    this.updateStateMachine(moo, powerups, projectiles);
    this.think(moo, mooVy, this.threatCarrot);

    // Dash d'esquive vif quand un boomerang arrive trop près (guidé par le neurone threatSide !)
    if (this.threatCarrot && this.dashCooldown <= 0 && p5.Vector.dist(this.pos, this.threatCarrot.pos) < 62 + this.level * 8) {
      const perp = createVector(-this.threatCarrot.vel.y, this.threatCarrot.vel.x);
      if (perp.magSq() > 0.01) {
        perp.setMag(this.maxSpeed * 1.45);
        if (this.lastInputs[6] < 0.5) perp.mult(-1);
        this.vel.lerp(perp, 0.72);
        this.dashCooldown = Math.max(30, 62 - this.level * 12);
      }
    }

    this.applyManagedBehaviors();
    this.update();

    // Anti-immobilisation : si le boss ralentit trop dans un coin, impulsion de dégagement immédiate !
    if (this.vel.magSq() < 0.55) {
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

    // Cadence et style de tir agressifs modulés par le niveau, les boosts volés et les neurones !
    this.throwCooldown--;
    const aggr = this.lastOutputs[3];
    if (this.throwCooldown <= 0) {
      const baseCd = this.level === 1 ? 54 : (this.level === 2 ? 42 : 33);
      const rageBonus = this.hp <= Math.ceil(this.maxHp * 0.5) ? 8 : 0;
      const nnBonus = Math.round(aggr * 10);
      this.throwCooldown = Math.max(20, baseCd - rageBonus - nnBonus);
      this.throwAnimFrames = 16;

      // Anticipation de visée (lead-aiming) apprise par le neurone 2 !
      const leadFrames = 4 + (this.level - 1) * 7 + this.lastOutputs[2] * 16;
      const aimX = moo.pos.x + moo.vel.x * leadFrames;
      const aimY = (moo.pos.y - 14) + mooVy * (leadFrames * 0.4);
      const aim = createVector(aimX - this.pos.x, aimY - this.pos.y);
      if (aim.magSq() < 1) aim.set(-1, 0);

      const homingChance = this.level === 1 ? 0.42 : (this.level === 2 ? 0.55 : 0.68);
      const projSpeed = this.level === 1 ? 3.0 : (this.level === 2 ? 3.55 : 4.1);
      const makeShot = (dirVec, homing) => {
        const pr = new Projectile(this.pos.x, this.pos.y, dirVec, 'fox', homing, this.assets);
        pr.maxSpeed = projSpeed;
        pr.vel.setMag(projSpeed);
        return pr;
      };

      const shots = [];
      if (this.tripleFrames > 0) {
        // Le boss a volé un bonus Magic 3x : salve de 4 boules de feu !
        for (const da of [-0.30, -0.10, 0.10, 0.30]) {
          shots.push(makeShot(aim.copy().rotate(da), Math.abs(da) < 0.15));
        }
      } else if (this.level >= 3) {
        // Niveau 3 : éventail de 3 ou 5 boules de feu rapides !
        const fan = (aggr > 0.55 || this.hp <= 8) ? [-0.40, -0.20, 0, 0.20, 0.40] : [-0.24, 0, 0.24];
        for (const da of fan) {
          shots.push(makeShot(aim.copy().rotate(da), da === 0 && random() < homingChance));
        }
      } else if (this.level === 2) {
        // Niveau 2 : double tir en V ou triple quand aggr élevé / vie basse
        const fan = (aggr > 0.58 || this.hp <= 7) ? [-0.24, 0, 0.24] : [-0.14, 0.14];
        for (const da of fan) {
          shots.push(makeShot(aim.copy().rotate(da), da >= 0 && random() < homingChance));
        }
      } else {
        // Niveau 1 : tir simple rapide ou double tir quand < 50% PV !
        if (this.hp <= 6 && random() < 0.5) {
          for (const da of [-0.14, 0.14]) {
            shots.push(makeShot(aim.copy().rotate(da), da > 0 && random() < homingChance));
          }
        } else {
          shots.push(makeShot(aim, random() < homingChance));
        }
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
