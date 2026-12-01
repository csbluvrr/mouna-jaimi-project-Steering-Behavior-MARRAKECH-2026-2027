/**
 * Scène secrète débloquée en poussant la sortie sud de la fête foraine pendant 14 secondes
 * puis en tapant le code secret "140105" : la Maison et la Chambre cozy de Moo (Mouna) !
 * Palette jaune / rose / bleu, avec tout ce qu'aime Mouna : lapins, Pompompurin, Scorbunny,
 * bonbons, Resident Evil et Nintendo.
 * - 'EXTERIOR' : cottage jaune à toit rose et oreilles de lapin, lucarne Pompompurin, porte bleue,
 *                clapier avec 3 lapins (Vehicles), jardin de bonbons (sucettes, bonbons gélifiés,
 *                clôture sucre d'orge) et un Scorbunny qui gambade (Vehicle : wander + flee).
 * - 'ROOM'     : lit à oreilles de lapin et couette patchwork, boîte à musique "14•01•05" (+25 tickets),
 *                coin Nintendo (TV + Switch, horloge Poké Ball), bureau de code avec bocal de bonbons,
 *                coin Resident Evil (machine à écrire = vraie sauvegarde, malle à objets, herbe verte,
 *                poster de Leon), pouf Pompompurin, miroir et un Purin de compagnie qui suit Moo
 *                (suivi de leader : arrive derrière Moo + separation + avoid).
 */
class HouseScene extends Scene {
  constructor(game) {
    super(game);
    this.area = 'EXTERIOR'; // 'EXTERIOR' | 'ROOM'
    this.moo = null;
    this.solids = [];
    this.obstacles = [];
    this.triggers = [];
    this.pets = [];
    this.promptTrigger = null;
    this.fx = [];
    this.toast = '';
    this.toastUntil = 0;
    this.claimedSecretGift = false;
    this.isSleeping = false;
    this.sleepTimer = 0;
    this.wakePos = { x: 80, y: 150 };
  }

  init(data = {}) {
    this.fx = [];
    this.toast = '';
    this.toastUntil = 0;
    this.claimedSecretGift = Boolean(this.game.save && this.game.save.data && this.game.save.data.secretRoomGift);
    this.enterArea(data && data.area === 'ROOM' ? 'ROOM' : 'EXTERIOR', 'from_fair');
    if (this.game.sound) this.game.sound.playMusic('house');
    this.showToast("Secret unlocked: Welcome to Moo's House!", 3200);
  }

  showToast(msg, ms = 2500) {
    this.toast = msg;
    this.toastUntil = millis() + ms;
  }

  /** Construit une zone (collisions, obstacles pour avoid(), zones d'interaction et compagnons). */
  enterArea(area, from = 'door') {
    this.area = area;
    this.isSleeping = false;
    this.sleepTimer = 0;
    this.promptTrigger = null;
    this.fx = [];

    if (area === 'EXTERIOR') {
      this.moo = new Moo(240, from === 'room' ? 168 : 236, this.game.assets);
      this.moo.dir = from === 'room' ? 0 : 3;
      this.walkBounds = [20, 150, 460, 266];
      this.solids = [
        [150, 96, 180, 62],  // Cottage
        [126, 160, 16, 10],  // Boîte aux lettres Pompompurin
        [26, 150, 94, 84],   // Clapier + enclos des lapins
        [356, 158, 8, 8],    // Troncs des sucettes géantes
        [414, 166, 8, 8],
        [440, 212, 8, 8]
      ];
      this.triggers = [
        { id: 'enter_room', title: "Enter Moo's Bedroom", rect: [222, 150, 36, 22] },
        { id: 'mailbox',    title: 'Purin Mailbox',       rect: [112, 162, 40, 22] },
        { id: 'hutch',      title: 'Bunny Hutch',         rect: [120, 186, 26, 48] },
        { id: 'back_fair',  title: 'Return to Funfair',   rect: [212, 246, 56, 22] }
      ];
      // Trois lapins pastel dans l'enclos + un Scorbunny dans le jardin de bonbons
      const pen = [34, 190, 78, 38];
      const garden = [296, 172, 158, 58];
      this.pets = [
        new HousePet(50, 206, 'bunny', this.game.assets, pen, { colour: 'snow' }),
        new HousePet(76, 214, 'bunny', this.game.assets, pen, { colour: 'peach' }),
        new HousePet(98, 200, 'bunny', this.game.assets, pen, { colour: 'sky' }),
        new HousePet(380, 200, 'scorbunny', this.game.assets, garden)
      ];
    } else {
      this.moo = new Moo(240, 232, this.game.assets);
      this.moo.dir = 3;
      this.walkBounds = [46, 120, 434, 244];
      this.solids = [
        [40, 82, 80, 60],    // Lit à oreilles de lapin
        [122, 98, 24, 22],   // Table de chevet + boîte à musique
        [278, 98, 58, 18],   // Meuble TV + Switch
        [344, 96, 96, 20],   // Bureau de code
        [424, 130, 20, 46],  // Miroir sur pied
        [44, 166, 40, 20],   // Machine à écrire (Resident Evil)
        [88, 174, 12, 12],   // Herbe verte en pot
        [44, 220, 36, 24],   // Malle à objets
        [370, 200, 44, 22]   // Pouf Pompompurin
      ];
      this.triggers = [
        { id: 'bed',        title: 'Sleep in Bunny Bed',      rect: [40, 140, 82, 16] },
        { id: 'musicbox',   title: '14•01•05 Music Box',      rect: [118, 120, 32, 18] },
        { id: 'plushies',   title: 'Plushie Shelf',           rect: [184, 120, 66, 16] },
        { id: 'tv',         title: 'Nintendo Corner',         rect: [274, 116, 66, 18] },
        { id: 'desk',       title: 'Code & Candy Desk',       rect: [344, 116, 76, 18] },
        { id: 'mirror',     title: 'Outfit Mirror',           rect: [402, 134, 22, 40] },
        { id: 'typewriter', title: 'Typewriter (Save)',       rect: [44, 186, 60, 18] },
        { id: 'itembox',    title: 'Item Box',                rect: [80, 216, 28, 28] },
        { id: 'beanbag',    title: 'Purin Beanbag',           rect: [364, 222, 56, 18] },
        { id: 'exit_room',  title: 'Go Outside',              rect: [216, 238, 48, 10] }
      ];
      this.pets = [new HousePet(300, 190, 'purin', this.game.assets, [52, 126, 376, 112])];
    }

    // Obstacles circulaires (Obstacle extends Vehicle) pour le comportement avoid() des compagnons
    this.obstacles = [];
    for (const [sx, sy, sw, sh] of this.solids) {
      for (const o of Obstacle.fromRect(sx, sy, sw, sh)) this.obstacles.push(o);
    }
  }

