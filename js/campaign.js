// Campaña 1 jugador: mapa de conquista (estilo Warlords) contra los tres reinos rivales, oro, tienda y guardado.
// v3: 13 nodos / 22 aristas (+ eclipse, boss Los Velados), 8 roles en tienda, 7 razas jugables.
const SAVE_KEY = 'bannerfall.campana.v3';   // v1/v2 quedan ignoradas (no se migran)
const SAVE_V = 3;
const START_GOLD = 60;
// ===== MAPA DE CONQUISTA — sincronizado con docs/conquest-map.json (Konan, SoT; si MD≠JSON manda el JSON) =====
// Campos: id · name (null = capital de la raza dueña: RACES[...].capital) · map plains|hills|ruins
//   realm: 'home' (tu capital) · 0..2 = reino rival (las 3 primeras razas ≠ la tuya, en orden de RACES) · 'shadow' (tu propia raza)
//   · 'veilbound' (solo el nodo boss `eclipse`; Los Velados no rotan como reino rival)
//   boss = nodo final (solo atacable con las 3 capitales) · faction = raza fija del nodo · map_fallback si falta el mapa
//   tier 0..3 (ver TIERS) · x,y = centro del nodo en el mapa del campamento · reward = oro al conquistar
//   cap = capital rival (cuenta para la victoria) · free = tierra libre · bonus = opcional (no cuenta)
const TERRS = [
  { id: "home", name: null, map: "plains", realm: "home", tier: 0, x: 120, y: 372, reward: 0,
    intro: "Tu estandarte. Desde aquí se abre el mapa." },
  { id: "vado", name: "Vado del Musgo", map: "plains", realm: 0, tier: 0, x: 250, y: 250, reward: 70, free: true,
    intro: "Una avanzadilla cruza el vado. Buen sitio para foguear a tus tropas." },
  { id: "prados", name: "Prados de Ceniza", map: "plains", realm: 1, tier: 0, x: 250, y: 500, reward: 70, free: true,
    intro: "Saqueadores sueltos en los prados quemados. Sin tanques ni campeones." },
  { id: "brezo", name: "Colinas de Brezo", map: "hills", realm: 0, tier: 1, x: 395, y: 168, reward: 95,
    intro: "El enemigo domina las alturas y ya trae a su campeón." },
  { id: "ocaso", name: "Ruinas del Ocaso", map: "ruins", realm: 1, tier: 1, x: 410, y: 372, reward: 95,
    intro: "Entre columnas rotas acampa la vanguardia de un reino rival." },
  { id: "marjal", name: "Marjal Gris", map: "plains", realm: 2, tier: 1, x: 395, y: 575, reward: 95,
    intro: "La niebla del marjal esconde a los exploradores enemigos." },
  { id: "cumbre", name: "Paso de las Cumbres", map: "hills", realm: 0, tier: 2, x: 570, y: 130, reward: 120,
    intro: "El paso está fortificado: el rival ya saca tanques." },
  { id: "trono", name: "El Trono Caído", map: "ruins", realm: "shadow", tier: 3, x: 590, y: 330, reward: 200, bonus: true,
    intro: "Tu propia Sombra guarda el trono: misma raza, mejoras +2. Opcional, gran botín." },
  { id: "cruce", name: "Cruce de Piedra", map: "plains", realm: 1, tier: 2, x: 580, y: 470, reward: 120,
    intro: "El cruce de caminos protege la capital del reino central." },
  { id: "cap0", name: null, map: "hills", realm: 0, tier: 3, x: 775, y: 165, reward: 180, cap: true,
    intro: "Capital rival: ejército completo y veterano (mejoras +2)." },
  { id: "cap1", name: null, map: "ruins", realm: 1, tier: 3, x: 790, y: 385, reward: 180, cap: true,
    intro: "Capital rival: ejército completo y veterano (mejoras +2)." },
  { id: "cap2", name: null, map: "plains", realm: 2, tier: 3, x: 760, y: 590, reward: 180, cap: true,
    intro: "Capital rival: ejército completo y veterano (mejoras +2)." },
  { id: "eclipse", name: "Umbral del Eclipse", map: "eclipse", map_fallback: "ruins", realm: "veilbound", tier: 4, x: 960, y: 372, reward: 300,
    bonus: true, boss: true, faction: "veilbound",
    intro: "Los Velados guardan el umbral. Jinete de terror y dread activo. Epílogo tras las tres capitales — no cuenta como 4ª corona." },
];
// Ajustes de balance SOLO en código (QA Kisame v2 → v3; no están en el JSON de Konan):
//   marjal 4–8 % de victorias → IA 0,28, mejoras −1 y colchón de calentamiento
//   ocaso Aelthir/Kharum 0–18 % vs Valemark → IA 0,22 + elv −1 (QA Kisame v3)
const TERR_TUNE = {
  marjal: { diff: 0.28, elv: -1, warm: { warm: 30, warmK: 1.6, emptyK: 0.7 } },
  // QA Kisame v3: Aelthir/Kharum vs Valemark ~0–18 % → bajar IA + elv −1 (matchup realm)
  ocaso:  { diff: 0.22, elv: -1, warm: { warm: 20, warmK: 1.4, emptyK: 0.8 },
            hint: d => d.unlocked[UT.tank] ? '' : 'Consejo: compra el tanque o mejora la vida antes de atacar.' },
};
// aristas no dirigidas (22), exactas del JSON v3.0.0-conquest
const TERR_EDGES = [["home", "vado"], ["home", "prados"], ["vado", "brezo"], ["vado", "ocaso"], ["prados", "ocaso"], ["prados", "marjal"], ["brezo", "ocaso"], ["ocaso", "marjal"], ["brezo", "cumbre"], ["ocaso", "trono"], ["ocaso", "cruce"], ["marjal", "cruce"], ["cumbre", "trono"], ["trono", "cruce"], ["cumbre", "cap0"], ["trono", "cap1"], ["cruce", "cap1"], ["marjal", "cap2"], ["cruce", "cap2"],
  ["cap0", "eclipse"], ["cap1", "eclipse"], ["cap2", "eclipse"]]; // 22 (v3)
