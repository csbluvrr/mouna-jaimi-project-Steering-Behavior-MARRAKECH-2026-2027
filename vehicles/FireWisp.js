/**
 * Feu follet invoqué par le Renard Mage de Feu en Phase 2 / 3 de The Legend of Moo (sous-classe de Vehicle).
 * C'est un "flock" qui suit un leader (le boss) : reprise directe du "Leader Following" de Craig Reynolds.
 *
 * Machine à états (chaque état = un jeu de comportements actifs dans le BehaviorManager) :
 * - 'ESCORT' : arrive() vers sa place dans une formation en V DERRIÈRE le leader
 *              + separation (ne pas se chevaucher) + align (voler dans le même sens)
 *              + evadeLeaderPath : si le feu follet se retrouve DEVANT le leader, il s'écarte de sa trajectoire
 *                (détail exact de l'article de Reynolds : "les suiveurs évitent la route du leader").
 * - 'WINDUP' : télégraphe (clignote et freine ~0,5 s) pour laisser à Moo le temps de réagir.
 * - 'DIVE'   : pursue() prédictif sur Moo (vise sa position future = pos + vel * T), plus rapide.
 * - après le piqué, retour en 'ESCORT' : il rejoint sa place dans la formation grâce à arrive().
 * Toujours actifs : avoid (cristaux et rochers) + boundaries (arène).
 *
 * Règle de jeu : en formation (ESCORT) le feu follet est protégé par un anneau magique (intouchable) ;
 * il n'est vulnérable que pendant WINDUP / DIVE (1 coup de boomerang suffit). S'il touche Moo,
 * il ne meurt pas : il rebondit (vitesse opposée) et retourne à sa place dans la formation.
 */
class FireWisp extends Vehicle {
  constructor(x, y, slot, level = 1) {
    super(x, y, 2.1 + level * 0.15, 0.13);
    this.slot = slot;           // Index dans la formation en V
    this.level = level;
    this.r = 5;
    this.state = 'ESCORT';
    this.stateTimer = 0;
    this.isDead = false;
    this.spawnFrames = 45;      // Apparition (invulnérable et inoffensif pendant ce temps)
    this.hp = 1;
    this.hitCooldown = 0;       // Évite qu'un même boomerang touche plusieurs frames d'affilée
    this.phase = random(TWO_PI);
    this.trail = [];

    this.leaderRef = null;
    this.flockRef = [];
    this.obstaclesRef = [];
    this.preyRef = null;
    this.slotTarget = createVector(x, y);
    this.leaderAhead = createVector(x, y);
    this.lastLeaderDir = createVector(-1, 0);

    this.rayonZoneDeFreinage = 30;
    this.perceptionRadius = 30;
    this.aheadScale = 12;

    const b = this.behaviors;
    b.add('followLeader', (v) => v.arrive(v.slotTarget), 1.5, true);
    b.add('evadeLeaderPath', (v) => v.computeEvadeLeaderPath(), 2.2, true);
    b.add('separation', (v) => v.separation(v.flockRef, 15), 1.7, true);
    b.add('align', (v) => v.align(v.flockRef), 0.35, true);
    b.add('pursuePrey', (v) => (v.preyRef ? v.pursue(v.preyRef, 14) : createVector(0, 0)), 1.6, false);
    b.add('avoid', (v) => v.avoid(v.obstaclesRef), 2.4, true);
    b.add('boundaries', (v) => v.boundaries(16, 30, 448, 206, 18), 2.6, true);
  }