  interact(id) {
    const sfx = (name, v) => this.game.sound && this.game.sound.playSfx(name, v);
    const sparkle = (x, y, n, kind = 'sparkle') => {
      for (let i = 0; i < n; i++) this.fx.push(new SparkleFX(x + random(-14, 14), y + random(-8, 8), kind));
    };
    if (id === 'enter_room') {
      sfx('ui_click', 0.7);
      this.enterArea('ROOM', 'door');
    } else if (id === 'exit_room') {
      sfx('ui_click', 0.7);
      this.enterArea('EXTERIOR', 'room');
    } else if (id === 'back_fair') {
      sfx('ui_click', 0.7);
      this.game.scenes.switchTo('hub', { fromHouse: true });
    } else if (id === 'mailbox') {
      sfx('success_bell', 0.65);
      sparkle(134, 150, 6);
      this.showToast('A letter from Pompompurin: "Thank you for the pudding, Moo!"', 2800);
    } else if (id === 'hutch') {
      sfx('squeak_double_1', 0.65);
      for (const p of this.pets) if (p.kind === 'bunny') p.cheer();
      this.showToast('Snow, Peach & Sky hop over for carrot treats!', 2400);
    } else if (id === 'bed') {
      if (this.isSleeping) {
        this.wakeUpFromBed();
      } else {
        this.isSleeping = true;
        this.sleepTimer = 0;
        this.wakePos = { x: this.moo ? this.moo.pos.x : 80, y: Math.max(148, this.moo ? this.moo.pos.y : 150) };
        if (this.moo) this.moo.stop();
        sfx('squeak_1', 0.6);
        sparkle(64, 102, 8);
        this.showToast('Zzz... Sweet dreams under the cozy patchwork quilt! (Space or Move to wake up)', 3000);
      }
    } else if (id === 'plushies') {
      sfx('squeak_2', 0.65);
      sparkle(217, 86, 6);
      this.showToast('Pompompurin, Scorbunny and Bunbun: the plushie squad!', 2400);
    } else if (id === 'tv') {
      sfx('jingle_snake', 0.5);
      sparkle(306, 74, 6);
      this.showToast('Nintendo Switch on the big screen: "Just one more battle!"', 2600);
    } else if (id === 'desk') {
      sfx('ui_click', 0.75);
      sparkle(392, 80, 6);
      this.showToast('Steering Behaviors at 60 FPS... and a candy for every bug fixed!', 2600);
    } else if (id === 'mirror') {
      sfx('success_bell', 0.6);
      this.showToast('Looking super cute today, Moo!', 2200);
    } else if (id === 'typewriter') {
      // Clin d'œil Resident Evil : la machine à écrire sauvegarde vraiment la partie !
      if (this.game.save) this.game.save.save();
      sfx('ui_click', 0.9);
      sparkle(64, 170, 6);
      this.showToast('Used an Ink Ribbon... Your progress has been saved.', 2800);
    } else if (id === 'itembox') {
      sfx('success_bell', 0.55);
      this.showToast('Item Box: Green Herb x2, Ink Ribbon x3, Candy x99, Bunny Plush x1', 2800);
    } else if (id === 'beanbag') {
      sfx('squeak_1', 0.7);
      for (const p of this.pets) p.cheer();
      sparkle(392, 200, 8, 'confetti');
      this.showToast('Squish! The Pompompurin beanbag is the comfiest seat in town.', 2600);
    } else if (id === 'musicbox') {
      sfx('success_bell', 0.9);
      sparkle(134, 92, 16, 'confetti');
      if (!this.claimedSecretGift && this.game.save) {
        this.claimedSecretGift = true;
        this.game.save.data.secretRoomGift = true;
        this.game.save.addTickets(25);
        this.game.save.save();
        this.showToast('14•01•05 Music Box! Secret gift: +25 Tickets!', 3200);
      } else {
        this.showToast('14•01•05 — A cozy lullaby plays softly...', 2600);
      }
    }
  }

  wakeUpFromBed() {
    if (!this.isSleeping) return;
    this.isSleeping = false;
    if (this.moo) {
      this.moo.pos.set(this.wakePos.x, this.wakePos.y);
      this.moo.dir = 0;
      this.moo.stop();
    }
    if (this.game.sound) this.game.sound.playSfx('success_bell', 0.55);
    for (let i = 0; i < 6; i++) {
      this.fx.push(new SparkleFX(this.wakePos.x + random(-10, 10), this.wakePos.y - 16 + random(-8, 8), 'sparkle'));
    }
    this.showToast('Good morning, Moo! Feeling super rested!', 2200);
  }

  update() {
    if (this.isSleeping) {
      this.sleepTimer++;
      // Réveil automatique si le joueur appuie sur une touche de déplacement après un court délai
      if (this.sleepTimer > 15 && (
        keyIsDown(LEFT_ARROW) || keyIsDown(RIGHT_ARROW) || keyIsDown(UP_ARROW) || keyIsDown(DOWN_ARROW) ||
        keyIsDown(65) || keyIsDown(68) || keyIsDown(87) || keyIsDown(83) || keyIsDown(81) || keyIsDown(90)
      )) {
        this.wakeUpFromBed();
      }
      for (const p of this.pets) p.step(this.moo, this.pets, this.obstacles);
      for (let i = this.fx.length - 1; i >= 0; i--) {
        this.fx[i].update();
        if (this.fx[i].isDead) this.fx.splice(i, 1);
      }
      return;
    }

    if (this.moo) {
      this.moo.step(this.solids, this.walkBounds);
      if (this.area === 'EXTERIOR' && this.moo.pos.y >= 260 && this.moo.pos.x > 210 && this.moo.pos.x < 270) {
        this.interact('back_fair');
        return;
      }
      if (this.area === 'EXTERIOR' && this.moo.pos.y <= 164 && this.moo.pos.x > 228 && this.moo.pos.x < 252) {
        this.interact('enter_room');
        return;
      }
      if (this.area === 'ROOM' && this.moo.pos.y >= 243 && this.moo.pos.x > 220 && this.moo.pos.x < 260) {
        this.interact('exit_room');
        return;
      }
    }

    for (const p of this.pets) p.step(this.moo, this.pets, this.obstacles);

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

    // Moo et les compagnons triés en profondeur (y) — si Moo dort, elle est dessinée sous la couette !
    const actors = this.pets.slice();
    if (this.moo && !this.isSleeping) actors.push(this.moo);
    actors.sort((a, b) => a.pos.y - b.pos.y);
    for (const a of actors) {
      if (a === this.moo) a.show(g, this.game.save ? this.game.save.data.equippedOutfit : null);
      else a.show(g);
    }

    for (const fx of this.fx) fx.show(g, assets);

    if (this.area === 'ROOM') this.drawRoomLighting(g);
    else this.drawExteriorLighting(g);

    if (Vehicle.debug) {
      for (const o of this.obstacles) o.showDebug(g);
    }

    if (this.isSleeping) {
      PixelUI.drawTag(g, font, 'Wake up (Space / Move)', 80, 62 + Math.sin(frameCount * 0.1) * 1.2);
    } else if (this.promptTrigger) {
      PixelUI.drawTag(g, font, this.promptTrigger.title + ' (Space)', this.moo.pos.x, this.moo.pos.y - 38 + Math.sin(frameCount * 0.12) * 1.4);
    }

    PixelUI.hudChip(g, font, 8, 4, 150, this.area === 'EXTERIOR' ? 'SECRET' : 'HOME', this.area === 'EXTERIOR' ? "Moo's House" : "Moo's Bedroom", [246, 160, 192]);

    if (millis() < this.toastUntil && this.toast) {
      const w = Math.min(450, Math.round(PixelUI.measureText(g, this.toast, 8.5) + 18));
      PixelUI.panel(g, 240 - Math.round(w / 2), 248, w, 18, g.color(250, 242, 212));
      PixelUI.txt(g, font, this.toast, 240, 252, g.color(92, 62, 78), CENTER, 8, w - 10);
    }
  }

