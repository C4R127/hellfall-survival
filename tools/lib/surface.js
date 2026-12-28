'use strict';
/*
 * Texturas con relieve para suelos, muros y cajas.
 * Se esculpe un mapa de alturas y de materiales; después se ilumina con la luz fija del
 * juego (arriba-izquierda), se ensucia con grano y se cuantiza a la rampa de cada material.
 */
const { Img, hex, rng } = require('./image');

/** Ruido de valor periódico: encaja consigo mismo al repetir la textura. */
function valueNoise(r, period, cells) {
  const g = Array.from({ length: cells * cells }, () => r());
  const at = (x, y) => g[((y % cells) + cells) % cells * cells + ((x % cells) + cells) % cells];
  const k = cells / period, s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const X = x * k, Y = y * k, x0 = Math.floor(X), y0 = Math.floor(Y), u = s(X - x0), v = s(Y - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * u;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * u;
    return a + (b - a) * v;
  };
}

class Surface {
  /** ramp: tonos de oscuro a claro · base: tono medio (índice) */
  constructor(w, h, ramp, base, seed) {
    this.w = w; this.h = h; this.r = rng(seed);
    this.H = new Float32Array(w * h);
    this.B = new Float32Array(w * h).fill(base);
    this.M = new Array(w * h).fill(ramp);
    this.E = new Array(w * h).fill(null); // píxeles que no se sombrean (luces, pintura)
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  each(x, y, w, h, fn) {
    for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) if (this.in(i, j)) fn(j * this.w + i, i, j);
    return this;
  }
  /** Bloque biselado: sube (o baja si z < 0) y redondea el borde b píxeles. */
  block(x, y, w, h, z, b = 1, o = {}) {
    return this.each(x, y, w, h, (i, px, py) => {
      const e = Math.min(px - x, py - y, x + w - 1 - px, y + h - 1 - py);
      this.H[i] += z * Math.min(1, (e + 1) / (b + 1));
      if (o.ramp) this.M[i] = o.ramp;
      if (o.base !== undefined) this.B[i] = o.base;
      if (o.tone) this.B[i] += o.tone;
      this.E[i] = null;
    });
  }
  disc(cx, cy, rad, z, o = {}) {
    return this.each(cx - rad - 1, cy - rad - 1, rad * 2 + 3, rad * 2 + 3, (i, x, y) => {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > rad) return;
      this.H[i] += o.flat ? z : z * Math.sqrt(1 - (d / rad) ** 2);
      if (o.ramp) this.M[i] = o.ramp;
      if (o.base !== undefined) this.B[i] = o.base;
      if (o.tone) this.B[i] += o.tone;
      this.E[i] = null;
    });
  }
  bolt(x, y, z = 1.6) { this.block(x, y, 2, 2, z, 0); this.each(x + 1, y + 2, 2, 1, (i) => { this.B[i] -= 1; }); return this; }
  groove(x, y, w, h, z = 2) { return this.each(x, y, w, h, (i) => { this.H[i] -= z; this.B[i] -= 1.6; }); }
  tone(x, y, w, h, t) { return this.each(x, y, w, h, (i) => { this.B[i] += t; }); }
  paint(x, y, w, h, c) { return this.each(x, y, w, h, (i) => { this.E[i] = c; }); }
  px(x, y, c) { if (this.in(x, y)) this.E[y * this.w + x] = c; return this; }
  /** Manchas anchas de suciedad o desgaste (ruido periódico). */
  grime(amount, cells = 4, height = 0) {
    const n = valueNoise(this.r, this.w, cells);
    return this.each(0, 0, this.w, this.h, (i, x, y) => { const v = n(x, y) - 0.5; this.B[i] += v * amount; this.H[i] += v * height; });
  }
  /** Roca o carne: relieve orgánico en varias octavas. */
  rough(z, cells = [4, 8, 16], k = 0.55) {
    let a = z;
    for (const c of cells) { const n = valueNoise(this.r, this.w, c), m = a; this.each(0, 0, this.w, this.h, (i, x, y) => { this.H[i] += (n(x, y) - 0.5) * m; }); a *= k; }
    return this;
  }
  crack(x, y, len, o = {}) {
    let cx = x, cy = y, a = o.angle ?? this.r() * 6.28;
    for (let k = 0; k < len; k++) {
      const i = Math.floor(cy) * this.w + Math.floor(cx);
      if (this.in(Math.floor(cx), Math.floor(cy))) { this.H[i] -= 2.4; this.B[i] -= 1.4; if (o.glow) this.E[i] = o.glow[Math.min(o.glow.length - 1, Math.floor(this.r() * o.glow.length))]; }
      a += (this.r() - 0.5) * 1.1;
      cx += Math.cos(a); cy += Math.sin(a);
      if (o.fork !== false && this.r() < 0.09) this.crack(cx, cy, len * 0.35, { ...o, angle: a + (this.r() < 0.5 ? 0.9 : -0.9), fork: false });
    }
    return this;
  }
  scratch(n, len = 5) {
    for (let k = 0; k < n; k++) {
      const x = this.r() * this.w, y = this.r() * this.h, a = 0.5 + this.r() * 0.5, up = this.r() < 0.6 ? 1.3 : -1.3;
      for (let t = 0; t < len; t++) { const X = Math.floor(x + Math.cos(a) * t), Y = Math.floor(y + Math.sin(a) * t); if (this.in(X, Y)) this.B[Y * this.w + X] += up; }
    }
    return this;
  }
  /** Chorreones verticales (óxido, sangre) desde y0. */
  drips(n, y0, max, ramp, base = 2) {
    for (let k = 0; k < n; k++) {
      const x = Math.floor(this.r() * this.w), len = Math.floor(2 + this.r() * max), w = this.r() < 0.35 ? 2 : 1;
      this.each(x, y0, w, len, (i, px, py) => { if (this.E[i]) return; this.M[i] = ramp; this.B[i] = base + (1 - (py - y0) / len) * 1.4; });
    }
    return this;
  }
  /** Salpicadura orgánica (sangre, aceite, moho). */
  splash(cx, cy, R, ramp, base = 2) {
    const blobs = Array.from({ length: 9 }, () => { const a = this.r() * 6.28, d = this.r() * R * 0.75; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.15 + this.r() * 0.4)]; });
    return this.each(0, 0, this.w, this.h, (i, x, y) => { for (const [bx, by, br] of blobs) if (Math.hypot(x - bx, y - by) < br) { this.M[i] = ramp; this.B[i] = base + (this.H[i] > 0 ? 0.6 : 0); return; } });
  }
  /** Ilumina, ensucia y cuantiza. */
  render({ relief = 0.55, grain = 0.9, alpha } = {}) {
    const im = new Img(this.w, this.h), { w, h, H } = this;
    const at = (x, y) => H[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (alpha && !alpha(x, y)) continue;
      if (this.E[i]) { im.set(x, y, hex(this.E[i])); continue; }
      const slope = (at(x + 1, y) - at(x - 1, y)) * 0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.65;
      const ramp = this.M[i];
      const v = this.B[i] + Math.max(-2.6, Math.min(2.6, slope * relief)) + (this.r() - 0.5) * grain;
      im.set(x, y, hex(ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v)))]));
    }
    return im;
  }
}

module.exports = { Surface, valueNoise };
