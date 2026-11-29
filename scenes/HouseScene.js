/**
 * Scène secrète débloquée en poussant la sortie sud de la fête foraine pendant 14 secondes
 * puis en tapant le code secret "140105" : la Maison et la Chambre cozy de Moo (Mouna) !
 * - Deux zones reliées :
 *   1) 'EXTERIOR' : petit jardin fleuri, boîte aux lettres "MOO'S HOUSE", cottage pastel
 *      et chemin de retour vers la fête foraine au sud.
 *   2) 'ROOM'     : chambre personnelle chaleureuse avec lit à baldaquin, bureau gaming/dev
 *      (Nintendo Switch & écran de code), étagère à peluches (Pompompurin, lapins),
 *      boîte à musique "14•01•05" (+25 tickets secrets !) et miroir-garde-robe.
 */
class HouseScene extends Scene {
  constructor(game) {
    super(game);
    this.area = 'EXTERIOR'; // 'EXTERIOR' | 'ROOM'
    this.moo = null;
    this.solids = [];
    this.triggers = [];
    this.promptTrigger = null;
    this.fx = [];
    this.toast = '';
    this.toastUntil = 0;
    this.claimedSecretGift = false;
  }

  init(data = {}) {
    this.fx = [];
    this.toast = '';
    this.toastUntil = 0;
    this.claimedSecretGift = Boolean(this.game.save && this.game.save.data && this.game.save.data.secretRoomGift);
    this.enterArea(data && data.area === 'ROOM' ? 'ROOM' : 'EXTERIOR', 'from_fair');
    if (this.game.sound) this.game.sound.playMusic('hub');
    this.showToast("✨ Secret unlocked: Welcome to Moo's House! ✨", 3200);
  }

  showToast(msg, ms = 2500) {
    this.toast = msg;
    this.toastUntil = millis() + ms;
  }

  enterArea(area, from = 'door') {
    this.area = area;
    this.promptTrigger = null;
    this.fx = [];

    if (area === 'EXTERIOR') {
      const sx = 240;
      const sy = from === 'room' ? 168 : 236;
      this.moo = new Moo(sx, sy, this.game.assets);
      this.moo.dir = from === 'room' ? 0 : 3;
      this.walkBounds = [40, 148, 440, 266];
      // Collisions du cottage et des barrières
      this.solids = [
        [152, 86, 176, 70], // Corps du cottage
        [124, 152, 18, 16], // Boîte aux lettres
        [334, 156, 22, 14]  // Banc de jardin
      ];
      this.triggers = [
        { id: 'enter_room', title: "Enter Moo's Bedroom", rect: [222, 148, 36, 24], stand: [240, 166] },
        { id: 'mailbox',    title: 'Mailbox',             rect: [116, 154, 34, 24], stand: [134, 174] },
        { id: 'back_fair',  title: 'Return to Funfair',   rect: [212, 246, 56, 22], stand: [240, 256] }
      ];
    } else {
      this.moo = new Moo(240, 218, this.game.assets);
      this.moo.dir = 3;
      this.walkBounds = [94, 114, 386, 238];
      // Meubles solides dans la chambre
      this.solids = [
        [94,  96,  72, 54],  // Lit pastel à baldaquin (gauche)
        [176, 94,  28, 26],  // Table de chevet + boîte à musique 14•01•05
        [296, 94,  88, 36],  // Bureau gaming / Switch / PC (droite)
        [356, 154, 32, 46]   // Commode & miroir
      ];
      this.triggers = [
        { id: 'bed',      title: 'Cozy Canopy Bed',  rect: [94,  138, 76, 24], stand: [132, 158] },
        { id: 'musicbox', title: '14•01•05 Keepsake',rect: [172, 114, 36, 22], stand: [190, 130] },
        { id: 'desk',     title: 'Switch & Dev Desk',rect: [292, 122, 92, 24], stand: [338, 140] },
        { id: 'plushies', title: 'Plushie Shelf',    rect: [214, 108, 68, 22], stand: [248, 124] },
        { id: 'mirror',   title: 'Outfit Mirror',    rect: [338, 156, 30, 44], stand: [346, 178] },
        { id: 'exit_room',title: 'Go Outside',       rect: [216, 222, 48, 20], stand: [240, 232] }
      ];
    }
  }

