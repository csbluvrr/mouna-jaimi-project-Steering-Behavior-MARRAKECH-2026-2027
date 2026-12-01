/**
 * Scène principale du Hub : Moo's Funfair — Parc forain vivant en 3 ailes continues (0 chevauchement !).
 *
 * Plan spatial strict sur [-480 .. 960] :
 * - AILE OUEST  [-480 ..   0] : Chariot Barbe à Papa (interactif), Prize Booth détaillé (peluches & cadeaux),
 *                               Chariot Pop-Corn (interactif), cerisiers en fleurs, bancs & visiteurs.
 * - PLACE CŒUR  [   0 .. 480] : Arche MOO'S FUNFAIR illuminée, Grande Roue animée au centre (espace 124px libre),
 *                               4 stands de jeux à architectures distinctes (Derby, PokéMoo, Purins, Legend),
 *                               Coin Pique-nique (encas + chat endormi), Chat aux ballons, Panneau MAP,
 *                               Panneau GAMES (oiseau perché), Mare aux canetons (grenouille) & Vache.
 * - AILE EST    [ 480 .. 960] : Mini Carrousel animé (interactif !), Tente Tarot (SOON), Stand Anneaux (SOON),
 *                               Fontaine à vœux (interactive !), Renard endormi, Faon paisible & cerisiers.
 */
class HubScene extends Scene {
  constructor(game) {
    super(game);
    this.usesWideCamera = true;
    this.worldLeft = -480;
    this.worldRight = 960;
    this.camX = 0;

    this.moo = null;
    this.obstacles = [];
    this.solids = [];
    this.triggers = [];
    this.visitors = [];
    this.butterflies = [];
    this.ducklings = [];
    this.heldBalloons = []; // Max 3 ballons pastel attachés à Moo (HeldBalloon extends Vehicle)
    this.fx = [];
    this.ambientFlowers = [];
    this.ambientTrees = [];
    this.buntingRow = [];
    this.lightsRow = [];

    this.westGroundImg = null;
    this.plazaGroundImg = null;
    this.eastGroundImg = null;
    this.walkBounds = [-462, 114, 942, 234];

    this.promptTrigger = null;
    this.nearbyVisitor = null;
    this.activeDialogue = null; // { npc, speaker, text, choices, stage: 'ASK'|'REPLY' }
    this.wishModalOpen = false;
    this.overlay = false;
    this.mapOverlay = false;
    this.prizeShop = new PrizeShop(game);

    // Coordonnées maîtresses sans aucun chevauchement (stands redessinés en 56x64 alignés au sol y=134)
    this.booths = [
      { id: 'derby',     title: 'Bunny Derby',       sprite: 'booth_derby',     x: 29,  y: 70, w: 56, h: 64 },
      { id: 'snake',     title: 'PokeMoo Feast!!',   sprite: 'booth_snake',     x: 119, y: 70, w: 56, h: 64 },
      { id: 'ducklings', title: 'Catch the Purins!', sprite: 'booth_ducklings', x: 305, y: 70, w: 56, h: 64 },
      { id: 'fox',       title: 'The Legend of Moo', sprite: 'booth_fox',       x: 395, y: 70, w: 56, h: 64 }
    ];
    this.prizeBoothPos    = { x: -268, y: 70,  w: 56, h: 64 };
    this.bouncyCastlePos  = { x: -132, y: 174, w: 64, h: 60 };
    this.bouncyJumpTimer  = 0;
    this.mooBounceAnim    = null; // Animation de Moo qui saute dans le château gonflable !
    this.cottonCartPos    = { x: -408, y: 84,  w: 48, h: 50 };
    this.lemonadeCartPos  = { x: -336, y: 84,  w: 48, h: 50 };
    this.popcornCartPos   = { x: -120, y: 84,  w: 48, h: 50 };
    this.carouselPos      = { x: 542,  y: 66,  w: 72, h: 68 };
    this.stagePos         = { x: 676,  y: 66,  w: 84, h: 68 };
    this.creekX           = 790;
    this.photoBoothPos    = { x: 854,  y: 76,  w: 50, h: 58, stripe: [244, 174, 198], label: 'PHOTO' };
    this.fireworks        = [];
    this.fireworkTimer    = 90;
    this.cherryPetals     = [];

    this.mapBoardPos    = { x: 254,  y: 184, w: 24, h: 36 };
    this.posterPos      = { x: 286,  y: 148, w: 66, h: 82 };
    this.pondCenter     = { x: 152,  y: 212, rx: 38, ry: 19 };
    this.fountainPos    = { x: 578,  y: 204 };

    // Code secret Debug [H] : *** montre [+], n* cache [+]
    this.secretStarCount = 0;
    this.secretLastWasN = false;
    this.showTicketCheat = false;
    this.ticketPlusBtn = { x: 66, y: 6, w: 18, h: 16 };

    // Secret de la sortie sud : pousser le mur invisible 14s puis taper "140105" -> Maison & Chambre de Moo !
    this.secretGatePushSec = 0;
    this.secretGateReady = false;
    this.secretGateOpen = false;
    this.secretCodeBuf = '';

    this.ambientSoundTimer = 260;
    this.seenWelcome = false;
    this.toast = '';
    this.toastUntil = 0;
  }

  init(data = {}) {
    this.overlay = false;
    this.mapOverlay = false;
    this.promptTrigger = null;
    this.nearbyVisitor = null;
    this.activeDialogue = null;
    this.wishModalOpen = false;
    this.closeWishModal();
    this.secretGatePushSec = 0;
    this.secretGateReady = false;
    this.secretGateOpen = Boolean(data && data.fromHouse);
    this.secretCodeBuf = '';
    this.fx = [];

    // Popup de bienvenue chaleureux lors de la première entrée dans la fête foraine !
    if (!this.seenWelcome && !(data && (data.fromBooth || data.fromHouse))) {
      this.seenWelcome = true;
      setTimeout(() => {
        const wm = document.getElementById('welcome-modal');
        if (wm && this.game.scenes && this.game.scenes.currentName === 'hub') {
          wm.classList.add('open');
          wm.setAttribute('aria-hidden', 'false');
        }
      }, 220);
    }

    // 1. Sols pré-rendus propres & cohérents pour les 3 ailes [-480..0], [0..480], [480..960]
    this.buildAllWingGrounds();

    // 2. Collisions strictement alignées sur chaque structure (0 zone fantôme, 0 chevauchement)
    this.solids = [
      // Aile Ouest (Barbe à Papa, Limonade, Prize Boutique, Pop-Corn, Food Court & Bancs)
      [this.cottonCartPos.x + 2,   this.cottonCartPos.y + 26,   44, 22],
      [this.lemonadeCartPos.x + 2, this.lemonadeCartPos.y + 26, 44, 22],
      [this.prizeBoothPos.x + 4,   this.prizeBoothPos.y + 42,   48, 22],
      [this.popcornCartPos.x + 2,  this.popcornCartPos.y + 26,  44, 22],
      [-432, 198, 22, 10], // Banc Ouest 1
      [-368, 204, 26, 14], // Food Court Table 1 (Pink)
      [-323, 204, 26, 14], // Food Court Table 2 (Blue)
      [-278, 204, 26, 14], // Food Court Table 3 (Yellow)
      [-233, 204, 26, 14], // Food Court Table 4 (Mint)
      [this.bouncyCastlePos.x + 4, this.bouncyCastlePos.y + 18, 56, 40], // Bouncy Castle (allée basse)

      // Place Centrale (4 stands + Grande Roue + Pique-nique + Chat + MAP + GAMES + Mare + Vache)
      ...this.booths.map((b) => [b.x + 4, b.y + 42, 48, 22]),
      [212, 118, 56, 18],  // Socle Grande Roue
      [34,  212, 18, 12],  // Panier pique-nique
      [116, 194, 72, 36],  // Mare aux canetons (à gauche de l'entrée)
      [this.mapBoardPos.x + 2, this.mapBoardPos.y + 24, 20, 10],
      [this.posterPos.x + 6,   this.posterPos.y + 66,   54, 14],
      [394, 198, 20, 14],  // Chat aux ballons (kid_front, à droite de l'entrée)
      [444, 188, 22, 14],  // Vache

      // Aile Est (Carrousel + Scène & Feux d'artifice + Ruisseau/Mare + Anneaux + Fontaine + Banc)
      [this.carouselPos.x + 6,   this.carouselPos.y + 42,   60, 26],
      [this.stagePos.x + 4,      this.stagePos.y + 42,      76, 24],
      [this.photoBoothPos.x + 4, this.photoBoothPos.y + 36, 42, 22],
      [this.fountainPos.x - 16,  this.fountainPos.y - 6,    32, 16],
      [this.creekX - 2,          96,                        24, 42], // Ruisseau au nord du pont
      [this.creekX - 2,          178,                       24, 34], // Ruisseau au sud du pont
      [this.creekX + 6,          198,                       56, 30], // Mare aux nénuphars Est
      [690, 198, 22, 10]   // Banc Est
    ];

    this.obstacles = [];
    this.solids.forEach(([sx, sy, sw, sh]) => {
      for (const o of Obstacle.fromRect(sx, sy, sw, sh)) this.obstacles.push(o);
    });

    // 3. Zones d'interaction (4 Mini-jeux + Poster + MAP + Prize Shop + 4 Objets Interactifs !)
    this.triggers = [
      ...this.booths.map((b) => ({
        id: b.id,
        title: b.title,
        rect: [b.x - 2, b.y + 56, 54, 22],
        stand: [b.x + 25, b.y + 72]
      })),
      {
        id: 'poster',
        title: "Today's Games",
        rect: [this.posterPos.x - 4, this.posterPos.y + 64, this.posterPos.w + 8, 22],
        stand: [this.posterPos.x + 33, this.posterPos.y + 78]
      },
      {
        id: 'map',
        title: 'Funfair Map',
        rect: [this.mapBoardPos.x - 4, this.mapBoardPos.y + 28, 32, 20],
        stand: [this.mapBoardPos.x + 12, this.mapBoardPos.y + 44]
      },
      {
        id: 'prize',
        title: 'Prize Boutique',
        rect: [this.prizeBoothPos.x - 2, this.prizeBoothPos.y + 56, 54, 22],
        stand: [this.prizeBoothPos.x + 25, this.prizeBoothPos.y + 72]
      },
      {
        id: 'bouncy',
        title: 'Bouncy Castle',
        rect: [this.bouncyCastlePos.x + 2, this.bouncyCastlePos.y + 4, this.bouncyCastlePos.w - 4, this.bouncyCastlePos.h + 4],
        stand: [this.bouncyCastlePos.x + 32, this.bouncyCastlePos.y + 12]
      },
      {
        id: 'cotton_candy',
        title: 'Cotton Candy Cart',
        rect: [this.cottonCartPos.x - 2, this.cottonCartPos.y + 48, 52, 22],
        stand: [this.cottonCartPos.x + 24, this.cottonCartPos.y + 62]
      },
      {
        id: 'lemonade',
        title: 'Lemonade Stand',
        rect: [this.lemonadeCartPos.x - 2, this.lemonadeCartPos.y + 48, 52, 22],
        stand: [this.lemonadeCartPos.x + 24, this.lemonadeCartPos.y + 62]
      },
      {
        id: 'popcorn',
        title: 'Popcorn Cart',
        rect: [this.popcornCartPos.x - 2, this.popcornCartPos.y + 48, 52, 22],
        stand: [this.popcornCartPos.x + 24, this.popcornCartPos.y + 62]
      },
      {
        id: 'carousel',
        title: 'Mini Carousel',
        rect: [this.carouselPos.x - 2, this.carouselPos.y + 66, 76, 20],
        stand: [this.carouselPos.x + 36, this.carouselPos.y + 78]
      },
      {
        id: 'stage',
        title: 'Stage + Fireworks',
        rect: [this.stagePos.x - 2, this.stagePos.y + 66, this.stagePos.w + 4, 22],
        stand: [this.stagePos.x + 42, this.stagePos.y + 78]
      },
      {
        id: 'fountain',
        title: 'Wishing Fountain',
        rect: [this.fountainPos.x - 26, this.fountainPos.y - 16, 52, 34],
        stand: [this.fountainPos.x, this.fountainPos.y + 18]
      },
      {
        id: 'balloon_boy',
        title: 'Balloon Boy',
        rect: [370, 178, 60, 48],
        stand: [396, 222]
      },
      {
        id: 'photo_booth',
        title: 'Photo Booth',
        rect: [this.photoBoothPos.x - 4, this.photoBoothPos.y + 52, this.photoBoothPos.w + 8, 24],
        stand: [this.photoBoothPos.x + 25, this.photoBoothPos.y + 72]
      }
    ];

    // Pétales de cerisier flottants dans la prairie Ouest
    this.cherryPetals = [];
    for (let i = 0; i < 22; i++) {
      this.cherryPetals.push({
        x: random(-472, -210),
        y: random(76, 228),
        vx: random(-0.22, -0.06),
        vy: random(0.14, 0.34),
        phase: random(TWO_PI)
      });
    }
    this.fireworks = [];

    // 4. Décors animés (arbres, cerisiers, fleurs, guirlandes & lumières sur 3 ailes)
    this.buildParkDecor();

    // 5. Spawn de Moo
    let spawnX = 240;
    let spawnY = 162;
    if (data && data.fromBooth) {
      const trig = this.triggers.find((t) => t.id === data.fromBooth);
      if (trig && trig.stand) {
        spawnX = trig.stand[0];
        spawnY = trig.stand[1];
      }
    }
    this.moo = new Moo(spawnX, spawnY, this.game.assets);
    this.camX = this.computeTargetCamX();

    // 6. Canetons nageant dans la mare animée (cx=152, cy=212, à gauche de l'entrée)
    this.ducklings = [
      new HubDuckling(140, 208, this.game.assets),
      new HubDuckling(160, 214, this.game.assets),
      new HubDuckling(150, 204, this.game.assets),
      new HubDuckling(164, 206, this.game.assets)
    ];

    // 7. Visiteurs avec routines quotidiennes, conversations NPC-à-NPC et dialogues à choix [Space]
    this.visitors = [
      // Aile Ouest (Shopping & Gourmandises — Le Marchand de RE4 tient le Prize Stand + Leon S. Kennedy en visite !)
      new FairVisitor(-202, 138, 'guest_strip', this.game.assets, {
        name: 'The Merchant', guestFile: 'merchant_idle', guestW: 32, guestH: 36, guestFrames: 4,
        stationary: true, portrait: 'portrait_merchant', emote: 'Star',
        dialogue: {
          text: "Got somethin' that might interest ya, stranger! What're ya buyin'?",
          choices: [
            { label: '1. Open the Prize Boutique!', reply: "Heh heh heh... Thank ya, stranger!", action: 'open_prize' },
            { label: '2. Got any rare items?', reply: "Only the finest hats, glasses & scarves in the fair! Heh heh heh..." }
          ]
        }
      }),
      new FairVisitor(-154, 156, 'guest_4dir', this.game.assets, {
        name: 'Leon S. Kennedy', guestFile: 'leon_sheet', portrait: 'portrait_leon',
        bounds: [-410, 140, 620, 56], emote: 'Exclamation', canBackflip: true,
        dialogue: {
          text: "Where's everyone going? Bingo? ...Oh, right, it's Moo's Funfair.",
          choices: [
            { label: '1. Seen the Merchant around?', reply: "Yeah, he set up right by the Prize Stand. Says he's got 'rare things' for your tickets." },
            { label: '2. Nice bomber jacket, Leon!', reply: "Thanks, Moo. Way nicer taking a break here than fighting Ganados." }
          ]
        }
      }),
      new FairVisitor(-316, 158, 'carrot', this.game.assets, {
        name: 'Chef Carrot', bounds: [-420, 140, 260, 52], emote: 'Star',
        greeting: 'Fresh cotton candy & warm popcorn! Press Space at the carts!'
      }),
      new FairVisitor(-352, 166, 'neighbour', this.game.assets, {
        name: 'Clara', npcId: 4, tone: 0, emote: 'Happy', bounds: [-435, 142, 175, 52],
        greeting: 'The strawberry cotton candy here is the sweetest treat in town!'
      }),
      new FairVisitor(-172, 160, 'neighbour', this.game.assets, {
        name: 'Sora', npcId: 2, tone: 1, emote: 'Heart', bounds: [-240, 142, 165, 50],
        greeting: 'Your hoodie looks super cozy, Moo! I love your bunny ears.'
      }),

      // Place Centrale (Cœur animé de la fête foraine)
      new FairVisitor(212, 162, 'carrot', this.game.assets, {
        name: 'Mr. Carrot', bounds: [90, 142, 240, 44], emote: 'Star',
        dialogue: {
          text: "Hey Moo! Welcome to Moo's Funfair! What are you in the mood for?",
          choices: [
            { label: '1. Which mini-game is your favorite?', reply: "PokeMoo Feast!! Chasing Scorbunnies as Onix is so much fun!" },
            { label: '2. Tell me a funfair secret!', reply: "Press [T] anytime to watch the whole park glow in Sunset light!" }
          ]
        }
      }),
      new FairVisitor(84, 154, 'neighbour', this.game.assets, {
        name: 'Milo', npcId: 7, tone: 0, emote: 'Exclamation', bounds: [24, 142, 150, 40],
        dialogue: {
          text: "Bunny Derby is about to start! Are you betting on a racer?",
          choices: [
            { label: '1. Who is your lucky pick?', reply: "I always cheer for Peach or Mochi — 1st place pays 3x tickets!" },
            { label: '2. How do the bunnies steer?', reply: "They use raycast sensors and a TensorFlow.js neural network!" }
          ]
        }
      }),
      new FairVisitor(186, 150, 'neighbour', this.game.assets, {
        name: 'Noah', npcId: 11, tone: 1, emote: 'Happy', bounds: [120, 140, 160, 40],
        greeting: 'The Ferris wheel lights look extra dreamy at sunset!'
      }),
      new FairVisitor(334, 154, 'neighbour', this.game.assets, {
        name: 'Iris', npcId: 6, tone: 2, emote: 'Heart', bounds: [260, 142, 185, 40],
        greeting: 'Watch the little green frog by the pond — it flicks its tongue!'
      }),
      // Les 2 seuls lapins du Hub : Wei Ying (noir au ruban rouge) & Lan Zhan (blanc) — inséparables !
      new FairVisitor(196, 174, 'new_bunny', this.game.assets, {
        name: 'Wei Ying', bunnySheet: 'characters/animals/bunnies/bunny_wei_ying.png',
        pairMode: true, bounds: [-420, 142, 1300, 72], emote: 'Heart',
        greeting: '*Binky hop!* Lan Zhan, Lan Zhan, look at all the funfair lights!'
      }),
      new FairVisitor(224, 174, 'new_bunny', this.game.assets, {
        name: 'Lan Zhan', bunnySheet: 'characters/animals/bunnies/bunny_lan_zhan.png',
        pairMode: true, bounds: [-420, 142, 1300, 72], emote: 'Heart',
        greeting: '...Mn. *Quietly hops right beside Wei Ying.*'
      }),
      new FairVisitor(276, 160, 'kid', this.game.assets, {
        name: 'Toby', bounds: [190, 142, 170, 40], emote: 'Star',
        greeting: 'Press [M] anytime to open the Park Map and fast-travel!'
      }),

      // Aile Est (Manège, Fontaine & Prairie)
      new FairVisitor(628, 148, 'girl', this.game.assets, {
        name: 'Pip', stationary: true, emote: 'Happy',
        dialogue: {
          text: "Isn't the East Meadow peaceful? Have you visited our attractions?",
          choices: [
            { label: '1. Ring the Mini Carousel bell!', reply: "Ding-ding! Listen to the carousel chime!", action: 'ring_carousel' },
            { label: '2. Tell me about the Fountain!', reply: "Walk up to the Wishing Fountain and press Space to type a wish!" }
          ]
        }
      }),
      new FairVisitor(746, 198, 'fox_nap', this.game.assets, {
        name: 'Sleepy Fox', stationary: true, emote: 'Heart',
        dialogue: {
          text: "*Yawn*... Zzz... Oh, hello Moo... This meadow is so warm...",
          choices: [
            { label: '1. Gently pet the fox', reply: "*Happy tail wag!* Thank you, Moo! Good luck in the Legend of Moo!", action: 'pet_fox' },
            { label: '2. Let him keep napping', reply: "Zzz... Sweet dreams of golden tickets..." }
          ]
        }
      }),
      new FairVisitor(548, 164, 'neighbour', this.game.assets, {
        name: 'Leo', npcId: 9, tone: 0, emote: 'Surprised', bounds: [495, 142, 185, 50],
        greeting: 'I just tossed a wish into the fountain — it sparkled!'
      }),
      new FairVisitor(768, 158, 'neighbour', this.game.assets, {
        name: 'Maya', npcId: 13, tone: 2, emote: 'Interrogation', bounds: [670, 142, 225, 48],
        greeting: 'Have you tried the new Photo Booth? You can snap silly pics with everyone!'
      }),
      new FairVisitor(648, 166, 'kid', this.game.assets, {
        name: 'Benji', bounds: [560, 144, 180, 46], emote: 'Happy'
      }),

      // === INVITÉS CROSSOVER SPÉCIAUX (Deltarune Fun Gang ensemble, OneShot, Hollow Knight, Zelda, One Piece) ===
      new FairVisitor(-376, 154, 'guest_strip', this.game.assets, {
        name: 'Chopper', guestFile: 'chopper_walk', guestW: 32, guestH: 32, guestFrames: 4,
        bounds: [-435, 138, 105, 48], emote: 'Heart',
        dialogue: {
          text: "COTTON CANDY!! Moo, this is the best funfair on the Grand Line!",
          choices: [
            { label: '1. Grab Cotton Candy together!', reply: "Yaaay! *Happy reindeer dance!* Here's to sweet snacks!", action: 'treat_cotton' },
            { label: '2. Have you seen Zoro?', reply: "He wandered off east again... I hope he didn't get lost!" }
          ]
        }
      }),
      // Fun Gang (Kris, Ralsei & Susie) en routine de groupe synchronisée (marchent ensemble + actions + boucle !)
      new FairVisitor(-258, 156, 'guest_strip', this.game.assets, {
        name: 'Kris', guestFile: 'kris_walk', guestW: 32, guestH: 36, guestFrames: 4,
        trioMode: true, bounds: [-450, 136, 1380, 74], emote: 'Star',
        greeting: '* (Kris holds up a shiny golden balloon while hanging out with Ralsei and Susie.)'
      }),
      new FairVisitor(-234, 158, 'guest_strip', this.game.assets, {
        name: 'Ralsei', guestFile: 'ralsei_walk', guestW: 32, guestH: 32, guestFrames: 4,
        trioMode: true, portrait: 'portrait_ralsei', bounds: [-450, 136, 1380, 74], emote: 'Heart',
        greeting: 'Hello Moo! Kris, Susie and I are exploring every corner of your funfair together!'
      }),
      new FairVisitor(-280, 160, 'guest_strip', this.game.assets, {
        name: 'Susie', guestFile: 'susie_walk', guestW: 32, guestH: 34, guestFrames: 4,
        trioMode: true, portrait: 'portrait_susie', bounds: [-450, 136, 1380, 74], emote: 'Exclamation',
        greeting: "Heh, stick with us! First snacks, then the Ferris wheel, then fireworks!"
      }),
      new FairVisitor(-292, 166, 'guest_strip', this.game.assets, {
        name: 'Law', guestFile: 'law_walk', guestW: 32, guestH: 32, guestFrames: 4,
        bounds: [-410, 140, 260, 56], emote: 'Interrogation',
        dialogue: {
          text: "Room... Wait, I don't need my Devil Fruit just to grab a cold lemonade here.",
          choices: [
            { label: '1. Share a sparkling lemonade!', reply: "Hmph... Not bad. Just don't tell Straw Hat I'm having fun.", action: 'treat_lemonade' },
            { label: '2. Seen Luffy around?', reply: "He sprinted straight toward the central plaza shouting about meat..." }
          ]
        }
      }),
      new FairVisitor(248, 170, 'guest_strip', this.game.assets, {
        name: 'Luffy', guestFile: 'luffy_walk', guestW: 32, guestH: 32, guestFrames: 4,
        bounds: [175, 146, 170, 46], emote: 'Exclamation',
        dialogue: {
          text: "Shishishi! Hey Moo! This funfair is awesome! Where's the meat?!",
          choices: [
            { label: '1. Try the snack carts in the West!', reply: "Awesome!! I'm gonna eat ALL the popcorn and cotton candy!" },
            { label: '2. Race in Bunny Derby!', reply: "A race?! Count me in — I'm gonna be King of the Funfair!" }
          ]
        }
      }),
      new FairVisitor(386, 148, 'guest_strip', this.game.assets, {
        name: 'Link', guestFile: 'link_walk', guestW: 32, guestH: 32, guestFrames: 6,
        bounds: [320, 138, 130, 42], emote: 'Star',
        dialogue: {
          text: "HUT! HYAAH! ... Hup! Hyaa!",
          choices: [
            { label: '1. Any tips for the boss?', reply: "HYAAH! HUP! HUT-HUT! SEIYAAH!" },
            { label: '2. Cool green tunic!', reply: "Heh! ... Hup! HYAA!" }
          ]
        }
      }),
      new FairVisitor(688, 176, 'guest_strip', this.game.assets, {
        name: 'Niko', guestFile: 'niko_walk', guestW: 32, guestH: 32, guestFrames: 4,
        portrait: 'portrait_niko',
        pauseSprite: { file: 'niko_sit', w: 32, h: 32, frames: 2, speed: 18 },
        bounds: [-430, 142, 1340, 62], emote: 'Star',
        dialogue: {
          text: "Whoa, Moo! This Wishing Fountain glows almost as warmly as my Sun!",
          choices: [
            { label: '1. Make a wish at the Fountain!', reply: "I wish for pancakes for everyone at the funfair!", action: 'open_wish' },
            { label: '2. Keep the Sun safe, Niko!', reply: "I will! And thank you for showing me around!" }
          ]
        }
      }),
      new FairVisitor(654, 166, 'guest_strip', this.game.assets, {
        name: 'Perona', guestFile: 'perona_walk', guestW: 32, guestH: 32, guestFrames: 4,
        bounds: [520, 142, 340, 56], emote: 'Star',
        dialogue: {
          text: "Horohorohoro! This pastel funfair is almost as cute as my Negative Hollows!",
          choices: [
            { label: '1. Ride the Mini Carousel!', reply: "Horohoro! A fairytale pony carousel?! Lead the way, cute bunny!", action: 'ring_carousel' },
            { label: '2. Cute floating ghosts!', reply: "Of course they are! Horohorohoro — don't get gloomy now!" }
          ]
        }
      }),
      new FairVisitor(584, 156, 'guest_strip', this.game.assets, {
        name: 'The Knight', guestFile: 'knight_walk', guestW: 32, guestH: 32, guestFrames: 4,
        portrait: 'portrait_knight',
        bounds: [515, 140, 140, 48], emote: 'Interrogation',
        greeting: '... (The tiny vessel quietly admires the spinning pastel carousel.)'
      }),
      new FairVisitor(862, 166, 'guest_strip', this.game.assets, {
        name: 'Zoro', guestFile: 'zoro_walk', guestW: 32, guestH: 32, guestFrames: 4,
        bounds: [805, 144, 115, 54], emote: 'Interrogation',
        greeting: "Wait... how did I end up at a funfair? Which way is the Sunny?!"
      }),

      // === INVITÉE SPÉCIALE : Zaynab, amie de l'autrice venue visiter la fête (sprite 4 poses + portrait) ===
      new FairVisitor(300, 170, 'guest_4dir', this.game.assets, {
        name: 'Zaynab', guestFile: 'zaynab_sheet', portrait: 'portrait_zaynab',
        bounds: [-430, 142, 1340, 62], emote: 'Heart',
        dialogue: {
          text: "Moo!! I finally came to visit the fair you built — it's even cuter in person! Where should I go first?",
          choices: [
            { label: '1. Ride the Mini Carousel with me!', reply: "Yay! Pastel ponies, here I come! Ding-ding!", action: 'ring_carousel' },
            { label: '2. Try Catch the Purins!', reply: "Herding fluffy puddings into a farm? Say less, I'm on it! Promise you'll make me a Kuromi one next time though!" }
          ]
        }
      })
    ];

    // Attribuer des points d'intérêt dédiés par aile afin que l'Ouest, le Centre et l'Est restent TOUJOURS vivants !
    const westSpots = [
      { x: -430, y: 174, lookUp: false, emote: 'Heart' },       // Cherry Grove Ouest
      { x: -384, y: 150, lookUp: true,  emote: 'Heart' },       // Cotton Candy
      { x: -312, y: 150, lookUp: true,  emote: 'Happy' },       // Lemonade
      { x: -240, y: 152, lookUp: true,  emote: 'Star' },        // Prize Boutique
      { x: -100, y: 168, lookUp: false, emote: 'Exclamation' }, // Bouncy Castle (allée basse)
      { x: -334, y: 184, lookUp: false, emote: 'Happy' },       // Picnic Table 1
      { x: -194, y: 184, lookUp: false, emote: 'Heart' },       // Picnic Table 2
      { x: -96,  y: 150, lookUp: true,  emote: 'Exclamation' }, // Popcorn Cart
      { x: -64,  y: 182, lookUp: false, emote: 'Happy' }        // Bord Ouest-Centre
    ];
    const plazaSpots = [
      { x: 57,   y: 152, lookUp: true,  emote: 'Exclamation' }, // Bunny Derby
      { x: 147,  y: 152, lookUp: true,  emote: 'Star' },        // PokeMoo Feast
      { x: 240,  y: 160, lookUp: true,  emote: 'Heart' },       // Ferris Wheel
      { x: 318,  y: 178, lookUp: false, emote: 'Interrogation' }, // Games Board
      { x: 333,  y: 152, lookUp: true,  emote: 'Happy' },       // Catch the Purins
      { x: 423,  y: 152, lookUp: true,  emote: 'Star' },        // Legend of Moo
      { x: 152,  y: 184, lookUp: false, emote: 'Heart' },       // Duck Pond (gauche)
      { x: 396,  y: 186, lookUp: false, emote: 'Star' }         // Balloon Boy (droite)
    ];
    const eastSpots = [
      { x: 522,  y: 172, lookUp: false, emote: 'Happy' },       // Entrée Aile Est
      { x: 578,  y: 154, lookUp: true,  emote: 'Star' },        // Mini Carousel
      { x: 534,  y: 196, lookUp: false, emote: 'Heart' },       // Fountain Plaza Ouest
      { x: 622,  y: 196, lookUp: false, emote: 'Heart' },       // Fountain Plaza Est
      { x: 718,  y: 154, lookUp: true,  emote: 'Exclamation' }, // Stage + Fireworks
      { x: 800,  y: 158, lookUp: false, emote: 'Happy' },       // Wooden Bridge
      { x: 874,  y: 154, lookUp: true,  emote: 'Heart' }, // Photo Booth
      { x: 902,  y: 184, lookUp: false, emote: 'Star' }         // Prairie Est
    ];
    const allSpots = westSpots.concat(plazaSpots, eastSpots);

    for (const v of this.visitors) {
      if (v.stationary || v.trioMode || v.kind === 'new_bunny') continue;
      v.othersRef = this.visitors;
      if (v.name === 'Zoro' || v.name === 'Niko' || v.name === 'Zaynab') {
        v.parkSpots = allSpots; // Zoro (toujours perdu), Niko & Zaynab (visitent toute la fête) traversent les 3 ailes !
      } else if (v.pos.x < 0) {
        v.parkSpots = westSpots; // Habitués de l'Aile Ouest (Sweet Street & Boutique)
      } else if (v.pos.x > 480) {
        v.parkSpots = eastSpots; // Habitués de l'Aile Est (Carrousel, Fontaine, Scène, Pont)
      } else {
        v.parkSpots = plazaSpots; // Habitués de la Place Centrale
      }
      v.pickNextParkSpot();
      // Décaler le départ de chacun (certains admirent déjà un stand, d'autres marchent)
      if (Math.random() < 0.45) {
        v.routineState = 'PAUSE';
        v.routineTimer = Math.floor(random(60, 220));
      }
    }

    // Initialiser la tournée synchronisée du Trio Fun Gang (Kris, Ralsei, Susie)
    this.funGang = {
      kris:   this.visitors.find((v) => v.name === 'Kris'),
      ralsei: this.visitors.find((v) => v.name === 'Ralsei'),
      susie:  this.visitors.find((v) => v.name === 'Susie'),
      phase: 'HANGOUT', // 'HANGOUT' | 'WALK'
      stopIdx: 0,
      timer: 320,
      stops: [
        { x: -255, y: 158, mode: 'SNACK',  label: 'West Snacks' },
        { x: -355, y: 162, mode: 'PICNIC', label: 'Sweet Street' },
        { x: 228,  y: 160, mode: 'CHEER',  label: 'Ferris Plaza' },
        { x: 716,  y: 158, mode: 'PARTY',  label: 'Concert Stage' }
      ]
    };
    this.applyFunGangHangoutActions();

    // Initialiser le duo inséparable Wei Ying & Lan Zhan (cercles joyeux -> Lan Zhan suit Wei Ying dans tout le parc !)
    const weiYing = this.visitors.find((v) => v.name === 'Wei Ying');
    const lanZhan = this.visitors.find((v) => v.name === 'Lan Zhan');
    this.bunnyPair = {
      weiYing,
      lanZhan,
      phase: 'CIRCLE', // 'CIRCLE' | 'FOLLOW'
      timer: 260,
      cx: 210,
      cy: 174,
      angle: 0,
      dir: 1,
      stopIdx: 0,
      stops: [
        { x: 210,  y: 174 }, // Place Centrale
        { x: -240, y: 170 }, // Prize Stand / Food Court
        { x: -340, y: 176 }, // Sweet Street Ouest
        { x: 112,  y: 172 }, // Près de la Mare
        { x: 560,  y: 170 }, // Aile Est / Carrousel
        { x: 700,  y: 176 }, // Scène & Fontaine
        { x: 340,  y: 174 }  // Devant Catch the Purins
      ]
    };
    if (weiYing) weiYing.pairTarget = createVector(226, 174);
    if (lanZhan) lanZhan.pairTarget = createVector(194, 174);

    // 8. Papillons répartis sur tout le parc : 4 par aile, chacun confiné (boundaries) dans son aile
    this.butterflies = [];
    const wingBounds = [
      [-466, 78, 452, 168], // Aile Ouest
      [14,   78, 452, 168], // Place Centrale
      [494,  78, 452, 168]  // Aile Est
    ];
    for (let i = 0; i < 12; i++) {
      const wb = wingBounds[i % 3];
      const bx = random(wb[0] + 20, wb[0] + wb[2] - 20);
      const by = random(108, 226);
      this.butterflies.push(new HubButterfly(bx, by, this.game.assets, wb));
    }

    this.game.sound.playMusic('hub');
    if (data && data.toast) this.showToast(data.toast, 2600);
  }

