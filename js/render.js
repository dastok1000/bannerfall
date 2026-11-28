// Dibujo: escena, HUD, menú y pantallas
const R = {
  font(px, w = 'bold') { return `${w} ${px}px "Trebuchet MS", Verdana, sans-serif`; },
  txt(ctx, s, x, y, px, color, align = 'center', stroke = true, w = 'bold') {
    ctx.font = this.font(px, w); ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (stroke) { ctx.lineWidth = Math.max(2, px / 6); ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  },
  fmtTime(t) { t = Math.ceil(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); },
  iconGame: { players: [{ chargeT: 0 }, { chargeT: 0 }], time: 0 },
  // icono de unidad: sprite ajustado a una caja (bw×bh) con los pies en (x, y); si no hay PNG, marcador
  // tint: 0/1 = usar sprite teñido de ese bando (en partida); undefined = neutro (menús)
  icon(ctx, raceIdx, typeIdx, x, y, bw, bh, flip = false, tint) {
    const race = raceAt(raceIdx), t = UNIT_TYPES[typeIdx], spr = unitSprite(race.id, t.key, tint, false);
    ctx.save(); ctx.translate(x, y);
    if (spr) {
      const k = Math.min(bw / spr.img.width, bh / spr.img.height), w = spr.img.width * k, h = spr.img.height * k;
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(spr.img, -w / 2, -h, w, h);
    } else {
      const side = flip ? 1 : 0, types = raceUnitTypes(race);
      const u = new Unit(side, typeIdx, 0, makeFaction(race, side), types); u.x = 0; u.y = -4; u.state = 'idle';
      const sc = bh / (t.h * 1.1); ctx.scale(sc, sc); u.draw(ctx, this.iconGame);
    }
    ctx.restore();
  },
};

function drawScene(ctx, game, bg, opts = {}) {
  ctx.drawImage(bg, 0, 0);
  // resaltado de carril seleccionado
  if (!opts.noCursor) for (const p of game.players) {
    const f = game.fac[p.side], y = FIELD_TOP + p.lane * LANE_H;
    const gx0 = p.side === 0 ? FIELD_LEFT : FIELD_RIGHT, gx1 = p.side === 0 ? FIELD_LEFT + 520 : FIELD_RIGHT - 520;
    const gr = ctx.createLinearGradient(gx0, 0, gx1, 0);
    gr.addColorStop(0, hexA(f.main, 0.45)); gr.addColorStop(1, hexA(f.main, 0));
    ctx.fillStyle = gr; ctx.fillRect(Math.min(gx0, gx1), y + 2, 520, LANE_H - 2);
    ctx.strokeStyle = hexA(f.light, 0.8); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx0, y + 2); ctx.lineTo(gx1, y + 2); ctx.moveTo(gx0, y + LANE_H); ctx.lineTo(gx1, y + LANE_H); ctx.stroke();
    // flecha-cursor sobre la muralla
    const ax = p.side === 0 ? 30 : W - 30, ay = y + LANE_H / 2, d = p.side === 0 ? 1 : -1, pulse = Math.sin(game.time * 8) * 3;
    ctx.fillStyle = f.light; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax - 14 * d + pulse * d, ay - 12); ctx.lineTo(ax + 14 * d + pulse * d, ay); ctx.lineTo(ax - 14 * d + pulse * d, ay + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // unidades ordenadas por profundidad
  const list = game.units.slice().sort((a, b) => a.y - b.y);
  for (const c of game.corpses || []) drawCorpse(ctx, c);
  for (const u of list) u.draw(ctx, game);
  for (const pr of game.projectiles) pr.draw(ctx);
  FX.draw(ctx);
  // velo de pavor (encima del campo, debajo del HUD)
  const dkV = Math.max(game.dreadK ? game.dreadK[0] : 0, game.dreadK ? game.dreadK[1] : 0);
  const veil = art('fx:dread:veil');
  if (veil && dkV > 0.02) {
    ctx.save(); ctx.globalAlpha = dkV * 0.85;
    ctx.drawImage(veil, 0, 0, W, H);
    ctx.restore();
  }
}

// cadáver con animación de muerte (frames <rol>_death_NN); se desvanece al final
function drawCorpse(ctx, c) {
  const fr = c.frames[Math.min(c.frames.length - 1, Math.floor(c.t / c.dur * c.frames.length))];
  ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.d, 1);
  ctx.globalAlpha = c.t > c.dur ? Math.max(0, 1 - (c.t - c.dur) / 0.6) : 1;
  const w = fr.img.width * (c.h / fr.img.height);
  ctx.drawImage(fr.img, -w / 2, -c.h + 2, w, c.h); ctx.restore();
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}

