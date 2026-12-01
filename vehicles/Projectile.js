/**
 * Projectile de The Legend of Moo (sous-classe de Vehicle).
 * - Boomerang de Moo (owner 'moo') : VRAI boomerang piloté par steering !
 *     'OUT'    : part en ligne droite (aucune force) pendant outFrames.
 *     'RETURN' : seek() vers Moo avec une maxForce limitée -> la force ne peut pas faire
 *                demi-tour d'un coup, donc le boomerang décrit un grand ARC de cercle
 *                (rayon de virage ≈ vitesse² / maxForce) avant de revenir dans la main de Moo.
 *     Il ricoche (passe en RETURN) s'il touche un mur, un cristal ou le boss.
 * - Boule de feu du Renard (owner 'fox') : ligne droite, ou chercheuse (seek à très faible maxForce
 *   pour rester esquivable !).
 */
class Projectile extends Vehicle {
  constructor(x, y, dirVec, owner, homing = false, assets = null) {
    const speed = owner === 'moo' ? 3.6 : 1.75;
    const force = owner === 'moo' ? 0.2 : (homing ? 0.035 : 0);
    super(x, y, speed, force);

    this.owner = owner; // 'moo' | 'fox'
    this.homing = homing;
    this.assets = assets;
    this.r = 4;
    this.vel = dirVec.copy().setMag(speed);
    this.life = owner === 'moo' ? 300 : 180;
    this.isDead = false;
    this.caught = false;
    this.targetRef = null;

    // Boomerang : phase aller / retour + mémoire de la jambe qui a déjà touché le boss
    this.phase = 'OUT';
    this.outFrames = 62;
    this.lastHitLeg = null;

    if (owner === 'moo') {
      this.behaviors.add('returnHome', (v) => (v.targetRef ? v.seek(v.targetRef.pos) : createVector(0, 0)), 1.0, false);
    } else if (homing) {
      this.behaviors.add('seek', (v) => {
        if (!v.targetRef) return createVector(0, 0);
        return v.seek(v.targetRef.pos);
      }, 1.0, true);
    }
  }

  /** Le boomerang fait demi-tour (fin de l'aller, ricochet sur un mur / cristal / le boss). */
  startReturn() {
    if (this.owner !== 'moo' || this.phase === 'RETURN') return;
    this.phase = 'RETURN';
    this.behaviors.activate('returnHome');
  }

  /** Le boomerang peut toucher le boss une fois à l'aller et une fois au retour. */
  canHit() {
    return this.lastHitLeg !== this.phase;
  }

  registerHit() {
    this.lastHitLeg = this.phase;
    this.startReturn();
    this.lastHitLeg = this.phase; // Le ricochet ne compte pas comme une nouvelle jambe
  }

  step(target, obstacles) {
    if (this.owner === 'moo') {
      this.stepBoomerang(target, obstacles);
      return;
    }

    if (this.homing && target) {
      this.targetRef = target;
      this.applyManagedBehaviors();
    }
    this.update();

    this.life--;
    if (this.life <= 0 || this.pos.x < 10 || this.pos.x > 470 || this.pos.y < 26 || this.pos.y > 262) {
      this.isDead = true;
      return;
    }

    // Bloqué par les piliers et cristaux de la scène (permet de se mettre à couvert)
    for (const obs of obstacles) {
      if (p5.Vector.dist(this.pos, obs.pos) < obs.r + this.r) {
        this.isDead = true;
        return;
      }
    }
  }

  /** target = point de retour (le corps de Moo). */
  stepBoomerang(target, obstacles) {
    this.targetRef = target;
    this.life--;
    if (this.phase === 'OUT') {
      this.outFrames--;
      if (this.outFrames <= 0) this.startReturn();
    }
    if (this.phase === 'RETURN') {
      // La force de retour grandit doucement : arc large au début, retour franc ensuite
      this.maxForce = Math.min(0.42, this.maxForce + 0.004);
      this.maxSpeed = Math.min(4.2, this.maxSpeed + 0.01);
    }
    this.applyManagedBehaviors();
    this.update();

    if (this.phase === 'OUT') {
      // Rebond sur les murs de l'arène : on inverse la composante de vitesse qui sort
      if (this.pos.x < 10 || this.pos.x > 470) {
        this.vel.x *= -1;
        this.pos.x = constrain(this.pos.x, 10, 470);
        this.startReturn();
      }
      if (this.pos.y < 26 || this.pos.y > 246) {
        this.vel.y *= -1;
        this.pos.y = constrain(this.pos.y, 26, 246);
        this.startReturn();
      }
      // Vrai ricochet sur un cristal / pilier : réflexion de la vitesse sur la normale
      // v' = v - 2 (v·n) n, puis on ressort le boomerang de l'obstacle. Sans ça, l'élan
      // l'emporterait derrière l'obstacle (et le cristal ne protégerait pas le renard caché).
      for (const obs of obstacles) {
        const nx = this.pos.x - obs.pos.x;
        const ny = this.pos.y - obs.pos.y;
        const d = Math.hypot(nx, ny);
        if (d < obs.r + this.r) {
          const ux = d > 0.001 ? nx / d : -Math.sign(this.vel.x || 1);
          const uy = d > 0.001 ? ny / d : 0;
          const dot = this.vel.x * ux + this.vel.y * uy;
          if (dot < 0) {
            this.vel.x -= 2 * dot * ux;
            this.vel.y -= 2 * dot * uy;
          }
          this.pos.set(obs.pos.x + ux * (obs.r + this.r + 1), obs.pos.y + uy * (obs.r + this.r + 1));
          this.startReturn(); // Ricochet !
          break;
        }
      }
    }

    // Rattrapé par Moo
    if (this.phase === 'RETURN' && target && p5.Vector.dist(this.pos, target.pos) < 13) {
      this.isDead = true;
      this.caught = true;
      return;
    }
    if (this.life <= 0) this.isDead = true;
  }

  show(g) {
    const zBase = 'minigames/legend_of_moo/zelda/';
    const img = this.assets
      ? this.assets.getImage(
          this.owner === 'moo'
            ? zBase + 'Zink/PNG/sprWeaponBoomerang.png'
            : zBase + 'Enemies/PNG/sprFireBall.png'
        )
      : null;

    g.push();
    g.translate(Math.round(this.pos.x), Math.round(this.pos.y));
    if (this.homing) {
      // Halo magique violet sur les boules de feu chercheuses
      g.noFill();
      g.stroke(210, 140, 255, 190);
      g.strokeWeight(1.2);
      g.circle(0, 0, 14);
    }
    if (this.owner === 'moo') {
      // Boomerang Zelda qui tourne rapidement sur lui-même (halo doré au retour)
      if (this.phase === 'RETURN') {
        g.noStroke();
        g.fill(255, 236, 140, 70);
        g.circle(0, 0, 16);
      }
      g.rotate(frameCount * 0.45);
      if (img) {
        const fw = Math.min(img.width, img.height);
        g.image(img, -7, -7, 14, 14, 0, 0, fw, fw);
      } else {
        g.noStroke();
        g.fill(252, 214, 92);
        g.circle(0, 0, 7);
      }
    } else {
      g.rotate(this.vel.heading());
      if (img) {
        const fw = Math.min(img.width, img.height);
        const col = Math.floor(frameCount / 5) % Math.max(1, Math.floor(img.width / fw));
        g.image(img, -7, -7, 14, 14, col * fw, 0, fw, fw);
      } else {
        g.noStroke();
        g.fill(255, 120, 65);
        g.circle(0, 0, 7);
      }
    }
    g.pop();
  }
}