  /** Pré-rend les 3 sols du parc dans un style 100% unifié, sans aucun décalage ni chevauchement. */
  buildAllWingGrounds() {
    if (this.westGroundImg && this.plazaGroundImg && this.eastGroundImg) return;
    const baseGround = this.game.assets.getImage('world/hub/hub_ground.png');
    const grass = [156, 204, 102];

    const makeSection = (section) => {
      const img = createGraphics(BUFFER_W, BUFFER_H);
      img.pixelDensity(1);
      img.noSmooth();
      img.background(grass[0], grass[1], grass[2]);
      img.noStroke();

      // Douces plaques d'herbe nuancées + touffes d'herbe Sprout Lands + trèfles & pâquerettes (0 coût FPS !)
      const seed = section === 'west' ? 17 : (section === 'east' ? 41 : 7);
      img.fill(146, 194, 94);
      for (let i = 0; i < 20; i++) {
        const px = ((i * 89 + seed) % 440) + 20;
        const py = ((i * 53 + 104) % 128) + 102;
        img.ellipse(px, py, 34 + (i % 3) * 10, 14 + (i % 2) * 6);
      }
      // Touffes d'herbe pixel-art (3 brins) + petits points de pâquerettes sur les pelouses hautes & basses
      for (let i = 0; i < 72; i++) {
        const tx = ((i * 67 + seed * 13) % 448) + 16;
        const ty = ((i * 41 + seed * 7) % 136) + 98;
        if (ty >= 130 && ty <= 178) continue; // garder l'allée principale propre
        // Petite touffe d'herbe verte foncée + reflet clair
        img.fill(120, 172, 78);
        img.rect(tx, ty, 1, 3);
        img.rect(tx + 2, ty - 1, 1, 4);
        img.rect(tx + 4, ty, 1, 3);
        img.fill(176, 222, 118);
        img.rect(tx + 2, ty - 1, 1, 1);
        // Micro-fleurs sauvages (pâquerettes blanches, boutons d'or, pétales roses, myosotis bleus)
        if (i % 2 === 0) {
          const cols = [[255, 252, 232], [255, 232, 126], [248, 174, 202], [174, 220, 248]];
          const fc = cols[(i + seed) % cols.length];
          const fx = tx + ((i % 3) - 1) * 5;
          const fy = ty + 4;
          img.fill(fc[0], fc[1], fc[2]);
          img.rect(fx, fy, 2, 2);
          img.fill(255, 244, 152);
          img.rect(fx, fy, 1, 1);
        }
      }

      // Herbe douce + fleurs le long de la bordure sud (dessinée AVANT les chemins pour ne jamais couper l'allée d'entrée !)
      img.fill(142, 190, 92);
      img.rect(0, 248, BUFFER_W, 24);
      for (let fx = 10; fx < BUFFER_W; fx += 28) {
        if (section === 'plaza' && fx >= 208 && fx <= 272) continue;
        img.fill(124, 174, 82);
        img.ellipse(fx + 6, 260, 14, 6);
        img.fill((fx % 56 === 10) ? img.color(248, 174, 198) : img.color(255, 238, 144));
        img.rect(fx + 4, 258, 2, 2);
        img.rect(fx + 9, 261, 2, 2);
      }

      // === TOUS LES CHEMINS EN 2 PASSES (bordure sable d'abord, intérieur ensuite -> FUSION 100% SANS COUTURE !) ===
      const drawPathsLayer = (pad) => {
        // 1. Grande allée sable continue reliant les 3 ailes
        img.rect(0, 137 - pad, BUFFER_W, 36 + pad * 2);

        if (section === 'west') {
          // Parvis devant Barbe à Papa (-408), Limonade (-336), Prize (-265) & Pop-Corn (-120) + accès Bouncy Castle bas (-100)
          img.rect(64 - pad,  126 - pad, 64 + pad * 2, 20 + pad * 2, 6);
          img.rect(136 - pad, 126 - pad, 64 + pad * 2, 20 + pad * 2, 6);
          img.rect(206 - pad, 124 - pad, 68 + pad * 2, 24 + pad * 2, 6);
          img.rect(352 - pad, 126 - pad, 64 + pad * 2, 20 + pad * 2, 6);
          img.rect(368 - pad, 168 - pad, 24 + pad * 2, 16 + pad * 2, 4);
        } else if (section === 'plaza') {
          // Place circulaire centrale + allée d'entrée descendant jusqu'au tout bas de l'écran (y=272) !
          img.ellipse(240, 166, 110 + pad * 2, 64 + pad * 2);
          img.rect(225 - pad, 170, 30 + pad * 2, BUFFER_H - 170);
          // Parvis devant les 4 stands de jeux
          for (const bx of [24, 114, 300, 390]) {
            img.rect(bx - pad, 126 - pad, 66 + pad * 2, 20 + pad * 2, 6);
          }
        } else {
          // Aile Est : parvis devant Carrousel (542), Scène (676) & Anneaux (854)
          img.rect(54 - pad,  124 - pad, 86 + pad * 2, 22 + pad * 2, 8);
          img.rect(192 - pad, 124 - pad, 92 + pad * 2, 22 + pad * 2, 8);
          img.rect(368 - pad, 126 - pad, 62 + pad * 2, 20 + pad * 2, 6);
        }
      };

      // Passe 1 : Bordure sable foncé unifiée
      img.fill(210, 184, 138);
      drawPathsLayer(3);
      // Passe 2 : Intérieur sable clair fusionné sans aucune ligne interne !
      img.fill(232, 210, 166);
      drawPathsLayer(0);

      // Petits galets décoratifs discrets sur l'allée principale
      img.fill(218, 194, 148);
      for (let gx = 12; gx < BUFFER_W; gx += 26) {
        img.rect(gx, 143 + (gx % 5), 4, 2, 1);
        img.rect(gx + 12, 163 - (gx % 4), 3, 2, 1);
      }

      if (section === 'plaza') {
        // Petits galets discrets sur l'allée d'entrée sud
        for (let gy = 196; gy < BUFFER_H - 6; gy += 18) {
          img.rect(232 + (gy % 9), gy, 3, 2, 1);
        }
        // Bassin de la mare aux canetons (cx=152, cy=212, à gauche de l'entrée)
        img.fill(107, 75, 91, 140);
        img.ellipse(152, 213, 80, 42);
        img.fill(128, 194, 218);
        img.ellipse(152, 212, 76, 38);
        img.fill(164, 218, 236);
        img.ellipse(144, 208, 44, 20);
      }

      // Clôture en bois chaleureuse Sprout Lands le long du bord sud (y=240..254) — zéro rocher !

      const drawHorizontalFenceSegment = (xStart, xEnd) => {
        if (xEnd <= xStart) return;
        // Ombre douce au pied de la clôture
        img.fill(98, 142, 72, 110);
        img.rect(xStart, 251, xEnd - xStart, 4);
        // 2 traverses horizontales en bois (haut + bas)
        img.fill(107, 75, 91);
        img.rect(xStart, 241, xEnd - xStart, 4);
        img.rect(xStart, 247, xEnd - xStart, 4);
        img.fill(204, 158, 112);
        img.rect(xStart, 242, xEnd - xStart, 2);
        img.rect(xStart, 248, xEnd - xStart, 2);
        // Poteaux verticaux réguliers tous les 16px
        for (let px = xStart; px <= xEnd - 4; px += 16) {
          img.fill(107, 75, 91);
          img.rect(px, 237, 6, 16, 1);
          img.fill(222, 178, 130);
          img.rect(px + 1, 238, 4, 14);
          img.fill(244, 214, 168);
          img.rect(px + 1, 238, 4, 2);
        }
      };

      if (section === 'plaza') {
        // Ouverture d'entrée centrale de la fête foraine (x = 212 .. 268) !
        drawHorizontalFenceSegment(0, 210);
        drawHorizontalFenceSegment(270, BUFFER_W);

        // Deux beaux piliers d'entrée bois + lanternes dorées + petits buissons fleuris
        for (const gx of [208, 264]) {
          img.fill(96, 140, 70, 120);
          img.ellipse(gx + 4, 253, 14, 5);
          img.fill(107, 75, 91);
          img.rect(gx, 232, 9, 22, 1);
          img.fill(206, 158, 110);
          img.rect(gx + 1, 233, 7, 20);
          img.fill(242, 212, 164);
          img.rect(gx + 1, 233, 3, 20);
          // Petite lanterne chaleureuse au sommet du pilier d'entrée
          img.fill(107, 75, 91);
          img.rect(gx + 1, 226, 7, 7, 1);
          img.fill(255, 240, 156);
          img.rect(gx + 2, 227, 5, 5);
          img.fill(255, 252, 224);
          img.rect(gx + 3, 228, 3, 3);
        }
      } else {
        drawHorizontalFenceSegment(section === 'west' ? 12 : 0, section === 'east' ? BUFFER_W - 12 : BUFFER_W);
      }

      // Bords Ouest & Est paysagers : haies fleuries + vraie clôture bois verticale continue + lanternes d'extrémité
      if (section === 'west' || section === 'east') {
        const isW = section === 'west';
        const hedgeX = isW ? 0 : BUFFER_W - 12;
        const fenceX = isW ? 10 : BUFFER_W - 16;

        // Haie verdoyante fleurie tout le long du bord extérieur
        for (let hy = 98; hy < 258; hy += 14) {
          img.fill(88, 138, 72);
          img.ellipse(hedgeX + 6, hy + 4, 18, 16);
          img.fill(118, 174, 92);
          img.ellipse(hedgeX + 6, hy + 2, 14, 13);
          img.fill((hy % 28 === 0) ? img.color(248, 170, 196) : img.color(255, 234, 138));
          img.rect(hedgeX + (isW ? 4 : 6), hy, 2, 2);
        }

        // Clôture bois verticale continue reliant le haut de la prairie au bord sud
        img.fill(107, 75, 91);
        img.rect(fenceX + 1, 102, 4, 144);
        img.fill(204, 158, 112);
        img.rect(fenceX + 2, 102, 2, 144);
        for (let py = 102; py <= 238; py += 17) {
          img.fill(107, 75, 91);
          img.rect(fenceX, py, 6, 12, 1);
          img.fill(222, 178, 130);
          img.rect(fenceX + 1, py + 1, 4, 10);
          img.fill(244, 214, 168);
          img.rect(fenceX + 1, py + 1, 4, 2);
        }

        // Petits poteaux lanternes encadrant la fin de l'allée sable (y = 130 & y = 176)
        for (const ly of [130, 174]) {
          img.fill(107, 75, 91);
          img.rect(fenceX, ly - 5, 6, 6, 1);
          img.fill(255, 240, 156);
          img.rect(fenceX + 1, ly - 4, 4, 4);
        }
      }
      return img;
    };

    this.westGroundImg  = makeSection('west');
    this.plazaGroundImg = makeSection('plaza');
    this.eastGroundImg  = makeSection('east');
  }

  /** Construit les arbres, cerisiers, fleurs animées et guirlandes sans aucun chevauchement. */
  buildParkDecor() {
    this.ambientTrees = [
      // Arrière-plan Ouest
      { kind: 'cherry_big', x: -468, y: 52, sortY: 96 },
      { kind: 'tree_round', x: -344, y: 66, sortY: 96 },
      { kind: 'cherry_med', x: -222, y: 58, sortY: 96 },
      { kind: 'tree_tall',  x: -48,  y: 66, sortY: 96 },
      // Arrière-plan Place Centrale (encadre proprement les 4 stands & l'arche)
      { kind: 'tree_round', x: -2,   y: 66, sortY: 96 },
      { kind: 'tree_apple', x: 86,   y: 66, sortY: 96 },
      { kind: 'tree_apple', x: 360,  y: 66, sortY: 96 },
      { kind: 'tree_round', x: 452,  y: 66, sortY: 96 },
      // Arrière-plan Est
      { kind: 'tree_tall',  x: 500,  y: 66, sortY: 96 },
      { kind: 'cherry_big', x: 632,  y: 52, sortY: 96 },
      { kind: 'tree_apple', x: 816,  y: 66, sortY: 96 },
      { kind: 'cherry_med', x: 904,  y: 64, sortY: 96 }
    ];

    this.ambientFlowers = [
      // Aile Ouest (Sweet Street & Cherry Grove)
      { sprite: 'flower_pink',   x: -444, y: 194, phase: 0.2 },
      { sprite: 'flower_yellow', x: -426, y: 222, phase: 0.7 },
      { sprite: 'mush_red',      x: -452, y: 122, phase: 1.0 },
      { sprite: 'flower_blue',   x: -362, y: 192, phase: 1.4 },
      { sprite: 'flower_yellow', x: -346, y: 224, phase: 1.1 },
      { sprite: 'flower_pink',   x: -292, y: 218, phase: 1.9 },
      { sprite: 'mush_red',      x: -268, y: 226, phase: 2.3 },
      { sprite: 'flower_blue',   x: -222, y: 192, phase: 2.0 },
      { sprite: 'flower_pink',   x: -162, y: 224, phase: 2.5 },
      { sprite: 'flower_yellow', x: -124, y: 216, phase: 2.8 },
      { sprite: 'flower_pink',   x: -64,  y: 206, phase: 2.9 },
      { sprite: 'flower_blue',   x: -34,  y: 194, phase: 3.3 },
      { sprite: 'mush_red',      x: -74,  y: 120, phase: 3.6 },
      // Place Centrale (autour des pelouses, de la mare & du pique-nique)
      { sprite: 'flower_yellow', x: 16,   y: 196, phase: 0.4 },
      { sprite: 'mush_red',      x: 18,   y: 224, phase: 0.8 },
      { sprite: 'flower_yellow', x: 102,  y: 224, phase: 0.6 },
      { sprite: 'flower_pink',   x: 196,  y: 194, phase: 1.5 },
      { sprite: 'flower_blue',   x: 198,  y: 224, phase: 2.5 },
      { sprite: 'flower_yellow', x: 274,  y: 224, phase: 1.2 },
      { sprite: 'flower_pink',   x: 368,  y: 218, phase: 1.8 },
      { sprite: 'flower_blue',   x: 422,  y: 224, phase: 2.2 },
      { sprite: 'mush_red',      x: 460,  y: 216, phase: 2.7 },
      { sprite: 'flower_yellow', x: 182,  y: 118, phase: 3.1 },
      { sprite: 'flower_pink',   x: 292,  y: 118, phase: 3.4 },
      // Aile Est (Carrousel, Fontaine, Scène, Ruisseau & Prairie)
      { sprite: 'flower_yellow', x: 506,  y: 214, phase: 0.9 },
      { sprite: 'mush_red',      x: 498,  y: 192, phase: 1.3 },
      { sprite: 'flower_blue',   x: 522,  y: 226, phase: 1.6 },
      { sprite: 'flower_pink',   x: 646,  y: 216, phase: 1.7 },
      { sprite: 'flower_yellow', x: 668,  y: 226, phase: 2.1 },
      { sprite: 'mush_red',      x: 726,  y: 224, phase: 2.6 },
      { sprite: 'flower_blue',   x: 766,  y: 216, phase: 3.1 },
      { sprite: 'flower_pink',   x: 862,  y: 226, phase: 3.5 },
      { sprite: 'flower_yellow', x: 906,  y: 212, phase: 4.0 },
      { sprite: 'flower_blue',   x: 924,  y: 192, phase: 4.4 }
    ];

    this.buntingRow = [];
    this.lightsRow = [];
    let idx = 0;
    for (let bx = -480; bx < 960; bx += 16) {
      this.buntingRow.push({ sprite: idx % 2 === 0 ? 'bunting_a' : 'bunting_b', x: bx });
      // Pas de guirlande lumineuse en travers de l'ouverture d'entrée sud (x = 204 .. 272) !
      if (bx < 204 || bx >= 272) {
        this.lightsRow.push({ x: bx, y: 242, idx });
      }
      idx++;
    }
  }

  computeTargetCamX() {
    const vw = this.game.viewW || BUFFER_W;
    const minCam = this.worldLeft;
    const maxCam = Math.max(minCam, this.worldRight - vw);
    if (!this.moo) return constrain((BUFFER_W - vw) / 2, minCam, maxCam);
    return constrain(this.moo.pos.x - vw / 2, minCam, maxCam);
  }

  showToast(msg, durationMs = 2400) {
    this.toast = msg;
    this.toastUntil = millis() + durationMs;
  }

