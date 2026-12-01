/**
 * Petit compagnon de la Maison secrète de Moo (sous-classe de Vehicle).
 * Trois espèces, chacune pilotée uniquement par des Steering Behaviors via le BehaviorManager :
 * - 'purin'     : Pompompurin suit Moo comme un animal de compagnie ("suivi de leader" du cours) :
 *                 arrive() vers un point situé DERRIÈRE Moo + separation + avoid (meubles) + boundaries.
 *                 Quand Moo est immobile et proche, il se contente d'errer doucement (wander).
 * - 'bunny'     : lapins du clapier : wander + separation entre eux + boundaries (enclos).
 * - 'scorbunny' : Scorbunny gambade dans le jardin : wander + flee (si Moo approche) + avoid + boundaries.
 */
class HousePet extends Vehicle {
  constructor(x, y, kind, assets, bounds, options = {}) {
    const speed = kind === 'scorbunny' ? 1.25 : (kind === 'purin' ? 1.3 : 0.55);
    const force = kind === 'scorbunny' ? 0.09 : (kind === 'purin' ? 0.12 : 0.05);
    super(x, y, speed, force);
    this.kind = kind;
    this.assets = assets;
    this.bounds = bounds; // [x, y, w, h] zone autorisée
    this.colour = options.colour || 'snow';
    this.r = kind === 'bunny' ? 5 : 7;
    this.phase = random(TWO_PI);
    this.vel = p5.Vector.random2D().mult(speed * 0.5);
    this.leader = null;
    this.othersRef = [];
    this.obstaclesRef = [];
    this.followTarget = createVector(x, y);
    this.lastLeaderDir = createVector(0, 1);
    this.happyTimer = 0;

    this.distanceCercle = 16;
    this.wanderRadius = 8;
    this.displaceRange = 0.3;
    this.rayonZoneDeFreinage = 22;
    this.aheadScale = 14;

    this.behaviors.add('wander', (v) => v.wander(), kind === 'purin' ? 0.35 : 0.9, true);
    this.behaviors.add('separation', (v) => v.separation(v.othersRef, 18), 1.2, true);
    this.behaviors.add('avoid', (v) => v.avoid(v.obstaclesRef), 2.2, true);
    this.behaviors.add('boundaries', (v) => {
      const [bx, by, bw, bh] = v.bounds;
      return v.boundaries(bx, by, bw, bh, 12);
    }, 2.4, true);
    if (kind === 'purin') {
      // Suivi de leader : arrive() vers un point placé 22 px derrière Moo
      this.behaviors.add('followLeader', (v) => (v.leader ? v.arrive(v.followTarget, 0) : createVector(0, 0)), 1.6, true);
      // Espace personnel : ne jamais se coller sur Moo (flee à très courte portée)
      this.behaviors.add('personalSpace', (v) => (v.leader ? v.flee(v.leader.pos, 18) : createVector(0, 0)), 2.2, true);
    }
    if (kind === 'scorbunny') {
      this.behaviors.add('fleeMoo', (v) => (v.leader ? v.flee(v.leader.pos, 52) : createVector(0, 0)), 2.6, true);
    }
  }

  /** Fait un petit bond de joie (déclenché par une interaction). */
  cheer() {
    this.happyTimer = 70;
  }