function drawTopHUD(ctx, game) {
  const F = game.fac, camp = game.mode === 'campaign';
  const frame = art('barFrame'), f1 = art('barFill1'), f2 = art('barFill2'), useArt = frame && f1 && f2;
  const bk = 0.75, fx = W / 2 - BAR_TRACK.w * bk / 2, fy = -1;
  const x0 = useArt ? fx + BAR_TRACK.x * bk : 270, x1 = useArt ? x0 + BAR_TRACK.tw * bk : W - 270;
  const y = useArt ? fy + BAR_TRACK.y * bk : 16, h = useArt ? BAR_TRACK.th * bk : 28;
  const mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
  const pos = mid + (game.territory / TERRITORY_MAX) * half;
  // placas laterales con la raza (estandarte de Tobi si existe)
  for (const side of [0, 1]) {
    const f = F[side], px = side === 0 ? 8 : W - 8 - 250;
    const gr = ctx.createLinearGradient(px, 0, px + 250, 0);
    gr.addColorStop(side ? 1 : 0, hexA(f.dark, 0.95)); gr.addColorStop(side ? 0 : 1, hexA(f.dark, 0.35));
    ctx.fillStyle = gr; roundRect(ctx, px, 6, 250, 50, 10); ctx.fill();
    ctx.strokeStyle = hexA(f.main, 0.9); ctx.lineWidth = 2; roundRect(ctx, px, 6, 250, 50, 10); ctx.stroke();
    const bimg = art('banner:' + raceAt(game.races[side]).id);
    if (bimg) drawFit(ctx, bimg, side === 0 ? px + 26 : px + 224, 58, 40, 56);
    else R.icon(ctx, game.races[side], UT.unique, side === 0 ? px + 28 : px + 222, 53, 46, 46, side === 1, side);
    const tx = side === 0 ? px + 56 : px + 194, al = side === 0 ? 'left' : 'right';
    R.txt(ctx, f.name.toUpperCase(), tx, 24, 20, f.light, al);
    const who = camp ? (side === 0 ? 'Tú' : `IA · ${DIFF_TXT(game.ai[1] ? game.ai[1].diff : 0.5)}`) : (side === 0 ? 'Jugador 1' : 'Jugador 2');
    R.txt(ctx, who, tx, 43, 12, '#e9dfc8', al, false, 'normal');
  }
  if (!useArt) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, x0 - 6, y - 6, x1 - x0 + 12, h + 12, 10); ctx.fill(); }
  ctx.save(); roundRect(ctx, x0, y, x1 - x0, h, useArt ? 3 : 7); ctx.clip();
  if (useArt) {
    ctx.fillStyle = '#1a1a1c'; ctx.fillRect(x0, y, x1 - x0, h);
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y, pos - x0, h); ctx.clip(); ctx.drawImage(f1, x0, y, x1 - x0, h); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(pos, y, x1 - pos, h); ctx.clip(); ctx.drawImage(f2, x0, y, x1 - x0, h); ctx.restore();
  } else {
    let g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, F[0].light); g.addColorStop(0.55, F[0].main); g.addColorStop(1, F[0].dark);
    ctx.fillStyle = g; ctx.fillRect(x0, y, pos - x0, h);
    g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, F[1].light); g.addColorStop(0.55, F[1].main); g.addColorStop(1, F[1].dark);
    ctx.fillStyle = g; ctx.fillRect(pos, y, x1 - pos, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 1; i < 10; i++) ctx.fillRect(x0 + (x1 - x0) * i / 10 - 1, y, 2, h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x0, y + 2, x1 - x0, 5);
  }
  // brillo animado en el frente
  const shine = ctx.createLinearGradient(pos - 30, 0, pos + 30, 0);
  shine.addColorStop(0, 'rgba(255,255,255,0)'); shine.addColorStop(0.5, 'rgba(255,255,255,0.35)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine; ctx.fillRect(pos - 30, y, 60, h);
  if (game.terrFlash > 0) { ctx.fillStyle = `rgba(255,255,255,${game.terrFlash * 0.5})`; ctx.fillRect(x0, y, x1 - x0, h); }
  ctx.restore();
  if (useArt) ctx.drawImage(frame, fx, fy, BAR_TRACK.w * bk, BAR_TRACK.h * bk);
  else { ctx.strokeStyle = '#1b140c'; ctx.lineWidth = 3; roundRect(ctx, x0, y, x1 - x0, h, 7); ctx.stroke(); }
  ctx.fillStyle = '#fff'; ctx.fillRect(mid - 1, y - 4, 2, h + 8);
  // estandarte marcador (mástil + banderola del que va ganando)
  const lead = game.territory > 0 ? F[0] : game.territory < 0 ? F[1] : null;
  ctx.strokeStyle = '#2b1e12'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(pos, y - 8); ctx.lineTo(pos, y + h + 8); ctx.stroke();
  ctx.fillStyle = lead ? lead.light : '#f5efe0'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pos, y - 8); ctx.lineTo(pos + 10, y + h / 2); ctx.lineTo(pos, y + h + 8); ctx.lineTo(pos - 10, y + h / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  // etiquetas de lado: el color que avanza desde tu extremo es tu territorio
  const lab = camp ? ['TÚ', 'IA'] : ['J1', 'J2'];
  for (const s of [0, 1]) {
    const lx = s === 0 ? x0 - 22 : x1 + 22;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; roundRect(ctx, lx - 17, y + h / 2 - 11, 34, 22, 6); ctx.fill();
    ctx.strokeStyle = F[s].main; ctx.lineWidth = 2; roundRect(ctx, lx - 17, y + h / 2 - 11, 34, 22, 6); ctx.stroke();
    R.txt(ctx, lab[s], lx, y + h / 2, 12, F[s].light, 'center', false);
  }
  const pct = Math.round(Math.abs(game.territory));
  R.txt(ctx, game.territory > 0 ? `${pct}%` : '', x0 + 30, y + h / 2, 14, '#fff', 'center', true);
  R.txt(ctx, game.territory < 0 ? `${pct}%` : '', x1 - 30, y + h / 2, 14, '#fff', 'center', true);
  const low = game.timeLeft < 20 && !game.over, ty = useArt ? 74 : y + h + 19;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; roundRect(ctx, mid - 52, ty - 13, 104, 26, 8); ctx.fill();
  const hasT = art('icon:timer');
  if (hasT) drawIcon(ctx, 'timer', mid - 34, ty, 20);
  R.txt(ctx, R.fmtTime(game.timeLeft), mid + (hasT ? 9 : 0), ty, 20, low && Math.floor(game.time * 4) % 2 ? '#ff6b5a' : '#fff');
}

