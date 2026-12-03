# MarinoStudio · Guía técnica y de entrevistas

## 1. Descripción general

MarinoStudio permite montar videos cortos con archivos locales en un editor de escritorio que se ejecuta en el navegador. Una **composición** describe qué aparece o suena, en qué pista, desde qué instante y durante cuánto tiempo. La edición cambia esa descripción y la exportación genera un archivo nuevo.

- **Biblioteca.** Importa MP4, WebM, PNG, JPG, JPEG, WebP, MP3 y WAV mediante selector o arrastre de archivos. Permite buscar por nombre, filtrar por tipo, previsualizar una fuente y añadirla a una pista.
- **Edición.** Crea, reordena y elimina pistas visuales y de audio. Mueve, recorta, divide, duplica y elimina clips. Hay zoom, ajuste magnético, cuadrícula configurable, cabezal de reproducción y deshacer/rehacer. La proporción puede ser 16:9, 9:16 o 1:1.
- **Propiedades.** Añade títulos con texto, color, tamaño y posición. El inspector expone brillo, contraste y saturación para imágenes y video, y volumen, silencio y velocidad para audio y video.
- **Sesión y salida.** Crea, abre, guarda y elimina proyectos del navegador. La demostración genera dos ilustraciones en Canvas y un WAV sintetizado localmente, y los combina con un título. Exporta MP4 o WebM en tres niveles de resolución, con progreso, cancelación y descarga. Ofrece interfaz en EN y ES y temas claro y oscuro.

El alojamiento entrega archivos estáticos. Las APIs de archivos y multimedia del navegador leen y previsualizan las fuentes, IndexedDB guarda el proyecto y FFmpeg.wasm codifica dentro de un worker. La aplicación carece de cuentas, API de edición, sincronización entre dispositivos y almacenamiento remoto. El aislamiento por origen implica que un despliegue en otro dominio parte con su propio almacenamiento.

## 2. Stack tecnológico

Versiones directas comprobadas en los manifiestos instalados bajo `node_modules` y en el importador principal de `pnpm-lock.yaml`. Los rangos de `package.json` expresan compatibilidad. Las razones de la tabla explican cómo encaja cada herramienta en este código y las alternativas son comparaciones técnicas.

| Tecnología | Versión instalada | Uso y alternativa |
| --- | --- | --- |
| React y React DOM | 19.3.1 ambos | Componentes y hooks para el editor, montaje con `createRoot` y suscripción al reloj con `useSyncExternalStore`. Vue o Svelte ofrecen otros modelos de reactividad. |
| TypeScript | 7.0.2 | Configuración estricta y contratos para clips, acciones y eventos. JavaScript con JSDoc puede conservar parte del tipado. La validación en tiempo de ejecución resuelve un problema distinto. |
| Vite y `@vitejs/plugin-react` | 8.4.0 y 6.3.0 | Servidor de desarrollo, compilación estática, módulos dinámicos, URLs de assets y worker en formato ES. Webpack o Rsbuild podrían cubrir una configuración equivalente. |
| Material UI e iconos MUI | 9.6.0 ambos | Diálogos, menús, campos, sliders, avisos e iconos con un tema compartido. Radix con CSS propio da más control visual a cambio de integrar el estilo. |
| `@emotion/react` y `@emotion/styled` | 11.14.0 y 11.14.1 | Motor de estilos que acompaña a MUI. La geometría específica del editor vive en CSS. CSS Modules con primitivas de UI es otra combinación posible. |
| `react-resizable-panels` | 4.27.0 | Divide el editor en filas y columnas con separadores y tamaños mínimos. CSS Grid puede definir la geometría, aunque la interacción de redimensionar requiere trabajo adicional. |
| Dexie | 4.4.7 | Simplifica índices, consultas y transacciones asíncronas de IndexedDB. IndexedDB nativo o `idb` son alternativas con distintos niveles de abstracción. |
| `@ffmpeg/ffmpeg` y `@ffmpeg/core` | 0.12.15 y 0.12.10 | La primera es la API JS que maneja el worker, y la segunda proporciona el núcleo FFmpeg compilado a WebAssembly. WebCodecs requeriría además integrar lectura y escritura de contenedores y el pipeline de composición. |
| i18next y react-i18next | 27.2.10 y 18.0.3 | Catálogos locales, plurales, interpolación y rerenderizado al cambiar el idioma. FormatJS es otra opción con mensajes ICU. |
| Oxlint | 1.95.0 | Análisis estático con reglas de React y TypeScript, incluida la de hooks. ESLint es una alternativa configurable. |
| `@types/node`, `@types/react`, `@types/react-dom` | 26.6.11, 19.3.3, 19.3.0 | Declaraciones para el chequeo estático de herramientas y componentes. Versiones de tipos y runtimes se comprueban por separado. |

El entorno consultado ejecuta Node.js 24.22.3. El proyecto documenta Node 24, fija pnpm 11.25.0 en `packageManager` y usa `node:test` y `node:assert/strict`. Vitest sería una opción si el equipo necesita pruebas integradas con la transformación de Vite. `netlify.toml` define el despliegue estático de `dist/` y el tipo MIME de WASM.

## 3. Arquitectura

