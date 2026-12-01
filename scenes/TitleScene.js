/**
 * Écran titre animé de Moo's Funfair dans un cadre Nintendo Switch tenu en main !
 * Construit à partir des assets séparés du dossier start screen :
 * - carnival_bg.png  : paysage pastel de fête foraine (arrière-plan rêveur + écran de la Switch)
 * - switch_frame.png : mains en pull jaune tenant la Switch (stickers lapin & Poké Ball)
 * - title_logo.png   : enseigne bois "MOO'S FUNFAIR" flottante
 * - moo_peeking.png  : Moo aux oreilles de lapin qui guette doucement au-dessus du panneau
 * - start_sign.png   : panneau bois "PRESS SPACE TO START GAME" avec étoiles dorées
 * Appuyer sur Espace / Entrée ou cliquer déclenche un zoom cinématique avec lignes de vitesse
 * droit dans l'écran de la Switch (et zoom arrière au retour depuis le menu !).
 */
class TitleScene extends Scene {
  constructor(game) {
    super(game);
    this.usesWideCamera = true; // Plein écran bord à bord (zéro marge latérale)
    this.usesFullResCanvas = true; // Rendu natif haute définition sur le canvas principal
    this.showCredits = false;
    this.zooming = false;
    this.zoomingOut = false;
    this.zoomT = 0;

    // Buffer HD réutilisable (960x544 = 2x) pour la scène animée DANS l'écran de la Switch (0 alloc dans draw)
    this.screenBuf = null;

    // Fenêtre exacte de l'écran transparent dans switch_frame.png (avec 2px sous le cadre noir)
    this.swRect = { x: 125, y: 58, w: 230, h: 144 };
    this.musicBtn = { x: 332, y: 252, w: 78, h: 16 };
    this.creditsBtn = { x: 416, y: 252, w: 58, h: 16 };
    this.closeCreditsBtn = { x: 196, y: 214, w: 88, h: 20 };

    // Étoiles scintillantes dans le ciel
    this.sparkles = [
      { x: 112, y: 34, ph: 0.2 },
      { x: 356, y: 32, ph: 1.4 },
      { x: 382, y: 58, ph: 2.6 },
      { x: 64,  y: 78, ph: 0.8 },
      { x: 240, y: 12, ph: 3.7 },
      { x: 158, y: 86, ph: 2.1 },
      { x: 326, y: 84, ph: 4.3 }
    ];

    // Ballons pastel flottants à gauche et à droite (fidèles au mockup Press Start)
    this.balloons = [
      { x: 96,  y: 174, col: [174, 162, 240], ph: 0.3 },
      { x: 112, y: 160, col: [248, 166, 134], ph: 1.5 },
      { x: 126, y: 178, col: [252, 218, 118], ph: 2.7 },
      { x: 354, y: 176, col: [174, 162, 240], ph: 0.9 },
      { x: 368, y: 162, col: [248, 154, 192], ph: 2.1 },
      { x: 384, y: 174, col: [252, 218, 118], ph: 3.4 }
    ];

    // Pétales / étoiles flottant doucement dans l'arrière-plan extérieur
    this.outerMotes = [];
    for (let i = 0; i < 16; i++) {
      this.outerMotes.push({
        x: (i * 47 + 19) % 480,
        y: (i * 31 + 13) % 272,
        ph: i * 0.75,
        col: i % 3 === 0 ? [255, 244, 178] : (i % 3 === 1 ? [255, 204, 224] : [206, 232, 255])
      });
    }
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
      this.screenBuf = createGraphics(960, 544);
      this.screenBuf.pixelDensity(1);
      this.screenBuf.smooth();
      if (this.screenBuf.drawingContext) {
        this.screenBuf.drawingContext.imageSmoothingEnabled = true;
        this.screenBuf.drawingContext.imageSmoothingQuality = 'high';
      }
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
    if (this.zooming || this.zoomingOut) return;
    this.zooming = true;
    this.zoomT = 0;
    if (this.game.sound) {
      this.game.sound.playSfx('ui_click', 0.8);
      this.game.sound.playSfx('success_bell', 0.75);
    }
  }

