/**
 * Écran titre animé de Moo's Funfair dans un cadre Nintendo Switch tenu en main !
 * - L'écran de la Switch affiche une scène de fête foraine 100% animée (60 FPS) composée
 *   d'assets séparés : ciel pastel + nuages + étoiles, châteaux, carrousel tournant avec
 *   poneys qui sautillent, grande roue rotative, stand GAMES, ballons, animaux,
 *   enseigne "MOO'S FUNFAIR" flottante, Moo qui guette par-dessus la barrière et panneau
 *   "PRESS SPACE TO START GAME".
 * - Appuyer sur Espace / Entrée ou cliquer sur l'écran déclenche un zoom cinématique fluide
 *   qui plonge directement à l'intérieur de l'écran de la Switch vers le Hub !
 */
class TitleScene extends Scene {
  constructor(game) {
    super(game);
    this.usesWideCamera = true; // Plein écran bord à bord (zéro marge latérale quelle que soit la fenêtre !)
    this.showCredits = false;
    this.zooming = false;
    this.zoomingOut = false;
    this.zoomT = 0;

    // Buffer réutilisable (480x272) pour rendre la scène animée DANS l'écran de la Switch (0 alloc dans draw)
    this.screenBuf = null;

    // Fenêtre exacte de l'écran transparent dans le nouveau switch_frame.png (avec 2px de recouvrement sous le cadre noir)
    this.swRect = { x: 91, y: 51, w: 302, h: 176 };
    this.creditsBtn = { x: 416, y: 252, w: 58, h: 16 };
    this.closeCreditsBtn = { x: 196, y: 214, w: 88, h: 20 };

    // Nuages dérivants dans le ciel de l'écran titre
    this.clouds = [
      { x: 24,  y: 26, w: 56, h: 18, spd: 0.14 },
      { x: 130, y: 42, w: 46, h: 14, spd: 0.10 },
      { x: 318, y: 22, w: 52, h: 16, spd: 0.12 },
      { x: 410, y: 54, w: 48, h: 15, spd: 0.09 }
    ];

    // Étoiles scintillantes dans le ciel
    this.sparkles = [
      { x: 108, y: 36, ph: 0.3 },
      { x: 358, y: 38, ph: 1.5 },
      { x: 382, y: 58, ph: 2.7 },
      { x: 24,  y: 86, ph: 0.9 },
      { x: 446, y: 20, ph: 3.8 },
      { x: 154, y: 14, ph: 2.1 },
      { x: 326, y: 16, ph: 4.5 }
    ];

    // 3 ballons pastel flottants à gauche de Moo
    this.balloons = [
      { x: 132, y: 170, col: [248, 148, 186], ph: 0.2 },
      { x: 120, y: 192, col: [176, 162, 238], ph: 1.6 },
      { x: 148, y: 186, col: [252, 214, 118], ph: 3.0 }
    ];
  }

  init(data = {}) {
    this.showCredits = false;
    this.zooming = false;
    if (data && data.zoomOut) {
      this.zoomingOut = true;
      this.zoomT = 1;
    } else {
      this.zoomingOut = false;
      this.zoomT = 0;
    }
    if (this.game.sound) this.game.sound.playMusic('title');
  }

  ensureScreenBuffer() {
    if (!this.screenBuf) {
      this.screenBuf = createGraphics(480, 272);
      this.screenBuf.pixelDensity(1);
      this.screenBuf.noSmooth();
    }
    return this.screenBuf;
  }

  hasSavedProgress() {
    const d = this.game.save && this.game.save.data;
    if (!d) return false;
    const totalStars = d.stars ? Object.values(d.stars).reduce((a, b) => a + b, 0) : 0;
    return (d.tickets || 0) > 0 || totalStars > 0 || (d.unlockedCosmetics && d.unlockedCosmetics.length > 0);
  }

  triggerStartZoom() {
    if (this.zooming) return;
    this.zooming = true;
    this.zoomT = 0;
    if (this.game.sound) {
      this.game.sound.playSfx('ui_click', 0.8);
      this.game.sound.playSfx('success_bell', 0.75);
    }
  }

