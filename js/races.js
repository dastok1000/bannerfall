// Razas originales de Bannerfall (alta fantasía 100 % original: nombres, lore y arte propios).
// v3 LOCK (docs/v3-lock.md · Hidan; lore en docs/races-v3.md). Ids = carpetas assets/units/<id>/:
//   jugables (7): aelthir · kharum · valemark · brutekar · thraghul · ossari · ghorvak
//   boss (no jugable, no en RACES): veilbound → VEILBOUND / ALL_RACES[VEIL_IDX]
// Si falta un PNG se dibuja un marcador procedural con el estilo de la raza (y siempre con ?noart).
// units{}: nombre por rol (8 claves de UNIT_TYPES) + overrides de la única.
// mods: hp/speed/dmg/armor globales · rangedDmg/rangedRange (unidades con alcance) · chargeRate ·
//       roles: { <key>: { hp, speed, dmg, armor, cd, range } } multiplicadores por rol (armor suma)
const RACES = [
  {
    id: 'aelthir', name: 'Aelthir', title: 'Los Altos del Bosque Argénteo', capital: 'Bóveda de Sauceluz',
    blurb: ['Pueblo esbelto de bosques eternos.', 'Ágiles y letales a distancia;', 'su Tejedora siembra espinas lunares.'],
    main: '#7fd3a8', dark: '#1f4a3a', light: '#e2fff0', skin: '#f1dcc0', cloth: '#2f6b55', accent: '#c9e7ff',
    wall: ['#a9b8a0', '#74866c'], proj: 'moon',
    mods: { speed: 1.05, hp: 0.92, rangedDmg: 1.08, rangedRange: 1.08, roles: { mage: { dmg: 1.10 } } },
    modTxt: 'Velocidad +5 % · Distancia daño/alcance +8 % · Mago +10 % · Vida −8 %',
    units: {
      infantry: { name: 'Guardián de Hoja' },
      scout:    { name: 'Correhoja' },
      ranged:   { name: 'Arquera Lunar' },
      cavalry:  { name: 'Jinete de Saúco' },
      tank:     { name: 'Centinela de Corteza' },
      mage:     { name: 'Tejeluna' },
      siege:    { name: 'Balista de Vid' },
      unique:   { name: 'Tejedora de Espinas', range: 165, dmg: 9, rate: 1.05, hp: 72, speed: 58, cd: 10.1, push: 7,
                  trait: 'thorn', traitTxt: 'Espina lunar: −35 % vel. y 3 daño/s durante 2,5 s' },
    },
  },
  {
    id: 'kharum', name: 'Kharum', title: 'Los Clanes de la Forja Honda', capital: 'Hondaforja',
    blurb: ['Clanes barbados de las minas profundas.', 'Lentos, acorazados y tozudos;', 'su Rompeyunques aplasta en área.'],
    main: '#d8a25a', dark: '#4a2e16', light: '#ffe0a8', skin: '#e0b48c', cloth: '#6b4a2e', accent: '#b8c2cc',
    wall: ['#8a7d70', '#5e544a'], proj: 'bolt',
    mods: { hp: 1.06, speed: 0.90, roles: { tank: { armor: 1 }, siege: { armor: 1 } } },
    modTxt: 'Vida +6 % · Tanque/Asedio armadura +1 · Velocidad −10 %',
    units: {
      infantry: { name: 'Martillero del Clan' },
      scout:    { name: 'Tunelero' },
      ranged:   { name: 'Ballestero de Galería' },
      cavalry:  { name: 'Jabalí de Carga' },
      tank:     { name: 'Bastión Rúnico' },
      mage:     { name: 'Runero de Brasa' },
      siege:    { name: 'Cañón de Yunque' },
      unique:   { name: 'Rompeyunques', range: 0, dmg: 20, rate: 1.15, hp: 140, armor: 4, speed: 42, cd: 10.9, push: 8, r: 15,
                  trait: 'splash', traitTxt: 'Martillo sísmico: 50 % daño en área' },
    },
  },
  {
    id: 'valemark', name: 'Valemark', title: 'El Reino de los Estandartes', capital: 'Alta Marca',
    blurb: ['Reino de valles, castillos y jinetes.', 'Versátiles y disciplinados; su carga', 'se llena antes. El Jinete alza el ánimo.'],
    main: '#5b8de0', dark: '#1c2f5a', light: '#dce8ff', skin: '#f0c9a0', cloth: '#2c4a8a', accent: '#f2d36b',
    wall: ['#a6a09a', '#6f6a64'], proj: 'arrow',
    mods: { chargeRate: 1.20, hp: 1.10, dmg: 1.10, roles: { infantry: { hp: 1.05, dmg: 1.08 }, cavalry: { speed: 1.08 } } },
    modTxt: 'Vida/Daño +10 % · Infantería +5/+8 % · Caballería vel. +8 % · Carga +20 % · Estandarte +25 %',
    units: {
      infantry: { name: 'Lancero del Valle' },
      scout:    { name: 'Batidor de Marca' },
      ranged:   { name: 'Arquero de la Marca' },
      cavalry:  { name: 'Caballero Ligero' },
      tank:     { name: 'Caballero de Hierro' },
      mage:     { name: 'Capellán de Guerra' },
      siege:    { name: 'Trabuquete Real' },
      unique:   { name: 'Jinete del Estandarte', range: 0, dmg: 16, rate: 0.80, hp: 112, armor: 3, speed: 82, cd: 9.3, push: 8, r: 14, reach: 14,
                  trait: 'rally', rally: 0.25, traitTxt: 'Estandarte: aliados del carril +25 % daño' },
    },
  },
  {
    id: 'brutekar', name: 'Brutekar', title: 'Las Hordas de la Ceniza', capital: 'Fosa de Ceniza',
    blurb: ['Hordas colmilludas de los yermos', 'de ceniza. Infantería barata en masa;', 'su Señor entra en furia sangrienta.'],
    main: '#c0533a', dark: '#3a1610', light: '#ffb89a', skin: '#7f8a4a', cloth: '#4a2e22', accent: '#e8d0a0',
    wall: ['#5a4a40', '#3a2e26'], proj: 'bone',
    mods: { hp: 1.03, dmg: 1.07, roles: { infantry: { cd: 0.68, dmg: 1.12, hp: 1.10 }, scout: { cd: 0.75 } } },
    modTxt: 'Daño +7 % · Infantería: recarga −32 %, daño/vida +12/10 % · Explorador recarga −25 %',
    units: {
      infantry: { name: 'Rapiñador' },
      scout:    { name: 'Acechacolmillo' },
      ranged:   { name: 'Lanzahuesos' },
      cavalry:  { name: 'Jinete de Jabalí Negro' },
      tank:     { name: 'Triturador de Muros' },
      mage:     { name: 'Chamán de Ceniza' },
      siege:    { name: 'Torre de Chatarra' },
      unique:   { name: 'Señor de la Furia', range: 0, dmg: 15, rate: 0.85, hp: 118, armor: 2, speed: 66, cd: 10.1, push: 8, r: 14,
                  trait: 'frenzy', traitTxt: 'Furia: más rápido con menos vida · sangrado 3/s' },
    },
  },
  // ---- v3 ----
  {
    id: 'thraghul', name: 'Thraghul', title: 'Los Devorapeñas', capital: 'Fosa de Muelas',
    blurb: ['Ogros de piel pizarra que mastican roca.', 'Lentos, enormes y acorazados;', 'su Rey Garganta se cura al devorar.'],
    main: '#8a6b3a', dark: '#2a1c0c', light: '#e8d4a8', skin: '#7a7a6a', cloth: '#4a3a22', accent: '#c09040',
    wall: ['#7a6a58', '#4e4234'], proj: 'stone',
    mods: { hp: 1.18, dmg: 1.12, speed: 0.82, armor: 1, roles: { infantry: { cd: 1.15 }, siege: { dmg: 1.10 } } },
    modTxt: 'Vida +18 % · Daño +12 % · Armadura +1 · Velocidad −18 % · Infantería recarga +15 %',
    units: {
      infantry: { name: 'Muelero' },
      scout:    { name: 'Rapiña-roca' },
      ranged:   { name: 'Escupegrava' },
      cavalry:  { name: 'Jinete de Roca' },
      tank:     { name: 'Bastión Tripal' },
      mage:     { name: 'Cocedor de Magma' },
      siege:    { name: 'Catapulta-Muela' },
      // stats provisionales (Sasori) — Hidan retunea tras sims
      unique:   { name: 'Rey Garganta', range: 0, dmg: 18, rate: 1.0, hp: 120, armor: 3, speed: 56, cd: 10.9, push: 8, r: 15,
                  trait: 'glutton', traitTxt: 'Glotón: al matar cura 8 % vida máx. · brecha ×1,5' },
    },
  },
  {
    id: 'ossari', name: 'Ossari', title: 'La Legión de Cal', capital: 'Cripta de Cal',
    blurb: ['Legión de hueso ensamblada en la cripta.', 'Frágiles pero blindados y baratos;', 'su Vidente castiga cada baja propia.'],
    main: '#c8c2b0', dark: '#2a2830', light: '#f0ece0', skin: '#e8e0d0', cloth: '#4a4555', accent: '#9ad0c0',
    wall: ['#b0aa9c', '#77726a'], proj: 'calx',
    mods: { hp: 0.88, armor: 2, rangedDmg: 1.05, roles: { infantry: { cd: 0.85 }, mage: { range: 1.08 } } },
    modTxt: 'Armadura +2 · Distancia daño +5 % · Infantería recarga −15 % · Vida −12 %',
    units: {
      infantry: { name: 'Costillar' },
      scout:    { name: 'Dedero' },
      ranged:   { name: 'Arcófemur' },
      cavalry:  { name: 'Corcel de Costillas' },
      tank:     { name: 'Coloso de Osario' },
      mage:     { name: 'Soplo de Cal' },
      siege:    { name: 'Óseo-Ariete' },
      unique:   { name: 'Médula Vidente', range: 150, dmg: 10, rate: 1.1, hp: 82, armor: 1, speed: 56, cd: 10.1, push: 7, r: 13,
                  trait: 'rattle', traitTxt: 'Traqueteo: si cae un aliado del carril, enemigos −2 armadura 3 s' },
    },
  },
  {
    id: 'ghorvak', name: 'Ghorvak', title: 'Los del Lodazal del Eco', capital: 'Lodazal del Eco',
    blurb: ['Trolls de ciénaga con lomo de musgo.', 'Duros y tozudos: el barro los recose;', 'su Anciano cura el carril si se planta.'],
    main: '#3d8a5a', dark: '#0e2a1a', light: '#b8f0c8', skin: '#5a8a4a', cloth: '#2a4a30', accent: '#d0a060',
    wall: ['#5a6a50', '#3a4634'], proj: 'mire',
    mods: { hp: 1.15, speed: 0.88, dmg: 0.95, roles: { infantry: { hp: 1.08 } } },
    modTxt: 'Vida +15 % · Infantería vida +8 % · Tanque regenera 2/s · Velocidad −12 % · Daño −5 %',
    units: {
      infantry: { name: 'Mazaciénga' },
      scout:    { name: 'Reptalodo' },
      ranged:   { name: 'Tonel-baba' },
      cavalry:  { name: 'Jinete de Lodo' },
      tank:     { name: 'Espaldamusgo', regen: 2 },  // regenera 2 PV/s fuera de combate
      mage:     { name: 'Ecochamán' },
      siege:    { name: 'Menhir Rodante' },
      unique:   { name: 'Anciano del Eco', range: 120, dmg: 8, rate: 1.2, hp: 120, armor: 2, speed: 40, cd: 10.9, push: 7, r: 14,
                  trait: 'mireheal', heal: 5, traitTxt: 'Lodo sanador: quieto, cura 5 PV/s a aliados del carril' },
    },
  },
];