function drawPlayerPanel(ctx, game, side) {
  const p = game.players[side], f = game.fac[side], types = game.types[side];
  const px = side === 0 ? 10 : W / 2 + 5, pw = W / 2 - 15, py = FIELD_BOTTOM + 6, ph = H - FIELD_BOTTOM - 12;
  ctx.fillStyle = hexA(f.dark, 0.7); roundRect(ctx, px, py, pw, ph, 10); ctx.fill();
  ctx.strokeStyle = p.flash > 0 ? '#ff5a4a' : hexA(f.main, 0.9); ctx.lineWidth = 2; roundRect(ctx, px, py, pw, ph, 10); ctx.stroke();
  // v3: 8 cartas en rejilla 4×2 (36 px) para que quepan nombre/stats en la barra de ambos jugadores
  const cols = Math.ceil(types.length / 2), cardW = 36, gap = 3, cardsW = cols * (cardW + gap) - gap;
  const cx0 = side === 0 ? px + 8 : px + pw - 8 - cardsW, cy0 = py + 3;
  types.forEach((t, i) => {
    const x = cx0 + (i % cols) * (cardW + gap), cy = cy0 + Math.floor(i / cols) * (cardW + gap), sel = i === p.sel, cd = p.cds[i];
    const bg = ctx.createLinearGradient(0, cy, 0, cy + cardW);
    bg.addColorStop(0, sel ? hexA(f.light, 0.55) : 'rgba(0,0,0,0.35)'); bg.addColorStop(1, sel ? hexA(f.main, 0.35) : 'rgba(0,0,0,0.6)');
    ctx.fillStyle = bg; roundRect(ctx, x, cy, cardW, cardW, 8); ctx.fill();
    ctx.save(); roundRect(ctx, x, cy, cardW, cardW, 8); ctx.clip();
    R.icon(ctx, game.races[side], i, x + cardW / 2, cy + cardW - 4, cardW - 8, cardW - 10, side === 1, side);
    if (p.locked[i]) {
      ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(x, cy, cardW, cardW);
      R.txt(ctx, 'BLOQ.', x + cardW / 2, cy + cardW / 2, 9, '#bfb5a0', 'center', false);
    } else if (cd > 0) {
      const k = cd / t.cd;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, cy + cardW * (1 - k), cardW, cardW * k);
      R.txt(ctx, cd.toFixed(1), x + cardW / 2, cy + cardW / 2, 12, '#fff');
    }
    ctx.restore();
    ctx.strokeStyle = sel ? '#fff' : hexA(f.main, 0.7); ctx.lineWidth = sel ? 3 : 1.5;
    roundRect(ctx, x, cy, cardW, cardW, 8); ctx.stroke();
  });
  // velo de pavor (Los Velados) sobre la barra del bando afectado
  const dk = game.dreadK ? game.dreadK[side] : 0;
  if (dk > 0) {
    ctx.fillStyle = `rgba(40,40,60,${0.35 * dk})`; roundRect(ctx, px, py, pw, ph, 10); ctx.fill();
    R.txt(ctx, 'PAVOR', side === 0 ? px + pw - 12 : px + pw - cardsW - 24, py + 12, 12, hexA('#cfe8f0', 0.5 + 0.5 * dk), 'right', true);
  }
  const t = types[p.sel];
  const ix = side === 0 ? cx0 + cardsW + 16 : px + 14;
  R.txt(ctx, t.name, ix, py + 12, 17, f.light, 'left');
  ctx.font = R.font(17); const nw = ctx.measureText(t.name).width;
  R.txt(ctx, `${t.role}${t.traitTxt ? ' · ' + t.traitTxt : ''}`, ix + nw + 8, py + 13, 11, '#e9dfc8', 'left', false, 'normal');
  const alc = t.range > 0 ? `${t.range}` : 'cuerpo';
  if (art('icon:health')) {
    let sx = ix;
    for (const [ic, v] of [['health', t.hp], ['armor', t.armor], ['attack', t.dmg], ['speed', t.speed], ['range', alc], ['timer', t.cd + 's']]) {
      drawIcon(ctx, ic, sx + 7, py + 32, 15);
      R.txt(ctx, String(v), sx + 16, py + 32, 12, '#f2ead8', 'left', false, 'normal');
      ctx.font = R.font(12, 'normal'); sx += 26 + ctx.measureText(String(v)).width;
    }
  } else R.txt(ctx, `PV ${t.hp}  Arm ${t.armor}  Daño ${t.dmg}  Vel ${t.speed}  Alc ${alc}  Rec ${t.cd}s`, ix, py + 32, 12, '#f2ead8', 'left', false, 'normal');
  const bw = 200, bx = ix, by = py + 46, bh = 14;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; roundRect(ctx, bx, by, bw, bh, 6); ctx.fill();
  const ready = p.charge >= 1 && p.chargeT <= 0;
  const k = p.chargeT > 0 ? p.chargeT / CHARGE_DURATION : p.charge;
  ctx.fillStyle = p.chargeT > 0 ? '#ff7a3a' : ready ? (Math.floor(game.time * 5) % 2 ? '#fff6a8' : f.light) : f.main;
  roundRect(ctx, bx, by, Math.max(6, bw * k), bh, 6); ctx.fill();
  const camp = game.mode === 'campaign', isAI = !!game.ai[side];
  const ck = isAI ? 'IA' : TH(camp ? 'E/Shift' : side === 0 ? 'E' : 'Shift Der.', 'Carga');
  const label = p.chargeT > 0 ? '¡CARGANDO!' : ready ? `¡CARGA LISTA! [${ck}]` : `Carga [${ck}]`;
  R.txt(ctx, label, bx + bw + 8, by + bh / 2, 13, ready || p.chargeT > 0 ? '#fff6a8' : '#ddd', 'left');
  const hint = isAI ? `Rival controlado por la IA · ${DIFF_TXT(game.ai[side].diff)}` : TH(
    camp ? 'WASD o flechas · Espacio/Enter sacar' : side === 0 ? 'W/S carril · A/D unidad · Espacio sacar' : '↑/↓ carril · ←/→ unidad · Enter sacar',
    camp ? 'Flechas: carril y unidad · Sacar · Carga' : 'Flechas: carril y unidad · Sacar · Carga'
  );
  R.txt(ctx, hint, ix, py + 74, 11, '#bfb5a0', 'left', false, 'normal');
  R.txt(ctx, `Bajas ${p.kills}  ·  Brechas ${p.breaches}`, side === 0 ? px + pw - 12 : px + pw - cardsW - 24, py + 74, 11, '#bfb5a0', 'right', false, 'normal');
}