const TERRITORIES = TERRS; // alias
const TIDX = {}; TERRS.forEach((t, i) => { TIDX[t.id] = i; });
const TNEIGH = TERRS.map(() => []);
for (const [a, b] of TERR_EDGES) { TNEIGH[TIDX[a]].push(TIDX[b]); TNEIGH[TIDX[b]].push(TIDX[a]); }
// Escalones de dificultad (JSON "tiers"): el rival desbloquea unidades al ritmo del jugador.
// locked = bool×NT en el orden de UNIT_TYPES (el JSON aún trae arrays de 4 en orden v2: aquí se expanden por clave)
const TIERS = [
  { diff: 0.12, elv: -1, time: 150, locked: keysMask(['infantry', 'ranged'], false), txt: "Infantería + distancia" },
  { diff: 0.36, elv: 0, time: 165, locked: keysMask(['infantry', 'ranged', 'unique', 'scout'], false), txt: "+ única y explorador" },
  { diff: 0.48, elv: 0, time: 180, locked: keysMask(['infantry', 'ranged', 'unique', 'scout', 'tank', 'cavalry'], false), txt: "+ tanque y caballería" },
  { diff: 0.78, elv: 2, time: 180, locked: UNIT_TYPES.map(() => false), txt: "Ejército completo · mejoras +2" },
  { diff: 0.75, elv: 2, time: 200, locked: UNIT_TYPES.map(() => false), txt: "Veilbound · dread · Los Velados" },
];
const WIN_CAPS = 3; // victoria: conquistar las 3 capitales rivales
// Konan: victoria «soft» por defecto → done al 3er capital; eclipse = epílogo opcional. true = exige vencer al boss.
const WIN_REQUIRES_BOSS = false;
const BOSS_ID = 'eclipse';
const DIFF_TXT = d => d < 0.3 ? 'Fácil' : d < 0.5 ? 'Normal' : d < 0.7 ? 'Difícil' : d < 0.85 ? 'Muy difícil' : 'Élite';
// desbloqueos por clave (v3-lock §2: scout 40 · cavalry 90 · mage 110 · siege 140; tanque 120 como v2)
const UNLOCK_PRICE = { infantry: 0, scout: 40, ranged: 100, cavalry: 90, tank: 120, mage: 110, siege: 140, unique: 55 };
const unlockPrice = i => UNLOCK_PRICE[UNIT_TYPES[i].key];
const START_UNLOCKED = ['infantry', 'ranged', 'unique']; // JSON start.unlocked
const upPrice = (i, lv) => Math.round((UNIT_TYPES[i].cost + 30) * (lv + 1) * 0.8);
const chargePrice = lv => [80, 160][lv];
const MAX_UP = 3, MAX_CHARGE = 2;