| Ruta | Responsabilidad |
| --- | --- |
| `index.html`, `src/main.tsx` | Metadatos y favicon. Inicialización de i18n y montaje de React en `StrictMode`. |
| `src/app/` | `App` y tema, catálogos EN/ES, configuración de idioma y errores traducibles. |
| `src/assets/` | Marca vectorial compartida por favicon y toolbar. |
| `src/features/editor/` | `Editor` coordina las operaciones. `Toolbar`, `Tool` y `editor.css` definen controles y layout. |
| `src/features/timeline/` | `Timeline` maneja la interacción, `composition.ts` las reglas de edición y `history.ts` el historial. |
| `src/features/media-library/` | Panel de biblioteca, cola de importación, validación y lectura de archivos, formato legible de tamaño y duración. |
| `src/features/inspector/` | Campos según el tipo de clip y callbacks de edición. |
| `src/features/preview/` | Fuente individual, composición por capas, Canvas para títulos y reloj compartido. |
| `src/features/projects/` | Diálogo de proyectos y confirmación de borrado, restauración, autoguardado, Dexie y demostración. |
| `src/features/export/` | Configuración, estado y descarga en el diálogo. Pipeline FFmpeg en un módulo separado. |
| `tests/` | Pruebas unitarias del motor de edición y del reducer. |

```mermaid
flowchart TD
    Main["main.tsx"] --> App["App y ThemeProvider"]
    Main --> I18n["i18next y catálogos EN / ES"]
    App --> Editor["Editor: coordinación y estado compartido"]
    I18n --> UI["Toolbar, biblioteca, timeline, inspector y diálogos"]
    Editor -->|props y datos derivados| UI
    UI -->|callbacks de UI| Editor
    Editor --> Hist["useComposition y historyReducer"]
    Hist --> Rules["Reglas de composition.ts"]
    Editor --> Lib["useMediaLibrary"]
    Lib --> Import["File, Blob, elementos multimedia y Canvas"]
    Editor --> Clock["Reloj externo de reproducción"]
    Clock -->|suscripciones selectivas| Playback["Playhead, tiempo y CompositionPreview"]
    Editor -->|composición y recursos| Playback
    Editor --> Save["useProjectAutosave y storage.ts"]
    Save <-->|transacciones| DB["IndexedDB vía Dexie"]
    Editor --> Export["ExportDialog"]
    Export -->|import dinámico| FF["exportComposition"]
    FF <-->|archivos y comandos| Worker["Worker de FFmpeg y núcleo WASM"]
    Export --> Download["Blob y enlace de descarga"]
    App --> Prefs["localStorage"]
    I18n --> Prefs
```

El estado de edición vive en el ancestro común de los paneles. Por ejemplo, el timeline emite `onMove`, `Editor` despacha una edición y `placeClip` calcula la composición resultante. Luego el timeline y el preview reciben ese mismo estado y el autoguardado observa el cambio. El reloj es un caso distinto porque su alta frecuencia justifica una suscripción separada.

Se aplican flujo unidireccional, estado elevado, reducer con acciones, actualizaciones inmutables y separación entre reglas de dominio y efectos del navegador. `storage.ts` encapsula el acceso a IndexedDB y los hooks agrupan ciclos de vida de sesión, archivos y reloj. Redux, un bus de eventos de aplicación o una arquitectura de backend quedan fuera de este diseño.

## 4. Gestión de estado

| Estado | Propietario y representación |
| --- | --- |
| Composición e historial | `Editor` mediante `useComposition`. `Composition` contiene `tracks`, `clips` y `aspect`. |
| Proyecto y guardado | `useProjectAutosave` gestiona ID, nombre, disponibilidad y estado de guardado. `Project` añade `updatedAt` a la composición persistida. |
| Recursos | `useMediaLibrary` mantiene medios, importaciones pendientes y selección de fuente. Cada medio tiene ID, clase, metadatos, bytes y URLs temporales. |
| Selección y paneles | `Editor` almacena el ID del clip seleccionado y deriva el objeto actual desde la composición. También controla el modo fuente/composición, la cuadrícula, los diálogos y los avisos. |
| Interacción puntual | `Timeline` conserva zoom, ajuste, menú y gesto. Biblioteca, reproductor de fuente e inspector mantienen su propio estado de UI. |
| Reproducción y preferencias | El reloj creado para el editor se suscribe en componentes específicos. Tema en `App` y contexto de MUI. Idioma en la instancia i18next. |

Una pista tiene `id`, `name` y `kind` visual o audio. Todos los clips tienen `id`, `trackId`, `start` y `length`. Los clips multimedia referencian `assetId` y llevan `offset`, velocidad y parámetros audiovisuales. El clip de texto lleva contenido, color, tamaño y coordenadas. La unión discriminada permite que TypeScript deduzca los campos disponibles al inspeccionar `kind`.

Fragmento real de [`src/features/timeline/history.ts`](src/features/timeline/history.ts).

```ts
case 'edit': {
  const next = action.update(current)
  return next === current ? history : { current: next, past: [...past.slice(-99), current], future: [] }
}
```

`undo` toma la última composición de `past` y pone la actual al frente de `future`. `redo` recorre el camino inverso. Una edición válida abre otra rama y vacía el futuro. El historial retiene hasta 100 estados anteriores, comparte referencias de partes intactas y se reinicia al cambiar de proyecto. Eliminar un recurso todavía usado se bloquea. Al permitir eliminarlo, el reducer limpia las referencias a ese recurso en todo el historial, evitando restaurar clips huérfanos.

El editor no se suscribe al tiempo de cada fotograma. `Playhead`, `TimelineStatus` y `CompositionPreview` leen el reloj mediante `useSyncExternalStore`. `useMemo` conserva el orden de capas y el mapa de recursos mientras sus entradas mantienen referencia. Las referencias guardan valores imperativos como temporizadores y gestos. Los campos numéricos del inspector confirman al perder foco, y el gesto de clip modifica la presentación antes de confirmar una sola edición al soltar. Esta separación reduce actualizaciones de dominio, aunque los paneles todavía pueden rerenderizar cuando cambia el estado compartido.

## 5. Motor de edición

### Coordenadas y tiempo

