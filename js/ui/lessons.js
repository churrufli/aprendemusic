// Mini lecciones (2–3 pantallas cada una) para antes de las primeras canciones.
// Cada paso puede tener una pequeña tarea que se comprueba con el piano.

import { setInputHandler } from '../app.js';
import { isBlack, noteColor, displayName, NOTE_COLORS } from '../core/music.js';
import { emit, setKeyBase } from '../core/input.js';
import { progress, saveProgress, settings } from '../core/storage.js';
import { checkMedals } from '../core/medals.js';
import { builtInSongs } from '../core/library.js';

const $ = (id) => document.getElementById(id);
const pc = (m) => ((m % 12) + 12) % 12;
const name = (p) => displayName(p, settings.noteNames === 'letters' ? 'letters' : 'solfege');

/** Tarea de secuencia: tocar clases de nota en orden (en cualquier octava). */
function sequence(pcs) {
  return {
    start: () => ({ idx: 0, prev: null }),
    press(midi, st) {
      if (pc(midi) === pcs[st.idx]) {
        st.idx += 1;
        return st.idx >= pcs.length
          ? { done: true, msg: '¡Genial! Lo has conseguido 🎉' }
          : { msg: `¡Bien! Ahora: ${name(pcs[st.idx])}` };
      }
      return { msg: `¡Casi! Busca el ${name(pcs[st.idx])}`, bad: true };
    },
  };
}

const whiteMarks = () => {
  const m = {};
  for (let k = 60; k < 84; k++) if (!isBlack(k)) m[k] = noteColor(k);
  return m;
};

export const LESSONS = [
  {
    id: 'teclas',
    icon: '🎹',
    title: 'Teclas blancas y negras',
    steps: [
      {
        title: 'El teclado',
        text: 'El piano tiene teclas blancas y negras. Las negras van en grupos: unas veces de 2 y otras de 3. ¡Fíjate en los colores!',
        marks: { 61: '#3b82f6', 63: '#3b82f6', 73: '#3b82f6', 75: '#3b82f6', 66: '#f97316', 68: '#f97316', 70: '#f97316', 78: '#f97316', 80: '#f97316', 82: '#f97316' },
      },
      {
        title: 'Grupo de 2',
        text: 'Toca una tecla negra de un grupo de 2.',
        task: {
          start: () => ({}),
          press: (m) => ([1, 3].includes(pc(m)) ? { done: true, msg: '¡Muy bien! Esa es del grupo de 2.' } : { msg: isBlack(m) ? 'Esa es del grupo de 3. ¡Prueba otra!' : 'Esa es blanca. Busca una negra.', bad: true }),
        },
      },
      {
        title: 'Grupo de 3',
        text: 'Ahora toca una tecla negra de un grupo de 3.',
        task: {
          start: () => ({}),
          press: (m) => ([6, 8, 10].includes(pc(m)) ? { done: true, msg: '¡Perfecto! Ya sabes orientarte.' } : { msg: isBlack(m) ? 'Esa es del grupo de 2. ¡Prueba otra!' : 'Esa es blanca. Busca una negra.', bad: true }),
        },
      },
    ],
  },
  {
    id: 'do',
    icon: '🔴',
    title: '¿Dónde está el Do?',
    steps: [
      {
        title: 'El Do',
        text: 'El Do es la tecla blanca que está justo a la izquierda del grupo de 2 teclas negras. En Musiqueo, el Do siempre es rojo.',
        marks: { 60: NOTE_COLORS[0], 72: NOTE_COLORS[0] },
        labels: true,
      },
      {
        title: 'Encuentra el Do',
        text: 'Ahora sin ayuda: toca un Do.',
        task: {
          start: () => ({}),
          press: (m) => (pc(m) === 0 ? { done: true, msg: '¡Eso es! Has encontrado el Do.' } : { msg: 'Busca el grupo de 2 negras y mira a su izquierda.', bad: true }),
        },
      },
      {
        title: 'Cada nota, un color',
        text: 'Do rojo, Re naranja, Mi amarillo, Fa verde, Sol azul, La añil y Si violeta. Toca Do, Re y Mi en orden.',
        marks: whiteMarks(),
        labels: true,
        task: sequence([0, 2, 4]),
      },
    ],
  },
  {
    id: 'octava',
    icon: '🪜',
    title: '¿Qué es una octava?',
    steps: [
      {
        title: 'La octava',
        text: 'Del Do al siguiente Do hay 8 teclas blancas: eso es una octava. Después, las notas se repiten: Do, Re, Mi, Fa, Sol, La, Si… ¡y otra vez Do!',
        marks: { 60: NOTE_COLORS[0], 62: NOTE_COLORS[2], 64: NOTE_COLORS[4], 65: NOTE_COLORS[5], 67: NOTE_COLORS[7], 69: NOTE_COLORS[9], 71: NOTE_COLORS[11], 72: NOTE_COLORS[0] },
        labels: true,
      },
      {
        title: 'Sube la escalera',
        text: 'Toca las notas de la octava en orden: Do, Re, Mi, Fa, Sol, La, Si y Do.',
        marks: whiteMarks(),
        labels: true,
        task: sequence([0, 2, 4, 5, 7, 9, 11, 0]),
      },
      {
        title: 'Grave y agudo',
        text: 'Toca un Do de la izquierda y luego el Do de la derecha. Es la misma nota, pero suena más aguda.',
        task: {
          start: () => ({ low: null }),
          press(m, st) {
            if (pc(m) !== 0) return { msg: 'Busca un Do (a la izquierda del grupo de 2 negras).', bad: true };
            if (st.low == null || m <= st.low) {
              st.low = m;
              return { msg: '¡Bien! Ahora un Do más a la derecha.' };
            }
            return { done: true, msg: '¿Lo oyes? Misma nota, una octava más aguda. 🎉' };
          },
        },
      },
    ],
  },
];

