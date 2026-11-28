# Cómo colaborar con Musiqueo

¡Gracias por querer ayudar! Musiqueo es un proyecto educativo, gratuito y libre para que niños y niñas de 6 a 12 años aprendan música jugando.

## Principios

- **Para niños:** textos cortos y claros en español, botones grandes, nada de frustración. Se premia el esfuerzo, no se castiga el error.
- **Sin anuncios, sin registro, sin recogida de datos.** Todo se guarda en el navegador (`localStorage`).
- **Sin compilación.** HTML, CSS y JavaScript con módulos ES. Cualquiera puede abrir un archivo y entenderlo.
- **Respeto a los derechos de autor.** En el repositorio solo hay canciones de dominio público o con licencia libre. Nada de música de videojuegos, películas o canciones actuales.

## Preparar el entorno

```bash
git clone https://github.com/churrufli/aprendemusic.git
cd aprendemusic
python3 -m http.server 8000   # o cualquier servidor estático
# abre http://localhost:8000
```

Para los tests necesitas Node.js 20 o superior (no hay dependencias que instalar):

```bash
node --test tests/*.test.mjs
```

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `js/core/` | Lógica sin interfaz: sonido, entrada, reglas de juego, puntuación, almacenamiento, conversión MIDI. Se puede probar con Node. |
| `js/ui/` | Pantallas y dibujo en canvas. |
| `songs/` | Canciones en JSON + `index.json`. |
| `vendor/` | Librerías y fuentes de terceros, con su licencia. |
| `tests/` | Tests con `node:test`. |

## Añadir una canción

1. Comprueba que la melodía es de **dominio público** (o que tienes permiso) y apunta de dónde sale.
2. Crea `songs/mi-cancion.json` siguiendo el formato del README. El `id` debe coincidir con el nombre del archivo.
3. Añádela a `songs/index.json` y a la lista `FILES` de `sw.js`.
4. Ejecuta los tests: validan el formato y que no falte nada.
5. Pruébala en el Modo Escuchar para comprobar que suena bien.

## Añadir un módulo o minijuego

La arquitectura está pensada para crecer. Un minijuego nuevo debería:

- Vivir en su propio archivo dentro de `js/ui/` (y su lógica pura en `js/core/` si la tiene).
- Tener su `<section class="screen" data-screen="...">` en `index.html` y un botón con `data-go`.
- Recibir las teclas con `setInputHandler({ on, off })` de `js/app.js`, así funciona igual con pantalla, teclado y MIDI.

## Pull requests

- Una mejora por PR, con una descripción breve de qué cambia y cómo probarlo.
- Los tests deben pasar (GitHub Actions los ejecuta en cada PR).
- Si añades un archivo nuevo a `js/`, inclúyelo en `sw.js` para que funcione sin conexión.