El timeline usa una cuadrícula CSS desplazable, con encabezados de pista y regla fijos al hacer scroll. La duración máxima es el mayor `start + length`. El área navegable toma el mayor valor entre duración más 5 s y 15 s dividido por el zoom. La regla adapta el paso con el zoom y con el horizonte para limitar el número de marcas. El clip se dibuja a `start × rate` con ancho proporcional a `length × rate` y un mínimo visual de 12 px. Ese mínimo facilita interactuar con clips cortos y deja intacta su duración.

Fragmento de [`src/features/timeline/Timeline.tsx`](src/features/timeline/Timeline.tsx).

```ts
const rate = 56 * zoom / 1000
const duration = durationOf(composition)
const horizon = Math.max(duration + 5000, 15000 / zoom)
```

Con zoom 1, un segundo ocupa 56 px. Si el usuario pulsa a 112 px del inicio de la regla, el tiempo propuesto es 2000 ms, acotado por el reloj a la duración actual. El ajuste magnético busca el punto más cercano entre cero, el cabezal y los bordes de otros clips. Convierte 9 px a milisegundos con `9 / rate` para conservar una tolerancia visual parecida al cambiar el zoom. Las posiciones de edición se redondean en milisegundos. Los 30 fps son de exportación.

### Arrastre y reglas de colocación

Hay dos caminos. Para archivos del sistema, `MediaLibrary` usa eventos HTML de arrastre y lee `DataTransfer.files`. `Editor` evita la navegación accidental cuando el navegador recibe un archivo. Para recursos y clips internos se usan Pointer Events con `setPointerCapture`. Al soltar, `document.elementFromPoint(...).closest('[data-track-id]')` identifica el carril. Desde la biblioteca se usa la posición absoluta dentro del carril, mientras que al mover un clip se suma el desplazamiento horizontal a su inicio original.

`placeClip` rechaza pistas incompatibles. Audio va en pistas de audio, y video, imagen y texto van en pistas visuales. Ordena los clips vecinos de la pista destino y, si hay colisión, mueve el clip hasta el final del vecino. Puede repetir el ajuste con varios vecinos consecutivos. El resto conserva su posición. El botón de añadir elige una pista preferida, busca una compatible o crea una cuando hace falta, y coloca el clip después del último de esa pista.

### Recorte, división y velocidad

- **Borde izquierdo.** Cambia inicio y duración preservando el final. En audio y video calcula el nuevo `offset` como `offsetAnterior + (inicioNuevo − inicioAnterior) × velocidad`. Respeta el vecino anterior y el comienzo de la fuente.
- **Borde derecho.** Cambia la duración. El máximo depende del siguiente vecino y, en audio y video, del material restante de la fuente. El mínimo de recorte es 100 ms o la longitud original si esta ya es menor.
- **División.** Usa la posición del cabezal. Exige al menos 100 ms en cada lado. El lado izquierdo conserva ID y offset, el derecho recibe ID nuevo y ajusta el offset de audio/video por la duración reproducida a su velocidad. Si el punto es inválido devuelve la composición original.
- **Velocidad.** `changeSpeed` escala la duración por `velocidadAnterior / velocidadNueva`, redondea hacia abajo y limita el resultado al espacio disponible antes del vecino, con un mínimo de 1 ms.

La edición es **no destructiva** porque estas operaciones alteran instrucciones y referencias. Dividir un video crea dos clips que apuntan al mismo archivo. Por ejemplo, con offset de 360 ms, inicio en 0 y velocidad 2×, una división en 920 ms hace que la segunda mitad arranque en 2200 ms de la fuente. El cálculo se usa también para previsualizar.

Fragmento de [`src/features/timeline/composition.ts`](src/features/timeline/composition.ts).

```ts
export function sourceTime(clip: MediaClip, time: number) { return (clip.offset + (time - clip.start) * clip.speed) / 1000 }
```

### Cabezal y reproducción

`playbackClock.ts` usa `requestAnimationFrame` y un origen derivado de `performance.now()`. Calcula la posición por tiempo transcurrido y publica al avanzar al menos 25 ms, además de publicar en acciones como salto, inicio, pausa o fin. `Playhead` convierte el tiempo publicado en `translateX`. Arrastrar en la regla o mover el slider llama a `seek` y reajusta el origen. Al terminar se pausa en la duración total y al volver a reproducir desde el final se empieza en cero. Este reloj coordinado con elementos HTML es adecuado para una previsualización aproximada de edición.

## 6. Procesamiento multimedia

### Lectura y miniaturas

`importMedia.ts` clasifica por extensión reconocida y rechaza archivos vacíos. Para imágenes usa `Image.decode()` y lee `naturalWidth` y `naturalHeight`. Para video y audio crea elementos temporales, espera `loadeddata` y comprueba que la duración sea finita y positiva. Una espera individual de evento multimedia tiene un límite de 15 s. Si la duración llega como infinita, intenta un salto al final y luego vuelve al inicio, una recuperación para ciertos WebM locales. Una extensión admitida todavía depende de que el navegador pueda decodificar su códec.

En video, `videoThumbnail` dibuja el fotograma disponible en un Canvas cuyo lado mayor tiene como máximo 320 px y lo serializa como JPEG con calidad 0,8. Las imágenes reutilizan la URL original para la miniatura y el audio muestra un icono. `useMediaLibrary` encadena lotes en una cola de promesas y atiende cada archivo en serie. Si falla uno, comunica el error con su nombre y sigue con el resto si la sesión sigue activa.

### Binarios y URLs

