# 🎹 Musiqueo · Aprende piano jugando

Aplicación web **educativa, gratuita y de código abierto** para que niños y niñas de 6 a 12 años aprendan piano con notas de colores que caen hacia el teclado, al estilo de Synthesia o Guitar Hero, pero pensada para aprender música de verdad.

- Sin anuncios, sin registro y sin recogida de datos. El progreso se guarda solo en el navegador.
- Funciona en tablet, móvil y ordenador, y también **sin conexión** (se puede instalar como app, PWA).
- Hecha con HTML, CSS y JavaScript (módulos ES), **sin frameworks ni compilación**.

👉 **Pruébala:** https://churrufli.github.io/aprendemusic/

## Qué incluye

| | |
| --- | --- |
| 🎹 **Notas que caen** | Piano de 2 octavas (3 en pantallas grandes, o las que necesite la canción). Las barras indican la duración y cada nota tiene siempre su color: Do rojo, Re naranja, Mi amarillo, Fa verde, Sol azul, La añil y Si violeta. |
| 🐢 **Modo Aprender** | La canción se para y espera a que toques la nota correcta. La tecla se ilumina como pista. |
| 🥁 **Modo Ritmo** | Las notas no paran: Perfecto / Bien / Fallo, rachas, puntos y de 1 a 3 estrellas. |
| 🎧 **Modo Escuchar** | La app toca la canción y muestra qué teclas pulsa. |
| 🎨 **Modo Libre** | Toca lo que quieras; las notas suben como estelas de colores. |
| 🔁 **Práctica** | Velocidad al 50 %, 75 % o 100 % y bucle de un fragmento (por compases). Cuenta atrás antes de empezar. Metrónomo opcional. |
| 🎼 **Aprender música** | Nombres de notas (Do-Re-Mi o C-D-E), pentagrama en clave de sol con la nota actual, resumen final con las notas que más cuestan y un consejo. |
| 🎓 **Lecciones** | Tres mini lecciones interactivas: teclas blancas y negras, dónde está el Do y qué es una octava. |
| 🏅 **Progreso** | Estrellas, récords y medallas guardados en el navegador. |
| 🎶 **12 instrumentos** | Piano, piano brillante, piano eléctrico, piano de juguete, caja de música, clavecín, órgano, marimba, sintetizador, 8 bits, nube (pad) y flauta. Todos sintetizados, así que funcionan sin conexión. Se eligen en Ajustes o en la propia pantalla de juego. |
| ✋ **Formas de tocar** | Pantalla táctil (multitáctil para acordes), teclado del ordenador y piano MIDI por USB. |
| 📂 **Importar canciones** | Sube archivos MIDI (`.mid`) o archivos `.zip` con MIDI dentro (uno o varios a la vez): elige la pista, transpón y simplifica acordes. Se guardan solo en tu navegador. |

### Tocar con el teclado del ordenador

| Teclas blancas | `A S D F G H J K L Ñ` |
| --- | --- |
| Teclas negras | `W E T Y U O P` |
| Cambiar de octava | `Z` (baja) y `X` (sube) |

### Piano MIDI

Conecta un piano o teclado MIDI por USB y se detecta solo (Chrome y Edge en ordenador o Android). Safari, incluido el del iPad, no tiene Web MIDI: la app muestra un aviso y se puede tocar con la pantalla.

## Canciones incluidas

Todas son de **dominio público** y las notas están escritas a mano:

| Fácil | Media | Difícil |
| --- | --- | --- |
| La escala de Do · Estrellita, ¿dónde estás? · Mary tenía un corderito · A la luz de la luna · Martinillo (Frère Jacques) | Cumpleaños feliz · Himno de la alegría (Beethoven) · Jingle Bells | Estrellita con acompañamiento (dos manos) · Para Elisa, inicio (Beethoven) |

