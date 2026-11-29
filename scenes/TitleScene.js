/**
 * Écran titre illustré de Moo's Funfair (sous-classe de Scene).
 * Affiche l'illustration pixel-art pastel plein écran (title_screen.jpg)
 * animée par des étoiles scintillantes, pétales flottants et halo doux sur le panneau
 * "PRESS SPACE TO START GAME", + bouton discret CREDITS et progression sauvegardée.
 */
class TitleScene extends Scene {
  constructor(game) {
    super(game);
    this.showCredits = false;
    // Zone cliquable alignée exactement sur le panneau bois "PRESS SPACE TO START GAME"
    this.playBtn = { x: 152, y: 210, w: 176, h: 52 };
    this.creditsBtn = { x: 416, y: 252, w: 58, h: 16 };
    this.closeCreditsBtn = { x: 196, y: 214, w: 88, h: 20 };

    // Petites étoiles scintillantes dans le ciel et autour de l'enseigne
    this.sparkles = [
      { x: 110, y: 38, ph: 0.2 },
      { x: 356, y: 34, ph: 1.5 },
      { x: 376, y: 52, ph: 2.8 },
      { x: 138, y: 82, ph: 0.9 },
      { x: 344, y: 86, ph: 2.1 },
      { x: 224, y: 12, ph: 3.6 },
      { x: 64,  y: 78, ph: 4.4 }
    ];

    // Pétales pastel flottants
    this.petals = [];
    for (let i = 0; i < 12; i++) {
      this.petals.push({
        x: (i * 43 + 17) % 480,
        y: (i * 29 + 11) % 240,
        vx: 0.16 + (i % 3) * 0.06,
        vy: 0.18 + (i % 2) * 0.08,
        ph: i * 0.85,
        col: i % 2 === 0 ? [255, 206, 224] : [255, 242, 186]
      });
    }
  }

  init() {
    this.showCredits = false;
    if (this.game.sound) this.game.sound.playMusic('title');
  }

