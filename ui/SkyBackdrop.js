/**
 * Cycle naturel Jour -> Après-midi doré -> Nuit étoilée -> Aube pour Moo's Funfair !
 * - Transition continue, fluide et automatique (sans coupure) entre les phases du ciel :
 *   0.00..0.34 : Jour ensoleillé (ciel bleu pastel, soleil haut, oiseaux, feuilles)
 *   0.34..0.58 : Après-midi doré & Coucher de soleil (fondu doux vers sunset, halo ambre)
 *   0.58..0.88 : Nuit étoilée cozy (ciel indigo, lune lumineuse, étoiles scintillantes, lucioles)
 *   0.88..1.00 : Aube rosée (retour progressif vers le matin)
 * - Touche [T] dans le Hub : avance instantanément vers la phase suivante (Day -> Afternoon -> Night)
 *   tout en laissant le cycle continuer naturellement.
 */
class SkyBackdrop {
  static BIRDS = [
    { x: 64,  y: 22, speed: 0.14, phase: 0.0, size: 2 },
    { x: 74,  y: 26, speed: 0.14, phase: 0.7, size: 1 },
    { x: 245, y: 17, speed: 0.17, phase: 4.5, size: 2 },
    { x: 256, y: 21, speed: 0.17, phase: 5.1, size: 1 },
    { x: 382, y: 34, speed: 0.19, phase: 1.7, size: 2 },
    { x: 393, y: 30, speed: 0.19, phase: 2.3, size: 1 },
    { x: 416, y: 26, speed: 0.12, phase: 3.1, size: 2 }
  ];

  static MOTES = [
    { x: 32,  y: 18, vx: 0.12, vy: 0.04, phase: 0.3, leaf: false },
    { x: 112, y: 42, vx: 0.18, vy: 0.08, phase: 1.4, leaf: true  },
    { x: 188, y: 26, vx: 0.10, vy: 0.03, phase: 2.2, leaf: false },
    { x: 264, y: 52, vx: 0.16, vy: 0.07, phase: 3.1, leaf: true  },
    { x: 338, y: 30, vx: 0.11, vy: 0.04, phase: 4.0, leaf: false },
    { x: 412, y: 48, vx: 0.15, vy: 0.06, phase: 5.2, leaf: true  },
    { x: 468, y: 22, vx: 0.13, vy: 0.03, phase: 0.9, leaf: false },
    { x: 78,  y: 66, vx: 0.14, vy: 0.05, phase: 2.7, leaf: false }
  ];

  // Étoiles fixes pour la nuit étoilée
  static STARS = [
    { x: 24,  y: 12, ph: 0.2, big: true  }, { x: 68,  y: 26, ph: 1.4, big: false },
    { x: 108, y: 10, ph: 2.7, big: false }, { x: 146, y: 34, ph: 0.8, big: true  },
    { x: 188, y: 16, ph: 3.5, big: false }, { x: 226, y: 8,  ph: 4.1, big: true  },
    { x: 268, y: 28, ph: 1.9, big: false }, { x: 306, y: 14, ph: 5.0, big: false },
    { x: 342, y: 36, ph: 2.3, big: true  }, { x: 382, y: 12, ph: 0.6, big: false },
    { x: 422, y: 24, ph: 3.9, big: true  }, { x: 458, y: 15, ph: 1.1, big: false },
    { x: 48,  y: 44, ph: 4.7, big: false }, { x: 172, y: 48, ph: 2.1, big: false },
    { x: 292, y: 46, ph: 0.4, big: false }, { x: 404, y: 48, ph: 3.2, big: false }
  ];

  // Horloge continue du cycle jour -> après-midi -> nuit -> aube (0..1, ~150s par cycle complet)
  static _cyclePos = 0.08; // Démarre par un beau matin ensoleillé
  static _lastFrame = -1;
  static CYCLE_SECONDS = 150;

  /** Avance l'horloge naturelle une seule fois par frame. */
  static _tickCycle() {
    const fc = typeof frameCount === 'number' ? frameCount : 0;
    if (fc === SkyBackdrop._lastFrame) return;
    SkyBackdrop._lastFrame = fc;
    const dt = Math.min(0.05, (typeof deltaTime === 'number' ? deltaTime : 16.6) / 1000);
    SkyBackdrop._cyclePos = (SkyBackdrop._cyclePos + dt / SkyBackdrop.CYCLE_SECONDS) % 1;
  }

