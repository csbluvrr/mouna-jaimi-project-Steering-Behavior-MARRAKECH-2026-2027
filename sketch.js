/**
 * Point d'entrée principal de Moo's Funfair.
 * Le buffer interne garde des pixels carrés 1:1 (hauteur 272px, largeur adaptée au ratio
 * de la fenêtre sans jamais étirer l'image) :
 * - En mode fenêtré large : révèle du décor sur les côtés au lieu de bandes noires.
 * - En plein écran (16:9) : revient exactement au cadrage classique 480x272 (et la caméra
 *   du Hub suit Moo si le joueur marche vers les prairies latérales).
 */
const BUFFER_W = 480;
const BUFFER_H = 272;

let g; // Buffer pixel-art interne (viewW x viewH)
let displayScale = 3;

// Objet central partagé par toutes les scènes
const game = {
  assets: null,
  save: null,
  sound: null,
  scenes: null,
  pauseMenu: null,
  viewW: BUFFER_W,
  viewH: BUFFER_H,
  offsetX: 0,
  offsetY: 0,

  /**
   * Convertit la position de la souris vers les coordonnées du buffer.
   * - Pour les scènes à caméra large (Hub) : coordonnées écran dans [0..viewW, 0..viewH].
   * - Pour les scènes centrées 480x272 : coordonnées locales dans [0..480, 0..272].
   */
  getMouseBufferPos() {
    const rawX = (mouseX / Math.max(1, width)) * this.viewW;
    const rawY = (mouseY / Math.max(1, height)) * this.viewH;
    const cur = this.scenes ? this.scenes.current : null;
    if (cur && cur.usesWideCamera) {
      return { mx: rawX, my: rawY };
    }
    return {
      mx: rawX - this.offsetX,
      my: rawY - this.offsetY
    };
  }
};

/**
 * Calcule la taille du canvas (plein écran sans bandes) ET la résolution logique
 * du buffer pixel-art pour garantir des pixels strictement carrés (aucun étirement).
 */
function computeViewportLayout() {
  const winW = Math.max(1, window.innerWidth);
  const winH = Math.max(1, window.innerHeight);
  const winAspect = winW / winH;
  const baseAspect = BUFFER_W / BUFFER_H;

  let viewW = BUFFER_W;
  let viewH = BUFFER_H;

  if (winAspect >= baseAspect) {
    // Fenêtre plus large que 480:272 -> on élargit la vue logique (décor sur les côtés)
    viewH = BUFFER_H;
    viewW = Math.min(720, Math.max(BUFFER_W, Math.round(BUFFER_H * winAspect)));
    displayScale = winH / viewH;
  } else {
    // Fenêtre plus haute que 480:272 -> on agrandit verticalement sans écraser
    viewW = BUFFER_W;
    viewH = Math.min(420, Math.max(BUFFER_H, Math.round(BUFFER_W / winAspect)));
    displayScale = winW / viewW;
  }

  game.viewW = viewW;
  game.viewH = viewH;
  game.offsetX = Math.floor((viewW - BUFFER_W) / 2);
  game.offsetY = Math.floor((viewH - BUFFER_H) / 2);

  return { canvasW: winW, canvasH: winH, viewW, viewH };
}

function rebuildOffscreenBuffer(viewW, viewH) {
  if (g && g.width === viewW && g.height === viewH) return;
  if (g) g.remove();
  g = createGraphics(viewW, viewH);
  g.hide();
  g.pixelDensity(1);
  applyPixelCrispness();
}

/**
 * Remplit les marges latérales des mini-jeux / écran titre avec une bordure prairie
 * assortie à Sprout Lands lorsqu'on est en mode fenêtré large (zéro bande noire).
 */