- **`Blob`.** Datos binarios inmutables con tamaño y tipo MIME opcional. Se usa para miniaturas e imágenes de título, además del video resultante.
- **`File`.** Especialización de `Blob` con nombre y fecha de última modificación. Es lo que entrega el selector. El importador guarda sus bytes por la interfaz `Blob` y conserva el nombre por separado.
- **Object URL.** Referencia temporal `blob:` apta para `src` o un enlace de descarga. `URL.createObjectURL` permite acceder al objeto local sin traducirlo a base64. `URL.revokeObjectURL` libera la referencia cuando deja de usarse. Al reabrir un proyecto, se crean URLs nuevas desde los binarios persistidos.

### Composición y propiedades

`Preview.tsx` reproduce el recurso seleccionado como fuente con controles propios. `CompositionPreview.tsx` muestra capas activas según `start <= time < end`, con el tiempo visible limitado al último milisegundo al final. `orderedClips` ordena las pistas de abajo hacia arriba en la pila visual, de modo que las pistas de más arriba en la lista se dibujan después y quedan encima. Se montan `img`, `video`, `audio` o `canvas` según el tipo. Los videos e imágenes mantienen su proporción visual con `object-fit: contain`.

La previsualización usa filtros CSS para brillo, contraste y saturación. Para audio/video, `MediaLayer` aplica `playbackRate`, `volume` y `muted`. Corrige `currentTime` cuando el error supera 0,2 s al reproducir o 0,016 s en pausa. Los títulos usan `drawTitle` en `src/features/preview/title.ts`, que dibuja líneas separadas por saltos de línea, posiciona en porcentajes y calcula el tamaño relativo a la altura. La misma función rasteriza el título para exportar. El inspector controla propiedades por tipo y limita sus valores. Por ejemplo, la velocidad se edita entre 0,5× y 2×.

## 7. Exportación

**WebAssembly** es un formato binario ejecutable con el que el navegador puede usar código compilado de otros lenguajes. Aquí ejecuta el núcleo de FFmpeg. **Web Worker** es un contexto JavaScript separado del hilo de UI. Aquí el worker lo crea y administra `@ffmpeg/ffmpeg`, y Vite configura su salida como ES module. La UI inicia el trabajo, envía entradas y recibe eventos y bytes. Canvas para títulos y la preparación de archivos están orquestados desde el hilo principal. Se usa el núcleo de un solo hilo y la orden limita a uno los hilos de filtros y del encoder.

### Del modelo al archivo

1. `ExportDialog.start` carga `exportComposition.ts` con `import()` y lo invoca con composición, recursos, opciones, señal de aborto y callback de progreso. `ffmpeg.load` resuelve JS y WASM servidos junto a la aplicación.
2. `dimensions` calcula píxeles desde proporción y resolución. Por ejemplo, 720 con 16:9 produce 1280 × 720. En vertical el valor elegido corresponde al ancho, y en cuadrado a ambos lados. Se genera una base negra que dura lo mismo que la composición.
3. La exportación copia cada medio utilizado una vez al sistema de archivos virtual de FFmpeg, reutilizando su índice de entrada a través de un mapa. Los títulos se convierten en PNG mediante Canvas. Para video con clips potencialmente audibles se lee la salida de `ffmpeg -i` y se detecta si existe un flujo de audio.
4. Cada video se recorta con `trim` y se ajusta con `setpts`. Imágenes y títulos repiten un fotograma para cubrir su duración. El grafo escala preservando proporción, aplica ajustes de color y centra cada capa con `overlay` durante el intervalo del clip. PNG y títulos mantienen el canal alfa durante la composición. El video final usa `yuv420p`.
5. Las fuentes audibles pasan por `atrim`, `atempo`, remuestreo a 48 kHz, volumen y `adelay` para alinearse con el timeline. `amix` suma las entradas sin normalizar y `apad` rellena el final. Una composición sin audio activo se exporta sin pista de audio.
6. `exec` codifica a 30 fps. MP4 emplea H.264 con `libx264` y AAC si hay audio. WebM emplea VP8 con `libvpx` y Opus si hay audio. `readFile` recupera el resultado y lo convierte en Blob. El diálogo crea una Object URL y la ofrece mediante un enlace con atributo `download`.

Fragmento de [`src/features/export/exportComposition.ts`](src/features/export/exportComposition.ts).

```ts
await ffmpeg.load({
  coreURL: new URL(corePath, location.href).href,
  wasmURL: new URL(wasmPath, location.href).href,
})
signal.throwIfAborted()
```

El progreso combina hitos de preparación con el tiempo reportado por el worker durante la codificación. Es una estimación y puede variar durante la inspección de flujos. Cancelar activa el `AbortController`, el listener termina el worker y las comprobaciones de señal evitan publicar resultados cancelados. Un `finally` retira el listener y termina el worker también al completar o fallar. La UI traduce la fase y los errores conocidos y puede mostrar un fragmento acotado de logs técnicos.

Un servidor con FFmpeg nativo podría manejar colas, streams, almacenamiento temporal, límites operativos y jobs largos independientes de la pestaña. La solución local conserva los archivos en el dispositivo y evita subida y backend, a cambio de depender de la CPU, memoria y sesión del usuario. Hay lecturas completas con `arrayBuffer()`, entradas en memoria del worker y una copia del resultado al construir el Blob. Worker mejora la capacidad de respuesta, pero no elimina ese consumo.

## 8. Persistencia

IndexedDB es una base de datos asíncrona del navegador con almacenes, índices y transacciones. Admite objetos estructurados y binarios. Dexie define la versión 1 de la base `framestudio`, identificador conservado tras el cambio de marca.

| Almacén | Clave e índices | Datos |
| --- | --- | --- |
| `projects` | `id`, índice `updatedAt` | Nombre, composición y fecha. El listado ordena por fecha de más reciente a más antiguo. |
| `assets` | `[projectId+id]`, índice `projectId` | Binario original, miniatura si existe, tipo, nombre, extensión, tamaño y metadatos. |
| `settings` | `key` | La fila `active` identifica el último proyecto guardado. |

