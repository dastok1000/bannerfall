// Campo de batalla pre-renderizado (formas de canvas, arte original)
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Mapas de Tobi (assets/map/bg-*.png): hz = línea de horizonte aprox. en px de la imagen 1280×720
const MAPS = {
  plains: { name: 'Praderas', hz: 244, horizon: ['tree-oak', 'hedge', 'tree-oak', 'fence', 'tree-pine'], lane: ['rocks', 'hedge', 'stump-mushrooms', 'puddle', 'fence'], tint: 'rgba(40,70,20,0.10)' },
  hills:  { name: 'Tierras Altas', hz: 281, horizon: ['tree-pine', 'boulder', 'tree-pine', 'rocks'], lane: ['rocks', 'boulder', 'puddle', 'stump-mushrooms'], tint: 'rgba(60,40,20,0.12)' },
  ruins:  { name: 'Ruinas', hz: 305, horizon: ['ruin-column', 'broken-banner', 'tree-oak', 'ruin-column', 'boulder'], lane: ['rocks', 'ruin-column', 'broken-banner', 'puddle', 'boulder'], tint: 'rgba(20,10,40,0.12)' },
  // v3: Umbral del Eclipse (nodo boss). Sin bg-eclipse.png usa el arte de ruins con un velo índigo encima.
  eclipse: { name: 'Umbral del Eclipse', hz: 305, fallback: 'ruins', horizon: ['ruin-column', 'broken-banner', 'ruin-column', 'boulder'], lane: ['rocks', 'ruin-column', 'broken-banner', 'boulder'], tint: 'rgba(20,18,50,0.38)' },
};
function buildBackground(facs, mapId) {
  facs = facs || [makeFaction(RACES[3], 0), makeFaction(RACES[1], 1)]; // (índices de raza, no de rol)
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  c.artVersion = ART.version; c.mapId = mapId;
  const g = c.getContext('2d'); const rnd = mulberry(1987);
  const mp = MAPS[mapId], bgImg = mp && (art('map:' + mapId) || (mp.fallback && art('map:' + mp.fallback)));
  if (bgImg) drawArtField(g, bgImg, mp, mulberry(mapId.length * 977 + 13));
  else drawProceduralField(g, rnd);
  // murallas de cada bando
  drawRaceDecor(g, facs[0], 1, rnd);
  drawRaceDecor(g, facs[1], -1, rnd);
  drawWall(g, 0, facs[0], 1);
  drawWall(g, W, facs[1], -1);
  // banda inferior HUD
  const bot = g.createLinearGradient(0, FIELD_BOTTOM, 0, H);
  bot.addColorStop(0, '#2a2118'); bot.addColorStop(1, '#16110c');
  g.fillStyle = bot; g.fillRect(0, FIELD_BOTTOM, W, H - FIELD_BOTTOM);
  g.fillStyle = '#5a4630'; g.fillRect(0, FIELD_BOTTOM, W, 3);
  return c;
}

// Fondo de Tobi escalado para que el horizonte quede bajo el HUD superior y el suelo cubra los 8 carriles
function drawArtField(g, img, mp, rnd) {
  const top = 76, s = Math.max(1, (FIELD_BOTTOM - top) / (720 - mp.hz)), oy = top - mp.hz * s, ox = (W - W * s) / 2;
  g.drawImage(img, ox, oy, W * s, 720 * s);
  // decorados en el horizonte (detrás del carril 1)
  const hz = mp.horizon;
  for (let x = 40 + rnd() * 40; x < W - 30; x += 95 + rnd() * 90) {
    if (x < FIELD_LEFT + 10 || x > FIELD_RIGHT - 10) continue;
    const im = art('decor:' + hz[Math.floor(rnd() * hz.length)]); if (!im) continue;
    const k = 0.42 + rnd() * 0.2;
    g.drawImage(im, x - im.width * k / 2, FIELD_TOP + 8 - im.height * k, im.width * k, im.height * k);
  }
  // carriles: bandas alternas + separadores, con alfa para que se vea el mapa
  for (let i = 0; i < LANES; i++) {
    const y = FIELD_TOP + i * LANE_H;
    g.fillStyle = i % 2 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.03)'; g.fillRect(FIELD_LEFT, y, FIELD_RIGHT - FIELD_LEFT, LANE_H);
    g.fillStyle = mp.tint; g.fillRect(FIELD_LEFT, y, FIELD_RIGHT - FIELD_LEFT, LANE_H);
    // huella del camino
    g.fillStyle = 'rgba(120,90,55,0.16)';
    g.beginPath(); g.moveTo(FIELD_LEFT, y + LANE_H * 0.64);
    for (let x = FIELD_LEFT; x <= FIELD_RIGHT; x += 30) g.lineTo(x, y + LANE_H * 0.62 + Math.sin(x * 0.03 + i) * 2);
    for (let x = FIELD_RIGHT; x >= FIELD_LEFT; x -= 30) g.lineTo(x, y + LANE_H * 0.86 + Math.cos(x * 0.025 + i) * 2);
    g.fill();
    g.fillStyle = 'rgba(20,25,12,0.45)'; g.fillRect(0, y, W, 2);
    g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y + 2, W, 1);
    // 1–2 decorados pequeños arriba del carril (no tapan el paso de las tropas)
    const n = 1 + (rnd() < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const im = art('decor:' + mp.lane[Math.floor(rnd() * mp.lane.length)]); if (!im) continue;
      const x = 230 + rnd() * (W - 460), hh = im.height > 90 ? 30 : 20, sc = hh / im.height;
      g.globalAlpha = 0.95;
      g.drawImage(im, x - im.width * sc / 2, y + 22 - im.height * sc, im.width * sc, im.height * sc);
      g.globalAlpha = 1;
    }
  }
}

