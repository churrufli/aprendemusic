// Motor de juego: avanza el reloj de la canción y aplica las reglas de cada modo.
// No dibuja ni suena por sí mismo: avisa mediante callbacks para que la UI decida.

import { judge, pointsFor, rhythmAccuracy, learnAccuracy, starsFor } from './scoring.js';

export const MODES = {
  learn: { id: 'learn', title: 'Aprender', icon: '🐢', desc: 'La canción espera a que toques la nota correcta.' },
  rhythm: { id: 'rhythm', title: 'Ritmo', icon: '🥁', desc: 'Las notas no paran. ¡Tócalas a tiempo!' },
  listen: { id: 'listen', title: 'Escuchar', icon: '🎧', desc: 'La app toca la canción y tú miras qué teclas pulsa.' },
};

const LEAD = 2; // segundos de canción antes de la primera nota
const COUNTDOWN = 3; // segundos reales de cuenta atrás

export class Game {
  /**
   * @param song canción preparada con prepareSong()
   * @param opts { mode, speed, loop: {from, to} (compases, desde 1) | null, metronome }
   * @param cb { autoOn(midi), autoOff(midi), judged(note, grade), click(accent), finish(result) }
   */
  constructor(song, opts, cb = {}) {
    this.song = song;
    this.mode = opts.mode;
    this.speed = opts.speed || 1;
    this.metronome = !!opts.metronome;
    this.cb = cb;

    // Rango de la canción (todo, o el fragmento en bucle)
    this.loop = opts.loop || null;
    if (this.loop) {
      this.rangeStart = (this.loop.from - 1) * song.barSeconds;
      this.rangeEnd = this.loop.to * song.barSeconds;
    } else {
      this.rangeStart = 0;
      this.rangeEnd = song.end;
    }
    const src = song.notes.filter((n) => n.start >= this.rangeStart - 1e-6 && n.start < this.rangeEnd - 1e-6);
    this.notes = src.map((n) => ({ ...n, state: null }));
    this.lastEnd = this.notes.reduce((m, n) => Math.max(m, n.start + n.dur), this.rangeStart);
    // Grupos de notas que empiezan a la vez (acordes) para el Modo Aprender
    this.groups = [];
    for (const n of this.notes) {
      const g = this.groups[this.groups.length - 1];
      if (g && Math.abs(g.start - n.start) < 0.01) g.notes.push(n);
      else this.groups.push({ start: n.start, notes: [n] });
    }
    this.lap = 1;
    this.reset();
  }

  reset() {
    this.time = this.rangeStart - LEAD;
    this.countdown = COUNTDOWN;
    this.groupIdx = 0;
    this.waiting = false;
    this.done = false;
    this.paused = false;
    this.lastBeat = null;
    this.autoActive = [];
    this.notes.forEach((n) => { n.state = null; });
    if (this.lap === 1) {
      this.stats = { perfect: 0, good: 0, miss: 0, correct: 0, wrong: 0, combo: 0, maxCombo: 0, score: 0, misses: {} };
    }
  }

  get total() { return this.notes.length; }

  /** Avanza dt segundos reales. */
  update(dt) {
    if (this.done || this.paused) return;
    if (this.countdown > 0) {
      this.countdown -= dt;
      return;
    }
    let next = this.time + dt * this.speed;

    if (this.mode === 'learn') {
      const g = this.groups[this.groupIdx];
      if (g && next >= g.start) {
        next = g.start;
        this.waiting = true;
      }
    }
    this._metronome(next);
    this.time = next;

    if (this.mode === 'listen') this._autoplay();
    if (this.mode === 'rhythm') this._checkMisses();

    // ¿Fin de la canción o de la vuelta del bucle?
    const learnDone = this.mode !== 'learn' || this.groupIdx >= this.groups.length;
    if (learnDone && this.time > this.lastEnd + 0.8) {
      if (this.loop) {
        this.lap += 1;
        this.autoActive.forEach((n) => this.cb.autoOff?.(n.midi));
        this.reset();
        this.countdown = 0;
        this.time = this.rangeStart - 1;
      } else {
        this.done = true;
        this.autoActive.forEach((n) => this.cb.autoOff?.(n.midi));
        this.cb.finish?.(this.result());
      }
    }
  }

  _metronome(next) {
    if (!this.metronome) return;
    const beat = Math.floor(next / this.song.spb + 1e-6);
    if (this.lastBeat !== null && beat !== this.lastBeat && next <= this.lastEnd) {
      this.cb.click?.(((beat % this.song.beatsPerBar) + this.song.beatsPerBar) % this.song.beatsPerBar === 0);
    }
    this.lastBeat = beat;
  }