`storeProject` abre una sola transacción de escritura. Compara IDs almacenados y activos, borra recursos retirados, agrega los nuevos y guarda proyecto y puntero activo. Un cambio de posición de clip evita volver a insertar los binarios existentes. `restoreProject` lee proyecto y recursos en una transacción, y regenera URLs para cada sesión. `deleteProject` borra registros y medios asociados y limpia el puntero activo cuando corresponde.

Al montar, `useProjectAutosave` consulta `lastProject` y restaura si lo encuentra. Una vez listo, programa un guardado a 450 ms y cancela el temporizador anterior ante otra edición. El guardado manual llama a la misma función y cancela el temporizador. Los estados de UI salen de comparar ID, nombre y referencias de composición y recursos con el último snapshot de guardado. Un contador de revisión evita que una operación antigua sobrescriba el indicador de una más reciente. La transacción protege la escritura de sus tablas y el contador protege el estado de la UI. Ninguno implementa resolución de conflictos entre pestañas.

La navegación a otro proyecto mediante `switchTo` intenta guardar el actual antes de aplicar el siguiente. `apply` reinicia selección, cabezal e historial y reemplaza los medios. `beforeunload` intenta alertar cuando hay cambios relevantes sin confirmar, según lo permita el navegador. Este aviso no garantiza persistencia en un cierre abrupto. El historial no se almacena.

| Aspecto | IndexedDB | `localStorage` |
| --- | --- | --- |
| Acceso | Asíncrono, con índices y transacciones | Síncrono, clave y cadena |
| Datos en MarinoStudio | Proyectos, archivos, miniaturas y proyecto activo | Tema e idioma |
| Límites prácticos | Cuota, políticas de retención e incógnitas de concurrencia | Espacio pequeño y bloqueo del hilo durante el acceso |

## 9. Diseño e internacionalización

MUI aporta `Dialog`, `Button`, `Menu`, `Select`, `Slider`, `Alert`, `Snackbar` y otros controles. `Tool.tsx` unifica botón de icono, etiqueta accesible y tooltip. `editor.css` controla los carriles, la cuadrícula, las capas, el desbordamiento y la adaptación de la biblioteca al ancho de su panel. `react-resizable-panels` permite ajustar la distribución dentro de los mínimos configurados. El layout parte de un ancho mínimo de 760 px y un alto mínimo de 470 px, con orientación de escritorio.

`theme.ts` construye las paletas y configura valores por defecto de MUI y variables CSS como `--accent`. `App.tsx` activa `ThemeProvider` y `CssBaseline` y lee o escribe el modo en `framestudio.theme`, con oscuro como fallback. El idioma usa `framestudio.language`, con inglés como valor predeterminado y fallback. Las excepciones al acceder a esas claves no impiden cambiar las preferencias durante la sesión.

`src/app/i18n.ts` inicializa i18next con recursos incorporados, y `useTranslation` vuelve a renderizar los consumidores al seleccionar otro idioma en la toolbar. El evento `languageChanged` actualiza `document.documentElement.lang`, la descripción de la página y la preferencia. Se interpolan nombres en mensajes y se usan plurales de i18next con `count` para importaciones, pistas y clips. El listado de proyectos formatea fechas con el idioma resuelto. Los nombres de archivos y proyectos y el contenido de los clips se muestran tal como están almacenados. Los nombres de pistas generados se localizan al mostrarse y los valores iniciales de un proyecto o título se crean en el idioma activo. Tema e idioma se guardan por origen. Zoom, ajuste y cuadrícula viven en la sesión actual.

## 10. Rendimiento y calidad

### Optimizaciones observables

- **Trabajo frecuente acotado.** El reloj tiene suscriptores específicos y umbral de publicación. El movimiento del cabezal usa `transform`. El orden de capas y el índice de recursos se memorizan. La previsualización monta solo capas activas. Aun así, filtra todos los clips de la composición por actualización y el timeline dibuja las pistas y clips completos.
- **Carga diferida.** `Editor` importa la demo al abrirla y el diálogo importa el motor de exportación al empezar a exportar. El núcleo WASM se carga en `ffmpeg.load`. Las miniaturas en listas usan `loading="lazy"` y `decoding="async"`. El montaje condicional de los diálogos es independiente de la división del bundle.
- **Memoria y recursos.** Historial acotado y archivos fuera de sus snapshots. Importación serial, limpieza de elementos temporales, revocación de URLs al retirar o reemplazar activos, limpieza de resultados descartados, cancelación del reloj y terminación del worker. Los archivos activos y sus miniaturas permanecen disponibles durante la sesión. Reutilizar entradas de FFmpeg evita cargar el mismo archivo por cada clip.
- **Errores.** `LocalizedError` separa clave y valores del texto final y admite una causa. `formatError` traduce incluso razones anidadas. `Editor` muestra errores en cola mediante Snackbar y el diálogo de exportación maneja su propio estado. Hay excepciones específicas para fallos de importación y almacenamiento, un aviso de reproducción por montaje de capa y diagnóstico acotado para FFmpeg.
- **Accesibilidad.** Controles con nombres accesibles localizados, tooltips, etiquetas de campos, regiones de estado, sliders con tiempos legibles y menú de clip accesible con Shift+F10 o la tecla de menú. Las flechas ajustan los bordes en 100 ms. Los atajos globales ceden ante campos editables y diálogos. El botón de añadir un archivo a una pista permite evitar el gesto de arrastre para esa operación. El traslado arbitrario entre pistas sigue dependiendo del puntero. La hoja CSS tiene una regla para movimiento reducido en los separadores.

