// Bannerfall — configuración global
const W = 1280, H = 720;
const LANES = 8;
const FIELD_TOP = 92, FIELD_BOTTOM = 628;
const LANE_H = (FIELD_BOTTOM - FIELD_TOP) / LANES; // 67
const FIELD_LEFT = 70, FIELD_RIGHT = W - 70;
const MATCH_TIME = 180;        // segundos
const TERRITORY_MAX = 100;     // barra: -100 (gana J2) .. +100 (gana J1)
const CHARGE_TIME = 35;        // segundos para llenar carga sin bajas
const CHARGE_PER_KILL = 0.05;  // +5% por baja
const CHARGE_DURATION = 6;     // segundos de buff
const CHARGE_SPEED = 1.6, CHARGE_DMG = 1.5;

// Colores neutros por lado (menús/controles). En partida mandan los colores de la raza elegida.
const FACTIONS = [
  { id: 0, name: 'Jugador 1', dir: 1,  main: '#e8a33a', dark: '#8a5414', light: '#ffd889' },
  { id: 1, name: 'Jugador 2', dir: -1, main: '#3a78e8', dark: '#173a85', light: '#a9c8ff' },
];

// Stats base por ROL (iguales para todas las razas; cada raza aplica modificadores ±10% en races.js
// y su unidad única redefine algunos valores).
// hp, speed px/s, armor (reducción plana), dmg, rate (s entre golpes), range (0 = cuerpo a cuerpo),
// cd (recarga de aparición, s), cost (reservado para tienda), push (empuje de territorio), r (radio de choque)
// h = altura en px del sprite en el campo
// v3 (docs/v3-lock.md, Hidan): 8 roles en orden de tienda/loadout. Índices = slots de tienda, locked[] y ups[].
// Parchazo respawn-cd (Dudu vía Kaguya, 2026-11-03): cd escalado por fuerza/coste/tier (ver _note-respawn-cd.md).
const UNIT_TYPES = [
  { key: 'infantry', role: 'Infantería', hp: 40,  speed: 95,  armor: 0, dmg: 8,  rate: 0.55, range: 0,   cd: 2.6, cost: 10, push: 4,  r: 11, h: 40 },
  { key: 'scout',    role: 'Explorador', hp: 28,  speed: 125, armor: 0, dmg: 6,  rate: 0.45, range: 0,   cd: 1.8, cost: 8,  push: 3,  r: 9,  h: 36 },
  { key: 'ranged',   role: 'Distancia',  hp: 45,  speed: 46,  armor: 1, dmg: 12, rate: 1.25, range: 190, cd: 7.0, cost: 30, push: 5,  r: 11, h: 42 },
  { key: 'cavalry',  role: 'Caballería', hp: 72,  speed: 115, armor: 2, dmg: 13, rate: 0.70, range: 0,   cd: 8.0, cost: 35, push: 7,  r: 13, h: 46, reach: 10 },
  { key: 'tank',     role: 'Tanque',     hp: 230, speed: 28,  armor: 6, dmg: 22, rate: 1.40, range: 0,   cd: 15, cost: 60, push: 12, r: 17, h: 54 },
  { key: 'mage',     role: 'Mago',       hp: 34,  speed: 40,  armor: 0, dmg: 17, rate: 1.50, range: 215, cd: 11.0, cost: 40, push: 4,  r: 10, h: 44 },
  { key: 'siege',    role: 'Asedio',     hp: 110, speed: 20,  armor: 3, dmg: 30, rate: 2.20, range: 170, cd: 20, cost: 70, push: 15, r: 16, h: 52 },
  { key: 'unique',   role: 'Única',      hp: 85,  speed: 58,  armor: 3, dmg: 14, rate: 0.90, range: 0,   cd: 10.0, cost: 25, push: 7,  r: 13, h: 50, reach: 12 },
];
const NT = UNIT_TYPES.length; // 8
// índice por clave: UT.unique === 7 (no usar números mágicos de v2: 1 = tanque, 3 = única ya NO valen)
const UT = {}; UNIT_TYPES.forEach((t, i) => { UT[t.key] = i; });
// array booleano de longitud NT a partir de una lista de claves: lockedExcept(['infantry','ranged'])
const keysMask = (keys, v = true) => UNIT_TYPES.map(t => keys.includes(t.key) ? v : !v);
const TRAIT_ALIAS = { smash: 'splash' };

// Textos de teclado o de toque, según el aparato.
function TH(desk, touch) { return (window.TouchUI && TouchUI.enabled) ? touch : desk; }