  _autoplay() {
    for (const n of this.notes) {
      if (n.start > this.time) break;
      if (n.state === null) {
        n.state = 'hit';
        this.autoActive.push(n);
        this.cb.autoOn?.(n.midi);
      }
    }
    this.autoActive = this.autoActive.filter((n) => {
      if (this.time >= n.start + n.dur) {
        this.cb.autoOff?.(n.midi);
        return false;
      }
      return true;
    });
  }

  _checkMisses() {
    for (const n of this.notes) {
      if (n.start > this.time) break;
      if (n.state === null && (this.time - n.start) / this.speed > 0.16) {
        n.state = 'miss';
        this.stats.miss += 1;
        this.stats.combo = 0;
        this.stats.misses[n.midi] = (this.stats.misses[n.midi] || 0) + 1;
        this.cb.judged?.(n, 'miss');
      }
    }
  }

  /** El jugador pulsa una tecla. */
  press(midi) {
    if (this.done || this.paused || this.countdown > 0) return;
    if (this.mode === 'rhythm') this._pressRhythm(midi);
    else if (this.mode === 'learn') this._pressLearn(midi);
  }

  _pressRhythm(midi) {
    let best = null, bestD = Infinity;
    for (const n of this.notes) {
      if (n.start - this.time > 1) break;
      if (n.state !== null || n.midi !== midi) continue;
      const d = Math.abs(n.start - this.time) / this.speed;
      if (d < bestD) { best = n; bestD = d; }
    }
    const grade = best ? judge(bestD) : null;
    if (!grade) return; // pulsar de más no penaliza: solo no suma
    const s = this.stats;
    best.state = 'hit';
    s[grade] += 1;
    s.combo += 1;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.score += pointsFor(grade, s.combo);
    this.cb.judged?.(best, grade);
  }

  _pressLearn(midi) {
    const g = this.groups[this.groupIdx];
    if (!g) return;
    const early = (g.start - this.time) / this.speed;
    if (!this.waiting && early > 0.35) return; // aún lejos: tocar libremente no cuenta
    const s = this.stats;
    const target = g.notes.find((n) => n.midi === midi && n.state === null);
    if (target) {
      target.state = 'hit';
      s.correct += 1;
      s.combo += 1;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      s.score += 100;
      this.cb.judged?.(target, 'perfect');
      if (g.notes.every((n) => n.state === 'hit')) {
        this.groupIdx += 1;
        this.waiting = false;
      }
    } else if (!g.notes.some((n) => n.midi === midi)) {
      s.wrong += 1;
      s.combo = 0;
      const expected = g.notes.find((n) => n.state === null);
      if (expected) s.misses[expected.midi] = (s.misses[expected.midi] || 0) + 1;
      this.cb.judged?.({ midi }, 'wrong');
    }
  }

  /** Teclas que conviene resaltar como pista. */
  hints() {
    if (this.mode === 'learn') {
      const g = this.groups[this.groupIdx];
      if (!g || (g.start - this.time) / this.speed > 0.6) return [];
      return g.notes.filter((n) => n.state === null).map((n) => n.midi);
    }
    if (this.mode === 'rhythm') {
      return this.notes
        .filter((n) => n.state === null && Math.abs(n.start - this.time) / this.speed < 0.12)
        .map((n) => n.midi);
    }
    return [];
  }

  /** Próxima nota a tocar (para el pentagrama). */
  currentNotes() {
    if (this.mode === 'learn') {
      const g = this.groups[this.groupIdx];
      return g ? g.notes.map((n) => n.midi) : [];
    }
    const n = this.notes.find((x) => x.state === null || (this.mode === 'listen' && x.start + x.dur > this.time));
    if (!n) return [];
    return this.notes.filter((x) => Math.abs(x.start - n.start) < 0.01).map((x) => x.midi);
  }

  result() {
    const s = this.stats;
    const accuracy = this.mode === 'rhythm'
      ? rhythmAccuracy({ perfect: s.perfect, good: s.good, total: this.total })
      : this.mode === 'learn' ? learnAccuracy(s) : 1;
    const worst = Object.entries(s.misses)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([midi, count]) => ({ midi: Number(midi), count }));
    return {
      mode: this.mode,
      speed: this.speed,
      accuracy,
      stars: starsFor(accuracy),
      score: s.score,
      maxCombo: s.maxCombo,
      perfect: s.perfect,
      good: s.good,
      miss: s.miss,
      correct: s.correct,
      wrong: s.wrong,
      total: this.total,
      worst,
    };
  }
}