### Pruebas y mejoras posibles

`tests/timeline.test.mjs` contiene cinco pruebas unitarias. Cubren colocación y colisiones, compatibilidad de pistas, recorte y vecino, división con velocidad distinta de uno y cambio de velocidad, ajuste magnético e historial con una rama nueva. `pnpm test` usa el runner de Node, `pnpm typecheck` usa `tsc -b`, `pnpm lint` usa Oxlint y `pnpm build` valida tipos antes de empaquetar. El repositorio carece de un porcentaje medido de cobertura y de pruebas automatizadas de UI, persistencia real o exportación multimedia.

| Límite actual | Mejora posible |
| --- | --- |
| Reloj y decodificadores separados, con tolerancias de seek. CSS y FFmpeg aplican ajustes mediante pipelines distintos. | Medir deriva en navegadores y usar clips de referencia para comprobar paridad de audio, transparencia y color. Evaluar otro reloj maestro si se requiere precisión audiovisual. |
| El timeline filtra clips por pista durante el render y `placeClip` filtra y ordena vecinos. | Perfilar con proyectos largos. Si domina el costo, indexar clips por pista y ventana temporal o virtualizar filas. |
| Importación dependiente de códecs del navegador y exportación limitada por memoria de pestaña. | Añadir pruebas con medios de referencia y límites calibrados. Evaluar proxies o procesamiento con un servidor si crecen los archivos objetivo. |
| Las fuentes son locales y el autoguardado no coordina varias pestañas. | Diseñar exportación e importación de un proyecto portable, y control de versiones si varias sesiones pueden editar el mismo proyecto. |
| La mayoría de invariantes se prueba al nivel de funciones, y los gestos dependen de APIs del navegador. | Añadir escenarios E2E para importar, editar con teclado, recargar y exportar. Mantener pruebas unitarias para reglas de tiempo y pruebas de integración para transacciones. |

## 11. Flujos completos

### 11.1 Importar un video

1. [`MediaLibrary.tsx`](src/features/media-library/MediaLibrary.tsx) recibe el `File` del input o del drop. `Editor` conecta `onImport` a `library.addFiles`.
2. [`useMediaLibrary.ts`](src/features/media-library/useMediaLibrary.ts) incrementa pendientes y llama a `importMedia(file, signal)` dentro de la cola.
3. [`importMedia.ts`](src/features/media-library/importMedia.ts) valida, crea una Object URL, espera datos del video y genera miniatura y metadatos.
4. El hook agrega el recurso a la biblioteca y reduce pendientes. El archivo ya puede previsualizarse. La importación por sí sola no crea un clip.

### 11.2 Arrastrarlo al timeline

1. En `MediaLibrary.tsx`, `startAssetDrag` captura el puntero y `moveAssetDrag` distingue el arrastre del clic mediante un umbral de 5 px.
2. `finishAssetDrag` identifica el carril y convierte la posición a tiempo según `data-pixels-per-ms`. Envía el ID, pista, tiempo y tolerancia a `onAssetDrop`.
3. [`Editor.tsx`](src/features/editor/Editor.tsx) aplica el ajuste, llama a `addAsset` y construye el clip con `mediaClip`. `placeClip` resuelve la colocación y `historyReducer` confirma el nuevo estado. El editor selecciona el clip.

### 11.3 Recortarlo y dividirlo

1. [`Timeline.tsx`](src/features/timeline/Timeline.tsx) ejecuta `begin` desde el tirador izquierdo o derecho. Durante el gesto cambia la visualización. Al soltar, `finish` entrega el borde y tiempo propuestos.
2. `Editor.onTrim` convierte la duración de la fuente de segundos a milisegundos y aplica `trimClip`, que respeta límites y actualiza el offset cuando corresponde.
3. El usuario mueve el cabezal y activa el botón, el menú o el atajo `S`. `Editor.split` toma `clock.get().time` y llama a `splitClip` con un ID nuevo. Cada mitad mantiene la referencia al medio original.

### 11.4 Añadir texto

1. El acceso de la barra lateral o el botón del timeline llama a `Editor.addTitle`. Toma el tiempo del cabezal y reutiliza la pista de títulos inicial o crea una si no la encuentra.
2. `textClip` aporta los valores iniciales, `addTitle` localiza el contenido inicial y `placeClip` aplica las reglas de la pista. La duración predeterminada es 3000 ms.
3. [`Inspector.tsx`](src/features/inspector/Inspector.tsx) emite cambios y `replaceClip` actualiza el objeto. `TitleLayer` llama a [`drawTitle`](src/features/preview/title.ts) para dibujar el resultado.

### 11.5 Reproducir la composición

1. El control de composición o la barra espaciadora en el contexto adecuado llama a `clock.toggle`. [`playbackClock.ts`](src/features/preview/playbackClock.ts) inicia el bucle y publica snapshots.
2. `Playhead` y `TimelineStatus` actualizan posición y tiempo. [`CompositionPreview.tsx`](src/features/preview/CompositionPreview.tsx) filtra las capas activas en ese instante.
3. `MediaLayer` traduce el tiempo a la posición de la fuente con `sourceTime` y sincroniza los elementos. En pausa o al saltar, corrige su posición con la tolerancia de pausa.

### 11.6 Guardar el proyecto

1. La toolbar o Ctrl/Cmd+S llama a `session.save`. Las ediciones también programan ese mismo método a través de [`useProjectAutosave.ts`](src/features/projects/useProjectAutosave.ts).
2. [`storage.ts`](src/features/projects/storage.ts) ejecuta `storeProject` y actualiza las tres tablas en una transacción. El estado visible cambia según la revisión vigente.
3. Al recargar, `lastProject` encuentra el ID y `restoreProject` vuelve a leer el proyecto y los archivos. `Editor.apply` reconstruye la sesión con esos datos.