const Campaign = {
  data: null,
  fresh(race) {
    const z = () => UNIT_TYPES.map(() => 0);
    return { v: SAVE_V, race, gold: START_GOLD, done: false, bossWon: false, wins: 0, losses: 0, forfeits: 0, earned: 0, target: TIDX["vado"],
      owned: TERRS.map(t => t.realm === 'home'), tries: TERRS.map(() => 0),
      unlocked: keysMask(START_UNLOCKED), ups: { hp: z(), dmg: z(), cd: z(), charge: 0 } };
  },
  load() {
    try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); if (d && d.v === SAVE_V && RACES[d.race] && d.owned && d.owned.length === TERRS.length && d.unlocked && d.unlocked.length === NT) { this.data = d; return d; } } catch (e) {}
    this.data = null; return null;
  },
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {} },
  reset() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} this.data = null; },
  start(race) { this.data = this.fresh(race); this.save(); },
  // raza rival de cada reino: con 7 razas jugables, los reinos 0..2 son las 3 PRIMERAS razas ≠ la tuya
  // (orden de RACES). Ej.: juegas Thraghul → reinos = Aelthir, Kharum, Valemark. 'veilbound' → Los Velados.
  realmRace(realm) {
    const d = this.data;
    if (realm === 'home' || realm === 'shadow') return d.race;
    if (realm === 'veilbound') return VEIL_IDX;
    return RACES.map((r, i) => i).filter(r => r !== d.race)[realm];
  },
  enemyRace(ti) { const t = TERRS[ti]; return t.faction === 'veilbound' ? VEIL_IDX : this.realmRace(t.realm); },
  terrName(ti) {
    const t = TERRS[ti];
    if (t.name) return t.name;
    return raceAt(this.realmRace(t.realm)).capital;
  },
  owned(ti) { return !!this.data.owned[ti]; },
  ownedCount() { return this.data.owned.filter(Boolean).length; },
  capsTaken() { return TERRS.filter((t, i) => t.cap && this.data.owned[i]).length; },
  canAttackBoss() { return this.capsTaken() >= WIN_CAPS; },
  // atacable = no es tuyo y toca alguno tuyo; el boss además exige las 3 capitales
  attackable(ti) { return !this.owned(ti) && TNEIGH[ti].some(n => this.owned(n)) && (!TERRS[ti].boss || this.canAttackBoss()); },
  tune(ti) { return TERR_TUNE[TERRS[ti].id] || {}; },
  targets() { return TERRS.map((t, i) => i).filter(i => this.attackable(i)); },
  // dificultad real: escalón del territorio + un poco por cada territorio ya conquistado
  // dificultad real ≈ TIERS[tier].diff + 0,015 × (territorios − 1) (+0,08 si es la Sombra), máx. 0,95
  // (TERR_TUNE puede rebajar la base de un nodo concreto; el boss va fijo a su base)
  diffOf(ti) {
    const t = TERRS[ti], tu = this.tune(ti), base = tu.diff != null ? tu.diff : TIERS[t.tier].diff;
    if (t.boss) return Math.min(0.95, base);
    return Math.min(0.95, base + 0.015 * Math.max(0, this.ownedCount() - 1) + (t.realm === 'shadow' ? 0.08 : 0));
  },
  aiLocked(ti) { return TIERS[TERRS[ti].tier].locked.slice(); },
  mapOf(ti) { const t = TERRS[ti]; return MAPS[t.map] ? t.map : (t.map_fallback || 'ruins'); },
  // opciones de Game para la batalla en el territorio ti
  gameOpts(ti) {
    const t = TERRS[ti], tr = TIERS[t.tier], tu = this.tune(ti), e = tu.elv != null ? tu.elv : tr.elv;
    const fill = v => UNIT_TYPES.map(() => v);
    const warm = t.tier === 0 ? { warm: 30, warmK: 1.8, emptyK: 0.55 } : tu.warm || {};
    return {
      mode: 'campaign', map: this.mapOf(ti), time: tr.time, terr: ti, boss: !!t.boss,
      ai: [null, new AI(1, this.diffOf(ti), warm)],
      ups: [this.data.ups, { hp: fill(e), dmg: fill(e), cd: fill(t.boss ? 1 : 0), charge: t.tier >= 3 ? 1 : 0 }],
      locked: [this.data.unlocked.map(u => !u), this.aiLocked(ti)],
    };
  },
  // aplica el resultado de una batalla; devuelve el resumen
  // forfeit = abandonar desde la pausa (R/M): cuenta como DERROTA sin oro de consuelo (anti-reroll, QA Kisame)
  result(game, forfeit = false) {
    const d = this.data, ti = game.opts.terr, t = TERRS[ti], p = game.players[0];
    const won = !forfeit && game.winner === 0;
    let gold;
    if (won) gold = t.reward + p.kills + Math.round(Math.max(0, game.territory) / 2);
    else if (forfeit) gold = 0;
    else gold = 25 + Math.round(p.kills / 2) + 5 * Math.min(3, d.tries[ti]); // consuelo creciente si te atascas
    d.gold += gold; d.earned += gold; d.tries[ti]++;
    let last = false, epilogue = false;
    if (won) {
      d.wins++; d.owned[ti] = true;
      if (t.boss) { epilogue = !d.bossWon; d.bossWon = true; }
      const win = WIN_REQUIRES_BOSS ? d.owned[TIDX[BOSS_ID]] : this.capsTaken() >= WIN_CAPS;
      if (!d.done && win) { d.done = true; last = true; }
      else if (epilogue) last = true; // victoria soft ya cerrada: el boss abre el epílogo
      const tg = this.targets(); d.target = tg.length ? tg[0] : ti;
    } else { d.losses++; if (forfeit) d.forfeits = (d.forfeits || 0) + 1; }
    this.save();
    return { won, gold, terr: ti, last, epilogue, forfeit };
  },
};