function drawCozySideDecor(buf) {
  const ox = game.offsetX;
  const oy = game.offsetY;
  const vw = game.viewW;
  const vh = game.viewH;
  const skyMood = game.save && game.save.data.skyMood === 'sunset' ? 'sunset' : 'day';

  // Prairie pastel Sprout Lands + ciel parallaxe en haut (y = 0..94)
  buf.background(156, 204, 102);
  if (typeof SkyBackdrop !== 'undefined' && game.assets && game.assets.ready) {
    SkyBackdrop.draw(buf, game.assets, skyMood, vw, 0, oy);
    SkyBackdrop.drawHorizonBlend(buf, skyMood, 0, vw, oy + 94);
  }

  // Touffes d'herbe et fleurs discrètes sur les bandes latérales (sous l'horizon)
  const assets = game.assets;
  if (assets && assets.ready) {
    const treeRound = assets.getSprite('tree_round');
    const treeApple = assets.getSprite('tree_apple');
    const bush = assets.getSprite('bush_berry');
    const flowerY = assets.getSprite('flower_yellow');
    const flowerP = assets.getSprite('flower_pink');
    const mush = assets.getSprite('mush_red');

    // Décor à gauche
    if (ox > 8) {
      if (treeApple) buf.image(treeApple, Math.max(2, ox - 34), oy + 68);
      if (treeRound) buf.image(treeRound, Math.max(2, ox - 38), oy + 124);
      if (bush) buf.image(bush, Math.max(2, ox - 40), oy + 214);
      if (flowerP) buf.image(flowerP, Math.max(4, ox - 20), oy + 110);
      if (flowerY) buf.image(flowerY, Math.max(4, ox - 26), oy + 178);
      if (mush) buf.image(mush, Math.max(4, ox - 18), oy + 246);
    }

    // Décor à droite
    if (ox > 8) {
      const rx = ox + BUFFER_W;
      if (treeRound) buf.image(treeRound, rx + 8, oy + 68);
      if (treeApple) buf.image(treeApple, rx + 10, oy + 126);
      if (bush) buf.image(bush, rx + 6, oy + 214);
      if (flowerY) buf.image(flowerY, rx + 14, oy + 112);
      if (flowerP) buf.image(flowerP, rx + 18, oy + 180);
      if (mush) buf.image(mush, rx + 12, oy + 246);
    }
  }

  // Cadre bois fin séparant proprement le mini-jeu de la bordure prairie
  buf.push();
  buf.noFill();
  buf.stroke(107, 75, 91);
  buf.strokeWeight(2);
  buf.rect(ox - 1, oy - 1, BUFFER_W + 2, BUFFER_H + 2);
  buf.pop();
}

function applyPixelCrispness() {
  noSmooth();
  if (drawingContext) {
    drawingContext.imageSmoothingEnabled = false;
  }
  if (g && g.drawingContext) {
    g.noSmooth();
    g.drawingContext.imageSmoothingEnabled = false;
  }
}

/** Verrouille Échap en plein écran (Chrome/Opera/Edge) : un appui court ouvre le livre-menu, un appui long (natif navigateur) quitte le plein écran. */
async function lockEscapeInFullscreen() {
  if (navigator.keyboard && typeof navigator.keyboard.lock === 'function') {
    try {
      await navigator.keyboard.lock(['Escape']);
    } catch (err) {
      console.warn('Keyboard Lock (Escape) non accordé par le navigateur :', err);
    }
  }
}

function unlockEscapeFromFullscreen() {
  if (navigator.keyboard && typeof navigator.keyboard.unlock === 'function') {
    try {
      navigator.keyboard.unlock();
    } catch (e) {}
  }
}

async function toggleFullscreen() {
  if (!document.fullscreenElement) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await lockEscapeInFullscreen();
    } catch (err) {
      console.warn('Fullscreen refusé :', err);
    }
  } else {
    unlockEscapeFromFullscreen();
    document.exitFullscreen().catch(() => {});
  }
}