  /** Rend la scène animée complète de la fête foraine dans le buffer interne de la Switch (480x272). */
  renderFunfairWorld(b, assets, t) {
    b.push();
    b.noStroke();

    // 1. Ciel pastel dégradé (bleu ciel -> lavande douce -> crème horizon)
    b.fill(118, 178, 246); b.rect(0, 0, 480, 48);
    b.fill(142, 196, 250); b.rect(0, 48, 480, 44);
    b.fill(176, 216, 252); b.rect(0, 92, 480, 44);
    b.fill(218, 232, 248); b.rect(0, 136, 480, 32);

    // Nuages pixel moelleux qui dérivent lentement
    for (const c of this.clouds) {
      c.x = (c.x + c.spd) % 520;
      const cx = Math.round(c.x - 40);
      b.fill(244, 240, 252, 235);
      b.ellipse(cx, c.y, c.w, c.h);
      b.ellipse(cx - c.w * 0.28, c.y + 4, c.w * 0.65, c.h * 0.8);
      b.ellipse(cx + c.w * 0.28, c.y + 3, c.w * 0.6, c.h * 0.8);
      b.fill(255, 252, 255);
      b.ellipse(cx, c.y - 2, c.w * 0.72, c.h * 0.65);
    }

    // Étoiles scintillantes à 4 branches
    for (const sp of this.sparkles) {
      const p = 0.5 + 0.5 * Math.sin(t * 0.1 + sp.ph);
      const r = p > 0.6 ? 3 : 2;
      b.fill(255, 252, 236, Math.round(115 + p * 140));
      b.rect(sp.x - r, sp.y, r * 2 + 1, 1);
      b.rect(sp.x, sp.y - r, 1, r * 2 + 1);
      b.rect(sp.x - 1, sp.y - 1, 3, 3);
    }

    // 2. Châteaux féeriques pastel à l'horizon
    this.drawPastelCastle(b, 118, 128, 0.9);
    this.drawPastelCastle(b, 316, 136, 0.82);

    // 3. Collines & lisière d'arbres pastel + prairie
    b.fill(134, 198, 138);
    b.ellipse(80, 182, 220, 72);
    b.ellipse(240, 188, 280, 68);
    b.ellipse(410, 180, 230, 76);
    // Couronnes d'arbres rondes
    const trees = [[14, 146, 36], [42, 152, 32], [148, 162, 30], [182, 166, 26], [300, 164, 28], [344, 160, 32], [468, 148, 38]];
    for (const [tx, ty, tr] of trees) {
      b.fill(107, 75, 91); b.circle(tx, ty, tr + 2);
      b.fill(142, 206, 132); b.circle(tx, ty, tr);
      b.fill(176, 228, 152); b.circle(tx - 3, ty - 4, tr * 0.62);
    }
    // Pelouse principale
    b.fill(174, 218, 126);
    b.rect(0, 182, 480, 90);
    b.fill(198, 230, 148);
    b.rect(0, 186, 480, 36);

    // 4. Grande Roue pastel rotative à droite !
    this.drawSpinningFerrisWheel(b, 404, 124, t);

    // 5. Carrousel féerique animé à gauche (poneys qui montent et descendent !)
    this.drawAnimatedCarousel(b, 56, 132, t);

    // 6. Stand GAMES mignon à droite avec petit compagnon au-dessus
    this.drawGamesMiniBooth(b, 400, 168, t);

    // 7. Guirlandes de fanions colorés dans les 2 coins supérieurs
    this.drawCornerBunting(b, 0, 38, 114, 0, t, 1);
    this.drawCornerBunting(b, 366, 0, 480, 40, t, -1);

    // 8. Petits animaux animés (lapin blanc à gauche, caneton jaune à droite)
    const hop = Math.abs(Math.round(Math.sin(t * 0.09) * 3));
    this.drawCuteMiniBunny(b, 82, 206 - hop);
    const waddleX = Math.round(366 + Math.sin(t * 0.03) * 12);
    const duckImg = assets.getSheetFrame('characters/animals/ducklings/duckling_sheet.png', 16, 16, Math.floor(t / 16) % 2, 0);
    if (duckImg) b.image(duckImg, waddleX, 208);

    // 9. 3 ballons pastel qui flottent sur leurs ficelles
    for (const bl of this.balloons) {
      const by = Math.round(bl.y + Math.sin(t * 0.055 + bl.ph) * 3);
      b.stroke(107, 75, 91, 180);
      b.strokeWeight(1);
      b.line(bl.x, by + 10, bl.x + 6, 224);
      b.noStroke();
      b.fill(107, 75, 91); b.ellipse(bl.x, by, 18, 22);
      b.fill(bl.col[0], bl.col[1], bl.col[2]); b.ellipse(bl.x, by, 16, 20);
      b.fill(255, 250, 242, 200); b.ellipse(bl.x - 4, by - 5, 4, 6);
    }

    // 10. Enseigne bois "MOO'S FUNFAIR" flottante (asset extrait !)
    const logoImg = assets.getImage('ui/start_screen/title_logo.png');
    const logoBob = Math.sin(t * 0.055) * 2.2;
    if (logoImg) {
      const lw = 210;
      const lh = Math.round(logoImg.height * (lw / logoImg.width));
      b.image(logoImg, Math.round(240 - lw / 2), Math.round(12 + logoBob), lw, lh);
    }

    // 11. Barrière en bois au premier plan
    b.fill(107, 75, 91);
    b.rect(0, 228, 480, 14);
    b.fill(198, 150, 118);
    b.rect(0, 229, 480, 12);
    b.fill(222, 176, 140);
    b.rect(0, 229, 480, 4);
    for (let px = 26; px < 480; px += 46) {
      if (px > 142 && px < 338) continue;
      b.fill(107, 75, 91); b.rect(px - 1, 220, 14, 38, 2);
      b.fill(210, 162, 126); b.rect(px, 221, 12, 36, 1);
      b.fill(232, 188, 152); b.rect(px + 2, 222, 8, 5);
    }

    // 12. Moo qui guette par-dessus le panneau (asset extrait + respiration douce !)
    const mooImg = assets.getImage('ui/start_screen/moo_peeking.png');
    const mooBob = Math.sin(t * 0.07) * 1.8;
    if (mooImg) {
      const mw = 122;
      const mh = Math.round(mooImg.height * (mw / mooImg.width));
      b.image(mooImg, Math.round(240 - mw / 2), Math.round(108 + mooBob), mw, mh);
    }

    // 13. Panneau bois "PRESS SPACE TO START GAME" (asset extrait + léger halo pulsant !)
    const signImg = assets.getImage('ui/start_screen/start_sign.png');
    if (signImg) {
      const sw = 172;
      const sh = Math.round(signImg.height * (sw / signImg.width));
      const sx = Math.round(240 - sw / 2);
      const sy = 216;
      // Halo doré chaleureux qui respire doucement autour du panneau
      const glow = 0.5 + 0.5 * Math.sin(t * 0.11);
      b.fill(255, 242, 164, Math.round(35 + glow * 55));
      b.rect(sx - 3, sy - 3, sw + 6, sh + 6, 6);
      b.image(signImg, sx, sy, sw, sh);
    }

    // 14. Buissons fleuris au premier plan (gauche & droite) + petite vache mignonne
    this.drawFlowerBush(b, 0, 214, 96, 60, t);
    this.drawFlowerBush(b, 392, 216, 94, 58, t + 20);
    this.drawCuteCornerCow(b, 444, 228, t);

    b.pop();
  }