### 11.7 Exportar el video

1. Con duración positiva, el botón de la toolbar pausa el reloj y abre [`ExportDialog.tsx`](src/features/export/ExportDialog.tsx). El usuario elige nombre, contenedor y resolución.
2. `start` crea el controlador y carga [`exportComposition.ts`](src/features/export/exportComposition.ts). El motor prepara fuentes y filtros, intercambia mensajes con el worker y reporta fases.
3. El diálogo construye la URL del Blob, sanea el nombre y muestra el enlace de descarga. Al cerrar o volver a exportar libera la URL previa. Una cancelación aborta el trabajo y se informa por separado del error.

## 12. Preparación para entrevistas

### Fundamentos

**1. ¿Qué problema resuelve MarinoStudio?**  
Permite convertir fuentes independientes en un montaje con secuencia, capas, títulos y audio. Editar y renderizar son actividades distintas. Mientras edito conservo instrucciones ligeras. Al exportar produzco los bytes de otro archivo.

**2. ¿Qué diferencia hay entre recurso, clip y pista?**  
El recurso es el archivo importado. El clip es una instancia colocada en el tiempo con sus propios parámetros. La pista agrupa clips compatibles y define su posición en la pila. Dos clips del mismo recurso pueden tener recortes y volumen distintos.

**3. ¿Por qué el proyecto puede funcionar sin backend?**  
El navegador aporta archivos, decodificación, almacenamiento y ejecución de WASM. Vite genera los archivos estáticos. El backend aportaría capacidades diferentes, como sincronización entre dispositivos y renderizado desacoplado de la pestaña.

**4. ¿Qué papel cumple React en la aplicación?**  
Representa el editor a partir de sus datos y conecta acciones con callbacks. Por ejemplo, selecciono un clip por ID y el inspector deriva el objeto de la composición vigente. Así, después de deshacer y rehacer, el panel puede leer la versión actual del clip.

**5. ¿Qué aporta la unión discriminada de TypeScript?**  
Consultar `clip.kind === 'text'` habilita `content`, `x` e `y`. La rama multimedia habilita `assetId` y los parámetros de reproducción. El compilador comprueba ese acceso al código. Un objeto que entra de una fuente externa todavía requiere validación si su forma puede variar.

**6. ¿Por qué se usa IndexedDB para los proyectos y localStorage para preferencias?**  
El proyecto necesita objetos, binarios y una transacción que cubra composición, archivos y puntero activo. El tema y el idioma caben en dos cadenas simples. Esa diferencia de tamaño y consistencia explica la elección incluso aunque ambos almacenes estén en el navegador.

**7. ¿Qué relación hay entre File, Blob y Object URL?**  
`File` contiene bytes y metadatos del archivo. `Blob` representa los bytes de propósito general, como una miniatura o el resultado de exportar. La Object URL apunta a esos datos para usarlos en `src`. Tras recargar se regeneran las URLs a partir de los binarios guardados.

**8. ¿Qué es una edición no destructiva?**  
Cuando recorto, cambio `start`, `length` y a veces `offset`, preservando el archivo. Así puedo deshacer y reutilizar el mismo medio en varios clips. El proceso que materializa las instrucciones es la exportación.

**9. ¿Qué aporta Material UI frente a CSS puro?**  
Proporciona controles y comportamiento para menús, diálogos y sliders, con personalización desde un tema. El timeline requiere carriles, cabezal y capas propias, por lo que su geometría sigue en CSS del proyecto.

**10. ¿Cómo cambia el idioma sin recargar y qué pasa con el texto escrito?**  
`changeLanguage` notifica a los consumidores de `useTranslation` y el listener actualiza el idioma del documento. Se traducen las claves de interfaz. Al mostrar contenido de clips o nombres guardados se usa el dato existente. Un título nuevo puede empezar con un valor localizado.

### Semi Senior

**11. ¿Por qué usar un reducer con historial?**  
`historyReducer` concentra transiciones relacionadas y las recibe como acciones. Un cambio válido desplaza la composición anterior al pasado. Un cambio después de deshacer vacía el futuro para abrir una rama. El reducer puede probarse directamente con datos sin montar componentes.

**12. ¿Cómo se reduce el costo de mantener snapshots?**  
Cada edición crea los objetos que modifica y puede reutilizar las referencias a los demás. El historial tiene un máximo de 100 estados anteriores y almacena la composición, mientras los binarios viven en la biblioteca. Las matrices copiadas y la acumulación de objetos siguen teniendo un costo para proyectos grandes.

**13. ¿Por qué se mantiene la selección mediante un ID?**  
Un ID permite buscar el clip vigente cuando cambia el objeto por edición, undo o redo. Guardar una copia de todo el clip en la selección duplicaría el estado y podría dejar el inspector mostrando valores antiguos.

**14. ¿Qué diferencia hay entre useState, useRef y useMemo en este proyecto?**  
`useState` actualiza la UI, como el zoom. `useRef` retiene temporizadores y referencias al gesto sin un render por asignación. `useMemo` reutiliza cálculos como el mapa de recursos mientras las dependencias conservan su referencia. El estado duradero tiene su propio propietario.

**15. ¿Por qué hay dos sistemas de drag and drop?**  
Para entradas del sistema operativo hacen falta archivos de `DataTransfer`. Dentro del editor interesan las coordenadas, la captura del puntero y la identificación de un carril al soltar. Ambos caminos convergen en callbacks de aplicación y las reglas de colocación quedan en el motor.