> **Sobre derechos de autor:** el repositorio no incluye música de videojuegos, películas ni canciones actuales. Que el proyecto sea educativo no permite redistribuirla. Ese tipo de canciones se pueden **importar como MIDI** desde el dispositivo de cada persona; se guardan solo en su navegador y nunca se suben a ningún sitio.

## Ejecutar en local

Necesitas un servidor web estático (los módulos ES no funcionan abriendo el archivo con doble clic):

```bash
git clone https://github.com/churrufli/aprendemusic.git
cd aprendemusic
python3 -m http.server 8000
```

Y abre http://localhost:8000. También sirve `npx serve`, la extensión *Live Server* de VS Code o cualquier otro servidor.

### Tests

Con Node.js 20 o superior (no hay dependencias):

```bash
node --test tests/*.test.mjs
```

## Publicar en GitHub Pages

El repositorio ya trae el workflow `.github/workflows/pages.yml`, que ejecuta los tests y publica la web en cada cambio en `main`.

1. El repositorio debe ser **público** (o tener un plan de pago de GitHub).
2. Ve a **Settings → Pages** y en **Build and deployment → Source** elige **GitHub Actions**.
3. Sube los cambios a `main`. En la pestaña **Actions** verás el despliegue; al terminar, la web estará en `https://<usuario>.github.io/<repositorio>/`.

Cuando publiques cambios importantes, sube el número de `VERSION` en `sw.js` para que los dispositivos que la tienen instalada descarguen la versión nueva.

## Añadir canciones

Cada canción es un archivo JSON en `songs/`. Los tiempos van en **pulsos** (negras): `t` es cuándo empieza la nota y `d` cuánto dura.

```json
{
  "id": "mi-cancion",
  "title": "Mi canción",
  "author": "Tradicional",
  "category": "infantiles",
  "difficulty": "facil",
  "tempo": 100,
  "beatsPerBar": 4,
  "icon": "🎵",
  "license": "Dominio público",
  "source": "De dónde sale la melodía",
  "info": "Un dato curioso o un consejo para el niño.",
  "notes": [
    { "p": "C4", "t": 0, "d": 1 },
    { "p": "E4", "t": 1, "d": 1 },
    { "p": "G4", "t": 2, "d": 2 },
    { "p": "C4", "t": 4, "d": 2 },
    { "p": "E4", "t": 4, "d": 2 }
  ]
}
```

| Campo | Significado |
| --- | --- |
| `p` | Nota en notación inglesa con octava: `C4` es el Do central; `F#4` es Fa sostenido; también vale `Bb3`. |
| `t`, `d` | Inicio y duración en pulsos. `0.5` es una corchea y `2` una blanca. Dos notas con el mismo `t` forman un acorde. |
| `difficulty` | `facil`, `media` o `dificil`. |
| `category` | `primeras`, `infantiles`, `tradicional`, `clasica`, `educativas`, `villancicos`, `videojuegos` o `personalizadas`. |
| `beatsPerBar` | Pulsos por compás (4 para 4/4, 3 para 3/4). Se usa para practicar fragmentos. |

Después añade el archivo a `songs/index.json` y a la lista `FILES` de `sw.js`, y ejecuta los tests (comprueban el formato y que no se te olvide nada).

## Packs de canciones MIDI

Para cargar muchas canciones de una vez, en **Elige una canción → Importar canciones** puedes seleccionar varios `.mid` a la vez o uno o varios **`.zip`** con archivos `.mid` dentro.

Opcionalmente, el `.zip` puede incluir un archivo `musiqueo-pack.json` con los datos de cada canción (tienes una plantilla en [`docs/pack-plantilla/`](docs/pack-plantilla/musiqueo-pack.json)):

```json
{
  "name": "Mi pack",
  "songs": [
    { "file": "mi-cancion.mid", "title": "Mi canción", "category": "videojuegos", "difficulty": "media", "icon": "🍄", "track": 0, "transpose": 0, "simplify": true }
  ]
}
```