  /** Rend la scène animée complète de la fête foraine en HD (960x544 = 2x logique 480x272) dans l'écran de la Switch. */
  renderFunfairWorld(b, assets, t) {
    b.push();
    b.scale(2);
    b.noStroke();

    // 1. Paysage pastel officiel du dossier start screen (carnival_bg.png)
    const bg = assets.getImage('ui/start_screen/carnival_bg.png');
    if (bg) {
      b.image(bg, 0, 0, 480, 272);
    } else {
      b.background(148, 196, 248);
    }

    // 2. Étincelles scintillantes par-dessus le ciel
    for (const sp of this.sparkles) {
      const p = 0.5 + 0.5 * Math.sin(t * 0.1 + sp.ph);
      const r = p > 0.62 ? 3 : 2;
      b.fill(255, 252, 236, Math.round(95 + p * 160));
      b.rect(sp.x - r, sp.y, r * 2 + 1, 1);
      b.rect(sp.x, sp.y - r, 1, r * 2 + 1);
    }

    // 3. Petites lumières scintillantes sur la Grande Roue et le Carrousel
    const wheelCx = 434;
    const wheelCy = 158;
    for (let i = 0; i < 8; i++) {
      const a = t * 0.015 + (TWO_PI * i) / 8;
      const lit = (Math.floor(t / 12) + i) % 2 === 0;
      b.fill(lit ? b.color(255, 248, 174, 220) : b.color(255, 196, 220, 170));
      b.rect(Math.round(wheelCx + Math.cos(a) * 32) - 1, Math.round(wheelCy + Math.sin(a) * 32) - 1, 2, 2);
    }

    // 4. Barrière bois mignonne au premier plan
    b.fill(107, 75, 91); b.rect(48, 222, 384, 12);
    b.fill(212, 162, 124); b.rect(48, 223, 384, 10);
    b.fill(236, 192, 152); b.rect(48, 223, 384, 3);
    for (let px = 58; px <= 420; px += 34) {
      if (px > 144 && px < 336) continue;
      b.fill(107, 75, 91); b.rect(px - 1, 214, 12, 30, 2);
      b.fill(222, 174, 134); b.rect(px, 215, 10, 28, 1);
      b.fill(242, 202, 164); b.rect(px + 2, 216, 6, 4);
    }

    // 5. 6 ballons pastel qui flottent doucement de chaque côté
    for (const bl of this.balloons) {
      const by = Math.round(bl.y + Math.sin(t * 0.06 + bl.ph) * 3);
      b.stroke(107, 75, 91, 175);
      b.strokeWeight(1);
      b.line(bl.x, by + 9, bl.x, 224);
      b.noStroke();
      b.fill(107, 75, 91); b.ellipse(bl.x, by, 16, 20);
      b.fill(bl.col[0], bl.col[1], bl.col[2]); b.ellipse(bl.x, by, 14, 18);
      b.fill(255, 252, 244, 200); b.ellipse(bl.x - 3, by - 4, 3, 5);
    }

    // 6. Enseigne bois "MOO'S FUNFAIR" flottante (asset extrait !)
    const logoImg = assets.getImage('ui/start_screen/title_logo.png');
    const logoBob = Math.sin(t * 0.055) * 2.4;
    if (logoImg) {
      const lw = 216;
      const lh = Math.round(logoImg.height * (lw / logoImg.width));
      b.image(logoImg, Math.round(240 - lw / 2), Math.round(14 + logoBob), lw, lh);
    }

    // 7. Moo qui guette doucement au-dessus du panneau (asset extrait !)
    const mooImg = assets.getImage('ui/start_screen/moo_peeking.png');
    const mooBob = Math.sin(t * 0.075) * 1.8;
    if (mooImg) {
      const mw = 104;
      const mh = Math.round(mooImg.height * (mw / mooImg.width));
      b.image(mooImg, Math.round(240 - mw / 2), Math.round(118 + mooBob), mw, mh);
    }

    // 8. Panneau bois "PRESS SPACE TO START GAME" (asset officiel du Asset Sheet + halo pulsant !)
    const signImg = assets.getImage('ui/start_screen/start_sign.png');
    if (signImg) {
      const sw = 188;
      const sh = Math.round(signImg.height * (sw / signImg.width));
      const sx = Math.round(240 - sw / 2);
      const sy = 200;
      const glow = 0.5 + 0.5 * Math.sin(t * 0.11);
      b.fill(255, 244, 168, Math.round(40 + glow * 65));
      b.rect(sx - 4, sy - 4, sw + 8, sh + 8, 10);
      b.image(signImg, sx, sy, sw, sh);
    }

    b.pop();
  }