// ---- Tienda ----
// filas 0..NT-1 = unidades (col 0 desbloquear, 1 vida, 2 daño, 3 recarga), fila NT = estandarte de carga, fila NT+1 = continuar
const SHOP_CHARGE = NT, SHOP_FIGHT = NT + 1, SHOP_ROWS = NT + 2;
const Shop = {
  fightTarget: null,
  row: 0, col: 1, msg: '', msgT: 0, flash: 0,
  item(r, c) {
    const d = Campaign.data;
    if (r === SHOP_CHARGE) { const lv = d.ups.charge; return { label: 'Estandarte de guerra', lv, max: MAX_CHARGE, price: lv < MAX_CHARGE ? chargePrice(lv) : null, can: lv < MAX_CHARGE }; }
    if (c === 0) return { label: 'Desbloquear', owned: d.unlocked[r], price: d.unlocked[r] ? null : unlockPrice(r), can: !d.unlocked[r] };
    const key = ['', 'hp', 'dmg', 'cd'][c], lv = d.ups[key][r];
    return { label: ['', 'Vida', 'Daño', 'Recarga'][c], lv, max: MAX_UP, price: lv < MAX_UP ? upPrice(r, lv) : null, can: lv < MAX_UP && d.unlocked[r] };
  },
  move(a) {
    if (a === 'up') this.row = (this.row + SHOP_ROWS - 1) % SHOP_ROWS;
    if (a === 'down') this.row = (this.row + 1) % SHOP_ROWS;
    if (a === 'prev') this.col = (this.col + 3) % 4;
    if (a === 'next') this.col = (this.col + 1) % 4;
  },
  buy() {
    const d = Campaign.data, r = this.row, c = this.row === SHOP_CHARGE ? 0 : this.col, it = this.item(r, c);
    if (!it.can) { this.say(it.owned ? 'Ya está desbloqueada' : !d.unlocked[r] ? 'Primero desbloquea la unidad' : 'Nivel máximo'); return false; }
    if (d.gold < it.price) { this.say(`Te faltan ${it.price - d.gold} de oro`); this.flash = 0.4; return false; }
    d.gold -= it.price;
    if (r === SHOP_CHARGE) d.ups.charge++;
    else if (c === 0) d.unlocked[r] = true;
    else d.ups[['', 'hp', 'dmg', 'cd'][c]][r]++;
    Campaign.save(); this.say('¡Comprado!');
    return true;
  },
  say(m) { this.msg = m; this.msgT = 2; },
};

// ---- Dibujo ----
// marco de pergamino de Tobi (menu-panel.png) o rectángulo procedural; devuelve el área interior
function drawPanel(ctx, cx, cy, w) {
  const img = art('panel'), h = w * 846 / 1073, x = cx - w / 2, y = cy - h / 2, k = w / 1073;
  if (img) ctx.drawImage(img, x, y, w, h);
  else { ctx.fillStyle = '#efe2c4'; roundRect(ctx, x + 40 * k, y + 40 * k, w - 80 * k, h - 80 * k, 18); ctx.fill(); ctx.strokeStyle = '#5a3f22'; ctx.lineWidth = 10; ctx.stroke(); }
  return { x: x + 111 * k, y: y + 151 * k, w: (961 - 111) * k, h: (707 - 151) * k };
}
const INK = '#3a2612', INK2 = '#6b4f2e';
function inkTxt(ctx, s, x, y, px, color = INK, align = 'center', w = 'bold') { R.txt(ctx, s, x, y, px, color, align, false, w); }

function drawGold(ctx, x, y, n, align = 'left', color = INK) {
  ctx.font = R.font(22); const tw = ctx.measureText(String(n)).width;
  const x0 = align === 'right' ? x - tw - 30 : x;
  if (!drawIcon(ctx, 'gold', x0 + 12, y, 26)) { ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.arc(x0 + 12, y, 10, 0, 7); ctx.fill(); }
  inkTxt(ctx, String(n), x0 + 30, y + 1, 22, color, 'left');
}

