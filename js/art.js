// Arte de mapa/UI (Tobi, lote 3). Todo opcional: si falta un PNG se usa el dibujo procedural.
const ART = { imgs: {}, loaded: 0, version: 0, mapVersion: 0 };
const ART_FILES = {
  title: 'assets/ui/title-bannerfall.png',
  panel: 'assets/ui/menu-panel.png',
  panelHollow: 'assets/ui/menu-panel-hollow.png',
  barFrame: 'assets/ui/territory-bar-frame.png',
  barFill1: 'assets/ui/territory-bar-fill-p1.png',
  barFill2: 'assets/ui/territory-bar-fill-p2.png',
  'map:plains': 'assets/map/bg-plains.png',
  'map:hills': 'assets/map/bg-hills.png',
  'map:ruins': 'assets/map/bg-ruins.png',
  'map:eclipse': 'assets/map/bg-eclipse.png', // v3 (opcional): si falta → ruins teñido (MAPS.eclipse.fallback)
};
// estandarte por raza (assets/ui/banners/<id>.png); si falta, banderín procedural con los colores de la raza
for (const r of ALL_RACES.map(r => r.id)) ART_FILES['banner:' + r] = `assets/ui/banners/${r}.png`;
for (const i of ['gold', 'health', 'armor', 'attack', 'range', 'target', 'pause', 'play', 'settings', 'close', 'back', 'vs', 'crown', 'timer', 'mana', 'speed'])
  ART_FILES['icon:' + i] = `assets/ui/icons/${i}.png`;
for (const d of ['boulder', 'broken-banner', 'fence', 'hedge', 'puddle', 'rocks', 'ruin-column', 'stump-mushrooms', 'tree-oak', 'tree-pine'])
  ART_FILES['decor:' + d] = `assets/map/decor/${d}.png`;
// FX v3 (Deidara): proyectiles / impactos / pavor
for (const k of ['stone', 'calx', 'mire', 'wail']) {
  ART_FILES['fx:proj:' + k] = `assets/fx/proj/${k}.png`;
  for (let i = 1; i <= 3; i++) ART_FILES[`fx:hit:${k}:${i}`] = `assets/fx/impact/${k}_0${i}.png`;
}
ART_FILES['fx:dread:veil'] = 'assets/fx/dread/veil_1280.png';
for (let i = 1; i <= 4; i++) ART_FILES[`fx:dread:pulse:${i}`] = `assets/fx/dread/pulse_0${i}.png`;

// pista de la barra de territorio (territory-bar.json; embebido porque file:// no deja leer JSON)
const BAR_TRACK = { w: 760, h: 103, x: 70, y: 34, tw: 621, th: 41 };

function loadArt() {
  if (typeof SPRITE_FORCE_OFF !== 'undefined' && SPRITE_FORCE_OFF) return;
  for (const [k, src] of Object.entries(ART_FILES)) {
    const img = new Image();
    const isMap = k.startsWith('map:') || k.startsWith('decor:');
    img.onload = () => {
      ART.imgs[k] = img; ART.loaded++; ART.version++;
      if (isMap) ART.mapVersion++;
    };
    img.onerror = () => { ART.version++; if (isMap) ART.mapVersion++; };
    img.src = src;
  }
}
function art(k) { return ART.imgs[k] || null; }
// dibuja una imagen ajustada a una caja con los pies (borde inferior centrado) en x,y
function drawFit(ctx, img, x, y, bw, bh, alpha = 1) {
  const k = Math.min(bw / img.width, bh / img.height), w = img.width * k, h = img.height * k;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(img, x - w / 2, y - h, w, h);
  if (alpha !== 1) ctx.globalAlpha = 1;
  return { w, h };
}
// icono 64px centrado en x,y; devuelve true si se dibujó
function drawIcon(ctx, name, x, y, size) {
  const img = art('icon:' + name); if (!img) return false;
  ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return true;
}