/** Ouvre/ferme le menu livre (ou ferme un sous-panneau éventuel). */
function triggerMenuToggle() {
  if (!game.assets || !game.assets.ready) return;
  const cur = game.scenes ? game.scenes.current : null;
  if (cur && cur.showCredits) {
    cur.showCredits = false;
    return;
  }
  if (cur && cur.prizeShop && cur.prizeShop.open) {
    cur.prizeShop.close();
    return;
  }
  if (cur && cur.activeDialogue) {
    cur.activeDialogue = null;
    return;
  }
  if (cur && cur.mapOverlay) {
    cur.mapOverlay = false;
    return;
  }
  if (cur && cur.overlay) {
    cur.overlay = false;
    return;
  }
  if (game.pauseMenu) {
    game.pauseMenu.toggle();
  }
}

function setupFullscreenButton() {
  const btn = document.getElementById('fullscreen-btn');
  if (!btn) return;

  const updateLabel = () => {
    const isFS = Boolean(document.fullscreenElement);
    btn.innerHTML = '<kbd>F</kbd>' + (isFS ? 'Exit Fullscreen' : 'Fullscreen');
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFullscreen();
  });

  // Raccourcis cliquables du Hub (même style Sprout Lands que Fullscreen)
  const bindHubBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!game.assets || !game.assets.ready) return;
      fn();
    });
  };
  const updateRunBtnLabel = () => {
    const runEl = document.getElementById('btn-run');
    if (!runEl) return;
    const isRun = Boolean(game.save && game.save.data && game.save.data.autoSprint);
    runEl.innerHTML = isRun ? '<kbd>Shift</kbd>Run: ON' : '<kbd>Shift</kbd>Walk';
  };
  const toggleRunMode = () => {
    if (!game.save || !game.save.data) return;
    game.save.data.autoSprint = !game.save.data.autoSprint;
    game.save.save();
    updateRunBtnLabel();
    if (game.sound) game.sound.playSfx('ui_click', 0.55);
  };
  bindHubBtn('btn-run', () => toggleRunMode());
  bindHubBtn('btn-menu', () => triggerMenuToggle());
  bindHubBtn('btn-debug', () => {
    Vehicle.debug = !Vehicle.debug;
    if (game.sound) game.sound.playSfx('ui_click', 0.6);
  });
  bindHubBtn('btn-map', () => {
    const cur = game.scenes ? game.scenes.current : null;
    if (cur && game.scenes.currentName === 'hub') {
      cur.overlay = false;
      cur.mapOverlay = !cur.mapOverlay;
      if (game.sound) game.sound.playSfx('ui_click', 0.6);
    }
  });
  bindHubBtn('btn-games', () => {
    const cur = game.scenes ? game.scenes.current : null;
    if (cur && game.scenes.currentName === 'hub') {
      cur.mapOverlay = false;
      cur.overlay = !cur.overlay;
      if (game.sound) game.sound.playSfx('ui_click', 0.6);
    }
  });

  // Bouton & modale Controls (?) disponibles dans chaque mini-jeu
  const MINI_GAME_CONTROLS = {
    derby: {
      title: 'BUNNY DERBY — CONTROLS',
      goal: 'Pick a racing bunny to cheer on, or train AI neural-net bunnies in the Training Barn!',
      rows: [
        ['Click', 'Select Race Day / Training Barn or pick a bunny'],
        ['Space / Click', 'Start race & cheer boost for your bunny'],
        ['H', 'Toggle AI Steering Vectors & Sensors'],
        ['Tab', 'Open Book Menu / Pause']
      ]
    },
    snake: {
      title: 'POKEMOO FEAST!! — CONTROLS',
      goal: 'Guide your growing Caterpie to eat berries & Scorbunnies while dodging Gengar and the walls!',
      rows: [
        ['Mouse / WASD / Arrows', 'Steer Caterpie around the garden'],
        ['H', 'Toggle Steering Debug Vectors'],
        ['Tab', 'Open Book Menu / Pause']
      ]
    },
    ducklings: {
      title: 'CATCH THE PURINS! — CONTROLS',
      goal: 'Gently herd the flocking Pompompurins into the fenced farm pen and keep Grumpy Goose away!',
      rows: [
        ['WASD / Arrows', 'Move Moo to guide the Purins'],
        ['H', 'Toggle Boids Flocking Vectors'],
        ['Tab', 'Open Book Menu / Pause']
      ]
    },
    fox: {
      title: 'THE LEGEND OF MOO — CONTROLS',
      goal: 'Battle Hua Cheng the Fox Mage across 3 temple stages! Dodge fireballs and strike with your boomerang.',
      rows: [
        ['WASD / Arrows', 'Move Moo & dodge fireballs'],
        ['Space / Click', 'Throw Boomerang at Hua Cheng'],
        ['H (then 1-3)', 'Toggle Debug Mode & Stage Picker'],
        ['Tab', 'Open Book Menu / Pause']
      ]
    }
  };

  const ctrlModal = document.getElementById('controls-modal');
  const ctrlTitle = document.getElementById('controls-title');
  const ctrlGoal = document.getElementById('controls-goal');
  const ctrlList = document.getElementById('controls-list');
  const ctrlBtn = document.getElementById('controls-btn');
  const ctrlClose = document.getElementById('controls-close');

  const closeControlsModal = () => {
    if (!ctrlModal) return;
    ctrlModal.classList.remove('open');
    ctrlModal.setAttribute('aria-hidden', 'true');
  };

  const openControlsModal = () => {
    const curName = game.scenes ? game.scenes.currentName : null;
    const cfg = MINI_GAME_CONTROLS[curName];
    if (!cfg || !ctrlModal) return;
    if (ctrlTitle) ctrlTitle.textContent = cfg.title;
    if (ctrlGoal) ctrlGoal.textContent = cfg.goal;
    if (ctrlList) {
      ctrlList.innerHTML = '';
      cfg.rows.forEach(([keyLabel, desc]) => {
        const row = document.createElement('div');
        row.className = 'controls-row';
        const kSpan = document.createElement('span');
        kSpan.className = 'controls-key';
        kSpan.textContent = keyLabel;
        const dSpan = document.createElement('span');
        dSpan.textContent = desc;
        row.appendChild(kSpan);
        row.appendChild(dSpan);
        ctrlList.appendChild(row);
      });
    }
    ctrlModal.classList.add('open');
    ctrlModal.setAttribute('aria-hidden', 'false');
    if (game.sound) game.sound.playSfx('ui_click', 0.7);
  };

  const toggleControlsModal = () => {
    if (!ctrlModal) return;
    if (ctrlModal.classList.contains('open')) {
      closeControlsModal();
      if (game.sound) game.sound.playSfx('ui_click', 0.6);
    } else {
      openControlsModal();
    }
  };

  if (ctrlBtn) {
    ctrlBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleControlsModal();
      ctrlBtn.blur();
    });
  }
  if (ctrlClose) {
    ctrlClose.addEventListener('click', (e) => {
      e.stopPropagation();
      closeControlsModal();
      if (game.sound) game.sound.playSfx('ui_click', 0.6);
    });
  }
  if (ctrlModal) {
    ctrlModal.addEventListener('click', (e) => {
      if (e.target === ctrlModal) closeControlsModal();
    });
  }

  // Modale de bienvenue à la première entrée dans le Hub
  const welcomeModal = document.getElementById('welcome-modal');
  const welcomeClose = document.getElementById('welcome-close');
  const closeWelcomeModal = () => {
    if (!welcomeModal) return;
    welcomeModal.classList.remove('open');
    welcomeModal.setAttribute('aria-hidden', 'true');
  };
  if (welcomeClose) {
    welcomeClose.addEventListener('click', (e) => {
      e.stopPropagation();
      closeWelcomeModal();
      if (game.sound) game.sound.playSfx('ui_click', 0.7);
    });
  }
  if (welcomeModal) {
    welcomeModal.addEventListener('click', (e) => {
      if (e.target === welcomeModal) {
        closeWelcomeModal();
        if (game.sound) game.sound.playSfx('ui_click', 0.6);
      }
    });
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      lockEscapeInFullscreen();
    } else {
      unlockEscapeFromFullscreen();
    }
    updateLabel();
    setTimeout(windowResized, 60);
  });

  // Ré-appliquer le verrou Échap si la fenêtre reprend le focus en plein écran
  window.addEventListener('focus', () => {
    if (document.fullscreenElement) lockEscapeInFullscreen();
  });

  // Gestion native en phase capture pour F (geste utilisateur garanti) et Échap (menu livre immédiat)
  window.addEventListener('keydown', (e) => {
    if (!game.assets || !game.assets.ready) return;

    // Si la modale de bienvenue est ouverte : Space / Enter / Escape la ferme proprement
    if (welcomeModal && welcomeModal.classList.contains('open')) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeWelcomeModal();
        if (game.sound) game.sound.playSfx('ui_click', 0.7);
      }
      return;
    }

    // Touche Shift : bascule Marche / Course (toggle)
    if (e.key === 'Shift' && !e.repeat) {
      const tag = e.target && e.target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        toggleRunMode();
        return;
      }
    }

    // Touche F : plein écran natif (hors champs texte)
    if ((e.key === 'f' || e.key === 'F') && !e.repeat) {
      const tag = e.target && e.target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
    }

    // Touche C : affiche/masque les contrôles dans un mini-jeu
    if ((e.key === 'c' || e.key === 'C') && !e.repeat) {
      const tag = e.target && e.target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        const curName = game.scenes ? game.scenes.currentName : null;
        if (curName && curName !== 'hub' && curName !== 'title' && curName !== 'house') {
          e.preventDefault();
          toggleControlsModal();
          return;
        }
      }
    }

    // Touche Tab : ouvre/ferme le livre-menu (Pause) partout dans le jeu !
    if (e.key === 'Tab') {
      const tag = e.target && e.target.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) triggerMenuToggle();
        return;
      }
    }

    // Touche Échap : ferme les modales ouvertes (Controls, Brain Inspector, Fontaine à vœux)
    if (e.key === 'Escape') {
      if (ctrlModal && ctrlModal.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        closeControlsModal();
        if (game.sound) game.sound.playSfx('ui_click', 0.6);
        return;
      }
      const biModal = document.getElementById('brain-inspector-modal');
      if (biModal && biModal.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        const cur = game.scenes ? game.scenes.current : null;
        if (cur && typeof cur.closeBrainInspector === 'function') cur.closeBrainInspector();
        else biModal.classList.remove('open');
        return;
      }
      const pbModal = document.getElementById('photobooth-modal');
      if (pbModal && pbModal.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        if (game.photoBooth) game.photoBooth.closeModal();
        else pbModal.classList.remove('open');
        return;
      }
      const wishModal = document.getElementById('wish-modal');
      if (wishModal && wishModal.classList.contains('open')) {
        e.preventDefault();
        e.stopPropagation();
        wishModal.classList.remove('open');
        const cur = game.scenes ? game.scenes.current : null;
        if (cur) cur.wishModalOpen = false;
        return;
      }
    }
  }, true);

  updateLabel();
  setTimeout(updateRunBtnLabel, 120);
}

