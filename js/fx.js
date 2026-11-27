// Partículas, textos flotantes, temblor e impactos sprite (FX v3 Deidara)
const FX = {
  parts: [], texts: [], shake: 0, hits: [],
  clear() { this.parts = []; this.texts = []; this.hits = []; this.shake = 0; },
  burst(x, y, color, n = 8, spd = 120, life = 0.45, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = spd * (0.4 + Math.random() * 0.8);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life, max: life, color, size: size * (0.6 + Math.random() * 0.8) });
    }
  },
  text(x, y, str, color) { this.texts.push({ x, y, str, color, life: 0.8 }); },
  // ráfaga de impacto sprite 3 frames (~60 ms c/u)
  impact(kind, x, y) {
    if (typeof art !== 'function' || !art(`fx:hit:${kind}:1`)) return;
    this.hits.push({ kind, x, y, t: 0, dur: 0.18 });
    if (typeof SFX !== 'undefined') SFX.play('impact_' + kind, 0.5);
  },
  update(dt) {
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 0.96; }
    this.parts = this.parts.filter(p => p.life > 0);
    for (const t of this.texts) { t.life -= dt; t.y -= 34 * dt; }
    this.texts = this.texts.filter(t => t.life > 0);
    for (const h of this.hits) h.t += dt;
    this.hits = this.hits.filter(h => h.t < h.dur);
    this.shake = Math.max(0, this.shake - dt * 18);
  },
  draw(ctx) {
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const h of this.hits) {
      const i = Math.min(3, 1 + Math.floor(h.t / 0.06));
      const img = typeof art === 'function' ? art(`fx:hit:${h.kind}:${i}`) : null; if (!img) continue;
      const a = 1 - h.t / h.dur;
      ctx.globalAlpha = a;
      ctx.drawImage(img, h.x - img.width / 2, h.y - img.height / 2);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 14px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.min(1, t.life * 2);
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  },
};