  /** Place du feu follet dans la formation en V, calculée derrière le leader d'après sa direction de vol. */
  computeSlot(leader) {
    if (leader.vel.magSq() > 0.1) this.lastLeaderDir.set(leader.vel.x, leader.vel.y).normalize();
    const bx = -this.lastLeaderDir.x;
    const by = -this.lastLeaderDir.y;
    const px = -by;
    const py = bx;
    const row = Math.floor(this.slot / 2) + 1;
    const side = this.slot % 2 === 0 ? 1 : -1;
    const back = 14 + row * 13;
    const spread = row * 13 * side;
    this.slotTarget.set(leader.pos.x + bx * back + px * spread, leader.pos.y + by * back + py * spread);
    // Zone "devant le leader" que les suiveurs doivent libérer
    this.leaderAhead.set(leader.pos.x + this.lastLeaderDir.x * 30, leader.pos.y + this.lastLeaderDir.y * 30);
  }

  /** Reynolds : si un suiveur est sur la route du leader, il s'en écarte (evade). */
  computeEvadeLeaderPath() {
    if (!this.leaderRef) return createVector(0, 0);
    const dx = this.pos.x - this.leaderAhead.x;
    const dy = this.pos.y - this.leaderAhead.y;
    if (dx * dx + dy * dy > 26 * 26) return createVector(0, 0);
    return this.evade(this.leaderRef, 8);
  }

  /** Vulnérable seulement quand il attaque (WINDUP / DIVE) : en formation il est protégé. */
  isVulnerable() {
    return this.state === 'WINDUP' || this.state === 'DIVE';
  }

  canBeHit() {
    return !this.isDead && this.spawnFrames <= 0 && this.hitCooldown <= 0 && this.isVulnerable();
  }

  /** A touché Moo : rebondit loin d'elle et retourne dans la formation (sans mourir). */
  bounceOff(fromPos) {
    const away = createVector(this.pos.x - fromPos.x, this.pos.y - fromPos.y);
    if (away.magSq() < 0.01) away.set(0, -1);
    this.setState('ESCORT');
    this.vel.set(away.x, away.y).setMag(this.maxSpeed * 1.5);
  }

  /** Coup de boomerang : recul dans la direction du coup ; retourne true si le feu follet s'éteint. */
  takeHit(dirVel) {
    this.hp--;
    this.hitCooldown = 24;
    if (dirVel && dirVel.magSq() > 0.01) {
      this.vel.set(dirVel.x, dirVel.y).setMag(this.maxSpeed * 1.4);
    }
    if (this.state !== 'ESCORT') this.setState('ESCORT'); // Interrompt son piqué
    if (this.hp <= 0) this.isDead = true;
    return this.isDead;
  }

  /** Démarre un piqué (avec télégraphe) sur la proie. */
  startDive() {
    if (this.state !== 'ESCORT') return;
    this.state = 'WINDUP';
    this.stateTimer = 32;
  }

  setState(state) {
    const b = this.behaviors;
    this.state = state;
    if (state === 'DIVE') {
      this.stateTimer = 96;
      this.maxSpeed = 2.9 + this.level * 0.2;
      this.maxForce = 0.16;
      b.deactivate('followLeader');
      b.deactivate('evadeLeaderPath');
      b.deactivate('align');
      b.activate('pursuePrey');
    } else {
      // ESCORT
      this.maxSpeed = 2.1 + this.level * 0.15;
      this.maxForce = 0.13;
      b.activate('followLeader');
      b.activate('evadeLeaderPath');
      b.activate('align');
      b.deactivate('pursuePrey');
    }
  }

  step(leader, flock, obstacles, prey) {
    if (this.isDead) return;
    this.leaderRef = leader;
    this.flockRef = flock;
    this.obstaclesRef = obstacles;
    this.preyRef = prey;
    if (this.spawnFrames > 0) this.spawnFrames--;
    if (this.hitCooldown > 0) this.hitCooldown--;
    this.computeSlot(leader);

    if (this.state === 'WINDUP') {
      // Freinage sur place pendant le télégraphe (arrive vers sa propre position)
      this.stateTimer--;
      this.vel.mult(0.86);
      if (this.stateTimer <= 0) this.setState('DIVE');
    } else if (this.state === 'DIVE') {
      this.stateTimer--;
      if (this.stateTimer <= 0) this.setState('ESCORT');
    }

    if (this.state !== 'WINDUP') this.applyManagedBehaviors();
    this.update();

    if (frameCount % 2 === 0) {
      this.trail.push({ x: this.pos.x, y: this.pos.y });
      if (this.trail.length > 6) this.trail.shift();
    }
  }