function setup() {
  // Backend CPU pour TensorFlow.js (comme l'exemple 9 du cours : évite les blocages WebGL)
  if (typeof tf !== 'undefined' && typeof tf.setBackend === 'function') {
    tf.setBackend('cpu').catch(() => {});
  }

  // pixelDensity(1) + nearest-neighbor : pixel-art 100% net et 3-4x plus rapide à 60 FPS !
  pixelDensity(1);
  const vp = computeViewportLayout();
  createCanvas(vp.canvasW, vp.canvasH);
  applyPixelCrispness();

  // Buffer interne basse résolution (pixels carrés 1:1, aucun lissage)
  rebuildOffscreenBuffer(vp.viewW, vp.viewH);

  setupFullscreenButton();

  game.save = new SaveManager();
  game.assets = new AssetManager();
  game.sound = new SoundManager(ASSET_BASE);
  game.scenes = new SceneManager();
  game.pauseMenu = new PauseMenu(game);
  game.photoBooth = new PhotoBooth(game);

  // Enregistrement de toutes les scènes du jeu (Title, Hub et les 4 mini-jeux)
  game.scenes.register('title', new TitleScene(game));
  game.scenes.register('hub', new HubScene(game));
  game.scenes.register('snake', new SnakeScene(game));
  game.scenes.register('ducklings', new DucklingScene(game));
  game.scenes.register('derby', new DerbyScene(game));
  game.scenes.register('fox', new FoxScene(game));
  game.scenes.register('house', new HouseScene(game));

  // Chargement des ressources puis ouverture de l'écran titre
  game.assets.loadAll(() => {
    game.scenes.switchTo('title');
  });
}