// ---- Mapa de conquista (campamento) ----
const MAP_BOX = { x: 40, y: 78, w: 860, h: 590 };
// v3: el JSON pone eclipse en x=960 (fuera del pergamino, que acaba en 900). Las coords del SoT no se tocan:
// el campamento las comprime en horizontal al dibujar (home 120→109 · caps ~690 · eclipse 960→831).
const HUB_KX = 0.86;
const hx = x => MAP_BOX.x + (x - MAP_BOX.x) * HUB_KX;
function realmColor(ti) {
  const t = TERRS[ti], d = Campaign.data;
  if (d.owned[ti]) return RACES[d.race];
  if (t.realm === 'shadow') return { main: '#6a5a7a', dark: '#221a2c', light: '#d8c8ff' };
  return raceAt(Campaign.enemyRace(ti));
}
function drawHub(ctx, hub, time) {
  dim(ctx, 0.62);
  const d = Campaign.data, race = RACES[d.race], M = MAP_BOX;
  // pergamino del mapa (procedural sobre el fondo atenuado)
  ctx.fillStyle = 'rgba(239,226,196,0.93)'; roundRect(ctx, M.x, M.y, M.w, M.h, 18); ctx.fill();
  ctx.strokeStyle = '#5a3f22'; ctx.lineWidth = 6; roundRect(ctx, M.x, M.y, M.w, M.h, 18); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,63,34,0.35)'; ctx.lineWidth = 2; roundRect(ctx, M.x + 10, M.y + 10, M.w - 20, M.h - 20, 12); ctx.stroke();
  inkTxt(ctx, 'MAPA DE CONQUISTA', M.x + 28, M.y + 30, 24, INK, 'left');
  inkTxt(ctx, `${race.name} · ${race.title}`, M.x + 28, M.y + 54, 13, INK2, 'left', 'normal');
  // zonas de influencia de cada reino
  TERRS.forEach((t, i) => { const c = realmColor(i); ctx.fillStyle = hexA(c.main, d.owned[i] ? 0.22 : 0.14); ctx.beginPath(); ctx.arc(hx(t.x), t.y, 62, 0, 7); ctx.fill(); });
  // caminos
  for (const [a, b] of TERR_EDGES) {
    const A = TERRS[TIDX[a]], B = TERRS[TIDX[b]], ia = TIDX[a], ib = TIDX[b];
    const live = (d.owned[ia] && Campaign.attackable(ib)) || (d.owned[ib] && Campaign.attackable(ia));
    const mine = d.owned[ia] && d.owned[ib];
    ctx.strokeStyle = mine ? hexA(race.dark, 0.9) : live ? '#a0621a' : 'rgba(90,63,34,0.45)';
    ctx.lineWidth = mine ? 5 : live ? 4 : 2.5; ctx.setLineDash(mine || live ? [] : [7, 6]);
    if (live) ctx.lineDashOffset = -time * 20;
    ctx.beginPath(); ctx.moveTo(hx(A.x), A.y); ctx.lineTo(hx(B.x), B.y); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // nodos
  TERRS.forEach((t0, i) => {
    let t = t0;
    const own = d.owned[i], atk = Campaign.attackable(i), sel = hub.target === i, c = realmColor(i);
    const r = t.boss ? 28 : t.cap || t.realm === 'home' ? 25 : t.bonus ? 23 : 19;
    t = Object.assign({}, t, { x: hx(t.x) }); // coords de dibujo
    const locked = t.boss && !Campaign.canAttackBoss() && !own;
    if (sel) { ctx.strokeStyle = Math.floor(time * 4) % 2 ? '#fff' : '#a0621a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(t.x, t.y, r + 9 + Math.sin(time * 6) * 2, 0, 7); ctx.stroke(); }
    ctx.fillStyle = own ? c.main : atk ? hexA(c.main, 0.95) : hexA(c.main, 0.55);
    ctx.strokeStyle = own ? c.dark : atk ? '#3a2612' : 'rgba(58,38,18,0.6)'; ctx.lineWidth = own || atk ? 3 : 2;
    if (t.boss) { // halo de eclipse
      ctx.save(); ctx.strokeStyle = locked ? 'rgba(58,38,18,0.35)' : hexA('#cfe8f0', 0.6 + 0.3 * Math.sin(time * 3)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(t.x, t.y, r + 5, 0, 7); ctx.stroke(); ctx.restore();
    }
    ctx.beginPath();
    if (t.cap || t.realm === 'home' || t.boss) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; ctx.lineTo(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r); } ctx.closePath(); }
    else ctx.arc(t.x, t.y, r, 0, 7);
    ctx.fill(); ctx.stroke();
    // icono
    const ri = own ? d.race : Campaign.enemyRace(i);
    const b = art('banner:' + raceAt(ri).id);
    if (t.boss && !own) inkTxt(ctx, locked ? '🔒' : '☾', t.x, t.y + 1, 20, locked ? '#3a2612' : '#e8f4ff');
    else if ((t.cap || t.realm === 'home' || t.boss) && b) drawFit(ctx, b, t.x, t.y + 16, 30, 32);
    else if (t.cap || t.realm === 'home') drawIcon(ctx, 'crown', t.x, t.y, 26) || inkTxt(ctx, '♛', t.x, t.y + 1, 20, '#fff');
    else inkTxt(ctx, own ? '✔' : t.bonus ? '☠' : ['I', 'II', 'III', 'IV', 'V'][t.tier], t.x, t.y + 1, own ? 18 : 14, own ? '#fff' : '#1a1206');
    const nm = Campaign.terrName(i);
    ctx.font = R.font(13); const tw = ctx.measureText(nm).width;
    ctx.fillStyle = sel ? 'rgba(232,163,58,0.95)' : 'rgba(255,248,232,0.85)'; roundRect(ctx, t.x - tw / 2 - 6, t.y + r + 5, tw + 12, 19, 6); ctx.fill();
    inkTxt(ctx, nm, t.x, t.y + r + 15, 13, own ? hexA(race.dark, 1) : atk ? INK : '#7a6a52');
  });
  // leyenda
  const ly = M.y + M.h - 26;
  inkTxt(ctx, '♛ capital  ·  I–IV escalón  ·  ☠ Sombra (opcional)  ·  ☾ Eclipse (tras 3 capitales)  ·  línea viva = puedes atacar', M.x + M.w / 2, ly, 12, INK2, 'center', 'normal');

  // panel lateral
  const px = 920, pw = W - px - 30, py = M.y;
  ctx.fillStyle = 'rgba(239,226,196,0.93)'; roundRect(ctx, px, py, pw, M.h, 16); ctx.fill();
  ctx.strokeStyle = '#5a3f22'; ctx.lineWidth = 5; roundRect(ctx, px, py, pw, M.h, 16); ctx.stroke();
  drawGold(ctx, px + 18, py + 30, d.gold);
  inkTxt(ctx, `Territorios ${Campaign.ownedCount()}/${TERRS.length}`, px + pw - 16, py + 30, 14, INK, 'right');
  inkTxt(ctx, `Capitales rivales ${Campaign.capsTaken()}/${WIN_CAPS}`, px + 18, py + 60, 16, Campaign.capsTaken() >= WIN_CAPS ? '#3f7a2a' : '#a0621a', 'left');
  for (let k = 0; k < WIN_CAPS; k++) { const ci = TIDX['cap' + k], ok = d.owned[ci]; ctx.fillStyle = ok ? '#3f7a2a' : 'rgba(58,38,18,0.25)'; ctx.beginPath(); ctx.arc(px + 26 + k * 24, py + 84, 8, 0, 7); ctx.fill(); }
  const capsOk = Campaign.capsTaken() >= WIN_CAPS, bi = TIDX[BOSS_ID];
  inkTxt(ctx, !capsOk ? 'Objetivo: conquista las 3 capitales' : d.owned[bi] ? '☾ Eclipse vencido · ¡juramento roto!' : WIN_REQUIRES_BOSS ? 'Objetivo: vence a Los Velados (Eclipse)' : 'Epílogo: ☾ Umbral del Eclipse (opcional)',
    px + 18, py + 106, 11, capsOk && !d.owned[bi] ? '#4a5a8a' : INK2, 'left', capsOk ? 'bold' : 'normal');
  // territorio objetivo
  const ti = hub.target, ty = py + 132;
  ctx.fillStyle = 'rgba(0,0,0,0.07)'; roundRect(ctx, px + 10, ty, pw - 20, 212, 10); ctx.fill();
  if (ti != null && ti >= 0) {
    const t = TERRS[ti], er = Campaign.enemyRace(ti), own = d.owned[ti], tr = TIERS[t.tier];
    inkTxt(ctx, Campaign.terrName(ti), px + 22, ty + 20, 17, INK, 'left');
    inkTxt(ctx, `${(MAPS[t.map] || MAPS[Campaign.mapOf(ti)]).name}${t.cap ? ' · capital' : ''}${t.boss ? ' · jefe final' : ''}${t.free ? ' · tierra libre' : ''}`, px + 22, ty + 42, 12, INK2, 'left', 'normal');
    if (own) inkTxt(ctx, t.realm === 'home' ? 'Tu capital' : '✔ Conquistado', px + 22, ty + 70, 15, '#3f7a2a', 'left');
    else {
      R.icon(ctx, er, UT.unique, px + pw - 50, ty + 118, 64, 70, true, 1);
      inkTxt(ctx, `Rival: ${raceAt(er).name}${t.realm === 'shadow' ? ' (Sombra)' : ''}`, px + 22, ty + 68, 14, INK, 'left');
      inkTxt(ctx, `IA ${DIFF_TXT(Campaign.diffOf(ti))}`, px + 22, ty + 90, 13, INK, 'left', 'normal');
      inkTxt(ctx, tr.txt, px + 22, ty + 110, 11, INK2, 'left', 'normal');
      inkTxt(ctx, `Botín ${t.reward} oro`, px + 22, ty + 130, 13, '#a0621a', 'left');
      const why = t.boss && !Campaign.canAttackBoss() ? `✖ Necesitas las 3 capitales (${Campaign.capsTaken()}/${WIN_CAPS})` : '✖ No limita con tus tierras';
      inkTxt(ctx, Campaign.attackable(ti) ? '▶ Atacable' : why, px + 22, ty + 152, 13, Campaign.attackable(ti) ? '#a0621a' : '#8a7a62', 'left');
      const tip = Campaign.tune(ti).hint ? Campaign.tune(ti).hint(d) : '';
      wrapInk(ctx, (t.intro || '') + (tip ? ' ' + tip : ''), px + 22, ty + 176, pw - 44, 11, 15);
    }
  }
  hub.opts.forEach((o, i) => {
    const y = py + 380 + i * 46, sel = hub.sel === i, warn = o.id === 'new' && hub.confirm > 0;
    ctx.fillStyle = warn ? (Math.floor(time * 6) % 2 ? 'rgba(192,57,43,0.95)' : 'rgba(150,40,30,0.95)') : sel ? 'rgba(232,163,58,0.95)' : 'rgba(58,38,18,0.85)';
    roundRect(ctx, px + 14, y - 18, pw - 28, 38, 9); ctx.fill();
    if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRect(ctx, px + 14, y - 18, pw - 28, 38, 9); ctx.stroke(); }
    const label = warn ? TH(`¿Borrar? Pulsa otra vez (${Math.ceil(hub.confirm)})`, `¿Borrar? Toca OK otra vez (${Math.ceil(hub.confirm)})`) : o.id === 'fight' && hub.target != null && TERRS[hub.target].boss && Campaign.attackable(hub.target) ? '☾ ¡Enfrentar a Los Velados!' : o.label;
    R.txt(ctx, label, px + pw / 2, y + 1, warn ? 14 : 16, warn ? '#fff' : sel ? '#2a1704' : '#f2ead8', 'center', false);
  });
  if (d.done) inkTxt(ctx, d.bossWon ? '¡Reinos y Eclipse conquistados!' : '¡Reinos conquistados!', px + pw / 2, py + M.h - 18, 14, '#3f7a2a');
  else if (d.wins === 0) { // consejo de novato hasta la 1ª victoria
    inkTxt(ctx, 'Consejo: cubre varios carriles,', px + pw / 2, py + M.h - 34, 12, '#a0621a', 'center');
    inkTxt(ctx, 'no spamees uno solo. Saca tu Única.', px + pw / 2, py + M.h - 17, 12, '#a0621a', 'center', 'normal');
  }
  if (hub.msgT > 0) R.txt(ctx, hub.msg, W / 2, H - 22, 16, '#ffb86b');
  else R.txt(ctx, TH('A/D o ←/→ elegir territorio · W/S o ↑/↓ elegir acción · Espacio/Enter aceptar · Esc menú',
    'Flechas: territorio y acción · Toca OK para aceptar · Atrás para el menú'), W / 2, H - 22, 14, '#d9cfb8', 'center', true, 'normal');
}
function wrapInk(ctx, s, x, y, w, px, lh) {
  ctx.font = R.font(px, 'normal'); let line = '', yy = y;
  for (const word of s.split(' ')) {
    const tst = line ? line + ' ' + word : word;
    if (ctx.measureText(tst).width > w && line) { inkTxt(ctx, line, x, yy, px, INK2, 'left', 'normal'); line = word; yy += lh; }
    else line = tst;
  }
  if (line) inkTxt(ctx, line, x, yy, px, INK2, 'left', 'normal');
}

