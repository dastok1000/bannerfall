// Unidades y proyectiles
let UNIT_ID = 0;
function laneY(lane) { return FIELD_TOP + LANE_H * (lane + 0.5); }

class Unit {
  constructor(side, typeIdx, lane, fac, types) {
    const t = types[typeIdx];
    this.id = ++UNIT_ID;
    this.side = side; this.t = t; this.typeIdx = typeIdx; this.lane = lane;
    this.f = fac; this.dir = side === 0 ? 1 : -1;
    this.slowT = 0; this.poisonT = 0; this.poisonDps = 0; this.poisonSrc = null; this.healT = 0.5;
    this.x = side === 0 ? FIELD_LEFT + 4 : FIELD_RIGHT - 4;
    this.y = laneY(lane) + 8;
    this.hp = t.hp; this.maxHp = t.hp;
    this.atkT = 0.2; this.anim = Math.random() * 10; this.flash = 0;
    this.state = 'walk'; this.swing = 0; this.dead = false;
  }
  // aura de estandarte (Valemark): un Jinete aliado cerca en el mismo carril; devuelve el bonus (p.ej. 0.25) o 0
  rallied(game) {
    let best = 0;
    for (const u of game.units) {
      if (u.dead || u === this || u.side !== this.side || u.t.trait !== 'rally' || u.lane !== this.lane || Math.abs(u.x - this.x) >= 130) continue;
      best = Math.max(best, u.t.rally != null ? u.t.rally : 0.2);
    }
    return best * (game.potency ? game.potency(this.side, this.lane) : 1); // el pavor apaga el estandarte
  }
  reach() { return this.t.range > 0 ? this.t.range : (this.t.reach || 0) + 6; }
  update(dt, game) {
    const buff = game.players[this.side].chargeT > 0;
    const spd = this.t.speed * (buff ? CHARGE_SPEED : 1) * (this.slowT > 0 ? (this.slowK || 0.55) : 1) * (game.dreadSpeed ? game.dreadSpeed(this.side, this.lane) : 1);
    // furia (Brutekar): hasta +40 % de velocidad al bajar la vida (y cadencia ×1,8, ver ataque)
    const fz = this.t.trait === 'frenzy' ? 1 + 0.4 * (1 - Math.max(0, this.hp / this.maxHp)) : 1;
    this.slowT = Math.max(0, this.slowT - dt);
    if (this.shredT > 0) this.shredT = Math.max(0, this.shredT - dt);
    // regeneración pasiva fuera de combate (Espaldamusgo, Ghorvak)
    if (this.t.regen && this.state !== 'fight' && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + this.t.regen * dt);
    if (this.poisonT > 0) {
      this.poisonT -= dt; this.hp -= this.poisonDps * dt;
      if (Math.random() < dt * 6) FX.burst(this.x, this.y - this.t.h * 0.5, this.bleed ? '#d0342a' : '#b6e04a', 1, 30, 0.4, 2);
      if (this.hp <= 0 && !this.dead) { game.kill(this, this.poisonSrc); return; }
    }
    // heal: cura siempre · mireheal (Ghorvak): solo si la única está quieta (combatiendo o esperando)
    if (this.t.trait === 'heal' || (this.t.trait === 'mireheal' && this.state !== 'walk')) {
      this.healT -= dt;
      if (this.healT <= 0) {
        this.healT = 0.5;
        for (const u of game.units) {
          if (u.dead || u.side !== this.side || Math.abs(u.lane - this.lane) > 0 || Math.abs(u.x - this.x) > 110 || u.hp >= u.maxHp) continue;
          u.hp = Math.min(u.maxHp, u.hp + (this.t.heal || 5) * 0.5 * (game.potency ? game.potency(this.side, this.lane) : 1));
          FX.burst(u.x, u.y - u.t.h * 0.6, this.t.trait === 'mireheal' ? '#7ad08a' : '#9cff7a', 2, 40, 0.5, 2.5);
        }
      }
    }
    this.anim += dt * (spd / 10);
    this.life = (this.life || 0) + dt;
    // mezcla suave andar ↔ parado (evita el salto seco del bob al pararse)
    this.walkMix = (this.walkMix || 0) + ((this.state === 'walk' ? 1 : 0) - (this.walkMix || 0)) * Math.min(1, dt * 10);
    this.flash = Math.max(0, this.flash - dt * 6);
    this.swing = Math.max(0, this.swing - dt * 4);
    this.atkShow = Math.max(0, (this.atkShow || 0) - dt);
    this.atkT -= dt;

    // enemigo más cercano por delante en el carril
    let target = null, best = Infinity;
    for (const u of game.units) {
      if (u.dead || u.side === this.side || u.lane !== this.lane) continue;
      const d = (u.x - this.x) * this.dir;
      if (d > -u.t.r && d < best) { best = d; target = u; }
    }
    const contact = target ? best - (this.t.r + target.t.r) : Infinity;
    let fighting = false;
    if (target && contact <= this.reach()) {
      fighting = true;
      if (this.atkT <= 0) {
        let rate = this.t.rate;
        if (this.t.trait === 'frenzy') rate *= 0.55 + 0.45 * Math.max(0, this.hp / this.maxHp); // furia: hasta ×1,8 de cadencia
        this.atkT = rate; this.swing = 1;
        // el frame de ataque dura ~45 % de la cadencia (0,22–0,55 s) → golpes lentos se leen mejor
        this.atkDur = Math.max(0.22, Math.min(0.55, rate * 0.45)); this.atkShow = this.atkDur;
        const dmg = this.t.dmg * (buff ? CHARGE_DMG : 1) * (1 + this.rallied(game));
        if (this.t.range > 0) game.projectiles.push(new Projectile(this, target, dmg));
        else game.hit(this, target, dmg);
      }
    }
    // bloqueo suave detrás de aliados que combaten
    let blocked = false;
    if (!fighting) {
      for (const u of game.units) {
        if (u === this || u.dead || u.side !== this.side || u.lane !== this.lane || u.state !== 'fight') continue;
        const d = (u.x - this.x) * this.dir;
        if (d > 0 && d < this.t.r + u.t.r + 2) { blocked = true; break; }
      }
    }
    this.state = fighting ? 'fight' : blocked ? 'wait' : 'walk';
    if (this.state === 'walk') this.x += spd * fz * this.dir * dt;

    // llega al borde enemigo
    if ((this.dir > 0 && this.x >= FIELD_RIGHT) || (this.dir < 0 && this.x <= FIELD_LEFT)) {
      this.dead = true; game.breach(this);
    }
  }
  draw(ctx, game) {
    // aura dreadlord (pulse 01..04 bajo los pies)
    if (this.t.trait === 'dreadlord') {
      const pi = 1 + (Math.floor((game.time || 0) / 0.12) % 4);
      const pimg = art('fx:dread:pulse:' + pi);
      if (pimg) {
        const amp = game.dreadOn && game.dreadOn[this.side] ? 0.75 : 0.35;
        ctx.save(); ctx.globalAlpha = amp;
        ctx.drawImage(pimg, this.x - pimg.width / 2, this.y - pimg.height * 0.35);
        ctx.restore();
      }
    }
    const f = this.f, t = this.t, d = this.dir;
    const wm = this.walkMix == null ? (this.state === 'walk' ? 1 : 0) : this.walkMix;
    const walk = Math.sin(this.anim) * wm;
    const bob = Math.abs(walk) * 2;
    const buff = game.players[this.side].chargeT > 0;
    ctx.save();
    ctx.translate(this.x, this.y);
    // sombra + anillo del bando
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 4, t.r * 1.15, t.r * 0.38, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = hexA(FACTIONS[this.side].main, 0.85); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 4, t.r * 1.15, t.r * 0.38, 0, 0, 7); ctx.stroke();
    if (buff) {
      ctx.fillStyle = f.light; ctx.globalAlpha = 0.25 + 0.15 * Math.sin(game.time * 12);
      ctx.beginPath(); ctx.ellipse(0, -t.h * 0.45, t.h * 0.55, t.h * 0.6, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (this.slowT > 0) {
      ctx.fillStyle = 'rgba(170,225,255,0.35)';
      ctx.beginPath(); ctx.ellipse(0, -t.h * 0.45, t.h * 0.45, t.h * 0.55, 0, 0, 7); ctx.fill();
    }
    const anim = this.pickAnim();
    if (anim) {
      drawSprite(ctx, anim.spr, t.h, d, bob, walk, this.swing, this.flash, anim.atk, anim.atkA, this.breath(), anim.multi, anim.ref);
      ctx.restore(); this.drawHp(ctx); return;
    }
    ctx.scale(d, 1);
    ctx.translate(0, -bob);
    const s = t.r / 12;
    ctx.scale(s, s);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const outline = '#1b140c';
    // piernas
    ctx.strokeStyle = outline; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(-3 + walk * 5, 3);
    ctx.moveTo(3, -6); ctx.lineTo(3 - walk * 5, 3); ctx.stroke();
    // cuerpo
    const body = this.flash > 0 ? '#ffffff' : f.cloth;
    ctx.fillStyle = body; ctx.strokeStyle = outline; ctx.lineWidth = 1.6;
    roundRect(ctx, -6, -20, 12, 15, 4); ctx.fill(); ctx.stroke();
    // cinturón
    ctx.fillStyle = f.dark; ctx.fillRect(-6, -9, 12, 2.5);
    // cabeza
    ctx.fillStyle = this.flash > 0 ? '#fff' : f.skin;
    ctx.beginPath(); ctx.arc(0, -25, 5.2, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = outline; ctx.fillRect(2, -26.5, 1.6, 1.6); // ojo
    const sw = this.swing;
    drawRaceMark(ctx, f, outline);
    switch (t.key) {
      case 'infantry': drawRunner(ctx, f, sw, outline); break;
      case 'unique': drawSpear(ctx, f, sw, outline); break;
      case 'ranged': drawArcher(ctx, f, sw, outline); break;
      case 'tank': drawGuardian(ctx, f, sw, outline); break;
      // v3: marcadores procedurales mientras no haya PNG (Tobi/Deidara)
      case 'scout': drawRunner(ctx, f, sw, outline); drawScoutMark(ctx, f, outline); break;
      case 'cavalry': drawMount(ctx, f, walk, outline); drawSpear(ctx, f, sw, outline); break;
      case 'mage': drawMage(ctx, f, sw, outline); break;
      case 'siege': drawSiege(ctx, f, sw, outline); break;
    }
    if (this.shredT > 0) { ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(0, -14, 10, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
    this.drawHp(ctx);
  }
  // respiración en reposo (idle) con fase propia por unidad
  breath() { return (1 - (this.walkMix || 0)) * Math.sin((this.life || 0) * 3.2 + this.anim); }
  // Elige qué dibujar: multi-frame (walk/idle/attack) si existen, si no los PNG únicos con fundido de ataque.
  pickAnim() {
    const t = this.t, side = this.side, r = t.race;
    const atkP = this.atkShow > 0 && this.atkDur ? 1 - this.atkShow / this.atkDur : -1; // progreso 0..1 del golpe
    const fIdle = unitFrames(r, t.key, 'idle', side);
    const ref = unitSprite(r, t.key, side, false) || (fIdle && fIdle[0]);
    const fAtk = atkP >= 0 ? unitFrames(r, t.key, 'attack', side) : null;
    if (fAtk) return { spr: fAtk[Math.min(fAtk.length - 1, Math.floor(atkP * fAtk.length))], multi: true, ref };
    const moving = this.state === 'walk';
    const fLoop = (moving && unitFrames(r, t.key, 'walk', side)) || fIdle;
    let base;
    if (fLoop) {
      const fps = moving ? Math.max(6, t.speed / 8) : 6;
      base = fLoop[Math.floor((this.life || 0) * fps + this.id) % fLoop.length];
    } else base = unitSprite(r, t.key, side, false);
    if (!base) return null;
    // PNG único de ataque con fundido de entrada/salida (0,06 s) en vez de corte seco
    let atk = null, atkA = 0;
    if (atkP >= 0) {
      atk = unitSprite(r, t.key, side, true);
      if (atk === base) atk = null;
      const tIn = this.atkDur - this.atkShow, tOut = this.atkShow;
      atkA = Math.min(1, tIn / 0.06, tOut / 0.08);
    }
    return { spr: base, atk, atkA, multi: !!fLoop, ref };
  }
  drawHp(ctx) {
    const t = this.t;
    if (this.hp < this.maxHp) {
      const w = Math.max(18, t.r * 2), y = this.y - t.h - 6;
      ctx.fillStyle = '#000a'; ctx.fillRect(this.x - w / 2 - 1, y - 1, w + 2, 5);
      ctx.fillStyle = this.hp / this.maxHp > 0.4 ? '#6be06b' : '#e8553a';
      ctx.fillRect(this.x - w / 2, y, w * (this.hp / this.maxHp), 3);
    }
  }
}

// Dibuja un sprite PNG con los pies en (0,0); d=-1 lo voltea (J2)
// ref = sprite idle de referencia: fija la escala (h / alto idle) y el borde trasero; cada frame se pinta a su tamaño
// natural × escala, apoyado por abajo (los walk de Tobi miden 75/100 px con el rebote ya dibujado; los attack son
// más anchos hacia delante). atk = PNG único de ataque con fundido atkA; breath −1..1 = respiración en reposo;
// multi = frames reales (se reduce el bamboleo procedural para no duplicar el movimiento ya dibujado).
function drawSprite(ctx, spr, h, d, bob, walk, swing, flash, atk, atkA = 1, breath = 0, multi = false, ref = null) {
  ref = ref || spr;
  const k = h / ref.img.height, wIdle = ref.img.width * k;
  const ease = swing * swing * (3 - 2 * swing); // suavizado del empujón de golpe
  ctx.translate((atk && atkA > 0.5 ? 0 : ease * (multi ? 2 : 5)) * d, multi ? 0 : -bob);
  ctx.rotate(walk * (multi ? 0.015 : 0.05) * d);
  ctx.scale(d, 1);
  const sq = 1 + (atk ? 0 : ease * (multi ? 0.02 : 0.06));
  const br = breath * (multi ? 0.008 : 0.018);
  ctx.scale(sq - br * 0.5, 2 - sq + br);
  const x = -wIdle / 2;
  const blit = (s, a) => {
    const w = s.img.width * k, hh = s.img.height * k;
    if (a < 1) ctx.globalAlpha = a;
    ctx.drawImage(s.img, x, -hh + 2, w, hh);
    if (flash > 0) { const wh = s.ensureWhite ? s.ensureWhite() : s.white; if (wh) { ctx.globalAlpha = Math.min(1, flash) * 0.8 * a; ctx.drawImage(wh, x, -hh + 2, w, hh); } }
    ctx.globalAlpha = 1;
  };
  if (atk && atkA > 0) { if (atkA < 1) blit(spr, 1 - atkA); blit(atk, atkA); }
  else blit(spr, 1);
}

// Marcadores procedurales (solo si falta el PNG): rasgos de la raza
function drawRaceMark(ctx, f, o) {
  const id = f.id;
  if (id === 'aelthir') {
    // orejas largas, diadema plateada y capa de hoja
    ctx.fillStyle = f.skin; ctx.strokeStyle = o; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-3, -26); ctx.lineTo(-10, -31); ctx.lineTo(-4, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, -25, 5.6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = f.accent; ctx.beginPath(); ctx.arc(0, -30.6, 1.3, 0, 7); ctx.fill();
    ctx.fillStyle = hexA(f.main, 0.8); ctx.beginPath(); ctx.moveTo(-5, -20); ctx.quadraticCurveTo(-13, -10, -8, -3); ctx.lineTo(-5, -6); ctx.fill();
  } else if (id === 'kharum') {
    // barba trenzada y yelmo con cuernos cortos
    ctx.fillStyle = '#b5702e'; ctx.strokeStyle = o; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-3, -23); ctx.lineTo(6, -23); ctx.lineTo(3, -13); ctx.lineTo(0, -15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9aa2aa'; ctx.beginPath(); ctx.arc(0, -26.5, 5.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-5, -28); ctx.lineTo(-9, -33); ctx.lineTo(-4, -30); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, -28); ctx.lineTo(9, -33); ctx.lineTo(4, -30); ctx.fill();
  } else if (id === 'valemark') {
    // yelmo con penacho y tabardo con franja
    ctx.fillStyle = '#c3cad2'; ctx.strokeStyle = o; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(0, -26, 5.6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f.accent; ctx.beginPath(); ctx.moveTo(-1, -31); ctx.quadraticCurveTo(-8, -38, -12, -32); ctx.quadraticCurveTo(-6, -33, -1, -29); ctx.fill();
    ctx.fillStyle = f.accent; ctx.fillRect(-1, -20, 2, 12);
  } else if (id === 'brutekar') {
    // colmillos, cresta de pelo y hombrera con pinchos
    ctx.fillStyle = '#f2ead8'; ctx.beginPath(); ctx.moveTo(2, -22); ctx.lineTo(3, -25.5); ctx.lineTo(4, -22); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4.5, -22); ctx.lineTo(5.5, -25); ctx.lineTo(6, -22); ctx.fill();
    ctx.fillStyle = '#2a1a12'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-4 + k * 2.5, -29.5); ctx.lineTo(-3 + k * 2.5, -35 + (k % 2) * 2); ctx.lineTo(-1.5 + k * 2.5, -29.5); ctx.fill(); }
    ctx.fillStyle = '#5a4a40'; ctx.strokeStyle = o; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(-4, -19, 4, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.moveTo(-6, -22); ctx.lineTo(-8, -27); ctx.lineTo(-4, -22.5); ctx.fill();
  } else if (id === 'thraghul') {
    // mandíbula ancha con dientes y hombros de roca
    ctx.fillStyle = '#5a5a4e'; ctx.strokeStyle = o; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-4, -22); ctx.lineTo(7, -22); ctx.lineTo(5, -18); ctx.lineTo(-3, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2ead8'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-1 + k * 2.6, -22); ctx.lineTo(0 + k * 2.6, -24.5); ctx.lineTo(1 + k * 2.6, -22); ctx.fill(); }
    ctx.fillStyle = '#7a6a58'; ctx.beginPath(); ctx.arc(-6, -19, 4.5, 0, 7); ctx.fill(); ctx.stroke();
  } else if (id === 'ossari') {
    // cráneo (cuencas negras) y costillas en el torso
    ctx.fillStyle = o; ctx.beginPath(); ctx.arc(1.5, -25.5, 1.5, 0, 7); ctx.arc(-1.8, -25.5, 1.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-5, -17 + k * 3); ctx.lineTo(5, -17 + k * 3); ctx.stroke(); }
    ctx.fillStyle = f.accent; ctx.beginPath(); ctx.arc(0, -31, 1.2, 0, 7); ctx.fill();
  } else if (id === 'ghorvak') {
    // lomo de musgo y orejas caídas
    ctx.fillStyle = '#4a7a3a'; ctx.strokeStyle = o; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(-4, -19, 5, 7, -0.3, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f.skin; ctx.beginPath(); ctx.moveTo(-3, -27); ctx.lineTo(-9, -25); ctx.lineTo(-4, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8d86a'; ctx.fillRect(2, -26.5, 1.6, 1.6);
  } else if (id === 'veilbound') {
    // capucha rígida sin rostro, dos hendiduras de luz fría
    ctx.fillStyle = f.cloth; ctx.strokeStyle = o; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-7, -20); ctx.quadraticCurveTo(-7, -34, 1, -33); ctx.quadraticCurveTo(8, -31, 7, -20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a0a12'; ctx.beginPath(); ctx.arc(1, -25, 4.2, 0, 7); ctx.fill();
    ctx.fillStyle = f.accent; ctx.fillRect(1, -26, 2.5, 0.9); ctx.fillRect(-1.8, -26, 1.8, 0.9);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawRunner(ctx, f, sw, o) {
  // pañuelo + daga corta
  ctx.fillStyle = f.main; ctx.beginPath(); ctx.moveTo(-5, -28); ctx.lineTo(5, -29); ctx.lineTo(-9, -24); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(4, -15); ctx.rotate(-0.6 + sw * 1.6);
  ctx.strokeStyle = o; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(5, 0); ctx.stroke();
  ctx.strokeStyle = '#d8dde3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(13, 0); ctx.stroke();
  ctx.restore();
}
function drawSpear(ctx, f, sw, o) {
  // casco + escudo redondo + lanza
  ctx.fillStyle = '#a9b0b8'; ctx.strokeStyle = o; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, -26, 5.6, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.main; ctx.fillRect(-1, -35, 2, 4);
  const thrust = sw * 8;
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-10 + thrust, -14); ctx.lineTo(18 + thrust, -16); ctx.stroke();
  ctx.fillStyle = '#e3e7ea'; ctx.beginPath(); ctx.moveTo(18 + thrust, -19); ctx.lineTo(25 + thrust, -16.3); ctx.lineTo(18 + thrust, -13.5); ctx.fill();
  ctx.fillStyle = f.main; ctx.strokeStyle = o; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(-3, -13, 6.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.light; ctx.beginPath(); ctx.arc(-3, -13, 2, 0, 7); ctx.fill();
}
function drawArcher(ctx, f, sw, o) {
  // capucha + carcaj + arco
  ctx.fillStyle = f.dark; ctx.beginPath(); ctx.arc(0, -26, 6, Math.PI * 0.9, Math.PI * 2.05); ctx.lineTo(-6, -22); ctx.fill();
  ctx.fillStyle = '#7a5530'; ctx.fillRect(-9, -21, 3.5, 11);
  ctx.fillStyle = f.light; ctx.fillRect(-9, -23, 1.2, 3); ctx.fillRect(-7, -23, 1.2, 3);
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(5, -15, 9, -1.2, 1.2); ctx.stroke();
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 0.8;
  const pull = (1 - sw) * 0;
  ctx.beginPath(); ctx.moveTo(5 + 9 * Math.cos(-1.2), -15 + 9 * Math.sin(-1.2)); ctx.lineTo(3 - sw * 3 + pull, -15);
  ctx.lineTo(5 + 9 * Math.cos(1.2), -15 + 9 * Math.sin(1.2)); ctx.stroke();
}
function drawGuardian(ctx, f, sw, o) {
  // armadura pesada, yelmo cerrado, escudo torre, maza
  ctx.fillStyle = '#8d949c'; ctx.strokeStyle = o; ctx.lineWidth = 1.4;
  roundRect(ctx, -7, -21, 14, 9, 3); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9aa2aa'; ctx.beginPath(); ctx.arc(0, -25.5, 6.2, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = o; ctx.fillRect(0, -27, 6, 1.6);
  ctx.fillStyle = f.main; ctx.beginPath(); ctx.moveTo(-2, -32); ctx.quadraticCurveTo(-9, -36, -12, -30); ctx.lineTo(-3, -30); ctx.fill();
  ctx.save(); ctx.translate(3, -18); ctx.rotate(-1.4 + sw * 2.0);
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, 0); ctx.stroke();
  ctx.fillStyle = '#6f767d'; ctx.beginPath(); ctx.arc(14, 0, 3.6, 0, 7); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = f.main; ctx.strokeStyle = o; ctx.lineWidth = 1.6;
  roundRect(ctx, 4, -24, 7, 20, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = f.light; ctx.fillRect(6.5, -19, 2, 10);
}

// ---- marcadores v3 (procedurales) ----
function drawScoutMark(ctx, f, o) {
  // pañuelo largo al viento: se lee más ligero que la infantería
  ctx.strokeStyle = f.light; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-4, -27); ctx.quadraticCurveTo(-12, -28, -15, -24); ctx.stroke();
}
function drawMount(ctx, f, walk, o) {
  // montura simple bajo el jinete (caballo / jabalí / peña según raza: solo color)
  ctx.fillStyle = f.dark; ctx.strokeStyle = o; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(0, -6, 13, 5.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(13, -11, 4.5, 3.2, -0.5, 0, 7); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2.4; ctx.beginPath();
  for (const lx of [-9, -4, 5, 10]) { ctx.moveTo(lx, -2); ctx.lineTo(lx + walk * 3 * (lx > 0 ? 1 : -1), 4); }
  ctx.stroke();
}
function drawMage(ctx, f, sw, o) {
  // capucha alta + bastón con orbe que brilla al lanzar
  ctx.fillStyle = f.dark; ctx.beginPath(); ctx.moveTo(-6, -24); ctx.lineTo(0, -38); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5b3a1e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(7, -2); ctx.lineTo(9, -30); ctx.stroke();
  ctx.fillStyle = f.accent; ctx.globalAlpha = 0.6 + 0.4 * sw;
  ctx.beginPath(); ctx.arc(9, -32, 3 + sw * 2, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
function drawSiege(ctx, f, sw, o) {
  // armazón de madera con brazo de lanzamiento (dibujado delante del servidor)
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(22, 2); ctx.moveTo(8, 2); ctx.lineTo(13, -12); ctx.lineTo(18, 2); ctx.stroke();
  ctx.save(); ctx.translate(13, -12); ctx.rotate(-0.9 + sw * 1.6);
  ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, 0); ctx.stroke();
  ctx.fillStyle = '#8d949c'; ctx.beginPath(); ctx.arc(-15, 0, 3, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = f.main; ctx.strokeStyle = o; ctx.lineWidth = 1.2;
  for (const wx of [7, 19]) { ctx.beginPath(); ctx.arc(wx, 2, 3.5, 0, 7); ctx.fill(); ctx.stroke(); }
}

class Projectile {
  constructor(from, target, dmg) {
    this.side = from.side; this.target = target; this.dmg = dmg; this.src = from;
    this.x = from.x + from.dir * 14; this.y = from.y - from.t.h * 0.55;
    this.sx = this.x; this.sy = this.y; this.p = 0;
    const dist = Math.abs(target.x - this.x);
    this.dur = Math.max(0.18, dist / 520);
    this.tx = target.x; this.ty = target.y - target.t.h * 0.45;
    this.dead = false; this.color = from.f.light; this.kind = from.f.proj; this.spin = 0;
    if (typeof SFX !== 'undefined' && this.kind) SFX.play('proj_' + this.kind, 0.45);
  }
  update(dt, game) {
    if (!this.target.dead) { this.tx = this.target.x; this.ty = this.target.y - this.target.t.h * 0.45; }
    this.p += dt / this.dur;
    const k = Math.min(1, this.p);
    this.px = this.x; this.py = this.y;
    this.x = this.sx + (this.tx - this.sx) * k;
    this.y = this.sy + (this.ty - this.sy) * k - Math.sin(k * Math.PI) * 22;
    if (this.p >= 1) {
      this.dead = true;
      if (this.kind) FX.impact(this.kind, this.x, this.y);
      if (!this.target.dead) game.hit(this.src, this.target, this.dmg);
    }
  }
  draw(ctx) {
    const a = Math.atan2(this.y - (this.py ?? this.y), this.x - (this.px ?? this.x - 1));
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(a);
    // FX v3 Deidara: sprite si existe; stone sigue girando
    const spr = (typeof art === 'function' && this.kind) ? art('fx:proj:' + this.kind) : null;
    if (spr) {
      if (this.kind === 'stone') ctx.rotate(this.p * 10);
      ctx.drawImage(spr, -spr.width / 2, -spr.height / 2);
      ctx.restore(); return;
    }
    if (this.kind === 'moon') { // flecha plateada con estela
      ctx.fillStyle = 'rgba(200,240,255,0.4)'; ctx.beginPath(); ctx.ellipse(-7, 0, 9, 2.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(4, 0); ctx.stroke();
      ctx.fillStyle = '#bff7dc'; ctx.beginPath(); ctx.moveTo(4, -2.5); ctx.lineTo(9, 0); ctx.lineTo(4, 2.5); ctx.fill(); ctx.restore(); return;
    }
    if (this.kind === 'bolt') { // virote corto y pesado
      ctx.strokeStyle = '#4a3020'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(3, 0); ctx.stroke();
      ctx.fillStyle = '#8d949c'; ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(8, 0); ctx.lineTo(3, 3); ctx.fill(); ctx.restore(); return;
    }
    if (this.kind === 'bone') { // hueso girando
      ctx.rotate(this.p * 16);
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
      ctx.fillStyle = '#e8dcc0'; for (const x of [-5, 5]) { ctx.beginPath(); ctx.arc(x, -1.5, 1.8, 0, 7); ctx.arc(x, 1.5, 1.8, 0, 7); ctx.fill(); }
      ctx.restore(); return;
    }
    if (this.kind === 'stone') { // canto (Thraghul)
      ctx.rotate(this.p * 10); ctx.fillStyle = '#8a8070'; ctx.strokeStyle = '#2a2418'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); return;
    }
    if (this.kind === 'calx') { // virote blanquecino (Ossari)
      ctx.strokeStyle = '#f0ece0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(4, 0); ctx.stroke();
      ctx.fillStyle = '#9ad0c0'; ctx.beginPath(); ctx.moveTo(4, -2.5); ctx.lineTo(8, 0); ctx.lineTo(4, 2.5); ctx.fill(); ctx.restore(); return;
    }
    if (this.kind === 'mire') { // odre de baba (Ghorvak)
      ctx.fillStyle = 'rgba(120,200,90,0.35)'; ctx.beginPath(); ctx.ellipse(-6, 0, 7, 2.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6aa04a'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill(); ctx.restore(); return;
    }
    if (this.kind === 'wail') { // «silencio» cian (Velados)
      ctx.fillStyle = 'rgba(168,224,240,0.35)'; ctx.beginPath(); ctx.ellipse(-8, 0, 11, 2.2, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#cfe8f0'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.restore(); return;
    }
    ctx.strokeStyle = '#3b2a18'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(3, 0); ctx.stroke();
    ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.moveTo(3, -2); ctx.lineTo(7, 0); ctx.lineTo(3, 2); ctx.fill();
    ctx.fillStyle = this.color; ctx.fillRect(-10, -1.5, 3, 3);
    ctx.restore();
  }
}