  interact(id) {
    if (id === 'enter_room') {
      this.game.sound.playSfx('ui_click', 0.7);
      this.enterArea('ROOM', 'door');
    } else if (id === 'exit_room') {
      this.game.sound.playSfx('ui_click', 0.7);
      this.enterArea('EXTERIOR', 'room');
    } else if (id === 'back_fair') {
      this.game.sound.playSfx('ui_click', 0.7);
      this.game.scenes.switchTo('hub', { fromHouse: true });
    } else if (id === 'mailbox') {
      this.game.sound.playSfx('success_bell', 0.65);
      this.showToast("Mailbox: \"Moo's House — 140105 Secret Lane\"", 2600);
    } else if (id === 'bed') {
      this.game.sound.playSfx('squeak_1', 0.6);
      for (let i = 0; i < 8; i++) this.fx.push(new SparkleFX(130 + random(-18, 18), 124 + random(-8, 8), 'sparkle'));
      this.showToast('So soft and warm... Bunny pillows everywhere!', 2400);
    } else if (id === 'desk') {
      this.game.sound.playSfx('ui_click', 0.75);
      for (let i = 0; i < 6; i++) this.fx.push(new SparkleFX(340 + random(-14, 14), 108 + random(-6, 6), 'sparkle'));
      this.showToast("Moo's Switch & Coding Desk: Steering Behaviors at 60 FPS!", 2600);
    } else if (id === 'plushies') {
      this.game.sound.playSfx('squeak_2', 0.65);
      this.showToast('Pompompurin, Pikachu, and Funfair bunny plushies!', 2400);
    } else if (id === 'mirror') {
      this.game.sound.playSfx('success_bell', 0.6);
      const outf = this.game.save && this.game.save.data.equippedOutfit;
      const hat = outf && outf.hat ? outf.hat : 'classic bunny ears';
      this.showToast('Looking super cute today, Moo! (' + hat + ')', 2400);
    } else if (id === 'musicbox') {
      this.game.sound.playSfx('success_bell', 0.9);
      for (let i = 0; i < 16; i++) this.fx.push(new SparkleFX(190 + random(-14, 14), 108 + random(-8, 8), 'confetti'));
      if (!this.claimedSecretGift && this.game.save) {
        this.claimedSecretGift = true;
        this.game.save.data.secretRoomGift = true;
        this.game.save.addTickets(25);
        this.game.save.save();
        this.showToast('14•01•05 Music Box! Secret gift: +25 Tickets!', 3200);
      } else {
        this.showToast('14•01•05 — A cozy lullaby plays softly... ♪', 2600);
      }
    }
  }