function draw() {
  if (drawingContext && drawingContext.imageSmoothingEnabled) {
    drawingContext.imageSmoothingEnabled = false;
  }
  PixelUI.beginFrame();

  if (!game.assets.ready) {
    g.background(140, 178, 128);
    g.fill(247, 235, 170);
    g.noStroke();
    g.textAlign(CENTER, CENTER);
    g.textSize(14);
    g.text("Loading Moo's Funfair...", game.viewW / 2, game.viewH / 2);
    image(g, 0, 0, width, height);
    return;
  }

  // Met le jeu en pause tant que le menu Échap, la modale Controls ou la modale de bienvenue est ouvert
  const controlsModalEl = document.getElementById('controls-modal');
  const welcomeModalEl = document.getElementById('welcome-modal');
  const controlsOpen = Boolean(controlsModalEl && controlsModalEl.classList.contains('open'));
  const welcomeOpen = Boolean(welcomeModalEl && welcomeModalEl.classList.contains('open'));
  if ((!game.pauseMenu || !game.pauseMenu.open) && !controlsOpen && !welcomeOpen) {
    game.scenes.update();
  }

  const cur = game.scenes.current;
  const hubShortEl = document.getElementById('hub-shortcuts');
  if (hubShortEl) {
    const showHubShortcuts = game.scenes.currentName === 'hub' && (!game.pauseMenu || !game.pauseMenu.open);
    hubShortEl.style.display = showHubShortcuts ? 'flex' : 'none';
  }
  // Dans un mini-jeu, le bouton plein écran & Controls descendent en bas à droite (ne cachent plus le HUD du jeu)
  const inGame = ['derby', 'snake', 'ducklings', 'fox'].includes(game.scenes.currentName);
  if (inGame !== game._inGameClass) {
    game._inGameClass = inGame;
    document.body.classList.toggle('in-game', inGame);
    if (!inGame && controlsModalEl) {
      controlsModalEl.classList.remove('open');
      controlsModalEl.setAttribute('aria-hidden', 'true');
    }
  }
  if (cur && cur.usesFullResCanvas && typeof cur.drawFullRes === 'function') {
    // Scène plein écran haute définition (ex: Écran Titre Switch sans pixellisation)
    cur.drawFullRes(width, height);
    g.clear();
    if (game.scenes.current === cur) {
      game.scenes.draw(g);
    }
  } else if (cur && cur.usesWideCamera) {
    // Scène à caméra large (Hub) : dessine directement sur toute la largeur viewW x viewH
    game.scenes.draw(g);
  } else {
    // Scènes 480x272 centrées avec bordure prairie chaleureuse sur les côtés
    if (game.offsetX > 0 || game.offsetY > 0) {
      drawCozySideDecor(g);
    }
    g.push();
    g.translate(game.offsetX, game.offsetY);
    game.scenes.draw(g);
    g.pop();
  }

  // Voile de transition fluide entre scènes (valide d'abord la couche scène + ses textes HD)
  if (game.scenes && typeof game.scenes.drawTransitionOverlay === 'function' && game.scenes.transPhase !== 'IDLE') {
    PixelUI.flushLayer(g);
    game.scenes.drawTransitionOverlay(g, game.viewW, game.viewH);
  }

  // Menu livre global dessiné par-dessus une couche propre (recouvre 100% des textes HD dessous !)
  if (game.pauseMenu && game.pauseMenu.open) {
    PixelUI.flushLayer(g);
    game.pauseMenu.draw(g);
  }

  image(g, 0, 0, width, height);

  // Rendu natif HD des textes de la couche supérieure
  PixelUI.flushText(width / Math.max(1, game.viewW), height / Math.max(1, game.viewH));
}

