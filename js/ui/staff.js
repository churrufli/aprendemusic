// Pequeño pentagrama en clave de sol que muestra la nota que toca ahora.
// Ayuda a asociar cada tecla con su lugar en la partitura.

import { noteColor, displayName } from '../core/music.js';

// Paso diatónico (Do=0 ... Si=6) y si lleva sostenido, para cada clase de nota.
const DIATONIC = [[0, false], [0, true], [1, false], [1, true], [2, false], [3, false], [3, true], [4, false], [4, true], [5, false], [5, true], [6, false]];

/** Posición en el pentagrama: 0 = primera línea (Mi4), cada paso es media línea. */
export function staffStep(midi) {
  const [d, sharp] = DIATONIC[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return { step: d + octave * 7 - (2 + 4 * 7), sharp };
}

export function drawStaff(canvas, midis, nameStyle = 'solfege') {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const gap = H / 10;
  const bottom = H / 2 + gap * 2; // primera línea
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const y = bottom - i * gap;
    ctx.beginPath(); ctx.moveTo(6, y); ctx.lineTo(W - 6, y); ctx.stroke();
  }
  // Clave de sol (glifo Unicode)
  ctx.fillStyle = '#334155';
  ctx.font = `${gap * 6.2}px "Noto Music", "Segoe UI Symbol", "Apple Symbols", serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('𝄞', 8, bottom + gap * 1.2);

  const x = W * 0.62;
  midis.slice(0, 4).forEach((midi) => {
    const { step, sharp } = staffStep(midi);
    const y = bottom - step * (gap / 2);
    // Líneas adicionales por debajo o por encima
    ctx.strokeStyle = '#475569';
    for (let s = -2; s >= step; s -= 2) {
      const ly = bottom - s * (gap / 2);
      ctx.beginPath(); ctx.moveTo(x - gap * 1.1, ly); ctx.lineTo(x + gap * 1.1, ly); ctx.stroke();
    }
    for (let s = 10; s <= step; s += 2) {
      const ly = bottom - s * (gap / 2);
      ctx.beginPath(); ctx.moveTo(x - gap * 1.1, ly); ctx.lineTo(x + gap * 1.1, ly); ctx.stroke();
    }
    ctx.fillStyle = noteColor(midi);
    ctx.beginPath();
    ctx.ellipse(x, y, gap * 0.68, gap * 0.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    if (sharp) {
      ctx.fillStyle = '#334155';
      ctx.font = `700 ${gap * 1.6}px system-ui, sans-serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('♯', x - gap, y);
    }
  });
  if (midis.length && nameStyle !== 'none') {
    ctx.fillStyle = '#334155';
    ctx.font = `800 ${Math.max(11, gap * 1.4)}px Nunito, system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(midis.slice(0, 3).map((m) => displayName(m, nameStyle)).join(' '), W - 6, 2);
  }
}
