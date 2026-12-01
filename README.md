# 💚 Healthyhead

La base de datos de salud estilo **Wowhead**, en español. Guías por área de salud,
"builds" de hábitos, tier lists por evidencia, artículos y **recomendaciones oficiales
en vivo** según tu perfil.

## Cómo arrancarlo

Necesitas Python 3 (nada más, sin instalar dependencias):

```bash
python server.py
```

Luego abre **http://127.0.0.1:8899** en tu navegador.

> También puedes abrir `index.html` directamente. La **biblioteca de ejercicios**
> carga `data/gym_exercises.json` en el cliente (funciona en Vercel y en cualquier
> hosting estático). **"Mis recomendaciones"** y **Noticias** sí necesitan un
> proxy para evitar CORS: `python server.py` en local, o las funciones de
> `/api` si despliegas en Vercel.

## Qué incluye

- **Áreas de salud** (las "clases"): Cardiovascular, Nutrición, Sueño, Salud Mental,
  Fuerza y Longevidad — cada una con una **guía completa** (overview, beneficios/precauciones,
  cheat sheet, builds, FAQ y referencias reales a OMS, CDC, Mayo Clinic, MedlinePlus…).
- **Builds de hábitos**: estrategias con pasos y su **% de éxito estimado** en la población.
- **Tier List** con colores de calidad tipo Wowhead (S Legendario, A Épico, B Raro, C Poco común).
- **Artículos** educativos escritos por los especialistas.
- **Mis recomendaciones** 🎯: consulta en vivo cribados y vacunas sugeridos para tu edad y
  sexo usando la **API real de MyHealthfinder** (ODPHP · health.gov), en español.
- **Cheatsheet global** y directorio de **especialistas**.
- **Rutina** (`#/rutina`): cronómetro de trabajo y descanso por tiempo o por series, con avisos
  sonoros (a punto de empezar, inicio de trabajo, a punto de acabar, descanso y fin).
- **Ejercicio** (`#/coach`): rutinas recomendadas de la guía del kinesiólogo para empezar en
  tres toques, con o sin cámara. Con cámara, el **Coach (demo)** detecta la postura con MediaPipe
  Pose Landmarker (servido desde `assets/vendor/mediapipe/`, sin peticiones a terceros) y cuenta
  repeticiones por el ángulo de la articulación; si no hay regla de postura, cuenta por movimiento.
  Sin cámara se puede **contar por voz**: la aplicación oye «uno», «dos», «tres»… con el
  reconocimiento de voz del navegador y lleva la cuenta.
- **Móvil**: barra de pestañas inferior y gestos (deslizar entre secciones, deslizar hacia
  abajo para cerrar).
- **Biblioteca** (`#/biblioteca`): 16 artículos extensos con fuentes numeradas, portada y figuras.
  Los artículos nuevos se añaden con `node tools/biblioteca-importar.js archivo.json`, que valida citas y fuentes. Cada artículo tiene
  fecha de revisión y vigencia; al vencer se marca y pasa al archivo automáticamente, y puede
  archivarse antes con un motivo si queda obsoleto.
- **Documentación y bibliografía** (`#/documentacion`, enlazada solo desde el pie): avisos,
  bibliografía por área, fuentes en vivo, créditos y tratamiento de datos.
- **Mi librillo** (`#/kine`): la guía entregada por el kinesiólogo (cardio por intervalos tipo
  Tabata y pesas superior/inferior) con temporizador 20 s / 10 s x 8, contador de series,
  descansos de referencia, registro de sesiones editable y versión imprimible en tamaño carta
  (Imprimir → "Guardar como PDF"). Los datos se guardan en `localStorage`.

## Estructura

```
index.html          # Shell + navegación
server.py           # Servidor estático + proxy a la API real (evita CORS)
api/                # Funciones serverless para Vercel (/api/gym, noticias, recomendaciones)
data/gym_exercises.json  # Dataset local de la biblioteca (1.324 ejercicios)
assets/css/styles.css
assets/js/data.js        # "Base de datos": áreas, guías, builds, artículos, tiers
assets/js/gym-catalog.js # Carga y filtro del dataset (sin depender de Python)
assets/js/kine.js        # Mi librillo: contenido de la guía, temporizadores, registro e impresión
assets/css/kine.css      # Estilos e impresión (carta) de Mi librillo
assets/css/minimal.css   # Capa minimalista: menos cajas y bordes, más aire
assets/js/rutina.js      # Cronómetro de rutina y avisos sonoros
assets/js/coach.js       # Coach (demo): conteo de repeticiones con la cámara
assets/js/biblioteca.js  # Biblioteca (artículos con fuentes) y cálculo de vigencia
tools/revision.js        # Informe de contenido pendiente de revisión
assets/js/gestures.js    # Gestos táctiles de navegación
assets/css/rutina.css    # Estilos de Rutina y Coach
assets/css/mobile.css    # Capa responsive: tamaños táctiles, barra de pestañas inferior, áreas seguras
assets/js/app.js         # Router SPA + render + integración con la API
vercel.json              # Cabeceras y empaquetado del dataset para Vercel
```

## Revisión semanal del contenido

Las guías y la tier list muestran un sello calculado a partir de su fecha `actualizado`
(`assets/js/data.js`): «al día» si se revisaron en los últimos 7 días, «pendiente» si no.

```bash
node tools/revision.js             # qué contenido toca revisar
node tools/revision.js --estricto  # igual, y termina con error si hay pendientes
```

Para dar una guía por revisada: contrastar su contenido con las fuentes de su bibliografía,
corregir lo que haya cambiado y poner la fecha del día en `actualizado`. La fecha solo se
cambia tras revisar; el sello no debe ponerse al día sin revisión.

Para la biblioteca (`assets/js/biblioteca.js`): actualizar `revisado` al revisar un artículo, o
añadir `archivado: { fecha, motivo, reemplazo }` si queda obsoleto.

## Despliegue en Vercel

El sitio es estático: Vercel sirve `index.html`, `assets/` y `data/`. La biblioteca
de ejercicios **no necesita Python**; lee `data/gym_exercises.json` en el navegador
y, además, existe `api/gym.js` por si alguien llama a `/api/gym`.

Las rutas `/api/noticias` y `/api/recomendaciones` son funciones serverless (proxy
RSS y MyHealthfinder). Tras un deploy, abre `#/ejercicios` y confirma que aparecen
los GIF; un 404 en `/api/gym` ya no deja la biblioteca en blanco.

## Aviso

Contenido **educativo**, no consejo médico. Los porcentajes de éxito son estimaciones
ilustrativas basadas en literatura general de salud pública. Consulta siempre a un
profesional de la salud para decisiones sobre tu bienestar.