// ---- Facción boss: Los Velados (veilbound) — solo nodo `eclipse`, nunca en el selector ----
// Stats de la tabla del lock §5 ya «post-mods»: van como overrides directos (mods vacíos).
// dread: aura global contra el rival (ver Game.updateDread); dreadlord (única) la amplifica.
const VEILBOUND = {
  id: 'veilbound', name: 'Los Velados', title: 'Jinetes del Umbral', capital: 'Umbral del Eclipse', boss: true,
  blurb: ['Ocho capitanes cosidos a sus monturas', 'bajo un eclipse blanco. Donde cabalgan,', 'las cargas se apagan: el mundo duda.'],
  main: '#6a6a8a', dark: '#14121e', light: '#cfe8f0', skin: '#3a3848', cloth: '#2a2840', accent: '#a8e0f0',
  wall: ['#4a4858', '#2a2834'], proj: 'wail',
  mods: {}, dread: true,
  modTxt: 'Aura de pavor: rival −12 % vel., −25 % carga, −15 % rasgos',
  units: {
    // Parchazo respawn-cd ×1.55 (Pain OK)
    infantry: { name: 'Jinete Ceniza',         hp: 48,  armor: 1, dmg: 10, range: 0,   speed: 105, cd: 2.2,  rate: 0.50, push: 4 },
    scout:    { name: 'Sombra de Umbral',      hp: 32,  armor: 0, dmg: 7,  range: 0,   speed: 135, cd: 1.5,  rate: 0.40, push: 3 },
    ranged:   { name: 'Virote-gemido',         hp: 50,  armor: 1, dmg: 14, range: 200, speed: 48,  cd: 6.2,  rate: 1.2,  push: 5 },
    cavalry:  { name: 'Corcel de Niebla',      hp: 90,  armor: 3, dmg: 15, range: 0,   speed: 120, cd: 7.0,  rate: 0.65, push: 8 },
    tank:     { name: 'Silla de Plomo',        hp: 280, armor: 8, dmg: 24, range: 0,   speed: 24,  cd: 15.5, rate: 1.5,  push: 14 },
    mage:     { name: 'Capucha Vacía',         hp: 40,  armor: 0, dmg: 20, range: 230, speed: 38,  cd: 10.9, rate: 1.6,  push: 4 },
    siege:    { name: 'Ariete del Juramento',  hp: 140, armor: 5, dmg: 34, range: 160, speed: 18,  cd: 20,   rate: 2.4,  push: 18 },
    unique:   { name: 'Vinculador del Eclipse', hp: 160, armor: 4, dmg: 18, range: 0,  speed: 70,  cd: 21.7, rate: 0.85, push: 10, r: 15, reach: 12,
                trait: 'dreadlord', traitTxt: 'Señor del pavor: aura reforzada (−20 % vel., −35 % carga) · si cae, el pavor se disipa' },
  },
};
// Todas las razas indexables (Game / R.icon usan índices): 0..6 jugables, 7 = veilbound
const ALL_RACES = RACES.concat([VEILBOUND]);
const VEIL_IDX = ALL_RACES.indexOf(VEILBOUND);
const raceAt = i => ALL_RACES[i];