**16. ¿Cómo conviertes un gesto en una modificación temporal?**  
Uso `rate` en px/ms. Para mover un clip sumo `deltaX / rate` a su inicio. Para añadir desde la biblioteca resto primero el borde izquierdo del carril. El snap convierte también sus 9 px a milisegundos, y el motor comprueba compatibilidad y colisiones.

**17. ¿Qué calcula el motor al recortar 500 ms del lado izquierdo de un video a 2×?**  
Si los límites lo permiten, aumenta el inicio de timeline en 500 ms y reduce en 500 ms la duración, preservando el final. El contenido avanza 1000 ms respecto al offset anterior. El borde derecho cambia la duración sin mover el offset.

**18. ¿Por qué usar useSyncExternalStore para el cabezal?**  
El reloj mantiene su snapshot fuera del árbol de React y expone `subscribe` y `get`. React puede leer una posición coherente y actualizar a los suscriptores. Poner cada tick como estado de `Editor` aumentaría el alcance del trabajo de reconciliación.

**19. ¿Qué pasa si un archivo MP4 es válido por extensión y falla al importar?**  
MP4 identifica el contenedor, que puede incluir un códec que el navegador no decodifique. El importador espera datos válidos y maneja error, aborto o timeout. La cola reporta el nombre y la causa para ese archivo y puede continuar con el siguiente.

**20. ¿Cómo se limpia el trabajo asíncrono al cambiar de proyecto?**  
`apply` detiene y reinicia el reloj y llama a `library.reset`. El hook aborta importaciones de la sesión anterior, libera sus URLs y reemplaza sus recursos. El guardado cancela el debounce al cambiar de proyecto y su revisión limita actualizaciones antiguas del indicador. Cada mecanismo protege el recurso que posee.

### Senior

**21. ¿Qué garantiza la transacción de guardado y qué resuelve el contador de revisión?**  
La transacción agrupa cambios en archivos, composición y proyecto activo. El contador determina si la promesa que terminó sigue siendo la que debe actualizar el estado visible. Para varias pestañas habría que diseñar detección de conflictos, por ejemplo una revisión persistida y una política de resolución.

**22. ¿Qué harías si el usuario cambia de pestaña o el navegador cierra la aplicación mientras guarda?**  
El guardado periódico reduce el trabajo pendiente y `beforeunload` puede alertar. El cierre puede interrumpir una escritura en curso. Primero probaría restauración ante fallos y mediría la ventana de pérdida. Si el requisito fuera más estricto, consideraría puntos de guardado explícitos, un registro incremental o un medio de recuperación portable.

**23. ¿Cómo modelarías una futura migración de IndexedDB?**  
Mantendría el nombre de la base y añadiría una versión de esquema mediante Dexie. Probaría la actualización desde datos representativos de la versión anterior, conservaría claves e integridad de referencias y trataría la cuota como un modo normal de fallo. El código actual declara la versión inicial.

**24. ¿En qué se diferencian WebAssembly y el worker en la exportación?**  
WASM ejecuta el FFmpeg compilado. El worker define dónde ocurre la mayor parte de ese cómputo y cómo se comunica con la UI. Esta división permite que la interfaz siga procesando eventos, pero cada entrada sigue ocupando memoria en el pipeline y la preparación también involucra al hilo principal.

**25. ¿Cómo justificarías elegir FFmpeg.wasm frente a WebCodecs o a FFmpeg en servidor?**  
FFmpeg.wasm ya da filtros, mezcla de audio, codificadores y contenedores para este caso local. WebCodecs da primitivas que requerirían ensamblar otros componentes y comprobar soporte. El servidor permite colas y trabajos más grandes, con costos de transferencia, operación y privacidad. Elegiría según tamaños reales, dispositivos objetivo y necesidades de entrega.

**26. ¿Por qué pueden diferir la previsualización y el video final?**  
El preview coordina elementos HTML y aplica filtros CSS. La exportación reescala y compone por timestamps en FFmpeg y convierte formatos de píxeles. El proyecto comparte orden, tiempos y dibujo de títulos. Para diagnosticar una diferencia compararía instantes y frames de referencia, tasas, conversiones y transparencias.

**27. ¿Cómo investigas reproducción entrecortada en una composición grande?**  
Mediría primero el hilo principal, commits de React, seeks de elementos y costo de decodificación con varias capas activas. Si domina el filtrado de clips, evaluaría indexación temporal. Si domina la reproducción de fuentes grandes, estudiaría proxies y límites de resolución. El perfil guía la solución.

**28. ¿Cómo investigarías un cierre de pestaña durante la exportación sin interfaz congelada?**  
Inspeccionaría el pico de memoria desde los `arrayBuffer` de entrada hasta el archivo virtual y la copia del Blob final. El paso de render al worker explica que la UI pueda seguir fluida hasta el cierre. Probaría con fuentes repetidas y distintas y compararía 480p con 1080p para aislar el factor dominante.

**29. ¿Qué pruebas añadirías para dar confianza al equipo en el recorrido crítico?**  
Conservaría las unitarias para límites y transiciones. Añadiría integración de persistencia con restauración de binarios y E2E con un archivo pequeño que se importe, edite, recargue y exporte. Verificaría el resultado con inspección de duración, contenedor y pistas, además de confirmar que el botón de descarga aparece.

**30. ¿Qué decisiones revisarías antes de incorporar colaboración en tiempo real?**  
Haría explícitas operaciones, IDs y versiones, definiría reglas de colisión ante ediciones simultáneas y separaría datos locales de los sincronizados. Revisaría cómo se comparte un recurso binario y cómo funciona undo con cambios remotos. El historial de snapshots de una sesión simplifica el editor actual, mientras la colaboración introduce problemas de convergencia y autorización.
