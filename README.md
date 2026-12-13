# Rootmates · maqueta interactiva de la app

Maqueta navegable (móvil primero) de la app de Rootmates: splash animado, creación del ramo, feed de ramos
compatibles, perfiles, chats con regaderas, avisos y evento. Es un proyecto web independiente (Vite + JavaScript
sin framework); no depende de ninguna plataforma externa.

## Cómo verla ya (sin instalar nada)

Abre `dist/index.html` con doble clic. Funciona en Chrome, Edge y Safari. En escritorio se muestra dentro de un marco
de móvil; en el móvil ocupa toda la pantalla.

## Cómo ejecutar el proyecto (para modificarlo)

Necesitas [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install        # instala Vite (única dependencia)
npm run dev        # servidor de desarrollo en http://localhost:5173 (con recarga automática)
npm run build      # genera la versión final en dist/
npm run preview    # sirve dist/ en http://localhost:4173
```

Para probarla en tu móvil con `npm run dev`, abre en él la dirección «Network» que aparece en la terminal
(mismo wifi que el ordenador).

## Estructura

```
index.html
src/
  main.js              arranque, navegación entre pantallas y pila «volver»
  state.js             estado de la demo (ramo, chats, regaderas) · se reinicia al recargar
  data/
    flores.js          categorías → opciones → flor (SVG) y cálculo de afinidad
    usuarios.js        personas ficticias, sus ramos y los chats iniciales
    ramoPapel.js       papel y cordel del ramo (sacados de tus ramos de ejemplo)
  components/
    ramo.js            composición del ramo con las flores originales, recorte al cucurucho + zonas táctiles
    leyendaBtn.js      botón de bombilla → leyenda
    tooltip.js         etiqueta que se abre al tocar una flor (sin hover)
    regaderas.js       las tres regaderas del chat
    tabbar.js          barra inferior (Inicio · Chats · Avisos · Mi perfil)
    avatar.js          foto de perfil (o avatar ilustrado de sustitución)
  screens/
    splash.js  leyenda.js  perfil.js  inicio.js  perfilUsuario.js  chats.js  chat.js  avisos.js  evento.js
  styles/
    base.css           tipografías, paleta, botones, barra inferior, tooltip, ramo
    screens.css        estilos de cada pantalla
public/assets/
  flores/              los 13 SVG originales de las flores (svgs_definitivas)
  flores-splash/       corolas de la animación de la casa
  logo/                isotipo y logotipo
  fonts/               Kalamayka (variable), Relieo Display y KalamaykaFix-* (ver «Notas»)
  regaderas/           regadera_llena.png (original) y regadera_vacia.png (generada)
  avatars/             aquí van las fotos de perfil, si las hay
```

## Cómo modificar cosas habituales

- **Qué flor representa cada opción:** `src/data/flores.js` (campo `flor`, nombre del SVG sin extensión).
  Cada opción debe usar una flor distinta.
- **Textos de las opciones y descripciones de los perfiles:** `src/data/flores.js`.
- **Personas del feed, sus ramos y los chats iniciales:** `src/data/usuarios.js`. El nombre de la persona
  que usa la app (el que sale en «… ha vaciado una regadera») es `YO.nombre`.
- **Fotos reales de perfil:** copia la imagen en `public/assets/avatars/` y pon su nombre en el campo `foto`
  del usuario (`foto: 'lucia.jpg'`). Se recortan en círculo; mejor cuadradas.
- **Cambiar una flor por otra versión:** sustituye el SVG en `public/assets/flores/` manteniendo el nombre.
  Todos tienen el tallo abajo y la flor arriba; el ramo los gira desde la base del tallo.
- **Colocación de las flores en el ramo:** `HUECOS` en `src/components/ramo.js` (ángulo y escala de cada hueco),
  `CUCURUCHO` (zona dentro de la que se ven los tallos) y `CABEZA` (zona sensible de cada flor para el tooltip).
- **Regaderas:** sustituye `regadera_llena.png` y `regadera_vacia.png` (mismo tamaño) o cambia la ruta en
  `src/components/regaderas.js`.
- **Colores:** variables al inicio de `src/styles/base.css` (`--morado`, `--rosa`, `--amarillo`, `--texto`).

## Flujo de la demo

1. **Splash:** fondo morado y logotipo en blanco que aparece de izquierda a derecha con un frente desenfocado (fundido, como el texto de la animación de la casa); entra solo en la app (tocar = saltar).

_En ordenador (pantalla ancha con ratón) solo se muestra el texto "La app solo está disponible en el móvil"; la app completa se ve en móvil._
2. **Mi perfil:** una opción por categoría (se puede cambiar hasta confirmar) → «Crear mi ramo» → ramo + acceso al feed.
3. **Inicio:** rejilla de dos columnas con ramo y, debajo, el porcentaje de similitud con tu ramo (categorías en las que coincidís, de 6). La bombilla abre la leyenda del significado de las flores (en móvil no hay hover). «Ver perfil» → perfil → «Abrir chat».
4. **Chats:** tocar una regadera llena la vacía (se mantiene mientras dure la demo). Con 2 vacías aparece el aviso
   «Ojo con compartir maceta…» y con las 3 vacías el mensaje destacado «¡Ups!…».
5. **Avisos:** encuentro del 23 de enero en CentroCentro → «Descubre el evento».

## Notas

- Las fotos de las personas son avatares ilustrados de sustitución (no hay fotos en los recursos).
- `regadera_vacia.png` está generada a partir de `regadera_llena.png` (se sustituye la zona del agua por el color del
  cuerpo de la regadera). Si tienes tu versión vacía, sustitúyela.
- Kalamayka trae mal los signos `¡` y `¿` (se montan sobre la letra siguiente); `KalamaykaFix-Regular/Medium/Semibold.ttf` contienen solo esos
  dos signos corregidos y se aplica mediante `unicode-range` en `base.css`.
- `dalia.svg` y `allium-ornamental.svg` pesan 1,5–1,7 MB; funcionan bien pero conviene optimizarlos si la app se publica.
- Los datos no se guardan: al recargar la página la demo vuelve al principio.