  // ---------------------------------------------------------------------------------------
  // Petits outils de dessin (rectangle/ellipse avec contour prune, comme le reste du jeu)
  // ---------------------------------------------------------------------------------------
  box(g, x, y, w, h, col, r = 1) {
    g.fill(107, 75, 91);
    g.rect(x - 1, y - 1, w + 2, h + 2, r + 1);
    g.fill(col[0], col[1], col[2]);
    g.rect(x, y, w, h, r);
  }

  blob(g, cx, cy, w, h, col) {
    g.fill(107, 75, 91);
    g.ellipse(cx, cy, w + 2, h + 2);
    g.fill(col[0], col[1], col[2]);
    g.ellipse(cx, cy, w, h);
  }

  /** Sucette géante tourbillon (rose / jaune / bleu) sur un bâton crème. */
  drawLollipop(g, x, y, r, cols, t) {
    this.box(g, x - 1, y, 3, 22, [252, 244, 230], 1);
    this.blob(g, x, y - r + 2, r * 2, r * 2, cols[0]);
    for (let k = 0; k < 3; k++) {
      g.fill(cols[(k + 1) % cols.length][0], cols[(k + 1) % cols.length][1], cols[(k + 1) % cols.length][2]);
      const a = t * 0.02 + k * 2.1;
      g.ellipse(x + Math.cos(a) * r * 0.45, y - r + 2 + Math.sin(a) * r * 0.45, r * 0.9, r * 0.9);
    }
    g.fill(255, 255, 255, 170);
    g.rect(x - r * 0.6, y - r * 1.5 + 2, 3, 2);
  }

  /** Bonbon gélifié en forme de petit buisson arrondi. */
  drawGumdrop(g, x, y, col) {
    this.blob(g, x, y, 16, 12, col);
    g.fill(255, 255, 255, 150);
    g.rect(x - 4, y - 4, 3, 2);
    g.fill(255, 250, 240);
    g.rect(x - 2, y - 1, 1, 1); g.rect(x + 3, y + 1, 1, 1); g.rect(x - 5, y + 2, 1, 1);
  }