function drawShop(ctx, time) {
  dim(ctx, 0.6);
  const d = Campaign.data, race = RACES[d.race], types = applyUpgrades(raceUnitTypes(race), d.ups);
  const a = drawPanel(ctx, W / 2, H / 2 + 4, 900);
  inkTxt(ctx, 'TIENDA DE GUERRA', a.x + 36, a.y + 16, 28, INK, 'left');
  drawGold(ctx, a.x + a.w - 24, a.y + 16, d.gold, 'right', Shop.flash > 0 ? '#c0392b' : INK);
  const c0 = a.x + 4, nameW = 230, cw = (a.w - nameW - 8) / 4, top = a.y + 40;
  ['Unidad', 'Desbloquear', 'Vida +15 %', 'Daño +15 %', 'Recarga −10 %'].forEach((h, i) =>
    inkTxt(ctx, h, i === 0 ? c0 + 8 : c0 + nameW + cw * (i - 1) + cw / 2, top, 13, INK2, i === 0 ? 'left' : 'center'));
  const icons = [null, 'health', 'attack', 'timer'];
  // v3: NT (8) filas compactas de 38 px + estandarte + botón
  const RH = 38;
  for (let r = 0; r < NT; r++) {
    const y = top + 14 + r * RH, t = types[r];
    ctx.fillStyle = r % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.09)'; ctx.fillRect(c0, y, a.w - 8, RH - 2);
    R.icon(ctx, d.race, r, c0 + 22, y + RH - 4, 32, 32, false, d.unlocked[r] ? 0 : undefined);
    if (!d.unlocked[r]) { ctx.fillStyle = 'rgba(239,226,196,0.55)'; ctx.fillRect(c0 + 4, y + 1, 36, RH - 4); }
    inkTxt(ctx, t.name, c0 + 44, y + 11, 13, d.unlocked[r] ? INK : '#8a7a62', 'left');
    inkTxt(ctx, `${t.role} · PV ${t.hp} · Daño ${t.dmg} · Rec ${t.cd}s`, c0 + 44, y + 27, 10, INK2, 'left', 'normal');
    for (let c = 0; c < 4; c++) drawShopCell(ctx, Shop.item(r, c), c0 + nameW + cw * c + 4, y + 2, cw - 8, RH - 6, Shop.row === r && Shop.col === c, icons[c], time);
  }
  // fila de carga
  const y4 = top + 14 + NT * RH;
  ctx.fillStyle = 'rgba(0,0,0,0.09)'; ctx.fillRect(c0, y4, a.w - 8, RH - 2);
  if (!drawIcon(ctx, 'mana', c0 + 22, y4 + RH / 2, 28)) {}
  inkTxt(ctx, 'Estandarte de guerra', c0 + 44, y4 + 11, 13, INK, 'left');
  inkTxt(ctx, 'La carga se llena un 20 % más rápido por nivel', c0 + 44, y4 + 27, 10, INK2, 'left', 'normal');
  drawShopCell(ctx, Shop.item(SHOP_CHARGE, 0), c0 + nameW + cw * 3 + 4, y4 + 2, cw - 8, RH - 6, Shop.row === SHOP_CHARGE, null, time);
  // continuar
  const by = y4 + RH + 22, sel = Shop.row === SHOP_FIGHT;
  ctx.fillStyle = sel ? 'rgba(232,163,58,0.95)' : 'rgba(58,38,18,0.85)';
  roundRect(ctx, a.x + a.w / 2 - 170, by - 20, 340, 40, 10); ctx.fill();
  if (sel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRect(ctx, a.x + a.w / 2 - 170, by - 20, 340, 40, 10); ctx.stroke(); }
  R.txt(ctx, Shop.fightTarget != null && Campaign.attackable(Shop.fightTarget) ? `¡Atacar ${Campaign.terrName(Shop.fightTarget)}!` : 'Volver al mapa', a.x + a.w / 2, by, 19, sel ? '#2a1704' : '#f2ead8', 'center', false);
  if (Shop.msgT > 0) R.txt(ctx, Shop.msg, W / 2, H - 18, 17, '#ffb86b');
  else R.txt(ctx, TH('Flechas o WASD moverse · Espacio/Enter comprar · E/Shift/Tab ir a ¡Atacar! · Esc mapa',
    'Flechas para moverte · Toca OK para comprar · ¡Atacar! para combatir · Atrás para el mapa'), W / 2, H - 18, 14, '#d9cfb8', 'center', true, 'normal');
}