  hasSavedProgress() {
    const d = this.game.save && this.game.save.data;
    if (!d) return false;
    const totalStars = d.stars ? Object.values(d.stars).reduce((a, b) => a + b, 0) : 0;
    return (d.tickets || 0) > 0 || totalStars > 0 || (d.unlockedCosmetics && d.unlockedCosmetics.length > 0);
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const bg = assets.getImage('ui/title_screen.jpg');
    const t = frameCount;
    const { mx, my } = this.game.getMouseBufferPos();

    // 1. Illustration plein écran Moo's Funfair (16:9 exact)
    if (bg) {
      g.image(bg, 0, 0, 480, 272);
    } else {
      g.background(148, 202, 244);
    }

    // 2. Étincelles douces qui scintillent dans le ciel
    g.push();
    g.noStroke();
    for (const sp of this.sparkles) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.09 + sp.ph);
      const a = Math.round(90 + pulse * 165);
      g.fill(255, 252, 232, a);
      const r = pulse > 0.65 ? 2 : 1;
      g.rect(sp.x - r, sp.y, r * 2 + 1, 1);
      g.rect(sp.x, sp.y - r, 1, r * 2 + 1);
    }

    // 3. Pétales pastel flottant doucement
    for (const pt of this.petals) {
      pt.x += pt.vx + Math.sin(t * 0.04 + pt.ph) * 0.12;
      pt.y += pt.vy;
      if (pt.x > 484) pt.x = -4;
      if (pt.y > 274) pt.y = -4;
      g.fill(pt.col[0], pt.col[1], pt.col[2], 195);
      g.rect(Math.round(pt.x), Math.round(pt.y), 2, 2);
    }

    if (!this.showCredits) {
      // 4. Halo chaleureux pulsant sur le panneau bois "PRESS SPACE TO START GAME"
      const playHover = PixelUI.pointInRect(mx, my, this.playBtn);
      const glow = 0.5 + 0.5 * Math.sin(t * 0.11);
      g.noFill();
      g.stroke(255, 246, 172, playHover ? 235 : Math.round(65 + glow * 95));
      g.strokeWeight(playHover ? 2 : 1.2);
      g.rect(this.playBtn.x + 2, this.playBtn.y + 2, this.playBtn.w - 4, this.playBtn.h - 4, 4);
      g.noStroke();
      g.pop();

      // 5. Progression sauvegardée discrète en haut à gauche (si existante)
      if (this.hasSavedProgress()) {
        const d = this.game.save.data;
        const totalStars = Object.values(d.stars || {}).reduce((a, b) => a + b, 0);
        PixelUI.panel(g, 8, 8, 96, 16, g.color(250, 242, 212, 230));
        PixelUI.drawStar(g, 18, 16, totalStars > 0, 0.85);
        PixelUI.txt(g, font, totalStars + '/12', 28, 12, g.color(107, 75, 91), LEFT, 7);
        const tk = assets.getSprite('ticket');
        if (tk) g.image(tk, 56, 11, 12, 10);
        PixelUI.txt(g, font, String(d.tickets || 0), 72, 12, g.color(107, 75, 91), LEFT, 7);
      }

      // 6. Petit bouton discret CREDITS en bas à droite
      const credHover = PixelUI.pointInRect(mx, my, this.creditsBtn);
      PixelUI.drawButton(
        g,
        font,
        this.creditsBtn,
        'CREDITS',
        credHover,
        g.color(250, 242, 212, 225),
        g.color(246, 232, 164)
      );
    } else {
      g.pop();
      // Voile sombre + fenêtre de crédits
      g.push();
      g.noStroke();
      g.fill(26, 20, 32, 145);
      g.rect(0, 0, 480, 272);
      g.pop();

      PixelUI.panel(g, 68, 62, 344, 182, g.color(250, 242, 212));
      PixelUI.ribbon(g, font, 240, 52, 190, 'CREDITS & LICENSES', [189, 117, 126], 9.5);

      PixelUI.txt(g, font, 'Game & Steering AI: Mouna (Master IA2)', 240, 88, g.color(107, 75, 91), CENTER, 8.5, 326);
      PixelUI.txt(g, font, 'Tiles & UI: Sprout Lands by Cup Nooble (credited)', 240, 108, g.color(107, 75, 91), CENTER, 8, 326);
      PixelUI.txt(g, font, 'Animals & Characters: Minifolks, Fox, Bunny & NPC Packs', 240, 126, g.color(107, 75, 91), CENTER, 8, 326);
      PixelUI.txt(g, font, 'Mini-Games Art: Pokemon, Pompompurin & Legend of Zink Packs', 240, 144, g.color(107, 75, 91), CENTER, 8, 326);
      PixelUI.txt(g, font, 'Course: Craig Reynolds & M. Buffa (p5.js + TensorFlow.js)', 240, 164, g.color(144, 98, 93), CENTER, 8, 326);
      PixelUI.txt(g, font, 'Dynamic Pixel Art + Native HD Typography', 240, 182, g.color(144, 98, 93), CENTER, 7.5, 326);
      PixelUI.txt(g, font, 'Special guest at the fair: Zaynab', 240, 197, g.color(189, 117, 126), CENTER, 7.5, 326);

      PixelUI.drawButton(
        g,
        font,
        this.closeCreditsBtn,
        'BACK (Esc)',
        PixelUI.pointInRect(mx, my, this.closeCreditsBtn)
      );
    }
  }

  mousePressed(mx, my) {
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
      // Cliquer sur le panneau bois (ou n'importe où sur l'écran titre) lance la partie !
      this.game.sound.playSfx('ui_click');
      this.game.scenes.switchTo('hub');
    }
  }

  keyPressed(k, kc) {
    if (this.showCredits) {
      if (kc === ESCAPE || k === ' ' || kc === ENTER) {
        this.game.sound.playSfx('ui_click');
        this.showCredits = false;
      }
      return;
    }

    if (k === ' ' || kc === ENTER) {
      this.game.sound.playSfx('ui_click');
      this.game.scenes.switchTo('hub');
    }
  }
}
