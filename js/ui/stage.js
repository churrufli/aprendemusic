// Escenario de juego en <canvas>: pista con notas que caen + piano interactivo.
// Todo se dibuja en un solo canvas para que las barras queden perfectamente alineadas con las teclas.

import { isBlack, noteColor, displayName, shade } from '../core/music.js';
import { emit } from '../core/input.js';

const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11];

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.start = 60;
    this.octaves = 2;
    this.pointers = new Map(); // pointerId -> midi
    this.pressed = new Map(); // midi -> color (teclas pulsadas por el jugador o la demo)
    this.hints = new Set(); // teclas que el jugador debe pulsar (Modo Aprender)
    this.effects = []; // destellos y textos flotantes
    this.letters = {};
    this.nameStyle = 'solfege';
    this.lookahead = 3; // segundos de canción visibles en la pista
    this.onlyPiano = false;
    this._bindPointer();
    this.resize();
  }

  setRange(start, octaves) {
    this.start = start;
    this.octaves = octaves;
    this._layout();
  }

  get end() { return this.start + this.octaves * 12; } // incluye el Do final

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._layout();
  }

  _layout() {
    const whites = [];
    for (let m = this.start; m <= this.end; m++) if (!isBlack(m)) whites.push(m);
    this.whites = whites;
    this.whiteW = this.w / whites.length;
    this.blackW = this.whiteW * 0.6;
    const keysH = this.onlyPiano ? this.h : Math.min(230, Math.max(110, this.h * 0.3));
    this.keysTop = this.h - keysH;
    this.keysH = keysH;
    this.blackH = keysH * 0.62;
    this.whiteIndex = new Map(whites.map((m, i) => [m, i]));
  }

  /** Posición horizontal (x, ancho) de una tecla. */
  keyRect(midi) {
    if (!isBlack(midi)) {
      const i = this.whiteIndex.get(midi);
      return { x: i * this.whiteW, w: this.whiteW };
    }
    const i = this.whiteIndex.get(midi - 1);
    return { x: (i + 1) * this.whiteW - this.blackW / 2, w: this.blackW };
  }

  inRange(midi) { return midi >= this.start && midi <= this.end; }

  /** Qué tecla hay en un punto (las negras tienen prioridad porque están encima). */
  keyAt(x, y) {
    if (y < this.keysTop) return null;
    if (y < this.keysTop + this.blackH) {
      for (let m = this.start; m <= this.end; m++) {
        if (!isBlack(m)) continue;
        const r = this.keyRect(m);
        if (x >= r.x && x <= r.x + r.w) return m;
      }
    }
    const i = Math.floor(x / this.whiteW);
    return this.whites[Math.max(0, Math.min(this.whites.length - 1, i))];
  }

  _bindPointer() {
    const c = this.canvas;
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    c.addEventListener('pointerdown', (e) => {
      const m = this.keyAt(...pos(e));
      if (m == null) return;
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
      this.pointers.set(e.pointerId, m);
      emit({ type: 'on', midi: m, velocity: 0.8, source: 'touch' });
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      const m = this.keyAt(...pos(e));
      const prev = this.pointers.get(e.pointerId);
      if (m == null || m === prev) return;
      // Deslizar el dedo por el teclado toca las teclas una a una (glissando)
      emit({ type: 'off', midi: prev, source: 'touch' });
      this.pointers.set(e.pointerId, m);
      emit({ type: 'on', midi: m, velocity: 0.7, source: 'touch' });
    });
    const up = (e) => {
      const m = this.pointers.get(e.pointerId);
      if (m == null) return;
      this.pointers.delete(e.pointerId);
      emit({ type: 'off', midi: m, source: 'touch' });
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('lostpointercapture', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Añade un destello en una tecla y, opcionalmente, un texto ("¡Perfecto!"). */
  flash(midi, color, text) {
    if (!this.inRange(midi)) return;
    const r = this.keyRect(midi);
    this.effects.push({ x: r.x + r.w / 2, y: this.keysTop, color, text, t0: performance.now() });
  }

  /**
   * Dibuja un fotograma.
   * @param {object} s estado: { time, notes, waiting }
   */
  draw(s = {}) {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    if (!this.onlyPiano) this._drawTrack(s);
    this._drawKeys();
    this._drawEffects();
  }

  _drawTrack({ time = 0, notes = [], waiting = false }) {
    const { ctx, w } = this;
    const top = 0, bottom = this.keysTop;
    // Fondo y carriles de las teclas blancas
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, top, w, bottom);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= this.whites.length; i++) {
      const x = Math.round(i * this.whiteW) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
      if (this.whites[i] % 12 === 0) { // marca cada Do para orientarse
        ctx.fillStyle = 'rgba(239,68,68,0.05)';
        ctx.fillRect(i * this.whiteW, top, this.whiteW, bottom);
      }
    }
    const pxPerSec = (bottom - top) / this.lookahead;
    const r = 6;
    for (const n of notes) {
      const dy = (n.start - time) * pxPerSec;
      if (dy > bottom + 10) break; // las notas están ordenadas: el resto aún no se ve
      const y2 = bottom - dy; // borde inferior de la barra
      const y1 = y2 - Math.max(14, n.dur * pxPerSec);
      if (y1 > bottom || !this.inRange(n.midi)) continue;
      if (n.state === 'hit' && y2 > bottom + 2 && time > n.start + n.dur) continue;
      const k = this.keyRect(n.midi);
      const pad = isBlack(n.midi) ? 1 : this.whiteW * 0.1;
      const x = k.x + pad, bw = k.w - pad * 2;
      let color = noteColor(n.midi);
      if (n.state === 'miss') color = '#cbd5e1';
      ctx.globalAlpha = n.state === 'hit' ? 0.35 : 1;
      ctx.fillStyle = color;
      roundRect(ctx, x, y1, bw, Math.min(y2, bottom) - y1, r);
      ctx.fill();
      if (n.state !== 'hit' && n.state !== 'miss') {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        roundRect(ctx, x + 2, y1 + 2, Math.max(2, bw * 0.3), Math.max(0, Math.min(y2, bottom) - y1 - 4), r);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (this.nameStyle !== 'none' && y2 - y1 > 18 && bw > 16) {
        ctx.fillStyle = '#fff';
        ctx.font = `800 ${Math.min(16, bw * 0.38)}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(displayName(n.midi, this.nameStyle), x + bw / 2, Math.min(y2, bottom) - 4);
      }
    }
    // Línea de interpretación
    ctx.fillStyle = waiting ? '#f59e0b' : '#334155';
    ctx.fillRect(0, bottom - 3, w, 3);
  }

  /** Modo Libre: las notas tocadas suben desde el teclado como estelas de color. */
  drawRising(trails, now) {
    const { ctx } = this;
    const bottom = this.keysTop;
    const speed = bottom / 3; // px por segundo
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.w, bottom - 3);
    ctx.clip();
    for (const t of trails) {
      if (!this.inRange(t.midi)) continue;
      const yTop = bottom - (now - t.t0) * speed;
      const yBot = t.t1 == null ? bottom : bottom - (now - t.t1) * speed;
      if (yBot < 0) continue;
      const k = this.keyRect(t.midi);
      const pad = isBlack(t.midi) ? 1 : this.whiteW * 0.1;
      ctx.globalAlpha = Math.max(0.15, Math.min(1, yBot / bottom + 0.2));
      ctx.fillStyle = noteColor(t.midi);
      roundRect(ctx, k.x + pad, yTop, k.w - pad * 2, Math.max(8, yBot - yTop), 6);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  _drawKeys() {
    const { ctx } = this;
    const top = this.keysTop, H = this.keysH;
    const showNames = this.nameStyle !== 'none';
    // Blancas
    this.whites.forEach((m, i) => {
      const x = i * this.whiteW;
      const pressed = this.pressed.get(m);
      const hint = this.hints.has(m);
      ctx.fillStyle = pressed || (hint ? shade(noteColor(m), 0.7) : '#ffffff');
      roundRect(ctx, x + 1, top, this.whiteW - 2, H - 2, [0, 0, 8, 8]);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
      if (hint && !pressed) {
        ctx.strokeStyle = noteColor(m);
        ctx.lineWidth = 3;
        roundRect(ctx, x + 3, top + 2, this.whiteW - 6, H - 6, [0, 0, 7, 7]);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      // Pastilla de color de la nota en la parte baja de la tecla
      ctx.fillStyle = noteColor(m);
      ctx.globalAlpha = pressed ? 0 : 0.85;
      roundRect(ctx, x + this.whiteW * 0.2, top + H - 12, this.whiteW * 0.6, 5, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      const label = [];
      if (showNames) label.push(displayName(m, this.nameStyle));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      if (label.length && this.whiteW > 22) {
        ctx.fillStyle = pressed ? '#fff' : '#334155';
        ctx.font = `800 ${Math.min(15, this.whiteW * 0.36)}px Nunito, system-ui, sans-serif`;
        ctx.fillText(label[0], x + this.whiteW / 2, top + H - 20);
        if (m % 12 === 0 && this.whiteW > 30) {
          ctx.font = `700 ${Math.min(11, this.whiteW * 0.25)}px Nunito, system-ui, sans-serif`;
          ctx.fillStyle = pressed ? '#fff' : '#94a3b8';
          ctx.fillText(String(Math.floor(m / 12) - 1), x + this.whiteW / 2, top + H - 38);
        }
      }
      const letter = this.keysH >= 150 ? this.letters[m] : null; // en pantallas bajas no caben
      if (letter && this.whiteW > 22) {
        ctx.fillStyle = pressed ? '#fff' : '#64748b';
        ctx.font = `700 ${Math.min(13, this.whiteW * 0.3)}px Nunito, system-ui, sans-serif`;
        ctx.fillText(letter, x + this.whiteW / 2, top + this.blackH + 18);
      }
    });
    // Negras
    for (let m = this.start; m <= this.end; m++) {
      if (!isBlack(m)) continue;
      const r = this.keyRect(m);
      const pressed = this.pressed.get(m);
      const hint = this.hints.has(m);
      const grad = ctx.createLinearGradient(0, top, 0, top + this.blackH);
      grad.addColorStop(0, pressed || (hint ? noteColor(m) : '#334155'));
      grad.addColorStop(1, pressed || (hint ? noteColor(m) : '#0f172a'));
      ctx.fillStyle = grad;
      roundRect(ctx, r.x, top, r.w, this.blackH, [0, 0, 5, 5]);
      ctx.fill();
      if (hint && !pressed) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      const letter = this.keysH >= 150 ? this.letters[m] : null; // en pantallas bajas no caben
      if (letter && r.w > 14) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `700 ${Math.min(12, r.w * 0.45)}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(letter, r.x + r.w / 2, top + this.blackH - 10);
      }
    }
    // Sombra superior del teclado
    const g = ctx.createLinearGradient(0, top, 0, top + 10);
    g.addColorStop(0, 'rgba(15,23,42,0.25)');
    g.addColorStop(1, 'rgba(15,23,42,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, top, this.w, 10);
  }

  _drawEffects() {
    const { ctx } = this;
    const now = performance.now();
    this.effects = this.effects.filter((e) => now - e.t0 < 700);
    for (const e of this.effects) {
      const p = (now - e.t0) / 700;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 8 + p * 34, 0, Math.PI * 2);
      ctx.fill();
      if (e.text) {
        ctx.font = '900 18px Nunito, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#fff';
        ctx.strokeText(e.text, e.x, e.y - 30 - p * 40);
        ctx.fillStyle = e.color;
        ctx.fillText(e.text, e.x, e.y - 30 - p * 40);
      }
      ctx.globalAlpha = 1;
    }
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), r);
  else ctx.rect(x, y, Math.max(0, w), Math.max(0, h));
}

export { WHITE_PCS };
