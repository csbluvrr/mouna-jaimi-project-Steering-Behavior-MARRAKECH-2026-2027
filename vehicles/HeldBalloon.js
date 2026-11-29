/**
 * Ballon pastel attaché à Moo (sous-classe de Vehicle).
 * Utilise les comportements de Craig Reynolds (arrive vers le point d'ancrage au-dessus
 * de la patte de Moo + separation avec les autres ballons) pour flotter et suivre
 * Moo de façon organique avec une ficelle tendue !
 */
class HeldBalloon extends Vehicle {
  static PALETTE = [
    { name: 'Rose Pink',    col: [248, 148, 186] },
    { name: 'Sky Blue',     col: [138, 206, 246] },
    { name: 'Sunny Yellow', col: [252, 222, 114] },
    { name: 'Lavender',     col: [198, 166, 244] },
    { name: 'Mint Green',   col: [148, 226, 178] },
    { name: 'Peach Coral',  col: [252, 182, 134] },
    { name: 'Berry Red',    col: [242, 112, 128] }
  ];

  constructor(x, y, slotIdx, paletteEntry) {
    super(x, y, 2.8, 0.24);
    this.slotIdx = slotIdx; // 0, 1, 2
    const pick = paletteEntry || HeldBalloon.PALETTE[Math.floor(Math.random() * HeldBalloon.PALETTE.length)];
    this.colorName = pick.name;
    this.col = pick.col;
    this.r = 6;
    this.phase = Math.random() * TWO_PI;
    this._anchor = createVector(x, y);
  }

  /** Met à jour le ballon via arrive() vers sa cible au-dessus de Moo + separation(). */
  step(moo, allBalloons) {
    // Décalage naturel en éventail au-dessus de Moo selon son sens de déplacement
    const spreadX = this.slotIdx === 0 ? -9 : (this.slotIdx === 1 ? 0 : 9);
    const spreadY = this.slotIdx === 1 ? -40 : -34;
    const trailX = moo.vel.x * -5;
    const bob = Math.sin(frameCount * 0.065 + this.phase) * 2.6;

    this._anchor.set(
      moo.pos.x + spreadX + trailX,
      moo.pos.y + spreadY + bob
    );

    const fArrive = this.arrive(this._anchor, 0).mult(1.6);
    const fSep = this.separation(allBalloons, 15).mult(1.2);
    this.applyForce(fArrive);
    this.applyForce(fSep);
    this.update();

    // Limite la longueur maximale de la ficelle (pour qu'un ballon ne s'éloigne jamais trop)
    const handX = moo.pos.x + (moo.dir === 1 ? -5 : 5);
    const handY = moo.pos.y - 12;
    const dx = this.pos.x - handX;
    const dy = this.pos.y - handY;
    const d2 = dx * dx + dy * dy;
    if (d2 > 42 * 42) {
      const d = Math.sqrt(d2);
      this.pos.set(handX + (dx / d) * 42, handY + (dy / d) * 42);
    }
  }

  /** Dessine la ficelle attachée à la patte de Moo puis le ballon pastel brillant. */
  show(g, moo) {
    const handX = Math.round(moo.pos.x + (moo.dir === 1 ? -5 : 5));
    const handY = Math.round(moo.pos.y - 12);
    const bx = Math.round(this.pos.x);
    const by = Math.round(this.pos.y);

    g.push();
    // Ficelle attachée de la patte de Moo au nœud du ballon
    g.stroke(107, 75, 91, 185);
    g.strokeWeight(1);
    g.line(handX, handY, bx, by + 6);
    g.noStroke();

    // Contour prune-brun + corps pastel + reflet brillant + petit nœud
    g.fill(107, 75, 91);
    g.ellipse(bx, by, 11, 13);
    g.fill(this.col[0], this.col[1], this.col[2]);
    g.ellipse(bx, by, 9, 11);
    g.fill(255, 252, 244, 200);
    g.rect(bx - 2, by - 3, 2, 3);
    g.fill(107, 75, 91);
    g.rect(bx - 1, by + 6, 2, 1);
    g.pop();
  }
}