  step(leader, others, obstacles) {
    this.leader = leader;
    this.othersRef = others || [];
    this.obstaclesRef = obstacles || [];
    if (this.happyTimer > 0) this.happyTimer--;

    if (this.kind === 'purin' && leader) {
      // Point "derrière le leader" (cours : suivi de leader) d'après la direction de marche de Moo
      if (leader.vel.magSq() > 0.05) {
        this.lastLeaderDir.set(leader.vel.x, leader.vel.y).normalize();
      }
      this.followTarget.set(leader.pos.x - this.lastLeaderDir.x * 22, leader.pos.y - this.lastLeaderDir.y * 22 + 2);
      const dx = leader.pos.x - this.pos.x;
      const dy = leader.pos.y - this.pos.y;
      const near = dx * dx + dy * dy < 34 * 34;
      // Moo immobile et proche : le Purin flâne autour d'elle au lieu de coller
      const idle = leader.vel.magSq() < 0.02 && near;
      this.behaviors.changeWeight('followLeader', idle ? 0.25 : 1.6);
      this.behaviors.changeWeight('wander', idle ? 0.5 : 0.2);
    }

    this.applyManagedBehaviors();
    this.update();
    const [bx, by, bw, bh] = this.bounds;
    this.pos.x = constrain(this.pos.x, bx, bx + bw);
    this.pos.y = constrain(this.pos.y, by, by + bh);
  }

  show(g) {
    const px = Math.round(this.pos.x);
    const moving = this.vel.magSq() > 0.03;
    const hop = this.happyTimer > 0
      ? -Math.abs(Math.round(Math.sin(this.happyTimer * 0.3) * 4))
      : (moving && this.kind !== 'scorbunny' ? -Math.abs(Math.round(Math.sin(frameCount * 0.25 + this.phase) * 1.5)) : 0);
    const py = Math.round(this.pos.y) + hop;

    // Ombre douce au sol
    g.push();
    g.noStroke();
    g.fill(80, 60, 72, 60);
    g.ellipse(px, Math.round(this.pos.y) + 1, this.kind === 'bunny' ? 12 : 16, 4);
    g.pop();

    let row;
    if (Math.abs(this.vel.x) > Math.abs(this.vel.y)) row = this.vel.x < 0 ? 'left' : 'right';
    else row = this.vel.y < 0 ? 'up' : 'down';
    if (!moving) row = 'down';

    if (this.kind === 'purin') {
      // pompompurin_sheet : 4x6 cases 32x32 (0 = face, 1 = droite, 2 = dos, 3 = gauche, 5 = joyeux)
      const r = this.happyTimer > 0 ? 5 : ({ down: 0, right: 1, up: 2, left: 3 })[row];
      const col = moving || this.happyTimer > 0 ? Math.floor(frameCount / 8 + this.phase) % 4 : 0;
      const img = this.assets.getSheetFrame('minigames/purins/pompompurin_sheet.png', 32, 32, col, r);
      if (img) g.image(img, px - 11, py - 20, 22, 22);
    } else if (this.kind === 'scorbunny') {
      // scorbunny.png : cases 160x160 (0 = bas, 1 = haut, 2 = gauche, 3 = droite)
      const r = ({ down: 0, up: 1, left: 2, right: 3 })[row];
      const col = Math.floor(frameCount / 7 + this.phase) % 2;
      const img = this.assets.getSheetFrame('minigames/pokemoo/scorbunny.png', 160, 160, col, r);
      if (img) g.image(img, px - 12, py - 22, 24, 24);
    } else {
      // Lapins pastel (case 32x32, lapin 12x8 en bas) recadrés puis agrandis x1.5
      const col = moving ? Math.floor(frameCount / 7 + this.phase) % 4 : 0;
      const img = this.assets.getSheetFrame('characters/animals/bunnies/bunny_' + this.colour + '.png', 32, 32, col, moving ? 1 : 0);
      g.push();
      g.translate(px, py);
      if (this.vel.x < -0.05) g.scale(-1, 1);
      if (img) g.image(img, -10, -16, 21, 16, 9, 20, 14, 11);
      g.pop();
    }

    if (this.happyTimer > 0) {
      g.push();
      g.noStroke();
      g.fill(246, 120, 150);
      const hy = py - 26 - Math.round((70 - this.happyTimer) * 0.15);
      g.rect(px - 2, hy, 2, 2); g.rect(px + 1, hy, 2, 2); g.rect(px - 2, hy + 1, 5, 2); g.rect(px - 1, hy + 3, 3, 1);
      g.pop();
    }
    this.drawDebugVectors(g);
  }
}