function dim(ctx, a = 0.6) { ctx.fillStyle = `rgba(8,8,14,${a})`; ctx.fillRect(0, 0, W, H); }

function drawBannerTitle(ctx, x, y, size, time, facs) {
  facs = facs || FACTIONS;
  // estandartes cruzados
  for (const s of [-1, 1]) {
    const f = facs[s < 0 ? 0 : 1], bx = x + s * (size * 4.1), wave = Math.sin(time * 3 + s) * 4;
    ctx.strokeStyle = '#3b2a18'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, y + 50); ctx.lineTo(bx, y - 70); ctx.stroke();
    ctx.fillStyle = f.main; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, y - 66); ctx.quadraticCurveTo(bx + s * -30, y - 66 + wave, bx - s * 56, y - 60);
    ctx.lineTo(bx - s * 46, y - 40); ctx.lineTo(bx - s * 56, y - 20 + wave); ctx.quadraticCurveTo(bx - s * 30, y - 24, bx, y - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = f.light; ctx.beginPath(); ctx.arc(bx - s * 24, y - 43, 7, 0, 7); ctx.fill();
  }
  R.txt(ctx, 'BANNERFALL', x, y, size, '#f5e2b0');
}

function drawMenu(ctx, menu, time) {
  dim(ctx, 0.55);
  const t2 = Math.floor(time / 4);
  const nR = RACES.length, facs = [RACES[t2 % nR], RACES[(t2 + 3) % nR]];
  const title = art('title');
  if (title) drawFit(ctx, title, W / 2, 268 + Math.sin(time * 1.5) * 3, 470, 268);
  else drawBannerTitle(ctx, W / 2, 170, 86, time, facs);
  R.txt(ctx, TH(
    `Batalla de carriles · ${RACES.length} razas · campaña contra la IA o 2 jugadores en un teclado`,
    `Batalla de carriles · ${RACES.length} razas · campaña contra la IA o 2 jugadores en el mismo móvil`
  ), W / 2, 284, 18, '#d9cfb8', 'center', true, 'normal');
  // desfile de las razas jugables (7 en v3), repartidas a lo ancho bajo el menú
  const nP = RACES.length, step = (W - 220) / Math.max(1, nP - 1);
  RACES.forEach((r, i) => {
    const bob = Math.sin(time * 3 + i) * 3, bx = 110 + i * step;
    const b = art('banner:' + r.id);
    if (b) drawFit(ctx, b, bx, 560 + bob, 70, 96, 0.9);
    R.icon(ctx, i, UT.unique, bx, 640 - bob, 64, 64, i >= nP / 2);
    R.txt(ctx, r.name, bx, 662, 14, r.light);
  });
  menu.opts.forEach((o, i) => {
    const y = 350 + i * 62, sel = menu.sel === i;
    ctx.fillStyle = sel ? 'rgba(232,163,58,0.92)' : 'rgba(0,0,0,0.62)';
    roundRect(ctx, W / 2 - 230, y - 25, 460, 50, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#fff' : '#6a5a40'; ctx.lineWidth = 2; roundRect(ctx, W / 2 - 230, y - 25, 460, 50, 12); ctx.stroke();
    if (o.icon) drawIcon(ctx, o.icon, W / 2 - 196, y, 34);
    R.txt(ctx, o.label, W / 2 + 10, y - (o.sub ? 7 : 0), 22, sel ? '#2a1704' : '#f2ead8', 'center', !sel);
    if (o.sub) R.txt(ctx, TH(o.sub, o.subT || o.sub), W / 2 + 10, y + 13, 12, sel ? '#4a2a08' : '#bfb5a0', 'center', false, 'normal');
  });
  R.txt(ctx, TH('W/S o ↑/↓ para elegir · Espacio o Enter para aceptar', 'Usa las flechas para elegir · Toca OK para aceptar'), W / 2, 610, 15, '#bfb5a0', 'center', true, 'normal');
  if (menu.msg > 0) R.txt(ctx, menu.msgTxt || '', W / 2, 640, 16, '#ffb86b');
  R.txt(ctx, 'v3 · 7 jugables + Velados · Eclipse', W - 16, H - 16, 12, '#7a7466', 'right', false, 'normal');
}

// Selección de raza: J1 (A/D o W/S + Espacio) y J2 (←/→ o ↑/↓ + Enter)
function drawRaceSelect(ctx, sel, time) {
  dim(ctx, 0.78);
  R.txt(ctx, sel.solo ? 'CAMPAÑA · ELIGE TU RAZA' : 'ELIGE TU RAZA', W / 2, 52, 44, '#f5e2b0');
  R.txt(ctx, sel.solo
    ? TH('A/D o ←/→ elegir  ·  Espacio/Enter confirmar  ·  Esc volver', 'Flechas: elegir raza  ·  Toca OK para confirmar  ·  Atrás para volver')
    : TH('J1: A/D + Espacio   ·   J2: ←/→ + Enter   ·   E / Shift der. cancelar   ·   Esc volver',
         'J1 y J2: flechas para elegir  ·  Toca OK de cada lado para confirmar  ·  Atrás para volver'), W / 2, 92, 15, '#d9cfb8', 'center', true, 'normal');
  // v3: 7 cartas (170 px). Textos envueltos dentro de la carta para no solapar (QA Kisame)
  const nR = RACES.length, gap = 8, cw = Math.floor((W - 40 - (nR - 1) * gap) / nR), ch = 470, x0 = (W - (nR * cw + (nR - 1) * gap)) / 2, y0 = 120;
  RACES.forEach((r, i) => {
    const x = x0 + i * (cw + gap), y = y0;
    const by = [0, 1].filter(s => sel.idx[s] === i);
    const takenBy = [0, 1].filter(s => sel.ok[s] && sel.idx[s] === i);
    const g = ctx.createLinearGradient(0, y, 0, y + ch);
    g.addColorStop(0, hexA(r.main, 0.55)); g.addColorStop(0.45, hexA(r.dark, 0.9)); g.addColorStop(1, 'rgba(10,8,6,0.95)');
    ctx.fillStyle = g; roundRect(ctx, x, y, cw, ch, 12); ctx.fill();
    const bimg = art('banner:' + r.id);
    if (bimg) drawFit(ctx, bimg, x + cw / 2, y + 220, 130, 130, by.length ? 0.32 : 0.18);
    ctx.lineWidth = by.length ? 4 : 2; ctx.strokeStyle = by.length ? '#fff' : hexA(r.main, 0.8);
    roundRect(ctx, x, y, cw, ch, 12); ctx.stroke();
    ctx.fillStyle = r.main; ctx.fillRect(x + 10, y + 12, cw - 20, 4);
    R.txt(ctx, r.name.toUpperCase(), x + cw / 2, y + 36, 22, r.light);
    wrapTxt(ctx, r.title, x + cw / 2, y + 60, cw - 14, 11, 13, '#f2ead8', 'center', 2);
    // tanque · única · distancia
    const bob = by.length ? Math.sin(time * 5) * 2 : 0;
    R.icon(ctx, i, UT.tank, x + 42, y + 208 + bob, 70, 84);
    R.icon(ctx, i, UT.ranged, x + cw - 36, y + 208, 56, 64);
    R.icon(ctx, i, UT.unique, x + cw / 2, y + 214 - bob, 84, 104);
    // nombres de las 8 unidades (única resaltada)
    const types = raceUnitTypes(r);
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; roundRect(ctx, x + 6, y + 222, cw - 12, types.length * 13 + 8, 7); ctx.fill();
    types.forEach((t, k) => { const u = t.key === 'unique'; fitTxt(ctx, t.name, x + 12, y + 233 + k * 13, cw - 24, 10, u ? r.light : '#efe6d2', u ? 'bold' : 'normal'); });
    const yb = y + 222 + types.length * 13 + 22;
    const nb = wrapTxt(ctx, r.blurb.join(' '), x + cw / 2, yb, cw - 14, 10, 13, '#e9dfc8', 'center', 5);
    wrapTxt(ctx, r.modTxt, x + cw / 2, yb + nb * 13 + 8, cw - 14, 10, 12, r.light, 'center', 5, 'bold');
    // marcadores de jugador
    for (const s of by) {
      const mx = s === 0 ? x + 20 : x + cw - 20, ok = sel.ok[s], col = FACTIONS[s].light;
      ctx.fillStyle = ok ? col : 'rgba(0,0,0,0.7)'; ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, y + 100, 14, 0, 7); ctx.fill(); ctx.stroke();
      R.txt(ctx, 'J' + (s + 1), mx, y + 100, 12, ok ? '#1a1206' : col, 'center', !ok);
    }
    if (takenBy.length) {
      ctx.fillStyle = hexA(FACTIONS[takenBy[0]].dark, 0.85); roundRect(ctx, x + cw / 2 - 60, y + 118, 120, 26, 8); ctx.fill();
      R.txt(ctx, takenBy.length > 1 ? '¡ESPEJO!' : `¡J${takenBy[0] + 1} LISTO!`, x + cw / 2, y + 131, 14, '#fff6a8');
    }
  });
  if (sel.warn > 0) R.txt(ctx, 'Esa raza ya está elegida por el otro jugador', W / 2, 622, 18, '#ffb86b');
  if (sel.solo) {
    R.txt(ctx, `Tu raza: ${RACES[sel.idx[0]].name}${sel.ok[0] ? ' ✔' : ''}`, W / 2, 652, 22, FACTIONS[0].light);
    R.txt(ctx, 'Conquista el mapa territorio a territorio · toma las 3 capitales rivales · tienda entre batallas', W / 2, 688, 15, '#d9cfb8', 'center', true, 'normal');
    return;
  }
  const st = s => sel.ok[s] ? `J${s + 1}: ${RACES[sel.idx[s]].name} ✔` : `J${s + 1}: eligiendo…`;
  R.txt(ctx, st(0), W / 2 - 200, 660, 20, FACTIONS[0].light);
  R.txt(ctx, st(1), W / 2 + 200, 660, 20, FACTIONS[1].light);
  if (sel.ok[0] && sel.ok[1]) R.txt(ctx, '¡A LA BATALLA!', W / 2, 700, 22, '#fff6a8');
}