function drawShopCell(ctx, it, x, y, w, h, sel, icon, time) {
  const ok = it.can;
  ctx.fillStyle = !ok ? 'rgba(0,0,0,0.08)' : sel ? 'rgba(232,163,58,0.9)' : 'rgba(255,250,235,0.7)';
  roundRect(ctx, x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = sel ? (Math.floor(time * 4) % 2 ? '#fff' : '#3a2612') : 'rgba(58,38,18,0.35)'; ctx.lineWidth = sel ? 3 : 1;
  roundRect(ctx, x, y, w, h, 7); ctx.stroke();
  if (it.lv != null) {
    for (let k = 0; k < it.max; k++) { ctx.fillStyle = k < it.lv ? '#c98a1a' : 'rgba(58,38,18,0.25)'; ctx.beginPath(); ctx.arc(x + w / 2 + (k - (it.max - 1) / 2) * 11, y + 8, 3.5, 0, 7); ctx.fill(); }
    if (icon) drawIcon(ctx, icon, x + 13, y + h / 2, 18);
  }
  const line = it.owned ? '✔ Disponible' : it.price == null ? (it.lv != null && it.lv >= it.max ? 'MÁX.' : '—') : `${it.price} oro`;
  inkTxt(ctx, line, x + w / 2 + (icon ? 8 : 0), y + (it.lv != null ? h - 10 : h / 2), 12, it.owned ? '#3f7a2a' : ok ? INK : '#8a7a62');
}

function drawCampaignDone(ctx, time) {
  dim(ctx, 0.7);
  const d = Campaign.data, race = RACES[d.race];
  const t = art('title');
  if (t) drawFit(ctx, t, W / 2, 300, 520, 300);
  else drawBannerTitle(ctx, W / 2, 170, 86, time);
  drawIcon(ctx, 'crown', W / 2, 350, 72);
  const epi = d.bossWon;
  R.txt(ctx, epi ? '¡EL JURAMENTO SE ROMPE!' : '¡CAMPAÑA COMPLETADA!', W / 2, 420, 50, epi ? '#cfe8f0' : '#ffe27a');
  R.txt(ctx, epi ? `${race.name} derrota a Los Velados en el Umbral del Eclipse` : `${race.name} conquista las tres capitales rivales`, W / 2, 468, 24, race.light);
  if (!epi && !WIN_REQUIRES_BOSS) R.txt(ctx, 'Epílogo desbloqueado: ☾ Umbral del Eclipse (Los Velados) junto a las capitales', W / 2, 534, 15, '#cfe8f0', 'center', true, 'normal');
  R.txt(ctx, `${d.wins} victorias · ${d.losses} derrotas · ${d.earned} oro ganado`, W / 2, 506, 18, '#f2ead8', 'center', true, 'normal');
  const step = (W - 220) / Math.max(1, RACES.length - 1);
  RACES.forEach((r, i) => { const b = art('banner:' + r.id); if (b) drawFit(ctx, b, 110 + i * step, 690, 80, 110, i === d.race ? 1 : 0.45); });
  R.txt(ctx, TH('Enter / Espacio para volver al mapa (puedes seguir conquistando)', 'Toca OK para volver al mapa (puedes seguir conquistando)'), W / 2, 562, 16, '#bfb5a0', 'center', true, 'normal');
}