  // =======================================================================================
  // EXTÉRIEUR : cottage aux oreilles de lapin, clapier, jardin de bonbons
  // =======================================================================================
  drawExterior(g, assets, font) {
    const t = frameCount;
    if (typeof SkyBackdrop !== 'undefined') SkyBackdrop.draw(g, assets, 'auto', 480, 0, 0);
    else g.background(168, 218, 248);

    g.push();
    g.noStroke();
    // Pelouse tondue en bandes douces
    for (let y = 94; y < 272; y += 14) {
      g.fill(((y - 94) / 14) % 2 === 0 ? g.color(164, 212, 116) : g.color(156, 205, 108));
      g.rect(0, y, 480, 14);
    }

    // Allée en pavés pastel (rose / jaune / bleu) jusqu'à la porte bleue
    g.fill(214, 186, 146); g.rect(218, 158, 44, 114, 4);
    g.fill(240, 222, 186); g.rect(221, 158, 38, 114, 3);
    const stones = [[246, 176, 202], [255, 226, 128], [160, 206, 244]];
    for (let i = 0, y = 168; y < 268; y += 14, i++) {
      const c = stones[i % 3];
      this.box(g, 224 + (i % 2) * 14, y, 16, 8, c, 3);
    }

    // ---- Cottage : murs jaune beurre, toit rose festonné, oreilles de lapin sur le toit ----
    const hx = 150, hy = 96, hw = 180;
    g.fill(82, 64, 78, 50); g.ellipse(240, 160, hw + 24, 16);
    // Oreilles de lapin solidement attachées aux deux versants du toit (symétriques autour de x=240)
    for (const [ex, dir] of [[206, -1], [274, 1]]) {
      const sway = Math.sin(t * 0.04 + ex) * 0.04;
      g.push();
      g.translate(ex, 64); // Base ancrée profondément dans la pente du toit rose
      g.rotate(dir * 0.16 + sway);
      this.blob(g, 0, -24, 18, 48, [255, 250, 244]);
      g.fill(248, 176, 200);
      g.ellipse(0, -23, 8, 34);
      g.pop();
    }
    // Murs
    this.box(g, hx, hy, hw, 62, [255, 234, 160], 2);
    g.fill(255, 244, 196); g.rect(hx, hy, hw, 6);
    g.fill(240, 214, 136); g.rect(hx, hy + 54, hw, 8);
    // Toit rose festonné
    g.fill(107, 75, 91); g.triangle(hx - 16, hy + 4, 240, 34, hx + hw + 16, hy + 4);
    g.fill(240, 150, 186); g.triangle(hx - 12, hy + 2, 240, 38, hx + hw + 12, hy + 2);
    g.fill(250, 184, 210); g.triangle(hx + 4, hy, 240, 46, hx + hw - 4, hy);
    for (let sx = hx - 10; sx < hx + hw + 10; sx += 12) {
      g.fill(107, 75, 91); g.ellipse(sx + 6, hy + 4, 14, 10);
      g.fill(240, 150, 186); g.ellipse(sx + 6, hy + 3, 12, 8);
    }
    // Lucarne ronde Pompompurin au pignon (visage Pompompurin du stand Purins !)
    this.blob(g, 240, 66, 28, 22, [255, 248, 224]);
    const purinFace = assets.getImage('minigames/purins/purin_face.png');
    if (purinFace) {
      g.image(purinFace, 227, 58, 26, 14);
    }
    // Fenêtres à volets bleus et jardinières fleuries
    for (const wx of [hx + 20, hx + hw - 54]) {
      this.box(g, wx, hy + 14, 34, 26, [255, 246, 214], 2);
      g.fill(176, 222, 250); g.rect(wx + 3, hy + 17, 28, 20);
      g.fill(107, 75, 91); g.rect(wx + 16, hy + 17, 2, 20); g.rect(wx + 3, hy + 26, 28, 2);
      g.fill(255, 255, 255, 140); g.rect(wx + 5, hy + 19, 4, 3);
      this.box(g, wx - 8, hy + 14, 6, 26, [142, 196, 240], 1);
      this.box(g, wx + 36, hy + 14, 6, 26, [142, 196, 240], 1);
      this.box(g, wx - 2, hy + 41, 38, 6, [196, 140, 104], 1);
      for (let k = 0; k < 5; k++) {
        g.fill(k % 2 ? g.color(255, 226, 120) : g.color(246, 150, 184));
        g.rect(wx + 2 + k * 7, hy + 38, 4, 4);
      }
    }
    // Porte bleue arrondie avec hublot cœur + paillasson rose
    g.fill(107, 75, 91); g.rect(225, hy + 14, 30, 50, 10, 10, 0, 0);
    g.fill(142, 196, 240); g.rect(227, hy + 16, 26, 46, 9, 9, 0, 0);
    g.fill(120, 172, 224); g.rect(227, hy + 40, 26, 22);
    g.fill(246, 150, 180); g.rect(236, hy + 24, 3, 3); g.rect(241, hy + 24, 3, 3); g.rect(236, hy + 26, 8, 3); g.rect(238, hy + 29, 4, 2);
    g.fill(255, 226, 120); g.circle(248, hy + 42, 4);
    this.box(g, 222, hy + 64, 36, 6, [246, 170, 198], 2);
    g.pop();
    PixelUI.ribbon(g, font, 240, 82, 92, "MOO'S HOUSE", [246, 150, 186], 7.5);

    g.push();
    g.noStroke();
    // ---- Boîte aux lettres Pompompurin (visage Pompompurin du stand Purins !) ----
    this.box(g, 132, 156, 4, 14, [214, 172, 132]);
    this.blob(g, 134, 150, 22, 15, [255, 246, 212]);
    if (purinFace) g.image(purinFace, 123, 143, 22, 12);
    g.fill(246, 120, 150); g.rect(144, 140, 2, 8); g.rect(144, 140, 5, 3);

    // ---- Clapier & enclos des lapins (à gauche) ----
    this.box(g, 34, 160, 62, 24, [255, 240, 210], 2);
    g.fill(107, 75, 91); g.triangle(28, 162, 65, 140, 102, 162);
    g.fill(160, 206, 244); g.triangle(32, 161, 65, 144, 98, 161);
    this.box(g, 46, 168, 14, 16, [120, 88, 92], 6);
    this.box(g, 72, 166, 16, 10, [176, 222, 250], 1);
    g.fill(246, 150, 184); g.rect(66, 150, 3, 3); g.rect(64, 151, 7, 2);
    // Enclos (sol de foin + barrière basse)
    g.fill(236, 214, 150); g.rect(28, 186, 90, 46, 3);
    g.fill(222, 196, 130);
    for (let i = 0; i < 14; i++) g.rect(32 + ((i * 29) % 80), 190 + ((i * 17) % 38), 5, 1);
    for (let fx = 26; fx <= 118; fx += 10) {
      if (fx > 110) break;
      this.box(g, fx, 182, 3, 8, [250, 236, 214]);
      this.box(g, fx, 228, 3, 8, [250, 236, 214]);
    }
    g.fill(107, 75, 91); g.rect(26, 185, 94, 2); g.rect(26, 231, 94, 2);
    g.fill(250, 236, 214); g.rect(26, 185, 94, 1); g.rect(26, 231, 94, 1);
    for (const fy of [186, 196, 206, 216, 226]) { this.box(g, 26, fy, 2, 6, [250, 236, 214]); this.box(g, 118, fy, 2, 6, [250, 236, 214]); }
    // Carottes posées dans l'enclos
    for (const [cx, cy] of [[60, 222], [94, 222]]) {
      g.fill(246, 150, 80); g.triangle(cx, cy, cx + 8, cy + 2, cx, cy + 4);
      g.fill(120, 190, 96); g.rect(cx - 2, cy, 2, 2); g.rect(cx - 3, cy + 2, 2, 1);
    }

    // ---- Jardin de bonbons (à droite) : sucettes géantes + bonbons gélifiés ----
    const pink = [246, 150, 186], yel = [255, 222, 120], blue = [150, 200, 244];
    this.drawLollipop(g, 360, 142, 12, [pink, yel, blue], t);
    this.drawLollipop(g, 418, 150, 14, [blue, pink, yel], t + 40);
    this.drawLollipop(g, 444, 196, 10, [yel, blue, pink], t + 80);
    for (const [gx, gy, c] of [[204, 194, pink], [276, 190, yel], [204, 226, blue], [278, 224, pink], [312, 236, yel], [170, 238, blue]]) {
      this.drawGumdrop(g, gx, gy, c);
    }
    const candy = (col, x, y) => {
      const img = assets.getSheetFrame('world/decor/candy_and_pie.png', 16, 16, col, 0);
      if (img) g.image(img, x, y);
    };
    candy(1, 330, 210); candy(3, 452, 232); candy(2, 296, 186); candy(4, 166, 176);

    // Fleurs Sprout Lands éparpillées
    const flP = assets.getSprite('flower_pink');
    const flY = assets.getSprite('flower_yellow');
    const flB = assets.getSprite('flower_blue');
    if (flP) { g.image(flP, 156, 200); g.image(flP, 384, 236); g.image(flP, 300, 168); }
    if (flY) { g.image(flY, 136, 222); g.image(flY, 346, 228); }
    if (flB) { g.image(flB, 178, 210); g.image(flB, 410, 214); }
    const treeR = assets.getSprite('tree_round');
    if (treeR) { g.image(treeR, 8, 100); g.image(treeR, 448, 104); }

    // ---- Clôture sucre d'orge (rose & blanc) au sud, ouverte au centre ----
    for (let fx = 14; fx < 468; fx += 16) {
      if (fx > 196 && fx < 270) continue;
      this.box(g, fx, 240, 4, 14, [252, 246, 240]);
      g.fill(232, 96, 124);
      for (let k = 0; k < 14; k += 4) g.rect(fx, 240 + k, 4, 2);
    }
    g.fill(107, 75, 91); g.rect(12, 244, 186, 2); g.rect(270, 244, 196, 2);
    g.fill(246, 170, 198); g.rect(12, 244, 186, 1); g.rect(270, 244, 196, 1);
    g.pop();
  }

