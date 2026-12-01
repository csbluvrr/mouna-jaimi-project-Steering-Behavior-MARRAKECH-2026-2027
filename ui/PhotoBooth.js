/**
 * Cabine Photo (Photo Booth) interactive de Moo's Funfair !
 * Remplace l'ancien stand Rings : permet à Moo (avec ses vrais cosmétiques équipés !)
 * de prendre des photos rigolotes façon Polaroid avec tous les PNJ nommés du parc
 * (invités spéciaux, mascottes et boss — hors villageois génériques).
 * Inclut poses délirantes, décors pastel, compte à rebours 3-2-1 FLASH,
 * téléchargement PNG et galerie pellicule de la session !
 */
class PhotoBooth {
  constructor(game) {
    this.game = game;
    this.open = false;

    // Liste des 17 personnages nommés (pas les villageois aléatoires)
    // hatY / eyeY / mustacheY / faceX / propScale / flipX mesurés au pixel près sur chaque spritesheet !
    this.characters = [
      {
        id: 'zaynab', name: 'Zaynab', tag: 'Bestie',
        sheet: 'characters/npcs/guests/zaynab_sheet.png', w: 32, h: 36,
        idleCol: 3, idleRow: 0, poseCol: 3, poseRow: 3, scale: 3,
        hatY: -38, eyeY: -6, mustacheY: 6, faceX: 0, propScale: 0.78,
        captions: ['Besties at Moo\'s Fair!! ♥', 'Say less, strike a pose!', 'Next stop: Kuromi farm!']
      },
      {
        id: 'leon', name: 'Leon S. Kennedy', tag: 'RE4',
        sheet: 'characters/npcs/guests/leon_sheet.png', w: 32, h: 36,
        idleCol: 3, idleRow: 0, poseCol: 3, poseRow: 3, scale: 3,
        hatY: -38, eyeY: -11, mustacheY: 0, faceX: 0, propScale: 0.78,
        captions: ['No Ganados, just vibes.', 'Where\'s everyone going? Photo booth!', 'Backflipping into frame!']
      },
      {
        id: 'merchant', name: 'The Merchant', tag: 'Shopkeep',
        sheet: 'characters/npcs/guests/merchant_idle.png', w: 32, h: 36,
        idleCol: 2, idleRow: 0, poseCol: 3, poseRow: 0, scale: 3,
        hatY: -41, eyeY: -11, mustacheY: 1, faceX: 0, propScale: 0.8,
        captions: ['Say cheese, stranger! Heh heh...', 'Got a rare pic for ya, stranger!', 'Heh heh heh... Thank ya!']
      },
      {
        id: 'chopper', name: 'Chopper', tag: 'One Piece',
        sheet: 'characters/npcs/guests/chopper_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.1,
        hatY: -21, eyeY: 13, mustacheY: 24, faceX: 0, propScale: 0.72,
        captions: ['COTTON CANDY SELFIE!!', 'Calling me cute won\'t make me happy~!', 'Best doctor at the fair!']
      },
      {
        id: 'luffy', name: 'Luffy', tag: 'One Piece',
        sheet: 'characters/npcs/guests/luffy_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.1,
        hatY: -32, eyeY: -7, mustacheY: 2, faceX: 0, propScale: 0.75,
        captions: ['Shishishi! Where\'s the meat?!', 'King of the Photo Booth!!', 'Sugoi!! Take another one!']
      },
      {
        id: 'zoro', name: 'Zoro', tag: 'One Piece',
        sheet: 'characters/npcs/guests/zoro_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 1, poseRow: 0, scale: 3.1,
        hatY: -30, eyeY: -7, mustacheY: 2, faceX: 0, propScale: 0.75,
        captions: ['Wait... how\'d I get in this photo?', 'Which way is the Sunny?!', 'I\'m NOT lost. Say cheese.']
      },
      {
        id: 'law', name: 'Law', tag: 'One Piece',
        sheet: 'characters/npcs/guests/law_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 1, poseRow: 0, scale: 3.1,
        hatY: -32, eyeY: -4, mustacheY: 6, faceX: 0, propScale: 0.75,
        captions: ['Don\'t tell Straw Hat I smiled.', 'ROOM: Photo Shambles!', 'Hmph... Nice framing, Moo.']
      },
      {
        id: 'perona', name: 'Perona', tag: 'One Piece',
        sheet: 'characters/npcs/guests/perona_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.1,
        hatY: -33, eyeY: 1, mustacheY: 12, faceX: 0, propScale: 0.72,
        captions: ['Horohorohoro! Too cute!', 'Almost as cute as my Hollows!', 'Pastel princesses! ♥']
      },
      {
        id: 'kris', name: 'Kris', tag: 'Deltarune',
        sheet: 'characters/npcs/guests/kris_act_drink.png', w: 32, h: 36,
        idleCol: 0, idleRow: 0, poseCol: 1, poseRow: 0, scale: 3,
        hatY: -35, eyeY: -12, mustacheY: -3, faceX: 0, propScale: 0.76,
        captions: ['* (Kris struck a mysterious pose.)', '* (You feel filled with photogenic power.)', '* (Kris holds up a peace sign.)']
      },
      {
        id: 'ralsei', name: 'Ralsei', tag: 'Deltarune',
        sheet: 'characters/npcs/guests/ralsei_act_cheer.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 1, poseRow: 0, scale: 3.1,
        hatY: -30, eyeY: -5, mustacheY: 6, faceX: 0, propScale: 0.76,
        captions: ['Say cheese, Moo! ♥', 'Let\'s bake a cake after this!', 'Fluffy boys & bunnies!']
      },
      {
        id: 'susie', name: 'Susie', tag: 'Deltarune',
        sheet: 'characters/npcs/guests/susie_act_laugh.png', w: 32, h: 34,
        idleCol: 0, idleRow: 0, poseCol: 1, poseRow: 0, scale: 3,
        hatY: -35, eyeY: -17, mustacheY: -6, faceX: 0, propScale: 0.78,
        captions: ['Heh, we look AWESOME!', 'Make a scary face! ...or cute.', 'Fun Gang + Moo = unbeatable!']
      },
      {
        id: 'link', name: 'Link', tag: 'Hyrule',
        sheet: 'characters/npcs/guests/link_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 3, poseRow: 0, scale: 3.1, flipX: true,
        hatY: -30, eyeY: -4, mustacheY: 7, faceX: -9, propScale: 0.7,
        captions: ['HYAAH! *peace sign*', 'Hup! Hut-hut! ★', '... *silently holds up boomerang*']
      },
      {
        id: 'niko', name: 'Niko', tag: 'OneShot',
        sheet: 'characters/npcs/guests/niko_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.1, flipX: true,
        hatY: -30, eyeY: 4, mustacheY: 16, faceX: -9, propScale: 0.72,
        captions: ['Brighter than my Sun! ★', 'Pancakes after this, Moo?', 'Whoa, the flash is so bright!']
      },
      {
        id: 'knight', name: 'The Knight', tag: 'Hallownest',
        sheet: 'characters/npcs/guests/knight_walk.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.1, flipX: true,
        hatY: -21, eyeY: 9, mustacheY: 21, faceX: -6, propScale: 0.7,
        captions: ['... ♥', '*quietly tilts tiny horns*', 'No voice to say cheese.']
      },
      {
        id: 'wei_ying', name: 'Wei Ying', tag: 'MDZS Bunny',
        sheet: 'characters/animals/bunnies/bunny_wei_ying.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 0, poseRow: 0, scale: 3.3,
        hatY: -12, eyeY: 1, mustacheY: 12, faceX: 0, propScale: 0.65,
        captions: ['Lan Zhan! Smile for the camera!', '*Binky hop!* Best bunny pic!', 'Red ribbon club!! ♥']
      },
      {
        id: 'lan_zhan', name: 'Lan Zhan', tag: 'MDZS Bunny',
        sheet: 'characters/animals/bunnies/bunny_lan_zhan.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 0, poseRow: 0, scale: 3.3,
        hatY: -12, eyeY: 1, mustacheY: 12, faceX: 0, propScale: 0.65,
        captions: ['...Mn.', '*Quietly poses beside Moo.*', 'Gusu Lan approves this photo.']
      },
      {
        id: 'hua_cheng', name: 'Hua Cheng', tag: 'Fox Mage',
        sheet: 'characters/animals/fox/fox_new_sheet.png', w: 32, h: 32,
        idleCol: 0, idleRow: 0, poseCol: 2, poseRow: 0, scale: 3.2, flipX: true,
        hatY: 9, eyeY: 22, mustacheY: 31, faceX: -20, propScale: 0.62,
        captions: ['Even a Fox Mage loves a selfie.', 'Truce for a silly photo, Moo!', 'Watch out for the fire sparkles!']
      }
    ];

    this.poses = [
      { id: 'sparkles', label: 'Peace & Sparkles' },
      { id: 'tilt',     label: 'Goofy Tilt' },
      { id: 'jump',     label: 'Jump Shot!' },
      { id: 'shades',   label: 'Cool Shades' },
      { id: 'upside',   label: 'Upside-Down!' },
      { id: 'mustache', label: 'Silly Mustache' }
    ];

    this.backdrops = [
      { id: 'fireworks', label: 'Fireworks' },
      { id: 'sakura',    label: 'Sakura' },
      { id: 'starry',    label: 'Starry Night' },
      { id: 'cotton',    label: 'Cotton Candy' },
      { id: 'polka',     label: 'Retro Polka' },
      { id: 'sunset',    label: 'Golden Hour' }
    ];

    this.selectedCharIdx = 0;
    this.selectedPoseIdx = 0;
    this.selectedBgIdx = 0;

    // État de prise de vue : 'LIVE' | 'COUNTDOWN' | 'PREVIEW'
    this.mode = 'LIVE';
    this.countdownVal = 0;
    this.countdownTimer = null;
    this.flashAlpha = 0;
    this.animTick = 0;
    this.rafId = null;

    // Tampon p5 hors-écran pour capturer Moo avec tous ses cosmétiques équipés
    this.mooBuf = null;
    this.mooOutfitKey = '';

    // Dernier Polaroid capturé + galerie de la session
    this.currentDataUrl = null;
    this.currentCaption = '';
    this.gallery = [];

    this._wired = false;
  }