// texto envuelto a un ancho (máx. maxL líneas); devuelve nº de líneas dibujadas
function wrapTxt(ctx, s, x, y, w, px, lh, color, align = 'center', maxL = 9, weight = 'normal') {
  ctx.font = R.font(px, weight); const lines = []; let line = '';
  for (const word of String(s).split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > w && line) { lines.push(line); line = word; } else line = t;
  }
  if (line) lines.push(line);
  lines.slice(0, maxL).forEach((l, k) => R.txt(ctx, l, x, y + k * lh, px, color, align, false, weight));
  return Math.min(lines.length, maxL);
}
// una línea que se encoge si no cabe
function fitTxt(ctx, s, x, y, w, px, color, weight = 'normal') {
  let p = px; ctx.font = R.font(p, weight);
  while (p > 7 && ctx.measureText(s).width > w) { p -= 0.5; ctx.font = R.font(p, weight); }
  R.txt(ctx, s, x, y, p, color, 'left', false, weight);
}

function drawControls(ctx) {
  dim(ctx, 0.8);
  R.txt(ctx, 'CONTROLES', W / 2, 90, 44, '#f5e2b0');
  const rows = TH([
    ['', 'JUGADOR 1 (izquierda)', 'JUGADOR 2 (derecha)'],
    ['Cambiar carril', 'W / S', '↑ / ↓'],
    ['Cambiar unidad', 'A / D', '← / →'],
    ['Sacar unidad', 'Espacio', 'Enter'],
    ['Carga (buff 6 s)', 'E / Shift izq.', 'Shift der. / Ctrl der.'],
    ['Pausa', 'Esc o P', ''],
    ['Volumen / mute', '−  =  0', ''],
    ['Reiniciar partida', 'R', ''],
    ['Elegir raza', 'A/D + Espacio', '←/→ + Enter'],
  ], [
    ['', 'JUGADOR 1 (izquierda)', 'JUGADOR 2 (derecha)'],
    ['Cambiar carril', '▲ / ▼ (J1)', '▲ / ▼ (J2)'],
    ['Cambiar unidad', '◀ / ▶ (J1)', '◀ / ▶ (J2)'],
    ['Sacar unidad', 'Sacar (J1)', 'Sacar (J2)'],
    ['Carga (buff 6 s)', 'Carga (J1)', 'Carga (J2)'],
    ['Pausa', 'Pausa', ''],
    ['Volumen / mute', '−  +  Silencio', ''],
    ['Reiniciar partida', 'Reiniciar', ''],
    ['Elegir raza', 'Flechas + OK / Sacar', 'Flechas + Sacar (J2)'],
  ]);
  rows.forEach((r, i) => {
    const y = 150 + i * 42;
    R.txt(ctx, r[0], 330, y, 20, '#d9cfb8', 'right', true, i ? 'normal' : 'bold');
    R.txt(ctx, r[1], 560, y, 22, FACTIONS[0].light);
    R.txt(ctx, r[2], 880, y, 22, FACTIONS[1].light);
  });
  const lines = [
    'Cada unidad que cruza el campo y llega a la muralla enemiga empuja la barra de territorio.',
    'Llena la barra para ganar. Si se acaba el tiempo, gana quien tenga más territorio.',
    'La carga se llena con el tiempo y con las bajas: tus tropas corren y pegan más fuerte.',
    TH('Campaña (1 jugador): puedes usar WASD o las flechas, Espacio o Enter, E o cualquier Shift.',
      'Campaña (1 jugador): usa las flechas, Sacar y Carga. En VS hay un pad para cada jugador.'),
  ];
  lines.forEach((l, i) => R.txt(ctx, l, W / 2, 516 + i * 28, 16, '#f2ead8', 'center', true, 'normal'));
  R.txt(ctx, TH('Pulsa cualquier tecla para volver', 'Toca OK o Atrás para volver'), W / 2, 666, 16, '#bfb5a0', 'center', true, 'normal');
}