  // =======================================================================================
  // CHAMBRE : lapins, Pompompurin, Scorbunny, bonbons, Resident Evil et Nintendo
  // =======================================================================================
  drawBedroom(g, assets, font) {
    const t = frameCount;
    g.push();
    g.noStroke();
    g.background(58, 42, 62);

    // Pièce (x 32..448, y 28..250) : mur du fond rose + sol en bois clair
    g.fill(107, 75, 91); g.rect(30, 26, 420, 228, 6);
    g.fill(252, 224, 234); g.rect(32, 28, 416, 76);
    // Papier peint : rayures crème + petites étoiles jaunes et pois bleus
    g.fill(255, 238, 244);
    for (let x = 36; x < 448; x += 16) g.rect(x, 28, 7, 76);
    for (let i = 0; i < 26; i++) {
      const sx = 40 + ((i * 53) % 400);
      const sy = 34 + ((i * 29) % 60);
      if (i % 2) { g.fill(255, 214, 110); g.rect(sx, sy + 1, 3, 1); g.rect(sx + 1, sy, 1, 3); }
      else { g.fill(164, 206, 244); g.rect(sx, sy, 2, 2); }
    }
    // Guirlande lumineuse jaune / rose / bleu le long du plafond
    const bulbs = [[255, 222, 120], [246, 150, 186], [150, 200, 244]];
    g.fill(107, 75, 91);
    for (let x = 34; x < 446; x += 2) g.rect(x, 30 + Math.round(Math.sin(x * 0.07) * 2), 1, 1);
    for (let i = 0, x = 40; x < 446; x += 18, i++) {
      const on = (Math.floor(t / 20) + i) % 3 !== 0;
      const c = bulbs[i % 3];
      g.fill(c[0], c[1], c[2], on ? 255 : 110);
      g.rect(x, 32 + Math.round(Math.sin(x * 0.07) * 2), 3, 3);
    }
    // Plinthe
    g.fill(255, 246, 232); g.rect(32, 100, 416, 4);
    g.fill(226, 196, 176); g.rect(32, 104, 416, 1);

    // Parquet clair
    g.fill(240, 212, 170); g.rect(32, 105, 416, 145);
    g.fill(226, 194, 150);
    for (let y = 116; y < 250; y += 12) {
      g.rect(32, y, 416, 1);
      for (let x = 44 + ((y / 12) % 2) * 22; x < 446; x += 44) g.rect(x, y - 11, 1, 11);
    }

    // ---- Tapis Miffy au centre (oreilles blanches droites, yeux ronds & bouche iconique en X) ----
    this.blob(g, 224, 150, 15, 36, [255, 255, 255]);
    this.blob(g, 256, 150, 15, 36, [255, 255, 255]);
    this.blob(g, 240, 190, 102, 56, [255, 255, 255]);
    // Efface le trait de jonction entre les oreilles et la tête pour une silhouette Miffy ultra nette
    g.fill(255, 255, 255);
    g.ellipse(224, 166, 13, 8);
    g.ellipse(256, 166, 13, 8);
    // Yeux ovales noirs minimalistes + bouche en X iconique de Miffy !
    g.fill(44, 34, 42);
    g.ellipse(221, 187, 5, 6);
    g.ellipse(259, 187, 5, 6);
    g.stroke(44, 34, 42);
    g.strokeWeight(2);
    g.line(236, 193, 244, 199);
    g.line(244, 193, 236, 199);
    g.noStroke();

    // ---- Lit à oreilles de lapin + couette patchwork rose / jaune / bleu ----
    for (const ex of [54, 106]) {
      this.blob(g, ex, 62, 12, 30, [255, 250, 244]);
      g.fill(248, 176, 200); g.ellipse(ex, 63, 5, 20);
    }
    this.box(g, 42, 70, 76, 20, [255, 246, 232], 6);
    g.fill(246, 176, 202); g.rect(48, 76, 64, 8, 3);
    this.box(g, 42, 88, 76, 54, [255, 250, 244], 2);
    const patch = [[246, 168, 196], [255, 224, 128], [158, 204, 244]];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        const col = patch[(r + c) % 3];
        g.fill(col[0], col[1], col[2]);
        g.rect(44 + c * 14.4, 106 + r * 12, 14, 12);
      }
    }
    g.fill(255, 255, 255, 120);
    for (let c = 0; c < 5; c++) g.rect(46 + c * 14.4, 108, 4, 2);
    // Oreillers + peluche Miffy (robe rouge-corail classique, oreilles blanches & bouche en X !)
    this.box(g, 48, 92, 28, 11, [255, 252, 246], 4);
    this.box(g, 84, 92, 28, 11, [255, 252, 246], 4);
    this.box(g, 93, 98, 10, 6, [232, 86, 78], 2); // Petite robe Miffy
    this.box(g, 94, 82, 3, 9, [255, 255, 255], 1);
    this.box(g, 99, 82, 3, 9, [255, 255, 255], 1);
    this.blob(g, 98, 94, 13, 10, [255, 255, 255]);
    g.fill(44, 34, 42);
    g.rect(94, 93, 2, 2); g.rect(100, 93, 2, 2); // Yeux Miffy
    g.rect(97, 95, 1, 1); g.rect(99, 95, 1, 1); g.rect(98, 96, 1, 1); g.rect(97, 97, 1, 1); g.rect(99, 97, 1, 1); // Petite bouche en X !

    // Si Moo dort : elle est blottie sur son oreiller (yeux fermés col=1, row=0) sous la couette patchwork + Zzz !
    if (this.isSleeping) {
      const breath = Math.sin(t * 0.06) * 0.8;
      const eq = this.game.save ? this.game.save.data.equippedOutfit : null;
      if (typeof CosmeticCatalog !== 'undefined') {
        CosmeticCatalog.drawMooWithOutfit(g, assets, eq, 46, Math.round(78 + breath), 1, 0, 1);
      }
      // Couette patchwork ramenée par-dessus Moo pour la border bien au chaud !
      g.fill(107, 75, 91); g.rect(43, Math.round(105 + breath), 74, 37, 2);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          const col = patch[(r + c) % 3];
          g.fill(col[0], col[1], col[2]);
          g.rect(44 + c * 14.4, Math.round(106 + breath) + r * 12, 14, 12);
        }
      }
      g.fill(255, 255, 255, 130);
      for (let c = 0; c < 5; c++) g.rect(46 + c * 14.4, Math.round(108 + breath), 4, 2);
      // Petits "Zzz" pastel qui s'élèvent doucement de l'oreiller
      for (let k = 0; k < 3; k++) {
        const ph = ((t * 0.02 + k * 0.33) % 1);
        const zx = 68 + k * 5 + Math.sin(t * 0.07 + k) * 2;
        const zy = 86 - ph * 18;
        const za = Math.round((1 - Math.abs(ph * 2 - 1)) * 235);
        g.fill(107, 75, 91, za);
        g.rect(Math.round(zx), Math.round(zy), 4, 1);
        g.rect(Math.round(zx) + 2, Math.round(zy) + 1, 1, 1);
        g.rect(Math.round(zx) + 1, Math.round(zy) + 2, 1, 1);
        g.rect(Math.round(zx), Math.round(zy) + 3, 4, 1);
      }
    }

    // ---- Table de chevet + boîte à musique "14•01•05" ----
    this.box(g, 122, 98, 24, 22, [158, 204, 244], 2);
    g.fill(126, 176, 226); g.rect(124, 108, 20, 1);
    g.fill(255, 226, 120); g.rect(132, 104, 4, 2);
    this.box(g, 126, 88, 16, 10, [246, 160, 192], 2);
    g.fill(255, 226, 120); g.rect(126, 91, 16, 2);
    const ballerinaY = 82 + Math.round(Math.sin(t * 0.1));
    g.fill(255, 250, 244); g.rect(133, ballerinaY, 2, 5);
    g.fill(246, 150, 186); g.rect(132, ballerinaY + 3, 4, 2);
    if (Math.sin(t * 0.08) > 0) {
      g.fill(107, 75, 91); g.rect(144 + Math.round(Math.sin(t * 0.05) * 3), 78, 1, 4); g.rect(144 + Math.round(Math.sin(t * 0.05) * 3), 78, 3, 1);
    }

    // ---- Poster Resident Evil (portrait de Leon) ----
    this.box(g, 152, 38, 26, 34, [44, 40, 52], 1);
    const leon = assets.getImage('characters/npcs/guests/portrait_leon.png');
    if (leon) g.image(leon, 154, 40, 22, 22);
    g.fill(206, 54, 70); g.rect(154, 63, 22, 7);
    PixelUI.txt(g, font, 'RE4', 165, 63, g.color(255, 244, 236), CENTER, 5.5);

    // ---- Fenêtre sur le vrai ciel + étagère à peluches ----
    const skyW = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getWeights('auto') : { afternoon: 0, night: 0 };
    const winCol = skyW.night > 0.4 ? [44, 50, 104] : (skyW.afternoon > 0.4 ? [252, 190, 156] : [176, 224, 250]);
    this.box(g, 188, 38, 58, 42, [255, 250, 244], 2);
    g.fill(winCol[0], winCol[1], winCol[2]); g.rect(191, 41, 52, 36);
    if (skyW.night > 0.35) {
      g.fill(255, 244, 196); g.circle(232, 50, 8); g.rect(198, 50, 2, 2); g.rect(212, 62, 2, 2); g.rect(222, 46, 1, 1);
    } else {
      g.fill(255, 255, 255, 220); g.ellipse(206, 52, 18, 7); g.ellipse(228, 64, 14, 6);
    }
    g.fill(255, 250, 244); g.rect(216, 41, 2, 36); g.rect(191, 58, 52, 2);
    g.fill(246, 160, 192); g.rect(186, 38, 8, 44, 2); g.rect(240, 38, 8, 44, 2);
    g.fill(255, 226, 120); g.rect(186, 52, 8, 2); g.rect(240, 52, 8, 2);
    this.box(g, 186, 92, 62, 4, [214, 172, 132], 1);
    const purinImg = assets.getSheetFrame('minigames/purins/pompompurin_sheet.png', 32, 32, 0, 0);
    if (purinImg) g.image(purinImg, 188, 76, 18, 18);
    const scorImg = assets.getSheetFrame('minigames/pokemoo/scorbunny.png', 160, 160, 0, 0);
    if (scorImg) g.image(scorImg, 206, 74, 18, 18);
    this.blob(g, 236, 88, 10, 8, [255, 250, 244]);
    this.box(g, 232, 79, 2, 6, [255, 250, 244], 1); this.box(g, 238, 79, 2, 6, [255, 250, 244], 1);
    g.fill(92, 64, 76); g.rect(234, 87, 1, 1); g.rect(238, 87, 1, 1);

    // ---- Horloge murale Poké Ball ----
    this.blob(g, 262, 50, 16, 16, [255, 252, 246]);
    g.fill(230, 80, 92); g.arc(262, 50, 14, 14, PI, TWO_PI);
    g.fill(107, 75, 91); g.rect(255, 49, 14, 2); this.blob(g, 262, 50, 5, 5, [255, 252, 246]);

    // ---- Coin Nintendo : TV sur meuble bleu + Switch dans son dock ----
    this.box(g, 280, 98, 54, 18, [158, 204, 244], 2);
    g.fill(126, 176, 226); g.rect(282, 106, 50, 1);
    this.box(g, 282, 56, 50, 34, [62, 56, 72], 3);
    g.fill(122, 196, 250); g.rect(285, 59, 44, 27);
    g.fill(120, 200, 110); g.rect(285, 78, 44, 8);
    // Scorbunny qui court sur l'écran de jeu
    const runX = 285 + ((t * 0.6) % 40);
    const runImg = assets.getSheetFrame('minigames/pokemoo/scorbunny.png', 160, 160, Math.floor(t / 6) % 2, 3);
    if (runImg) g.image(runImg, Math.round(runX), 66, 14, 14);
    g.fill(255, 255, 255); g.rect(292, 62, 6, 2); g.rect(316, 64, 8, 2);
    this.box(g, 302, 90, 10, 8, [62, 56, 72], 1);
    // Dock Switch + Joy-Con rouge et bleu
    this.box(g, 296, 100, 22, 10, [62, 56, 72], 1);
    g.fill(236, 84, 96); g.rect(290, 102, 5, 8, 2);
    g.fill(92, 178, 236); g.rect(319, 102, 5, 8, 2);
    // Boîtiers de jeux rangés
    const games = [[230, 80, 92], [92, 178, 236], [255, 214, 110], [246, 150, 186]];
    for (let i = 0; i < 4; i++) {
      g.fill(games[i][0], games[i][1], games[i][2]);
      g.rect(324 + i * 2, 99, 2, 8);
    }

    // ---- Bureau de code + écran + bocal de bonbons + lampe Purin ----
    this.box(g, 344, 96, 96, 20, [255, 246, 214], 2);
    g.fill(236, 220, 176); g.rect(346, 106, 92, 1);
    this.box(g, 362, 64, 40, 28, [62, 56, 72], 2);
    g.fill(52, 64, 100); g.rect(364, 66, 36, 22);
    const codeCols = [[158, 232, 178], [246, 172, 206], [255, 222, 120], [150, 200, 244]];
    for (let i = 0; i < 5; i++) {
      const c = codeCols[i % 4];
      g.fill(c[0], c[1], c[2]);
      g.rect(367 + (i % 2) * 4, 69 + i * 4, 10 + ((i * 7 + Math.floor(t / 30)) % 16), 2);
    }
    if (Math.floor(t / 25) % 2) { g.fill(255, 255, 255); g.rect(394, 85, 3, 2); }
    this.box(g, 378, 92, 8, 4, [62, 56, 72], 1);
    // Bocal de bonbons en verre
    g.fill(107, 75, 91); g.rect(411, 76, 18, 20, 3);
    g.fill(220, 240, 250); g.rect(412, 77, 16, 18, 2);
    g.fill(246, 150, 186); g.rect(412, 74, 16, 3, 1);
    const jar = [[246, 120, 160], [255, 214, 100], [120, 190, 244], [176, 226, 140]];
    for (let i = 0; i < 9; i++) {
      const c = jar[i % 4];
      g.fill(c[0], c[1], c[2]);
      g.rect(413 + (i % 3) * 5, 85 + Math.floor(i / 3) * 3, 4, 3, 1);
    }
    g.fill(255, 255, 255, 160); g.rect(414, 79, 2, 5);
    // Lampe Pompompurin (visage Pompompurin du stand Purins sur pied en bois)
    const roomPurinFace = assets.getImage('minigames/purins/purin_face.png');
    this.box(g, 350, 90, 4, 6, [214, 172, 132], 1);
    if (roomPurinFace) g.image(roomPurinFace, 341, 79, 22, 12);
    // Chaise rose
    this.blob(g, 382, 126, 22, 12, [246, 166, 198]);
    this.box(g, 380, 118, 4, 8, [107, 75, 91], 1);

    // ---- Miroir sur pied (cadre rose + reflet) ----
    this.box(g, 426, 128, 16, 44, [246, 160, 192], 6);
    g.fill(206, 236, 250); g.rect(429, 132, 10, 34, 4);
    g.fill(255, 255, 255, 170); g.rect(431, 136, 3, 14);
    this.box(g, 430, 172, 8, 4, [214, 172, 132], 1);

    // ---- Coin Resident Evil : machine à écrire, herbe verte et malle à objets ----
    this.box(g, 44, 168, 40, 18, [196, 150, 112], 2);
    g.fill(176, 132, 98); g.rect(46, 178, 36, 1);
    this.box(g, 50, 156, 28, 12, [70, 66, 80], 2);
    g.fill(110, 106, 124); g.rect(52, 158, 24, 3);
    for (let k = 0; k < 6; k++) { g.fill(232, 226, 214); g.rect(53 + k * 4, 163, 2, 2); }
    g.fill(255, 252, 244); g.rect(56, 148, 16, 9);
    g.fill(170, 160, 150); g.rect(58, 151, 10, 1); g.rect(58, 154, 8, 1);
    g.fill(206, 54, 70); g.rect(62, 146, 4, 3);
    // Herbe verte en pot
    this.box(g, 88, 176, 12, 9, [214, 140, 104], 1);
    g.fill(120, 196, 96); g.ellipse(91, 172, 7, 9); g.ellipse(97, 171, 7, 9); g.ellipse(94, 167, 7, 9);
    g.fill(160, 226, 130); g.rect(93, 165, 2, 3);
    // Malle à objets
    this.box(g, 44, 220, 36, 24, [176, 126, 92], 2);
    g.fill(150, 104, 76); g.rect(44, 228, 36, 2);
    g.fill(214, 186, 120); g.rect(44, 220, 3, 24); g.rect(77, 220, 3, 24);
    g.fill(255, 214, 110); g.rect(59, 226, 6, 5, 1);
    g.fill(107, 75, 91); g.rect(61, 228, 2, 2);

    // ---- Pouf Pompompurin géant (coussin moelleux + visage Pompompurin du stand Purins !) ----
    this.blob(g, 392, 212, 46, 26, [255, 228, 132]);
    g.fill(255, 242, 182); g.ellipse(392, 206, 30, 12);
    if (roomPurinFace) g.image(roomPurinFace, 372, 198, 40, 22);

    // ---- Paillasson de sortie (sud) ----
    this.box(g, 218, 242, 44, 8, [246, 170, 198], 2);
    g.pop();
    PixelUI.txt(g, font, 'EXIT', 240, 242, g.color(255, 250, 240), CENTER, 6.5);
  }

  /** Éclairage chaleureux extérieur : fenêtres allumées, lanterne d'entrée, balises d'allée & lucioles la nuit ! */
  drawExteriorLighting(g) {
    if (typeof SkyBackdrop === 'undefined') return;
    const w = SkyBackdrop.getWeights('auto');
    SkyBackdrop.drawMoodGlaze(g, 'auto', 480, 272);
    const sb = Math.min(1, (w.lantern || 0) * 0.85 + (w.night || 0) * 0.45);
    if (sb < 0.05) return;

    const t = frameCount;
    const ctx = g.drawingContext;
    const boost = 0.65 + (w.night || 0) * 0.75; // Encore plus lumineux quand la nuit est noire !

    g.push();
    g.noStroke();
    if (ctx) ctx.globalCompositeOperation = 'lighter';

    const glow = (x, y, r, rgb, mult = 1) => {
      const a = sb * boost * mult;
      g.fill(rgb[0], rgb[1], rgb[2], Math.min(255, Math.round(28 * a)));
      g.circle(x, y, r * 2.2);
      g.fill(rgb[0], rgb[1], rgb[2], Math.min(255, Math.round(52 * a)));
      g.circle(x, y, r * 1.25);
      g.fill(255, 250, 224, Math.min(255, Math.round(80 * a)));
      g.circle(x, y, r * 0.48);
    };

    const flick = 0.92 + Math.sin(t * 0.11) * 0.08;
    // 1. Fenêtres chaudes du cottage + lucarne Pompompurin
    glow(187, 123, 30, [255, 214, 118], flick * 1.1);
    glow(293, 123, 30, [255, 214, 118], flick * 1.1);
    glow(240, 66,  22, [255, 226, 138], 0.95);
    // Reflet chaud sur les vitres
    g.fill(255, 232, 148, Math.min(255, Math.round(95 * sb * boost)));
    g.rect(173, 113, 28, 20);
    g.rect(279, 113, 28, 20);

    // 2. Halo accueillant devant la porte bleue + boîte aux lettres + clapier
    glow(240, 122, 26, [255, 204, 152], 0.95);
    glow(240, 162, 24, [255, 214, 140], 0.65);
    glow(134, 150, 18, [255, 222, 128], 0.75);
    glow(80,  171, 18, [255, 218, 132], 0.8);

    // 3. Petites lanternes féeriques le long de l'allée pastel & du jardin de bonbons
    const pathLamps = [
      [212, 184, [255, 196, 214]], [268, 184, [255, 224, 132]],
      [212, 222, [176, 224, 255]], [268, 222, [255, 196, 214]],
      [378, 162, [255, 214, 140]], [426, 194, [255, 188, 214]]
    ];
    for (let i = 0; i < pathLamps.length; i++) {
      const [lx, ly, col] = pathLamps[i];
      const f = 0.85 + Math.sin(t * 0.1 + i * 1.4) * 0.15;
      glow(lx, ly, 16, col, f * 0.85);
    }

    // 4. Lucioles dorées dansantes dans le jardin la nuit
    if ((w.night || 0) > 0.15) {
      for (let i = 0; i < 8; i++) {
        const fx = 36 + ((i * 59 + Math.sin(t * 0.025 + i * 1.7) * 28 + 480) % 416);
        const fy = 152 + ((i * 29) % 90) + Math.sin(t * 0.06 + i * 2.1) * 7;
        const p = 0.4 + 0.6 * Math.sin(t * 0.13 + i * 1.9);
        g.fill(255, 246, 156, Math.round(180 * w.night * p));
        g.circle(fx, fy, 3.5);
        g.fill(255, 255, 232, Math.round(230 * w.night * p));
        g.rect(Math.round(fx), Math.round(fy), 1, 1);
      }
    }

    if (ctx) ctx.globalCompositeOperation = 'source-over';
    g.pop();
  }

  /** Éclairage additif chaleureux dans la chambre : plus il fait nuit, plus les lampes, guirlandes et écrans rayonnent ! */
  drawRoomLighting(g) {
    const w = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getWeights('auto') : { night: 0, lantern: 0 };
    const n = w.night || 0;
    const sb = Math.min(1, (w.lantern || 0) * 0.85 + n * 0.5);
    if (sb < 0.05) return;

    const t = frameCount;
    const ctx = g.drawingContext;
    const boost = 0.7 + n * 0.85;

    g.push();
    g.noStroke();
    // Ambiance nocturne douce dans la chambre (garde la pièce lisible et ultra cozy)
    if (n > 0.02) {
      g.fill(26, 24, 62, Math.round(115 * n));
      g.rect(30, 26, 420, 228);
    } else {
      g.fill(255, 184, 118, Math.round(28 * sb));
      g.rect(30, 26, 420, 228);
    }

    // Lumières additives qui illuminent réellement la pièce !
    if (ctx) ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, rgb, mult = 1) => {
      const a = sb * boost * mult;
      g.fill(rgb[0], rgb[1], rgb[2], Math.min(255, Math.round(30 * a)));
      g.circle(x, y, r * 2.3);
      g.fill(rgb[0], rgb[1], rgb[2], Math.min(255, Math.round(54 * a)));
      g.circle(x, y, r * 1.25);
      g.fill(255, 252, 230, Math.min(255, Math.round(78 * a)));
      g.circle(x, y, r * 0.45);
    };

    const flick = 0.93 + Math.sin(t * 0.09) * 0.07;
    // 1. Lampe Pompompurin sur le bureau (grand halo doré chaud)
    glow(352, 84, 46, [255, 220, 128], flick * 1.15);
    // 2. Veilleuse boîte à musique "14•01•05" près du lit (lueur rose-dorée apaisante)
    glow(134, 92, 42, [255, 198, 178], 1.0);
    // 3. Écran TV Nintendo Switch (lueur bleu-pastel douce sur le tapis Miffy)
    const tvFlick = 0.92 + Math.sin(t * 0.21) * 0.08;
    glow(307, 74, 48, [168, 218, 255], tvFlick * 0.95);
    // 4. Écran du bureau de code
    glow(392, 80, 28, [255, 228, 176], 0.8);

    // 5. Guirlande de petites lumières pastel au plafond qui s'illumine la nuit !
    const bulbs = [
      [58, 34, [255, 196, 214]], [104, 38, [255, 232, 138]], [152, 34, [168, 224, 255]],
      [200, 38, [255, 196, 214]], [248, 34, [255, 232, 138]], [296, 38, [168, 224, 255]],
      [344, 34, [255, 196, 214]], [392, 38, [255, 232, 138]], [430, 34, [168, 224, 255]]
    ];
    for (let i = 0; i < bulbs.length; i++) {
      const [bx, by, col] = bulbs[i];
      const tw = 0.82 + Math.sin(t * 0.1 + i * 1.1) * 0.18;
      glow(bx, by, 14, col, tw * 0.78);
    }

    if (ctx) ctx.globalCompositeOperation = 'source-over';
    g.pop();
  }

  mousePressed(mx, my) {
    if (this.isSleeping) { this.wakeUpFromBed(); return; }
    if (this.promptTrigger) this.interact(this.promptTrigger.id);
    else if (this.moo) this.moo.setTarget(mx, my);
  }

  keyPressed(k, kc) {
    if (this.isSleeping) {
      if (k === ' ' || kc === ENTER) this.wakeUpFromBed();
      return;
    }
    if ((k === ' ' || kc === ENTER) && this.promptTrigger) this.interact(this.promptTrigger.id);
  }
}