function windowResized() {
  const vp = computeViewportLayout();
  resizeCanvas(vp.canvasW, vp.canvasH);
  rebuildOffscreenBuffer(vp.viewW, vp.viewH);
  applyPixelCrispness();
}

function mousePressed(event) {
  if (!game.assets.ready) return;
  // Ignorer les clics sur les boutons HUD haut-droite, les modales ou les panneaux latéraux
  if (event && event.target && (
    event.target.id === 'fullscreen-btn' ||
    event.target.closest('#hud-controls') ||
    event.target.closest('#wish-modal') ||
    event.target.closest('#controls-modal') ||
    event.target.closest('#welcome-modal') ||
    event.target.closest('#photobooth-modal') ||
    event.target.closest('#brain-inspector-modal') ||
    event.target.closest('#derby-panel') ||
    event.target.closest('.debug-side-panel')
  )) {
    return;
  }

  // Si le menu Échap est ouvert, il intercepte les clics
  if (game.pauseMenu && game.pauseMenu.open) {
    const rawX = (mouseX / Math.max(1, width)) * game.viewW;
    const rawY = (mouseY / Math.max(1, height)) * game.viewH;
    game.pauseMenu.mousePressed(rawX, rawY);
    return;
  }

  const { mx, my } = game.getMouseBufferPos();
  const cur = game.scenes.current;
  if (cur && cur.usesWideCamera) {
    if (mx < 0 || mx > game.viewW || my < 0 || my > game.viewH) return;
  } else {
    if (mx < 0 || mx > BUFFER_W || my < 0 || my > BUFFER_H) return;
  }
  game.scenes.mousePressed(mx, my);
}