  update() {
    if (this.moo) {
      this.moo.step(this.solids, this.walkBounds);
      // Transition automatique si Moo marche tout au sud du jardin (retour au Hub)
      if (this.area === 'EXTERIOR' && this.moo.pos.y >= 260 && this.moo.pos.x > 210 && this.moo.pos.x < 270) {
        this.interact('back_fair');
        return;
      }
      // Transition automatique si Moo franchit la porte de la maison
      if (this.area === 'EXTERIOR' && this.moo.pos.y <= 156 && this.moo.pos.x > 226 && this.moo.pos.x < 254) {
        this.interact('enter_room');
        return;
      }
      // Sortie automatique par la porte sud de la chambre
      if (this.area === 'ROOM' && this.moo.pos.y >= 235 && this.moo.pos.x > 220 && this.moo.pos.x < 260) {
        this.interact('exit_room');
        return;
      }
    }

    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].update();
      if (this.fx[i].isDead) this.fx.splice(i, 1);
    }

    this.promptTrigger = this.triggers.find(({ rect: [x, y, w, h] }) =>
      this.moo.pos.x >= x && this.moo.pos.x <= x + w &&
      this.moo.pos.y >= y && this.moo.pos.y <= y + h
    ) || null;
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;

    if (this.area === 'EXTERIOR') this.drawExterior(g, assets, font);
    else this.drawBedroom(g, assets, font);

    if (this.moo) {
      this.moo.show(g, this.game.save ? this.game.save.data.equippedOutfit : null);
    }

    for (const fx of this.fx) fx.show(g, assets);

    // Bulle d'interaction
    if (this.promptTrigger) {
      PixelUI.drawTag(
        g, font,
        this.promptTrigger.title + ' (Space)',
        this.moo.pos.x,
        this.moo.pos.y - 38 + Math.sin(frameCount * 0.12) * 1.4
      );
    }

    // Badge discret en haut à gauche
    PixelUI.panel(g, 8, 6, 134, 16, g.color(250, 242, 212));
    PixelUI.txt(g, font, this.area === 'EXTERIOR' ? "MOO'S HOUSE (SECRET)" : "MOO'S BEDROOM", 75, 10, g.color(142, 78, 104), CENTER, 7);

    if (millis() < this.toastUntil && this.toast) {
      const w = Math.min(440, Math.round(PixelUI.measureText(g, this.toast, 8.5) + 18));
      PixelUI.panel(g, 240 - Math.round(w / 2), 246, w, 18, g.color(250, 242, 212));
      PixelUI.txt(g, font, this.toast, 240, 250, g.color(92, 62, 78), CENTER, 8, w - 10);
    }
  }

  /** Jardin secret & Cottage pastel de Moo (avec ciel dynamique Jour/Après-midi/Nuit). */
  drawExterior(g, assets, font) {
    const t = frameCount;
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.draw(g, assets, 'auto', 480, 0, 0);
    } else {
      g.background(168, 218, 248);
    }

    g.push();
    g.noStroke();
    // Pelouse douce + fleurs sauvages
    g.fill(152, 202, 104);
    g.rect(0, 94, 480, 178);
    g.fill(140, 190, 94);
    g.ellipse(80, 180, 120, 48);
    g.ellipse(400, 190, 130, 52);

    // Chemin de sable reliant la fête foraine (sud) à la porte du cottage
    g.fill(198, 168, 130);
    g.rect(214, 152, 52, 120, 4);
    g.fill(238, 220, 184);
    g.rect(218, 152, 44, 120, 3);

    // Barrière bois encadrant le jardin
    for (let fx = 28; fx < 452; fx += 24) {
      if (fx > 196 && fx < 268) continue;
      g.fill(107, 75, 91); g.rect(fx, 232, 6, 16, 1); g.rect(fx - 4, 236, 26, 4);
      g.fill(214, 172, 132); g.rect(fx + 1, 233, 4, 14); g.rect(fx - 3, 237, 24, 2);
    }

    // Cottage pastel rose & crème de Moo !
    const hx = 152, hy = 58, hw = 176, hh = 98;
    // Ombre au sol
    g.fill(82, 64, 78, 55);
    g.ellipse(240, hy + hh + 2, hw + 18, 18);
    // Murs crème
    g.fill(107, 75, 91); g.rect(hx - 2, hy + 34, hw + 4, hh - 32, 3);
    g.fill(252, 242, 218); g.rect(hx, hy + 36, hw, hh - 36, 2);
    g.fill(238, 222, 194); g.rect(hx, hy + hh - 10, hw, 10);
    // Cheminée + petite fumée douce
    g.fill(107, 75, 91); g.rect(hx + 132, hy + 2, 18, 28, 1);
    g.fill(214, 146, 154); g.rect(hx + 134, hy + 4, 14, 24);
    const smY = (t * 0.35) % 24;
    g.fill(255, 250, 244, Math.round(160 - smY * 6));
    g.circle(hx + 141 + Math.sin(t * 0.05) * 3, hy - 4 - smY, 8 + smY * 0.2);

    // Toit rose pastel tuilé
    g.fill(107, 75, 91); g.triangle(hx - 14, hy + 42, 240, hy - 8, hx + hw + 14, hy + 42);
    g.fill(236, 148, 176); g.triangle(hx - 10, hy + 40, 240, hy - 4, hx + hw + 10, hy + 40);
    g.fill(248, 182, 204); g.triangle(hx - 2, hy + 40, 240, hy + 2, hx + hw + 2, hy + 40);
    // Petite lucarne ronde dorée au pignon
    g.fill(107, 75, 91); g.circle(240, hy + 20, 16);
    g.fill(255, 236, 156); g.circle(240, hy + 20, 12);

    // 2 grandes fenêtres chaleureuses avec jardinières fleuries
    for (const wx of [hx + 18, hx + hw - 48]) {
      g.fill(107, 75, 91); g.rect(wx - 1, hy + 52, 32, 26, 2);
      g.fill(255, 236, 162); g.rect(wx, hy + 53, 30, 24, 1);
      g.fill(107, 75, 91); g.rect(wx + 14, hy + 53, 2, 24); g.rect(wx, hy + 64, 30, 2);
      // Jardinière fleurie sous la fenêtre
      g.fill(168, 116, 84); g.rect(wx - 2, hy + 78, 34, 6, 1);
      g.fill(116, 178, 96); g.rect(wx - 1, hy + 76, 32, 3);
      g.fill(248, 156, 192); g.rect(wx + 3, hy + 75, 3, 3); g.rect(wx + 22, hy + 75, 3, 3);
      g.fill(255, 234, 120); g.rect(wx + 13, hy + 75, 3, 3);
    }

    // Porte d'entrée en bois arquée + paillasson cœur
    g.fill(107, 75, 91); g.rect(225, hy + 56, 30, 42, 6, 6, 0, 0);
    g.fill(198, 144, 104); g.rect(227, hy + 58, 26, 38, 5, 5, 0, 0);
    g.fill(252, 224, 118); g.circle(248, hy + 78, 4);
    g.fill(244, 158, 186); g.rect(224, hy + 98, 32, 8, 2);

    // Boîte aux lettres "MOO" à gauche + petit banc à droite
    g.fill(107, 75, 91); g.rect(130, 152, 4, 16); g.rect(124, 144, 16, 10, 3);
    g.fill(248, 162, 194); g.rect(125, 145, 14, 8, 2);
    g.fill(252, 224, 118); g.rect(136, 142, 2, 6);

    g.fill(107, 75, 91); g.rect(334, 156, 26, 12, 2);
    g.fill(198, 150, 108); g.rect(335, 157, 24, 10, 1);

    // Arbres & fleurs décoratifs
    const treeR = assets.getSprite('tree_round');
    const treeA = assets.getSprite('tree_apple');
    if (treeR) { g.image(treeR, 44, 96); g.image(treeR, 404, 100); }
    if (treeA) { g.image(treeA, 82, 112); g.image(treeA, 362, 110); }
    const flP = assets.getSprite('flower_pink');
    const flY = assets.getSprite('flower_yellow');
    if (flP) { g.image(flP, 76, 192); g.image(flP, 182, 196); g.image(flP, 304, 206); g.image(flP, 396, 188); }
    if (flY) { g.image(flY, 104, 212); g.image(flY, 286, 182); g.image(flY, 372, 214); }
    g.pop();

    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.drawMoodGlaze(g, 'auto', 480, 272);
    }
  }

  /** Chambre personnelle cozy de Moo (lit à baldaquin, bureau Switch/dev, peluches, boîte 14•01•05 !). */
  drawBedroom(g, assets, font) {
    const t = frameCount;
    g.push();
    g.noStroke();

    // Fond chaleureux autour de la pièce
    g.background(58, 42, 62);

    // Cadre de la pièce (x: 84..396, y: 42..242)
    g.fill(107, 75, 91);
    g.rect(80, 38, 320, 208, 6);

    // Mur du fond (papier peint pastel rayé crème & rose poudré)
    g.fill(252, 238, 224);
    g.rect(84, 42, 312, 66);
    g.fill(248, 224, 218);
    for (let x = 88; x < 392; x += 14) g.rect(x, 42, 6, 66);
    // Plinthe en bois
    g.fill(198, 152, 112); g.rect(84, 102, 312, 6);

    // Parquet en bois miel chaleureux
    g.fill(228, 188, 142);
    g.rect(84, 108, 312, 134);
    g.fill(212, 170, 124);
    for (let y = 118; y < 242; y += 12) {
      g.rect(84, y, 312, 1);
      for (let x = 96 + ((y / 12) % 2) * 20; x < 392; x += 40) g.rect(x, y - 11, 1, 11);
    }

    // Grand tapis cœur/ovale pastel au centre de la chambre
    g.fill(246, 172, 198); g.ellipse(240, 180, 118, 56);
    g.fill(254, 224, 234); g.ellipse(240, 180, 102, 44);
    g.fill(255, 246, 220); g.ellipse(240, 180, 74, 28);

    // Fenêtre ouverte sur le vrai ciel (Jour / Après-midi / Nuit) !
    const skyW = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getWeights('auto') : { afternoon: 0, night: 0 };
    const winCol = skyW.night > 0.4 ? [36, 40, 88] : (skyW.afternoon > 0.4 ? [252, 184, 146] : [168, 222, 250]);
    g.fill(107, 75, 91); g.rect(210, 48, 60, 40, 2);
    g.fill(...winCol); g.rect(212, 50, 56, 36);
    if (skyW.night > 0.35) {
      g.fill(255, 248, 196); g.circle(254, 60, 8); g.rect(224, 58, 2, 2); g.rect(236, 68, 2, 2);
    } else {
      g.fill(255, 252, 246, 210); g.ellipse(230, 62, 18, 7); g.ellipse(252, 70, 14, 6);
    }
    // Rideaux pastel roses
    g.fill(244, 162, 192); g.rect(212, 50, 8, 36); g.rect(260, 50, 8, 36);
    g.fill(107, 75, 91); g.rect(239, 50, 2, 36); g.rect(212, 67, 56, 2);

    // Étagère murale à peluches sous la fenêtre (Pompompurin + lapin + étoiles)
    g.fill(107, 75, 91); g.rect(212, 95, 58, 5, 1);
    g.fill(198, 148, 104); g.rect(213, 96, 56, 3);
    // Mini Pompompurin
    g.fill(255, 232, 134); g.ellipse(226, 92, 10, 8);
    g.fill(122, 76, 46); g.rect(223, 87, 6, 2);
    // Mini Pikachu
    g.fill(252, 220, 92); g.ellipse(242, 92, 9, 8);
    g.fill(246, 114, 126); g.rect(239, 93, 2, 2); g.rect(244, 93, 2, 2);
    // Mini lapin rose
    g.fill(252, 188, 212); g.ellipse(258, 92, 9, 8); g.rect(255, 84, 2, 5); g.rect(259, 84, 2, 5);

    // 1. Lit à baldaquin douillet (gauche : x=92..164, y=82..148)
    g.fill(107, 75, 91); g.rect(92, 84, 72, 66, 4);
    g.fill(210, 160, 122); g.rect(94, 86, 68, 14, 2); // tête de lit
    g.fill(255, 250, 242); g.rect(96, 100, 64, 46, 2); // drap
    g.fill(246, 162, 194); g.rect(96, 114, 64, 32, 2); // couette rose pastel
    g.fill(252, 192, 214); g.rect(98, 116, 60, 8, 1);
    // Oreillers lapin
    g.fill(255, 246, 224); g.rect(102, 96, 22, 12, 3); g.rect(132, 96, 22, 12, 3);
    // Guirlande de petites étoiles sur la tête de lit
    for (let sx = 98; sx < 160; sx += 12) {
      g.fill((Math.floor(t / 18) + sx) % 2 === 0 ? g.color(255, 242, 148) : g.color(255, 202, 218));
      g.rect(sx, 89, 2, 2);
    }

    // 2. Table de chevet + Boîte à musique secrète "14•01•05"
    g.fill(107, 75, 91); g.rect(176, 94, 28, 26, 2);
    g.fill(204, 154, 112); g.rect(178, 96, 24, 22, 1);
    g.fill(248, 152, 186); g.rect(183, 91, 14, 10, 2); // coffret rose
    g.fill(255, 228, 118); g.rect(188, 87, 4, 4); // petite étoile dorée qui tourne
    if (Math.sin(t * 0.1) > 0) {
      g.fill(255, 248, 178, 200);
      g.rect(189 + Math.round(Math.sin(t * 0.08) * 4), 81, 2, 2);
    }

    // 3. Bureau Gaming & Dev (droite : x=296..384, y=94..128)
    g.fill(107, 75, 91); g.rect(296, 94, 88, 34, 2);
    g.fill(218, 174, 132); g.rect(298, 96, 84, 30, 1);
    // Écran PC qui affiche le code / jeu animé !
    g.fill(107, 75, 91); g.rect(314, 70, 38, 26, 2);
    g.fill(58, 72, 112); g.rect(316, 72, 34, 20);
    g.fill(158, 232, 178); g.rect(319, 75, 16, 2); g.rect(319, 79, 24, 2);
    g.fill(248, 172, 206); g.rect(319, 83, 12, 2); g.rect(319, 87, 20, 2);
    // Mini Nintendo Switch posée sur le bureau !
    g.fill(242, 102, 122); g.rect(358, 98, 4, 9, 1);
    g.fill(52, 46, 62);    g.rect(362, 98, 10, 9);
    g.fill(104, 192, 244); g.rect(372, 98, 4, 9, 1);
    // Chaise de bureau rose
    g.fill(107, 75, 91); g.ellipse(336, 134, 20, 12);
    g.fill(246, 166, 198); g.ellipse(336, 133, 16, 9);

    // 4. Miroir-garde-robe (mur droit : x=358..388, y=152..198)
    g.fill(107, 75, 91); g.rect(358, 152, 28, 46, 3);
    g.fill(214, 168, 126); g.rect(360, 154, 24, 42, 2);
    g.fill(198, 234, 246); g.rect(364, 158, 16, 30, 2);
    g.fill(255, 252, 248, 180); g.rect(366, 161, 4, 16);

    // 5. Porte de sortie au sud de la chambre (paillasson)
    g.fill(107, 75, 91); g.rect(218, 234, 44, 10, 2);
    g.fill(244, 162, 192); g.rect(220, 235, 40, 8, 1);
    PixelUI.txt(g, font, 'EXIT', 240, 235, g.color(255, 250, 240), CENTER, 6.5);

    g.pop();
  }

  mousePressed(mx, my) {
    if (this.promptTrigger) {
      this.interact(this.promptTrigger.id);
    } else if (this.moo) {
      this.moo.setTarget(mx, my);
    }
  }

  keyPressed(k, kc) {
    if ((k === ' ' || kc === ENTER) && this.promptTrigger) {
      this.interact(this.promptTrigger.id);
    }
  }
}