  update() {
    if (this.overlay || this.mapOverlay || this.activeDialogue || this.wishModalOpen || (this.prizeShop && this.prizeShop.open) || (this.game.photoBooth && this.game.photoBooth.open)) return;

    if (this.mooBounceAnim) {
      // Animation complète de Moo qui saute dans le château gonflable, rebondit 4 fois puis retombe au sol !
      const ba = this.mooBounceAnim;
      ba.timer++;
      const cx = this.bouncyCastlePos.x + 32;
      const baseCy = this.bouncyCastlePos.y + 42;
      if (ba.timer <= 16) {
        const p = ba.timer / 16;
        this.moo.pos.x = lerp(ba.startX, cx, p);
        this.moo.pos.y = lerp(ba.startY, baseCy, p) - Math.sin(p * Math.PI) * 18;
      } else if (ba.timer <= 92) {
        const p = (ba.timer - 16) / 76; // 4 rebonds complets
        const bounceH = Math.abs(Math.sin(p * Math.PI * 4)) * 22;
        this.moo.pos.x = cx + Math.sin(p * Math.PI * 4) * 5;
        this.moo.pos.y = baseCy - bounceH;
        // À chaque contact avec le matelas : petit rebond sonore + squish + confettis !
        if ((ba.timer - 16) % 19 === 0) {
          this.bouncyJumpTimer = 16;
          this.game.sound.playSfx('squeak_1', 0.65);
          for (let k = 0; k < 5; k++) {
            this.fx.push(new SparkleFX(cx + random(-14, 14), baseCy - 12, 'confetti'));
          }
        }
      } else if (ba.timer <= 112) {
        const p = (ba.timer - 92) / 20;
        this.moo.pos.x = lerp(cx, ba.landX, p);
        this.moo.pos.y = lerp(baseCy, ba.landY, p) - Math.sin(p * Math.PI) * 18;
      } else {
        this.moo.pos.set(ba.landX, ba.landY);
        this.moo.stop();
        this.mooBounceAnim = null;
        this.game.sound.playSfx('ui_click', 0.5);
      }
    } else {
      // Si le passage secret sud est ouvert et que Moo est dans l'allée d'entrée, elle peut marcher au-delà du mur !
      const inExitLane = this.moo.pos.x >= 214 && this.moo.pos.x <= 266;
      const activeBounds = (this.secretGateOpen && inExitLane)
        ? [this.walkBounds[0], this.walkBounds[1], this.walkBounds[2], 274]
        : this.walkBounds;
      this.moo.step(this.solids, activeBounds);

      // Détection secrète : pousser vers le bas contre le mur invisible de la sortie sud pendant >= 14 secondes
      const pushingDown = keyIsDown(DOWN_ARROW) || keyIsDown(83);
      if (!this.secretGateOpen && inExitLane && this.moo.pos.y >= 229 && pushingDown) {
        const dtSec = Math.min(0.05, (typeof deltaTime === 'number' ? deltaTime : 16.6) / 1000);
        this.secretGatePushSec += dtSec;
        if (this.secretGatePushSec >= 14 && !this.secretGateReady) {
          this.secretGateReady = true;
          this.game.sound.playSfx('squeak_1', 0.45);
          for (let k = 0; k < 8; k++) {
            this.fx.push(new SparkleFX(240 + random(-18, 18), 240 + random(-6, 6), 'sparkle'));
          }
        }
      } else if (!this.secretGateReady) {
        this.secretGatePushSec = Math.max(0, this.secretGatePushSec - 0.04);
      }

      // Une fois le passage secret ouvert, suivre le chemin vers le sud mène à la Maison & Chambre de Moo !
      if (this.secretGateOpen && inExitLane && this.moo.pos.y >= 262) {
        this.moo.stop();
        this.game.sound.playSfx('success_bell', 0.8);
        this.game.scenes.switchTo('house', { area: 'EXTERIOR' });
        return;
      }
    }

    // Glissement de caméra continu ultra-fluide
    const dt = Math.min(0.05, (typeof deltaTime === 'number' ? deltaTime : 16.6) / 1000);
    const smooth = 1 - Math.exp(-7.5 * dt);
    const targetCamX = this.computeTargetCamX();
    this.camX += (targetCamX - this.camX) * smooth;
    if (Math.abs(targetCamX - this.camX) < 0.08) this.camX = targetCamX;

    // Mise à jour du Trio Fun Gang & du duo de lapins Wei Ying + Lan Zhan
    this.updateFunGangTrio();
    this.updateBunnyPair();

    // Mise à jour de toute la faune et des visiteurs (culling temporel pour les PNJ hors écran -> 60 FPS fluides !)
    const upL = this.camX - 96;
    const upR = this.camX + (this.game.viewW || BUFFER_W) + 96;
    for (let i = 0; i < this.visitors.length; i++) {
      const v = this.visitors[i];
      if (v.pairMode || (v.pos.x >= upL && v.pos.x <= upR) || ((frameCount + i) & 3) === 0) {
        v.step(this.moo, this.visitors, this.obstacles);
      }
    }
    if ((upR > 90 && upL < 220) || (frameCount & 3) === 0) {
      for (const d of this.ducklings) d.step(this.ducklings);
    }
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      if ((b.pos.x >= upL && b.pos.x <= upR) || ((frameCount + i) & 3) === 0) b.step(this.moo);
    }
    for (const hb of this.heldBalloons) hb.step(this.moo, this.heldBalloons);
    if (this.bouncyJumpTimer > 0) this.bouncyJumpTimer--;

    for (let i = this.fx.length - 1; i >= 0; i--) {
      this.fx[i].update();
      if (this.fx[i].isDead) this.fx.splice(i, 1);
    }

    // Pétales de cerisier qui tourbillonnent doucement dans l'Aile Ouest (uniquement si Aile Ouest visible)
    if (upL < -180) {
      for (const pt of this.cherryPetals) {
        pt.x += pt.vx + Math.sin(frameCount * 0.04 + pt.phase) * 0.14;
        pt.y += pt.vy;
        if (pt.y > 234 || pt.x < -478) {
          pt.x = random(-465, -205);
          pt.y = random(64, 92);
        }
      }
    }