  /** Permet de sauter manuellement à la phase suivante (touche [T]) tout en continuant le cycle. */
  static skipToNextPhase() {
    const p = SkyBackdrop._cyclePos;
    if (p < 0.36) {
      SkyBackdrop._cyclePos = 0.46; // Après-midi doré / Coucher de soleil
      return 'Golden Afternoon';
    } else if (p < 0.62) {
      SkyBackdrop._cyclePos = 0.72; // Nuit étoilée
      return 'Starry Night';
    } else {
      SkyBackdrop._cyclePos = 0.08; // Jour ensoleillé
      return 'Sunny Day';
    }
  }

  /**
   * Calcule les poids continus (0..1) de chaque ambiance :
   * - afternoon (0..1) : chaleur dorée / coucher de soleil (pic vers 0.48 et aube 0.94)
   * - night (0..1)     : nuit étoilée indigo + lune + lucioles (pic 0.66..0.84)
   * - lantern (0..1)   : intensité d'allumage des lanternes, guirlandes et lucioles
   */
  static getWeights(mood = 'auto') {
    SkyBackdrop._tickCycle();
    if (mood === 'sunset') {
      return { afternoon: 1, night: 0, lantern: 1, pos: 0.48 };
    }
    const p = SkyBackdrop._cyclePos;
    const smoothstep = (a, b, x) => {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };

    // Après-midi / coucher de soleil : monte 0.28..0.46, redescend 0.54..0.68 ; petite aube 0.86..0.98
    const duskIn = smoothstep(0.28, 0.46, p);
    const duskOut = 1 - smoothstep(0.56, 0.68, p);
    const dawnIn = smoothstep(0.84, 0.93, p);
    const dawnOut = 1 - smoothstep(0.93, 1.0, p);
    const afternoon = Math.max(duskIn * duskOut, dawnIn * dawnOut * 0.85);

    // Nuit : monte 0.54..0.66, reste pleine 0.66..0.84, redescend 0.84..0.94
    const night = smoothstep(0.54, 0.66, p) * (1 - smoothstep(0.84, 0.94, p));

    // Lanternes & guirlandes s'allument progressivement dès la fin d'après-midi et brillent toute la nuit
    const lantern = Math.min(1, afternoon * 0.85 + night);
    return { afternoon, night, lantern, pos: p };
  }

  /** Retourne le facteur global d'allumage des lanternes/lumières (0 = plein jour, 1 = soir/nuit). */
  static getBlend(mood = 'auto') {
    return SkyBackdrop.getWeights(mood).lantern;
  }