function drawProceduralField(g, rnd) {
  // cielo/colinas tras el HUD superior
  const sky = g.createLinearGradient(0, 0, 0, FIELD_TOP);
  sky.addColorStop(0, '#2b3f5c'); sky.addColorStop(1, '#6f8fa6');
  g.fillStyle = sky; g.fillRect(0, 0, W, FIELD_TOP);
  for (let layer = 0; layer < 2; layer++) {
    g.fillStyle = layer ? '#3f6b3a' : '#4d6a7a';
    g.beginPath(); g.moveTo(0, FIELD_TOP);
    for (let x = 0; x <= W; x += 40) g.lineTo(x, FIELD_TOP - 26 + layer * 10 - Math.sin(x * 0.006 + layer * 2) * 14 - Math.sin(x * 0.021 + layer) * 5);
    g.lineTo(W, FIELD_TOP); g.fill();
  }
  // carriles
  for (let i = 0; i < LANES; i++) {
    const y = FIELD_TOP + i * LANE_H;
    const gr = g.createLinearGradient(0, y, 0, y + LANE_H);
    const base = i % 2 ? ['#557a3a', '#4b6e33'] : ['#5f8540', '#557a3a'];
    gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]);
    g.fillStyle = gr; g.fillRect(0, y, W, LANE_H);
    // camino de tierra
    g.fillStyle = 'rgba(139,108,66,0.45)';
    g.beginPath(); g.moveTo(FIELD_LEFT, y + LANE_H * 0.62);
    for (let x = FIELD_LEFT; x <= FIELD_RIGHT; x += 30) g.lineTo(x, y + LANE_H * 0.6 + Math.sin(x * 0.03 + i) * 2);
    for (let x = FIELD_RIGHT; x >= FIELD_LEFT; x -= 30) g.lineTo(x, y + LANE_H * 0.86 + Math.cos(x * 0.025 + i) * 2);
    g.fill();
    // separador
    g.fillStyle = 'rgba(30,45,20,0.55)'; g.fillRect(0, y, W, 2);
  }
  // matas, piedras y flores
  for (let n = 0; n < 420; n++) {
    const x = FIELD_LEFT + rnd() * (FIELD_RIGHT - FIELD_LEFT), lane = Math.floor(rnd() * LANES);
    const y = FIELD_TOP + lane * LANE_H + 4 + rnd() * LANE_H * 0.45;
    const k = rnd();
    if (k < 0.6) { // hierba
      g.strokeStyle = rnd() < 0.5 ? '#3d5e2a' : '#79a050'; g.lineWidth = 1.2;
      g.beginPath(); for (let j = -2; j <= 2; j++) { g.moveTo(x + j * 1.5, y); g.lineTo(x + j * 2.5, y - 4 - rnd() * 4); } g.stroke();
    } else if (k < 0.8) { // piedra
      const r = 2 + rnd() * 4;
      g.fillStyle = '#7d7a72'; g.beginPath(); g.ellipse(x, y, r * 1.3, r, 0, 0, 7); g.fill();
      g.fillStyle = '#a19e95'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.4, 0, 0, 7); g.fill();
    } else if (k < 0.93) { // flor
      g.fillStyle = ['#f2e36b', '#f29bb6', '#ffffff', '#c59bf2'][Math.floor(rnd() * 4)];
      g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill();
    } else { // arbusto
      g.fillStyle = '#3a5b29'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.arc(x + 6, y + 1, 5, 0, 7); g.arc(x - 5, y + 2, 4, 0, 7); g.fill();
      g.fillStyle = '#4f7a37'; g.beginPath(); g.arc(x - 1, y - 2, 3, 0, 7); g.fill();
    }
  }
}