// Stats finales de cada unidad para una raza (base de rol + overrides + modificadores de raza)
function raceUnitTypes(race) {
  const m = race.mods || {};
  return UNIT_TYPES.map(base => {
    const t = Object.assign({}, base, race.units[base.key]);
    const rm = (m.roles && m.roles[base.key]) || {};
    t.hp = Math.round(t.hp * (m.hp || 1) * (rm.hp || 1));
    t.speed = Math.round(t.speed * (m.speed || 1) * (rm.speed || 1));
    t.dmg = Math.round(t.dmg * (m.dmg || 1) * (rm.dmg || 1));
    t.armor = t.armor + (m.armor || 0) + (rm.armor || 0);
    t.cd = Math.round(t.cd * (rm.cd || 1) * 10) / 10;
    if (t.range > 0) { t.dmg = Math.round(t.dmg * (m.rangedDmg || 1)); t.range = Math.round(t.range * (m.rangedRange || 1) * (rm.range || 1)); }
    if (t.trait && TRAIT_ALIAS[t.trait]) t.trait = TRAIT_ALIAS[t.trait];
    t.race = race.id;
    return t;
  });
}
// tipos finales de Los Velados para un bando (sin mejoras; Campaign.gameOpts añade ups)
function veilboundFaction(side) { return makeFaction(VEILBOUND, side); }