  /** Dessine le ciel parallaxe complet avec transitions continues Jour -> Après-midi -> Nuit ! */
  static draw(g, assets, mood = 'auto', vw = 480, camX = 0, oy = 0) {
    if (!assets) return;
    const w = SkyBackdrop.getWeights(mood);
    const t = frameCount;
    const ctx = g.drawingContext;

    // Choix de la couche de base + fondu fluide vers sunset (sans jamais de coupure !)
    const sunsetAlpha = Math.max(w.afternoon, w.night * 0.7);
    const drawTiled = (img, y, scrollX, alpha = 1) => {
      if (!img || alpha <= 0.01) return;
      if (ctx) ctx.globalAlpha = alpha;
      const iw = img.width;
      const startX = -((scrollX % iw) + iw) % iw;
      for (let x = startX; x < vw; x += iw) {
        g.image(img, Math.round(x), Math.round(y));
      }
      if (ctx) ctx.globalAlpha = 1;
    };

    const dayBg        = assets.getImage('sky/day_bg.png');
    const daySun       = assets.getImage('sky/day_sun.png');
    const dayCloudFar  = assets.getImage('sky/day_cloud_far.png');
    const dayCloudNear = assets.getImage('sky/day_cloud_near.png');
    const dayRocks     = assets.getImage('sky/day_rocks.png');
    const dayHaze      = assets.getImage('sky/day_haze.png');
    const dayTrees     = assets.getImage('sky/day_treeline.png');

    const sunBg        = assets.getImage('sky/sunset_bg.png');
    const sunSun       = assets.getImage('sky/sunset_sun.png');
    const sunCloudFar  = assets.getImage('sky/sunset_cloud_far.png');
    const sunCloudNear = assets.getImage('sky/sunset_cloud_near.png');
    const sunRocks     = assets.getImage('sky/sunset_rocks.png');
    const sunHaze      = assets.getImage('sky/sunset_haze.png');
    const sunTrees     = assets.getImage('sky/sunset_treeline.png');

    g.push();
    g.noStroke();

    // 1. Fond dégradé du ciel (Jour -> fondu progressif Coucher de soleil -> Nuit indigo étoilée)
    if (dayBg) g.image(dayBg, 0, oy, vw, dayBg.height);
    else g.background(178, 224, 248);

    if (sunBg && sunsetAlpha > 0.01) {
      if (ctx) ctx.globalAlpha = sunsetAlpha;
      g.image(sunBg, 0, oy, vw, sunBg.height);
      if (ctx) ctx.globalAlpha = 1;
    }

    // Voile de ciel nocturne indigo profond + dégradé violet doux vers l'horizon
    if (w.night > 0.01) {
      g.fill(26, 28, 66, Math.round(w.night * 228));
      g.rect(0, oy, vw, 44);
      g.fill(40, 38, 86, Math.round(w.night * 218));
      g.rect(0, oy + 44, vw, 30);
      g.fill(58, 48, 98, Math.round(w.night * 200));
      g.rect(0, oy + 74, vw, 26);

      // Étoiles scintillantes dans le ciel nocturne !
      const wrapW = Math.max(vw, 480);
      for (const st of SkyBackdrop.STARS) {
        const sx = Math.round(((st.x - camX * 0.04) % wrapW + wrapW) % wrapW);
        const sy = oy + st.y;
        const tw = 0.5 + 0.5 * Math.sin(t * 0.08 + st.ph);
        const a = Math.round(w.night * (110 + tw * 145));
        g.fill(255, 250, 218, a);
        g.rect(sx, sy, 1, 1);
        if (st.big && tw > 0.55) {
          g.fill(224, 236, 255, Math.round(a * 0.7));
          g.rect(sx - 1, sy, 3, 1);
          g.rect(sx, sy - 1, 1, 3);
        }
      }

      // Croissant de lune pastel lumineux qui décrit un arc doux d'est en ouest pendant la nuit
      const moonShift = (w.pos - 0.56 + 1) % 1;
      const moonT = Math.max(0, Math.min(1, moonShift / 0.36));
      const moonElev = Math.sin(moonT * Math.PI);
      const moonX = Math.round((vw - 480) / 2 + 76 + moonT * 328 - camX * 0.05);
      const moonY = Math.round(oy + 76 - moonElev * 56);
      const moonAlpha = w.night * Math.min(1, moonElev * 2.2);
      if (moonAlpha > 0.02) {
        g.fill(214, 228, 255, Math.round(moonAlpha * 34));
        g.circle(moonX, moonY, 44);
        g.fill(236, 244, 255, Math.round(moonAlpha * 52));
        g.circle(moonX, moonY, 26);
        g.fill(255, 250, 220, Math.round(moonAlpha * 245));
        g.circle(moonX, moonY, 15);
        g.fill(32, 34, 74, Math.round(moonAlpha * 245));
        g.circle(moonX + 4, moonY - 2, 13);
      }
    }

    // 2. Soleil dynamique : se lève à l'aube (gauche), culmine à midi, puis descend et se couche derrière les collines (droite) !
    const sunShift = (w.pos - 0.88 + 1) % 1;
    const sunSpan = 0.72; // Visible de p=0.88 (aube) jusqu'à p=0.60 (fin du coucher)
    const pulse = Math.sin(t * 0.04) * 2.5;
    if (sunShift <= sunSpan) {
      const sunT = sunShift / sunSpan; // 0 = lever, 0.5 = zénith, 1 = coucher
      const elev = Math.sin(sunT * Math.PI); // 0 à l'horizon -> 1 au zénith
      const sunX = Math.round((vw - 480) / 2 + 44 + sunT * 392 - camX * 0.06);
      const sunY = Math.round(oy + 84 - elev * 68);
      // Apparition/disparition douce juste au ras de l'horizon
      const horizonFade = Math.min(1, elev * 3.2);
      const sunVis = horizonFade * Math.max(0, 1 - w.night * 1.25);

      if (sunVis > 0.02) {
        // Couleur chaude ambre/corail près de l'horizon, jaune crème lumineux haut dans le ciel
        const warmth = Math.max(sunsetAlpha, 1 - Math.min(1, elev * 1.55));
        const haloR = Math.round(lerp(255, 255, warmth));
        const haloG = Math.round(lerp(248, 174, warmth));
        const haloB = Math.round(lerp(196, 118, warmth));

        const midR  = Math.round(lerp(255, 255, warmth));
        const midG  = Math.round(lerp(242, 206, warmth));
        const midB  = Math.round(lerp(164, 132, warmth));

        const coreR = 255;
        const coreG = Math.round(lerp(252, 232, warmth));
        const coreB = Math.round(lerp(220, 178, warmth));

        // Grand halo atmosphérique doux (plus ample au coucher/lever)
        const haloSize = lerp(52, 76, warmth) + pulse;
        g.fill(haloR, haloG, haloB, Math.round(30 * sunVis));
        g.circle(sunX, sunY, haloSize);

        // Couronne lumineuse intermédiaire
        g.fill(midR, midG, midB, Math.round(62 * sunVis));
        g.circle(sunX, sunY, lerp(28, 38, warmth) + pulse * 0.5);

        // Disque solaire principal + cœur éclatant
        const discSize = lerp(16, 20, warmth);
        g.fill(midR, midG, midB, Math.round(235 * sunVis));
        g.circle(sunX, sunY, discSize);
        g.fill(coreR, coreG, coreB, Math.round(255 * sunVis));
        g.circle(sunX, sunY, discSize - 4);
      }
    }

    // 3. Nuages lointains + proches en défilement continu (atténués doucement la nuit)
    const cloudNightDim = 1 - w.night * 0.45;
    drawTiled(dayCloudFar,  oy, t * 0.07 + camX * 0.11, (1 - sunsetAlpha) * cloudNightDim);
    drawTiled(sunCloudFar,  oy, t * 0.07 + camX * 0.11, sunsetAlpha * cloudNightDim);
    drawTiled(dayCloudNear, oy, t * 0.16 + camX * 0.21, (1 - sunsetAlpha) * cloudNightDim);
    drawTiled(sunCloudNear, oy, t * 0.16 + camX * 0.21, sunsetAlpha * cloudNightDim);

    // 4. Petites nuées d'oiseaux (se reposent à la nuit tombée)
    const birdVis = Math.max(0, 1 - w.night * 1.4);
    if (birdVis > 0.05) {
      const birdAlpha = Math.round(birdVis * 255);
      if (sunsetAlpha > 0.5) g.stroke(138, 68, 102, birdAlpha);
      else g.stroke(107, 75, 91, birdAlpha);
      g.strokeWeight(1);
      g.noFill();
      const wrapW = Math.max(vw + 48, 528);
      for (const b of SkyBackdrop.BIRDS) {
        const bx = Math.round(((b.x + t * b.speed - camX * 0.15) % wrapW + wrapW) % wrapW - 24);
        const by = oy + b.y + Math.round(Math.sin(t * 0.06 + b.phase) * 1.6);
        const wing = Math.sin(t * 0.22 + b.phase) > 0 ? -1 : 1;
        g.point(bx, by);
        g.point(bx - 1, by + wing);
        g.point(bx + 1, by + wing);
        if (b.size >= 2) {
          g.point(bx - 2, by + wing);
          g.point(bx + 2, by + wing);
        }
      }
    }

    // 5. Silhouettes rocheuses + brume + ligne d'arbres à l'horizon
    const horizonLayerY = oy - 22;
    drawTiled(dayRocks, horizonLayerY, camX * 0.25, 1 - sunsetAlpha);
    drawTiled(sunRocks, horizonLayerY, camX * 0.25, sunsetAlpha);
    drawTiled(dayHaze,  horizonLayerY, camX * 0.30, (1 - sunsetAlpha) * (1 - w.night * 0.5));
    drawTiled(sunHaze,  horizonLayerY, camX * 0.30, sunsetAlpha * (1 - w.night * 0.5));
    drawTiled(dayTrees, horizonLayerY, camX * 0.45, 1 - sunsetAlpha);
    drawTiled(sunTrees, horizonLayerY, camX * 0.45, sunsetAlpha);

    // Teinte nocturne douce sur la ligne d'arbres à l'horizon
    if (w.night > 0.02) {
      g.noStroke();
      g.fill(26, 28, 64, Math.round(w.night * 125));
      g.rect(0, oy + 52, vw, 46);
    }

    // 6. Particules atmosphériques & petites feuilles flottantes
    g.noStroke();
    const wrapW = Math.max(vw + 48, 528);
    for (const p of SkyBackdrop.MOTES) {
      const px = Math.round(((p.x + t * p.vx - camX * 0.35) % wrapW + wrapW) % wrapW - 16);
      const py = Math.round(oy + ((p.y + t * p.vy + Math.sin(t * 0.05 + p.phase) * 4) % 86));
      if (p.leaf && w.night < 0.6) {
        if (sunsetAlpha > 0.5) g.fill(246, 174, 128, 170);
        else g.fill(178, 224, 146, 175);
        g.rect(px, py, 2, 1);
        g.rect(px + 1, py + 1, 1, 1);
      } else {
        const a = Math.round(90 + Math.sin(t * 0.09 + p.phase) * 65);
        if (w.night > 0.3) g.fill(255, 246, 172, a);
        else g.fill(255, 254, 236, a);
        g.rect(px, py, 1, 1);
      }
    }

    g.pop();
  }