function drawOverlay(ctx, game, paused) {
  if (game.countdown > 0) {
    dim(ctx, 0.25);
    const n = Math.ceil(game.countdown);
    R.txt(ctx, n > 0 ? String(n) : '', W / 2, H / 2 - 40, 110, '#fff');
    R.txt(ctx, '¡Prepara tus tropas!', W / 2, H / 2 + 40, 28, '#f5e2b0');
    if (game.mode === 'campaign') {
      const ti = game.opts.terr;
      R.txt(ctx, `${Campaign.terrName(ti)}  ·  rival ${game.fac[1].name} (${DIFF_TXT(Campaign.diffOf(ti))})  ·  ${TIERS[TERRS[ti].tier].txt}`, W / 2, H / 2 + 86, 19, '#f2ead8', 'center', true, 'bold');
      if (TERRS[ti].boss) R.txt(ctx, 'Pavor: tus tropas −12 % vel., carga −25 %, rasgos −15 % · mata al Vinculador del Eclipse para romperlo', W / 2, H / 2 + 172, 15, '#cfe8f0', 'center', true, 'normal');
      R.txt(ctx, TH('W/S o ↑/↓ carril · A/D o ←/→ unidad · Espacio/Enter sacar · E/Shift carga',
        'Flechas: carril y unidad · Toca Sacar · Toca Carga'), W / 2, H / 2 + 114, 16, '#d9cfb8', 'center', true, 'normal');
      if (TERRS[ti].tier === 0 || !Campaign.data.wins) R.txt(ctx, 'Consejo: cubre varios carriles — no spamees uno solo', W / 2, H / 2 + 146, 18, '#ffd889', 'center', true);
    } else
    R.txt(ctx, TH(
      `${game.fac[0].name}: W/S · A/D · Espacio · E        ${game.fac[1].name}: ↑/↓ · ←/→ · Enter · Shift der.`,
      `${game.fac[0].name}: pad izquierdo        ${game.fac[1].name}: pad derecho`
    ), W / 2, H / 2 + 86, 17, '#f2ead8', 'center', true, 'normal');
  }
  if (paused) {
    dim(ctx, 0.6);
    drawIcon(ctx, 'pause', W / 2, H / 2 - 120, 64);
    R.txt(ctx, 'PAUSA', W / 2, H / 2 - 50, 64, '#fff');
    R.txt(ctx, game.mode === 'campaign'
      ? TH('Esc/P continuar · R reiniciar batalla · M volver al mapa', 'Toca Continuar · Reiniciar batalla · Mapa')
      : TH('Esc/P continuar · R reiniciar · M menú', 'Toca Continuar · Reiniciar · Menú'), W / 2, H / 2 + 10, 20, '#d9cfb8', 'center', true, 'normal');
    if (game.mode === 'campaign') R.txt(ctx, TH('⚠ Reiniciar (R) o volver al mapa (M) cuenta como DERROTA (sin oro)', '⚠ Reiniciar o volver al mapa cuenta como DERROTA (sin oro)'), W / 2, H / 2 + 42, 15, '#ffb86b', 'center', true, 'normal');
    // master volume slider (teclado − / = · 0 mute)
    if (typeof AUDIO !== 'undefined') {
      const bx = W / 2 - 180, by = H / 2 + 88, bw = 360, bh = 16;
      const vol = AUDIO.master, muted = AUDIO.muted || vol <= 0.001;
      R.txt(ctx, muted ? 'Volumen · SILENCIADO' : `Volumen · ${AUDIO.labelVol()}`, W / 2, by - 18, 18, muted ? '#ffb86b' : '#f2ead8');
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; roundRect(ctx, bx, by, bw, bh, 8); ctx.fill();
      ctx.fillStyle = muted ? '#6a5a40' : '#e8a33a';
      roundRect(ctx, bx, by, Math.max(8, bw * vol), bh, 8); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; roundRect(ctx, bx, by, bw, bh, 8); ctx.stroke();
      // knob
      const kx = bx + bw * vol;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(kx, by + bh / 2, 9, 0, 7); ctx.fill();
      R.txt(ctx, TH('− / = bajar·subir   ·   0 silenciar/activar (se guarda)', 'Toca − / + para el volumen · Silencio para activar o callar'), W / 2, by + 36, 14, '#bfb5a0', 'center', true, 'normal');
    }
  }
  if (game.over) {
    dim(ctx, 0.5);
    const w = game.winner, wf = w < 0 ? null : game.fac[w];
    const col = w < 0 ? '#ffffff' : wf.light;
    ctx.fillStyle = w < 0 ? 'rgba(60,60,60,0.92)' : hexA(wf.dark, 0.94);
    ctx.fillRect(0, H / 2 - 110, W, 220);
    ctx.fillStyle = col; ctx.fillRect(0, H / 2 - 112, W, 4); ctx.fillRect(0, H / 2 + 108, W, 4);
    if (w >= 0) {
      const bob = Math.sin(game.time * 4) * 4;
      R.icon(ctx, game.races[w], UT.unique, 170, H / 2 + 80 + bob, 160, 170, w === 1, w);
      const bw = art('banner:' + raceAt(game.races[w]).id);
      if (bw) drawFit(ctx, bw, W - 170, H / 2 + 100 - bob, 150, 190);
      else R.icon(ctx, game.races[w], UT.tank, W - 170, H / 2 + 80 - bob, 170, 150, true, w);
    }
    if (w >= 0 && !(game.mode === 'campaign' && w === 1)) drawIcon(ctx, 'crown', W / 2, H / 2 - 104, 54);
    if (game.mode === 'campaign') {
      const rs = game.result || { gold: 0 }, won = w === 0;
      R.txt(ctx, won ? '¡VICTORIA!' : w < 0 ? '¡EMPATE!' : 'DERROTA', W / 2, H / 2 - 48, 58, won ? wf.light : '#ff9a8a');
      R.txt(ctx, won ? `${game.fac[0].name} conquista ${Campaign.terrName(game.opts.terr)}` : `${game.fac[1].name} resiste. El mapa no cambia: ¡mejora tu ejército y vuelve!`, W / 2, H / 2 + 2, 22, '#fff', 'center', true, 'bold');
      const why = game.why === 'territorio' ? 'Barra de territorio completada' : `Fin del tiempo · territorio ${Math.round(game.territory)}`;
      if (art('icon:gold')) drawIcon(ctx, 'gold', W / 2 - 150, H / 2 + 36, 24);
      R.txt(ctx, `+${rs.gold} oro  ·  ${why}`, W / 2 + 10, H / 2 + 36, 18, '#ffe27a', 'center', true, 'normal');
      R.txt(ctx, rs.last
        ? TH(rs.epilogue ? 'Enter: ¡epílogo del Eclipse!' : 'Enter: ¡final de la campaña!',
             rs.epilogue ? 'Toca OK: ¡epílogo del Eclipse!' : 'Toca OK: ¡final de la campaña!')
        : won
          ? TH('Enter: mapa de conquista / tienda', 'Toca OK: mapa de conquista / tienda')
          : TH('Enter: mapa / tienda · R reintentar ya', 'Toca OK: mapa / tienda · Reiniciar para repetir'), W / 2, H / 2 + 72, 18, '#d9cfb8', 'center', true, 'normal');
      return;
    }
    const title = w < 0 ? '¡EMPATE!' : `¡VICTORIA ${wf.name.toUpperCase()}!`;
    R.txt(ctx, title, W / 2, H / 2 - 48, 58, col);
    const sub = w < 0 ? `${game.fac[0].name} y ${game.fac[1].name} quedan igualados` : `Jugador ${w + 1} (${wf.name}) derrota a ${game.fac[1 - w].name}`;
    R.txt(ctx, sub, W / 2, H / 2 + 2, 22, '#fff', 'center', true, 'bold');
    const why = game.why === 'territorio' ? 'Barra de territorio completada' : `Fin del tiempo · territorio ${Math.round(game.territory)}`;
    R.txt(ctx, why, W / 2, H / 2 + 36, 18, '#f2ead8', 'center', true, 'normal');
    R.txt(ctx, TH('R revancha · M menú (cambiar razas)', 'Toca Reiniciar para la revancha · Menú para cambiar razas'), W / 2, H / 2 + 72, 18, '#d9cfb8', 'center', true, 'normal');
  }
}
