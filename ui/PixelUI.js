/**
 * Helpers de dessin UI vifs et lisibles (palette Sprout Lands pastel & bois chaud).
 * - Police nette et lisible avec ombre douce subtile et ajustement automatique (zéro débordement !).
 * - Panneaux bois biseautés avec ombre portée, reflet intérieur et rivets d'angle.
 * - Cartes de règles claires et boutons tactiles.
 */
class PixelUI {
  static _textQueue = [];

  /** Vide la file de rendu texte HD au début de chaque frame. */
  static beginFrame() {
    PixelUI._textQueue.length = 0;
  }

  /**
   * Enregistre un texte pour un rendu natif Haute Définition (zéro pixelisation !)
   * en capturant exactement la transformation courante du buffer pixel-art `g`.
   */
  static txt(g, font, textStr, x, y, col, align = LEFT, size = 9.5, maxW = null) {
    const str = String(textStr == null ? '' : textStr);
    let gx = x;
    let gy = y;
    let txScaleX = 1;
    let txScaleY = 1;
    if (g && g.drawingContext && typeof g.drawingContext.getTransform === 'function') {
      const m = g.drawingContext.getTransform();
      gx = m.a * x + m.c * y + m.e;
      gy = m.b * x + m.d * y + m.f;
      txScaleX = Math.hypot(m.a, m.b);
      txScaleY = Math.hypot(m.c, m.d);
    }

    let r = 107;
    let gr = 75;
    let b = 91;
    let a = 255;
    if (col) {
      if (col.levels) {
        r = col.levels[0];
        gr = col.levels[1];
        b = col.levels[2];
        a = col.levels[3];
      } else {
        r = red(col);
        gr = green(col);
        b = blue(col);
        a = alpha(col);
      }
    }

    PixelUI._textQueue.push({
      str,
      gx,
      gy,
      txScaleX,
      txScaleY,
      r,
      gr,
      b,
      a,
      align,
      size,
      maxW
    });
  }

  /**
   * Dessine tous les textes accumulés directement sur le canvas principal natif (HD, lisse, ultra-lisible)
   * après l'affichage du buffer pixel-art `g`.
   */
  static flushText(scaleX, scaleY) {
    const q = PixelUI._textQueue;
    if (q.length === 0) return;

    const ctx = drawingContext;
    if (!ctx) return;

    ctx.save();
    ctx.textBaseline = 'top';
    let lastPxSize = -1;

    for (let i = 0; i < q.length; i++) {
      const it = q[i];
      let pxSize = Math.max(10, Math.round(it.size * scaleY * 1.05));
      if (pxSize !== lastPxSize) {
        ctx.font = '700 ' + pxSize + 'px "Trebuchet MS", "Segoe UI", Verdana, sans-serif';
        lastPxSize = pxSize;
      }

      if (it.maxW && it.maxW > 10) {
        const limitPx = it.maxW * scaleX;
        const tw = ctx.measureText(it.str).width;
        if (tw > limitPx && pxSize > 9) {
          pxSize = Math.max(9, Math.floor(pxSize * (limitPx / tw)));
          ctx.font = '700 ' + pxSize + 'px "Trebuchet MS", "Segoe UI", Verdana, sans-serif';
          lastPxSize = pxSize;
        }
      }

      if (it.align === CENTER) ctx.textAlign = 'center';
      else if (it.align === RIGHT) ctx.textAlign = 'right';
      else ctx.textAlign = 'left';

      const sx = Math.round(it.gx * scaleX);
      const sy = Math.round(it.gy * scaleY);
      const lum = (it.r + it.gr + it.b) / 3;
      const alphaNorm = it.a / 255;
      const tsx = it.txScaleX !== undefined ? it.txScaleX : 1;
      const tsy = it.txScaleY !== undefined ? it.txScaleY : 1;
      const hasScale = Math.abs(tsx - 1) > 0.002 || Math.abs(tsy - 1) > 0.002;

      if (hasScale) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(tsx, tsy);
      }
      const dx = hasScale ? 0 : sx;
      const dy = hasScale ? 0 : sy;

      // Ombre douce anti-aliased pour un contraste net sur tous les fonds
      if (lum > 185) {
        ctx.fillStyle = 'rgba(62, 38, 52, ' + (0.65 * alphaNorm).toFixed(2) + ')';
        ctx.fillText(it.str, dx, dy + Math.max(1, Math.round(scaleY * 0.45)));
      } else {
        ctx.fillStyle = 'rgba(255, 250, 232, ' + (0.65 * alphaNorm).toFixed(2) + ')';
        ctx.fillText(it.str, dx, dy + Math.max(1, Math.round(scaleY * 0.35)));
      }

      ctx.fillStyle = 'rgba(' + Math.round(it.r) + ',' + Math.round(it.gr) + ',' + Math.round(it.b) + ',' + alphaNorm.toFixed(2) + ')';
      ctx.fillText(it.str, dx, dy);

      if (hasScale) ctx.restore();
    }