  /** Douce transition entre la ligne d'arbres (y=94) et la prairie (3 bandes rapides, 0 boucle 1x1 !). */
  static drawHorizonBlend(g, mood, x0, x1, yTop = 94) {
    const w = SkyBackdrop.getWeights(mood);
    const span = x1 - x0;
    g.push();
    g.noStroke();
    const r = Math.round(lerp(lerp(86, 116, w.afternoon), 36, w.night));
    const gr = Math.round(lerp(lerp(128, 68, w.afternoon), 34, w.night));
    const b = Math.round(lerp(lerp(88, 86, w.afternoon), 72, w.night));
    const a1 = Math.round(lerp(70, 125, w.lantern));
    g.fill(r, gr, b, a1);
    g.rect(x0, yTop, span, 5);
    g.fill(r, gr, b, Math.round(a1 * 0.55));
    g.rect(x0, yTop + 5, span, 2);
    g.fill(r, gr, b, Math.round(a1 * 0.28));
    g.rect(x0, yTop + 7, span, 2);
    g.pop();
  }

  /**
   * Éclairage global naturel :
   * - Après-midi doré : lueur pêche-ambre chaleureuse + ombre douce
   * - Nuit étoilée    : ambiance bleu-indigo cozy (laisse briller lanternes & guirlandes) + nuée de lucioles dorées !
   */
  static drawMoodGlaze(g, mood, vw, vh) {
    const w = SkyBackdrop.getWeights(mood);
    if (w.afternoon <= 0.015 && w.night <= 0.015) return;
    g.push();
    g.noStroke();

    // 1. Lueur dorée d'après-midi / coucher de soleil
    if (w.afternoon > 0.015) {
      const a = w.afternoon;
      g.fill(255, 198, 128, Math.round(46 * a));
      g.rect(0, 84, vw, 40);
      g.fill(242, 136, 108, Math.round(44 * a));
      g.rect(0, 0, vw, vh);
      g.fill(98, 46, 88, Math.round(38 * a));
      g.rect(0, 174, vw, vh - 174);
    }

    // 2. Voile nocturne bleu-indigo cozy (équilibré pour laisser briller toutes les lumières de fête !)
    if (w.night > 0.015) {
      const n = w.night;
      g.fill(26, 32, 78, Math.round(68 * n));
      g.rect(0, 0, vw, vh);
      g.fill(20, 24, 62, Math.round(22 * n));
      g.rect(0, 178, vw, vh - 178);
    }

    // 3. Lucioles dorées dérivant doucement dès la fin d'après-midi et surtout la nuit !
    const fireflyStrength = Math.min(1, w.afternoon * 0.7 + w.night * 1.15);
    const count = w.night > 0.35 ? 20 : 12;
    const t = frameCount;
    for (let i = 0; i < count; i++) {
      const gx = Math.round(((i * 73 + t * (0.14 + (i % 3) * 0.05)) % (vw + 20)) - 10);
      const gy = Math.round(98 + ((i * 39) % Math.max(40, vh - 110)) + Math.sin(t * 0.05 + i) * 4);
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.09 + i * 1.7);
      const a = Math.round((70 + pulse * 175) * fireflyStrength);
      if (w.night > 0.25) {
        g.fill(255, 240, 152, Math.round(a * 0.28));
        g.circle(gx + 1, gy + 1, 7);
      }
      g.fill(255, 244, 172, a);
      g.rect(gx, gy, 2, 2);
    }
    g.pop();
  }
}