  /** Point de prédiction utilisé par pursue (pour l'affichage debug). */
  getPreyPrediction() {
    if (!this.preyRef) return null;
    return createVector(this.preyRef.pos.x + this.preyRef.vel.x * 14, this.preyRef.pos.y + this.preyRef.vel.y * 14);
  }

  show(g, col) {
    if (this.isDead) return;
    const t = frameCount;
    const grow = this.spawnFrames > 0 ? Math.max(0.35, 1 - this.spawnFrames / 45) : 1;
    const flash = (this.state === 'WINDUP' || this.hitCooldown > 12) && Math.floor(t / 3) % 2 === 0;
    const c = flash ? [255, 255, 255] : col;
    g.push();
    g.noStroke();
    // Traînée de flammes
    for (let i = 0; i < this.trail.length; i++) {
      const tr = this.trail[i];
      const a = (i + 1) / this.trail.length;
      g.fill(c[0], c[1], c[2], Math.round(70 * a));
      g.circle(Math.round(tr.x), Math.round(tr.y), (3 + a * 4) * grow);
    }
    const x = Math.round(this.pos.x);
    const y = Math.round(this.pos.y + Math.sin(t * 0.2 + this.phase) * 1.2);
    // Halo
    g.fill(c[0], c[1], c[2], this.state === 'DIVE' ? 90 : 55);
    g.circle(x, y, (this.state === 'DIVE' ? 20 : 16) * grow);
    // Corps de flamme (goutte) + cœur clair + petits yeux
    g.fill(107, 75, 91);
    g.ellipse(x, y, 11 * grow, 11 * grow);
    g.triangle(x - 5 * grow, y - 1, x + 5 * grow, y - 1, x, y - 11 * grow);
    g.fill(c[0], c[1], c[2]);
    g.ellipse(x, y, 9 * grow, 9 * grow);
    g.triangle(x - 4 * grow, y - 1, x + 4 * grow, y - 1, x, y - 9 * grow + Math.round(Math.sin(t * 0.4 + this.phase)));
    g.fill(255, 246, 200);
    g.ellipse(x, y + 1, 4 * grow, 4 * grow);
    if (grow > 0.8) {
      g.fill(70, 40, 60);
      g.rect(x - 2, y - 1, 1, 2);
      g.rect(x + 1, y - 1, 1, 2);
    }
    // Anneau magique protecteur en formation (intouchable) : petits points qui tournent
    if (!this.isVulnerable()) {
      g.fill(255, 250, 220, 190);
      for (let k = 0; k < 4; k++) {
        const a = t * 0.12 + this.phase + k * HALF_PI;
        g.rect(Math.round(x + Math.cos(a) * 9 * grow) - 1, Math.round(y + Math.sin(a) * 9 * grow) - 1, 2, 2);
      }
    }
    g.pop();

    if (Vehicle.debug) {
      g.push();
      g.strokeWeight(1);
      if (this.state === 'ESCORT') {
        // Ligne vers sa place dans la formation (suivi de leader)
        g.stroke(255, 236, 140, 150);
        g.line(this.pos.x, this.pos.y, this.slotTarget.x, this.slotTarget.y);
        g.noFill();
        g.rect(this.slotTarget.x - 2, this.slotTarget.y - 2, 4, 4);
      } else if (this.state === 'DIVE') {
        // Point de prédiction de pursue
        const pp = this.getPreyPrediction();
        if (pp) {
          g.stroke(255, 110, 110, 190);
          g.line(this.pos.x, this.pos.y, pp.x, pp.y);
          g.noFill();
          g.circle(pp.x, pp.y, 6);
        }
      }
      g.pop();
      this.drawDebugVectors(g);
    }
  }
}