  /** Lignes radiales d'accélération pastel en HD pendant le zoom dans la Switch. */
  drawZoomSpeedLines(cw, ch, ease) {
    const intensity = Math.sin(ease * Math.PI);
    if (intensity < 0.08) return;
    const cx = cw / 2;
    const cy = ch / 2;
    const maxR = Math.hypot(cw, ch) * 0.62;
    push();
    strokeWeight(Math.max(2, cw / 240));
    for (let i = 0; i < 24; i++) {
      const a = (TWO_PI * i) / 24 + (i % 2) * 0.06;
      const r0 = maxR * (0.34 + (i % 3) * 0.08);
      const r1 = maxR * 1.05;
      stroke(255, 250, 236, Math.round(intensity * (i % 2 === 0 ? 155 : 95)));
      line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    }
    pop();
  }

  /** Rendu natif haute définition (plein écran sans pixellisation) sur le canvas principal p5. */
  drawFullRes(cw, ch) {
    const assets = this.game.assets;
    const t = frameCount;

    // Progression du zoom cinématique (entrée dans la Switch OU sortie depuis le jeu !)
    let ease = 0;
    if (this.zooming) {
      this.zoomT = Math.min(1, this.zoomT + 0.025);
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

    push();
    smooth();
    if (drawingContext) {
      drawingContext.imageSmoothingEnabled = true;
      drawingContext.imageSmoothingQuality = 'high';
    }

    // 1. Arrière-plan rêveur plein écran HD (carnival_bg.png 1672x941 + voile pastel doux + particules)
    const coverScale = Math.max(cw / 480, ch / 272);
    const outerBg = assets.getImage('ui/start_screen/carnival_bg.png');
    if (outerBg) {
      const bw = 480 * coverScale;
      const bh = 272 * coverScale;
      image(outerBg, (cw - bw) / 2, (ch - bh) / 2, bw, bh);
      // Voile pastel doux pour faire ressortir superbement les mains et la Switch !
      noStroke();
      fill(236, 218, 250, 96);
      rect(0, 0, cw, ch);
    } else {
      background(196, 178, 242);
    }

    // Petites particules douces flottant autour de la Switch
    noStroke();
    const moteR = Math.max(3, coverScale * 1.4);
    for (const m of this.outerMotes) {
      const mx0 = (m.x / 480) * cw;
      const my0 = (m.y / 272) * ch + Math.sin(t * 0.05 + m.ph) * 4 * coverScale;
      const a = Math.round(110 + Math.sin(t * 0.09 + m.ph) * 90);
      fill(m.col[0], m.col[1], m.col[2], a);
      ellipse(mx0, my0, moteR, moteR);
    }

    // 2. Rendre la scène animée complète dans le buffer interne HD (960x544)
    const b = this.ensureScreenBuffer();
    this.renderFunfairWorld(b, assets, t);

    // 3. Mains + Switch centrées en pleine résolution avec respiration douce + zoom cinématique fluide !
    const sw = this.swRect;
    const scx = sw.x + sw.w / 2;
    const scy = sw.y + sw.h / 2;
    const handBob = (this.zooming || this.zoomingOut) ? 0 : Math.sin(t * 0.045) * 1.4;
    const zoomMult = Math.max(480 / sw.w, 272 / sw.h) * 1.06;
    const scaleVal = lerp(coverScale, coverScale * zoomMult, ease);
    const px = lerp(240, scx, ease);
    const py = lerp(136 - handBob, scy, ease);

    push();
    translate(cw / 2, ch / 2);
    scale(scaleVal);
    translate(-px, -py);

    // Scène animée HD affichée DANS la fenêtre de l'écran de la Switch !
    image(b, sw.x, sw.y, sw.w, sw.h);

    // Mains en pull jaune tenant la Switch (1672x941 HD) !
    const swFrame = assets.getImage('ui/start_screen/switch_frame.png');
    if (swFrame) {
      image(swFrame, 0, 0, 480, 272);
    }
    pop();

    // Lignes radiales de vitesse pendant le zoom !
    if (this.zooming || this.zoomingOut) {
      this.drawZoomSpeedLines(cw, ch, ease);
    }

    // Fondu crème chaleureux sur la fin du zoom (rejoint exactement 'cream_in' du Hub !)
    if (this.zooming && ease > 0.68) {
      const fa = Math.round(((ease - 0.68) / 0.32) * 255);
      noStroke();
      fill(255, 248, 224, fa);
      rect(0, 0, cw, ch);
    }

    pop();
    noSmooth();
    if (drawingContext) {
      drawingContext.imageSmoothingEnabled = false;
    }
  }

  /** Couche UI légère (badge sauvegarde, bouton Credits & fenêtre Crédits) superposée sur le rendu HD. */
  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const vw = this.game.viewW || BUFFER_W;
    const vh = this.game.viewH || BUFFER_H;
    const { mx, my } = this.game.getMouseBufferPos();

    this.musicBtn = { x: vw - 150, y: vh - 22, w: 78, h: 16 };
    this.creditsBtn = { x: vw - 66, y: vh - 22, w: 58, h: 16 };
    this.closeCreditsBtn = { x: Math.round(vw / 2) - 44, y: Math.round(vh / 2) + 78, w: 88, h: 20 };

    // 4. UI discrète par-dessus (uniquement quand aucun zoom n'est en cours)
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

        const snd = this.game.sound;
        const musicLabel = !snd ? 'MUSIC' : (snd.muted ? 'MUSIC: OFF' : 'MUSIC: ON');
        const musicHover = PixelUI.pointInRect(mx, my, this.musicBtn);
        PixelUI.drawButton(
          g, font, this.musicBtn, musicLabel, musicHover,
          g.color(250, 242, 212, 230), g.color(246, 232, 164)
        );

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

        PixelUI.panel(g, cx - 186, cy - 92, 372, 206, g.color(250, 242, 212));
        PixelUI.ribbon(g, font, cx, cy - 100, 200, 'CREDITS & LICENSES', [189, 117, 126], 9.5);

        // Crédits (même contenu que la section 10 du README)
        const credLines = [
          ['Game, Steering AI & Custom Art: Mouna Jaimi (Master IA2)', [107, 75, 91], 8],
          ['Teacher: Michel Buffa - Steering Behaviors course & base Vehicle code', [144, 98, 93], 6.8],
          ['Theory: Craig W. Reynolds (GDC 1999, Boids 1987)  •  p5.js  •  TensorFlow.js', [144, 98, 93], 6.8],
          ['Sprout Lands & Catboy (Cup Nooble) • Tiny Swords (Pixel Frog) • Paper UI (Humble Gift)', [107, 75, 91], 6.8],
          ['Tiny Neighbours Vol.1 (Vryell) • Mr. Carrot (caozii) • Minifolks • Legend of Zink', [107, 75, 91], 6.8],
          ['Fan cameos: Pokemon (Nintendo / Game Freak) • Pompompurin (Sanrio)', [107, 75, 91], 6.8],
          ['Hua Cheng, Wei Ying & Lan Zhan (Mo Xiang Tong Xiu) • Zelda & Switch (Nintendo) • Miffy', [107, 75, 91], 6.8],
          ['Deltarune (Toby Fox) • OneShot (Future Cat) • Hollow Knight (Team Cherry)', [107, 75, 91], 6.8],
          ['One Piece (Eiichiro Oda) • Resident Evil 4 (Capcom)', [107, 75, 91], 6.8],
          ['Music: original Web Audio synthesizer', [189, 117, 126], 6.8],
          ['All characters belong to their respective owners. Used only for a non-commercial educational project.', [144, 98, 93], 6.2]
        ];
        credLines.forEach(([txt, col, size], i) => {
          PixelUI.txt(g, font, txt, cx, cy - 70 + i * 13, g.color(...col), CENTER, size, 354);
        });

        this.closeCreditsBtn = { x: cx - 44, y: cy + 84, w: 88, h: 20 };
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

    if (PixelUI.pointInRect(mx, my, this.musicBtn)) {
      const snd = this.game.sound;
      if (snd) {
        if (!snd.isAudioUnlocked() && !snd.muted) {
          snd.unlockAudio();
          snd.playMusic('title');
        } else {
          snd.toggleMute();
          if (!snd.muted) snd.playMusic('title');
        }
        snd.playSfx('ui_click', 0.65);
      }
    } else if (PixelUI.pointInRect(mx, my, this.creditsBtn)) {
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