// ---- AUDIO v3.3 (mute + master volume + SFX Deidara + combat-gate + MUSIC API) ----
// Persistencia: bannerfall.audio.mute / bannerfall.audio.vol
// SFX.play sigue siendo la API; SFX === AUDIO.
const AUDIO = {
  MUTE_KEY: 'bannerfall.audio.mute',
  VOL_KEY: 'bannerfall.audio.vol',
  muted: false,
  master: 0.75,
  _volBeforeMute: 0.75,
  unlocked: false,
  buf: {},
  last: {},
  musicEl: null,
  musicId: null,
  load() {
    try {
      this.muted = localStorage.getItem(this.MUTE_KEY) === '1';
      const v = parseFloat(localStorage.getItem(this.VOL_KEY));
      if (!Number.isNaN(v)) this.master = Math.max(0, Math.min(1, v));
      this._volBeforeMute = this.master > 0.001 ? this.master : 0.75;
    } catch (e) {}
    const ids = [
      'proj_stone', 'proj_calx', 'proj_mire', 'proj_wail',
      'impact_stone', 'impact_calx', 'impact_mire', 'impact_wail',
      'hit_melee', 'hit_slash', 'hit_blunt', 'hit_magic',
      'dread_pulse', 'dread_break',
    ];
    for (const id of ids) this._loadOne(id, false);
    // preferencia Deidara v3-fx-hits3: impact_*_v3 > _v2 > base; hit_*_v3 > hit_*
    for (const k of ['stone', 'calx', 'mire', 'wail']) {
      this._loadOne('impact_' + k + '_v2', true, 'impact_' + k, false, 2);
      this._loadOne('impact_' + k + '_v3', true, 'impact_' + k, false, 3);
    }
    for (const k of ['melee', 'slash', 'blunt', 'magic'])
      this._loadOne('hit_' + k + '_v3', true, 'hit_' + k, false, 3);
    // música opcional (v3.3) — ver _loadMusic / MUSIC API abajo. No-op si no hay ficheros.
    this._loadMusic('music_menu');
    this._loadMusic('music_battle'); // legado 1 pista (fallback si no hay _01..N)
    this._probeBattle(1);
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this._applyMusic();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  },
  _loadOne(id, optional, aliasTo, loop, rank) {
    try {
      const a = new Audio();
      a.preload = 'none'; // no decode storm al boot; load() en cola
      if (loop) a.loop = true;
      const prefRank = rank || (aliasTo ? 1 : 0);
      a.onerror = () => {
        if (this.buf[id] === a) delete this.buf[id];
        if (aliasTo && this.buf[aliasTo] === a) delete this.buf[aliasTo];
      };
      a.onloadeddata = () => {
        this.buf[id] = a;
        if (aliasTo) {
          this._prefRank = this._prefRank || {};
          if ((this._prefRank[aliasTo] || 0) > prefRank) return; // ya hay preferido mayor (p.ej. v3 > v2)
          this._prefRank[aliasTo] = prefRank;
          this._pref = this._pref || {};
          this._pref[aliasTo] = id;
          this.buf[aliasTo] = a;
          return;
        }
        // base: no pisar si un preferido (v2/v3) ya ganó
        if (this._pref && this._pref[id]) return;
        if (this._prefRank && (this._prefRank[id] || 0) > 0) return;
        this.buf[id] = a;
      };
      a.src = 'assets/sfx/' + id + '.ogg';
      const kick = () => { try { a.load(); } catch (e) {} };
      if (!this._aq) this._aq = Promise.resolve();
      this._aq = this._aq.then(() => new Promise(r => setTimeout(() => { kick(); r(); }, optional ? 40 : 12)));
    } catch (e) {}
  },

  gain() { return this.muted ? 0 : this.master; },
  setMute(m) {
    if (m && !this.muted && this.master > 0.001) this._volBeforeMute = this.master;
    this.muted = !!m;
    try { localStorage.setItem(this.MUTE_KEY, this.muted ? '1' : '0'); } catch (e) {}
    if (!this.muted && this.master <= 0.001) {
      this.master = this._volBeforeMute || 0.75;
      try { localStorage.setItem(this.VOL_KEY, String(this.master)); } catch (e) {}
    }
    this._applyMusic();
  },
  toggleMute() { this.setMute(!this.muted); return this.muted; },
  setMaster(v) {
    this.master = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
    try { localStorage.setItem(this.VOL_KEY, String(this.master)); } catch (e) {}
    if (this.master > 0.001) {
      this._volBeforeMute = this.master;
      if (this.muted) this.muted = false;
      try { localStorage.setItem(this.MUTE_KEY, '0'); } catch (e) {}
    } else {
      this.muted = true;
      try { localStorage.setItem(this.MUTE_KEY, '1'); } catch (e) {}
    }
    this._applyMusic();
  },
  nudgeMaster(d) { this.setMaster(this.master + d); },
  // v3.3: SFX de combate (hit_/impact_/proj_/dread_) SOLO en combate real (state 'play').
  // La demo IA-vs-IA de fondo de menú/hub/shop/select NO debe sonar nunca.
  combat: false,
  setCombat(on) { this.combat = !!on; },
  isCombatSfx(id) { return /^(hit_|impact_|proj_|dread_)/.test(id); },
  play(id, vol = 0.55) {
    if (!this.unlocked) return;
    if (this.isCombatSfx(id) && !this.combat) return;
    if (id.startsWith('hit_') || id.startsWith('impact_')) this._duck();
    const g = this.gain(); if (g <= 0.001) return;
    const now = performance.now(), last = this.last[id] || 0;
    if (now - last < 50) return;
    this.last[id] = now;
    const src = this.buf[id]; if (!src || !src.src) return;
    try {
      const a = src.cloneNode();
      a.volume = Math.min(1, Math.max(0, vol * g));
      a.play().catch(() => {});
    } catch (e) {}
  },
  // ---- MUSIC API v3.3 (Dudu vía Kaguya) ----
  // Menú/hub/shop/select/controls/cdone: SOLO music_menu (nunca battle, nunca hit/impact).
  // Combate: music_battle_01..N rotando (inicio de pelea / cada BATTLE_ROTATE_SEC / cambio de nodo),
  //   a volumen más bajo (BATTLE_VOL) + ducking breve bajo hits/impacts.
  // Ficheros: assets/music/<id>.ogg o assets/sfx/<id>.ogg (cualquiera). Si faltan → no-op silencioso.
  // Deidara v3-fx-hits3-music1 (assets/sfx/): music_menu + music_battle_01..03 (rotación) + music_battle (= _01, fallback legado).
  MUSIC_DIRS: ['assets/music/', 'assets/sfx/'],
  MENU_VOL: 0.40,        // × master
  BATTLE_VOL: 0.25,      // × master — más floja que menú, deja sitio a los hits (v3.3 audio wire: 0.22→0.25; Deidara sugiere 0.22–0.28, pistas peak~0.32)
  DUCK_K: 0.55,          // factor extra bajo hit/impact
  DUCK_MS: 260,
  BATTLE_MAX: 12,
  BATTLE_ROTATE_SEC: 150, // cada X s de combate cambia de pista (si hay ≥2)
  battleList: [],        // ids cargados OK, orden numérico
  battleIdx: -1,
  musicMode: null,       // 'menu' | 'battle' | null
  _battleT: 0,
  _duckUntil: 0,
  _loadMusic(id, onOk, onFail, di = 0) {
    if (di >= this.MUSIC_DIRS.length) { if (onFail) onFail(); return; }
    try {
      const a = new Audio();
      a.preload = 'none'; a.loop = true;
      let done = false;
      a.onerror = () => { if (done) return; done = true; if (this.buf[id] === a) delete this.buf[id]; this._loadMusic(id, onOk, onFail, di + 1); };
      a.onloadeddata = () => { if (done) return; done = true; this.buf[id] = a; if (onOk) onOk(); if (this.musicMode) this._refreshMusic(); };
      a.src = this.MUSIC_DIRS[di] + id + '.ogg';
      const kick = () => { try { a.load(); } catch (e) {} };
      if (!this._aq) this._aq = Promise.resolve();
      this._aq = this._aq.then(() => new Promise(r => setTimeout(() => { kick(); r(); }, 40)));
    } catch (e) { if (onFail) onFail(); }
  },
  // sondeo secuencial music_battle_01, _02… hasta el primer hueco (sin tormenta de 404)
  _probeBattle(n) {
    if (n > this.BATTLE_MAX) return;
    const id = 'music_battle_' + String(n).padStart(2, '0');
    this._loadMusic(id, () => {
      if (!this.battleList.includes(id)) this.battleList.push(id);
      this.battleList.sort();
      this._probeBattle(n + 1);
    }, null);
  },
  _battleIds() {
    if (this.battleList.length) return this.battleList;
    return this.buf.music_battle ? ['music_battle'] : [];
  },
  playMenuMusic() {
    this.musicMode = 'menu'; this._battleT = 0;
    this.playMusic('music_menu');
  },
  // advance=true → siguiente pista (inicio de pelea / cambio de nodo / restart)
  playBattleMusic(advance = false) {
    this.musicMode = 'battle';
    if (this._pendingAdvance) { this._pendingAdvance = false; advance = true; }
    const ids = this._battleIds();
    if (!ids.length) { this.stopMusic(true); return; }
    if (advance || this.battleIdx < 0) { this.battleIdx = (this.battleIdx + 1) % ids.length; this._battleT = 0; }
    this.playMusic(ids[this.battleIdx % ids.length]);
  },
  // llamar al empezar pelea (antes o después de cambiar a 'play'); si ya suena battle, cambia al vuelo
  nextBattleTrack() {
    if (this.musicMode === 'battle') this.playBattleMusic(true);
    else { this._pendingAdvance = true; }
  },
  // llamar 1×/frame con dt real (rotación por tiempo + fin de ducking)
  tick(dt) {
    if (this.musicMode === 'battle') {
      this._battleT += dt;
      if (this._battleT >= this.BATTLE_ROTATE_SEC && this._battleIds().length > 1) this.playBattleMusic(true);
    }
    if (this._duckUntil && performance.now() > this._duckUntil) { this._duckUntil = 0; this._applyMusic(); }
  },
  _refreshMusic() { // tras cargar una pista tarde, reengancha el modo actual
    if (this.musicMode === 'menu' && this.musicId !== 'music_menu') this.playMusic('music_menu');
    else if (this.musicMode === 'battle' && !this.musicId) this.playBattleMusic();
  },
  _duck() {
    if (this.musicMode !== 'battle' || !this.musicEl) return;
    const was = this._duckUntil;
    this._duckUntil = performance.now() + this.DUCK_MS;
    if (!was) this._applyMusic();
  },
  playMusic(id) {
    if (!this.buf[id]) { // aún no cargó / no existe
      if (this.musicId === id) return;
      this.stopMusic(true);
      this.musicId = null;
      return;
    }
    if (this.musicId === id && this.musicEl === this.buf[id]) return; // ya sonando — no re-play cada frame
    this.stopMusic(false);
    this.musicEl = this.buf[id]; this.musicId = id;
    this._applyMusic();
  },
  stopMusic(resetId = true) {
    if (this.musicEl) { try { this.musicEl.pause(); this.musicEl.currentTime = 0; } catch (e) {} }
    if (resetId) { this.musicEl = null; this.musicId = null; }
  },
  _musicVol() {
    const base = this.musicMode === 'battle' ? this.BATTLE_VOL : this.MENU_VOL;
    const duck = this.musicMode === 'battle' && this._duckUntil ? this.DUCK_K : 1;
    return Math.min(1, this.gain() * base * duck);
  },
  _applyMusic() {
    if (!this.musicEl) return;
    try {
      this.musicEl.volume = this._musicVol();
      if (!this.unlocked || this.gain() <= 0.001) {
        if (!this.musicEl.paused) this.musicEl.pause();
      } else if (this.musicEl.paused) {
        this.musicEl.play().catch(() => {});
      }
    } catch (e) {}
  },
  labelMute() { return this.muted || this.master <= 0.001 ? 'Silenciado' : 'Sonido ON'; },
  labelVol() { return Math.round(this.master * 100) + '%'; },
};
const SFX = AUDIO;
