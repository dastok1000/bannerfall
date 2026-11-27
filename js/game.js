// Lógica de la partida
class Game {
  constructor(races, opts = {}) {
    // races: [índice raza J1, índice raza J2]
    // opts: { mode: 'vs'|'campaign'|'demo', map, time, ai: [AI|null, AI|null], ups: [mejoras J1, mejoras J2], locked: [[bool×NT], [bool×NT]] }
    // índices de raza en ALL_RACES (0..6 jugables, VEIL_IDX = Los Velados, solo campaña/eclipse)
    this.races = races || [3, 1];
    this.opts = opts; this.mode = opts.mode || 'vs'; this.map = opts.map || 'plains';
    this.matchTime = opts.time || MATCH_TIME; this.ai = opts.ai || [null, null];
    this.fac = this.races.map((ri, side) => makeFaction(raceAt(ri), side));
    // espejo: el J2 usa la paleta cobalto en HUD/estandartes para distinguirse
    if (this.races[0] === this.races[1]) Object.assign(this.fac[1], { main: FACTIONS[1].main, dark: FACTIONS[1].dark, light: FACTIONS[1].light });
    this.ups = opts.ups || [null, null];
    this.types = this.races.map((ri, side) => applyUpgrades(raceUnitTypes(raceAt(ri)), this.ups[side]));
    this.reset();
  }
  reset() {
    this.units = []; this.projectiles = []; this.corpses = [];
    this.players = [0, 1].map(i => ({
      side: i, lane: 3 + i, sel: 0, cds: UNIT_TYPES.map(() => 0), race: raceAt(this.races[i]),
      charge: 0, chargeT: 0, kills: 0, spawned: 0, breaches: 0, flash: 0,
      chargeRate: (1 + 0.2 * ((this.ups[i] && this.ups[i].charge) || 0)) * ((raceAt(this.races[i]).mods || {}).chargeRate || 1),
      locked: (this.opts.locked && this.opts.locked[i]) || UNIT_TYPES.map(() => false),
    }));
    this.players.forEach(p => { if (p.locked[p.sel]) p.sel = p.locked.indexOf(false); });
    this.territory = 0; this.timeLeft = this.matchTime; this.rewarded = false; this.time = 0;
    this.countdown = 3; this.winner = null; this.over = false; this.overT = 0; this.terrFlash = 0;
    // pavor (Los Velados): dreadK[s] = 0..1 intensidad que SUFRE el bando s; dreadOn[s] = el bando s emite pavor
    this.dreadOn = this.fac.map(f => !!f.dread); this.dreadK = this.fac.map((f, s) => this.fac[1 - s].dread ? 1 : 0);
    this.binderLanes = [[], []];
    this.dreadBreakT = [0, 0]; // ventana post-juramento roto (s) — ignora nuevos Vinculadores
    FX.clear();
  }
  handle(side, act) {
    const p = this.players[side];
    if (act === 'up') p.lane = (p.lane + LANES - 1) % LANES;
    if (act === 'down') p.lane = (p.lane + 1) % LANES;
    const n = UNIT_TYPES.length;
    if (act === 'prev') { let k = 0; do p.sel = (p.sel + n - 1) % n; while (p.locked[p.sel] && ++k < n); }
    if (act === 'next') { let k = 0; do p.sel = (p.sel + 1) % n; while (p.locked[p.sel] && ++k < n); }
    if (this.countdown > 0 || this.over) return;
    if (act === 'spawn') this.spawn(side);
    if (act === 'charge') this.charge(side);
  }
  spawn(side) {
    const p = this.players[side];
    if (p.cds[p.sel] > 0 || p.locked[p.sel]) { p.flash = 0.3; return; }
    // máx. 1 Vinculador vivo (QA Kisame: dread no se notaba al matarlo)
    if (this.types[side][p.sel].trait === 'dreadlord' && this.units.some(u => !u.dead && u.side === side && u.t.trait === 'dreadlord')) {
      p.flash = 0.3; return;
    }
    const u = new Unit(side, p.sel, p.lane, this.fac[side], this.types[side]);
    this.units.push(u); p.spawned++;
    p.cds[p.sel] = this.types[side][p.sel].cd;
    FX.burst(u.x, u.y - 10, this.fac[side].light, 10, 90, 0.35, 3);
  }
  charge(side) {
    const p = this.players[side];
    if (p.charge < 1 || p.chargeT > 0) { p.flash = 0.3; return; }
    p.charge = 0; p.chargeT = CHARGE_DURATION; FX.shake = 6;
    for (const u of this.units) if (u.side === side) FX.burst(u.x, u.y - 12, this.fac[side].light, 6, 80, 0.5, 3);
  }
  hit(src, target, dmg, splashed) {
    const shred = target.shredT > 0 ? target.shred || 0 : 0;
    const real = Math.max(1, Math.round(dmg - Math.max(0, target.t.armor - shred)));
    const pk = this.potency(src.side, src.lane); // 1 sin pavor; 0,75–0,85 bajo pavor
    target.hp -= real; target.flash = 1;
    target.x -= target.dir * (src.t.key === 'tank' ? 6 : 2); // pequeño retroceso
    FX.burst(target.x, target.y - target.t.h * 0.5, '#ffe6b0', 5, 110, 0.25, 2.5);
    FX.text(target.x, target.y - target.t.h - 10, '-' + real, src.f.light);
    // SFX golpe cuerpo a cuerpo (proyectiles ya suenan en FX.impact)
    if (!splashed && !(src.t.range > 0) && typeof SFX !== 'undefined') {
      const k = src.t.key;
      const id = k === 'mage' ? 'hit_magic' : (k === 'tank' || k === 'siege' ? 'hit_blunt' : (k === 'scout' || k === 'cavalry' || k === 'infantry' ? 'hit_slash' : 'hit_melee'));
      SFX.play(id, 0.55);
    }
    const tr = src.t.trait;
    if (tr === 'poison') { target.poisonT = 3 * pk; target.poisonDps = 4; target.poisonSrc = src.side; }
    if (tr === 'thorn') { target.slowT = 2.5 * pk; target.slowK = 0.65; target.poisonT = 2.5 * pk; target.poisonDps = 3; target.poisonSrc = src.side; FX.burst(target.x, target.y - target.t.h * 0.5, '#c9f7e0', 5, 70, 0.4, 2.5); }
    if (tr === 'frenzy') { target.poisonT = 2 * pk; target.poisonDps = 3; target.poisonSrc = src.side; target.bleed = true; }
    if (tr === 'slow') { target.slowT = 2 * pk; target.slowK = 0.55; FX.burst(target.x, target.y - target.t.h * 0.5, '#d4f1ff', 6, 70, 0.4, 2.5); }
    if (tr === 'dreadlord') { target.slowT = Math.max(target.slowT, 0.8); target.slowK = 0.7; } // golpe que paraliza un instante
    if (tr === 'splash' && !splashed) {
      FX.burst(target.x, target.y - 4, '#ff8a2a', 14, 140, 0.4, 3); FX.shake = Math.max(FX.shake, 3);
      for (const u of this.units) {
        if (u === target || u.dead || u.side === src.side || u.lane !== target.lane || Math.abs(u.x - target.x) > 48) continue;
        this.hit(src, u, dmg * 0.5 * pk, true);
      }
    }
    if (target.hp <= 0 && !target.dead) this.kill(target, src.side, src);
  }
  kill(target, bySide, killer) {
    target.dead = true;
    // animación de muerte si Tobi entrega <rol>_death_NN.png; si no, solo partículas
    const df = unitFrames(target.t.race, target.t.key, 'death', target.side);
    if (df) this.corpses.push({ frames: df, x: target.x, y: target.y, h: target.t.h, d: target.dir, t: 0, dur: Math.max(0.45, df.length * 0.11) });
    FX.burst(target.x, target.y - 12, target.f.main, 16, 150, 0.6, 4);
    FX.burst(target.x, target.y - 6, '#8b6c42', 8, 70, 0.5, 3);
    // Velados: cae el Vinculador → el pavor se disipa (~2 s, ver updateDread) hasta que salga otro
    if (target.t.trait === 'dreadlord') { this.dreadOn[target.side] = false; this.dreadBreakT[target.side] = 9; FX.text(target.x, target.y - target.t.h - 24, '¡Juramento roto!', '#cfe8f0'); if (typeof SFX !== 'undefined') SFX.play('dread_break', 0.7); }
    // rattle (Ossari): al morir un aliado del carril con una Médula Vidente viva → enemigos del carril −2 armadura 3 s
    if (this.units.some(u => !u.dead && u !== target && u.side === target.side && u.lane === target.lane && u.t.trait === 'rattle')) {
      const pk = this.potency(target.side, target.lane);
      for (const u of this.units) if (!u.dead && u.side !== target.side && u.lane === target.lane) { u.shredT = 3 * pk; u.shred = 2; }
      FX.burst(target.x, target.y - 10, '#e8e0d0', 8, 90, 0.4, 2.5);
    }
    // glutton (Thraghul): el asesino se cura 8 % de su vida máx. y su próxima brecha empuja ×1,5
    if (killer && !killer.dead && killer.t.trait === 'glutton') {
      const pk = this.potency(killer.side, killer.lane);
      killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * 0.08 * pk); killer.pushK = 1.5;
      FX.burst(killer.x, killer.y - killer.t.h * 0.6, '#ffd27a', 6, 60, 0.5, 2.5);
    }
    if (bySide == null) return;
    const p = this.players[bySide]; p.kills++;
    p.charge = Math.min(1, p.charge + CHARGE_PER_KILL);
  }
  breach(u) {
    if (this.over) return; // no tocar la barra después de cerrar la partida
    const sign = u.side === 0 ? 1 : -1;
    const push = Math.round(u.t.push * (u.pushK || 1));
    this.territory = Math.max(-TERRITORY_MAX, Math.min(TERRITORY_MAX, this.territory + sign * push));
    this.players[u.side].breaches++;
    this.terrFlash = 1; FX.shake = Math.max(FX.shake, 4);
    FX.burst(u.x, u.y - 12, this.fac[u.side].light, 22, 180, 0.7, 4);
    FX.text(u.x - sign * 20, u.y - 30, '+' + push, this.fac[u.side].light);
    if (Math.abs(this.territory) >= TERRITORY_MAX) this.finish(this.territory > 0 ? 0 : 1, 'territorio');
  }
  // ---- Pavor (dread, Los Velados) — docs/v3-lock.md §5 ----
  // ¿hay un Vinculador (dreadlord) del bando que emite pavor contra `side` a ±1 carril?
  nearBinder(side, lane) { return this.binderLanes[1 - side].some(l => Math.abs(l - lane) <= 1); }
  // multiplicador de velocidad que sufre una unidad del bando `side` en `lane`
  dreadSpeed(side, lane) { const k = this.dreadK[side]; return k > 0 ? 1 - k * (this.nearBinder(side, lane) ? 0.20 : 0.12) : 1; }
  // potencia de rasgos (duraciones/curas/área) del bando `side`
  potency(side, lane) { const k = this.dreadK[side]; return k > 0 ? 1 - k * (lane != null && this.nearBinder(side, lane) ? 0.25 : 0.15) : 1; }
  // llenado de carga del bando `side`
  dreadCharge(side) { const k = this.dreadK[side]; return k > 0 ? 1 - k * (this.binderLanes[1 - side].length ? 0.35 : 0.25) : 1; }
  updateDread(dt) {
    this.binderLanes = [[], []];
    for (const s of [0, 1]) this.dreadBreakT[s] = Math.max(0, (this.dreadBreakT[s] || 0) - dt);
    for (const u of this.units) {
      if (u.dead || u.t.trait !== 'dreadlord') continue;
      this.binderLanes[u.side].push(u.lane);
      // durante dreadBreakT el juramento roto se mantiene aunque haya otro Vinculador
      if ((this.dreadBreakT[u.side] || 0) <= 0) this.dreadOn[u.side] = true;
    }
    for (const s of [0, 1]) {
      const src = 1 - s;
      const broken = (this.dreadBreakT[src] || 0) > 0;
      const on = this.fac[src].dread && this.dreadOn[src] && !broken;
      if (broken) this.dreadOn[src] = false;
      // entra rápido (0,5 s) y se disipa en ~2 s al romper el juramento
      this.dreadK[s] = on ? Math.min(1, this.dreadK[s] + dt * 2) : Math.max(0, this.dreadK[s] - dt * 0.5);
    }
    // SFX dread_pulse cada ~3.5 s si hay pavor notable
    const dkMax = Math.max(this.dreadK[0], this.dreadK[1]);
    this._dreadSfxT = (this._dreadSfxT || 0) - dt;
    if (dkMax > 0.3 && this._dreadSfxT <= 0) {
      this._dreadSfxT = 3.5;
      if (typeof SFX !== 'undefined') SFX.play('dread_pulse', 0.4);
    }
  }
  finish(w, why) { this.over = true; this.winner = w; this.why = why; FX.shake = 10; }
  update(dt) {
    this.time += dt;
    this.terrFlash = Math.max(0, this.terrFlash - dt * 2);
    for (const p of this.players) p.flash = Math.max(0, p.flash - dt);
    FX.update(dt);
    for (const c of this.corpses) c.t += dt;
    this.corpses = this.corpses.filter(c => c.t < c.dur + 0.6);
    if (this.countdown > 0) { this.countdown -= dt; return; }
    if (this.over) {
      // las unidades siguen celebrando quietas; solo FX
      this.overT += dt;
      return;
    }
    this.timeLeft -= dt;
    this.updateDread(dt);
    for (const a of this.ai) if (a) a.update(dt, this);
    for (const p of this.players) {
      for (let i = 0; i < p.cds.length; i++) p.cds[i] = Math.max(0, p.cds[i] - dt);
      if (p.chargeT > 0) p.chargeT = Math.max(0, p.chargeT - dt);
      else p.charge = Math.min(1, p.charge + dt * p.chargeRate * this.dreadCharge(p.side) / CHARGE_TIME);
    }
    for (const u of this.units) if (!u.dead) u.update(dt, this);
    for (const pr of this.projectiles) pr.update(dt, this);
    this.units = this.units.filter(u => !u.dead);
    this.projectiles = this.projectiles.filter(p => !p.dead);
    if (!this.over && this.timeLeft <= 0) {
      this.timeLeft = 0;
      const t = Math.round(this.territory);
      this.finish(t > 0 ? 0 : t < 0 ? 1 : -1, 'tiempo');
    }
  }
}

// Mejoras permanentes de campaña: ups = { hp:[n×NT], dmg:[n×NT], cd:[n×NT], charge:n } (niveles 0..3)
const UP_HP = 0.15, UP_DMG = 0.15, UP_CD = 0.10;
function applyUpgrades(types, ups) {
  if (!ups) return types;
  return types.map((t, i) => {
    const o = Object.assign({}, t);
    const h = (ups.hp && ups.hp[i]) || 0, d = (ups.dmg && ups.dmg[i]) || 0, c = (ups.cd && ups.cd[i]) || 0;
    o.hp = Math.round(o.hp * (1 + UP_HP * h));
    o.dmg = Math.round(o.dmg * (1 + UP_DMG * d));
    o.cd = Math.round(o.cd * (1 - UP_CD * c) * 10) / 10;
    o.lv = h + d + c;
    return o;
  });
}