let lesson = null;
let stepIdx = 0;
let taskState = null;
let taskDone = false;

export function initLessons() {
  $('lesson-prev').addEventListener('click', () => {
    if (stepIdx === 0) { closeLesson(); return; }
    showStep(stepIdx - 1);
  });
  $('lesson-next').addEventListener('click', () => {
    if (stepIdx < lesson.steps.length - 1) showStep(stepIdx + 1);
    else finishLesson();
  });
}

export function renderLessonList() {
  $('lesson').hidden = true;
  $('lesson-list').hidden = false;
  $('lesson-list').innerHTML = LESSONS.map((l, i) => `
    <button class="lesson-card" data-lesson="${l.id}">
      <span class="l-ico">${l.icon}</span>
      <span><b>${i + 1}. ${l.title}</b>${progress.lessons[l.id] ? '<span class="done">✓ Completada</span>' : `<span class="muted">${l.steps.length} pantallas</span>`}</span>
    </button>`).join('');
  $('lesson-list').querySelectorAll('[data-lesson]').forEach((b) => b.addEventListener('click', () => openLesson(b.dataset.lesson)));
}

function openLesson(id) {
  lesson = LESSONS.find((l) => l.id === id);
  $('lesson-list').hidden = true;
  $('lesson').hidden = false;
  setKeyBase(60);
  setInputHandler({ on: (e) => onPress(e.midi), off: (e) => keyEl(e.midi)?.classList.remove('down') });
  showStep(0);
}

function closeLesson() {
  setInputHandler(null);
  renderLessonList();
}

function showStep(i) {
  stepIdx = i;
  const step = lesson.steps[i];
  $('lesson-dots').innerHTML = lesson.steps.map((_, k) => `<span class="${k <= i ? 'on' : ''}"></span>`).join('');
  $('lesson-title').textContent = step.title;
  $('lesson-text').textContent = step.text;
  $('lesson-feedback').textContent = '';
  taskState = step.task ? step.task.start() : null;
  taskDone = !step.task;
  $('lesson-next').disabled = !taskDone;
  $('lesson-next').style.opacity = taskDone ? 1 : 0.5;
  $('lesson-next').textContent = i === lesson.steps.length - 1 ? '¡Terminar! ✓' : 'Siguiente →';
  $('lesson-prev').textContent = i === 0 ? '← Lecciones' : '← Atrás';
  renderMiniPiano(step);
}

function keyEl(midi) {
  return $('mini-piano').querySelector(`[data-midi="${midi}"]`);
}

/** Piano de 2 octavas (Do4–Si5) hecho con botones. */
function renderMiniPiano(step) {
  const root = $('mini-piano');
  const whites = [];
  for (let m = 60; m < 84; m++) if (!isBlack(m)) whites.push(m);
  const w = 100 / whites.length;
  let html = '';
  whites.forEach((m, i) => {
    const mark = step.marks?.[m];
    html += `<button class="k w ${mark ? 'mark' : ''}" data-midi="${m}" style="left:${i * w}%;width:${w}%;${mark ? `--mark:${mark}` : ''}">${step.labels ? name(m) : ''}</button>`;
  });
  for (let m = 60; m < 84; m++) {
    if (!isBlack(m)) continue;
    const i = whites.indexOf(m - 1);
    const mark = step.marks?.[m];
    html += `<button class="k b ${mark ? 'mark' : ''}" data-midi="${m}" style="left:${(i + 1) * w - w * 0.3}%;width:${w * 0.6}%;${mark ? `--mark:${mark}` : ''}"></button>`;
  }
  root.innerHTML = html;
  root.querySelectorAll('.k').forEach((k) => {
    k.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      emit({ type: 'on', midi: Number(k.dataset.midi), velocity: 0.8, source: 'touch' });
    });
    const up = () => emit({ type: 'off', midi: Number(k.dataset.midi), source: 'touch' });
    k.addEventListener('pointerup', up);
    k.addEventListener('pointerleave', up);
  });
}

function onPress(midi) {
  keyEl(midi)?.classList.add('down');
  const step = lesson?.steps[stepIdx];
  if (!step?.task || taskDone) return;
  const r = step.task.press(midi, taskState);
  const fb = $('lesson-feedback');
  fb.textContent = r.msg;
  fb.style.color = r.bad ? '#b45309' : '#16a34a';
  if (r.done) {
    taskDone = true;
    $('lesson-next').disabled = false;
    $('lesson-next').style.opacity = 1;
  }
}

function finishLesson() {
  progress.lessons[lesson.id] = true;
  saveProgress();
  checkMedals(builtInSongs(), LESSONS.length);
  closeLesson();
}
