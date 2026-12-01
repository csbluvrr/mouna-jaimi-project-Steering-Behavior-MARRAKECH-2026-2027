/**
 * Gestionnaire audio de Moo's Funfair :
 * - Effets sonores (.wav) du pack assets/audio/
 * - Synthétiseur musical Web Audio API multi-pistes (mélodie + basse + accords + percussions douces)
 *   offrant une boucle musicale originale et adaptée à l'ambiance de chaque lieu :
 *   1) title     : Valse boîte à musique chaleureuse (3/4, C Maj)
 *   2) hub       : Promenade pastorale Sprout Lands (4/4, G Maj)
 *   3) derby     : Galop festif de course de lapins (4/4, D Maj)
 *   4) snake     : Aventure rétro Pokémon Route / Jardin (4/4, F Maj)
 *   5) ducklings : Prairie kawaii Pompompurin (4/4, C Maj)
 *   6) fox       : Quête héroïque du Temple Hyrule (4/4, D Min -> F Maj)
 */
class SoundManager {
  constructor(assetBase) {
    this.assetBase = assetBase;
    this.muted = false;
    this.sfxVolume = 0.32;
    this.musicVolume = 0.24;
    this.sfxCache = {};

    // Hooks optionnels pour fichiers externes (.mp3/.ogg) — sinon le synthétiseur Web Audio prend le relais !
    this.musicTracks = {
      title: null,
      hub: null,
      house: null,
      derby: null,
      snake: null,
      ducklings: null,
      fox: null
    };

    this.currentMusic = null;
    this.currentMusicKey = null;

    // État du moteur musical Web Audio API (lookahead scheduler zéro-jitter)
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuf = null;
    this._timer = null;
    this._stepIdx = 0;
    this._nextNoteTime = 0;
    this._activeSong = null;

    // Débloquer automatiquement l'AudioContext dès la première interaction utilisateur
    this._unlockHandler = () => this.unlockAudio();
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this._unlockHandler, { passive: true });
      window.addEventListener('click', this._unlockHandler, { passive: true });
      window.addEventListener('touchstart', this._unlockHandler, { passive: true });
      window.addEventListener('keydown', this._unlockHandler, { passive: true });
    }

    this.songs = SoundManager.buildSongs();
  }

  /** Convertit une note MIDI (ex: 60 = C4) en fréquence Hz. */
  static midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  /** Définit les 7 compositions musicales riches (Section A + Section B, contre-mélodie / arpèges, timbres expressifs). */
  static buildSongs() {
    const _ = null;
    return {
      // 1. ÉCRAN TITRE : Valse boîte à musique féerique (3/4, C Maj — Section A + Pont B + Harpe céleste)
      title: {
        bpm: 114,
        stepBeats: 0.5,
        leadInst: 'musicbox',
        leadCut: 3200,
        bassWave: 'triangle',
        chordWave: 'sine',
        arpInst: 'harp',
        perc: false,
        lead: [
          // Section A (douce et rêveuse)
          72, _, 76, 79, _, 76,   74, _, 77, 81, _, 77,
          76, _, 79, 84, _, 79,   74, _, 72, 71, _, _,
          72, _, 76, 79, _, 81,   79, _, 76, 74, _, 72,
          74, _, 76, 79, _, 74,   72, _, _,  _,  _, _,
          // Section B (envolée lumineuse vers Am -> F -> G7 -> C)
          84, _, 83, 81, _, 76,   81, _, 79, 77, _, 72,
          79, _, 77, 76, _, 72,   74, _, 76, 79, _, _,
          84, _, 83, 81, _, 84,   86, _, 84, 81, _, 77,
          79, _, 76, 74, _, 71,   72, _, _,  _,  _, _
        ],
        counter: [
          _,  _, 64, _,  67, _,   _,  _, 65, _,  69, _,
          _,  _, 67, _,  72, _,   _,  _, 67, _,  62, _,
          _,  _, 64, _,  69, _,   _,  _, 65, _,  69, _,
          _,  _, 67, _,  71, _,   _,  _, 64, 67, 72, _,
          _,  _, 72, _,  76, _,   _,  _, 69, _,  72, _,
          _,  _, 72, _,  76, _,   _,  _, 71, _,  74, _,
          _,  _, 72, _,  76, _,   _,  _, 74, _,  77, _,
          _,  _, 72, _,  67, _,   _,  _, 64, 67, 72, _
        ],
        bass: [
          48, _, 60, _, 60, _,    53, _, 65, _, 65, _,
          48, _, 60, _, 60, _,    55, _, 62, _, 62, _,
          57, _, 64, _, 64, _,    53, _, 65, _, 65, _,
          55, _, 62, _, 59, _,    48, _, 60, _, 55, _,
          57, _, 64, _, 64, _,    53, _, 65, _, 65, _,
          48, _, 60, _, 60, _,    55, _, 62, _, 62, _,
          57, _, 64, _, 64, _,    53, _, 65, _, 65, _,
          55, _, 62, _, 59, _,    48, _, 60, _, _,  _
        ],
        chords: [
          [60, 64, 67], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _,
          [60, 64, 67], _, _, _, _, _,   [62, 67, 71], _, _, _, _, _,
          [60, 64, 69], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _,
          [62, 67, 71], _, _, _, _, _,   [60, 64, 67], _, _, _, _, _,
          [60, 64, 69], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _,
          [60, 64, 67], _, _, _, _, _,   [62, 67, 71], _, _, _, _, _,
          [60, 64, 69], _, _, _, _, _,   [65, 69, 74], _, _, _, _, _,
          [62, 67, 71], _, _, _, _, _,   [60, 64, 67], _, _, _, _, _
        ]
      },

      // 2. HUB FUNFAIR : Promenade festive Sprout Lands (G Majeur, 120 BPM — Flûte + Carillon + Section B enjouée !)
      hub: {
        bpm: 120,
        stepBeats: 0.5,
        leadInst: 'flute',
        leadCut: 2600,
        bassWave: 'triangle',
        chordWave: 'sine',
        arpInst: 'musicbox',
        perc: 'soft',
        lead: [
          // Section A : Balade ensoleillée
          71, _, 74, 79, _, 76, 74, _,   71, _, 72, 74, _, 71, 69, _,
          76, _, 79, 81, _, 79, 76, _,   74, _, 71, 69, _, _,  _,  _,
          71, _, 74, 79, _, 83, 81, 79,  76, _, 74, 72, _, 71, 69, _,
          71, 74, 76, _, 74, _, 71, _,   67, _, _,  _,  _, _,  _,  _,
          // Section B : Grande Roue & Manège (rythme sautillant en C -> D -> Bm -> Em -> Am -> D7 -> G)
          84, _, 83, 81, _, 79, 76, _,   81, _, 79, 78, _, 74, _,  _,
          83, _, 81, 79, _, 76, 74, _,   79, _, 76, 74, _, 71, _,  _,
          72, 74, 76, 79, _, 81, 79, 76, 74, 76, 78, 81, _, 83, 81, 78,
          79, _, 83, _,  86, _, 83, _,   79, _, _,  _,  _, _,  _,  _
        ],
        counter: [
          _,  _, 79, _, _, _, 74, _,     _,  _, 76, _, _, _, 71, _,
          _,  _, 72, _, _, _, 76, _,     _,  _, 74, _, 78, _, 74, _,
          _,  _, 79, _, _, _, 83, _,     _,  _, 76, _, _, _, 72, _,
          _,  _, 74, _, 78, _, 74, _,    79, _, 74, _, 71, _, 74, _,
          76, _, _, 79, _, _, 76, _,     78, _, _, 81, _, _, 78, _,
          74, _, _, 78, _, _, 74, _,     76, _, _, 79, _, _, 76, _,
          72, _, 76, _, 79, _, 76, _,    74, _, 78, _, 81, _, 78, _,
          79, _, 83, _, 86, _, 83, _,    79, _, 74, _, 71, _, _,  _
        ],
        bass: [
          55, _, 62, _, 55, _, 59, _,    52, _, 59, _, 52, _, 55, _,
          48, _, 55, _, 48, _, 52, _,    50, _, 57, _, 50, _, 54, _,
          55, _, 62, _, 55, _, 59, _,    48, _, 55, _, 57, _, 52, _,
          50, _, 57, _, 50, _, 54, _,    55, _, 62, _, 55, _, 59, _,
          48, _, 55, _, 48, _, 55, _,    50, _, 57, _, 50, _, 57, _,
          59, _, 66, _, 59, _, 62, _,    52, _, 59, _, 52, _, 55, _,
          57, _, 64, _, 48, _, 55, _,    50, _, 57, _, 50, _, 54, _,
          55, _, 59, _, 62, _, 59, _,    55, _, 62, _, 55, _, _,  _
        ],
        chords: [
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [59, 64, 67], _, _, _, [59, 64, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [59, 62, 66], _, _, _, [59, 62, 66], _, _, _,
          [59, 64, 67], _, _, _, [59, 64, 67], _, _, _,
          [60, 64, 69], _, _, _, [60, 64, 67], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 72], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [59, 62, 67], _, _, _, _, _, _, _
        ]
      },

      // 3. MAISON & CHAMBRE SECRÈTE : Berceuse boîte à musique ultra-cozy (F Majeur 3/4, 104 BPM)
      house: {
        bpm: 104,
        stepBeats: 0.5,
        leadInst: 'musicbox',
        leadCut: 2900,
        bassWave: 'sine',
        chordWave: 'sine',
        arpInst: 'harp',
        perc: false,
        lead: [
          77, _, 81, 84, _, 81,   79, _, 82, 86, _, 82,
          81, _, 77, 74, _, 77,   76, _, 79, 72, _, _,
          77, _, 81, 84, _, 86,   84, _, 81, 79, _, 77,
          79, _, 81, 77, _, 76,   77, _, _,  _,  _, _,
          86, _, 84, 82, _, 77,   84, _, 82, 81, _, 77,
          82, _, 81, 79, _, 74,   79, _, 81, 84, _, _,
          86, _, 84, 81, _, 77,   82, _, 79, 77, _, 74,
          76, _, 79, 81, _, 79,   77, _, _,  _,  _, _
        ],
        counter: [
          _, _, 69, _, 72, _,     _, _, 70, _, 74, _,
          _, _, 69, _, 72, _,     _, _, 67, _, 72, _,
          _, _, 69, _, 74, _,     _, _, 70, _, 74, _,
          _, _, 67, _, 72, _,     _, _, 69, 72, 77, _,
          _, _, 74, _, 77, _,     _, _, 72, _, 77, _,
          _, _, 70, _, 74, _,     _, _, 72, _, 76, _,
          _, _, 74, _, 77, _,     _, _, 70, _, 74, _,
          _, _, 67, _, 72, _,     _, _, 69, 72, 77, _
        ],
        bass: [
          53, _, 60, _, 60, _,    58, _, 65, _, 65, _,
          57, _, 64, _, 64, _,    60, _, 67, _, 67, _,
          53, _, 60, _, 60, _,    58, _, 65, _, 65, _,
          60, _, 67, _, 64, _,    53, _, 60, _, _,  _,
          58, _, 65, _, 65, _,    53, _, 60, _, 60, _,
          55, _, 62, _, 62, _,    60, _, 67, _, 67, _,
          50, _, 57, _, 57, _,    58, _, 65, _, 65, _,
          60, _, 67, _, 64, _,    53, _, 60, _, _,  _
        ],
        chords: [
          [65, 69, 72], _, _, _, _, _,   [65, 70, 74], _, _, _, _, _,
          [64, 69, 72], _, _, _, _, _,   [64, 67, 72], _, _, _, _, _,
          [65, 69, 72], _, _, _, _, _,   [65, 70, 74], _, _, _, _, _,
          [64, 67, 72], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _,
          [65, 70, 74], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _,
          [62, 67, 70], _, _, _, _, _,   [64, 67, 72], _, _, _, _, _,
          [62, 65, 69], _, _, _, _, _,   [65, 70, 74], _, _, _, _, _,
          [64, 67, 72], _, _, _, _, _,   [65, 69, 72], _, _, _, _, _
        ]
      },

      // 4. BUNNY DERBY : Galop festif & entraînant (D Majeur, 148 BPM — Section A + Sprint B + Arpèges rapides !)
      derby: {
        bpm: 148,
        stepBeats: 0.5,
        leadInst: 'chip',
        leadCut: 2100,
        bassWave: 'triangle',
        chordWave: 'triangle',
        arpInst: 'harp',
        perc: 'race',
        lead: [
          // Section A : Galop de départ
          74, _, 78, 81, _, 81, 78, 74,  79, _, 83, 81, _, 78, _, _,
          76, _, 79, 81, _, 79, 76, 73,  74, _, 78, 81, _, _, _, _,
          86, _, 83, 81, _, 78, 79, 81,  83, _, 81, 79, _, 78, 76, _,
          74, 76, 78, 81, _, 76, 78, 73, 74, _, 86, _,  _, _, _, _,
          // Section B : Virage final survolté (G -> A -> Bm -> F#m -> G -> Em -> A7 -> D!)
          83, _, 86, 83, _, 81, 79, _,   85, _, 88, 85, _, 81, 79, _,
          83, _, 86, 85, _, 83, 81, 78,  81, _, 78, 74, _, 78, 81, _,
          83, 86, 83, 79, 81, 85, 81, 76, 78, 81, 86, 85, _, 83, 81, 79,
          78, _, 81, _,  86, _, 85, _,   86, _, _,  _,  _, _, _, _
        ],
        counter: [
          66, _, 69, _, 74, _, 69, _,    67, _, 71, _, 74, _, 66, _,
          64, _, 69, _, 73, _, 69, _,    66, _, 69, _, 74, _, 69, _,
          66, _, 74, _, 69, _, 74, _,    67, _, 71, _, 69, _, 73, _,
          66, _, 69, _, 64, _, 69, _,    66, _, 74, _, 69, _, _, _,
          67, 71, 74, 71, 67, 71, 74, 71, 69, 73, 76, 73, 69, 73, 76, 73,
          71, 74, 78, 74, 66, 69, 73, 69, 67, 71, 74, 71, 66, 69, 74, 69,
          67, 71, 74, 71, 64, 67, 71, 67, 69, 73, 76, 79, 76, 73, 69, 64,
          66, 69, 74, 78, 81, 78, 74, 69, 74, _, _, _, _, _, _, _
        ],
        bass: [
          50, 62, 50, 62, 57, 62, 50, 62,  55, 67, 55, 67, 50, 62, 57, _,
          57, 64, 57, 64, 52, 64, 57, 61,  50, 62, 54, 62, 57, 62, 50, _,
          50, 62, 54, 62, 57, 62, 50, 62,  55, 67, 59, 67, 57, 64, 52, _,
          50, 62, 54, 62, 57, 64, 57, 61,  50, 62, 50, _,  57, _, 52, _,
          55, 67, 59, 67, 55, 67, 59, 67,  57, 69, 61, 69, 57, 69, 61, 69,
          59, 71, 62, 71, 54, 66, 57, 66,  55, 67, 59, 67, 50, 62, 54, 62,
          55, 67, 59, 67, 52, 64, 55, 64,  57, 69, 61, 69, 57, 64, 61, 57,
          50, 62, 54, 62, 57, 62, 61, 64,  50, 62, 50, _,  _, _, _, _
        ],
        chords: [
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [62, 67, 71], _, _, _, [62, 66, 69], _, _, _,
          [61, 64, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [62, 66, 69], _, _, _, [62, 66, 69], _, _, _,
          [62, 67, 71], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 67, 71], _, _, _, [62, 67, 71], _, _, _,
          [61, 64, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 71], _, _, _, [61, 66, 69], _, _, _,
          [62, 67, 71], _, _, _, [62, 66, 69], _, _, _,
          [62, 67, 71], _, _, _, [64, 67, 71], _, _, _,
          [61, 64, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, [61, 64, 69], _, _, _,
          [62, 66, 69], _, _, _, _, _, _, _
        ]
      },

      // 5. POKÉMOO FEAST!! : Aventure Pokémon rétro survoltée (F Majeur, 136 BPM — A + B + Contre-chant GBA !)
      snake: {
        bpm: 136,
        stepBeats: 0.5,
        leadInst: 'chip',
        leadCut: 2100,
        bassWave: 'triangle',
        chordWave: 'triangle',
        arpInst: 'musicbox',
        perc: 'chip',
        lead: [
          // Section A : Route Pokémon enjouée
          77, 79, 81, _, 81, 79, 77, 74,  72, _, 77, _, 79, _, _, _,
          81, 82, 84, _, 82, 81, 79, 77,  79, _, 76, _, 72, _, _, _,
          77, 79, 81, 84, _, 82, 81, 79,  77, _, 74, 77, _, 79, 81, _,
          82, _, 81, 79, 77, _, 76, 79,   77, _, _, _,  _, _, _, _,
          // Section B : Poursuite Gengar & Boosts (Dm -> Bb -> C -> F -> Gm -> C7 -> F!)
          86, _, 84, 81, _, 77, 81, 84,   82, _, 81, 77, _, 74, 77, 82,
          84, _, 82, 79, _, 76, 79, 82,   81, _, 84, _,  86, _, 84, _,
          82, 84, 86, _, 84, 82, 81, 79,  77, 79, 81, _, 79, 77, 76, 74,
          79, _, 82, _,  84, _, 79, _,    77, _, 81, _,  84, _, _, _
        ],
        counter: [
          _,  _, 69, _, 72, _, 69, _,     _,  _, 69, _, 70, _, 67, _,
          _,  _, 74, _, 70, _, 74, _,     _,  _, 72, _, 67, _, 72, _,
          _,  _, 72, _, 74, _, 72, _,     _,  _, 70, _, 69, _, 72, _,
          _,  _, 70, _, 72, _, 70, _,     69, _, 72, _, 77, _, _, _,
          74, _, 77, _, 81, _, 77, _,     70, _, 74, _, 77, _, 74, _,
          72, _, 76, _, 79, _, 76, _,     69, _, 72, _, 77, _, 72, _,
          70, _, 74, _, 77, _, 74, _,     69, _, 72, _, 77, _, 74, _,
          70, _, 74, _, 72, _, 76, _,     69, _, 72, _, 77, _, _, _
        ],
        bass: [
          53, _, 60, _, 53, _, 60, _,     57, _, 64, _, 55, _, 62, _,
          58, _, 65, _, 58, _, 65, _,     60, _, 67, _, 60, 58, 57, 55,
          53, _, 60, _, 57, _, 64, _,     58, _, 65, _, 53, _, 60, _,
          55, _, 62, _, 60, _, 64, _,     53, _, 60, _, 53, _, 55, 57,
          50, _, 57, _, 50, _, 57, _,     58, _, 65, _, 58, _, 65, _,
          60, _, 67, _, 60, _, 67, _,     53, _, 60, _, 57, _, 64, _,
          55, _, 62, _, 55, _, 62, _,     53, _, 60, _, 50, _, 57, _,
          55, _, 62, _, 60, _, 67, _,     53, _, 60, _, 53, _, _, _
        ],
        chords: [
          [65, 69, 72], _, [65, 69, 72], _, _, _, _, _,
          [64, 69, 72], _, _, _, [62, 67, 70], _, _, _,
          [65, 70, 74], _, [65, 70, 74], _, _, _, _, _,
          [64, 67, 72], _, _, _, [64, 67, 72], _, _, _,
          [65, 69, 72], _, _, _, [64, 69, 72], _, _, _,
          [65, 70, 74], _, _, _, [65, 69, 72], _, _, _,
          [62, 67, 70], _, _, _, [64, 67, 72], _, _, _,
          [65, 69, 72], _, _, _, [65, 69, 72], _, _, _,
          [62, 65, 69], _, _, _, [62, 65, 69], _, _, _,
          [65, 70, 74], _, _, _, [65, 70, 74], _, _, _,
          [64, 67, 72], _, _, _, [64, 67, 72], _, _, _,
          [65, 69, 72], _, _, _, [64, 69, 72], _, _, _,
          [62, 67, 70], _, _, _, [62, 67, 70], _, _, _,
          [65, 69, 72], _, _, _, [62, 65, 69], _, _, _,
          [62, 67, 70], _, _, _, [64, 67, 72], _, _, _,
          [65, 69, 72], _, _, _, _, _, _, _
        ]
      },

      // 6. CATCH THE PURINS! : Prairie kawaii & sautillante (C Majeur, 126 BPM — Flûte + Carillon + Pont B joyeux !)
      ducklings: {
        bpm: 126,
        stepBeats: 0.5,
        leadInst: 'flute',
        leadCut: 2900,
        bassWave: 'sine',
        chordWave: 'sine',
        arpInst: 'musicbox',
        perc: 'soft',
        lead: [
          // Section A : Sautillements de Pompompurins
          76, _, 79, _, 84, _, 79, 76,   77, _, 81, _, 79, _, _, _,
          74, _, 77, _, 83, _, 79, 74,   76, _, 79, _, 72, _, _, _,
          76, 79, 84, _, 83, _, 81, 79,  77, 81, 84, _, 81, _, 77, _,
          79, _, 83, _, 81, _, 79, 74,   72, _, 76, _, 72, _, _, _,
          // Section B : Danse dans la ferme (F -> G -> Em -> Am -> Dm -> G7 -> C!)
          81, _, 84, 81, _, 77, 81, _,   83, _, 86, 83, _, 79, 83, _,
          84, _, 88, 84, _, 79, 76, _,   81, _, 84, 81, _, 76, _, _,
          77, 79, 81, 84, _, 81, 77, _,  79, 81, 83, 86, _, 83, 79, _,
          84, _, 86, _,  88, _, 84, _,   84, _, _,  _,  _, _, _, _
        ],
        counter: [
          _, _, 72, _, 76, _, 72, _,     _, _, 72, _, 76, _, 72, _,
          _, _, 71, _, 74, _, 71, _,     _, _, 72, _, 76, _, 72, _,
          _, _, 76, _, 79, _, 76, _,     _, _, 77, _, 81, _, 77, _,
          _, _, 74, _, 79, _, 74, _,     76, _, 72, _, 76, _, _, _,
          77, _, 81, _, 77, _, 72, _,    79, _, 83, _, 79, _, 74, _,
          76, _, 79, _, 76, _, 71, _,    72, _, 76, _, 72, _, 69, _,
          74, _, 77, _, 74, _, 69, _,    74, _, 79, _, 74, _, 71, _,
          76, _, 79, _, 84, _, 79, _,    76, _, 72, _, _, _, _, _
        ],
        bass: [
          48, _, 55, _, 48, _, 55, _,    53, _, 60, _, 48, _, 55, _,
          50, _, 55, _, 55, _, 59, _,    48, _, 55, _, 48, _, 55, _,
          48, _, 55, _, 57, _, 64, _,    53, _, 60, _, 53, _, 60, _,
          55, _, 62, _, 55, _, 59, _,    48, _, 55, _, 48, _, 52, _,
          53, _, 60, _, 53, _, 60, _,    55, _, 62, _, 55, _, 62, _,
          52, _, 59, _, 52, _, 59, _,    57, _, 64, _, 57, _, 64, _,
          50, _, 57, _, 50, _, 57, _,    55, _, 62, _, 55, _, 59, _,
          48, _, 55, _, 52, _, 55, _,    48, _, 55, _, 48, _, _, _
        ],
        chords: [
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [60, 65, 69], _, _, _, [60, 64, 67], _, _, _,
          [62, 65, 67], _, _, _, [59, 62, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 69], _, _, _,
          [60, 65, 69], _, _, _, [60, 65, 69], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [60, 65, 69], _, _, _, [60, 65, 69], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [59, 64, 67], _, _, _, [59, 64, 67], _, _, _,
          [60, 64, 69], _, _, _, [60, 64, 69], _, _, _,
          [62, 65, 69], _, _, _, [62, 65, 69], _, _, _,
          [59, 62, 67], _, _, _, [59, 62, 67], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [60, 64, 67], _, _, _, _, _, _, _
        ]
      },

      // 7. LEGEND OF MOO : Duel épique Zelda (D Mineur -> F Majeur -> Climax dramatique A7, 144 BPM !)
      fox: {
        bpm: 144,
        stepBeats: 0.5,
        leadInst: 'heroic',
        leadCut: 2200,
        bassWave: 'triangle',
        chordWave: 'triangle',
        arpInst: 'harp',
        perc: 'boss',
        lead: [
          // Section A : Thème héroïque du Temple
          74, _, 69, _, 74, _, 76, 77,   79, _, 77, _, 76, _, 72, _,
          74, _, 69, _, 74, 76, 77, 81,  79, _, _,  _, 76, _, _,  _,
          81, _, 79, 77, 76, _, 74, 76,  77, _, 74, _, 72, _, 69, _,
          70, _, 74, 77, 76, _, 73, 76,  74, _, 81, _, 74, _, _,  _,
          // Section B : Climax du Boss Renard (Bb -> C -> Dm -> F -> Gm -> A7 -> Dm!)
          82, _, 81, 77, _, 74, 77, 82,  84, _, 82, 79, _, 76, 79, 84,
          86, _, 84, 81, _, 77, 81, 86,  84, _, 81, 77, _, 72, _,  _,
          79, 82, 86, _, 84, 82, 81, 79, 81, _, 79, 76, _, 73, 76, 81,
          86, _, 81, _,  85, _, 81, _,   86, _, _,  _,  _, _, _,  _
        ],
        counter: [
          62, 65, 69, 65, 62, 65, 69, 65,  60, 64, 67, 64, 60, 64, 67, 64,
          58, 62, 65, 62, 58, 62, 65, 62,  57, 61, 64, 61, 57, 61, 64, 69,
          65, 69, 72, 69, 60, 64, 67, 64,  62, 65, 69, 65, 60, 64, 67, 64,
          58, 62, 65, 62, 57, 61, 64, 61,  62, 65, 69, 74, 69, 65, 62, _,
          65, 70, 74, 70, 65, 70, 74, 70,  67, 72, 76, 72, 67, 72, 76, 72,
          69, 74, 77, 74, 69, 74, 77, 74,  65, 69, 72, 69, 65, 69, 72, 69,
          67, 70, 74, 70, 67, 70, 74, 70,  64, 69, 73, 69, 64, 69, 73, 76,
          69, 74, 77, 74, 69, 73, 76, 73,  74, _, 69, _, 62, _, _, _
        ],
        bass: [
          50, 50, 57, _, 50, 50, 57, _,   48, 48, 55, _, 48, 48, 55, _,
          46, 46, 53, _, 46, 46, 53, _,   45, 45, 52, _, 45, 48, 52, 55,
          53, 53, 60, _, 48, 48, 55, _,   50, 50, 57, _, 48, 48, 55, _,
          46, 46, 53, _, 45, 45, 52, _,   50, 50, 57, _, 50, 52, 53, 55,
          46, 46, 53, 58, 46, 46, 53, 58, 48, 48, 55, 60, 48, 48, 55, 60,
          50, 50, 57, 62, 50, 50, 57, 62, 53, 53, 60, 65, 53, 53, 60, 53,
          55, 55, 62, 58, 55, 55, 62, 58, 57, 57, 61, 64, 57, 55, 53, 52,
          50, 50, 57, 62, 45, 45, 52, 57, 50, 50, 57, _, 50, _, _, _
        ],
        chords: [
          [62, 65, 69], _, _, _, [62, 65, 69], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [58, 62, 65], _, _, _, [58, 62, 65], _, _, _,
          [57, 61, 64], _, _, _, [57, 61, 64], _, _, _,
          [60, 65, 69], _, _, _, [60, 64, 67], _, _, _,
          [62, 65, 69], _, _, _, [60, 64, 67], _, _, _,
          [58, 62, 65], _, _, _, [57, 61, 64], _, _, _,
          [62, 65, 69], _, _, _, [62, 65, 69], _, _, _,
          [58, 62, 65], _, _, _, [58, 62, 65], _, _, _,
          [60, 64, 67], _, _, _, [60, 64, 67], _, _, _,
          [62, 65, 69], _, _, _, [62, 65, 69], _, _, _,
          [60, 65, 69], _, _, _, [60, 65, 69], _, _, _,
          [58, 62, 67], _, _, _, [58, 62, 67], _, _, _,
          [57, 61, 64], _, _, _, [57, 61, 64], _, _, _,
          [62, 65, 69], _, _, _, [57, 61, 64], _, _, _,
          [62, 65, 69], _, _, _, _, _, _, _
        ]
      }
    };
  }

  /** Initialise ou réveille le contexte Web Audio après un geste utilisateur. */
  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.musicVolume;
      this.masterGain.connect(this.ctx.destination);

      // Bus d'écho/réverbération douce (donne de la profondeur et de la chaleur à toutes les musiques !)
      this.echoIn = this.ctx.createGain();
      this.echoIn.gain.value = 0.24;
      const delay = this.ctx.createDelay(0.6);
      delay.delayTime.value = 0.23;
      const echoFb = this.ctx.createGain();
      echoFb.gain.value = 0.22;
      const echoFilt = this.ctx.createBiquadFilter();
      echoFilt.type = 'lowpass';
      echoFilt.frequency.value = 1850;
      this.echoIn.connect(delay);
      delay.connect(echoFilt);
      echoFilt.connect(echoFb);
      echoFb.connect(delay);
      echoFilt.connect(this.masterGain);

      // Tampon de bruit blanc court pour charleston / caisse claire rétro douce
      const len = Math.floor(this.ctx.sampleRate * 0.08);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Indique si le moteur Web Audio est actif et audible (non bloqué par l'autoplay du navigateur). */
  isAudioUnlocked() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  /** Retire les écouteurs de déblocage une fois l'AudioContext actif (évite tout accroc au clavier/souris). */
  detachUnlockListeners() {
    if (typeof window === 'undefined' || !this._unlockHandler) return;
    window.removeEventListener('pointerdown', this._unlockHandler);
    window.removeEventListener('click', this._unlockHandler);
    window.removeEventListener('touchstart', this._unlockHandler);
    window.removeEventListener('keydown', this._unlockHandler);
  }

  unlockAudio() {
    // Si l'AudioContext tourne déjà et que la musique joue, ne JAMAIS perturber le scheduler !
    if (this.ctx && this.ctx.state === 'running' && (this._timer || this.currentMusic)) {
      this.detachUnlockListeners();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const onRunning = () => {
      this.detachUnlockListeners();
      if (this.muted) return;
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
        this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterGain.gain.value), ctx.currentTime);
        this.masterGain.gain.linearRampToValueAtTime(this.musicVolume, ctx.currentTime + 0.2);
      }
      if (this._timer && this._activeSong) {
        this._nextNoteTime = ctx.currentTime + 0.04;
      } else if (this.currentMusicKey && !this.currentMusic) {
        this.startSynthLoop(this.currentMusicKey);
      }
      if (this.currentMusic && this.currentMusic.paused) {
        this.currentMusic.play().catch(() => {});
      }
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(onRunning).catch(() => {});
    } else {
      onRunning();
    }
  }

  /** Joue un instrument expressif (boîte à musique, flûte vibrato, chiptune chorus, harpe, cuivre héroïque). */
  scheduleInstrument(midi, time, dur, inst, vol, cutoff = 2400) {
    if (!this.ctx || !this.masterGain || midi == null) return;
    const freq = SoundManager.midiToFreq(midi);

    if (inst === 'musicbox') {
      // Fondamentale cristalline + harmonique 2x clochette + envoi écho doux
      this.scheduleTone(midi, time, dur * 1.15, 'sine', vol * 0.95, cutoff, true);
      this.scheduleTone(midi + 12, time, dur * 0.55, 'sine', vol * 0.28, 4200, true);
      return;
    }
    if (inst === 'harp') {
      this.scheduleTone(midi, time, dur * 0.95, 'triangle', vol * 0.85, 2400, true);
      return;
    }
    if (inst === 'flute') {
      // Flûte douce avec léger vibrato naturel (LFO 5.4 Hz)
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.4, time);
      lfoGain.gain.setValueAtTime(freq * 0.006, time);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, time);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(vol, time + 0.028);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.65), time + dur * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      if (this.echoIn) gain.connect(this.echoIn);
      osc.start(time); lfo.start(time);
      osc.stop(time + dur + 0.02); lfo.stop(time + dur + 0.02);
      return;
    }
    if (inst === 'chip' || inst === 'heroic') {
      // Double oscillateur légèrement désaccordé (chaleur SNES/GBA) + couche triangle
      const detuneCents = inst === 'heroic' ? 8 : 5;
      const wave = inst === 'heroic' ? 'sawtooth' : 'square';
      this.scheduleTone(midi, time, dur, wave, vol * 0.55, cutoff, true, -detuneCents);
      this.scheduleTone(midi, time, dur, 'triangle', vol * 0.55, cutoff + 500, false, detuneCents);
      return;
    }
    this.scheduleTone(midi, time, dur, 'triangle', vol, cutoff, true);
  }

  /** Joue une note synthétisée chaude (avec filtre passe-bas + enveloppe ADSR douce + écho optionnel). */
  scheduleTone(midi, time, dur, wave, vol, cutoff = 2200, sendEcho = false, detune = 0) {
    if (!this.ctx || !this.masterGain || midi == null) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(SoundManager.midiToFreq(midi), time);
    if (detune) osc.detune.setValueAtTime(detune, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 0.75;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.55), time + dur * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (sendEcho && this.echoIn) gain.connect(this.echoIn);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  /** Percussion douce (charleston / petite caisse rétro) pour donner du rythme sans agresser. */
  schedulePerc(kind, time, vol = 0.06) {
    if (!this.ctx || !this.masterGain || !this.noiseBuf) return;
    if (kind === 'kick') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
      gain.gain.setValueAtTime(vol * 2.2, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.11);
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = kind === 'snare' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind === 'snare' ? 1800 : 5200;
    const gain = this.ctx.createGain();
    const dur = kind === 'snare' ? 0.07 : 0.035;
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  /** Planifie les notes d'un pas de la partition active (Mélodie + Contre-mélodie/Arpèges + Basse + Accords + Percussions). */
  scheduleStep(song, idx, time, stepSec) {
    const len = song.lead.length;
    const i = idx % len;

    // 1. Mélodie principale expressive
    const mNote = song.lead[i];
    if (mNote != null) {
      let hold = 1;
      if (song.lead[(i + 1) % len] == null) hold = 1.7;
      const inst = song.leadInst || (song.leadWave === 'square' ? 'chip' : 'flute');
      const vol = (inst === 'chip' || inst === 'heroic') ? 0.17 : 0.23;
      this.scheduleInstrument(mNote, time, stepSec * hold, inst, vol, song.leadCut || 2400);
    }

    // 2. Contre-mélodie / Arpèges scintillants (donne relief et mouvement !)
    if (song.counter) {
      const cNote = song.counter[i % song.counter.length];
      if (cNote != null) {
        this.scheduleInstrument(cNote, time, stepSec * 1.1, song.arpInst || 'harp', 0.11, 2400);
      }
    }

    // 3. Basse rebondissante
    const bNote = song.bass[i % song.bass.length];
    if (bNote != null) {
      this.scheduleTone(bNote, time, stepSec * 1.15, song.bassWave || 'triangle', 0.20, 920);
    }

    // 4. Accords doux en arrière-plan
    const chord = song.chords && song.chords[i % song.chords.length];
    if (Array.isArray(chord)) {
      for (let c = 0; c < chord.length; c++) {
        this.scheduleTone(chord[c], time, stepSec * 3.2, song.chordWave || 'sine', 0.055, 1500);
      }
    }

    // 5. Percussions légères & fills de fin de phrase
    const isFill = (i % 32 >= 28);
    if (song.perc === 'soft') {
      if (i % 8 === 0) this.schedulePerc('kick', time, 0.045);
      else if (i % 8 === 4) this.schedulePerc('snare', time, 0.022);
      else if (i % 2 === 1) this.schedulePerc('hat', time, 0.02);
    } else if (song.perc === 'race' || song.perc === 'chip') {
      if (i % 4 === 0) this.schedulePerc('kick', time, 0.07);
      else if (i % 4 === 2 || (isFill && i % 2 === 1)) this.schedulePerc('snare', time, 0.055);
      else this.schedulePerc('hat', time, 0.026);
    } else if (song.perc === 'boss') {
      if (i % 8 === 0 || i % 8 === 3 || (isFill && i % 2 === 0)) this.schedulePerc('kick', time, 0.085);
      if (i % 8 === 4 || (isFill && i % 2 === 1)) this.schedulePerc('snare', time, 0.068);
      if (i % 2 === 1) this.schedulePerc('hat', time, 0.026);
    }
  }

  startSynthLoop(sceneKey) {
    const song = this.songs[sceneKey] || this.songs.hub;
    if (!song) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopSynthLoop();
    this._activeSong = song;
    this._stepIdx = 0;
    this._nextNoteTime = ctx.currentTime + 0.06;

    // Fondu d'entrée doux
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(this.musicVolume, ctx.currentTime + 0.35);
    }

    const stepSec = (60 / song.bpm) * (song.stepBeats || 0.5);
    this._timer = setInterval(() => {
      if (!this.ctx || !this._activeSong || this.muted) return;
      if (this.ctx.state !== 'running') {
        this.ctx.resume().catch(() => {});
        return;
      }
      if (this._nextNoteTime < this.ctx.currentTime - 0.15) {
        this._nextNoteTime = this.ctx.currentTime + 0.03;
      }
      const horizon = this.ctx.currentTime + 0.14;
      while (this._nextNoteTime < horizon) {
        this.scheduleStep(this._activeSong, this._stepIdx, this._nextNoteTime, stepSec);
        this._nextNoteTime += stepSec;
        this._stepIdx++;
      }
    }, 55);

    // Tenter de démarrer immédiatement si le navigateur autorise l'autoplay (ex: localhost)
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (!this.muted && this.masterGain && this._activeSong) {
          this._nextNoteTime = ctx.currentTime + 0.04;
          this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
          this.masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
          this.masterGain.gain.linearRampToValueAtTime(this.musicVolume, ctx.currentTime + 0.3);
        }
      }).catch(() => {});
    }
  }

  stopSynthLoop() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this._activeSong = null;
  }

  /** Carillon doux Web Audio (remplace les vieux .wav criards de démarrage et compte à rebours). */
  playSoftChime(name, volumeScale = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    const now = ctx.currentTime + 0.01;
    const v = Math.min(0.22, Math.max(0.05, 0.14 * volumeScale));
    const patterns = {
      jingle_derby:     [62, 66, 69, 74],
      jingle_snake:     [65, 69, 72, 77],
      jingle_ducklings: [60, 64, 67, 72],
      jingle_fox:       [62, 65, 69, 74],
      countdown_tick:   [67]
    };
    const notes = patterns[name] || [64, 67, 72];
    const step = name === 'countdown_tick' ? 0.08 : 0.075;
    notes.forEach((midi, idx) => {
      const t = now + idx * step;
      this.scheduleTone(midi, t, name === 'countdown_tick' ? 0.09 : 0.24, 'sine', v, 1400, true);
    });
  }

  /** Joue un effet sonore court depuis audio/<name>.wav (ou carillon doux pour les jingles/bips). */
  playSfx(name, volumeScale = 1.0) {
    if (this.muted) return;
    if (name === 'countdown_tick' || name.startsWith('jingle_')) {
      this.playSoftChime(name, volumeScale);
      return;
    }
    try {
      const path = this.assetBase + 'audio/' + name + '.wav';
      const audio = new Audio(path);
      audio.volume = Math.min(0.45, Math.max(0, this.sfxVolume * volumeScale));
      audio.play().catch(() => {});
    } catch (e) {
      // Ignorer silencieusement si l'autoplay n'est pas encore débloqué
    }
  }

  /**
   * Lance la musique d'ambiance d'une scène (title, hub, derby, snake, ducklings, fox).
   * Utilise un fichier audio si défini dans musicTracks, sinon le synthétiseur Web Audio intégré.
   */
  playMusic(sceneKey) {
    if (this.currentMusicKey === sceneKey && (this._timer || this.currentMusic)) return;
    this.stopMusic();
    this.currentMusicKey = sceneKey;
    if (this.muted) return;

    const trackPath = this.musicTracks[sceneKey];
    if (trackPath) {
      try {
        const audio = new Audio(trackPath);
        audio.loop = true;
        audio.volume = this.musicVolume;
        audio.play().catch(() => {});
        this.currentMusic = audio;
      } catch (e) {}
      return;
    }

    this.startSynthLoop(sceneKey);
  }

  stopMusic() {
    this.stopSynthLoop();
    if (this.currentMusic) {
      this.currentMusic.pause();
      this.currentMusic.currentTime = 0;
      this.currentMusic = null;
    }
    this.currentMusicKey = null;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume, this.ctx.currentTime, 0.04);
    }
    if (this.muted) {
      if (this.currentMusic) this.currentMusic.pause();
    } else {
      if (this.currentMusic) {
        this.currentMusic.play().catch(() => {});
      } else if (this.currentMusicKey && !this._timer) {
        this.startSynthLoop(this.currentMusicKey);
      } else if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    return this.muted;
  }
}