function makeFaction(race, side) {
  return Object.assign({}, race, { side, dir: side === 0 ? 1 : -1, race });
}

// ---- Sprites ----
// Convención (assets/units/<raza>/, PNG transparente mirando a la derecha; el motor voltea al J2):
//   Frame único (compatibilidad):   <rol>.png  ·  <rol>_attack.png
//   Multi-frame (lote 5 de Tobi):   <rol>_<anim>_<NN>.png   anim = idle | attack | walk | death, NN = 01, 02, 03…
//   Tinte de bando (opcional):      añadir _p1 (ámbar, J1) o _p2 (cobalto, J2) al final: <rol>_walk_03_p2.png
// Se sondea el frame 01; si existe se cargan 02, 03… en orden hasta el primero que falte (máx. 12).
// Prioridad al dibujar: frames del tinte del bando → frames neutros → PNG único del tinte → PNG único neutro → marcador.
// death no se sondea: ninguna raza lo tiene aún → 192×404 en consola (QA Kisame v3)
const ANIMS = ['idle', 'attack', 'walk'];
const ANIMS_OPT = ['death']; // reserved when art lands
const ANIM_MAX_FRAMES = 4; // lote actual = 4; evita ~N×404 *_05 (freeze box)
const SPRITES = {};   // SPRITES[raza][clave] = sprite único
const FRAMES = {};    // FRAMES[raza][rol_anim(_pN)] = [sprite…] (solo los que cargaron, en orden)
const SPRITE_FORCE_OFF = /[?&]noart\b/.test(location.search); // ?noart para probar marcadores
const SPRITE_BUST = Date.now();
// cola de decodificación: evita saturar el main thread del box (~2400 req de golpe)
const _imgQ = [];
let _imgActive = 0;
const _IMG_MAX = 8;
function _imgKick() {
  while (_imgActive < _IMG_MAX && _imgQ.length) {
    const job = _imgQ.shift();
    _imgActive++;
    job();
  }
}
function loadImg(src, onok, onfail) {
  const s = { ok: false, img: new Image(), white: null, _whiteDone: false };
  // silueta blanca lazy (solo al primer flash) — crear 1600+ canvas al load congelaba el box
  s.ensureWhite = () => {
    if (s._whiteDone || !s.ok) return s.white;
    s._whiteDone = true;
    try {
      const c = document.createElement('canvas'); c.width = s.img.width; c.height = s.img.height;
      const g = c.getContext('2d'); g.drawImage(s.img, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      s.white = c;
    } catch (e) { s.white = null; }
    return s.white;
  };
  const start = () => {
    s.img.onload = () => {
      s.ok = true; _imgActive = Math.max(0, _imgActive - 1); _imgKick();
      if (onok) onok(s);
    };
    s.img.onerror = () => {
      s.ok = false; _imgActive = Math.max(0, _imgActive - 1); _imgKick();
      if (onfail) onfail(s);
    };
    s.img.src = src + '?v=' + SPRITE_BUST;
  };
  _imgQ.push(start); _imgKick();
  return s;
}
const pad2 = n => String(n).padStart(2, '0');
// carga encadenada <base>_01<tint>.png, _02… → FRAMES[raza][clave]
function loadFrames(raceId, key, base, tint) {
  const list = [];
  const next = i => {
    if (i > ANIM_MAX_FRAMES) return;
    loadImg(`${base}_${pad2(i)}${tint}.png`, s => { list.push(s); FRAMES[raceId][key] = list; next(i + 1); }, null);
  };
  next(1);
}
function loadSprites() {
  for (const r of ALL_RACES) {
    SPRITES[r.id] = {}; FRAMES[r.id] = {};
    if (SPRITE_FORCE_OFF) continue;
    for (const t of UNIT_TYPES) {
      for (const v of ['', '_attack']) {
        SPRITES[r.id][t.key + v] = loadImg(`assets/units/${r.id}/${t.key}${v}.png`);
        // tintes de bando (Tobi): _p1 ámbar (izquierda), _p2 cobalto (derecha)
        for (const pn of ['_p1', '_p2']) SPRITES[r.id][t.key + v + pn] = loadImg(`assets/units/${r.id}/${t.key}${v}${pn}.png`);
      }
      for (const a of ANIMS) for (const pn of ['', '_p1', '_p2'])
        loadFrames(r.id, `${t.key}_${a}${pn}`, `assets/units/${r.id}/${t.key}_${a}`, pn);
    }
  }
}
function getSprite(raceId, key) { const s = SPRITES[raceId] && SPRITES[raceId][key]; return s && s.ok ? s : null; }
// sprite de unidad para un bando: prefiere el tinte del bando y cae al neutro si falta
function unitSprite(raceId, key, side, attack) {
  const base = key + (attack ? '_attack' : '');
  if (side === 0 || side === 1) { const t = getSprite(raceId, base + (side === 0 ? '_p1' : '_p2')); if (t) return t; }
  const s = getSprite(raceId, base);
  if (s) return s;
  // sin PNG único pero con frames: usar el primero (iconos de menú)
  const f = unitFrames(raceId, key, attack ? 'attack' : 'idle', side);
  return f ? f[0] : null;
}
// lista de frames de una animación (tinte del bando → neutra) o null
function unitFrames(raceId, key, anim, side) {
  const F = FRAMES[raceId]; if (!F) return null;
  if (side === 0 || side === 1) { const t = F[`${key}_${anim}_p${side + 1}`]; if (t && t.length) return t; }
  const n = F[`${key}_${anim}`];
  return n && n.length ? n : null;
}
function spriteStatus() {
  const out = {};
  for (const r of ALL_RACES) out[r.id] = UNIT_TYPES.map(t => (getSprite(r.id, t.key) ? t.key : '(' + t.key + ')') + (getSprite(r.id, t.key + '_attack') ? '+atk' : '') + (getSprite(r.id, t.key + '_p1') && getSprite(r.id, t.key + '_attack_p1') ? '+p1' : '') + (getSprite(r.id, t.key + '_p2') && getSprite(r.id, t.key + '_attack_p2') ? '+p2' : '')
    + ANIMS.map(a => { const n = (FRAMES[r.id][`${t.key}_${a}`] || []).length, n1 = (FRAMES[r.id][`${t.key}_${a}_p1`] || []).length, n2 = (FRAMES[r.id][`${t.key}_${a}_p2`] || []).length; return n || n1 || n2 ? ` ${a}:${n}/${n1}/${n2}` : ''; }).join('')).join(' ');
  return out;
}
