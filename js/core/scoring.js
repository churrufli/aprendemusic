// Reglas de puntuación (puras, testeables).

/** Ventanas de tiempo (segundos) para juzgar una pulsación en Modo Ritmo. */
export const WINDOWS = { perfect: 0.07, good: 0.16 };

/** Devuelve 'perfect', 'good' o null según la diferencia de tiempo. */
export function judge(deltaSeconds) {
  const d = Math.abs(deltaSeconds);
  if (d <= WINDOWS.perfect) return 'perfect';
  if (d <= WINDOWS.good) return 'good';
  return null;
}

/** Puntos de un acierto. La racha multiplica (hasta x4) para premiar la constancia. */
export function pointsFor(grade, combo) {
  const base = grade === 'perfect' ? 100 : 50;
  const mult = Math.min(4, 1 + Math.floor(combo / 10));
  return base * mult;
}

/** Precisión 0..1 en Modo Ritmo. Un "Bien" cuenta como medio acierto perfecto. */
export function rhythmAccuracy({ perfect, good, total }) {
  if (!total) return 0;
  return (perfect + good * 0.75) / total;
}

/** Precisión 0..1 en Modo Aprender: notas correctas frente a intentos equivocados. */
export function learnAccuracy({ correct, wrong }) {
  const tries = correct + wrong;
  return tries ? correct / tries : 0;
}

/**
 * Estrellas (1 a 3). Terminar una canción siempre da al menos 1 estrella:
 * reforzamos el esfuerzo, no castigamos.
 */
export function starsFor(accuracy) {
  if (accuracy >= 0.9) return 3;
  if (accuracy >= 0.7) return 2;
  return 1;
}

/** Consejo sencillo según el resultado. */
export function tipFor({ mode, accuracy, worst }) {
  if (accuracy >= 0.95) return '¡Increíble! Prueba el Modo Ritmo o sube la velocidad.';
  if (mode === 'rhythm' && accuracy < 0.6) return 'Prueba primero el Modo Aprender o baja la velocidad al 50 %.';
  if (worst) return `Fíjate en la nota ${worst}: búscala en el teclado antes de empezar.`;
  if (accuracy >= 0.8) return '¡Muy bien! Repite la canción para conseguir 3 estrellas.';
  return 'Escucha primero la canción en el Modo Escuchar y luego inténtalo otra vez.';
}