Todos los campos menos `file` son opcionales (`track` puede ser un número o una lista de pistas, y `"fit": false` desactiva el encaje en 3 octavas). Si faltan, la app elige sola las pistas de melodía (descarta percusión, bajos, efectos y acompañamientos, y une las pistas que se reparten la melodía), la transpone, la encaja en 3 octavas y deja solo la nota más aguda de los acordes. Los packs son personales: no los subas al repositorio (el `.gitignore` ya ignora `.mid` y `.zip`).

## Estructura del proyecto

```
index.html              Pantallas: Inicio, Canciones, Jugar, Resultados, Lecciones, Medallas, Ajustes
manifest.webmanifest    Datos para instalarla como app (PWA)
sw.js                   Service worker: funcionamiento sin conexión
css/styles.css          Estilos
js/app.js               Arranque y navegación; conecta la entrada con el sonido
js/core/                Lógica sin interfaz (probada con tests)
  audio.js              Motor de sonido con Web Audio API, metrónomo
  instruments.js        Recetas de los instrumentos sintetizados (añadir uno = añadir un objeto)
  input.js              Teclado del ordenador y Web MIDI
  game.js               Reglas de los modos Aprender, Ritmo y Escuchar; bucle de fragmentos
  scoring.js            Ventanas de tiempo, puntos, estrellas y consejos
  music.js              Notas, colores, rangos de teclado
  library.js            Catálogo de canciones (incluidas e importadas)
  midi-convert.js       De MIDI al formato de Musiqueo
  zip.js                Lector de packs .zip
  storage.js            Ajustes, progreso y canciones importadas (localStorage)
  medals.js             Medallas
js/ui/                  Pantallas
  stage.js              Canvas: notas que caen y piano táctil
  staff.js              Pentagrama
  play.js               Pantalla de juego, Modo Libre y resultados
  songs.js              Lista de canciones, ficha e importación
  lessons.js            Mini lecciones
  settings.js, medals.js
songs/                  Canciones (JSON)
vendor/                 @tonejs/midi (MIT) y fuente Nunito (OFL), incluidas para funcionar sin conexión
tests/                  Tests con node:test
```

## Próximos pasos (la arquitectura ya está preparada)

- Perfiles locales para varios niños en el mismo dispositivo.
- Minijuegos: Atrapa la nota, Oído musical, Eco musical, Sigue el ritmo, El pentagrama, Detective musical, Memoria musical, Pequeño compositor.
- Más lecciones: figuras y silencios, clave de fa, intervalos, escalas, acordes, dos manos.
- Sonido de piano con samples de licencia libre (además de los instrumentos sintetizados).
- Traducciones a otros idiomas.
- Compatibilidad con MusicXML.

## Futuro: app Android (APK) con Capacitor

Como Musiqueo es una web estática, se puede empaquetar como app nativa con [Capacitor](https://capacitorjs.com/) sin cambiar el código:

```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init Musiqueo org.musiqueo.app --web-dir=www
# Copia la web a www/ (los mismos archivos que publica el workflow)
mkdir -p www && cp -r index.html manifest.webmanifest sw.js css js songs icons vendor www/
npx cap add android
npx cap open android   # abre Android Studio → Build → Build APK
```

Cada vez que cambies la web, vuelve a copiarla a `www/` y ejecuta `npx cap sync`. Las carpetas `android/`, `www/` y `node_modules/` no se suben al repositorio.

## Licencia

Código bajo licencia [MIT](LICENSE). Las canciones incluidas son de dominio público (los arreglos y ejercicios propios, CC0). Librerías de terceros: [@tonejs/midi](https://github.com/Tonejs/Midi) (MIT) y la fuente [Nunito](https://github.com/googlefonts/nunito) (SIL OFL 1.1); sus licencias están en `vendor/`.

¿Quieres colaborar? Lee [CONTRIBUTING.md](CONTRIBUTING.md).