    ctx.restore();
    PixelUI._textQueue.length = 0;
  }

  /**
   * Valide la couche courante (pixel-art + textes HD accumulés) sur l'écran principal,
   * puis efface le buffer `g` afin qu'un menu ou overlay dessiné ensuite recouvre
   * proprement TOUS les textes HD situés dessous (tout en gardant 100% du texte en HD !).
   */
  static flushLayer(g) {
    if (!g || typeof image !== 'function') return;
    const vw = (typeof game !== 'undefined' && game.viewW) ? game.viewW : g.width;
    const vh = (typeof game !== 'undefined' && game.viewH) ? game.viewH : g.height;
    image(g, 0, 0, width, height);
    PixelUI.flushText(width / Math.max(1, vw), height / Math.max(1, vh));
    if (g.drawingContext) {
      g.drawingContext.save();
      g.drawingContext.setTransform(1, 0, 0, 1, 0, 0);
      g.drawingContext.clearRect(0, 0, g.width, g.height);
      g.drawingContext.restore();
    } else {
      g.clear();
    }
  }

  /** Mesure proprement la largeur d'un texte avec la police UI courante. */
  static measureText(g, textStr, size = 9.5) {
    g.push();
    g.textFont('Verdana, Trebuchet MS, sans-serif');
    g.textStyle(BOLD);
    g.textSize(size);
    const w = g.textWidth(String(textStr || ''));
    g.pop();
    return w;
  }

  /**
   * Panneau bois pastel Sprout Lands animé / vivant :
   * ombre portée douce, double bordure bois, reflet lumineux haut et petits rivets d'angle.
   */
  static panel(g, x, y, w, h, fillc) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    g.push();
    g.noStroke();

    // Ombre portée douce
    g.fill(54, 34, 48, 70);
    g.rect(rx - 1, ry + 1, rw + 4, rh + 4, 3);

    // Contour extérieur prune-brun
    g.fill(107, 75, 91);
    g.rect(rx - 2, ry - 2, rw + 4, rh + 4, 3);

    // Cadre bois chaud
    g.fill(186, 139, 98);
    g.rect(rx - 1, ry - 1, rw + 2, rh + 2, 2);

    // Fond crème / couleur personnalisée
    g.fill(fillc || g.color(247, 236, 198));
    g.rect(rx, ry, rw, rh, 1);

    // Fin reflet clair sur le bord supérieur pour du relief
    if (rh >= 14) {
      g.fill(255, 252, 236, 125);
      g.rect(rx + 1, ry, Math.max(0, rw - 2), 2);
    }

    // Petits rivets bois aux 4 coins des grands panneaux
    if (rw >= 60 && rh >= 40) {
      g.fill(144, 98, 93, 140);
      g.rect(rx + 2, ry + 2, 2, 2);
      g.rect(rx + rw - 4, ry + 2, 2, 2);
      g.rect(rx + 2, ry + rh - 4, 2, 2);
      g.rect(rx + rw - 4, ry + rh - 4, 2, 2);
    }
    g.pop();
  }

  static drawTag(g, font, label, cx, cy, fillc) {
    const w = Math.round(PixelUI.measureText(g, label, 9) + 14);
    const maxScreenW = (g && g.width) ? g.width : 480;
    // Tient compte de la translation caméra courante (g.translate(-camX, oy)) pour les ailes Ouest [-480..0] et Est [480..960] !
    let tx = 0;
    if (g && g.drawingContext && typeof g.drawingContext.getTransform === 'function') {
      tx = g.drawingContext.getTransform().e || 0;
    }
    const minX = Math.round(4 - tx);
    const maxX = Math.max(minX, Math.round(maxScreenW - 4 - w - tx));
    const x = constrain(Math.round(cx - w / 2), minX, maxX);
    const y = Math.round(cy - 15);
    PixelUI.panel(g, x, y, w, 16, fillc);

    // Petite pointe de bulle attachée au-dessus du personnage qui parle
    const tailX = constrain(Math.round(cx), x + 6, x + w - 6);
    g.push();
    g.noStroke();
    g.fill(107, 75, 91);
    g.triangle(tailX - 4, y + 16, tailX + 4, y + 16, tailX, y + 20);
    g.fill(fillc || g.color(247, 236, 198));
    g.triangle(tailX - 3, y + 15, tailX + 3, y + 15, tailX, y + 19);
    g.pop();

    PixelUI.txt(g, font, label, x + w / 2, y + 3, g.color(107, 75, 91), CENTER, 9, w - 6);
  }

  static drawButton(g, font, rectObj, label, hovered, fillNormal, fillHover) {
    const yy = hovered ? rectObj.y - 1 : rectObj.y;
    const bg = hovered
      ? (fillHover || g.color(223, 240, 187))
      : (fillNormal || g.color(247, 236, 198));
    PixelUI.panel(g, rectObj.x, yy, rectObj.w, rectObj.h, bg);
    // Petite bordure basse tactile
    g.push();
    g.noStroke();
    g.fill(107, 75, 91, 45);
    g.rect(rectObj.x + 1, yy + rectObj.h - 2, rectObj.w - 2, 2);
    g.pop();

    const textY = yy + Math.floor((rectObj.h - 10) / 2);
    PixelUI.txt(
      g,
      font,
      label,
      rectObj.x + rectObj.w / 2,
      textY,
      hovered ? g.color(62, 98, 72) : g.color(107, 75, 91),
      CENTER,
      9.5,
      rectObj.w - 10
    );
  }

  // ===========================================================================
  // Kit visuel commun (étoiles, ruban-titre, puces HUD, cartes de règles et de résultats)
  // Toutes les scènes l'utilisent pour garder une interface cohérente.
  // ===========================================================================

  /** Couleurs de la charte Sprout Lands utilisées par le kit. */
  static INK = [107, 75, 91];
  static CREAM = [250, 242, 212];
  static MINT = [223, 240, 187];
  static ROSE = [189, 117, 126];
  static SAGE = [104, 160, 106];
  static GOLD = [236, 186, 74];

  /** Voile sombre doux couvrant tout l'écran (y compris les marges latérales). */
  static dim(g, alpha = 135) {
    g.push();
    g.noStroke();
    g.fill(38, 26, 40, alpha);
    g.rect(-600, -400, 2000, 1200);
    g.pop();
  }

  /** Motif 9x8 d'une étoile pixel-art (1 = pixel plein). */
  static STAR_PATTERN = [
    '....#....',
    '...###...',
    '#########',
    '.#######.',
    '..#####..',
    '..##.##..',
    '.##...##.',
    '.#.....#.'
  ];

  /** Étoile pixel-art (pleine = dorée, vide = parchemin) avec contour prune. */
  static drawStar(g, x, y, filled, s = 1) {
    const pat = PixelUI.STAR_PATTERN;
    g.push();
    g.noStroke();
    g.fill(107, 75, 91);
    for (let r = 0; r < pat.length; r++) {
      for (let c = 0; c < pat[r].length; c++) {
        if (pat[r][c] !== '#') continue;
        g.rect(x + (c - 1) * s, y + r * s, s * 3, s);
        g.rect(x + c * s, y + (r - 1) * s, s, s * 3);
      }
    }
    for (let r = 0; r < pat.length; r++) {
      for (let c = 0; c < pat[r].length; c++) {
        if (pat[r][c] !== '#') continue;
        if (filled) g.fill(r <= 2 ? g.color(255, 226, 112) : g.color(240, 184, 64));
        else g.fill(r <= 2 ? g.color(238, 224, 196) : g.color(222, 204, 172));
        g.rect(x + c * s, y + r * s, s, s);
      }
    }
    g.pop();
  }

  /** Rangée centrée de `max` étoiles dont `earned` pleines. */
  static drawStarRow(g, cx, y, earned, max = 3, s = 2) {
    const w = 9 * s;
    const gap = 4 * s;
    const total = max * w + (max - 1) * gap;
    const x0 = Math.round(cx - total / 2);
    for (let i = 0; i < max; i++) {
      PixelUI.drawStar(g, x0 + i * (w + gap), y, i < earned, s);
    }
  }

  /** Ruban-titre à bouts repliés (bannière de fête foraine). */
  static ribbon(g, font, cx, y, w, label, col, size = 10) {
    const c = col || PixelUI.ROSE;
    const x = Math.round(cx - w / 2);
    g.push();
    g.noStroke();
    // Bouts repliés derrière le ruban
    g.fill(107, 75, 91);
    g.rect(x - 12, y + 5, 16, 18);
    g.rect(x + w - 4, y + 5, 16, 18);
    g.fill(c[0] * 0.72, c[1] * 0.72, c[2] * 0.72);
    g.rect(x - 11, y + 6, 14, 16);
    g.rect(x + w - 3, y + 6, 14, 16);
    g.fill(107, 75, 91);
    g.triangle(x - 12, y + 5, x - 6, y + 14, x - 12, y + 23);
    g.triangle(x + w + 12, y + 5, x + w + 6, y + 14, x + w + 12, y + 23);
    // Corps du ruban
    g.fill(107, 75, 91);
    g.rect(x - 1, y - 1, w + 2, 22, 2);
    g.fill(c[0], c[1], c[2]);
    g.rect(x, y, w, 20, 2);
    g.fill(255, 255, 255, 60);
    g.rect(x + 2, y + 2, w - 4, 3);
    g.fill(0, 0, 0, 35);
    g.rect(x + 2, y + 16, w - 4, 2);
    g.pop();
    PixelUI.txt(g, font, label, cx, y + 4, g.color(255, 252, 238), CENTER, size, w - 12);
  }

  /**
   * Puce HUD uniforme : pastille de couleur + petit libellé + valeur en gras.
   * Utilisée en haut de chaque mini-jeu pour une barre d'état cohérente.
   */
  static hudChip(g, font, x, y, w, label, value, accent, valueCol) {
    const a = accent || PixelUI.ROSE;
    PixelUI.panel(g, x, y, w, 17, g.color(250, 242, 212));
    g.push();
    g.noStroke();
    g.fill(a[0], a[1], a[2]);
    g.rect(x, y, 4, 17, 1, 0, 0, 1);
    g.pop();
    const labelW = label ? Math.round(PixelUI.measureText(g, label, 6.5)) + 4 : 0;
    if (label) PixelUI.txt(g, font, label, x + 8, y + 5, g.color(168, 106, 112), LEFT, 6.5);
    PixelUI.txt(g, font, value, x + 8 + labelW, y + 3, valueCol || g.color(92, 62, 76), LEFT, 8.5, w - 12 - labelW);
  }

  /** Pastille "+N tickets" avec l'icône de ticket du parc. */
  static ticketPill(g, font, cx, y, text) {
    const w = Math.round(PixelUI.measureText(g, text, 9) + 34);
    const x = Math.round(cx - w / 2);
    PixelUI.panel(g, x, y, w, 18, g.color(252, 236, 170));
    const t = (typeof game !== 'undefined' && game.assets) ? game.assets.getSprite('ticket') : null;
    if (t) g.image(t, x + 5, y + 1);
    PixelUI.txt(g, font, text, x + 24, y + 4, g.color(107, 75, 91), LEFT, 9);
  }

  /** Emplacements standard des deux boutons des cartes de résultats. */
  static RESULT_BTNS = [
    { x: 128, y: 190, w: 108, h: 22 },
    { x: 244, y: 190, w: 108, h: 22 }
  ];

  /**
   * Carte de résultat commune à tous les mini-jeux.
   * @param {Object} cfg { title, mood: 'win'|'lose'|'gold', stars (null ou 0..3), lines: string[],
   *                       tickets (null ou nombre), labels: [principal, secondaire], selIdx, mx, my }
   * Les boutons occupent PixelUI.RESULT_BTNS.
   */
  static drawResultCard(g, font, cfg) {
    PixelUI.dim(g, 120);
    const px = 96;
    const py = 50;
    const pw = 288;
    const ph = 172;
    PixelUI.panel(g, px, py, pw, ph, g.color(250, 242, 212));

    const moodCol = cfg.mood === 'gold' ? PixelUI.GOLD : (cfg.mood === 'win' ? PixelUI.SAGE : PixelUI.ROSE);
    PixelUI.ribbon(g, font, 240, py - 10, 210, cfg.title, moodCol, 10);

    // Contenu (étoiles, lignes, tickets) centré verticalement entre le ruban et les boutons
    const hasStars = cfg.stars !== null && cfg.stars !== undefined;
    const hasTickets = cfg.tickets !== null && cfg.tickets !== undefined;
    const lines = cfg.lines || [];
    const contentH = (hasStars ? 34 : 0) + lines.length * 15 + (hasTickets ? 26 : 0);
    const areaTop = py + 20;
    const areaBottom = PixelUI.RESULT_BTNS[0].y - 6;
    let y = Math.round(areaTop + Math.max(0, (areaBottom - areaTop - contentH) / 2));
    if (hasStars) {
      PixelUI.drawStarRow(g, 240, y, cfg.stars, 3, 3);
      y += 34;
    }
    for (const line of lines) {
      PixelUI.txt(g, font, line, 240, y, g.color(92, 62, 76), CENTER, 9, pw - 24);
      y += 15;
    }
    if (hasTickets) {
      PixelUI.ticketPill(g, font, 240, y + 6, '+' + cfg.tickets + ' tickets');
    }

    const labels = cfg.labels || ['Play Again', 'Back to Fair'];
    PixelUI.RESULT_BTNS.forEach((r, i) => {
      const sel = cfg.selIdx === i;
      PixelUI.drawButton(g, font, r, (sel ? '> ' : '') + labels[i], sel, i === 0 ? g.color(223, 240, 187) : null);
    });
  }

  /**
   * Carte d'introduction & règles d'un mini-jeu (ruban-titre, règles à puces, commandes,
   * comportements de steering utilisés, bouton de départ).
   * @param {Object} cfg { title, headerCol, rules: string[], controls, ai, btnRect, btnLabel, mx, my }
   */
  static drawRulesCard(g, font, cfg) {
    PixelUI.flushLayer(g);
    const px = 50;
    const py = 30;
    const pw = 380;
    const ph = 210;
    const head = cfg.headerCol ? [red(cfg.headerCol), green(cfg.headerCol), blue(cfg.headerCol)] : PixelUI.ROSE;

    g.push();
    PixelUI.dim(g, 140);
    PixelUI.panel(g, px, py, pw, ph, g.color(250, 242, 212));
    PixelUI.ribbon(g, font, 240, py - 9, 280, cfg.title, head, 10.5);

    // Règles avec puces losange colorées
    const rules = cfg.rules || [];
    for (let i = 0; i < rules.length; i++) {
      const ry = py + 26 + i * 20;
      g.noStroke();
      g.fill(107, 75, 91);
      g.quad(px + 20, ry + 2, px + 25, ry + 7, px + 20, ry + 12, px + 15, ry + 7);
      g.fill(head[0], head[1], head[2]);
      g.quad(px + 20, ry + 4, px + 23, ry + 7, px + 20, ry + 10, px + 17, ry + 7);
      PixelUI.txt(g, font, rules[i], px + 31, ry + 1, g.color(92, 62, 76), LEFT, 8.5, pw - 46);
    }

    // Commandes
    if (cfg.controls) {
      PixelUI.panel(g, px + 12, py + 112, pw - 24, 18, g.color(223, 240, 187));
      PixelUI.txt(g, font, cfg.controls, px + pw / 2, py + 116, g.color(62, 98, 72), CENTER, 8, pw - 36);
    }

    // Comportements de steering / IA utilisés (lien direct avec le cours)
    if (cfg.ai) {
      PixelUI.panel(g, px + 12, py + 136, pw - 24, 18, g.color(232, 226, 246));
      PixelUI.txt(g, font, 'AI: ' + cfg.ai, px + pw / 2, py + 140, g.color(96, 76, 140), CENTER, 7.5, pw - 36);
    }

    const br = cfg.btnRect || { x: 180, y: 206, w: 120, h: 24 };
    PixelUI.drawButton(
      g,
      font,
      br,
      cfg.btnLabel || 'PLAY! (Space)',
      PixelUI.pointInRect(cfg.mx, cfg.my, br) || Math.floor(frameCount / 30) % 2 === 0,
      g.color(223, 240, 187),
      g.color(202, 234, 162)
    );
    g.pop();
  }

  static pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }
}