function keyPressed() {
  if (!game.assets.ready) return;

  // Si le joueur tape dans un champ texte (ex: Fontaine à Vœux), laisser le navigateur gérer !
  const activeTag = document.activeElement && document.activeElement.tagName;
  if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
    return true;
  }

  // F et Tab sont gérés en phase capture native
  if (key === 'f' || key === 'F' || key === 'Tab' || keyCode === 9) {
    return false;
  }

  // Si la Cabine Photo est ouverte, Espace déclenche la photo et bloque les raccourcis du jeu
  if (game.photoBooth && game.photoBooth.open) {
    if (key === ' ' || keyCode === 32) {
      if (game.photoBooth.mode === 'PREVIEW') game.photoBooth.enterLiveMode();
      else game.photoBooth.startCountdown();
    }
    return false;
  }

  // Touche M : ouvre/ferme la Carte (Park Map) dans le Hub, ou le Menu ailleurs
  if (key === 'm' || key === 'M') {
    const cur = game.scenes ? game.scenes.current : null;
    if (cur && game.scenes.currentName === 'hub' && (!game.pauseMenu || !game.pauseMenu.open)) {
      game.scenes.keyPressed(key, keyCode);
    } else {
      triggerMenuToggle();
    }
    return false;
  }

  // Touche H : bascule globale du mode debug des Steering Behaviors (évite conflit avec D/WASD)
  if (key === 'h' || key === 'H') {
    Vehicle.debug = !Vehicle.debug;
  }

  // Si le menu Échap est ouvert, la navigation clavier reste dans le menu
  if (game.pauseMenu && game.pauseMenu.open) {
    game.pauseMenu.keyPressed(key, keyCode);
    return false;
  }

  game.scenes.keyPressed(key, keyCode);
  return false;
}