  /** Lie les événements DOM une seule fois. */
  ensureWired() {
    if (this._wired) return;
    this._wired = true;

    this.modalEl = document.getElementById('photobooth-modal');
    this.canvasEl = document.getElementById('pb-canvas');
    this.ctx = this.canvasEl ? this.canvasEl.getContext('2d') : null;
    this.charListEl = document.getElementById('pb-char-list');
    this.poseListEl = document.getElementById('pb-pose-list');
    this.bgListEl = document.getElementById('pb-bg-list');
    this.galleryEl = document.getElementById('pb-gallery');
    this.snapBtn = document.getElementById('pb-snap');
    this.shuffleBtn = document.getElementById('pb-shuffle');
    this.downloadBtn = document.getElementById('pb-download');
    this.retakeBtn = document.getElementById('pb-retake');
    this.closeBtn = document.getElementById('pb-close');
    this.statusEl = document.getElementById('pb-status');

    if (!this.modalEl || !this.canvasEl) return;

    this.buildSelectors();

    if (this.snapBtn) this.snapBtn.addEventListener('click', () => this.startCountdown());
    if (this.shuffleBtn) this.shuffleBtn.addEventListener('click', () => this.shuffleAll());
    if (this.downloadBtn) this.downloadBtn.addEventListener('click', () => this.downloadCurrent());
    if (this.retakeBtn) this.retakeBtn.addEventListener('click', () => this.enterLiveMode());
    if (this.closeBtn) this.closeBtn.addEventListener('click', () => this.closeModal());

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.closeModal();
    });
  }

  buildSelectors() {
    // 1. Boutons des personnages nommés
    if (this.charListEl) {
      this.charListEl.innerHTML = '';
      this.characters.forEach((ch, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-chip' + (idx === this.selectedCharIdx ? ' active' : '');
        btn.innerHTML = `<span class="pb-chip-name">${ch.name}</span><span class="pb-chip-tag">${ch.tag}</span>`;
        btn.addEventListener('click', () => {
          this.selectedCharIdx = idx;
          this.game.sound.playSfx('ui_click', 0.55);
          if (this.mode === 'PREVIEW') this.enterLiveMode();
          this.refreshActiveChips();
        });
        this.charListEl.appendChild(btn);
      });
    }

    // 2. Boutons des poses délirantes
    if (this.poseListEl) {
      this.poseListEl.innerHTML = '';
      this.poses.forEach((p, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-pill' + (idx === this.selectedPoseIdx ? ' active' : '');
        btn.textContent = p.label;
        btn.addEventListener('click', () => {
          this.selectedPoseIdx = idx;
          this.game.sound.playSfx('ui_click', 0.55);
          if (this.mode === 'PREVIEW') this.enterLiveMode();
          this.refreshActiveChips();
        });
        this.poseListEl.appendChild(btn);
      });
    }

    // 3. Boutons des décors
    if (this.bgListEl) {
      this.bgListEl.innerHTML = '';
      this.backdrops.forEach((bg, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pb-pill' + (idx === this.selectedBgIdx ? ' active' : '');
        btn.textContent = bg.label;
        btn.addEventListener('click', () => {
          this.selectedBgIdx = idx;
          this.game.sound.playSfx('ui_click', 0.55);
          if (this.mode === 'PREVIEW') this.enterLiveMode();
          this.refreshActiveChips();
        });
        this.bgListEl.appendChild(btn);
      });
    }
  }

  refreshActiveChips() {
    if (this.charListEl) {
      Array.from(this.charListEl.children).forEach((el, i) => el.classList.toggle('active', i === this.selectedCharIdx));
    }
    if (this.poseListEl) {
      Array.from(this.poseListEl.children).forEach((el, i) => el.classList.toggle('active', i === this.selectedPoseIdx));
    }
    if (this.bgListEl) {
      Array.from(this.bgListEl.children).forEach((el, i) => el.classList.toggle('active', i === this.selectedBgIdx));
    }
    this.updateActionButtons();
  }

  updateActionButtons() {
    const isPreview = this.mode === 'PREVIEW';
    const isCounting = this.mode === 'COUNTDOWN';
    if (this.snapBtn) {
      this.snapBtn.style.display = isPreview ? 'none' : '';
      this.snapBtn.disabled = isCounting;
    }
    if (this.shuffleBtn) this.shuffleBtn.disabled = isCounting;
    if (this.downloadBtn) this.downloadBtn.style.display = isPreview ? '' : 'none';
    if (this.retakeBtn) this.retakeBtn.style.display = isPreview ? '' : 'none';
    if (this.statusEl) {
      const ch = this.characters[this.selectedCharIdx];
      if (isCounting) {
        this.statusEl.textContent = 'Get ready... ' + this.countdownVal + '!';
      } else if (isPreview) {
        this.statusEl.textContent = 'Saved to filmstrip! Click Save PNG to download your Polaroid.';
      } else {
        this.statusEl.textContent = 'Posing with ' + ch.name + ' — pick a silly pose & press Snap!';
      }
    }
  }

  openModal() {
    this.ensureWired();
    if (!this.modalEl) return;
    this.open = true;
    this.modalEl.classList.add('open');
    this.modalEl.setAttribute('aria-hidden', 'false');
    this.enterLiveMode();
    this.refreshMooSnapshot();
    this.refreshActiveChips();
    this.renderGallery();
    this.startLoop();
  }

  closeModal() {
    if (!this.open) return;
    this.open = false;
    this.clearCountdown();
    this.stopLoop();
    if (this.modalEl) {
      this.modalEl.classList.remove('open');
      this.modalEl.setAttribute('aria-hidden', 'true');
    }
    this.game.sound.playSfx('ui_click', 0.5);
  }

  enterLiveMode() {
    this.clearCountdown();
    this.mode = 'LIVE';
    this.flashAlpha = 0;
    this.refreshMooSnapshot();
    this.updateActionButtons();
  }

  shuffleAll() {
    if (this.mode === 'COUNTDOWN') return;
    this.selectedCharIdx = Math.floor(Math.random() * this.characters.length);
    this.selectedPoseIdx = Math.floor(Math.random() * this.poses.length);
    this.selectedBgIdx = Math.floor(Math.random() * this.backdrops.length);
    this.game.sound.playSfx('ui_click', 0.65);
    this.enterLiveMode();
    this.refreshActiveChips();
    // Faire défiler doucement le personnage sélectionné dans la liste
    if (this.charListEl && this.charListEl.children[this.selectedCharIdx]) {
      this.charListEl.children[this.selectedCharIdx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  clearCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  startCountdown() {
    if (this.mode === 'COUNTDOWN') return;
    this.mode = 'COUNTDOWN';
    this.countdownVal = 3;
    this.game.sound.playSfx('ui_click', 0.8);
    this.updateActionButtons();

    this.clearCountdown();
    this.countdownTimer = setInterval(() => {
      this.countdownVal--;
      if (this.countdownVal > 0) {
        this.game.sound.playSfx('ui_click', 0.85);
        this.updateActionButtons();
      } else {
        this.clearCountdown();
        this.capturePolaroid();
      }
    }, 620);
  }

  /** Capture le rendu de Moo (avec sa tenue et ses cosmétiques actuels) dans un mini buffer p5. */
  refreshMooSnapshot() {
    if (typeof createGraphics !== 'function' || !this.game || !this.game.assets) return;
    const outfit = this.game.save ? this.game.save.data.equippedOutfit : null;
    const key = JSON.stringify(outfit || {});
    if (this.mooBuf && this.mooOutfitKey === key) return;
    this.mooOutfitKey = key;

    if (!this.mooBuf) {
      this.mooBuf = createGraphics(56, 60);
      this.mooBuf.pixelDensity(1);
      this.mooBuf.noSmooth();
    }
    this.mooBuf.clear();
    if (typeof CosmeticCatalog !== 'undefined') {
      CosmeticCatalog.drawMooWithOutfit(this.mooBuf, this.game.assets, outfit, 12, 14, 0, 0, 1);
    } else {
      const img = this.game.assets.getSheetFrame('characters/moo/moo_main.png', 32, 40, 0, 0);
      if (img) this.mooBuf.image(img, 12, 14);
    }
  }

  /** Déclenche le flash et crée le Polaroid final téléchargeable ! */
  capturePolaroid() {
    const ch = this.characters[this.selectedCharIdx];
    this.currentCaption = ch.captions[Math.floor(Math.random() * ch.captions.length)];
    this.mode = 'PREVIEW';
    this.flashAlpha = 1.0;
    this.game.sound.playSfx('success_bell', 0.85);

    // Rendu final propre (sans flash) pour l'export PNG + vignette galerie
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 360;
    exportCanvas.height = 330;
    const ectx = exportCanvas.getContext('2d');
    this.drawPolaroidFrame(ectx, 360, 330, true);
    this.currentDataUrl = exportCanvas.toDataURL('image/png');

    // Ajouter à la pellicule de session (max 8 photos)
    this.gallery.unshift({
      url: this.currentDataUrl,
      name: ch.name,
      caption: this.currentCaption
    });
    if (this.gallery.length > 8) this.gallery.pop();
    this.renderGallery();
    this.updateActionButtons();
  }

  downloadCurrent() {
    if (!this.currentDataUrl) return;
    const ch = this.characters[this.selectedCharIdx];
    const slug = ch.id.replace(/[^a-z0-9_]/gi, '_');
    const a = document.createElement('a');
    a.href = this.currentDataUrl;
    a.download = `moos-funfair-photo-${slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    this.game.sound.playSfx('ui_click', 0.7);
  }

  renderGallery() {
    if (!this.galleryEl) return;
    this.galleryEl.innerHTML = '';
    if (this.gallery.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'pb-gallery-empty';
      empty.textContent = 'Your snapped Polaroids will appear here!';
      this.galleryEl.appendChild(empty);
      return;
    }
    this.gallery.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pb-thumb';
      btn.title = `Moo & ${item.name} — Click to view`;
      btn.innerHTML = `<img src="${item.url}" alt="${item.name}" />`;
      btn.addEventListener('click', () => {
        this.currentDataUrl = item.url;
        this.currentCaption = item.caption;
        this.mode = 'PREVIEW';
        this.flashAlpha = 0;
        this.game.sound.playSfx('ui_click', 0.55);
        this.updateActionButtons();
      });
      this.galleryEl.appendChild(btn);
    });
  }

  startLoop() {
    if (this.rafId) return;
    const step = () => {
      if (!this.open) {
        this.rafId = null;
        return;
      }
      this.animTick++;
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - 0.065);
      this.renderCanvas();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  renderCanvas() {
    if (!this.ctx || !this.canvasEl) return;
    const ctx = this.ctx;
    const W = this.canvasEl.width;
    const H = this.canvasEl.height;
    ctx.imageSmoothingEnabled = false;

    if (this.mode === 'PREVIEW' && this.currentDataUrl) {
      // Afficher le Polaroid capturé (ou re-dessiner directement si le cache image n'est pas encore décodé)
      if (!this._previewImg || this._previewImg.src !== this.currentDataUrl) {
        this._previewImg = new Image();
        this._previewImg.src = this.currentDataUrl;
      }
      if (this._previewImg.complete && this._previewImg.naturalWidth > 0) {
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(this._previewImg, 0, 0, W, H);
      } else {
        this.drawPolaroidFrame(ctx, W, H, true);
      }
    } else {
      this.drawPolaroidFrame(ctx, W, H, false);
    }

    // Compte à rebours 3 - 2 - 1 sur le viseur
    if (this.mode === 'COUNTDOWN' && this.countdownVal > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(42, 24, 38, 0.25)';
      ctx.fillRect(18, 18, W - 36, H - 82);
      ctx.font = '900 72px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#6b4b5b';
      ctx.strokeText(String(this.countdownVal), W / 2, (H - 64) / 2);
      ctx.fillStyle = '#fff9e6';
      ctx.fillText(String(this.countdownVal), W / 2, (H - 64) / 2);
      ctx.font = '800 16px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffe58f';
      ctx.strokeWidth = 4;
      ctx.strokeText('SAY CHEESE!!', W / 2, (H - 64) / 2 + 52);
      ctx.fillText('SAY CHEESE!!', W / 2, (H - 64) / 2 + 52);
      ctx.restore();
    }

    // Flash lumineux blanc au déclenchement !
    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 252, 240, ${this.flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  /** Dessine la carte Polaroid complète (bordure crème, décor, Moo + PNJ, accessoires rigolos, légende). */
  drawPolaroidFrame(ctx, W, H, isFrozen) {
    const ch = this.characters[this.selectedCharIdx];
    const pose = this.poses[this.selectedPoseIdx];
    const bg = this.backdrops[this.selectedBgIdx];
    const t = isFrozen ? 42 : this.animTick;

    // 1. Carte Polaroid blanc-crème vintage
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4b89c';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // 2. Fenêtre photo intérieure
    const px = 18;
    const py = 18;
    const pw = W - 36;
    const ph = H - 86;

    ctx.save();
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();

    // Décor choisi
    this.drawBackdrop(ctx, px, py, pw, ph, bg.id, t);

    // Rideaux rouges/roses de cabine photo sur les bords
    this.drawBoothCurtains(ctx, px, py, pw, ph);

    // Effets d'arrière-plan de la pose (lignes de vitesse anime pour Cool Shades / Jump Shot)
    if (pose.id === 'shades' || pose.id === 'jump') {
      this.drawSpeedLines(ctx, px + pw / 2, py + ph / 2, pw, t, pose.id === 'shades' ? 'rgba(255,235,130,0.34)' : 'rgba(255,255,255,0.35)');
    }

    // Positions des deux personnages (Moo à gauche, PNJ à droite)
    const cxMoo = px + pw * 0.34;
    const cxNpc = px + pw * 0.67;
    const baseY = py + ph * 0.78;

    const bobA = Math.sin(t * 0.12) * 4;
    const bobB = Math.sin(t * 0.12 + 1.4) * 4;

    let mooOffY = bobA;
    let npcOffY = bobB;
    let mooRot = 0;
    let npcRot = 0;
    let npcFlipY = false;

    if (pose.id === 'tilt') {
      mooRot = -0.18 + Math.sin(t * 0.15) * 0.05;
      npcRot = 0.2 + Math.cos(t * 0.15) * 0.05;
    } else if (pose.id === 'jump') {
      mooOffY = -28 - Math.abs(Math.sin(t * 0.14)) * 16;
      npcOffY = -24 - Math.abs(Math.cos(t * 0.14)) * 16;
      mooRot = -0.09;
      npcRot = 0.09;
    } else if (pose.id === 'upside') {
      npcFlipY = true;
      npcOffY = -20 + Math.sin(t * 0.12) * 5;
      mooRot = -0.12;
    }

    // Ombres douces au sol
    ctx.fillStyle = 'rgba(72, 46, 66, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cxMoo, baseY + 6, 36, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(cxNpc, baseY + 6, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dessin de Moo (avec ses vrais cosmétiques !)
    this.drawMooInBooth(ctx, cxMoo, baseY + mooOffY, mooRot, pose.id);

    // Dessin du PNJ nommé choisi
    this.drawNpcInBooth(ctx, ch, cxNpc, baseY + npcOffY, npcRot, npcFlipY, pose.id, isFrozen || this.mode === 'COUNTDOWN');

    // Autocollants / confettis de premier plan selon la pose
    this.drawPoseStickers(ctx, px, py, pw, ph, cxMoo, cxNpc, baseY, pose.id, t);

    ctx.restore();

    // Cadre fin autour de la fenêtre photo
    ctx.strokeStyle = '#6b4b5b';
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);

    // Petits morceaux de washi-tape pastel aux coins supérieurs !
    this.drawWashiTape(ctx, px + 8, py - 5, -0.25, '#f6b8d0');
    this.drawWashiTape(ctx, px + pw - 36, py - 5, 0.22, '#bfe8d8');

    // Légende Polaroid en bas
    const cap = isFrozen && this.currentCaption
      ? this.currentCaption
      : ch.captions[0];

    ctx.textAlign = 'center';
    ctx.fillStyle = '#5a3b4b';
    ctx.font = '800 14px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(cap, W / 2, H - 38);

    ctx.fillStyle = '#9c7888';
    ctx.font = '700 11px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.fillText(`Moo & ${ch.name}  •  Moo's Funfair`, W / 2, H - 17);
  }

  drawMooInBooth(ctx, cx, footY, rot, poseId) {
    ctx.save();
    ctx.translate(cx, footY - 46);
    ctx.rotate(rot);
    ctx.imageSmoothingEnabled = false;

    if (this.mooBuf && this.mooBuf.canvas) {
      const drawW = 56 * 2.55;
      const drawH = 60 * 2.55;
      ctx.drawImage(this.mooBuf.canvas, -drawW / 2, -drawH / 2 - 6, drawW, drawH);
    }

    // Accessoires cartoon bien calés sur la tête (y=-21), les yeux (y=+3) et sous le nez (y=+16) de Moo !
    if (poseId === 'shades') this.drawDealWithItShades(ctx, 0, 3, 0.84);
    if (poseId === 'mustache') {
      this.drawPartyHat(ctx, 0, -21, '#ff85b3', '#ffe58f', '#fff6b8', 0.86, -0.14);
      this.drawPixelMustache(ctx, 0, 16, 0.82);
    }
    if (poseId === 'tilt') {
      this.drawRosyCheeks(ctx, 0, 11);
    }
    ctx.restore();
  }

  drawNpcInBooth(ctx, ch, cx, footY, rot, flipY, poseId, excited) {
    const col = excited ? ch.poseCol : ch.idleCol;
    const row = excited ? ch.poseRow : ch.idleRow;
    const img = this.game.assets.getSheetFrame(ch.sheet, ch.w, ch.h, col, row);

    ctx.save();
    ctx.translate(cx, footY - 46);
    ctx.rotate(rot);
    if (flipY) ctx.scale(1, -1);
    ctx.imageSmoothingEnabled = false;

    if (img && img.canvas) {
      const drawW = ch.w * ch.scale;
      const drawH = ch.h * ch.scale;
      ctx.save();
      if (ch.flipX) ctx.scale(-1, 1);
      ctx.drawImage(img.canvas, -drawW / 2, -drawH / 2 + 4, drawW, drawH);
      ctx.restore();
    }

    const fx = ch.faceX || 0;
    const ps = ch.propScale || 0.78;
    if (poseId === 'shades') this.drawDealWithItShades(ctx, fx, ch.eyeY, ps);
    if (poseId === 'mustache') {
      this.drawPartyHat(ctx, fx, ch.hatY, '#84dec0', '#ff9ec4', '#ffe58f', Math.min(0.92, ps + 0.08), 0.14);
      this.drawPixelMustache(ctx, fx, ch.mustacheY, ps);
    }
    if (poseId === 'tilt') {
      this.drawRosyCheeks(ctx, fx, ch.mustacheY - 2);
    }
    ctx.restore();
  }

  drawBackdrop(ctx, x, y, w, h, bgId, t) {
    if (bgId === 'fireworks') {
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#3a2c5a');
      gr.addColorStop(0.65, '#6a4b82');
      gr.addColorStop(1, '#c87da8');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      // Feux d'artifice pastel
      const bursts = [
        { bx: x + 78, by: y + 54, col: '#ffe28a' },
        { bx: x + 242, by: y + 48, col: '#ff9ec4' },
        { bx: x + 162, by: y + 36, col: '#9ce8e0' }
      ];
      bursts.forEach((b, bi) => {
        const rad = 16 + ((t * 0.4 + bi * 11) % 18);
        ctx.fillStyle = b.col;
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + bi * 0.3;
          ctx.fillRect(Math.round(b.bx + Math.cos(ang) * rad), Math.round(b.by + Math.sin(ang) * rad), 4, 4);
        }
      });
    } else if (bgId === 'sakura') {
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#ffd6e6');
      gr.addColorStop(0.7, '#fff0f5');
      gr.addColorStop(1, '#d9f0c7');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      // Pétales flottants
      ctx.fillStyle = '#ff9ec4';
      for (let i = 0; i < 18; i++) {
        const px = x + ((i * 39 + t * 0.8) % (w + 16)) - 8;
        const py = y + ((i * 27 + t * 0.5) % (h - 20));
        ctx.fillRect(Math.round(px), Math.round(py), 6, 4);
      }
    } else if (bgId === 'starry') {
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#1e2246');
      gr.addColorStop(1, '#4c4278');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      // Croissant de lune
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.arc(x + w - 58, y + 44, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#252952';
      ctx.beginPath();
      ctx.arc(x + w - 50, y + 40, 15, 0, Math.PI * 2);
      ctx.fill();
      // Étoiles scintillantes
      for (let i = 0; i < 24; i++) {
        const sx = x + ((i * 53 + 17) % (w - 20)) + 10;
        const sy = y + ((i * 31 + 11) % (h - 50)) + 10;
        ctx.fillStyle = (Math.floor(t / 12) + i) % 3 === 0 ? '#fff6b8' : '#d6e4ff';
        ctx.fillRect(sx, sy, 3, 3);
      }
    } else if (bgId === 'cotton') {
      const gr = ctx.createLinearGradient(0, y, w, y + h);
      gr.addColorStop(0, '#ffb8d2');
      gr.addColorStop(0.5, '#ffe8b8');
      gr.addColorStop(1, '#b8e8ff');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      // Nuages doux
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      [
        [x + 62, y + 58, 22], [x + 84, y + 54, 26], [x + 106, y + 60, 20],
        [x + 236, y + 46, 20], [x + 258, y + 42, 24], [x + 278, y + 48, 18]
      ].forEach(([cx, cy, r]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (bgId === 'polka') {
      ctx.fillStyle = '#fff5dc';
      ctx.fillRect(x, y, w, h);
      const cols = ['#ffb3cc', '#b8e4d4', '#ffd98e', '#c9bdf2'];
      for (let gx = 0; gx < 9; gx++) {
        for (let gy = 0; gy < 6; gy++) {
          ctx.fillStyle = cols[(gx + gy) % cols.length];
          ctx.beginPath();
          ctx.arc(x + 20 + gx * 38 + (gy % 2) * 16, y + 20 + gy * 38, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Golden Hour
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#ff9a8b');
      gr.addColorStop(0.55, '#ffd099');
      gr.addColorStop(1, '#fff0c2');
      ctx.fillStyle = gr;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255, 248, 210, 0.65)';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h - 54, 48, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sol de cabine photo doux
    ctx.fillStyle = 'rgba(255, 246, 230, 0.42)';
    ctx.fillRect(x, y + h - 42, w, 42);
  }

  drawBoothCurtains(ctx, x, y, w, h) {
    ctx.fillStyle = '#c85a7c';
    ctx.fillRect(x, y, 16, h);
    ctx.fillRect(x + w - 16, y, 16, h);
    ctx.fillStyle = '#e87ca0';
    ctx.fillRect(x + 4, y, 5, h);
    ctx.fillRect(x + w - 9, y, 5, h);
    // Guirlande de fanions en haut
    const buntingCols = ['#ff9ec4', '#ffe58f', '#9ce0c8', '#c6b8f8'];
    for (let i = 0; i < 10; i++) {
      const bx = x + 16 + i * ((w - 32) / 10);
      const bw = (w - 32) / 10;
      ctx.fillStyle = buntingCols[i % buntingCols.length];
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.lineTo(bx + bw, y);
      ctx.lineTo(bx + bw / 2, y + 16);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawSpeedLines(ctx, cx, cy, size, t, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (t * 0.01);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
      ctx.lineTo(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawDealWithItShades(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;

    // Monture cartoon épaisse arrondie
    ctx.fillStyle = '#241828';
    ctx.beginPath();
    ctx.roundRect(-24, -6, 21, 13, 4);
    ctx.roundRect(3, -6, 21, 13, 4);
    ctx.roundRect(-5, -4, 10, 4, 2);
    ctx.fill();

    // Verres teintés + reflets cartoon blancs obliques
    ctx.fillStyle = '#3d3354';
    ctx.beginPath();
    ctx.roundRect(-21, -3, 15, 7, 2);
    ctx.roundRect(6, -3, 15, 7, 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 2); ctx.lineTo(-13, -2);
    ctx.moveTo(9, 2);   ctx.lineTo(14, -2);
    ctx.stroke();
    ctx.restore();
  }

  /** Grosse moustache cartoon en guidon courbé avec pointes en spirale et contour épais ! */
  drawPixelMustache(ctx, cx, cy, s) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;

    const drawHalf = (dir) => {
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.bezierCurveTo(dir * 6, -9, dir * 16, -6, dir * 21, -1);
      ctx.bezierCurveTo(dir * 26, 3, dir * 30, -2, dir * 26, -7);
      ctx.bezierCurveTo(dir * 24, -9, dir * 21, -6, dir * 24, -4);
      ctx.bezierCurveTo(dir * 25, 0, dir * 22, 6, dir * 15, 6);
      ctx.bezierCurveTo(dir * 9, 6, dir * 4, 4, 0, 2);
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = '#5c312c';
    ctx.strokeStyle = '#2d1520';
    ctx.lineWidth = 3.2;

    drawHalf(-1); ctx.fill(); ctx.stroke();
    drawHalf(1);  ctx.fill(); ctx.stroke();

    // Reflets brillants cartoon sur les deux boucles
    ctx.strokeStyle = '#9c5f50';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(-11, -5, -16, -1);
    ctx.moveTo(4, -3);
    ctx.quadraticCurveTo(11, -5, 16, -1);
    ctx.stroke();
    ctx.restore();
  }

  /** Chapeau de fête cartoon rayé avec bordure ondulée qui épouse le crâne + gros pompon ! */
  drawPartyHat(ctx, cx, brimY, mainCol, stripeCol, pomCol, s = 1, tilt = 0.1) {
    ctx.save();
    ctx.translate(cx, brimY);
    ctx.rotate(tilt);
    ctx.scale(s, s);
    ctx.imageSmoothingEnabled = true;

    // Cône bombé cartoon
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.quadraticCurveTo(-11, -14, -17, 2);
    ctx.quadraticCurveTo(0, 6, 17, 2);
    ctx.quadraticCurveTo(11, -14, 0, -32);
    ctx.closePath();
    ctx.fillStyle = mainCol;
    ctx.fill();

    // Rayures diagonales joyeuses clippées dans le cône
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = 5;
    for (let i = -24; i <= 24; i += 11) {
      ctx.beginPath();
      ctx.moveTo(i - 10, -36);
      ctx.lineTo(i + 16, 8);
      ctx.stroke();
    }
    // Petit reflet brillant cartoon à gauche du cône
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, -24);
    ctx.quadraticCurveTo(-8, -12, -11, -2);
    ctx.stroke();
    ctx.restore();

    // Contour cartoon épais du cône
    ctx.strokeStyle = '#4a2a3c';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Bordure pelucheuse ondulée (5 petits pompons blancs/crème qui épousent le haut de la tête)
    ctx.fillStyle = '#fff9eb';
    ctx.strokeStyle = '#4a2a3c';
    ctx.lineWidth = 2.4;
    const puffs = [-14, -7, 0, 7, 14];
    puffs.forEach((px, idx) => {
      const py = 2 + (idx === 2 ? 1.5 : (idx === 1 || idx === 3 ? 1 : 0));
      ctx.beginPath();
      ctx.arc(px, py, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Gros pompon rond tout en haut avec petit point brillant !
    ctx.fillStyle = pomCol;
    ctx.strokeStyle = '#4a2a3c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -33, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, -35, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawRosyCheeks(ctx, cx, cy) {
    ctx.fillStyle = 'rgba(255, 118, 156, 0.65)';
    ctx.fillRect(cx - 18, cy, 8, 5);
    ctx.fillRect(cx + 10, cy, 8, 5);
  }

  drawWashiTape(ctx, x, y, rot, col) {
    ctx.save();
    ctx.translate(x + 14, y + 6);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-18, -6, 36, 12);
    ctx.restore();
  }

  drawPoseStickers(ctx, px, py, pw, ph, cxMoo, cxNpc, baseY, poseId, t) {
    const floatY = Math.sin(t * 0.14) * 4;
    if (poseId === 'sparkles' || poseId === 'mustache') {
      // Cœurs & étoiles pastel flottants
      this.drawTinyHeart(ctx, px + pw * 0.5, py + 44 + floatY, '#ff7ca8');
      this.drawTinyStar(ctx, cxMoo - 44, baseY - 88 - floatY, '#ffe278');
      this.drawTinyStar(ctx, cxNpc + 44, baseY - 84 + floatY, '#9ce8e0');
    } else if (poseId === 'tilt') {
      ctx.font = '900 18px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ff7ca8';
      ctx.fillText('~★', cxMoo - 46, baseY - 90 + floatY);
      ctx.fillStyle = '#ffe066';
      ctx.fillText('★~', cxNpc + 28, baseY - 88 - floatY);
    } else if (poseId === 'jump') {
      const confCols = ['#ff8fb1', '#ffe58f', '#9ce0c8', '#c6b8f8'];
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = confCols[i % confCols.length];
        const cx = px + 26 + ((i * 47 + t * 1.1) % (pw - 52));
        const cy = py + 24 + ((i * 29 + t * 0.9) % (ph - 44));
        ctx.fillRect(Math.round(cx), Math.round(cy), 5, 5);
      }
    } else if (poseId === 'upside') {
      ctx.font = '900 22px "Trebuchet MS", sans-serif';
      ctx.strokeStyle = '#6b4b5b';
      ctx.lineWidth = 4;
      ctx.strokeText('?!', cxNpc + 42, baseY - 82 + floatY);
      ctx.fillStyle = '#ffe58f';
      ctx.fillText('?!', cxNpc + 42, baseY - 82 + floatY);
    }
  }

  drawTinyHeart(ctx, cx, cy, col) {
    ctx.fillStyle = col;
    ctx.fillRect(cx - 6, cy - 3, 5, 5);
    ctx.fillRect(cx + 1, cy - 3, 5, 5);
    ctx.fillRect(cx - 5, cy + 1, 10, 4);
    ctx.fillRect(cx - 3, cy + 5, 6, 3);
    ctx.fillRect(cx - 1, cy + 8, 2, 2);
  }

  drawTinyStar(ctx, cx, cy, col) {
    ctx.fillStyle = col;
    ctx.fillRect(cx - 2, cy - 7, 4, 14);
    ctx.fillRect(cx - 7, cy - 2, 14, 4);
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
  }
}
