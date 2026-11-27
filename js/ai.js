// IA rival: elige carril y unidad con heurísticas simples y mueve el cursor como un jugador.
// diff 0..1 → reacción, precisión, uso de carga y errores.
class AI {
  // opts: { warm: s de calentamiento al inicio (ritmo más lento), warmK: multiplicador de pausas, emptyK: peso del carril vacío }
  constructor(side, diff, opts = {}) {
    this.side = side; this.diff = Math.max(0, Math.min(1, diff));
    this.warm = opts.warm || 0; this.warmK = opts.warmK || 1; this.emptyK = opts.emptyK != null ? opts.emptyK : 1;
    this.think = 1 + Math.random(); this.plan = null; this.moveT = 0; this.chargeWait = 0;
  }
  lerp(a, b) { return a + (b - a) * this.diff; }
  update(dt, game) {
    if (game.countdown > 0 || game.over) return;
    const p = game.players[this.side];
    // calentamiento: durante los primeros `warm` s de partida piensa y mueve el cursor más despacio
    const elapsed = game.matchTime - game.timeLeft, slow = elapsed < this.warm ? this.warmK : 1;
    this.chargeLogic(dt, game, p);
    if (this.plan) {
      this.moveT -= dt;
      if (this.moveT > 0) return;
      const step = this.lerp(0.17, 0.055) * slow;
      if (p.lane !== this.plan.lane) { p.lane += p.lane < this.plan.lane ? 1 : -1; this.moveT = step; return; }
      if (p.sel !== this.plan.type) { p.sel = this.plan.type; this.moveT = step * 0.8; return; }
      if (p.cds[p.sel] <= 0) { game.spawn(this.side); this.plan = null; this.think = (this.lerp(1.0, 0.12) + Math.random() * this.lerp(0.6, 0.15)) * slow; }
      else if (p.cds[p.sel] > 1.2) this.plan = null; // ya no compensa esperar
      return;
    }
    this.think -= dt;
    if (this.think <= 0) { this.plan = this.decide(game, p); if (!this.plan) this.think = 0.25; }
  }
  // valor aproximado de una unidad viva (coste × vida restante)
  val(u) { return (u.t.cost + 8) * (0.35 + 0.65 * u.hp / u.maxHp); }
  laneInfo(game) {
    const me = this.side, span = FIELD_RIGHT - FIELD_LEFT;
    const L = [];
    for (let i = 0; i < LANES; i++) L.push({ foe: 0, mine: 0, danger: 0, tanks: 0, inf: 0, rng: 0, n: 0, front: 0 });
    for (const u of game.units) {
      if (u.dead) continue;
      const l = L[u.lane];
      if (u.side === me) { l.mine += this.val(u); continue; }
      // progreso del enemigo hacia mi muralla (0 = recién salido, 1 = a punto de hacer brecha)
      const prog = u.side === 0 ? (u.x - FIELD_LEFT) / span : (FIELD_RIGHT - u.x) / span;
      l.foe += this.val(u); l.danger += this.val(u) * (0.6 + prog * 1.6); l.n++;
      l.front = Math.max(l.front, prog);
      if (u.t.key === 'tank' || u.t.key === 'siege') l.tanks++; else if (u.t.key === 'infantry' || u.t.key === 'scout') l.inf++; else if (u.t.range > 0) l.rng++;
    }
    return L;
  }
  decide(game, p) {
    const ready = [], types = game.types[this.side];
    for (let i = 0; i < types.length; i++) if (!p.locked[i]) ready.push(i);
    if (!ready.length) return null;
    const L = this.laneInfo(game), d = this.diff;
    let best = -1, bestS = -Infinity;
    for (let i = 0; i < LANES; i++) {
      const l = L[i];
      let s = (l.danger - l.mine * 0.9) * 1.6;        // defensa
      if (l.foe === 0 && l.mine === 0) s += (14 + 10 * d) * this.emptyK; // carril vacío: empujar territorio (emptyK < 1 en el escalón 0)
      else if (l.foe === 0) s += 6 - Math.min(6, l.mine * 0.08); // reforzar un ataque propio
      if (l.front > 0.75) s += 25 * d;                  // urgencia: brecha inminente
      s -= Math.abs(i - p.lane) * this.lerp(4, 0.6);    // la IA floja prefiere no mover mucho el cursor
      s += Math.random() * this.lerp(30, 6);            // ruido
      if (s > bestS) { bestS = s; best = i; }
    }
    if (Math.random() < (1 - d) * 0.25) best = Math.floor(Math.random() * LANES); // error humano
    const l = L[best];
    // preferencias de unidad según lo que hay en el carril
    // v3: preferencias por CLAVE de rol (UNIT_TYPES tiene 8; los índices cambiaron respecto a v2)
    const P = ks => ks.map(k => UT[k]).filter(i => i != null);
    let pref;
    if (l.tanks > 0) pref = P(['ranged', 'mage', 'siege', 'unique', 'tank', 'cavalry', 'infantry', 'scout']);       // tanques → distancia / magia
    else if (l.inf >= 3) pref = P(['tank', 'unique', 'siege', 'mage', 'cavalry', 'ranged', 'infantry', 'scout']);  // enjambre → tanque / única / área
    else if (l.rng > 0 && l.n <= 2) pref = P(['cavalry', 'scout', 'infantry', 'unique', 'tank', 'ranged', 'mage', 'siege']); // distancia sola → rápidos
    else if (l.foe === 0) pref = Math.random() < 0.35 + 0.3 * d
      ? P(['tank', 'siege', 'cavalry', 'infantry', 'unique', 'ranged', 'scout', 'mage'])   // empuje pesado
      : P(['infantry', 'scout', 'cavalry', 'unique', 'ranged', 'mage', 'tank', 'siege']); // empuje rápido
    else pref = P(['unique', 'ranged', 'mage', 'cavalry', 'infantry', 'tank', 'siege', 'scout']);
    if (Math.random() < (1 - d) * 0.3) pref = pref.slice().sort(() => Math.random() - 0.5);
    const cds = p.cds;
    for (const t of pref) {
      if (p.locked[t]) continue;
      if (cds[t] <= 0) return { lane: best, type: t };
      if (d > 0.5 && cds[t] < 0.8) return { lane: best, type: t }; // esperar un poco a la buena
    }
    return null;
  }
  chargeLogic(dt, game, p) {
    if (this.warm && game.matchTime - game.timeLeft < this.warm && game.timeLeft > 12) return; // sin carga en el calentamiento
    if (p.charge < 1 || p.chargeT > 0) { this.chargeWait = this.lerp(6, 0.6) * Math.random(); return; }
    this.chargeWait -= dt; if (this.chargeWait > 0) return;
    let mine = 0, threat = 0;
    for (const u of game.units) {
      if (u.dead) continue;
      if (u.side === this.side) mine++;
      else { const prog = u.side === 0 ? (u.x - FIELD_LEFT) / (FIELD_RIGHT - FIELD_LEFT) : (FIELD_RIGHT - u.x) / (FIELD_RIGHT - FIELD_LEFT); if (prog > 0.7) threat++; }
    }
    if (mine >= Math.round(this.lerp(4, 7)) || threat >= 3 || game.timeLeft < 12) game.charge(this.side);
    else this.chargeWait = 0.5;
  }
}