function drawWall(g, edgeX, f, d) {
  const w = FIELD_LEFT - 6;
  const x0 = d > 0 ? 0 : W - w;
  const wc = f.wall || ['#6e665c', '#4c463f'];
  g.fillStyle = wc[0]; g.fillRect(x0, FIELD_TOP, w, FIELD_BOTTOM - FIELD_TOP);
  // sillares
  g.strokeStyle = wc[1]; g.lineWidth = 1;
  for (let y = FIELD_TOP; y < FIELD_BOTTOM; y += 14) {
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + w, y); g.stroke();
    const off = ((y - FIELD_TOP) / 14) % 2 ? 0 : 10;
    for (let x = x0 + off; x < x0 + w; x += 20) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 14); g.stroke(); }
  }
  // almenas hacia el campo
  const ix = d > 0 ? x0 + w : x0;
  g.fillStyle = shade(wc[0], 1.15);
  for (let y = FIELD_TOP; y < FIELD_BOTTOM; y += 22) g.fillRect(d > 0 ? ix : ix - 8, y + 3, 8, 14);
  // puertas por carril + estandarte
  for (let i = 0; i < LANES; i++) {
    const cy = FIELD_TOP + LANE_H * (i + 0.5) + 6;
    g.fillStyle = '#2b1e12';
    g.beginPath(); const gx = d > 0 ? x0 + w - 18 : x0 + 4;
    g.moveTo(gx, cy + 12); g.lineTo(gx, cy - 6); g.arc(gx + 7, cy - 6, 7, Math.PI, 0); g.lineTo(gx + 14, cy + 12); g.fill();
    // estandarte
    const bx = d > 0 ? x0 + 14 : x0 + w - 14;
    g.strokeStyle = '#3b2a18'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, cy + 10); g.lineTo(bx, cy - 26); g.stroke();
    const bimg = art('banner:' + (f.race ? f.race.id : f.id));
    if (bimg) { drawFit(g, bimg, bx + 9 * d, cy - 2, 24, 26); continue; }
    g.fillStyle = f.main; g.strokeStyle = f.dark; g.lineWidth = 1;
    g.beginPath(); g.moveTo(bx, cy - 26); g.lineTo(bx + 16 * d, cy - 26); g.lineTo(bx + 13 * d, cy - 20); g.lineTo(bx + 16 * d, cy - 14); g.lineTo(bx, cy - 14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = f.light; g.beginPath(); g.arc(bx + 7 * d, cy - 20, 2.6, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(d > 0 ? x0 + w : x0 - 6, FIELD_TOP, 6, FIELD_BOTTOM - FIELD_TOP);
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

// Decorados del territorio de cada raza junto a su muralla
function drawRaceDecor(g, f, d, rnd) {
  const id = f.id;
  // tinte del suelo propio
  const x0 = d > 0 ? FIELD_LEFT : FIELD_RIGHT - 220;
  const gr = g.createLinearGradient(d > 0 ? FIELD_LEFT : FIELD_RIGHT, 0, d > 0 ? FIELD_LEFT + 220 : FIELD_RIGHT - 220, 0);
  gr.addColorStop(0, hexA(f.main, 0.22)); gr.addColorStop(1, hexA(f.main, 0));
  g.fillStyle = gr; g.fillRect(x0, FIELD_TOP, 220, FIELD_BOTTOM - FIELD_TOP);
  for (let n = 0; n < 46; n++) {
    const x = d > 0 ? FIELD_LEFT + 8 + rnd() * 170 * rnd() : FIELD_RIGHT - 8 - rnd() * 170 * rnd();
    const lane = Math.floor(rnd() * LANES);
    const y = FIELD_TOP + lane * LANE_H + 6 + rnd() * LANE_H * 0.4;
    const s = 0.7 + rnd() * 0.7;
    if (id === 'aelthir') { // helechos y flores pálidas
      g.strokeStyle = '#4f8a5c'; g.lineWidth = 1.2;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, y + 3); g.quadraticCurveTo(x + k * 5 * s, y - 6 * s, x + k * 7 * s, y - 9 * s); g.stroke(); }
      if (rnd() < 0.4) { g.fillStyle = '#e8f4ff'; g.beginPath(); g.arc(x + 3, y - 2, 1.8 * s, 0, 7); g.fill(); }
    } else if (id === 'kharum') { // losas talladas y vetas de mineral
      g.fillStyle = '#7a7068'; g.strokeStyle = '#4e463f'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - 5 * s, y + 3); g.lineTo(x - 4 * s, y - 4 * s); g.lineTo(x + 4 * s, y - 5 * s); g.lineTo(x + 6 * s, y + 3); g.closePath(); g.fill(); g.stroke();
      if (rnd() < 0.35) { g.fillStyle = '#e0b048'; g.fillRect(x - 1, y - 2 * s, 2.2, 2.2); }
    } else if (id === 'valemark') { // trigales y piedras de linde
      if (rnd() < 0.6) { g.strokeStyle = '#c9a64a'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + k * 2, y + 3); g.lineTo(x + k * 2 + 1, y - 7 * s); g.stroke(); } }
      else { g.fillStyle = '#9a948c'; g.beginPath(); g.ellipse(x, y, 4 * s, 2.5 * s, 0, 0, 7); g.fill(); }
    } else if (id === 'brutekar') { // ceniza, huesos y estacas
      g.fillStyle = 'rgba(60,50,46,0.7)'; g.beginPath(); g.ellipse(x, y, 7 * s, 3 * s, 0, 0, 7); g.fill();
      if (rnd() < 0.4) { g.strokeStyle = '#d8ccb4'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 3 * s, y); g.lineTo(x + 3 * s, y - 1); g.stroke(); }
      else if (rnd() < 0.3) { g.strokeStyle = '#4a2e22'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + 2, y - 9 * s); g.stroke(); }
    }
  }
}