  drawPastelCastle(b, cx, baseY, sc) {
    b.push();
    b.translate(cx, baseY);
    b.scale(sc);
    b.fill(176, 178, 232);
    b.rect(-14, -22, 28, 38);
    b.rect(-24, -12, 12, 28);
    b.rect(12, -14, 12, 30);
    b.fill(218, 146, 206);
    b.triangle(-16, -22, 0, -44, 16, -22);
    b.triangle(-26, -12, -18, -28, -10, -12);
    b.triangle(10, -14, 18, -30, 26, -14);
    b.fill(118, 114, 172);
    b.rect(-3, -12, 6, 10, 2);
    b.pop();
  }

  drawSpinningFerrisWheel(b, cx, cy, t) {
    const r = 46;
    const rot = t * 0.011;
    const cols = [[248, 152, 188], [148, 212, 246], [198, 164, 242], [252, 218, 122]];
    b.push();
    // Pieds en A
    b.stroke(107, 75, 91); b.strokeWeight(4);
    b.line(cx, cy, cx - 26, cy + 62); b.line(cx, cy, cx + 26, cy + 62);
    b.stroke(242, 172, 198); b.strokeWeight(2);
    b.line(cx, cy, cx - 26, cy + 62); b.line(cx, cy, cx + 26, cy + 62);
    // Rayons & jante pastel
    b.stroke(184, 144, 176); b.strokeWeight(1.5);
    for (let i = 0; i < 8; i++) {
      const a = rot + (TWO_PI * i) / 8;
      b.line(cx, cy, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
    }
    b.noFill();
    b.stroke(107, 75, 91); b.strokeWeight(4.5); b.circle(cx, cy, r * 2);
    b.stroke(248, 174, 202); b.strokeWeight(2.5); b.circle(cx, cy, r * 2);
    // 8 nacelles droites qui tournent
    b.noStroke();
    for (let i = 0; i < 8; i++) {
      const a = rot + (TWO_PI * i) / 8;
      const gx = Math.round(cx + Math.cos(a) * r);
      const gy = Math.round(cy + Math.sin(a) * r);
      const c = cols[i % cols.length];
      b.fill(107, 75, 91); b.rect(gx - 7, gy - 6, 14, 13, 3);
      b.fill(c[0], c[1], c[2]); b.rect(gx - 6, gy - 5, 12, 11, 2);
      b.fill(255, 250, 236); b.rect(gx - 4, gy - 3, 8, 4, 1);
    }
    // Étoile dorée au centre
    b.fill(107, 75, 91); b.circle(cx, cy, 16);
    b.fill(252, 224, 118); b.circle(cx, cy, 13);
    b.pop();
  }

  drawAnimatedCarousel(b, cx, cy, t) {
    b.push();
    // Socle & colonne centrale
    b.fill(107, 75, 91); b.rect(cx - 50, cy + 52, 100, 12, 3);
    b.fill(248, 174, 202); b.rect(cx - 48, cy + 53, 96, 10, 2);
    b.fill(252, 224, 124); b.rect(cx - 48, cy + 53, 96, 3);
    b.fill(198, 152, 214); b.rect(cx - 12, cy + 12, 24, 42);
    // 3 poneys blancs qui montent et descendent sur leurs barres dorées !
    for (let i = 0; i < 3; i++) {
      const px = cx - 30 + i * 30;
      const bob = Math.round(Math.sin(t * 0.08 + i * 2.1) * 4);
      const py = cy + 36 + bob;
      b.fill(244, 204, 96); b.rect(px, cy + 12, 2, 40);
      b.fill(107, 75, 91); b.rect(px - 8, py - 5, 16, 9, 2);
      b.fill(255, 248, 242); b.rect(px - 7, py - 4, 14, 7, 1);
      b.fill(246, 156, 186); b.rect(px - 3, py - 4, 6, 4); // selle rose
      b.fill(107, 75, 91); b.rect(px + 4, py - 10, 7, 7, 1);
      b.fill(255, 248, 242); b.rect(px + 5, py - 9, 5, 5);
    }
    // Chapiteau rayé rose & crème + fanion au vent
    b.fill(107, 75, 91); b.triangle(cx - 54, cy + 12, cx, cy - 28, cx + 54, cy + 12);
    b.fill(248, 156, 192); b.triangle(cx - 50, cy + 10, cx, cy - 25, cx + 50, cy + 10);
    b.fill(255, 248, 232); b.triangle(cx - 32, cy + 10, cx, cy - 25, cx + 32, cy + 10);
    b.fill(248, 156, 192); b.triangle(cx - 14, cy + 10, cx, cy - 25, cx + 14, cy + 10);
    // Feston doré
    b.fill(252, 224, 122); b.rect(cx - 52, cy + 10, 104, 5, 2);
    // Drapeau au sommet
    const wave = Math.round(Math.sin(t * 0.14) * 2);
    b.fill(107, 75, 91); b.rect(cx - 1, cy - 42, 2, 16);
    b.fill(246, 134, 174); b.triangle(cx + 1, cy - 42, cx + 16, cy - 38 + wave, cx + 1, cy - 33);
    b.pop();
  }

  drawGamesMiniBooth(b, x, y, t) {
    b.push();
    // Petit compagnon au-dessus du stand
    const bob = Math.round(Math.sin(t * 0.08) * 1.2);
    b.fill(107, 75, 91); b.ellipse(x + 34, y - 4 + bob, 22, 16);
    b.fill(198, 154, 126); b.ellipse(x + 34, y - 4 + bob, 20, 14);
    b.fill(107, 75, 91); b.rect(x + 29, y - 6 + bob, 2, 2); b.rect(x + 37, y - 6 + bob, 2, 2);
    // Stand GAMES rose pastel
    b.fill(107, 75, 91); b.rect(x, y, 68, 52, 3);
    b.fill(252, 236, 202); b.rect(x + 2, y + 2, 64, 14, 1);
    b.fill(248, 168, 198); b.rect(x + 2, y + 16, 64, 10);
    b.fill(255, 248, 242);
    for (let sx = x + 6; sx < x + 62; sx += 12) b.rect(sx, y + 16, 6, 10);
    b.fill(194, 166, 212); b.rect(x + 6, y + 26, 56, 22);
    b.fill(248, 184, 212); b.rect(x + 2, y + 40, 64, 10);
    b.pop();
  }

  drawCornerBunting(b, x1, y1, x2, y2, t, dir) {
    const cols = [[248, 156, 188], [252, 224, 122], [154, 212, 246], [198, 168, 242]];
    b.push();
    b.stroke(107, 75, 91); b.strokeWeight(1.5);
    b.line(x1, y1, x2, y2);
    b.noStroke();
    for (let i = 0; i < 6; i++) {
      const f = (i + 0.5) / 6;
      const fx = Math.round(lerp(x1, x2, f));
      const fy = Math.round(lerp(y1, y2, f));
      const sw = Math.round(Math.sin(t * 0.08 + i) * 1.5);
      const c = cols[i % cols.length];
      b.fill(107, 75, 91); b.triangle(fx - 7, fy, fx + 7, fy, fx + sw, fy + 13);
      b.fill(c[0], c[1], c[2]); b.triangle(fx - 5, fy + 1, fx + 5, fy + 1, fx + sw, fy + 11);
    }
    b.pop();
  }

  drawCuteMiniBunny(b, x, y) {
    b.fill(107, 75, 91);
    b.ellipse(x - 4, y - 10, 5, 11); b.ellipse(x + 4, y - 10, 5, 11);
    b.ellipse(x, y, 16, 14);
    b.fill(255, 250, 246);
    b.ellipse(x - 4, y - 10, 3, 9); b.ellipse(x + 4, y - 10, 3, 9);
    b.ellipse(x, y, 14, 12);
    b.fill(107, 75, 91); b.rect(x - 4, y - 1, 2, 2); b.rect(x + 2, y - 1, 2, 2);
    b.fill(248, 166, 194); b.rect(x - 6, y + 1, 2, 2); b.rect(x + 4, y + 1, 2, 2);
  }

  drawFlowerBush(b, x, y, w, h, t) {
    b.fill(107, 75, 91);
    b.ellipse(x + w * 0.35, y + h * 0.6, w * 0.9, h * 0.9);
    b.ellipse(x + w * 0.75, y + h * 0.72, w * 0.7, h * 0.8);
    b.fill(118, 188, 116);
    b.ellipse(x + w * 0.35, y + h * 0.6, w * 0.84, h * 0.84);
    b.ellipse(x + w * 0.75, y + h * 0.72, w * 0.64, h * 0.74);
    const cols = [[248, 162, 198], [252, 224, 122], [186, 168, 244], [255, 250, 240]];
    for (let i = 0; i < 6; i++) {
      const fx = Math.round(x + 12 + i * 14 + Math.sin(t * 0.06 + i) * 0.8);
      const fy = Math.round(y + 24 + (i % 3) * 11);
      const c = cols[i % cols.length];
      b.fill(c[0], c[1], c[2]); b.circle(fx, fy, 7);
      b.fill(255, 238, 126); b.circle(fx, fy, 3);
    }
  }

  drawCuteCornerCow(b, x, y, t) {
    const bob = Math.round(Math.sin(t * 0.07) * 1.2);
    b.fill(107, 75, 91); b.ellipse(x, y + bob, 22, 18);
    b.fill(255, 250, 244); b.ellipse(x, y + bob, 20, 16);
    b.fill(124, 92, 94); b.ellipse(x - 5, y - 4 + bob, 8, 6);
    b.fill(248, 182, 198); b.ellipse(x, y + 4 + bob, 14, 7);
    b.fill(107, 75, 91); b.rect(x - 5, y - 1 + bob, 2, 2); b.rect(x + 3, y - 1 + bob, 2, 2);
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const t = frameCount;
    const vw = this.game.viewW || BUFFER_W;
    const vh = this.game.viewH || BUFFER_H;
    const { mx, my } = this.game.getMouseBufferPos();

    // Boutons toujours alignés sur le vrai viewport (plein écran sans marges)
    this.creditsBtn = { x: vw - 66, y: vh - 22, w: 58, h: 16 };
    this.closeCreditsBtn = { x: Math.round(vw / 2) - 44, y: Math.round(vh / 2) + 78, w: 88, h: 20 };

    // Progression du zoom cinématique (entrée dans la Switch OU sortie depuis le jeu !)
    let ease = 0;
    if (this.zooming) {
      this.zoomT = Math.min(1, this.zoomT + 0.024);
      ease = this.zoomT < 0.5
        ? 4 * this.zoomT * this.zoomT * this.zoomT
        : 1 - Math.pow(-2 * this.zoomT + 2, 3) / 2;
      if (this.zoomT >= 1) {
        this.zooming = false;
        this.game.scenes.switchTo('hub', { skipOutTransition: true });
        return;
      }
    } else if (this.zoomingOut) {
      this.zoomT = Math.max(0, this.zoomT - 0.026);
      ease = this.zoomT < 0.5
        ? 4 * this.zoomT * this.zoomT * this.zoomT
        : 1 - Math.pow(-2 * this.zoomT + 2, 3) / 2;
      if (this.zoomT <= 0) {
        this.zoomingOut = false;
        ease = 0;
      }
    }

    // 1. Rendre la scène animée complète dans le buffer interne (480x272)
    const b = this.ensureScreenBuffer();
    this.renderFunfairWorld(b, assets, t);

    // 2. Remplir 100% du viewport (mode cover bord à bord, zéro bande sur les côtés) + zoom cinématique
    const sw = this.swRect;
    const scx = sw.x + sw.w / 2;
    const scy = sw.y + sw.h / 2;
    const coverScale = Math.max(vw / 480, vh / 272);
    const scale = lerp(coverScale, coverScale * 1.98, ease);
    const px = lerp(240, scx, ease);
    const py = lerp(136, scy, ease);

    g.push();
    g.background(194, 142, 244);
    g.translate(vw / 2, vh / 2);
    g.scale(scale);
    g.translate(-px, -py);

    // Scène animée affichée DANS la fenêtre de l'écran de la Switch !
    g.image(b, sw.x, sw.y, sw.w, sw.h);

    // Cadre Switch + mains + Moo qui guette par-dessus la bordure !
    const swFrame = assets.getImage('ui/start_screen/switch_frame.png');
    if (swFrame) {
      g.image(swFrame, 0, 0, 480, 272);
    }
    g.pop();

    // Fondu crème chaleureux sur la fin du zoom (rejoint exactement le fondu entrant 'cream_in' du Hub !)
    if (this.zooming && ease > 0.68) {
      const fa = Math.round(((ease - 0.68) / 0.32) * 255);
      g.push();
      g.noStroke();
      g.fill(255, 248, 224, fa);
      g.rect(0, 0, vw, vh);
      g.pop();
      return;
    }

    // 3. UI discrète par-dessus (uniquement quand aucun zoom n'est en cours)
    if (!this.zooming && !this.zoomingOut) {
      if (!this.showCredits) {
        if (this.hasSavedProgress()) {
          const d = this.game.save.data;
          const totalStars = Object.values(d.stars || {}).reduce((a, b2) => a + b2, 0);
          PixelUI.panel(g, 8, 8, 96, 16, g.color(250, 242, 212, 232));
          PixelUI.drawStar(g, 18, 16, totalStars > 0, 0.85);
          PixelUI.txt(g, font, totalStars + '/12', 28, 12, g.color(107, 75, 91), LEFT, 7);
          const tk = assets.getSprite('ticket');
          if (tk) g.image(tk, 56, 11, 12, 10);
          PixelUI.txt(g, font, String(d.tickets || 0), 72, 12, g.color(107, 75, 91), LEFT, 7);
        }

        const credHover = PixelUI.pointInRect(mx, my, this.creditsBtn);
        PixelUI.drawButton(
          g, font, this.creditsBtn, 'CREDITS', credHover,
          g.color(250, 242, 212, 230), g.color(246, 232, 164)
        );
      } else {
        const cx = Math.round(vw / 2);
        const cy = Math.round(vh / 2);
        g.push();
        g.noStroke();
        g.fill(26, 20, 32, 150);
        g.rect(0, 0, vw, vh);
        g.pop();

        PixelUI.panel(g, cx - 172, cy - 74, 344, 182, g.color(250, 242, 212));
        PixelUI.ribbon(g, font, cx, cy - 84, 190, 'CREDITS & LICENSES', [189, 117, 126], 9.5);

        PixelUI.txt(g, font, 'Game & Steering AI: Mouna (Master IA2)', cx, cy - 48, g.color(107, 75, 91), CENTER, 8.5, 326);
        PixelUI.txt(g, font, 'Tiles & UI: Sprout Lands by Cup Nooble (credited)', cx, cy - 28, g.color(107, 75, 91), CENTER, 8, 326);
        PixelUI.txt(g, font, 'Animals & Characters: Minifolks, Fox, Bunny & NPC Packs', cx, cy - 10, g.color(107, 75, 91), CENTER, 8, 326);
        PixelUI.txt(g, font, 'Mini-Games Art: Pokemon, Pompompurin & Legend of Zink Packs', cx, cy + 8, g.color(107, 75, 91), CENTER, 8, 326);
        PixelUI.txt(g, font, 'Course: Craig Reynolds & M. Buffa (p5.js + TensorFlow.js)', cx, cy + 28, g.color(144, 98, 93), CENTER, 8, 326);
        PixelUI.txt(g, font, 'Dynamic Pixel Art + Native HD Typography', cx, cy + 46, g.color(144, 98, 93), CENTER, 7.5, 326);
        PixelUI.txt(g, font, 'Special guest at the fair: Zaynab', cx, cy + 61, g.color(189, 117, 126), CENTER, 7.5, 326);

        PixelUI.drawButton(
          g, font, this.closeCreditsBtn, 'BACK (Esc)',
          PixelUI.pointInRect(mx, my, this.closeCreditsBtn)
        );
      }
    }
  }

  mousePressed(mx, my) {
    if (this.zooming || this.zoomingOut) return;
    if (this.showCredits) {
      if (PixelUI.pointInRect(mx, my, this.closeCreditsBtn)) {
        this.game.sound.playSfx('ui_click');
        this.showCredits = false;
      }
      return;
    }

    if (PixelUI.pointInRect(mx, my, this.creditsBtn)) {
      this.game.sound.playSfx('ui_click');
      this.showCredits = true;
    } else {
      this.triggerStartZoom();
    }
  }

  keyPressed(k, kc) {
    if (this.zooming || this.zoomingOut) return;
    if (this.showCredits) {
      if (kc === ESCAPE || k === ' ' || kc === ENTER) {
        this.game.sound.playSfx('ui_click');
        this.showCredits = false;
      }
      return;
    }

    if (k === ' ' || kc === ENTER) {
      this.triggerStartZoom();
    }
  }
}