    // Feux d'artifice au-dessus de la Scène (automatiques si les 4 tampons sont complétés !)
    const st = this.game.save && this.game.save.data && this.game.save.data.stars;
    const allStamped = st && st.derby > 0 && st.snake > 0 && st.ducklings > 0 && st.fox > 0;
    if (allStamped) {
      this.fireworkTimer--;
      if (this.fireworkTimer <= 0) {
        this.launchFirework(this.stagePos.x + random(14, 70), random(20, 48));
        this.fireworkTimer = Math.floor(random(140, 240));
      }
    }
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      if (!fw.burst) {
        fw.y += fw.vy;
        if (fw.y <= fw.targetY) {
          fw.burst = true;
          fw.burstFlash = 1.0;
          fw.sparks = [];
          // Couronne extérieure colorée (16 étincelles) + cœur scintillant doré (10 étincelles)
          for (let k = 0; k < 16; k++) {
            const a = (TWO_PI * k) / 16 + random(-0.08, 0.08);
            const sp = random(1.4, 2.35);
            fw.sparks.push({ x: fw.x, y: fw.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: random(32, 50), maxLife: 50, core: false });
          }
          for (let k = 0; k < 10; k++) {
            const a = (TWO_PI * k) / 10 + random(-0.15, 0.15);
            const sp = random(0.55, 1.25);
            fw.sparks.push({ x: fw.x, y: fw.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: random(24, 38), maxLife: 38, core: true });
          }
        }
      } else {
        if (fw.burstFlash > 0) fw.burstFlash = Math.max(0, fw.burstFlash - 0.055);
        for (let k = fw.sparks.length - 1; k >= 0; k--) {
          const sp = fw.sparks[k];
          sp.px = sp.x;
          sp.py = sp.y;
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.032;
          sp.vx *= 0.965;
          sp.life--;
          if (sp.life <= 0) fw.sparks.splice(k, 1);
        }
        if (fw.sparks.length === 0) this.fireworks.splice(i, 1);
      }
    }

    // Sons d'ambiance discrets de fête foraine (gazouillis près de la mare)
    this.ambientSoundTimer--;
    if (this.ambientSoundTimer <= 0) {
      this.ambientSoundTimer = Math.floor(random(340, 560));
      const dPond = dist(this.moo.pos.x, this.moo.pos.y, this.pondCenter.x, this.pondCenter.y);
      if (dPond < 110) {
        this.game.sound.playSfx('squeak_1', 0.25);
      }
    }

    // Détection de la zone d'interaction devant Moo
    const prevTrigger = this.promptTrigger;
    this.promptTrigger =
      this.triggers.find(({ rect: [x, y, w, h] }) =>
        this.moo.pos.x > x && this.moo.pos.x < x + w &&
        this.moo.pos.y > y && this.moo.pos.y < y + h
      ) || null;

    // Détection du visiteur le plus proche auquel Moo peut parler avec [Space]
    this.nearbyVisitor = null;
    let bestD2 = 38 * 38;
    for (const v of this.visitors) {
      if (!v.greeting && !v.dialogue) continue;
      const dx = v.pos.x - this.moo.pos.x;
      const dy = v.pos.y - this.moo.pos.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        this.nearbyVisitor = v;
      }
    }

    // Masquer la bulle d'émote du PNJ ciblé quand sa bulle de dialogue (•••) est affichée (évite tout chevauchement)
    const showSpeechTarget = this.nearbyVisitor && !this.promptTrigger && !this.activeDialogue &&
      !this.overlay && !this.mapOverlay && (!this.prizeShop || !this.prizeShop.open);
    for (const v of this.visitors) {
      v.suppressEmote = Boolean(showSpeechTarget && v === this.nearbyVisitor);
    }

    if (
      this.promptTrigger &&
      this.promptTrigger !== prevTrigger &&
      ['derby', 'snake', 'ducklings', 'fox'].includes(this.promptTrigger.id)
    ) {
      const awarded = this.game.save.claimFirstVisitBonus(this.promptTrigger.id);
      if (awarded) {
        this.game.sound.playSfx('success_bell', 0.8);
        this.showToast('First visit to ' + this.promptTrigger.title + '! +2 tickets', 2600);
      }
    }
  }

  /** Ouvre la boîte de dialogue RPG avec un NPC (salutation, portrait éventuel ou choix multiples). */
  startNpcDialogue(npc) {
    if (!npc) return;
    this.moo.stop();
    npc.facingLeft = this.moo.pos.x < npc.pos.x;
    this.game.sound.playSfx('ui_click', 0.7);
    this.dialogueChoiceIdx = 0;

    // Dialogue contextuel de Niko selon l'endroit du parc où il se promène !
    let dlg = npc.dialogue;
    if (npc.name === 'Niko') {
      if (npc.pos.x < 0) {
        dlg = {
          text: "Whoa, Moo! The Food Court smells just like Mama's hazelnut pancakes!!",
          choices: [
            { label: '1. Grab Cotton Candy with Niko!', reply: "Yum!! Almost as fluffy and sweet as pancakes!", action: 'treat_cotton' },
            { label: '2. Want to bounce in the castle?', reply: "Ooh! Let's jump super high — I'll hold my hat tight!" }
          ]
        };
      } else if (npc.pos.x > 500 && npc.pos.x < 670) {
        dlg = {
          text: "Whoa, Moo! This Wishing Fountain glows almost as warmly as my Sun!",
          choices: [
            { label: '1. Make a wish at the Fountain!', reply: "I wish for pancakes for everyone at the funfair!", action: 'open_wish' },
            { label: '2. Keep the Sun safe, Niko!', reply: "I will! And thank you for showing me around!" }
          ]
        };
      } else {
        dlg = {
          text: "The Ferris Wheel and string lights remind me of the Refuge, Moo!",
          choices: [
            { label: '1. Watch the Stage fireworks!', reply: "Ooh! They sparkle like tiny suns in the sky!", action: 'stage_fireworks' },
            { label: '2. Enjoy exploring the fair!', reply: "Hehe, thanks Moo! I'll rest on my stool if my paws get tired!" }
          ]
        };
      }
    }

    if (dlg) {
      this.activeDialogue = {
        npc,
        speaker: npc.name,
        portrait: npc.portrait || null,
        text: dlg.text,
        choices: dlg.choices || [],
        stage: 'ASK',
        pendingAction: null
      };
    } else if (npc.greeting) {
      this.activeDialogue = {
        npc,
        speaker: npc.name,
        portrait: npc.portrait || null,
        text: npc.greeting,
        choices: [],
        stage: 'REPLY',
        pendingAction: null
      };
    }
  }

  /** Valide un choix dans la conversation avec un NPC. */
  pickDialogueChoice(idx) {
    if (!this.activeDialogue || this.activeDialogue.stage !== 'ASK') return;
    const ch = this.activeDialogue.choices[idx];
    if (!ch) return;
    this.game.sound.playSfx('success_bell', 0.55);
    this.activeDialogue.text = ch.reply;
    this.activeDialogue.stage = 'REPLY';
    this.activeDialogue.pendingAction = ch.action || null;
    if (ch.action === 'pet_fox' && this.activeDialogue.npc) {
      for (let i = 0; i < 8; i++) {
        this.fx.push(new SparkleFX(this.activeDialogue.npc.pos.x + random(-8, 8), this.activeDialogue.npc.pos.y - 16, 'sparkle'));
      }
    }
  }

  /** Ferme la boîte de dialogue (et exécute l'action éventuelle du choix). */
  closeDialogue() {
    if (!this.activeDialogue) return;
    const action = this.activeDialogue.pendingAction;
    this.activeDialogue = null;
    this.game.sound.playSfx('ui_click', 0.6);
    if (action === 'open_prize') this.prizeShop.show();
    else if (action === 'ring_carousel') this.interactWithProp('carousel');
    else if (action === 'treat_cotton') this.interactWithProp('cotton_candy');
    else if (action === 'treat_lemonade') this.interactWithProp('lemonade');
    else if (action === 'stage_fireworks') this.interactWithProp('stage');
    else if (action === 'open_wish') this.interactWithProp('fountain');
  }

  /** Ouvre la fenêtre de saisie de vœu de la Fontaine à Vœux ! */
  openWishModal() {
    const modal = document.getElementById('wish-modal');
    const input = document.getElementById('wish-input');
    const subBtn = document.getElementById('wish-submit');
    const canBtn = document.getElementById('wish-cancel');
    if (!modal || !input) {
      this.completeWish('a wonderful funfair day');
      return;
    }
    this.moo.stop();
    this.wishModalOpen = true;
    input.value = '';
    modal.classList.add('open');
    setTimeout(() => input.focus(), 30);

    const doSubmit = () => {
      const txt = input.value.trim();
      this.closeWishModal();
      this.completeWish(txt || 'a lucky secret wish');
    };
    const doCancel = () => this.closeWishModal();

    subBtn.onclick = (e) => { e.stopPropagation(); doSubmit(); };
    canBtn.onclick = (e) => { e.stopPropagation(); doCancel(); };
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); doSubmit(); }
      else if (e.key === 'Escape') { e.preventDefault(); doCancel(); }
    };
  }

  closeWishModal() {
    this.wishModalOpen = false;
    const modal = document.getElementById('wish-modal');
    if (modal) modal.classList.remove('open');
  }

  completeWish(wishText) {
    if (this.game.save && this.game.save.data) {
      this.game.save.data.lastWish = wishText;
      this.game.save.save();
    }
    this.game.sound.playSfx('success_bell', 0.75);
    for (let i = 0; i < 14; i++) {
      this.fx.push(new SparkleFX(this.fountainPos.x + random(-10, 10), this.fountainPos.y - 8, 'sparkle'));
    }
    this.fx.push(new SparkleFX(this.fountainPos.x, this.fountainPos.y - 18, 'text', 'WISH SENT!', color(255, 242, 150)));
    this.showToast('Your wish "' + wishText + '" sparkles in the fountain!', 3200);
  }

  /** Déclenche une interaction joyeuse avec les objets environnementaux du parc. */
  interactWithProp(id) {
    if (id === 'photo_booth') {
      this.moo.stop();
      this.game.sound.playSfx('ui_click', 0.7);
      if (this.game.photoBooth) this.game.photoBooth.openModal();
      return;
    }
    if (id === 'fountain') {
      this.openWishModal();
    } else if (id === 'cotton_candy') {
      this.game.sound.playSfx('squeak_2', 0.55);
      for (let i = 0; i < 8; i++) {
        this.fx.push(new SparkleFX(this.moo.pos.x + random(-8, 8), this.moo.pos.y - 18, 'confetti'));
      }
      this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 26, 'text', 'YUM!', color(252, 178, 206)));
      this.showToast('Fluffy strawberry cotton candy! So sweet!', 2000);
    } else if (id === 'popcorn') {
      this.game.sound.playSfx('squeak_double_1', 0.55);
      for (let i = 0; i < 10; i++) {
        this.fx.push(new SparkleFX(this.popcornCartPos.x + 24 + random(-8, 8), this.popcornCartPos.y + 18, 'sparkle'));
      }
      this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 26, 'text', 'POP POP!', color(255, 232, 128)));
      this.showToast('Warm buttered carnival popcorn!', 2000);
    } else if (id === 'carousel') {
      this.game.sound.playSfx('success_bell', 0.7);
      for (let i = 0; i < 12; i++) {
        this.fx.push(new SparkleFX(this.carouselPos.x + 36 + random(-22, 22), this.carouselPos.y + 24, 'confetti'));
      }
      this.fx.push(new SparkleFX(this.carouselPos.x + 36, this.carouselPos.y + 4, 'text', 'DING-DING!', color(255, 244, 166)));
      this.showToast('The Mini Carousel chimes merrily!', 2000);
    } else if (id === 'lemonade') {
      this.game.sound.playSfx('success_bell', 0.65);
      for (let i = 0; i < 8; i++) {
        this.fx.push(new SparkleFX(this.lemonadeCartPos.x + 24 + random(-14, 14), this.lemonadeCartPos.y + 18, 'sparkle'));
      }
      this.fx.push(new SparkleFX(this.lemonadeCartPos.x + 24, this.lemonadeCartPos.y + 2, 'text', 'ZESTY!', color(255, 240, 128)));
      this.showToast('Chilled sparkling funfair lemonade!', 2000);
    } else if (id === 'bouncy') {
      if (this.mooBounceAnim) return;
      this.moo.stop();
      this.bouncyJumpTimer = 24;
      this.mooBounceAnim = {
        timer: 0,
        startX: this.moo.pos.x,
        startY: this.moo.pos.y,
        landX: this.bouncyCastlePos.x + 32,
        landY: this.bouncyCastlePos.y + 12
      };
      this.game.sound.playSfx('squeak_double_1', 0.8);
      for (let i = 0; i < 10; i++) {
        this.fx.push(new SparkleFX(this.bouncyCastlePos.x + 32 + random(-22, 22), this.bouncyCastlePos.y + 18, 'confetti'));
      }
      this.fx.push(new SparkleFX(this.bouncyCastlePos.x + 32, this.bouncyCastlePos.y + 2, 'text', 'BOING!!', color(255, 220, 240)));
      this.showToast('Boing!! Wheee!!', 2100);
    } else if (id === 'stage') {
      this.game.sound.playSfx('success_bell', 0.85);
      for (let k = 0; k < 3; k++) {
        this.launchFirework(this.stagePos.x + 16 + k * 26 + random(-6, 6), random(16, 44));
      }
      this.fx.push(new SparkleFX(this.stagePos.x + 42, this.stagePos.y - 2, 'text', 'FIREWORKS!', color(255, 232, 136)));
      this.showToast('Boom! Funfair Fireworks Show!', 2200);
    } else if (id === 'balloon_boy') {
      if (this.heldBalloons.length >= 3) {
        this.game.sound.playSfx('ui_click', 0.7);
        this.fx.push(new SparkleFX(404, 174, 'text', 'MAX 3!', color(255, 236, 150)));
        this.showToast('You already have 3 balloons attached! (Max 3)', 2200);
        return;
      }
      const palette = HeldBalloon.PALETTE;
      const pick = palette[Math.floor(random(palette.length))];
      const slot = this.heldBalloons.length;
      const balloon = new HeldBalloon(404, 168, slot, pick);
      this.heldBalloons.push(balloon);
      this.game.sound.playSfx('success_bell', 0.75);
      for (let i = 0; i < 8; i++) {
        this.fx.push(new SparkleFX(404 + random(-10, 10), 170 + random(-8, 8), 'confetti'));
      }
      this.fx.push(new SparkleFX(this.moo.pos.x, this.moo.pos.y - 34, 'text', pick.name.toUpperCase() + '!', color(...pick.col)));
      this.showToast('Balloon Boy gave you a ' + pick.name + ' balloon! (' + this.heldBalloons.length + '/3)', 2400);
    }
  }

  /** Lance une fusée de feu d'artifice pastel au-dessus de la scène. */
  launchFirework(x, targetY) {
    const palettes = [
      [255, 148, 178],
      [255, 232, 124],
      [148, 218, 255],
      [212, 164, 252],
      [164, 238, 168]
    ];
    this.fireworks.push({
      x,
      y: this.stagePos.y + 10,
      vy: -2.4,
      targetY,
      col: palettes[Math.floor(random(palettes.length))],
      burst: false,
      sparks: []
    });
  }

  /** Attribue les animations d'action synchronisées du Trio Fun Gang (boire, gâteau, applaudir, barbe à papa). */
  applyFunGangHangoutActions() {
    const fg = this.funGang;
    if (!fg || !fg.kris || !fg.ralsei || !fg.susie) return;
    const stop = fg.stops[fg.stopIdx];
    const cx = stop.x;
    fg.kris.trioFaceX = cx;
    fg.ralsei.trioFaceX = cx;
    fg.susie.trioFaceX = cx;
    fg.kris.emoteTimer = 0;
    fg.ralsei.emoteTimer = 0;
    fg.susie.emoteTimer = 0;

    if (stop.mode === 'SNACK') {
      // Pause gourmande au Food Court Ouest : Kris & Susie boivent un soda, Ralsei tient son gâteau !
      fg.kris.trioAction   = { file: 'kris_act_drink',   w: 32, h: 34, frames: 4, speed: 8, emote: 'Happy',       allowFlip: false };
      fg.ralsei.trioAction = { file: 'ralsei_act_cake',  w: 32, h: 32, frames: 4, speed: 8, emote: 'Heart',       allowFlip: false };
      fg.susie.trioAction  = { file: 'susie_act_drink',  w: 32, h: 36, frames: 4, speed: 8, emote: 'Happy',       allowFlip: false };
    } else if (stop.mode === 'PICNIC') {
      // Sweet Street : Kris tient son ballon doré, Ralsei applaudit, Susie danse avec ses deux glaces roses !
      fg.kris.trioAction   = { file: 'kris_act_balloon', w: 32, h: 36, frames: 4, speed: 8, emote: 'Star',        allowFlip: false };
      fg.ralsei.trioAction = { file: 'ralsei_act_cheer', w: 36, h: 36, frames: 8, speed: 6, emote: 'Heart',       allowFlip: false };
      fg.susie.trioAction  = { file: 'susie_act_laugh',  w: 36, h: 38, frames: 8, speed: 7, emote: 'Happy',       allowFlip: false };
    } else if (stop.mode === 'CHEER') {
      // Jeux forains à la Place Centrale : Kris & Susie jouent du gros maillet rose, Ralsei fait tournoyer son écharpe !
      fg.kris.trioAction   = { file: 'kris_act_mallet',  w: 42, h: 36, frames: 8, speed: 6, emote: 'Exclamation', allowFlip: false };
      fg.ralsei.trioAction = { file: 'ralsei_act_dance', w: 44, h: 36, frames: 8, speed: 6, emote: 'Heart',       allowFlip: true };
      fg.susie.trioAction  = { file: 'susie_act_mallet', w: 42, h: 38, frames: 8, speed: 6, emote: 'Happy',       allowFlip: false };
    } else {
      // PARTY devant la Scène Est : Ralsei lance des boules de feu magiques, Susie célèbre, Kris agite son ballon doré + feu d'artifice !
      fg.kris.trioAction   = { file: 'kris_act_balloon', w: 32, h: 36, frames: 4, speed: 8, emote: 'Star',        allowFlip: false };
      fg.ralsei.trioAction = { file: 'ralsei_act_magic', w: 40, h: 36, frames: 8, speed: 6, emote: 'Star',        allowFlip: true };
      fg.susie.trioAction  = { file: 'susie_act_cheer',  w: 36, h: 38, frames: 8, speed: 7, emote: 'Exclamation', allowFlip: false };
      this.launchFirework(this.stagePos.x + 42, 26);
    }
  }

  /** Machine à états du Trio Fun Gang : HANGOUT (action ensemble) -> WALK (marche groupée vers le spot suivant) -> boucle. */
  updateFunGangTrio() {
    const fg = this.funGang;
    if (!fg || !fg.kris || !fg.ralsei || !fg.susie) return;
    const members = [fg.kris, fg.ralsei, fg.susie];
    const offsets = [[0, 0], [24, 2], [-24, 4]];

    if (fg.phase === 'HANGOUT') {
      fg.timer--;
      // Alterner les émotes toutes les 1.5s pour donner l'impression qu'ils discutent & rient !
      if (fg.timer % 90 === 0) {
        const emotes = ['Happy', 'Heart', 'Star', 'Exclamation'];
        for (const m of members) {
          if (m.trioAction) {
            m.trioAction.emote = emotes[Math.floor(random(emotes.length))];
            m.emoteTimer = 0;
          }
        }
      }
      if (fg.timer <= 0) {
        fg.stopIdx = (fg.stopIdx + 1) % fg.stops.length;
        fg.phase = 'WALK';
        fg.timer = 1400; // Garde-fou anti-blocage
        const nextStop = fg.stops[fg.stopIdx];
        for (let i = 0; i < members.length; i++) {
          members[i].trioAction = null;
          members[i].trioTarget = createVector(nextStop.x + offsets[i][0], nextStop.y + offsets[i][1]);
        }
      }
    } else {
      // WALK : Ralsei et Susie marchent en formation avec Kris jusqu'au prochain lieu
      fg.timer--;
      const stop = fg.stops[fg.stopIdx];
      for (let i = 0; i < members.length; i++) {
        const tgt = stop.x + offsets[i][0];
        const tgy = stop.y + offsets[i][1];
        if (members[i].trioTarget) members[i].trioTarget.set(tgt, tgy);
        else members[i].trioTarget = createVector(tgt, tgy);
      }

      const allArrived = members.every((m) =>
        m.trioTarget && p5.Vector.dist(m.pos, m.trioTarget) < 16
      );
      if (allArrived || fg.timer <= 0) {
        fg.phase = 'HANGOUT';
        fg.timer = 360; // ~6 secondes d'action animée ensemble avant de repartir !
        this.applyFunGangHangoutActions();
      }
    }
  }

  /**
   * Routine synchronisée du duo Wei Ying (noir au ruban rouge) & Lan Zhan (blanc) :
   * 1) CIRCLE : courent joyeusement en rond l'un autour de l'autre (~4.5s).
   * 2) FOLLOW : Wei Ying bondit vers un nouveau coin du parc et Lan Zhan le suit fidèlement !
   */
  updateBunnyPair() {
    const bp = this.bunnyPair;
    if (!bp || !bp.weiYing || !bp.lanZhan) return;
    const wy = bp.weiYing;
    const lz = bp.lanZhan;

    bp.timer--;
    if (bp.phase === 'CIRCLE') {
      bp.angle += 0.095 * bp.dir;
      const rx = 20;
      const ry = 11;
      wy.maxSpeed = 0.92;
      lz.maxSpeed = 0.92;
      wy.pairTarget.set(bp.cx + Math.cos(bp.angle) * rx, bp.cy + Math.sin(bp.angle) * ry);
      lz.pairTarget.set(bp.cx + Math.cos(bp.angle + Math.PI) * rx, bp.cy + Math.sin(bp.angle + Math.PI) * ry);

      if (bp.timer <= 0) {
        bp.phase = 'FOLLOW';
        bp.stopIdx = (bp.stopIdx + 1 + Math.floor(random(bp.stops.length - 1))) % bp.stops.length;
        const nextStop = bp.stops[bp.stopIdx];
        bp.cx = nextStop.x;
        bp.cy = nextStop.y;
        bp.timer = 540; // Garde-fou (~9s max)
        wy.pairTarget.set(nextStop.x, nextStop.y);
      }
    } else {
      // FOLLOW : Wei Ying mène la balade, Lan Zhan le suit juste derrière !
      wy.maxSpeed = 0.85;
      lz.maxSpeed = 0.88;
      const dx = wy.pos.x - lz.pos.x;
      const dy = wy.pos.y - lz.pos.y;
      const d = Math.hypot(dx, dy) || 1;
      const trailX = wy.pos.x - (dx / d) * 18;
      const trailY = wy.pos.y - (dy / d) * 14;
      lz.pairTarget.set(trailX, trailY);

      const distToStop = Math.hypot(wy.pos.x - bp.cx, wy.pos.y - bp.cy);
      if (distToStop < 16 || bp.timer <= 0) {
        bp.phase = 'CIRCLE';
        bp.cx = constrain(wy.pos.x, -390, 840);
        bp.cy = constrain(wy.pos.y, 156, 198);
        bp.dir = Math.random() < 0.5 ? 1 : -1;
        bp.angle = Math.atan2(wy.pos.y - bp.cy, wy.pos.x - bp.cx);
        bp.timer = Math.floor(random(240, 320));
      }
    }
  }

  draw(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const vw = this.game.viewW || BUFFER_W;
    const vh = this.game.viewH || BUFFER_H;
    const oy = Math.floor((vh - BUFFER_H) / 2);
    const camOffset = -Math.round(this.camX);
    const skyMood = 'auto';
    const groundTop = 94;

    g.background(156, 204, 102);

    // === 0. CIEL PARALLAXE 7 COUCHES ===
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.draw(g, assets, skyMood, vw, this.camX, oy);
    }

    // === 1. MONDE CONTINU [-480 .. 960] avec frustum culling horizontal (60 FPS fluides !) ===
    const visL = Math.round(this.camX) - 72;
    const visR = Math.round(this.camX) + vw + 72;
    g.push();
    g.translate(camOffset, oy);

    // Sols pré-rendus : ne dessiner que les ailes visibles à l'écran !
    if (this.westGroundImg && visL < 0)             g.image(this.westGroundImg,  -BUFFER_W, groundTop, BUFFER_W, BUFFER_H - groundTop, 0, groundTop, BUFFER_W, BUFFER_H - groundTop);
    if (this.plazaGroundImg && visR > 0 && visL < BUFFER_W) g.image(this.plazaGroundImg, 0, groundTop, BUFFER_W, BUFFER_H - groundTop, 0, groundTop, BUFFER_W, BUFFER_H - groundTop);
    if (this.eastGroundImg && visR > BUFFER_W)      g.image(this.eastGroundImg,  BUFFER_W,  groundTop, BUFFER_W, BUFFER_H - groundTop, 0, groundTop, BUFFER_W, BUFFER_H - groundTop);

    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.drawHorizonBlend(g, skyMood, Math.max(this.worldLeft, visL), Math.min(this.worldRight, visR), groundTop);
    }

    // Ondulations & zones au sol : dessinées uniquement si visibles !
    if (visR > 90 && visL < 220)   this.drawPondSurfaceDetails(g, this.pondCenter.x, this.pondCenter.y);
    if (visR > 720)                this.drawEastCreekAndBridge(g);
    if (visR > 495 && visL < 665)  this.drawFountainPlazaGround(g, this.fountainPos.x, this.fountainPos.y);
    if (visL < -150)               this.drawWestFoodCourtGround(g);

    // Fleurs animées par la brise (uniquement celles dans la fenêtre visible !)
    for (const fl of this.ambientFlowers) {
      if (fl.x < visL || fl.x > visR) continue;
      const sp = assets.getSprite(fl.sprite);
      const sway = Math.round(Math.sin(frameCount * 0.045 + fl.phase) * 0.8);
      if (sp) g.image(sp, fl.x + sway, fl.y);
    }

    // Nappe de pique-nique + encas pixel-art (uniquement si visible)
    if (visR > 16 && visL < 96) {
      const blanketSp = assets.getSprite('picnic_blanket');
      if (blanketSp) g.image(blanketSp, 26, 192);
      const toast = assets.getSheetFrame('world/decor/picnic_foods.png', 16, 16, 2, 0);
      const sandwich = assets.getSheetFrame('world/decor/picnic_foods.png', 16, 16, 6, 0);
      const onigiri = assets.getSheetFrame('world/decor/picnic_foods.png', 16, 16, 0, 1);
      if (toast) g.image(toast, 45, 199, 11, 11);
      if (sandwich) g.image(sandwich, 54, 210, 11, 11);
      if (onigiri) g.image(onigiri, 34, 216, 10, 10);
    }

    // === 2. TOUS LES OBJETS TRIÉS EN Y (frustum culling horizontal complet : zéro dessin hors écran !) ===
    const nearId = this.promptTrigger ? this.promptTrigger.id : null;
    const items = [];
    const pushVis = (xMin, xMax, sortY, draw) => {
      if (xMax < visL || xMin > visR) return;
      items.push({ sortY, draw });
    };

    // Guirlandes de fanions colorés (placées DERRIÈRE tous les stands + culling horizontal !)
    items.push({
      sortY: 100,
      draw: () => {
        for (const b of this.buntingRow) {
          if (b.x < visL || b.x > visR) continue;
          const sp = assets.getSprite(b.sprite);
          const sway = Math.round(Math.sin(frameCount * 0.045 + b.x * 0.04) * 1);
          if (sp) g.image(sp, b.x, 90 + ((Math.abs(b.x) / 16) % 2 ? 1 : 0) + sway);
        }
      }
    });

    // Arbres & cerisiers en fleurs (avec léger balancement + culling horizontal)
    for (const tr of this.ambientTrees) {
      if (tr.x + 48 < visL || tr.x - 16 > visR) continue;
      items.push({
        sortY: tr.sortY,
        draw: () => {
          const sway = Math.round(Math.sin(frameCount * 0.03 + tr.x * 0.02) * 0.6);
          if (tr.kind === 'cherry_big') this.drawCherryBlossom(g, tr.x + sway, tr.y, 'big');
          else if (tr.kind === 'cherry_med') this.drawCherryBlossom(g, tr.x + sway, tr.y, 'med');
          else {
            const sp = assets.getSprite(tr.kind);
            if (sp) g.image(sp, tr.x + sway, tr.y);
          }
        }
      });
    }

    // Arche d'entrée MOO'S FUNFAIR + Grande Roue centrale illuminée
    pushVis(140, 340, 94, () => {
      this.drawArchPillarsAndLanterns(g, 154, 18);
      const sign = assets.getSprite('title_sign');
      if (sign) g.image(sign, 154, 18);
    });
    pushVis(180, 300, 134, () => this.drawAnimatedFerrisWheel(g, 240, 88));

    // Les 4 stands de jeux principaux (sprites 56x64 personnalisés avec enseignes intégrées)
    for (let bi = 0; bi < this.booths.length; bi++) {
      const b = this.booths[bi];
      if (b.x + b.w < visL || b.x > visR) continue;
      items.push({
        sortY: b.y + b.h,
        draw: () => {
          const sp = assets.getSprite(b.sprite);
          if (sp) g.image(sp, b.x, b.y);
          this.drawMainBoothProps(g, font, b.id, b.x, b.y, nearId === b.id);
        }
      });
    }

    // Aile Ouest : Barbe à Papa, Limonade, Prize Boutique détaillé & Pop-Corn (culling horizontal)
    pushVis(this.cottonCartPos.x, this.cottonCartPos.x + 52, this.cottonCartPos.y + this.cottonCartPos.h,
      () => this.drawCottonCandyCart(g, font, this.cottonCartPos, nearId === 'cotton_candy'));
    pushVis(this.lemonadeCartPos.x, this.lemonadeCartPos.x + 52, this.lemonadeCartPos.y + this.lemonadeCartPos.h,
      () => this.drawLemonadeStand(g, font, this.lemonadeCartPos, nearId === 'lemonade'));
    pushVis(this.prizeBoothPos.x, this.prizeBoothPos.x + 60, this.prizeBoothPos.y + this.prizeBoothPos.h, () => {
      const sp = assets.getImage('world/hub/booths/booth_prize.png');
      if (sp) g.image(sp, this.prizeBoothPos.x, this.prizeBoothPos.y);
      this.drawPrizeBoothDecor(g, this.prizeBoothPos.x, this.prizeBoothPos.y, nearId === 'prize');
    });
    pushVis(this.bouncyCastlePos.x, this.bouncyCastlePos.x + 68, this.bouncyCastlePos.y + this.bouncyCastlePos.h,
      () => this.drawBouncyCastle(g, this.bouncyCastlePos, nearId === 'bouncy'));
    pushVis(this.popcornCartPos.x, this.popcornCartPos.x + 52, this.popcornCartPos.y + this.popcornCartPos.h,
      () => this.drawPopcornCart(g, font, this.popcornCartPos, nearId === 'popcorn'));

    // Aile Est : Mini Carrousel animé + Scène & Feux d'artifice + Stand Anneaux (culling horizontal)
    pushVis(this.carouselPos.x - 8, this.carouselPos.x + 80, this.carouselPos.y + this.carouselPos.h,
      () => this.drawMiniCarousel(g, this.carouselPos, nearId === 'carousel'));
    pushVis(this.stagePos.x - 8, this.stagePos.x + 92, this.stagePos.y + this.stagePos.h,
      () => this.drawConcertStage(g, font, this.stagePos, nearId === 'stage'));
    pushVis(this.photoBoothPos.x, this.photoBoothPos.x + 56, this.photoBoothPos.y + this.photoBoothPos.h,
      () => this.drawPhotoBooth(g, font, this.photoBoothPos, nearId === 'photo_booth'));

    // Mobilier, scènes narratives, panneaux & animaux (tous cullés par zone visible !)
    pushVis(-444, -400, 206, () => this.drawWoodenBench(g, -432, 196));
    pushVis(-390, -346, 216, () => this.drawFoodCourtTable(g, -368, 200, [246, 152, 188], 'pink'));
    pushVis(-345, -301, 216, () => this.drawFoodCourtTable(g, -323, 200, [124, 198, 242], 'blue'));
    pushVis(-300, -256, 216, () => this.drawFoodCourtTable(g, -278, 200, [248, 214, 92],  'yellow'));
    pushVis(-255, -211, 216, () => this.drawFoodCourtTable(g, -233, 200, [148, 220, 158], 'mint'));
    pushVis(-410, -195, 228, () => this.drawFoodCourtLights(g, skyMood));
    pushVis(684,  724,  206, () => this.drawWoodenBench(g, 690, 196));
    pushVis(-458, -420, 214, () => this.drawCherryBlossom(g, -444, 198, 'bush'));
    pushVis(860,  904,  220, () => this.drawCherryBlossom(g, 874,  214, 'bush'));

    // Panier pique-nique + amis lapins + chat endormi (scène narrative)
    pushVis(30, 56,  222, () => { const sp = assets.getSprite('picnic_basket'); if (sp) g.image(sp, 35, 208); });
    pushVis(40, 76,  218, () => { const img = assets.getSheetFrame('characters/animals/bunnies/bunny_lavender.png', 32, 32, 0, 0); if (img) g.image(img, 42, 190); });
    pushVis(56, 92,  220, () => { const img = assets.getSheetFrame('characters/animals/bunnies/bunny_mint.png', 32, 32, 1, 0); if (img) g.image(img, 58, 192); });
    pushVis(78, 108, 222, () => this.drawSleepingCat(g, 86, 214));

    // Chat aux ballons (à droite de l'entrée : x=380) tenant un grand bouquet de 7 ballons pastel !
    pushVis(370, 434, 212, () => {
      const spriteBalloons = [
        { sp: 'balloon_red',    x: 384, y: 155, ph: 0.2 },
        { sp: 'balloon_yellow', x: 398, y: 147, ph: 1.4 },
        { sp: 'balloon_blue',   x: 412, y: 155, ph: 2.6 }
      ];
      const extraBalloons = [
        { x: 376, y: 162, ph: 0.8, col: [248, 158, 194] }, // Rose pastel
        { x: 391, y: 143, ph: 2.0, col: [198, 166, 242] }, // Lavande
        { x: 407, y: 143, ph: 3.1, col: [148, 224, 178] }, // Menthe
        { x: 421, y: 161, ph: 4.2, col: [252, 198, 134] }  // Pêche
      ];
      g.push();
      g.stroke(107, 75, 91, 185);
      g.strokeWeight(1);
      for (const bl of spriteBalloons) {
        const by = bl.y + Math.sin(frameCount * 0.05 + bl.ph) * 2;
        g.line(bl.x + 6, Math.round(by + 13), 404, 198);
      }
      for (const bl of extraBalloons) {
        const by = bl.y + Math.sin(frameCount * 0.055 + bl.ph) * 2;
        g.line(bl.x + 5, Math.round(by + 11), 404, 198);
      }
      g.pop();
      const catSp = assets.getSheetFrame('characters/npcs/catboy/kid_4dir_sheet.png', 48, 48, 0, 0);
      if (catSp) g.image(catSp, 380, 168);
      g.push();
      g.noStroke();
      for (const bl of extraBalloons) {
        const bx = bl.x;
        const by = Math.round(bl.y + Math.sin(frameCount * 0.055 + bl.ph) * 2);
        g.fill(107, 75, 91);
        g.ellipse(bx + 5, by + 5, 11, 13);
        g.fill(bl.col[0], bl.col[1], bl.col[2]);
        g.ellipse(bx + 5, by + 5, 9, 11);
        g.fill(255, 252, 244, 190);
        g.rect(bx + 3, by + 2, 2, 3);
        g.fill(107, 75, 91);
        g.rect(bx + 4, by + 11, 2, 1);
      }
      g.pop();
      for (const bl of spriteBalloons) {
        const sp = assets.getSprite(bl.sp);
        if (sp) g.image(sp, bl.x, Math.round(bl.y + Math.sin(frameCount * 0.05 + bl.ph) * 2));
      }
    });

    // Panneau MAP & Panneau GAMES (espacés proprement sans chevauchement)
    pushVis(this.mapBoardPos.x - 6, this.mapBoardPos.x + 30, this.mapBoardPos.y + this.mapBoardPos.h,
      () => this.drawMapSignpost(g, font, this.mapBoardPos));
    pushVis(this.posterPos.x, this.posterPos.x + 70, this.posterPos.y + this.posterPos.h, () => {
      const pSp = assets.getSprite('poster_board');
      if (pSp) g.image(pSp, this.posterPos.x, this.posterPos.y);
      const layout = assets.hubLayout;
      if (layout && layout.games) {
        layout.games.forEach((gm, i) => {
          const [sx, sy] = layout.poster.slots_in_sprite[i];
          this.drawGameLogo(g, gm.id, this.posterPos.x + sx + 11, this.posterPos.y + sy + 8, 0.95);
        });
      }
    });

    // Grenouille près de la mare (gauche) + Canard de bain (Tiny Swords) + Vache paisible
    pushVis(98,  124, 224, () => this.drawPondFrog(g, 108, 214));
    pushVis(140, 162, 215, () => {
      const rdCol = Math.floor(frameCount / 14) % 3;
      const rd = assets.getSheetFrame('packs/tiny_swords/terrain/Decorations/Rubber Duck/Rubber duck.png', 32, 32, rdCol, 0);
      if (rd) g.image(rd, 144, 210 + Math.round(Math.sin(frameCount * 0.08) * 1.2), 14, 14);
    });
    pushVis(436, 472, 202, () => {
      const cowCol = Math.floor(frameCount / 22) % 3;
      const cow = assets.getSheetFrame('characters/animals/ambient/cow_sheet.png', 32, 32, cowCol, 0);
      if (cow) g.image(cow, 438, 174);
    });

    // Moutons broutant paisiblement (Tiny Swords) dans les prairies Ouest & Est
    pushVis(-452, -412, 226, () => {
      const shCol = Math.floor(frameCount / 9) % 12;
      const sh = assets.getSheetFrame('packs/tiny_swords/terrain/Resources/Meat/Sheep/Sheep_Grass.png', 128, 128, shCol, 0);
      if (sh) g.image(sh, -448, 200, 32, 32);
    });
    pushVis(884, 922, 222, () => {
      const shCol = Math.floor(frameCount / 9 + 5) % 12;
      const sh = assets.getSheetFrame('packs/tiny_swords/terrain/Resources/Meat/Sheep/Sheep_Grass.png', 128, 128, shCol, 0);
      g.push();
      g.translate(902, 200);
      g.scale(-1, 1);
      if (sh) g.image(sh, -16, 0, 32, 32);
      g.pop();
    });

    // Fontaine à vœux (Est) + Bancs & Lampadaires de l'esplanade + Faon paisible + Lampadaires de jardin
    pushVis(this.fountainPos.x - 56, this.fountainPos.x - 32, this.fountainPos.y - 6,  () => this.drawGardenLamp(g, this.fountainPos.x - 44, this.fountainPos.y - 24, skyMood));
    pushVis(this.fountainPos.x + 28, this.fountainPos.x + 52, this.fountainPos.y - 6,  () => this.drawGardenLamp(g, this.fountainPos.x + 40, this.fountainPos.y - 24, skyMood));
    pushVis(this.fountainPos.x - 66, this.fountainPos.x - 28, this.fountainPos.y + 8,  () => this.drawWoodenBench(g, this.fountainPos.x - 58, this.fountainPos.y + 2));
    pushVis(this.fountainPos.x + 28, this.fountainPos.x + 68, this.fountainPos.y + 8,  () => this.drawWoodenBench(g, this.fountainPos.x + 34, this.fountainPos.y + 2));
    pushVis(this.fountainPos.x - 36, this.fountainPos.x + 36, this.fountainPos.y + 10, () => this.drawHubFountain(g, this.fountainPos.x, this.fountainPos.y, nearId === 'fountain'));
    pushVis(864,  908,  208, () => this.drawMeadowDeer(g, 878, 204));
    pushVis(-362, -338, 132, () => this.drawGardenLamp(g, -350, 114, skyMood));
    pushVis(-142, -118, 132, () => this.drawGardenLamp(g, -130, 114, skyMood));
    pushVis(502,  526,  132, () => this.drawGardenLamp(g, 514,  114, skyMood));
    pushVis(652,  676,  132, () => this.drawGardenLamp(g, 664,  114, skyMood));
    pushVis(760,  784,  132, () => this.drawGardenLamp(g, 772,  114, skyMood));

    // Visiteurs, canetons & Moo (culling horizontal pour garder 60 FPS !)
    for (const v of this.visitors) {
      if (v.pos.x < visL || v.pos.x > visR) continue;
      items.push({
        sortY: v.pos.y,
        draw: () => {
          v.show(g);
          if (v.kind === 'fox_nap') this.drawSleepZzz(g, v.pos.x + 6, v.pos.y - 16);
        }
      });
    }
    if (visR > 90 && visL < 220) {
      for (const d of this.ducklings) items.push({ sortY: d.pos.y, draw: () => d.show(g) });
    }
    const mooSortY = this.mooBounceAnim ? this.bouncyCastlePos.y + this.bouncyCastlePos.h + 4 : this.moo.pos.y;
    items.push({ sortY: mooSortY, draw: () => this.moo.show(g, this.game.save.data.equippedOutfit) });

    items.sort((a, b) => a.sortY - b.sortY).forEach((it) => it.draw());

    // === 3. LUMIÈRES BASSES, PAPILLONS, ABEILLES & FX (avec culling horizontal) ===
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;
    for (const l of this.lightsRow) {
      if (l.x < visL || l.x > visR) continue;
      const lit = (Math.floor(frameCount / 28) + l.idx) % 2 === 0;
      const sp = assets.getSprite(lit ? 'lights_on' : 'lights_dim');
      if (sp) g.image(sp, l.x, l.y);
      if (lit && sb > 0.1) {
        g.noStroke();
        g.fill(255, 232, 142, Math.round(52 * sb));
        g.circle(l.x + 8, l.y + 4, 14);
      }
    }
    for (const bf of this.butterflies) {
      if (bf.pos.x >= visL && bf.pos.x <= visR) bf.show(g);
    }
    for (const hb of this.heldBalloons) hb.show(g, this.moo);
    this.drawHubBees(g);

    // Pétales de cerisier flottants (Aile Ouest — uniquement si visible)
    if (visL < -180) {
      g.noStroke();
      for (const pt of this.cherryPetals) {
        if (pt.x < visL || pt.x > visR) continue;
        g.fill(255, 196, 214, 215);
        g.rect(Math.round(pt.x), Math.round(pt.y), 2, 2);
        g.fill(255, 226, 236, 180);
        g.rect(Math.round(pt.x) + 1, Math.round(pt.y) - 1, 1, 1);
      }
    }

    for (const fx of this.fx) fx.show(g, assets);

    if (Vehicle.debug) {
      for (const obs of this.obstacles) obs.showDebug(g);
    }

    // Bulle d'invitation au-dessus de Moo (stand / objet interactif OU visiteur proche)
    if (!this.overlay && !this.mapOverlay && !this.activeDialogue && !this.wishModalOpen && !this.prizeShop.open) {
      if (this.promptTrigger) {
        const labels = {
          poster:       'Pick a game! (P / Space)',
          map:          'Open Funfair Map! (Space)',
          prize:        'Open Prize Boutique! (Space)',
          bouncy:       'Bounce in the Castle! (Space)',
          cotton_candy: 'Get Cotton Candy! (Space)',
          lemonade:     'Grab Fresh Lemonade! (Space)',
          popcorn:      'Grab Popcorn! (Space)',
          carousel:     'Ring Carousel Bell! (Space)',
          stage:        'Launch Fireworks Show! (Space)',
          fountain:     'Make a Wish! (Space)',
          photo_booth:  'Take Silly Pics! (Space)',
          balloon_boy:  this.heldBalloons.length >= 3 ? 'Max 3 Balloons! (Full Bouquet)' : 'Get a Balloon! (' + this.heldBalloons.length + '/3) (Space)'
        };
        const label = labels[this.promptTrigger.id] || ('Play ' + this.promptTrigger.title + '? (Space)');
        PixelUI.drawTag(g, font, label, this.moo.pos.x, this.moo.pos.y - 40 + Math.sin(frameCount * 0.12) * 1.4);
      } else if (this.nearbyVisitor) {
        // Petite icône pixel de bulle de dialogue animée (•••) au-dessus du personnage !
        const ix = Math.round(this.nearbyVisitor.pos.x);
        const iy = Math.round(this.nearbyVisitor.pos.y - (this.nearbyVisitor.emoteY - 1) + Math.sin(frameCount * 0.14) * 1.5);
        g.push();
        g.noStroke();
        g.fill(107, 75, 91);
        g.rect(ix - 8, iy - 6, 16, 11, 3);
        g.triangle(ix - 2, iy + 5, ix + 2, iy + 5, ix, iy + 8);
        g.fill(255, 250, 224);
        g.rect(ix - 7, iy - 5, 14, 9, 2);
        g.triangle(ix - 1, iy + 4, ix + 1, iy + 4, ix, iy + 7);
        // 3 petits points qui ondulent doucement
        g.fill(189, 117, 126);
        for (let k = 0; k < 3; k++) {
          const dy = Math.round(Math.sin(frameCount * 0.16 + k * 1.1) * 0.8);
          g.rect(ix - 4 + k * 3, iy - 1 + dy, 2, 2);
        }
        g.pop();
      }
    }

    g.pop();

    // Voile crépusculaire / nocturne + éclairage lumineux coloré + feux d'artifice éclatants par-dessus !
    if (typeof SkyBackdrop !== 'undefined') {
      SkyBackdrop.drawMoodGlaze(g, skyMood, vw, vh);
      this.drawNightLightsOverlay(g, skyMood, oy);
    }
    this.drawFireworksOverlay(g, skyMood, oy);

    if (Vehicle.debug) {
      PixelUI.drawTag(g, font, 'DEBUG [H]: Vehicles, Routines & Avoid', vw - 118, 22, g.color(223, 240, 187));
    }

    this.drawHud(g);
    if (this.overlay) { PixelUI.flushLayer(g); this.drawPosterOverlay(g); }
    if (this.mapOverlay) { PixelUI.flushLayer(g); this.drawMapOverlay(g); }
    if (this.activeDialogue) { PixelUI.flushLayer(g); this.drawDialogueOverlay(g); }
    if (this.prizeShop && this.prizeShop.open) { PixelUI.flushLayer(g); this.prizeShop.draw(g); }

    if (millis() < this.toastUntil && this.toast) {
      const w = Math.round(PixelUI.measureText(g, this.toast, 9) + 16);
      const cx = Math.round(vw / 2);
      PixelUI.panel(g, cx - Math.round(w / 2), vh - 26, w, 18, g.color(223, 240, 187));
      PixelUI.txt(g, font, this.toast, cx, vh - 23, g.color(70, 101, 80), CENTER, 9, w - 8);
    }
  }

  /** Grand Carrousel pastel féerique : socle velours, colonne dorée, 5 poneys galopants 3D, baldaquin festonné & fanion ! */
  drawMiniCarousel(g, c, isNear) {
    const t = frameCount;
    const cx = c.x + 36;
    const baseY = c.y + 58;
    const skyMood = 'auto';
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;

    g.push();
    g.noStroke();

    // Halo lumineux chaleureux (renforcé au coucher de soleil ou quand Moo s'approche)
    const haloA = isNear ? Math.round(36 + Math.sin(t * 0.14) * 14) : Math.round(14 + 34 * sb);
    g.fill(255, 242, 186, haloA);
    g.ellipse(cx, baseY - 16, 86, 66);

    // 1. Socle rond à étages avec jupe rose-velours et bordure dorée
    g.fill(72, 54, 68, 72);
    g.ellipse(cx, baseY + 6, 78, 22);
    // Jupe inférieure festonnée
    g.fill(107, 75, 91);
    g.ellipse(cx, baseY + 4, 74, 21);
    g.fill(198, 114, 134);
    g.ellipse(cx, baseY + 2, 71, 19);
    g.fill(244, 212, 126);
    g.ellipse(cx, baseY + 1, 70, 17);
    // Plancher en bois crème chaud
    g.fill(228, 192, 146);
    g.ellipse(cx, baseY, 66, 15);
    g.fill(250, 238, 206);
    g.ellipse(cx, baseY - 1, 56, 11);

    // 2. 5 Poneys de carrousel détaillés en orbite 3D (arrière -> colonne centrale -> avant)
    const ponySpecs = [
      { body: [252, 248, 240], mane: [246, 152, 178], saddle: [246, 152, 178] }, // Blanc & Rose
      { body: [255, 232, 168], mane: [212, 148, 86],  saddle: [138, 202, 236] }, // Crème doré & Ciel
      { body: [234, 212, 248], mane: [184, 136, 224], saddle: [252, 224, 124] }, // Lavande & Or
      { body: [254, 208, 218], mane: [255, 248, 230], saddle: [164, 218, 156] }, // Pêche-rose & Menthe
      { body: [204, 234, 248], mane: [252, 224, 134], saddle: [246, 152, 178] }  // Bleu ciel & Rose
    ];

    const ponies = [];
    for (let i = 0; i < 5; i++) {
      const a = t * 0.022 + (TWO_PI * i) / 5;
      ponies.push({
        x: Math.round(cx + Math.cos(a) * 23),
        z: Math.sin(a),
        facingLeft: Math.sin(a) > 0, // Tourne dans le sens naturel de l'orbite !
        bob: Math.round(Math.sin(t * 0.095 + i * 1.35) * 3),
        spec: ponySpecs[i]
      });
    }
    ponies.sort((a, b) => a.z - b.z);

    const drawPony = (p) => {
      const py = Math.round(baseY - 11 + p.z * 4.5 + p.bob);
      // Barre torsadée en laiton doré
      g.fill(198, 152, 68);
      g.rect(p.x, c.y + 22, 2, 34);
      g.fill(255, 238, 156);
      g.rect(p.x, c.y + 22, 1, 34);

      g.push();
      g.translate(p.x, py);
      if (p.facingLeft) g.scale(-1, 1);
      const b = p.spec.body;
      const m = p.spec.mane;
      const s = p.spec.saddle;

      // Queue flottante
      g.fill(m[0], m[1], m[2]);
      g.rect(-7, -2, 3, 4, 1);
      // Contour corps + pattes cabrées
      g.fill(107, 75, 91);
      g.rect(-5, -4, 10, 6, 2);
      g.rect(-4, 2, 2, 3);
      g.rect(3, 1, 2, 3);
      // Corps pastel du poney
      g.fill(b[0], b[1], b[2]);
      g.rect(-4, -3, 8, 4, 1);
      g.rect(-3, 2, 1, 2);
      g.rect(3, 1, 1, 2);
      // Selle colorée + détail or
      g.fill(s[0], s[1], s[2]);
      g.rect(-2, -3, 4, 3);
      g.fill(252, 224, 118);
      g.rect(-1, -3, 2, 1);
      // Encolure + tête + oreille + crinière
      g.fill(107, 75, 91);
      g.rect(2, -8, 5, 5, 1);
      g.fill(b[0], b[1], b[2]);
      g.rect(3, -7, 4, 3, 1);
      g.rect(4, -9, 1, 2); // petite oreille
      g.fill(m[0], m[1], m[2]);
      g.rect(1, -7, 2, 4); // crinière
      g.fill(72, 48, 62);
      g.rect(5, -6, 1, 1); // œil mignon
      g.pop();
    };

    // Poneys à l'arrière
    for (const p of ponies) {
      if (p.z < 0) drawPony(p);
    }

    // 3. Colonne centrale ornée (panneaux crème/rose + garnitures dorées + lumières)
    g.fill(107, 75, 91);
    g.rect(cx - 7, c.y + 20, 14, 36);
    g.fill(248, 236, 206);
    g.rect(cx - 6, c.y + 20, 12, 35);
    g.fill(242, 174, 192);
    g.rect(cx - 4, c.y + 24, 8, 26);
    g.fill(248, 212, 108);
    g.rect(cx - 6, c.y + 22, 12, 2);
    g.rect(cx - 6, c.y + 50, 12, 3);
    g.rect(cx - 1, c.y + 24, 2, 26);
    // Petites lumières scintillantes sur la colonne
    const colLit = Math.floor(t / 16) % 2 === 0;
    g.fill(colLit ? g.color(255, 250, 188) : g.color(255, 218, 168));
    g.rect(cx - 5, c.y + 30, 2, 2);
    g.rect(cx + 3, c.y + 30, 2, 2);
    g.rect(cx - 5, c.y + 42, 2, 2);
    g.rect(cx + 3, c.y + 42, 2, 2);

    // Poneys à l'avant (passent devant la colonne centrale !)
    for (const p of ponies) {
      if (p.z >= 0) drawPony(p);
    }

    // 4. Grand toit chapiteau pastel rayé avec nervures dorées
    g.fill(107, 75, 91);
    g.triangle(cx - 38, c.y + 24, cx, c.y - 1, cx + 38, c.y + 24);
    g.fill(246, 152, 178); // Rose bonbon
    g.triangle(cx - 35, c.y + 23, cx, c.y + 1, cx + 35, c.y + 23);
    g.fill(255, 246, 218); // Crème
    g.triangle(cx - 24, c.y + 23, cx, c.y + 1, cx + 24, c.y + 23);
    g.fill(158, 214, 240); // Bleu ciel pastel
    g.triangle(cx - 13, c.y + 23, cx, c.y + 1, cx + 13, c.y + 23);
    g.fill(255, 246, 218); // Panneau central crème
    g.triangle(cx - 5, c.y + 23, cx, c.y + 1, cx + 5, c.y + 23);

    // Nervures dorées fines du chapiteau
    g.stroke(246, 206, 102, 200);
    g.strokeWeight(1);
    g.line(cx, c.y + 2, cx - 24, c.y + 22);
    g.line(cx, c.y + 2, cx + 24, c.y + 22);
    g.line(cx, c.y + 2, cx - 12, c.y + 22);
    g.line(cx, c.y + 2, cx + 12, c.y + 22);
    g.noStroke();

    // 5. Frise festonnée dorée & 11 ampoules féeriques scintillantes
    g.fill(107, 75, 91);
    g.rect(cx - 37, c.y + 21, 74, 7, 2);
    g.fill(218, 120, 144);
    g.rect(cx - 36, c.y + 22, 72, 5, 1);
    // Festons arrondis suspendus sous le bord du toit
    for (let sx = cx - 33; sx <= cx + 33; sx += 6) {
      g.fill(107, 75, 91);
      g.circle(sx, c.y + 28, 6);
      g.fill(252, 224, 134);
      g.circle(sx, c.y + 27, 4);
    }
    for (let i = 0; i < 11; i++) {
      const lx = cx - 32 + i * 6.4;
      const lit = (Math.floor(t / 10) + i) % 2 === 0;
      if (lit && sb > 0.1) {
        g.fill(255, 242, 162, Math.round(70 * sb));
        g.circle(lx + 1, c.y + 24, 8);
      }
      g.fill(lit ? g.color(255, 250, 180) : g.color(255, 198, 212));
      g.rect(Math.round(lx), c.y + 23, 2, 2);
    }

    // 6. Flèche dorée + étoile + petit fanion rose qui flotte au vent !
    g.fill(107, 75, 91);
    g.rect(cx - 1, c.y - 10, 3, 11);
    g.fill(252, 214, 96);
    g.rect(cx, c.y - 9, 1, 10);
    g.circle(cx, c.y - 2, 5);
    const wave = Math.round(Math.sin(t * 0.14) * 1.5);
    g.fill(246, 134, 168);
    g.triangle(cx + 1, c.y - 10, cx + 11, c.y - 8 + wave, cx + 1, c.y - 5);
    g.fill(255, 246, 188);
    g.rect(cx - 1, c.y - 3, 2, 2);
    g.pop();
  }

  /** Chariot Barbe à Papa & Douceurs (world/decor/candy_and_pie.png) — Interactif ! */
  drawCottonCandyCart(g, font, c, isNear) {
    const x = c.x;
    const y = c.y;
    g.push();
    g.noStroke();
    if (isNear) {
      g.fill(255, 236, 200, Math.round(28 + Math.sin(frameCount * 0.14) * 14));
      g.rect(x - 2, y + 4, c.w + 4, c.h, 4);
    }
    // Roues + corps du chariot
    g.fill(107, 75, 91);
    g.circle(x + 11, y + 45, 10);
    g.circle(x + 37, y + 45, 10);
    g.fill(218, 178, 134);
    g.circle(x + 11, y + 45, 6);
    g.circle(x + 37, y + 45, 6);
    g.fill(107, 75, 91);
    g.rect(x + 4, y + 26, 40, 19, 2);
    g.fill(248, 186, 206);
    g.rect(x + 5, y + 27, 38, 17, 1);
    g.fill(252, 244, 218);
    g.rect(x + 5, y + 27, 38, 4);
    // Poteaux + auvent rayé rose & crème
    g.fill(144, 98, 93);
    g.rect(x + 6, y + 12, 3, 16);
    g.rect(x + 39, y + 12, 3, 16);
    for (let i = 0; i < 6; i++) {
      g.fill(i % 2 === 0 ? g.color(246, 152, 174) : g.color(252, 244, 218));
      g.rect(x + 3 + i * 7, y + 6, 7, 8);
    }
    // Vrais bonbons pixel-art (world/decor/candy_and_pie.png) sur le chariot !
    const pie = this.game.assets.getSheetFrame('world/decor/candy_and_pie.png', 16, 16, 0, 0);
    const candy = this.game.assets.getSheetFrame('world/decor/candy_and_pie.png', 16, 16, 1, 0);
    const pop = this.game.assets.getSheetFrame('world/decor/candy_and_pie.png', 16, 16, 3, 0);
    if (pie) g.image(pie, x + 8, y + 16, 11, 11);
    if (candy) g.image(candy, x + 19, y + 15, 11, 11);
    if (pop) g.image(pop, x + 30, y + 16, 11, 11);
    PixelUI.panel(g, x + 4, y + 33, 40, 10, g.color(252, 244, 218));
    this.drawWorldSign(g, 'SWEETS', x + 24, y + 38, g.color(168, 78, 104));
    g.pop();
  }

  /** Chariot Pop-Corn animé avec grains dorés qui sautent — Interactif ! */
  drawPopcornCart(g, font, c, isNear) {
    const x = c.x;
    const y = c.y;
    const t = frameCount;
    g.push();
    g.noStroke();
    if (isNear) {
      g.fill(255, 244, 180, Math.round(28 + Math.sin(t * 0.14) * 14));
      g.rect(x - 2, y + 4, c.w + 4, c.h, 4);
    }
    // Roues + caisse rayée rouge/crème
    g.fill(107, 75, 91);
    g.circle(x + 11, y + 45, 10);
    g.circle(x + 37, y + 45, 10);
    g.fill(218, 178, 134);
    g.circle(x + 11, y + 45, 6);
    g.circle(x + 37, y + 45, 6);
    g.fill(107, 75, 91);
    g.rect(x + 4, y + 26, 40, 19, 2);
    for (let i = 0; i < 6; i++) {
      g.fill(i % 2 === 0 ? g.color(224, 92, 98) : g.color(252, 244, 218));
      g.rect(x + 6 + i * 6, y + 27, 6, 17);
    }
    // Vitrine transparente avec pop-corn animé !
    g.fill(224, 244, 252, 165);
    g.rect(x + 8, y + 13, 32, 13);
    g.fill(255, 238, 152);
    for (let i = 0; i < 6; i++) {
      const popY = Math.round(Math.abs(Math.sin(t * 0.12 + i * 1.3)) * 4);
      g.circle(x + 12 + i * 5, y + 23 - popY, 4);
    }
    // Auvent doré & rouge
    for (let i = 0; i < 6; i++) {
      g.fill(i % 2 === 0 ? g.color(252, 214, 102) : g.color(224, 92, 98));
      g.rect(x + 3 + i * 7, y + 6, 7, 7);
    }
    PixelUI.panel(g, x + 3, y + 33, 42, 10, g.color(252, 244, 218));
    this.drawWorldSign(g, 'POPCORN', x + 24, y + 38, g.color(168, 66, 68));
    g.pop();
  }

  /** Grande Roue centrale illuminée (8 nacelles droites + passagers + 16 ampoules + halo). */
  drawAnimatedFerrisWheel(g, cx, cy) {
    const r = 34;
    const rot = frameCount * 0.008;
    const podColors = [
      [246, 152, 174], [252, 222, 128], [158, 212, 236], [176, 226, 158],
      [212, 176, 232], [250, 188, 138], [246, 152, 174], [158, 212, 236]
    ];
    g.push();
    g.noStroke();
    g.fill(255, 244, 194, 26);
    g.circle(cx, cy, r * 2.45);
    g.fill(255, 250, 224, 28);
    g.circle(cx, cy, r * 1.7);

    // Support en A + socle
    g.stroke(107, 75, 91);
    g.strokeWeight(5);
    g.line(cx, cy, cx - 22, cy + 44);
    g.line(cx, cy, cx + 22, cy + 44);
    g.stroke(166, 118, 92);
    g.strokeWeight(3);
    g.line(cx, cy, cx - 22, cy + 44);
    g.line(cx, cy, cx + 22, cy + 44);
    g.noStroke();
    g.fill(107, 75, 91);
    g.rect(cx - 28, cy + 41, 56, 7, 2);
    g.fill(182, 137, 98);
    g.rect(cx - 26, cy + 42, 52, 5, 1);

    // Rayons + jante
    g.stroke(144, 98, 93);
    g.strokeWeight(1.5);
    for (let i = 0; i < 8; i++) {
      const a = rot + (TWO_PI * i) / 8;
      g.line(cx, cy, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
    }
    g.noFill();
    g.stroke(107, 75, 91);
    g.strokeWeight(4);
    g.circle(cx, cy, r * 2);
    g.stroke(236, 212, 172);
    g.strokeWeight(2);
    g.circle(cx, cy, r * 2);
    g.stroke(182, 137, 98);
    g.strokeWeight(1);
    g.circle(cx, cy, r * 1.2);

    // 16 ampoules scintillantes
    g.noStroke();
    for (let i = 0; i < 16; i++) {
      const a = rot + (TWO_PI * i) / 16;
      const lit = (Math.floor(frameCount / 14) + i) % 2 === 0;
      g.fill(lit ? g.color(255, 246, 164) : g.color(255, 188, 198, 210));
      g.rect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 2, 2);
    }

    // Moyeu doré
    g.fill(107, 75, 91);
    g.circle(cx, cy, 10);
    g.fill(247, 224, 134);
    g.circle(cx, cy, 6);

    // 8 Nacelles droites avec silhouettes de passagers
    for (let i = 0; i < 8; i++) {
      const a = rot + (TWO_PI * i) / 8;
      const gx = Math.round(cx + Math.cos(a) * r);
      const gy = Math.round(cy + Math.sin(a) * r);
      const col = podColors[i];
      g.stroke(107, 75, 91);
      g.strokeWeight(1);
      g.line(gx, gy, gx, gy + 3);
      g.fill(col[0], col[1], col[2]);
      g.rect(gx - 4, gy + 3, 8, 7, 1);
      g.noStroke();
      g.fill(255, 250, 232);
      g.rect(gx - 3, gy + 4, 6, 3);
      if (i % 2 === 0) {
        g.fill(107, 75, 91, 185);
        g.rect(gx - 2, gy + 4, 2, 2);
        g.rect(gx + 1, gy + 5, 2, 1);
      }
    }
    g.pop();
  }

  drawArchPillarsAndLanterns(g, ox, oyObj) {
    const glow = Math.round(45 + Math.sin(frameCount * 0.08) * 16);
    g.push();
    g.noStroke();
    const xs = [ox + 10, ox + 154];
    for (let i = 0; i < xs.length; i++) {
      const px = xs[i];
      g.fill(107, 75, 91);
      g.rect(px, oyObj + 32, 8, 64);
      g.fill(144, 98, 93);
      g.rect(px + 1, oyObj + 32, 6, 63);
      g.fill(218, 178, 134);
      g.rect(px + 1, oyObj + 34, 2, 58);

      const lx = i === 0 ? px + 9 : px - 5;
      const ly = oyObj + 40;
      g.fill(255, 232, 148, glow);
      g.circle(lx + 2, ly + 4, 14);
      g.fill(107, 75, 91);
      g.rect(lx, ly, 4, 6, 1);
      g.fill(255, 236, 152);
      g.rect(lx + 1, ly + 1, 2, 4);

      g.fill(118, 174, 98);
      g.rect(px - 2, oyObj + 91, 12, 4, 1);
      g.fill(i === 0 ? g.color(246, 152, 174) : g.color(252, 224, 134));
      g.rect(px, oyObj + 90, 2, 2);
      g.rect(px + 6, oyObj + 91, 2, 2);
    }
    g.pop();
  }

  /** Dessine une enseigne directement sur le buffer monde g (reste collée au stand, sous Moo & les menus !). */
  drawWorldSign(g, text, cx, cy, col) {
    g.push();
    g.noStroke();
    g.fill(col);
    if (this.game.assets && this.game.assets.font) {
      g.textFont(this.game.assets.font);
    } else {
      g.textFont('monospace');
    }
    g.textSize(7);
    g.textAlign(CENTER, CENTER);
    g.text(text, Math.round(cx), Math.round(cy));
    g.pop();
  }

  /** Halo interactif discret autour des 4 stands principaux (les nouveaux sprites 56x64 incluent déjà tout le décor !). */
  drawMainBoothProps(g, font, id, x, y, isNear) {
    if (!isNear) return;
    const t = frameCount;
    g.push();
    g.noStroke();
    g.fill(255, 246, 176, Math.round(28 + Math.sin(t * 0.14) * 14));
    g.rect(x - 2, y + 8, 60, 56, 4);
    g.pop();
  }

  /** Halo interactif + cadeaux animés encadrant la nouvelle Prize Boutique 56x64 sans masquer son sprite. */
  drawPrizeBoothDecor(g, x, y, isNear) {
    const t = frameCount;
    g.push();
    g.noStroke();
    if (isNear) {
      g.fill(255, 242, 178, Math.round(28 + Math.sin(t * 0.14) * 14));
      g.rect(x - 2, y + 8, 60, 56, 4);
    }
    const giftCol = Math.floor(t / 16) % 4;
    const redGift = this.game.assets.getSheetFrame('world/decor/present_red.png', 16, 16, giftCol, 0);
    const greenGift = this.game.assets.getSheetFrame('world/decor/present_green.png', 16, 16, (giftCol + 2) % 4, 0);
    if (redGift) g.image(redGift, x - 13, y + 46, 14, 14);
    if (greenGift) g.image(greenGift, x + 55, y + 48, 13, 13);
    g.pop();
  }

  /** Cabine Photo interactive de l'Aile Est (remplace l'ancien stand Rings). */
  drawPhotoBooth(g, font, ph, isNear) {
    const x = ph.x;
    const y = ph.y;
    const t = frameCount;
    g.push();
    g.noStroke();

    // Ombre douce au sol
    g.fill(68, 96, 62, 65);
    g.ellipse(x + 25, y + 57, 48, 8);

    // Corps de la cabine photo (crème pastel + cadre bois prune)
    g.fill(107, 75, 91);
    g.rect(x + 4, y + 18, 42, 39, 2);
    g.fill(248, 236, 214);
    g.rect(x + 6, y + 20, 38, 35);

    // Rideau de velours rose framboise légèrement entrouvert à gauche
    g.fill(74, 44, 66);
    g.rect(x + 9, y + 24, 17, 29); // Intérieur sombre de la cabine
    g.fill(210, 96, 134);
    g.rect(x + 9, y + 24, 7, 29);
    g.fill(236, 132, 166);
    g.rect(x + 11, y + 24, 2, 29);
    g.fill(184, 76, 114);
    g.rect(x + 22, y + 24, 4, 29);

    // Objectif d'appareil photo + voyant flash clignotant à l'intérieur !
    g.fill(142, 128, 146);
    g.rect(x + 16, y + 32, 6, 5, 1);
    g.fill(186, 232, 255);
    g.rect(x + 18, y + 33, 2, 3);
    const flashOn = Math.floor(t / 18) % 2 === 0;
    g.fill(flashOn ? g.color(255, 242, 148) : g.color(246, 132, 146));
    g.rect(x + 20, y + 29, 2, 2);

    // Panneau latéral droit : mini bande de 3 photos Polaroid épinglées !
    g.fill(226, 206, 180);
    g.rect(x + 28, y + 24, 13, 28, 1);
    g.fill(255, 252, 244);
    g.rect(x + 30, y + 26, 9, 24);
    g.fill(246, 178, 204); g.rect(x + 31, y + 27, 7, 6);
    g.fill(176, 224, 210); g.rect(x + 31, y + 35, 7, 6);
    g.fill(250, 218, 138); g.rect(x + 31, y + 43, 7, 6);

    // Auvent rayé rose pastel & crème
    for (let i = 0; i < 6; i++) {
      const sx = x + 2 + i * 8;
      const sw = Math.min(8, x + 48 - sx);
      g.fill(107, 75, 91); g.rect(sx, y + 13, sw, 11);
      g.fill(i % 2 === 0 ? g.color(ph.stripe[0], ph.stripe[1], ph.stripe[2]) : g.color(247, 236, 198));
      g.rect(sx + 1, y + 14, sw - 2, 8);
    }

    // Enseigne lumineuse PHOTO + petit flash d'appareil sur le toit
    PixelUI.panel(g, x + 7, y + 1, 36, 12, isNear ? g.color(255, 246, 206) : g.color(247, 236, 198));
    this.drawWorldSign(g, 'PHOTO', x + 25, y + 7, g.color(142, 66, 102));

    // Petites ampoules scintillantes sur les coins de l'enseigne
    const bulbCol = (Math.floor(t / 12) % 2 === 0) ? g.color(255, 240, 150) : g.color(255, 178, 208);
    g.fill(bulbCol);
    g.rect(x + 5, y + 2, 2, 2);
    g.rect(x + 43, y + 2, 2, 2);
    g.pop();
  }

  /** Stands Tarot & Rings "SOON" de l'Aile Est. */
  drawThemedSoonBooth(g, font, ph) {
    const x = ph.x;
    const y = ph.y;
    const t = frameCount;
    g.push();
    g.noStroke();
    g.fill(ph.label === 'TAROT' ? g.color(84, 62, 108) : g.color(236, 224, 198));
    g.rect(x + 5, y + 22, 40, 20);
    g.fill(107, 75, 91);
    g.rect(x + 4, y + 22, 5, 34);
    g.rect(x + 41, y + 22, 5, 34);
    g.fill(182, 137, 98);
    g.rect(x + 5, y + 23, 3, 32);
    g.rect(x + 42, y + 23, 3, 32);

    if (ph.label === 'RINGS') {
      g.fill(246, 244, 236);
      g.rect(x + 14, y + 31, 3, 7);
      g.rect(x + 23, y + 31, 3, 7);
      g.rect(x + 32, y + 31, 3, 7);
      g.noFill();
      g.stroke(246, 152, 174); g.strokeWeight(1); g.ellipse(x + 18, y + 36, 6, 3);
      g.stroke(252, 222, 128); g.ellipse(x + 30, y + 36, 6, 3);
      g.noStroke();
    } else {
      g.fill(248, 214, 114);
      g.rect(x + 13, y + 26, 2, 2);
      g.rect(x + 34, y + 27, 2, 2);
      g.fill(176, 224, 248);
      g.triangle(x + 25, y + 24, x + 22, y + 30, x + 28, y + 30);
      const flick = Math.floor(t / 10) % 2;
      g.fill(255, 236, 156);
      g.rect(x + 13, y + 34 - flick, 2, 2);
      g.rect(x + 35, y + 34 + flick, 2, 2);
    }

    g.fill(107, 75, 91); g.rect(x + 3, y + 38, 44, 19);
    g.fill(218, 178, 134); g.rect(x + 4, y + 39, 42, 5);
    g.fill(166, 118, 92); g.rect(x + 4, y + 45, 42, 11);

    for (let i = 0; i < 6; i++) {
      const sx = x + 2 + i * 8;
      const sw = Math.min(8, x + 48 - sx);
      g.fill(107, 75, 91); g.rect(sx, y + 13, sw, 13);
      g.fill(i % 2 === 0 ? g.color(ph.stripe[0], ph.stripe[1], ph.stripe[2]) : g.color(247, 236, 198));
      g.rect(sx + 1, y + 14, sw - 2, 10);
    }
    PixelUI.panel(g, x + 8, y + 2, 34, 11, g.color(247, 236, 198));
    this.drawWorldSign(g, ph.label, x + 25, y + 7, g.color(107, 75, 91));
    PixelUI.panel(g, x + 11, y + 45, 28, 10, g.color(247, 236, 198));
    this.drawWorldSign(g, 'SOON', x + 25, y + 50, g.color(144, 98, 93));
    g.pop();
  }

  drawWoodenBench(g, x, y) {
    g.push();
    g.noStroke();
    g.fill(68, 96, 62, 70);
    g.rect(x + 1, y + 8, 22, 4, 2);
    g.fill(107, 75, 91);
    g.rect(x, y, 24, 10, 2);
    g.fill(198, 152, 108);
    g.rect(x + 1, y + 1, 22, 4);
    g.fill(166, 118, 92);
    g.rect(x + 1, y + 6, 22, 3);
    g.pop();
  }

  drawCherryBlossom(g, x, y, size = 'big') {
    const img = this.game.assets.getImage('world/decor/cherry_blossom.png');
    if (!img) return;
    if (size === 'big') g.image(img, x, y, 48, 48, 112, 0, 48, 48);
    else if (size === 'med') g.image(img, x, y, 32, 32, 80, 16, 32, 32);
    else g.image(img, x, y, 16, 16, 80, 64, 16, 16);
  }

  drawPondSurfaceDetails(g, cx, cy) {
    const t = frameCount;
    const skyMood = 'auto';
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;
    g.push();
    if (sb > 0.05) {
      // Reflet doré-rosé du coucher de soleil sur l'eau de la mare !
      g.noStroke();
      g.fill(255, 178, 128, Math.round(115 * sb));
      g.ellipse(cx - 2, cy - 1, 56, 24);
      g.fill(255, 232, 162, Math.round(85 * sb));
      g.ellipse(cx - 6 + Math.sin(t * 0.04) * 2, cy - 3, 24, 8);
    }
    g.noFill();
    g.strokeWeight(1);
    for (let i = 0; i < 2; i++) {
      const p = (t * 0.014 + i * 0.5) % 1;
      g.stroke(236, 250, 255, Math.round((1 - p) * 140));
      g.ellipse(cx + (i === 0 ? -10 : 12), cy + (i === 0 ? -2 : 4), 6 + p * 20, 3 + p * 9);
    }
    g.noStroke();
    g.fill(118, 182, 104);
    g.circle(cx - 18, cy + 7, 7);
    g.circle(cx + 22, cy - 6, 6);
    g.fill(248, 174, 198);
    g.rect(cx - 19, cy + 6, 2, 2);
    g.pop();
  }

  drawPondFrog(g, x, y) {
    const cycle = frameCount % 220;
    const row = cycle > 172 ? 4 : 2;
    const col = row === 4 ? Math.min(7, Math.floor((cycle - 172) / 6)) : Math.floor(frameCount / 10) % 14;
    const img = this.game.assets.getSheetFrame('characters/animals/ambient/frog_sheet.png', 16, 16, col, row);
    if (img) g.image(img, x, y, 14, 14);
  }

  drawMeadowDeer(g, x, y) {
    const col = Math.floor(frameCount / 16) % 4;
    const img = this.game.assets.getSheetFrame('characters/animals/ambient/deer1_sheet.png', 32, 32, col, 0);
    if (img) {
      g.push();
      g.translate(x, y);
      g.scale(-1, 1);
      g.image(img, -16, -28);
      g.pop();
    }
  }

  drawHubBees(g) {
    const spots = [
      { cx: -346, cy: 204, ph: 0.4 },
      { cx: 108,  cy: 208, ph: 1.9 },
      { cx: 646,  cy: 206, ph: 3.5 }
    ];
    const col = Math.floor(frameCount / 5) % 8;
    const img = this.game.assets.getSheetFrame('characters/animals/ambient/bee_small_sheet.png', 16, 16, col, 0);
    if (!img) return;
    for (const s of spots) {
      const bx = Math.round(s.cx + Math.cos(frameCount * 0.045 + s.ph) * 14);
      const by = Math.round(s.cy + Math.sin(frameCount * 0.08 + s.ph) * 6);
      g.image(img, bx - 6, by - 6, 12, 12);
    }
  }

  drawSleepingCat(g, x, y) {
    const breath = Math.floor(frameCount / 36) % 2;
    g.push();
    g.noStroke();
    g.fill(68, 48, 62, 55);
    g.ellipse(x + 5, y + 6, 13, 4);
    g.fill(107, 75, 91);
    g.rect(x, y + breath, 10, 6 - breath, 2);
    g.fill(246, 196, 146);
    g.rect(x + 1, y + 1 + breath, 8, 4 - breath, 1);
    g.fill(186, 118, 86);
    g.rect(x + 2, y + 1 + breath, 3, 2);
    g.fill(246, 196, 146);
    g.rect(x + 7, y - 1 + breath, 2, 2);
    g.rect(x + 9, y + 4, 2, 2);
    this.drawSleepZzz(g, x + 9, y - 4);
    g.pop();
  }

  drawPerchedBird(g, x, y) {
    const col = Math.floor(frameCount / 18) % 4;
    const img = this.game.assets.getSheetFrame('characters/animals/ambient/bird_sheet.png', 16, 16, col, 0);
    if (img) g.image(img, x - 4, y - 9, 14, 14);
  }

  /** Esplanade de la Fontaine à Vœux fusionnée en 2 passes avec le chemin sable principal (zéro coupure !). */
  drawFountainPlazaGround(g, cx, cy) {
    g.push();
    g.noStroke();

    // Passe 1 : Bordure terre chaude identique au chemin principal (rgb(198, 168, 124))
    g.fill(198, 168, 124);
    g.rect(cx - 20, cy - 38, 40, 26, 4);
    g.ellipse(cx, cy + 1, 118, 54);
    // Petits pavés de transition douce sur les côtés (intègre naturellement le parvis à l'herbe)
    g.ellipse(cx - 62, cy + 2, 10, 6);
    g.ellipse(cx + 62, cy + 2, 10, 6);

    // Passe 2 : Sable crème exactement assorti à la promenade Est (efface la jointure avec le chemin !)
    g.fill(234, 212, 168);
    g.rect(cx - 17, cy - 44, 34, 34);
    g.ellipse(cx, cy + 1, 112, 48);
    g.ellipse(cx - 62, cy + 2, 8, 4);
    g.ellipse(cx + 62, cy + 2, 8, 4);

    // Passe 3 : Douce incrustation de pavés crème chauds autour du bassin (sans contour sombre dur)
    g.fill(244, 230, 198);
    g.ellipse(cx, cy + 1, 90, 38);
    g.noFill();
    g.stroke(208, 178, 138, 145);
    g.strokeWeight(1);
    g.ellipse(cx, cy + 1, 90, 38);
    g.ellipse(cx, cy + 1, 72, 30);
    for (let i = 0; i < 10; i++) {
      const a = (TWO_PI * i) / 10;
      g.line(
        Math.round(cx + Math.cos(a) * 32),
        Math.round(cy + 1 + Math.sin(a) * 14),
        Math.round(cx + Math.cos(a) * 44),
        Math.round(cy + 1 + Math.sin(a) * 19)
      );
    }

    // Petites touffes fleuries douces posées naturellement en bordure d'herbe
    g.noStroke();
    const beds = [
      { x: cx - 44, y: cy - 13, col: [248, 156, 182] },
      { x: cx + 44, y: cy - 13, col: [252, 222, 124] },
      { x: cx - 42, y: cy + 18, col: [164, 214, 244] },
      { x: cx + 42, y: cy + 18, col: [248, 156, 182] }
    ];
    for (const bd of beds) {
      g.fill(118, 176, 94);
      g.ellipse(bd.x, bd.y, 13, 6);
      g.fill(144, 198, 108);
      g.ellipse(bd.x, bd.y - 1, 10, 4);
      g.fill(bd.col[0], bd.col[1], bd.col[2]);
      g.rect(bd.x - 4, bd.y - 2, 2, 2);
      g.rect(bd.x + 2, bd.y - 2, 2, 2);
      g.fill(255, 246, 188);
      g.rect(bd.x - 1, bd.y - 1, 2, 2);
    }
    g.pop();
  }

  /** Grande Fontaine à Vœux sculptée à 3 niveaux avec pièces dorées, cascades et jets scintillants. */
  drawHubFountain(g, cx, cy, isNear) {
    const t = frameCount;
    const skyMood = 'auto';
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;

    g.push();
    g.noStroke();

    // Halo lumineux magique quand Moo s'approche (ou au coucher de soleil)
    if (isNear || sb > 0.1) {
      const a = isNear ? Math.round(36 + Math.sin(t * 0.14) * 16) : Math.round(24 * sb);
      g.fill(210, 246, 255, a);
      g.ellipse(cx, cy + 2, 66, 30);
    }

    // 1. Grand bassin inférieur en marbre crème sculpté
    g.fill(78, 62, 74, 70);
    g.ellipse(cx, cy + 7, 56, 22);
    g.fill(107, 75, 91);
    g.ellipse(cx, cy + 4, 52, 21);
    g.fill(226, 216, 204);
    g.ellipse(cx, cy + 1, 50, 19);
    g.fill(248, 242, 232);
    g.ellipse(cx, cy, 46, 16);

    // Eau turquoise scintillante du grand bassin + reflet coucher de soleil
    g.fill(98, 178, 212);
    g.ellipse(cx, cy + 1, 42, 13);
    g.fill(142, 214, 238);
    g.ellipse(cx, cy, 38, 10);
    if (sb > 0.1) {
      g.fill(255, 198, 152, Math.round(95 * sb));
      g.ellipse(cx, cy, 34, 8);
    }

    // Pièces porte-bonheur dorées scintillant au fond de l'eau !
    for (let i = 0; i < 5; i++) {
      const glint = Math.sin(t * 0.12 + i * 1.9) > 0.3;
      g.fill(glint ? g.color(255, 248, 184) : g.color(238, 192, 78, 190));
      const coinX = cx - 13 + i * 6.5;
      const coinY = cy + 1 + ((i % 2) ? 2 : -1);
      g.rect(Math.round(coinX), Math.round(coinY), 2, 1);
    }

    // 2 ondes concentriques animées sur le bassin
    g.noFill();
    g.strokeWeight(1);
    for (let r = 0; r < 2; r++) {
      const rip = ((t * 0.022) + r * 0.5) % 1;
      g.stroke(236, 252, 255, Math.round((1 - rip) * 175));
      g.ellipse(cx, cy + 1, 8 + rip * 30, 3 + rip * 9);
    }

    // 2. Pilier central + vasque intermédiaire avec cascades d'eau
    g.noStroke();
    g.fill(107, 75, 91);
    g.rect(cx - 5, cy - 13, 10, 14, 1);
    g.fill(214, 204, 194);
    g.rect(cx - 4, cy - 13, 8, 13);
    g.fill(244, 236, 226);
    g.rect(cx - 2, cy - 13, 3, 13);

    // Vasque du milieu (largeur 26)
    g.fill(107, 75, 91);
    g.ellipse(cx, cy - 12, 28, 10);
    g.fill(236, 228, 218);
    g.ellipse(cx, cy - 13, 26, 8);
    g.fill(142, 214, 238);
    g.ellipse(cx, cy - 13, 22, 6);

    // Petites cascades d'eau qui coulent de la vasque vers le grand bassin
    const dropOff = (t % 10) / 10;
    g.fill(218, 246, 255, 200);
    for (const dx of [-10, -4, 4, 10]) {
      g.rect(cx + dx, cy - 10 + Math.round(dropOff * 8), 2, 4);
    }

    // 3. Sommet sculpté + étoile dorée porte-bonheur + 6 jets d'eau en arche !
    g.fill(107, 75, 91);
    g.rect(cx - 3, cy - 23, 6, 10);
    g.fill(238, 230, 220);
    g.rect(cx - 2, cy - 23, 4, 9);
    g.fill(252, 214, 98);
    g.circle(cx, cy - 24, 5);
    g.fill(255, 250, 216);
    g.rect(cx - 1, cy - 25, 2, 2);

    // 6 gouttes d'eau en arcs gracieux (haut -> vasque -> bassin)
    for (let i = 0; i < 6; i++) {
      const p = (t * 0.055 + i / 6) % 1;
      const dir = i % 2 === 0 ? 1 : -1;
      const span = i < 4 ? 11 : 16;
      const wx = Math.round(cx + dir * p * span);
      const wy = Math.round(cy - 24 - Math.sin(p * Math.PI) * 9 + p * 23);
      g.fill(228, 250, 255, Math.round(230 * (1 - p * 0.25)));
      g.rect(wx, wy, 2, 2);
    }

    // Étincelles magiques flottant au-dessus de la fontaine
    if (Math.floor(t / 12) % 2 === 0) {
      g.fill(255, 248, 186, 210);
      g.rect(cx - 14 + Math.round(Math.sin(t * 0.05) * 3), cy - 18, 2, 2);
      g.rect(cx + 12 + Math.round(Math.cos(t * 0.06) * 3), cy - 22, 2, 2);
    }

    g.pop();
  }

  drawGardenLamp(g, x, y, skyMood) {
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : (skyMood === 'sunset' ? 1 : 0);
    const glowA = Math.round((24 + 68 * sb) + Math.sin(frameCount * 0.08 + x) * 10);
    g.push();
    g.noStroke();
    g.fill(255, 224, 134, glowA);
    g.circle(x + 2, y + 3, 14 + sb * 18);
    if (sb > 0.15) {
      g.fill(255, 244, 182, Math.round(55 * sb));
      g.circle(x + 2, y + 3, 12);
    }
    g.fill(107, 75, 91);
    g.rect(x + 1, y + 5, 2, 14);
    g.rect(x, y + 17, 4, 2);
    g.rect(x, y, 4, 5, 1);
    g.fill(255, 242, 166);
    g.rect(x + 1, y + 1, 2, 3);
    g.pop();
  }

  /**
   * Passe d'illumination additive (dessinée APRÈS le voile de nuit) :
   * tous les lampadaires, guirlandes colorées, stands, grande roue, carrousel,
   * fontaine et food court illuminent réellement la fête foraine la nuit !
   */
  drawNightLightsOverlay(g, skyMood, oy) {
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;
    if (sb <= 0.08) return;
    const t = frameCount;
    const vw = this.game.viewW || BUFFER_W;
    const visL = Math.round(this.camX) - 56;
    const visR = Math.round(this.camX) + vw + 56;
    const ctx = g.drawingContext;

    g.push();
    g.translate(-Math.round(this.camX), oy);
    g.noStroke();
    if (ctx) ctx.globalCompositeOperation = 'lighter';

    const glowPool = (x, y, r, col, alphaScale = 1) => {
      if (x + r < visL || x - r > visR) return;
      g.fill(col[0], col[1], col[2], Math.round(30 * sb * alphaScale));
      g.circle(x, y, r * 2);
      g.fill(col[0], col[1], col[2], Math.round(54 * sb * alphaScale));
      g.circle(x, y, r * 1.12);
      g.fill(255, 250, 224, Math.round(90 * sb * alphaScale));
      g.circle(x, y, Math.max(4, r * 0.34));
    };

    const fastBulb = (x, y, r, col, alphaScale = 1) => {
      if (x + r < visL || x - r > visR) return;
      g.fill(col[0], col[1], col[2], Math.round(44 * sb * alphaScale));
      g.circle(x, y, r * 2);
      g.fill(255, 250, 224, Math.round(85 * sb * alphaScale));
      g.rect(x - 1, y - 1, 3, 3);
    };

    // 1. Les 7 lampadaires du parc (grand halo chaud + flaque de lumière au sol !)
    const lamps = [
      [-348, 117], [-128, 117],
      [this.fountainPos.x - 42, this.fountainPos.y - 21],
      [this.fountainPos.x + 42, this.fountainPos.y - 21],
      [516, 117], [666, 117], [774, 117]
    ];
    for (let i = 0; i < lamps.length; i++) {
      const [lx, ly] = lamps[i];
      if (lx + 32 < visL || lx - 32 > visR) continue;
      const flick = 0.92 + Math.sin(t * 0.11 + i * 1.7) * 0.08;
      glowPool(lx, ly, 26, [255, 214, 120], flick * 1.05);
      g.fill(255, 218, 134, Math.round(32 * sb * flick));
      g.ellipse(lx, ly + 22, 44, 16);
    }

    // 2. Grande Roue centrale + Arche d'entrée (uniquement si Place Centrale visible)
    if (visR > 140 && visL < 340) {
      const fwCx = 240;
      const fwCy = 88;
      const fwCols = [[255, 138, 178], [255, 224, 108], [124, 214, 255], [198, 152, 255]];
      glowPool(fwCx, fwCy, 44, [255, 216, 140], 0.72);
      for (let i = 0; i < 8; i++) {
        const a = t * 0.008 + (TWO_PI * i) / 8;
        fastBulb(Math.round(fwCx + Math.cos(a) * 42), Math.round(fwCy + Math.sin(a) * 42), 9, fwCols[i % fwCols.length], 0.95);
      }
      glowPool(160, 42, 18, [255, 212, 118], 0.95);
      glowPool(320, 42, 18, [255, 212, 118], 0.95);
    }

    // 3. Lueur chaleureuse colorée sous chaque stand principal + Prize Boutique + Chariots
    const boothGlows = [
      [this.booths[0].x + 28, this.booths[0].y + 38, [255, 148, 142]],
      [this.booths[1].x + 28, this.booths[1].y + 38, [142, 206, 255]],
      [this.booths[2].x + 28, this.booths[2].y + 38, [255, 228, 124]],
      [this.booths[3].x + 28, this.booths[3].y + 38, [146, 234, 162]],
      [this.prizeBoothPos.x + 28, this.prizeBoothPos.y + 38, [255, 168, 212]],
      [this.cottonCartPos.x + 24, this.cottonCartPos.y + 24, [255, 164, 206]],
      [this.lemonadeCartPos.x + 24, this.lemonadeCartPos.y + 24, [255, 232, 112]],
      [this.popcornCartPos.x + 24, this.popcornCartPos.y + 24, [255, 166, 118]],
      [this.bouncyCastlePos.x + 32, this.bouncyCastlePos.y + 28, [216, 168, 255]]
    ];
    for (const [bx, by, col] of boothGlows) {
      glowPool(bx, by, 24, col, 0.72);
    }

    // 4. Mini Carrousel, Fontaine à Vœux & Scène de Concert (Aile Est illuminée !)
    glowPool(this.carouselPos.x + 36, this.carouselPos.y + 36, 36, [255, 188, 206], 0.92);
    glowPool(this.fountainPos.x, this.fountainPos.y, 32, [132, 226, 255], 0.85);
    glowPool(this.stagePos.x + 22, this.stagePos.y + 24, 26, [255, 146, 188], 0.88);
    glowPool(this.stagePos.x + 62, this.stagePos.y + 24, 26, [142, 214, 255], 0.88);

    // 5. Guirlande lumineuse du Food Court Ouest (uniquement si visible)
    if (visL < -160) {
      for (let lx = -386; lx <= -176; lx += 20) {
        const c = ((lx + 386) / 20) % 2 === 0 ? [255, 228, 124] : [255, 166, 198];
        fastBulb(lx, 176, 10, c, 0.9);
      }
    }

    // 6. Guirlandes multicolores visibles du périmètre sud (culling strict !)
    const fairyCols = [[255, 228, 120], [255, 148, 186], [134, 218, 255], [162, 242, 176]];
    for (const l of this.lightsRow) {
      if (l.x + 16 < visL || l.x > visR) continue;
      const lit = (Math.floor(t / 24) + l.idx) % 2 === 0;
      const col = fairyCols[l.idx % fairyCols.length];
      fastBulb(l.x + 8, l.y + 4, lit ? 10 : 6, col, lit ? 1.0 : 0.5);
    }

    if (ctx) ctx.globalCompositeOperation = 'source-over';
    g.pop();
  }

  /**
   * Feux d'artifice rendus PAR-DESSUS le voile de nuit : plus le ciel est sombre,
   * plus l'éclat radial, les traînées lumineuses et les halos d'étincelles sont spectaculaires !
   */
  drawFireworksOverlay(g, skyMood, oy) {
    if (!this.fireworks || this.fireworks.length === 0) return;
    const sw = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getWeights(skyMood) : { afternoon: 0, night: 0, lantern: 0 };
    // Facteur d'éclat nocturne : 0.25 en plein jour -> 0.85 au coucher de soleil -> 1.35 en pleine nuit !
    const glowBoost = 0.25 + sw.afternoon * 0.65 + sw.night * 1.1;
    const ctx = g.drawingContext;

    g.push();
    g.translate(-Math.round(this.camX), oy);
    g.noStroke();

    for (const fw of this.fireworks) {
      if (!fw.burst) {
        // Fusée montante avec traînée lumineuse dorée
        if (ctx) ctx.globalCompositeOperation = 'lighter';
        g.fill(fw.col[0], fw.col[1], fw.col[2], Math.round(95 * glowBoost));
        g.circle(Math.round(fw.x) + 1, Math.round(fw.y) + 2, 10 + glowBoost * 6);
        g.fill(255, 248, 186, Math.round(160 * Math.min(1.2, glowBoost + 0.3)));
        g.rect(Math.round(fw.x), Math.round(fw.y) + 4, 2, 6);
        if (ctx) ctx.globalCompositeOperation = 'source-over';
        g.fill(255, 252, 224);
        g.rect(Math.round(fw.x), Math.round(fw.y), 2, 4);
      } else {
        // Grand flash radial qui illumine le ciel nocturne au moment de l'explosion !
        if (fw.burstFlash > 0.02) {
          if (ctx) ctx.globalCompositeOperation = 'lighter';
          const fl = fw.burstFlash;
          const rBig = (46 + (1 - fl) * 44) * (0.75 + glowBoost * 0.45);
          g.fill(fw.col[0], fw.col[1], fw.col[2], Math.round(fl * 78 * glowBoost));
          g.circle(fw.x, fw.y, rBig * 2);
          g.fill(255, 248, 210, Math.round(fl * 120 * glowBoost));
          g.circle(fw.x, fw.y, rBig * 0.7);
        }

        // Étincelles lumineuses avec traînées et halo additif (surtout la nuit !)
        if (ctx) ctx.globalCompositeOperation = 'lighter';
        for (const sp of fw.sparks) {
          const lifeRatio = Math.min(1, sp.life / 24);
          const a = Math.min(255, Math.round(lifeRatio * 255));
          const sx = Math.round(sp.x);
          const sy = Math.round(sp.y);

          // Halo coloré autour de chaque étincelle (d'autant plus visible que le ciel est sombre)
          if (glowBoost > 0.4) {
            const hr = sp.core ? 5 : 8;
            g.fill(fw.col[0], fw.col[1], fw.col[2], Math.round(a * 0.34 * glowBoost));
            g.circle(sx, sy, hr);
          }

          // Fine traînée directionnelle
          if (sp.px !== undefined) {
            g.stroke(fw.col[0], fw.col[1], fw.col[2], Math.round(a * 0.7));
            g.strokeWeight(1);
            g.line(sx, sy, Math.round(sp.px - sp.vx * 1.4), Math.round(sp.py - sp.vy * 1.4));
            g.noStroke();
          }

          // Cœur brillant de l'étincelle
          if (sp.core) {
            g.fill(255, 250, 192, a);
            g.rect(sx, sy, 2, 2);
          } else {
            g.fill(fw.col[0], fw.col[1], fw.col[2], a);
            g.rect(sx - 1, sy - 1, 3, 3);
            g.fill(255, 252, 240, Math.round(a * 0.85));
            g.rect(sx, sy, 1, 1);
          }
        }
        if (ctx) ctx.globalCompositeOperation = 'source-over';
      }
    }

    if (ctx) ctx.globalCompositeOperation = 'source-over';
    g.pop();
  }

  drawSleepZzz(g, x, y) {
    const p = (frameCount * 0.022) % 1;
    const zx = Math.round(x + Math.sin(p * TWO_PI) * 2);
    const zy = Math.round(y - p * 10);
    const a = Math.round(Math.sin(p * Math.PI) * 210);
    if (a < 20) return;
    g.push();
    g.noStroke();
    g.fill(255, 250, 236, a);
    g.rect(zx, zy, 3, 1);
    g.rect(zx + 1, zy + 1, 1, 1);
    g.rect(zx, zy + 2, 3, 1);
    g.pop();
  }

  /** Ballon coloré numéroté (1..4) flottant au-dessus de chaque stand de mini-jeu. */
  drawBoothNumberBalloon(g, cx, cy, num, col) {
    const bob = Math.round(Math.sin(frameCount * 0.065 + num * 1.4) * 2);
    const by = cy + bob;
    g.push();
    g.stroke(107, 75, 91, 180);
    g.strokeWeight(1);
    g.line(cx, by + 6, cx, cy + 16);
    g.noStroke();
    g.fill(107, 75, 91);
    g.ellipse(cx, by, 13, 14);
    g.fill(col[0], col[1], col[2]);
    g.ellipse(cx, by, 11, 12);
    g.fill(255, 252, 240, 175);
    g.rect(cx - 3, by - 4, 2, 2);
    g.fill(255, 252, 244);
    g.textAlign(CENTER, CENTER);
    g.textSize(7);
    g.text(String(num), cx, by + 0.5);
    g.pop();
  }

  /** Stand de Limonade fraîche (3e stand gourmand de Sweet Street — Interactif !). */
  drawLemonadeStand(g, font, c, isNear) {
    const x = c.x;
    const y = c.y;
    g.push();
    g.noStroke();
    if (isNear) {
      g.fill(255, 248, 176, Math.round(28 + Math.sin(frameCount * 0.14) * 14));
      g.rect(x - 2, y + 4, c.w + 4, c.h, 4);
    }
    // Comptoir bois & citron pastel
    g.fill(107, 75, 91);
    g.rect(x + 4, y + 26, 40, 22, 2);
    g.fill(244, 214, 146);
    g.rect(x + 5, y + 27, 38, 20, 1);
    g.fill(252, 244, 218);
    g.rect(x + 5, y + 27, 38, 4);
    // Poteaux + auvent rayé jaune citron & crème
    g.fill(144, 98, 93);
    g.rect(x + 6, y + 12, 3, 16);
    g.rect(x + 39, y + 12, 3, 16);
    for (let i = 0; i < 6; i++) {
      g.fill(i % 2 === 0 ? g.color(252, 220, 96) : g.color(255, 250, 230));
      g.rect(x + 3 + i * 7, y + 6, 7, 8);
    }
    // Carafe de limonade + verres sur le comptoir
    g.fill(107, 75, 91);
    g.rect(x + 13, y + 19, 8, 9, 2);
    g.fill(255, 234, 94);
    g.rect(x + 14, y + 21, 6, 6, 1);
    g.fill(255, 250, 220);
    g.rect(x + 25, y + 22, 4, 5);
    g.rect(x + 31, y + 22, 4, 5);
    g.fill(255, 224, 88);
    g.rect(x + 26, y + 23, 2, 3);
    g.rect(x + 32, y + 23, 2, 3);
    PixelUI.panel(g, x + 3, y + 34, 42, 10, g.color(252, 244, 218));
    this.drawWorldSign(g, 'LEMONADE', x + 24, y + 39, g.color(154, 114, 34));
    g.pop();
  }

  /** Château Gonflable pastel animé avec 4 tourelles, lapin qui bondit dedans & effet rebond interactif ! */
  drawBouncyCastle(g, c, isNear) {
    const t = frameCount;
    const extra = this.bouncyJumpTimer > 0 ? Math.sin(this.bouncyJumpTimer * 0.55) * 2.4 : 0;
    const squish = Math.sin(t * 0.11) * 0.8 + extra;
    const x = c.x;
    const y = Math.round(c.y - squish * 0.5);
    const w = c.w;
    const h = c.h;

    g.push();
    g.noStroke();

    if (isNear) {
      g.fill(255, 226, 246, Math.round(34 + Math.sin(t * 0.14) * 16));
      g.ellipse(x + w / 2, y + h - 18, w + 14, 48);
    }

    // Ombre douce au sol
    g.fill(74, 58, 72, 68);
    g.ellipse(x + w / 2, c.y + h - 2, w + 4, 14);

    // 1. Base gonflable rebondie (rose bonbon & jaune beurre)
    g.fill(107, 75, 91);
    g.rect(x + 2, y + 20, w - 4, h - 22, 6);
    g.fill(246, 152, 182);
    g.rect(x + 4, y + 22, w - 8, h - 26, 5);
    // Bande centrale ciel pastel + créneaux gonflables
    g.fill(158, 214, 242);
    g.rect(x + 12, y + 22, w - 24, h - 26, 3);
    g.fill(252, 224, 128);
    g.rect(x + 4, y + h - 13, w - 8, 9, 3);
    g.fill(255, 246, 194);
    g.rect(x + 6, y + h - 12, w - 12, 3, 1);

    // 2. Grande fenêtre filet au centre avec un petit lapin qui saute de joie à l'intérieur !
    g.fill(107, 75, 91);
    g.rect(x + 16, y + 26, 32, 22, 4);
    g.fill(252, 240, 248);
    g.rect(x + 18, y + 28, 28, 18, 3);
    // Petit lapin rose qui rebondit gaiement derrière le filet !
    const bJump = Math.abs(Math.sin(t * (this.bouncyJumpTimer > 0 ? 0.32 : 0.14))) * 7;
    const by = Math.round(y + 40 - bJump);
    g.fill(248, 174, 206);
    g.circle(x + 32, by, 7);
    g.rect(x + 29, by - 6, 2, 4, 1);
    g.rect(x + 33, by - 6, 2, 4, 1);
    g.fill(82, 52, 66);
    g.rect(x + 30, by - 1, 1, 1);
    g.rect(x + 33, by - 1, 1, 1);
    // Filet de sécurité translucide croisé
    g.stroke(184, 146, 178, 130);
    g.strokeWeight(1);
    for (let fx = x + 22; fx < x + 44; fx += 5) g.line(fx, y + 28, fx, y + 46);
    for (let fy = y + 32; fy < y + 45; fy += 5) g.line(x + 18, fy, x + 46, fy);
    g.noStroke();

    // Arche d'entrée gonflable en bas au centre
    g.fill(107, 75, 91);
    g.rect(x + 23, y + h - 15, 18, 13, 6, 6, 1, 1);
    g.fill(218, 168, 238);
    g.rect(x + 25, y + h - 13, 14, 11, 5, 5, 0, 0);
    g.fill(142, 98, 148);
    g.rect(x + 27, y + h - 11, 10, 9, 4, 4, 0, 0);

    // 3. Deux grosses tourelles gonflables à gauche & droite + toits coniques + drapeaux !
    const turrets = [
      { tx: x + 2,      body: [252, 224, 128], roof: [158, 214, 242], flag: [246, 152, 182] },
      { tx: x + w - 16, body: [212, 178, 242], roof: [246, 152, 182], flag: [252, 224, 128] }
    ];
    for (let i = 0; i < turrets.length; i++) {
      const tr = turrets[i];
      g.fill(107, 75, 91);
      g.rect(tr.tx, y + 12, 14, h - 14, 4);
      g.fill(tr.body[0], tr.body[1], tr.body[2]);
      g.rect(tr.tx + 2, y + 14, 10, h - 18, 3);
      // Reflet brillant de vinyle gonflable !
      g.fill(255, 255, 255, 120);
      g.rect(tr.tx + 4, y + 17, 2, h - 26, 1);
      // Toit conique de la tourelle
      const cx = tr.tx + 7;
      g.fill(107, 75, 91);
      g.triangle(cx - 9, y + 15, cx, y + 1, cx + 9, y + 15);
      g.fill(tr.roof[0], tr.roof[1], tr.roof[2]);
      g.triangle(cx - 7, y + 14, cx, y + 3, cx + 7, y + 14);
      // Petit drapeau qui flotte au vent
      const fw = Math.round(Math.sin(t * 0.14 + i * 2) * 1.5);
      g.fill(107, 75, 91);
      g.rect(cx, y - 5, 1, 7);
      g.fill(tr.flag[0], tr.flag[1], tr.flag[2]);
      g.triangle(cx + 1, y - 5, cx + 8, y - 3 + fw, cx + 1, y - 1);
    }

    // 4. Petit fronton "BOUNCE!" en haut au centre
    PixelUI.panel(g, x + 16, y + 13, 32, 10, g.color(255, 248, 224));
    this.drawWorldSign(g, 'BOUNCE!', x + 32, y + 18, g.color(184, 78, 124));
    g.pop();
  }

  /** Terrasse pavée chaleureuse du Food Court Ouest (damier crème, 4 jardinières, menu ardoise, poubelle & enseigne). */
  drawWestFoodCourtGround(g) {
    const x = -396;
    const y = 186;
    const w = 228;
    const h = 48;
    g.push();
    g.noStroke();

    // 2 petites allées reliant la terrasse à la promenade principale
    g.fill(174, 144, 122);
    g.rect(x + 36, y - 12, 26, 14);
    g.rect(x + w - 62, y - 12, 26, 14);
    g.fill(236, 218, 186);
    g.rect(x + 38, y - 12, 22, 15);
    g.rect(x + w - 60, y - 12, 22, 15);

    // Cadre bois prune + grand dallage damier crème & sable chaud
    g.fill(107, 75, 91);
    g.rect(x - 1, y - 1, w + 2, h + 2, 4);
    g.fill(218, 190, 154);
    g.rect(x, y, w, h, 3);
    const tileW = 12;
    const tileH = 10;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 18; col++) {
        const tx = x + 6 + col * tileW;
        const ty = y + 4 + row * tileH;
        const alt = (row + col) % 2 === 0;
        g.fill(alt ? g.color(248, 238, 210) : g.color(236, 218, 186));
        g.rect(tx, ty, tileW - 1, tileH - 1);
      }
    }

    // 4 jardinières bois fleuries aux coins (fleurs rose, jaune, blanche)
    const pots = [
      [x + 5, y + 4], [x + w - 20, y + 4],
      [x + 5, y + h - 14], [x + w - 20, y + h - 14]
    ];
    for (const [px, py] of pots) {
      g.fill(107, 75, 91);
      g.rect(px, py + 2, 15, 9, 1);
      g.fill(164, 114, 78);
      g.rect(px + 1, py + 6, 13, 4);
      g.fill(104, 174, 86);
      g.rect(px + 1, py + 2, 13, 4);
      g.fill(248, 162, 198); g.rect(px + 2, py, 2, 3);
      g.fill(252, 226, 114); g.rect(px + 7, py, 2, 3);
      g.fill(255, 252, 242); g.rect(px + 11, py, 2, 3);
    }

    // Tableau noir Menu A-frame sur le côté gauche (entre les 2 jardinières gauches)
    const mx = x + 7;
    const my = y + 16;
    g.fill(107, 75, 91);
    g.rect(mx + 1, my + 11, 2, 4);
    g.rect(mx + 8, my + 11, 2, 4);
    g.rect(mx, my, 11, 12, 1);
    g.fill(74, 72, 82);
    g.rect(mx + 1, my + 1, 9, 10);
    g.fill(244, 240, 228);
    g.rect(mx + 2, my + 3, 6, 1);
    g.rect(mx + 2, my + 5, 7, 1);
    g.rect(mx + 2, my + 7, 5, 1);
    g.rect(mx + 2, my + 9, 4, 1);
    g.fill(246, 158, 192);
    g.rect(mx + 8, my + 9, 1, 1);

    // Poubelle bleu-gris propre sur le côté droit (entre les 2 jardinières droites)
    const bx = x + w - 18;
    const by = y + 16;
    g.fill(107, 75, 91);
    g.rect(bx, by, 12, 3, 1);
    g.rect(bx + 1, by + 3, 10, 11, 1);
    g.fill(176, 196, 218);
    g.rect(bx + 1, by + 1, 10, 1);
    g.fill(142, 168, 196);
    g.rect(bx + 2, by + 4, 8, 9);
    g.fill(116, 142, 170);
    g.rect(bx + 4, by + 5, 1, 7);
    g.rect(bx + 7, by + 5, 1, 7);
    g.pop();
  }

  /** Table de café du Food Court avec parasol rayé pixel-art pastel (culling + bandes rapides, 0 boucle 1x1 !). */
  drawFoodCourtTable(g, x, y, pCol, snackKind) {
    const vw = this.game.viewW || BUFFER_W;
    if (x + 38 < this.camX - 40 || x - 14 > this.camX + vw + 40) return;
    g.push();
    g.noStroke();

    // Ombre ovale douce sous la table sur le damier
    g.fill(158, 138, 118, 95);
    g.ellipse(x + 13, y + 17, 30, 7);

    // Banc bois avant sous la table
    g.fill(107, 75, 91);
    g.rect(x - 1, y + 11, 28, 5, 1);
    g.fill(188, 138, 92);
    g.rect(x, y + 12, 26, 3);

    // Plateau de table crème net + contour prune
    g.fill(107, 75, 91);
    g.rect(x + 3, y + 8, 2, 4);
    g.rect(x + 21, y + 8, 2, 4);
    g.rect(x, y + 2, 26, 7, 1);
    g.fill(252, 248, 232);
    g.rect(x + 1, y + 3, 24, 5);

    // Encas pixel-art assortis posés sur chaque table
    if (snackKind === 'pink') {
      // Milkshake fraise / cupcake avec cerise + brioche dorée
      g.fill(107, 75, 91); g.rect(x + 4, y - 2, 5, 5);
      g.fill(248, 168, 198); g.rect(x + 5, y, 3, 2);
      g.fill(255, 250, 244); g.rect(x + 5, y - 2, 3, 2);
      g.fill(236, 92, 118); g.rect(x + 6, y - 3, 1, 1);
      g.fill(107, 75, 91); g.rect(x + 15, y, 6, 3);
      g.fill(232, 184, 96); g.rect(x + 16, y + 1, 4, 2);
    } else if (snackKind === 'blue') {
      // Verre de limonade jaune avec paille rose + gobelet bleu ciel
      g.fill(107, 75, 91); g.rect(x + 5, y - 2, 4, 5);
      g.fill(252, 220, 88); g.rect(x + 6, y - 1, 2, 3);
      g.fill(238, 104, 134); g.rect(x + 7, y - 4, 1, 3);
      g.fill(107, 75, 91); g.rect(x + 16, y - 1, 4, 4);
      g.fill(134, 206, 246); g.rect(x + 17, y, 2, 2);
    } else if (snackKind === 'yellow') {
      // Boîte de pop-corn rouge & jaune + petite assiette crème
      g.fill(107, 75, 91); g.rect(x + 5, y - 2, 5, 5);
      g.fill(226, 86, 96); g.rect(x + 6, y, 3, 2);
      g.fill(252, 224, 96); g.rect(x + 6, y - 2, 4, 2);
      g.fill(107, 75, 91); g.rect(x + 15, y, 6, 3);
      g.fill(244, 238, 246); g.rect(x + 16, y + 1, 4, 2);
    } else {
      // Barbe à papa / glace rose + gobelet menthe
      g.fill(107, 75, 91); g.rect(x + 4, y - 4, 6, 7);
      g.fill(246, 152, 188); g.rect(x + 5, y - 3, 4, 3);
      g.fill(218, 168, 114); g.rect(x + 6, y, 2, 2);
      g.fill(107, 75, 91); g.rect(x + 16, y - 1, 5, 4);
      g.fill(176, 236, 188); g.rect(x + 17, y, 3, 2);
    }

    // Mât central en bois du parasol
    g.fill(107, 75, 91);
    g.rect(x + 12, y - 10, 3, 12);
    g.fill(188, 138, 92);
    g.rect(x + 13, y - 10, 1, 12);

    // Parasol pixel-art rayé (5 bandes alternées couleur / blanc crème, bords en escalier net)
    const cx = x + 13;
    const baseY = y - 8;
    const rows = [
      { dy: -9, hw: 2 },
      { dy: -8, hw: 4 },
      { dy: -7, hw: 6 },
      { dy: -6, hw: 8 },
      { dy: -5, hw: 10 },
      { dy: -4, hw: 12 },
      { dy: -3, hw: 14 },
      { dy: -2, hw: 16 },
      { dy: -1, hw: 17 }
    ];
    // Contour prune-brun
    g.fill(107, 75, 91);
    for (const r of rows) {
      g.rect(cx - r.hw - 1, baseY + r.dy, (r.hw + 1) * 2, 2);
    }
    g.rect(cx - 18, baseY, 36, 1);
    // 5 bandes rayées verticales dessinées en tranches (5 appels au lieu de 180 !!)
    const stripes = [[-18, -11, 0], [-11, -4, 1], [-4, 4, 0], [4, 11, 1], [11, 18, 0]];
    for (const r of rows) {
      const yy = baseY + r.dy;
      for (const [s0, s1, isWhite] of stripes) {
        const x0 = Math.max(-r.hw, s0);
        const x1 = Math.min(r.hw, s1);
        if (x1 <= x0) continue;
        if (isWhite) g.fill(255, 252, 244);
        else g.fill(pCol[0], pCol[1], pCol[2]);
        g.rect(cx + x0, yy, x1 - x0, 1);
      }
    }
    // Petite bordure festonnée + pompon doré au sommet
    for (let dx = -16; dx <= 16; dx += 4) {
      g.fill(pCol[0], pCol[1], pCol[2]);
      g.rect(cx + dx, baseY, 2, 1);
    }
    g.fill(252, 218, 96);
    g.rect(cx - 1, baseY - 10, 2, 1);
    g.pop();
  }

  /** Guirlande de petites ampoules chaudes tendue en haut du Food Court Ouest. */
  drawFoodCourtLights(g, skyMood) {
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;
    const t = frameCount;
    g.push();
    // 2 grands poteaux bois fins aux coins nord du Food Court
    g.noStroke();
    for (const px of [-394, -171]) {
      g.fill(107, 75, 91);
      g.rect(px, 174, 3, 28);
      g.fill(198, 152, 108);
      g.rect(px + 1, 175, 1, 26);
    }
    // Fil horizontal tendu au bord nord + ampoules dorées scintillantes
    g.stroke(134, 106, 98, 170);
    g.strokeWeight(1);
    g.line(-392, 175, -170, 175);
    g.noStroke();
    for (let lx = -386; lx <= -176; lx += 10) {
      const idx = Math.round((lx + 386) / 10);
      const lit = (Math.floor(t / 16) + idx) % 2 === 0;
      if (lit && sb > 0.1) {
        g.fill(255, 236, 152, Math.round(70 * sb));
        g.circle(lx, 176, 9);
      }
      g.fill(lit ? g.color(255, 246, 164) : g.color(255, 224, 138));
      g.rect(lx - 1, 175, 2, 2);
    }
    g.pop();
  }

  /** Table de pique-nique en bois (Sweet Street). */
  drawPicnicTable(g, x, y) {
    g.push();
    g.noStroke();
    g.fill(68, 96, 62, 65);
    g.ellipse(x + 14, y + 15, 32, 8);
    // Bancs avant/arrière
    g.fill(107, 75, 91);
    g.rect(x, y + 11, 28, 4, 1);
    g.fill(198, 152, 108);
    g.rect(x + 1, y + 12, 26, 2);
    // Pieds + plateau principal
    g.fill(107, 75, 91);
    g.rect(x + 5, y + 8, 3, 7);
    g.rect(x + 20, y + 8, 3, 7);
    g.rect(x + 2, y + 2, 24, 8, 1);
    g.fill(222, 180, 132);
    g.rect(x + 3, y + 3, 22, 6);
    g.fill(244, 216, 174);
    g.rect(x + 3, y + 3, 22, 2);
    g.pop();
  }

  /** Scène de concert + Feux d'artifice (Aile Est — Interactif !). */
  drawConcertStage(g, font, s, isNear) {
    const x = s.x;
    const y = s.y;
    const t = frameCount;
    g.push();
    g.noStroke();
    if (isNear) {
      g.fill(255, 240, 176, Math.round(30 + Math.sin(t * 0.14) * 14));
      g.rect(x - 3, y + 2, s.w + 6, s.h + 2, 4);
    }
    // Cadre bois & fond de scène sombre
    g.fill(107, 75, 91);
    g.rect(x + 2, y + 10, s.w - 4, s.h - 10, 2);
    g.fill(78, 52, 74);
    g.rect(x + 5, y + 18, s.w - 10, 32);
    // Rideaux rouges de théâtre à gauche & droite
    g.fill(196, 82, 102);
    g.rect(x + 5, y + 18, 14, 30);
    g.rect(x + s.w - 19, y + 18, 14, 30);
    g.fill(224, 114, 130);
    g.rect(x + 7, y + 18, 4, 28);
    g.rect(x + s.w - 13, y + 18, 4, 28);
    // Micro cœur lumineux au centre de la scène
    g.fill(224, 216, 228);
    g.rect(x + 41, y + 31, 2, 14);
    g.fill(252, 152, 186);
    g.circle(x + 42, y + 29, 7);
    g.fill(255, 232, 240);
    g.rect(x + 40, y + 27, 2, 2);
    // Plancher bois + rampes lumineuses animées
    g.fill(198, 146, 104);
    g.rect(x + 4, y + 46, s.w - 8, 18);
    g.fill(228, 184, 138);
    g.rect(x + 4, y + 46, s.w - 8, 5);
    for (let i = 0; i < 9; i++) {
      const lit = (Math.floor(t / 10) + i) % 2 === 0;
      g.fill(lit ? g.color(255, 246, 160) : g.color(255, 174, 194));
      g.rect(x + 8 + i * 8, y + 51, 3, 3);
    }
    // Fronton STAGE + FIREWORKS
    PixelUI.panel(g, x + 4, y + 4, s.w - 8, 14, g.color(247, 236, 198));
    this.drawWorldSign(g, 'STAGE + FIREWORKS', x + s.w / 2, y + 11, g.color(168, 66, 88));
    g.pop();
  }

  /** Ruisseau scintillant fusionnant sans couture dans la Mare aux nénuphars + Pont en bois (Aile Est). */
  drawEastCreekAndBridge(g) {
    const cx = this.creekX;
    const pondX = cx + 28;
    const pondY = 212;
    const t = frameCount;
    const skyMood = 'auto';
    const sb = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.getBlend(skyMood) : 0;

    g.push();
    g.noStroke();

    // === COUCHE 1 : BERGE EXTÉRIEURE UNIFIÉE (Ruisseau + Jonction évasée + Mare) ===
    g.fill(96, 154, 178);
    g.rect(cx - 2, 94, 24, 114);
    g.ellipse(cx + 12, 204, 34, 22); // Transition courbée douce entre ruisseau et mare
    g.ellipse(pondX, pondY, 64, 32);

    // === COUCHE 2 : EAU INTÉRIEURE FUSIONNÉE SANS AUCUNE COUTURE ===
    g.fill(132, 198, 224);
    g.rect(cx, 94, 20, 114);
    g.ellipse(cx + 12, 204, 30, 18);
    g.ellipse(pondX, pondY, 58, 27);

    // Reflet lumineux doux + teinte dorée au coucher de soleil
    g.fill(164, 220, 240, 145);
    g.rect(cx + 3, 94, 12, 108);
    g.ellipse(pondX - 4, pondY - 2, 40, 16);
    if (sb > 0.08) {
      g.fill(255, 184, 134, Math.round(95 * sb));
      g.rect(cx + 2, 96, 14, 106);
      g.ellipse(pondX - 2, pondY - 1, 44, 17);
    }

    // Courant d'eau animé glissant dans le ruisseau jusqu'à la mare
    g.fill(228, 250, 255, 175);
    for (let i = 0; i < 5; i++) {
      const ry = 98 + ((t * 0.45 + i * 22) % 104);
      g.rect(cx + 4 + (i % 2) * 7, Math.round(ry), 5, 2);
    }

    // Ondes concentriques dans la mare aux nénuphars
    g.noFill();
    g.strokeWeight(1);
    const rip = (t * 0.016) % 1;
    g.stroke(236, 252, 255, Math.round((1 - rip) * 155));
    g.ellipse(pondX, pondY, 8 + rip * 26, 4 + rip * 11);

    // Nénuphars verts & petite fleur de lotus délicate
    g.noStroke();
    g.fill(104, 174, 96);
    g.ellipse(pondX - 10, pondY + 2, 9, 5);
    g.ellipse(pondX + 14, pondY + 4, 10, 5);
    g.fill(248, 168, 196);
    g.rect(pondX + 12, pondY + 1, 4, 3, 1);
    g.fill(255, 244, 170);
    g.rect(pondX + 13, pondY + 2, 2, 1);

    // === COUCHE 3 : PONT EN BOIS FRANCHISSABLE SUR LE CHEMIN (y = 138 .. 176) ===
    // Ombre sous le pont dans l'eau
    g.fill(74, 118, 142, 120);
    g.rect(cx - 2, 175, 24, 5);
    // Tablier en planches de bois
    g.fill(107, 75, 91);
    g.rect(cx - 5, 139, 30, 36, 2);
    for (let px = cx - 3; px < cx + 23; px += 4) {
      g.fill((px % 8 === 0) ? g.color(206, 160, 114) : g.color(224, 180, 132));
      g.rect(px, 141, 3, 32);
    }
    // Rambardes haut & bas + 4 poteaux d'angle sculptés
    g.fill(107, 75, 91);
    g.rect(cx - 5, 137, 30, 4);
    g.rect(cx - 5, 172, 30, 4);
    g.fill(182, 134, 92);
    g.rect(cx - 4, 138, 28, 2);
    g.rect(cx - 4, 173, 28, 2);
    for (const [bx, by] of [[cx - 6, 135], [cx + 21, 135], [cx - 6, 170], [cx + 21, 170]]) {
      g.fill(107, 75, 91);
      g.rect(bx, by, 5, 7, 1);
      g.fill(236, 198, 148);
      g.rect(bx + 1, by + 1, 3, 5);
    }
    g.pop();
  }

  drawMapSignpost(g, font, m) {
    g.push();
    g.noStroke();
    g.fill(107, 75, 91);
    g.rect(m.x + 9, m.y + 20, 6, 16);
    g.fill(166, 118, 92);
    g.rect(m.x + 10, m.y + 20, 4, 15);
    PixelUI.panel(g, m.x, m.y, m.w, 22, g.color(247, 236, 198));
    g.fill(112, 162, 198);
    g.rect(m.x + 1, m.y + 1, m.w - 2, 9);
    this.drawWorldSign(g, 'MAP', m.x + m.w / 2, m.y + 5, g.color(255, 252, 238));
    g.fill(189, 117, 126); g.rect(m.x + 4,  m.y + 14, 3, 3);
    g.fill(114, 172, 106); g.rect(m.x + 11, m.y + 14, 3, 3);
    g.fill(112, 162, 198); g.rect(m.x + 18, m.y + 14, 3, 3);
    g.pop();
  }

  /** Convertit une coordonnée monde (wx, wy) vers le cadre de la mini-carte illustrée. */
  worldToMiniMap(wx, wy) {
    const { ox, oy } = this.getOverlayOffsets();
    const mx0 = ox + 52;
    const my0 = oy + 62;
    const mw = 376;
    const mh = 128;
    const nx = constrain((wx - this.worldLeft) / (this.worldRight - this.worldLeft), 0, 1);
    const ny = constrain((wy - 60) / (244 - 60), 0, 1);
    return { x: Math.round(mx0 + nx * mw), y: Math.round(my0 + ny * mh), mx0, my0, mw, mh };
  }

  /** Tous les stands & attractions cliquables sur la mini-carte (téléportation directe !). */
  getMapDestinations() {
    const spots = [
      { id: 'cotton_candy', label: 'Cotton Candy Cart', wx: -384, wy: 108, targetX: -384, targetY: 146, kind: 'sweets' },
      { id: 'lemonade',     label: 'Lemonade Stand',    wx: -312, wy: 108, targetX: -312, targetY: 146, kind: 'sweets' },
      { id: 'prize',        label: 'Prize Boutique',    wx: -240, wy: 105, targetX: -240, targetY: 148, kind: 'prize' },
      { id: 'bouncy',       label: 'Bouncy Castle',     wx: -100, wy: 204, targetX: -100, targetY: 168, kind: 'sweets' },
      { id: 'popcorn',      label: 'Popcorn Cart',      wx: -96,  wy: 108, targetX: -96,  targetY: 146, kind: 'popcorn' },
      { id: 'derby',        label: 'Bunny Derby',       wx: 57,   wy: 105, targetX: 57,   targetY: 148, kind: 'derby' },
      { id: 'snake',        label: 'PokeMoo Feast!!',   wx: 147,  wy: 105, targetX: 147,  targetY: 148, kind: 'snake' },
      { id: 'ferris',       label: 'Ferris Wheel Plaza',wx: 240,  wy: 96,  targetX: 240,  targetY: 162, kind: 'ferris' },
      { id: 'ducklings',    label: 'Catch the Purins!', wx: 333,  wy: 105, targetX: 333,  targetY: 148, kind: 'ducklings' },
      { id: 'fox',          label: 'The Legend of Moo', wx: 423,  wy: 105, targetX: 423,  targetY: 148, kind: 'fox' },
      { id: 'carousel',     label: 'Mini Carousel',     wx: 578,  wy: 102, targetX: 578,  targetY: 148, kind: 'carousel' },
      { id: 'fountain',     label: 'Wishing Fountain',  wx: 578,  wy: 204, targetX: 578,  targetY: 222, kind: 'fountain' },
      { id: 'stage',        label: 'Stage + Fireworks', wx: 718,  wy: 102, targetX: 718,  targetY: 148, kind: 'tarot' },
      { id: 'photo_booth',  label: 'Photo Booth',       wx: 879,  wy: 105, targetX: 879,  targetY: 148, kind: 'photo_booth' }
    ];
    return spots.map((s) => {
      const p = this.worldToMiniMap(s.wx, s.wy);
      return { ...s, cx: p.x, cy: p.y, x: p.x - 13, y: p.y - 11, w: 26, h: 22 };
    });
  }

  /** Mini-carte illustrée adorable montrant les 3 ailes, chemins, mare, stands, logos & position de Moo. */
  drawMapOverlay(g) {
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const { ox, oy, vw, vh } = this.getOverlayOffsets();
    const t = frameCount;

    g.push();
    g.noStroke();
    PixelUI.dim(g, 135);

    // Cadre parchemin principal de la carte + ruban-titre
    PixelUI.panel(g, ox + 40, oy + 28, 400, 212, g.color(250, 242, 212));
    PixelUI.ribbon(g, font, ox + 240, oy + 20, 190, "MOO'S FUNFAIR MAP", [112, 162, 198], 10);

    // Zone prairie illustrée de la mini-carte (mx0..mx0+mw, my0..my0+mh)
    const mx0 = ox + 52;
    const my0 = oy + 62;
    const mw = 376;
    const mh = 128;
    PixelUI.panel(g, mx0, my0, mw, mh, g.color(164, 208, 114));

    // Lignes subtiles séparant les 3 ailes (West | Main Plaza | East)
    g.stroke(134, 182, 92);
    g.strokeWeight(1);
    g.line(mx0 + Math.round(mw / 3), my0 + 2, mx0 + Math.round(mw / 3), my0 + mh - 2);
    g.line(mx0 + Math.round((mw * 2) / 3), my0 + 2, mx0 + Math.round((mw * 2) / 3), my0 + mh - 2);
    g.noStroke();

    // Allée sable principale + place circulaire centrale + entrée sud
    const pathY = this.worldToMiniMap(0, 155).y;
    g.fill(218, 194, 148);
    g.rect(mx0 + 4, pathY - 10, mw - 8, 20, 4);
    g.fill(236, 216, 174);
    g.rect(mx0 + 5, pathY - 8, mw - 10, 16, 3);
    const plazaC = this.worldToMiniMap(240, 166);
    g.fill(218, 194, 148); g.ellipse(plazaC.x, plazaC.y, 44, 30);
    g.fill(236, 216, 174); g.ellipse(plazaC.x, plazaC.y, 38, 24);
    g.rect(plazaC.x - 6, plazaC.y + 8, 12, my0 + mh - plazaC.y - 10);

    // Petits cerisiers roses & arbres verts le long du bord haut
    for (const tr of this.ambientTrees) {
      const tp = this.worldToMiniMap(tr.x + 12, tr.y + 14);
      g.fill(tr.kind.startsWith('cherry') ? g.color(246, 176, 198) : g.color(112, 166, 86));
      g.circle(tp.x, tp.y, 8);
    }

    // Mare aux canetons (bleu) + Coin Pique-nique (rose)
    const pondP = this.worldToMiniMap(this.pondCenter.x, this.pondCenter.y);
    g.fill(128, 194, 218); g.ellipse(pondP.x, pondP.y, 24, 14);
    g.fill(252, 224, 118); g.circle(pondP.x - 3, pondP.y - 1, 3); g.circle(pondP.x + 4, pondP.y + 1, 3);
    const picP = this.worldToMiniMap(50, 212);
    g.fill(244, 162, 176); g.rect(picP.x - 7, picP.y - 5, 14, 10, 2);
    g.fill(255, 244, 232); g.rect(picP.x - 5, picP.y - 3, 4, 3); g.rect(picP.x + 1, picP.y + 1, 4, 3);

    // Dessiner tous les stands & attractions miniatures cliquables (et sélectionnables au clavier !)
    const dests = this.getMapDestinations();
    if (this.mapIdx === undefined) this.mapIdx = 0;
    if (this.mapIdx >= dests.length) this.mapIdx = 0;
    let hoveredDest = null;
    for (let di = 0; di < dests.length; di++) {
      const d = dests[di];
      const hov = PixelUI.pointInRect(mx, my, d);
      if (hov) {
        hoveredDest = d;
        this.mapIdx = di;
      }
      const isSel = di === this.mapIdx;

      if (hov || isSel) {
        g.fill(255, 248, 168, hov ? 210 : 175);
        g.circle(d.cx, d.cy, 22);
      }

      if (['derby', 'snake', 'ducklings', 'fox'].includes(d.kind)) {
        // Mini stand de jeu + son vrai logo thématique !
        g.fill(107, 75, 91); g.rect(d.cx - 9, d.cy - 8, 18, 16, 2);
        g.fill(247, 236, 198); g.rect(d.cx - 8, d.cy - 7, 16, 14, 1);
        this.drawGameLogo(g, d.kind, d.cx, d.cy, 0.85);
      } else if (d.kind === 'ferris') {
        // Mini Grande Roue tournante !
        g.noFill();
        g.stroke(107, 75, 91); g.strokeWeight(2); g.circle(d.cx, d.cy, 18);
        g.stroke(252, 224, 128); g.strokeWeight(1); g.circle(d.cx, d.cy, 15);
        g.noStroke();
        for (let i = 0; i < 6; i++) {
          const a = t * 0.03 + (TWO_PI * i) / 6;
          g.fill(i % 2 === 0 ? g.color(246, 152, 174) : g.color(158, 212, 236));
          g.circle(d.cx + Math.cos(a) * 8, d.cy + Math.sin(a) * 8, 3);
        }
      } else if (d.kind === 'carousel') {
        // Mini Carrousel rayé
        g.fill(107, 75, 91); g.circle(d.cx, d.cy, 17);
        g.fill(246, 152, 174); g.circle(d.cx, d.cy, 14);
        g.fill(252, 244, 214); g.circle(d.cx, d.cy, 8);
        g.fill(248, 208, 86); g.circle(d.cx, d.cy, 3);
      } else if (d.kind === 'fountain') {
        // Mini Fontaine à Vœux
        g.fill(107, 75, 91); g.circle(d.cx, d.cy, 14);
        g.fill(138, 206, 230); g.circle(d.cx, d.cy, 11);
        g.fill(255, 250, 236); g.circle(d.cx, d.cy, 4);
      } else if (d.kind === 'prize') {
        // Mini Prize Boutique (paquet cadeau rose & doré)
        g.fill(107, 75, 91); g.rect(d.cx - 8, d.cy - 7, 16, 14, 2);
        g.fill(246, 152, 174); g.rect(d.cx - 7, d.cy - 6, 14, 12, 1);
        g.fill(255, 234, 134); g.rect(d.cx - 1, d.cy - 6, 2, 12); g.rect(d.cx - 7, d.cy - 1, 14, 2);
      } else {
        // Chariots Sweets / Popcorn / Tarot / Rings
        const colMap = {
          sweets: [248, 178, 198],
          popcorn: [236, 114, 110],
          tarot: [198, 164, 224],
          photo_booth: [244, 174, 198]
        };
        const cc = colMap[d.kind] || [232, 207, 166];
        g.fill(107, 75, 91); g.rect(d.cx - 7, d.cy - 6, 14, 12, 2);
        g.fill(cc[0], cc[1], cc[2]); g.rect(d.cx - 6, d.cy - 5, 12, 10, 1);
      }
    }

    // Étiquettes discrètes des 3 ailes en bas de la mini-carte
    PixelUI.txt(g, font, 'WEST: SHOP & TREATS', mx0 + Math.round(mw / 6), my0 + mh - 12, g.color(72, 106, 62), CENTER, 6.8);
    PixelUI.txt(g, font, 'MAIN PLAZA', mx0 + Math.round(mw / 2), my0 + mh - 12, g.color(72, 106, 62), CENTER, 6.8);
    PixelUI.txt(g, font, 'EAST: RIDES & WISH', mx0 + Math.round((mw * 5) / 6), my0 + mh - 12, g.color(72, 106, 62), CENTER, 6.8);

    // Marqueur animé en direct de Moo (suit X et Y dans tout le parc !)
    const mp = this.worldToMiniMap(this.moo.pos.x, this.moo.pos.y);
    const pinY = mp.y + Math.round(Math.sin(t * 0.16) * 1.5);
    g.fill(107, 75, 91); g.circle(mp.x, pinY, 10);
    g.fill(246, 134, 164); g.circle(mp.x, pinY, 8);
    g.fill(255, 250, 228); g.circle(mp.x, pinY, 4);
    // Petites oreilles de lapin sur le marqueur de Moo !
    g.fill(246, 134, 164);
    g.rect(mp.x - 3, pinY - 8, 2, 4);
    g.rect(mp.x + 1, pinY - 8, 2, 4);

    // Barre d'info en bas : nom du lieu sélectionné/survolé + astuce clic/clavier
    const activeDest = hoveredDest || dests[this.mapIdx];
    if (activeDest) {
      PixelUI.drawTag(g, font, activeDest.label, activeDest.cx, activeDest.cy - 13, g.color(255, 248, 206));
    }
    const infoTxt = activeDest
      ? 'Click or Enter/Space -> ' + activeDest.label + '  (Arrows to switch)'
      : 'Arrows / Click any attraction to fast-travel!  •  Esc / M to close';
    PixelUI.panel(g, ox + 52, oy + 198, 376, 20, activeDest ? g.color(223, 240, 187) : g.color(244, 232, 194));
    PixelUI.txt(g, font, infoTxt, ox + 240, oy + 203, activeDest ? g.color(62, 106, 70) : g.color(107, 75, 91), CENTER, 8.2, 366);
    PixelUI.txt(g, font, 'Pink Bunny Pin = You are here!', ox + 240, oy + 223, g.color(168, 86, 98), CENTER, 7.5);
    g.pop();
  }

  drawHud(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const vw = this.game.viewW || BUFFER_W;
    const tickets = this.game.save.data.tickets;
    PixelUI.panel(g, 6, 6, 56, 16);
    const ticketSp = assets.getSprite('ticket');
    if (ticketSp) g.image(ticketSp, 10, 8);
    PixelUI.txt(g, font, 'x ' + tickets, 28, 9, g.color(107, 75, 91), LEFT, 9, 32);

    if (Vehicle.debug && this.showTicketCheat) {
      const { mx, my } = this.game.getMouseBufferPos();
      const hov = PixelUI.pointInRect(mx, my, this.ticketPlusBtn);
      PixelUI.panel(
        g, this.ticketPlusBtn.x, this.ticketPlusBtn.y, this.ticketPlusBtn.w, this.ticketPlusBtn.h,
        hov ? g.color(202, 236, 162) : g.color(223, 240, 187)
      );
      PixelUI.txt(g, font, '+', this.ticketPlusBtn.x + 9, this.ticketPlusBtn.y + 3, g.color(62, 108, 70), CENTER, 10);
    }
  }

  getOverlayOffsets() {
    const vw = this.game.viewW || BUFFER_W;
    const vh = this.game.viewH || BUFFER_H;
    return { ox: Math.floor((vw - BUFFER_W) / 2), oy: Math.floor((vh - BUFFER_H) / 2), vw, vh };
  }

  cardRects() {
    const { ox, oy } = this.getOverlayOffsets();
    const x0 = ox + 80;
    const y0 = oy + 66;
    return this.booths.map((gm, i) => ({
      gm,
      x: x0 + (i % 2) * 164,
      y: y0 + Math.floor(i / 2) * 64,
      w: 156,
      h: 56
    }));
  }

  /** Dessine le nouveau logo thématique d'un mini-jeu centré en (cx, cy) à l'échelle `sc`. */
  drawGameLogo(g, id, cx, cy, sc = 1) {
    g.push();
    g.translate(Math.round(cx), Math.round(cy));
    g.scale(sc);
    g.noStroke();
    if (id === 'derby') {
      // Drapeau à damier de course
      g.fill(107, 75, 91);
      g.rect(-5, -4, 1, 9);
      g.fill(252, 248, 236);
      g.rect(-4, -4, 9, 6);
      g.fill(58, 44, 56);
      g.rect(-4, -4, 3, 2); g.rect(2, -4, 3, 2);
      g.rect(-1, -2, 3, 2);
      g.rect(-4, 0, 3, 2);  g.rect(2, 0, 3, 2);
    } else if (id === 'snake') {
      // Poké Ball
      g.fill(107, 75, 91); g.circle(0, 0, 11);
      g.fill(220, 74, 80); g.arc(0, 0, 9, 9, PI, TWO_PI);
      g.fill(250, 248, 240); g.arc(0, 0, 9, 9, 0, PI);
      g.fill(58, 44, 56); g.rect(-5, -1, 10, 2);
      g.fill(250, 248, 240); g.circle(0, 0, 3);
    } else if (id === 'ducklings') {
      // Empreinte de patte marron (Purins)
      g.fill(128, 78, 50);
      g.ellipse(0, 2, 7, 5);
      g.circle(-4, -2, 3);
      g.circle(0, -3, 3);
      g.circle(4, -2, 3);
      g.fill(164, 108, 72);
      g.rect(-1, 1, 2, 1);
    } else if (id === 'fox') {
      // Triforce dorée avec contour net prune-brun
      g.stroke(107, 75, 91);
      g.strokeWeight(1.1);
      g.fill(244, 192, 46);
      g.triangle(0, -5, -4, 0, 4, 0);
      g.triangle(-4, 0, -8, 5, 0, 5);
      g.triangle(4, 0, 0, 5, 8, 5);
      g.noStroke();
    }
    g.pop();
  }

  drawPosterOverlay(g) {
    const assets = this.game.assets;
    const font = assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const { ox, oy, vw, vh } = this.getOverlayOffsets();

    PixelUI.dim(g, 120);
    PixelUI.panel(g, ox + 70, oy + 34, 340, 176, g.color(250, 242, 212));
    PixelUI.ribbon(g, font, ox + 240, oy + 24, 170, "TODAY'S GAMES", [189, 117, 126], 10);

    const blurbs = {
      derby: 'Neuro-evolution racing',
      snake: 'Arrive & evade snake',
      ducklings: 'Boids flocking herd',
      fox: 'Steering boss battle'
    };
    if (this.posterIdx === undefined) this.posterIdx = 0;
    this.cardRects().forEach((c, i) => {
      const hov = PixelUI.pointInRect(mx, my, c);
      if (hov) this.posterIdx = i;
      const sel = i === this.posterIdx;
      const yy = Math.round(c.y + (sel ? -2 + Math.sin(frameCount * 0.3) : 0));
      PixelUI.panel(g, c.x, yy, c.w, c.h, sel ? g.color(223, 240, 187) : g.color(240, 226, 192));
      // Logo du jeu encadré à gauche
      PixelUI.panel(g, c.x + 7, yy + 8, 30, 30, g.color(250, 242, 212));
      this.drawGameLogo(g, c.gm.id, c.x + 22, yy + 23, 1.7);
      PixelUI.txt(g, font, c.gm.title, c.x + 44, yy + 5, sel ? g.color(62, 106, 70) : g.color(107, 75, 91), LEFT, 9, c.w - 50);
      PixelUI.txt(g, font, blurbs[c.gm.id] || '', c.x + 44, yy + 19, g.color(150, 110, 116), LEFT, 7, c.w - 50);
      // Étoiles gagnées (icônes pixel) + touche raccourci
      const stars = this.game.save.data.stars[c.gm.id] || 0;
      for (let s = 0; s < 3; s++) PixelUI.drawStar(g, c.x + 44 + s * 13, yy + 36, s < stars, 1);
      PixelUI.txt(g, font, String(i + 1), c.x + c.w - 12, yy + 37, g.color(150, 110, 116), CENTER, 8);
    });
    PixelUI.txt(g, font, 'Arrows / 1-4: Pick  •  Space/Enter: Play  •  Esc / M: Close', ox + 240, oy + 190, g.color(144, 98, 93), CENTER, 8);
  }

  /** Géométrie des boutons de choix dans la boîte de dialogue RPG. */
  getDialogueChoiceRects() {
    if (!this.activeDialogue || this.activeDialogue.stage !== 'ASK') return [];
    const { ox, oy } = this.getOverlayOffsets();
    const hasPortrait = !!this.activeDialogue.portrait;
    const padX = hasPortrait ? 58 : 0;
    return this.activeDialogue.choices.map((ch, i) => ({
      idx: i,
      label: ch.label,
      x: ox + 66 + padX,
      y: oy + 206 + i * 24,
      w: 348 - padX,
      h: 20
    }));
  }

  /** Boîte de dialogue RPG chaleureuse en bas de l'écran (avec portrait éventuel & choix cliquables / 1-2 / Space). */
  drawDialogueOverlay(g) {
    const d = this.activeDialogue;
    if (!d) return;
    const font = this.game.assets.font;
    const { mx, my } = this.game.getMouseBufferPos();
    const { ox, oy } = this.getOverlayOffsets();

    const bx = ox + 52;
    const by = d.stage === 'ASK' ? oy + 158 : oy + 186;
    const bw = 376;
    const bh = d.stage === 'ASK' ? 102 : 70;

    PixelUI.panel(g, bx, by, bw, bh, g.color(250, 242, 212));
    // Étiquette du nom du personnage
    PixelUI.panel(g, bx + 10, by - 12, 118, 16, g.color(189, 117, 126));
    PixelUI.txt(g, font, d.speaker, bx + 69, by - 9, g.color(255, 252, 238), CENTER, 8.5, 110);

    // Portrait RPG encadré à gauche pour les personnages qui en disposent (Niko, Ralsei, Susie, The Knight)
    let textPadX = 0;
    if (d.portrait) {
      const pImg = this.game.assets.getImage('characters/npcs/guests/' + d.portrait + '.png');
      if (pImg) {
        const px = bx + 10;
        const py = by + Math.round((bh - 50) / 2);
        PixelUI.panel(g, px, py, 50, 50, g.color(56, 40, 56));
        g.image(pImg, px + 2, py + 2, 46, 46);
        textPadX = 58;
      }
    }

    PixelUI.txt(g, font, d.text, bx + 14 + textPadX, by + 12, g.color(82, 52, 66), LEFT, 9, bw - 28 - textPadX);

    if (d.stage === 'ASK') {
      if (this.dialogueChoiceIdx === undefined) this.dialogueChoiceIdx = 0;
      const rects = this.getDialogueChoiceRects();
      for (const r of rects) {
        const hov = PixelUI.pointInRect(mx, my, r);
        if (hov) this.dialogueChoiceIdx = r.idx;
        const sel = this.dialogueChoiceIdx === r.idx;
        PixelUI.drawButton(
          g, font, r, (sel ? '> ' : '') + r.label, sel,
          g.color(238, 224, 186), g.color(223, 240, 187)
        );
      }
    } else {
      PixelUI.txt(g, font, 'Press Space or click to continue...', bx + bw - 14, by + bh - 16, g.color(144, 98, 93), RIGHT, 7.5);
    }
  }

  cleanup() {
    this.closeWishModal();
  }

  enterGame(gameId) {
    this.overlay = false;
    this.mapOverlay = false;
    this.moo.stop();
    this.game.sound.playSfx('ui_click');
    this.game.scenes.switchTo(gameId, { fromBooth: gameId });
  }

  mousePressed(mx, my) {
    const { ox, oy } = this.getOverlayOffsets();
    if (this.wishModalOpen) return;
    if (this.prizeShop && this.prizeShop.open) { this.prizeShop.mousePressed(mx, my); return; }

    if (this.activeDialogue) {
      if (this.activeDialogue.stage === 'ASK') {
        const hit = this.getDialogueChoiceRects().find((r) => PixelUI.pointInRect(mx, my, r));
        if (hit) this.pickDialogueChoice(hit.idx);
      } else {
        this.closeDialogue();
      }
      return;
    }

    if (Vehicle.debug && this.showTicketCheat && !this.overlay && !this.mapOverlay && PixelUI.pointInRect(mx, my, this.ticketPlusBtn)) {
      this.game.save.addTickets(50);
      this.game.sound.playSfx('success_bell', 0.65);
      return;
    }

    if (this.mapOverlay) {
      const hit = this.getMapDestinations().find((d) => PixelUI.pointInRect(mx, my, d));
      if (hit) {
        this.moo.pos.set(hit.targetX, hit.targetY);
        this.moo.stop();
        this.mapOverlay = false;
        this.game.sound.playSfx('ui_click', 0.8);
        return;
      }
      if (mx < ox + 40 || mx > ox + 440 || my < oy + 28 || my > oy + 240) this.mapOverlay = false;
      return;
    }

    if (this.overlay) {
      const card = this.cardRects().find((c) => PixelUI.pointInRect(mx, my, c));
      if (card) this.enterGame(card.gm.id);
      else if (mx < ox + 70 || mx > ox + 410 || my < oy + 34 || my > oy + 210) this.overlay = false;
      return;
    }

    const wx = mx + this.camX;
    const wy = my - oy;

    const hitBox = (b) => wx >= b.x && wx <= b.x + b.w && wy >= b.y && wy <= b.y + b.h;
    if (hitBox(this.mapBoardPos)) { this.moo.stop(); this.game.sound.playSfx('ui_click'); this.mapOverlay = true; return; }
    if (hitBox(this.prizeBoothPos)) { this.moo.stop(); this.prizeShop.show(); return; }
    if (hitBox(this.posterPos)) { this.game.sound.playSfx('ui_click'); this.overlay = true; return; }
    if (hitBox(this.cottonCartPos)) { this.interactWithProp('cotton_candy'); return; }
    if (hitBox(this.lemonadeCartPos)) { this.interactWithProp('lemonade'); return; }
    if (hitBox(this.bouncyCastlePos)) { this.interactWithProp('bouncy'); return; }
    if (hitBox(this.popcornCartPos)) { this.interactWithProp('popcorn'); return; }
    if (hitBox(this.carouselPos)) { this.interactWithProp('carousel'); return; }
    if (hitBox(this.stagePos)) { this.interactWithProp('stage'); return; }
    if (hitBox(this.photoBoothPos)) { this.interactWithProp('photo_booth'); return; }
    if (dist(wx, wy, this.fountainPos.x, this.fountainPos.y) < 22) { this.interactWithProp('fountain'); return; }
    if (wx >= 376 && wx <= 428 && wy >= 146 && wy <= 216) { this.interactWithProp('balloon_boy'); return; }

    const t = this.triggers.find(({ rect: [x, y, w, h] }) => wx > x - 8 && wx < x + w + 8 && wy > y - 64 && wy < y + h + 4);
    if (t) { this.moo.setTarget(t.stand[0], t.stand[1]); return; }
    this.moo.setTarget(wx, wy);
  }

  keyPressed(k, kc) {
    if (this.wishModalOpen || (this.game.photoBooth && this.game.photoBooth.open)) return;
    if (this.prizeShop && this.prizeShop.open) { this.prizeShop.keyPressed(k, kc); return; }

    if (this.activeDialogue) {
      if (this.activeDialogue.stage === 'ASK') {
        const count = this.activeDialogue.choices.length || 2;
        if (this.dialogueChoiceIdx === undefined) this.dialogueChoiceIdx = 0;
        if (kc === UP_ARROW || k === 'w' || k === 'W' || k === 'z' || k === 'Z') {
          this.dialogueChoiceIdx = (this.dialogueChoiceIdx - 1 + count) % count;
          this.game.sound.playSfx('ui_click', 0.5);
        } else if (kc === DOWN_ARROW || k === 's' || k === 'S') {
          this.dialogueChoiceIdx = (this.dialogueChoiceIdx + 1) % count;
          this.game.sound.playSfx('ui_click', 0.5);
        } else if (k === ' ' || kc === ENTER) {
          this.pickDialogueChoice(this.dialogueChoiceIdx);
          this.dialogueChoiceIdx = 0;
        } else if (k === '1') {
          this.pickDialogueChoice(0);
          this.dialogueChoiceIdx = 0;
        } else if (k === '2') {
          this.pickDialogueChoice(1);
          this.dialogueChoiceIdx = 0;
        } else if (kc === ESCAPE) {
          this.activeDialogue = null;
        }
      } else if (k === ' ' || kc === ENTER || kc === ESCAPE) {
        this.closeDialogue();
      }
      return;
    }

    if (Vehicle.debug) {
      if (k === 'n' || k === 'N') { this.secretLastWasN = true; this.secretStarCount = 0; return; }
      if (k === '*') {
        if (this.secretLastWasN) {
          this.showTicketCheat = false; this.secretLastWasN = false; this.secretStarCount = 0;
          this.game.sound.playSfx('ui_click', 0.5); return;
        }
        this.secretStarCount++;
        if (this.secretStarCount >= 3) {
          this.showTicketCheat = true; this.secretStarCount = 0;
          this.game.sound.playSfx('success_bell', 0.7);
        }
        return;
      }
      this.secretLastWasN = false;
      this.secretStarCount = 0;
    }

    // Code secret "140105" après avoir poussé le mur invisible sud pendant >= 14 secondes !
    if (this.secretGateReady && !this.secretGateOpen && k >= '0' && k <= '9') {
      this.secretCodeBuf = (this.secretCodeBuf + k).slice(-6);
      if (this.secretCodeBuf === '140105') {
        this.secretGateOpen = true;
        this.secretCodeBuf = '';
        this.game.sound.playSfx('success_bell', 0.95);
        for (let i = 0; i < 18; i++) {
          this.fx.push(new SparkleFX(240 + random(-24, 24), 244 + random(-8, 12), 'confetti'));
        }
        this.showToast('The southern path opens... Follow it outside!', 3000);
        return;
      }
    }

    if (k === 't' || k === 'T') {
      const phaseName = typeof SkyBackdrop !== 'undefined' ? SkyBackdrop.skipToNextPhase() : 'Sunny Day';
      this.game.sound.playSfx('ui_click', 0.7);
      this.showToast('Time: ' + phaseName + '!', 1800);
      return;
    }

    if (k === 'm' || k === 'M') {
      this.game.sound.playSfx('ui_click');
      this.overlay = false;
      this.mapOverlay = !this.mapOverlay;
      return;
    }

    if (k === 'p' || k === 'P') {
      this.game.sound.playSfx('ui_click');
      this.mapOverlay = false;
      this.overlay = !this.overlay;
      return;
    }

    // Navigation clavier dans la mini-carte (Park Map)
    if (this.mapOverlay) {
      const dests = this.getMapDestinations();
      if (dests.length > 0) {
        if (this.mapIdx === undefined) this.mapIdx = 0;
        if (kc === LEFT_ARROW || k === 'a' || k === 'A' || k === 'q' || k === 'Q' || kc === UP_ARROW || k === 'w' || k === 'W' || k === 'z' || k === 'Z') {
          this.mapIdx = (this.mapIdx - 1 + dests.length) % dests.length;
          this.game.sound.playSfx('ui_click', 0.45);
        } else if (kc === RIGHT_ARROW || k === 'd' || k === 'D' || kc === DOWN_ARROW || k === 's' || k === 'S') {
          this.mapIdx = (this.mapIdx + 1) % dests.length;
          this.game.sound.playSfx('ui_click', 0.45);
        } else if (k === ' ' || kc === ENTER) {
          const hit = dests[this.mapIdx];
          if (hit) {
            this.moo.pos.set(hit.targetX, hit.targetY);
            this.moo.stop();
            this.mapOverlay = false;
            this.game.sound.playSfx('ui_click', 0.8);
          }
        }
      }
      return;
    }

    // Navigation clavier dans l'overlay "Today's Games" (grille 2x2)
    if (this.overlay) {
      if (this.posterIdx === undefined) this.posterIdx = 0;
      if (k >= '1' && k <= '4') {
        const gm = this.booths[parseInt(k, 10) - 1];
        if (gm) this.enterGame(gm.id);
      } else if (kc === LEFT_ARROW || kc === RIGHT_ARROW || k === 'a' || k === 'A' || k === 'd' || k === 'D' || k === 'q' || k === 'Q') {
        this.posterIdx = this.posterIdx ^ 1;
        this.game.sound.playSfx('ui_click', 0.45);
      } else if (kc === UP_ARROW || kc === DOWN_ARROW || k === 'w' || k === 'W' || k === 's' || k === 'S' || k === 'z' || k === 'Z') {
        this.posterIdx = (this.posterIdx + 2) % 4;
        this.game.sound.playSfx('ui_click', 0.45);
      } else if (k === ' ' || kc === ENTER) {
        const gm = this.booths[this.posterIdx];
        if (gm) this.enterGame(gm.id);
      }
      return;
    }

    if (k === ' ' && !this.overlay && !this.mapOverlay) {
      if (this.promptTrigger) {
        const id = this.promptTrigger.id;
        if (id === 'poster') { this.game.sound.playSfx('ui_click'); this.overlay = true; }
        else if (id === 'map') { this.game.sound.playSfx('ui_click'); this.mapOverlay = true; }
        else if (id === 'prize') { this.moo.stop(); this.prizeShop.show(); }
        else if (['cotton_candy', 'lemonade', 'bouncy', 'popcorn', 'carousel', 'stage', 'fountain', 'balloon_boy', 'photo_booth'].includes(id)) { this.interactWithProp(id); }
        else { this.enterGame(id); }
      } else if (this.nearbyVisitor) {
        this.startNpcDialogue(this.nearbyVisitor);
      }
    }
  }
}
