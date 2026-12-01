/* ============================================================
   HEALTHYHEAD — Biblioteca y vigencia del contenido
   · Vigencia: calcula si un contenido está al día según su fecha
     de revisión (guías y tier list: revisión semanal).
   · Biblioteca: artículos extensos con fuentes. Cada artículo
     tiene fecha de revisión y vigencia; al vencer se marca y pasa
     al archivo automáticamente, y también puede archivarse a mano
     con un motivo (obsoleto, reemplazado).
   ============================================================ */
(function (root) {
  "use strict";

  /* ---------------- Vigencia (puro, comprobable) ---------------- */
  const DIA = 86400000;
  const REVISION_SEMANAL = 7;
  /** Acepta "2026-12-01" o "2026/12/01". Devuelve milisegundos UTC o NaN. */
  function fecha(s) {
    const m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(String(s || "").trim());
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  }
  const hoyUTC = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  function legible(ms) {
    if (!isFinite(ms)) return "sin fecha";
    const d = new Date(ms);
    return String(d.getUTCDate()).padStart(2, "0") + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + d.getUTCFullYear();
  }
  /** Estado de una revisión periódica: { alDia, dias (desde la revisión), atraso (días de retraso), proxima }. */
  function revision(revisado, cadaDias, hoy) {
    const r = fecha(revisado), h = hoy == null ? hoyUTC() : hoy, cada = cadaDias || REVISION_SEMANAL;
    if (!isFinite(r)) return { alDia: false, dias: null, atraso: null, proxima: NaN, sinFecha: true };
    const dias = Math.floor((h - r) / DIA), proxima = r + cada * DIA;
    return { alDia: h <= proxima, dias, atraso: Math.max(0, Math.floor((h - proxima) / DIA)), proxima };
  }
  /** Estado de un artículo de la biblioteca: "vigente", "por-vencer" (≤ 30 días), "vencido" u "obsoleto". */
  function estado(a, hoy) {
    const h = hoy == null ? hoyUTC() : hoy;
    if (a.archivado) return { clave: "obsoleto", archivado: true, etiqueta: "Archivado", detalle: a.archivado.motivo || "Marcado como obsoleto.", desde: fecha(a.archivado.fecha) };
    const vence = fecha(a.revisado) + (a.vigenciaDias || 365) * DIA;
    if (!isFinite(vence)) return { clave: "vencido", archivado: true, etiqueta: "Sin revisión", detalle: "No tiene fecha de revisión.", desde: NaN };
    if (h > vence) return { clave: "vencido", archivado: true, etiqueta: "Vencido", detalle: `La revisión venció el ${legible(vence)} y no se ha renovado.`, desde: vence, vence };
    if (vence - h <= 30 * DIA) return { clave: "por-vencer", archivado: false, etiqueta: "Por revisar", detalle: `Vigente hasta el ${legible(vence)}.`, vence };
    return { clave: "vigente", archivado: false, etiqueta: "Vigente", detalle: `Vigente hasta el ${legible(vence)}.`, vence };
  }
  /** Texto corto para guías y tier list (revisión semanal). */
  function sello(revisado, hoy) {
    const r = revision(revisado, REVISION_SEMANAL, hoy);
    if (r.sinFecha) return { cls: "pend", txt: "Sin fecha de revisión" };
    return r.alDia ? { cls: "ok", txt: `Revisión semanal al día · próxima: ${legible(r.proxima)}` }
      : { cls: "pend", txt: `Revisión semanal pendiente desde hace ${r.atraso} ${r.atraso === 1 ? "día" : "días"}` };
  }

  /* ---------------- Artículos ---------------- */
  const SARCOMERO = `<figure class="bib-fig">
    <svg viewBox="0 0 640 250" role="img" aria-label="Esquema de un sarcómero relajado y contraído: los filamentos no cambian de longitud, se deslizan y las líneas Z se acercan.">
      <g font-family="inherit" font-size="13" fill="currentColor">
        <text x="12" y="22" font-weight="700">Relajado</text><text x="12" y="150" font-weight="700">Contraído</text>
      </g>
      <g stroke="currentColor" stroke-width="3" stroke-linecap="round">
        <path d="M70 40v70M570 40v70"/><path d="M150 168v70M490 168v70"/>
      </g>
      <g class="bib-fino" stroke-width="3" stroke-linecap="round">
        <path d="M70 55h170M70 75h170M70 95h170M570 55H400M570 75H400M570 95H400"/>
        <path d="M150 183h170M150 203h170M150 223h170M490 183H320M490 203H320M490 223H320"/>
      </g>
      <g class="bib-grueso" stroke-width="7" stroke-linecap="round">
        <path d="M200 65h240M200 85h240"/><path d="M200 193h240M200 213h240"/>
      </g>
      <g font-family="inherit" font-size="11.5" fill="currentColor">
        <text x="70" y="128" text-anchor="middle">línea Z</text><text x="570" y="128" text-anchor="middle">línea Z</text>
        <text x="320" y="50" text-anchor="middle">filamento grueso (miosina)</text>
        <text x="118" y="50" text-anchor="middle">fino (actina)</text>
      </g>
    </svg>
    <figcaption>Esquema simplificado de un sarcómero. Al contraerse, los filamentos finos se deslizan sobre los gruesos y las líneas Z se acercan; ningún filamento se acorta.</figcaption>
  </figure>`;

  const ARTICULOS = [
    {
      id: "musculo-y-fuerza",
      titulo: "Cómo funcionan los músculos y por qué el ejercicio nos hace más fuertes",
      resumen: "Del sarcómero a la unidad motora: cómo se produce la fuerza, qué cambia en el sistema nervioso y en el músculo cuando entrenamos, y qué condiciones necesita esa adaptación.",
      categoria: "Anatomía y fisiología", portada: "fuerza",
      publicado: "2026-12-01", revisado: "2026-12-01", vigenciaDias: 365,
      secciones: [
        { id: "resumen", t: "En pocas líneas", html: `
          <ul>
            <li>Un músculo produce fuerza cuando sus filamentos de actina y miosina se deslizan unos sobre otros dentro de unidades llamadas sarcómeros [[2]][[3]].</li>
            <li>El sistema nervioso decide cuánta fuerza se produce: activa más o menos unidades motoras y varía la frecuencia de sus impulsos [[1]][[4]].</li>
            <li>Con el entrenamiento de fuerza, las primeras ganancias se explican sobre todo por adaptaciones del sistema nervioso; después gana peso el aumento de tamaño de las fibras musculares [[5]][[7]].</li>
            <li>Para que el cuerpo se adapte, el esfuerzo tiene que aumentar de forma progresiva [[10]].</li>
          </ul>` },
        { id: "que-hace", t: "Qué hace un músculo", html: `
          <p>El cuerpo tiene tres tipos de tejido muscular: esquelético, cardíaco y liso. Este artículo trata del músculo esquelético, el que se une a los huesos y que movemos de forma voluntaria [[1]].</p>
          <p>Un músculo solo puede hacer una cosa: generar tensión para acortarse. No empuja. Por eso los músculos suelen trabajar en pares opuestos: uno flexiona una articulación y otro la extiende.</p>
          <p>Además de mover el esqueleto, el músculo esquelético mantiene la postura, estabiliza las articulaciones y produce calor [[1]].</p>` },
        { id: "estructura", t: "De qué está hecho", html: `
          <p>Un músculo es un conjunto de fibras musculares, que son células alargadas con varios núcleos. Cada fibra contiene muchas miofibrillas, y cada miofibrilla es una cadena de sarcómeros puestos en serie [[1]].</p>
          <p>El sarcómero es la unidad que se contrae. Va de una línea Z a la siguiente y contiene dos tipos de filamentos de proteína:</p>
          <ul>
            <li><b>Filamentos finos</b>, formados sobre todo por actina, anclados a las líneas Z.</li>
            <li><b>Filamentos gruesos</b>, formados por miosina, situados en el centro del sarcómero.</li>
          </ul>
          <p>La alternancia ordenada de estos filamentos es lo que da al músculo esquelético su aspecto estriado al microscopio [[1]].</p>
          ${SARCOMERO}` },
        { id: "contraccion", t: "Cómo se contrae: los filamentos deslizantes", html: `
          <p>En 1954, dos trabajos publicados uno a continuación del otro en la revista <i>Nature</i> describieron el mismo hallazgo: durante la contracción, la banda que ocupan los filamentos gruesos mantiene su anchura. Los filamentos no se acortan; se deslizan unos sobre otros [[2]][[3]]. Este es el modelo de los filamentos deslizantes, vigente hasta hoy.</p>
          <p>El deslizamiento ocurre así [[1]]:</p>
          <ol>
            <li>Las cabezas de la miosina se unen a la actina y forman los llamados puentes cruzados.</li>
            <li>Cada cabeza gira y arrastra el filamento fino hacia el centro del sarcómero.</li>
            <li>Una molécula de ATP se une a la miosina y la suelta de la actina. La energía del ATP vuelve a «cargar» la cabeza para repetir el ciclo.</li>
          </ol>
          <p>Miles de sarcómeros acortándose un poco, uno detrás de otro, acortan la fibra entera.</p>
          <p>El interruptor del proceso es el calcio. En reposo, dos proteínas reguladoras (troponina y tropomiosina) tapan los puntos de unión de la actina. Cuando llega la señal nerviosa, la fibra libera calcio desde su depósito interno, el retículo sarcoplásmico; el calcio se une a la troponina, la tropomiosina se desplaza y los puntos de unión quedan libres. Cuando la señal cesa, el calcio se bombea de vuelta y el músculo se relaja [[1]].</p>` },
        { id: "nervio", t: "Quién da la orden: la unidad motora", html: `
          <p>Una fibra muscular esquelética no se contrae sola. La activa una neurona motora, que libera acetilcolina en el punto de contacto con la fibra, la unión neuromuscular [[1]].</p>
          <p>Una neurona motora y todas las fibras que controla forman una <b>unidad motora</b>. Las unidades pequeñas, con pocas fibras, permiten movimientos finos; las grandes, con muchas fibras, producen movimientos potentes [[1]].</p>
          <p>El sistema nervioso gradúa la fuerza de dos maneras:</p>
          <ul>
            <li><b>Reclutamiento:</b> activa más unidades motoras. El orden no es al azar. En 1957, Elwood Henneman describió que las neuronas motoras se activan según su tamaño: primero las pequeñas y, si hace falta más fuerza, las grandes. Se conoce como principio del tamaño [[4]].</li>
            <li><b>Frecuencia:</b> envía impulsos más seguidos. Si un impulso llega antes de que la fibra se relaje del anterior, las tensiones se suman [[1]].</li>
          </ul>
          <p>Esto tiene una consecuencia práctica: la fuerza que producimos depende del tamaño del músculo y también de la capacidad del sistema nervioso para activarlo.</p>` },
        { id: "fibras", t: "No todas las fibras son iguales", html: `
          <p>Las fibras se clasifican por su velocidad de contracción y por cómo obtienen el ATP [[1]]:</p>
          <ul>
            <li><b>Lentas oxidativas:</b> se contraen despacio, usan oxígeno y resisten bien la fatiga.</li>
            <li><b>Rápidas oxidativas:</b> se contraen rápido y también usan oxígeno; se fatigan antes que las lentas.</li>
            <li><b>Rápidas glucolíticas:</b> se contraen rápido y con mucha fuerza, obtienen ATP sin oxígeno y se fatigan pronto.</li>
          </ul>
          <p>La mayoría de los músculos contiene los tres tipos en proporciones distintas [[1]].</p>` },
        { id: "energia", t: "De dónde sale la energía", html: `
          <p>El músculo guarda muy poco ATP, así que tiene que reponerlo sin parar. Lo hace por tres vías que se solapan [[1]]:</p>
          <ul>
            <li><b>Fosfocreatina:</b> repone ATP de inmediato, pero se agota en unos segundos (del orden de 10 a 15).</li>
            <li><b>Glucólisis:</b> obtiene ATP de la glucosa sin oxígeno. Es rápida y sostiene esfuerzos intensos durante alrededor de un minuto.</li>
            <li><b>Respiración aeróbica:</b> en las mitocondrias, con oxígeno. Es más lenta, rinde mucho más ATP por molécula de glucosa y aporta la mayor parte de la energía en reposo y en actividad moderada.</li>
          </ul>` },
        { id: "mas-fuertes", t: "Por qué nos volvemos más fuertes", html: `
          <p>La fuerza aumenta por dos caminos que se suman: el sistema nervioso aprende a usar mejor el músculo, y el músculo crece [[7]].</p>
          <h4>Primero cambia el sistema nervioso</h4>
          <p>Un estudio clásico de 1979 siguió a siete hombres y ocho mujeres jóvenes durante ocho semanas de entrenamiento de fuerza. Al principio, los factores neurales explicaron la mayor parte de la ganancia; después contribuyeron tanto los factores neurales como la hipertrofia, y esta última pasó a ser el factor dominante [[5]].</p>
          <p>Las revisiones posteriores describen en qué consiste esa adaptación neural: mayor activación de los músculos que hacen el movimiento y mejor coordinación entre ellos [[6]]. Parte de la evidencia es indirecta: la fuerza mejora sobre todo en el gesto entrenado, y entrenar una extremidad aumenta algo la fuerza de la otra, que no se entrenó [[7]].</p>
          <p>Por eso alguien que empieza suele notar que levanta más peso a las pocas semanas, antes de que el músculo haya cambiado de tamaño de forma visible.</p>
          <h4>Después crece el músculo</h4>
          <p>El principal cambio estructural es el aumento del área de sección de las fibras, llamado <b>hipertrofia</b>. Se atribuye a que las miofibrillas aumentan de tamaño y de número: más filamentos trabajando en paralelo producen más fuerza [[7]].</p>
          <p>El músculo sintetiza y degrada proteínas de forma continua. La hipertrofia ocurre cuando, a lo largo del tiempo, la síntesis supera a la degradación. Una revisión muy citada propone tres estímulos principales para ese crecimiento: la tensión mecánica, el estrés metabólico y el daño muscular [[8]]. Son mecanismos propuestos; su peso relativo sigue en estudio.</p>
          <p>Las fibras cuentan además con células de reserva, las <b>células satélite</b>, situadas entre la membrana de la fibra y la lámina que la rodea. Fueron descritas en 1961 y su descubridor ya planteó que podían participar en la regeneración del músculo [[9]]. La revisión citada las incluye entre los elementos que intervienen en el crecimiento muscular [[8]].</p>
          <p>El aumento del número de fibras (hiperplasia) figura entre las adaptaciones posibles, pero el cambio principal es el crecimiento de las fibras que ya existen [[7]].</p>` },
        { id: "condiciones", t: "Qué necesita el músculo para adaptarse", html: `
          <h4>Sobrecarga progresiva</h4>
          <p>La posición oficial del Colegio Americano de Medicina del Deporte (ACSM) de 2009 señala tres principios para progresar: sobrecarga progresiva, especificidad y variación [[10]]. El primero es el central: el cuerpo se adapta al esfuerzo que se le pide, así que la exigencia debe aumentar poco a poco (más carga, más repeticiones o más series).</p>
          <h4>Frecuencia</h4>
          <p>El mismo documento recomienda entrenar 2 a 3 días por semana a quienes empiezan, 3 a 4 en nivel intermedio y 4 a 5 en nivel avanzado [[10]]. Las directrices de la OMS de 2020 recomiendan a los adultos actividades de fortalecimiento muscular de intensidad moderada o superior, que trabajen todos los grandes grupos musculares, dos o más días a la semana [[15]].</p>
          <h4>Volumen</h4>
          <p>Un metaanálisis de 15 estudios encontró una relación dosis-respuesta entre el número de series semanales por grupo muscular y el aumento de masa muscular: más series se asociaron con más crecimiento [[11]].</p>
          <h4>Carga</h4>
          <p>Otro metaanálisis comparó cargas bajas (hasta el 60 % de una repetición máxima) con cargas altas (más del 60 %). La fuerza máxima medida en una repetición aumentó más con cargas altas; el aumento de tamaño muscular fue similar con ambas [[12]].</p>
          <h4>Proteína</h4>
          <p>Un metaanálisis de 49 ensayos con 1.863 participantes concluyó que suplementar proteína aumenta las ganancias de fuerza y de masa muscular del entrenamiento. El beneficio adicional dejó de aumentar por encima de unos 1,6 g de proteína total por kilo de peso al día [[13]]. Esa cifra describe un punto de meseta en el conjunto de los estudios, no una dosis óptima para cada persona.</p>` },
        { id: "agujetas", t: "Agujetas: qué se sabe", html: `
          <p>El dolor muscular que aparece uno o dos días después de un esfuerzo desacostumbrado se conoce como dolor muscular de aparición tardía. Una revisión recoge hasta seis teorías para explicarlo (entre ellas el ácido láctico, el daño muscular, el daño del tejido conectivo y la inflamación) y concluye que lo más probable es que intervengan varias a la vez [[14]].</p>
          <p>La misma revisión señala que este dolor puede reducir temporalmente el rango de movimiento y la fuerza, y que varios tratamientos estudiados (crioterapia, estiramientos, ultrasonido, entre otros) no demostraron aliviarlo [[14]].</p>` },
        { id: "edad", t: "A cualquier edad", html: `
          <p>La Asociación Nacional de Fuerza y Acondicionamiento de Estados Unidos (NSCA) publicó en 2019 una declaración de posición dedicada al entrenamiento de fuerza en personas mayores. Recomienda este tipo de entrenamiento y revisa el diseño de los programas, las adaptaciones fisiológicas y los beneficios funcionales [[16]].</p>
          <p>Las directrices de la OMS incluyen el fortalecimiento muscular en sus recomendaciones para todos los grupos de edad [[15]].</p>` },
        { id: "limites", t: "Límites de este artículo", html: `
          <ul>
            <li>Es un texto de divulgación. No sustituye la valoración de un profesional ni un plan de entrenamiento individual.</li>
            <li>Los resultados de los metaanálisis describen promedios de grupos; la respuesta de cada persona varía.</li>
            <li>Las afirmaciones sobre los estudios citados se basan en sus resúmenes publicados y en el capítulo del libro de texto indicado.</li>
            <li>El ACSM publicó en 2026 una actualización de su posición de 2009 (<i>Med Sci Sports Exerc</i> 58(4):851-872). Este artículo cita la versión de 2009; la de 2026 está pendiente de revisar.</li>
          </ul>
          <p>Para llevarlo a la práctica: <a href="#/coach">Ejercicio</a> y <a href="#/kine">Mi librillo</a>.</p>` },
      ],
      fuentes: [
        { cita: "OpenStax (Rice University). Anatomy and Physiology 2e. Capítulo 10: Muscle Tissue. Libro de texto de acceso abierto.", url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/10-introduction" },
        { cita: "Huxley AF, Niedergerke R. Structural changes in muscle during contraction; interference microscopy of living muscle fibres. Nature. 1954;173:971-973.", url: "https://pubmed.ncbi.nlm.nih.gov/13165697/" },
        { cita: "Huxley H, Hanson J. Changes in the cross-striations of muscle during contraction and stretch and their structural interpretation. Nature. 1954;173:973-976.", url: "https://pubmed.ncbi.nlm.nih.gov/13165698/" },
        { cita: "Henneman E. Relation between size of neurons and their susceptibility to discharge. Science. 1957;126(3287):1345-1347.", url: "https://doi.org/10.1126/science.126.3287.1345" },
        { cita: "Moritani T, deVries HA. Neural factors versus hypertrophy in the time course of muscle strength gain. Am J Phys Med. 1979;58(3):115-130.", url: "https://pubmed.ncbi.nlm.nih.gov/453338/" },
        { cita: "Sale DG. Neural adaptation to resistance training. Med Sci Sports Exerc. 1988;20(5 Suppl):S135-S145.", url: "https://pubmed.ncbi.nlm.nih.gov/3057313/" },
        { cita: "Folland JP, Williams AG. The adaptations to strength training: morphological and neurological contributions to increased strength. Sports Med. 2007;37(2):145-168.", url: "https://doi.org/10.2165/00007256-200737020-00004" },
        { cita: "Schoenfeld BJ. The mechanisms of muscle hypertrophy and their application to resistance training. J Strength Cond Res. 2010;24(10):2857-2872.", url: "https://pubmed.ncbi.nlm.nih.gov/20847704/" },
        { cita: "Mauro A. Satellite cell of skeletal muscle fibers. J Biophys Biochem Cytol. 1961;9(2):493-495.", url: "https://doi.org/10.1083/jcb.9.2.493" },
        { cita: "American College of Sports Medicine. Position stand: Progression models in resistance training for healthy adults. Med Sci Sports Exerc. 2009;41(3):687-708.", url: "https://pubmed.ncbi.nlm.nih.gov/19204579/" },
        { cita: "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: a systematic review and meta-analysis. J Sports Sci. Publicado en línea en 2016.", url: "https://doi.org/10.1080/02640414.2016.1210197" },
        { cita: "Schoenfeld BJ, Grgic J, Ogborn D, Krieger JW. Strength and hypertrophy adaptations between low- vs. high-load resistance training: a systematic review and meta-analysis. J Strength Cond Res. 2017;31(12):3508-3523.", url: "https://pubmed.ncbi.nlm.nih.gov/28834797/" },
        { cita: "Morton RW, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384.", url: "https://pubmed.ncbi.nlm.nih.gov/28698222/" },
        { cita: "Cheung K, Hume P, Maxwell L. Delayed onset muscle soreness: treatment strategies and performance factors. Sports Med. 2003;33(2):145-164.", url: "https://pubmed.ncbi.nlm.nih.gov/12617692/" },
        { cita: "Bull FC, et al. World Health Organization 2020 guidelines on physical activity and sedentary behaviour. Br J Sports Med. 2020;54(24):1451-1462.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/" },
        { cita: "Fragala MS, et al. Resistance training for older adults: position statement from the National Strength and Conditioning Association. J Strength Cond Res. 2019;33(8):2019-2052.", url: "https://pubmed.ncbi.nlm.nih.gov/31343601/" },
      ],
    },
  ];

  /* El resto de los artículos vive en assets/js/biblioteca-datos.js (solo datos). */
  (root.BIBLIOTECA_DATOS || []).forEach((a) => { if (!ARTICULOS.some((x) => x.id === a.id)) ARTICULOS.push(a); });

  /* ---------------- Figuras: se dibujan a partir de datos ---------------- */
  const escF = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => String(n).replace(".", ",");
  const FIGURAS = {
    pasos(d) {
      return `<ol class="bf-pasos">${d.items.map((x) => `<li><b>${escF(x.t)}</b><span>${escF(x.d)}</span></li>`).join("")}</ol>`;
    },
    barras(d) {
      const max = Math.max.apply(null, d.items.map((x) => +x.valor || 0)) || 1;
      return `<div class="bf-barras">${d.items.map((x) => `<div class="bf-barra"><span class="bf-et">${escF(x.etiqueta)}</span>
        <span class="bf-pista"><i style="width:${Math.max(2, Math.round((+x.valor / max) * 100))}%"></i></span><span class="bf-val">${num(x.valor)}${d.unidad ? " " + escF(d.unidad) : ""}</span></div>`).join("")}</div>`;
    },
    escala(d) {
      const t = d.tramos, ini = +t[0].desde, fin = +t[t.length - 1].hasta, tot = fin - ini || 1;
      return `<div class="bf-escala"><div class="bf-tramos">${t.map((x, i) => `<span style="flex:${Math.max(0.6, ((+x.hasta - +x.desde) / tot) * t.length).toFixed(2)}" class="bf-t${i % 5}"><b>${escF(x.etiqueta)}</b><small>${num(x.desde)}–${num(x.hasta)}${d.unidad ? " " + escF(d.unidad) : ""}</small></span>`).join("")}</div></div>`;
    },
    tabla(d) {
      return `<div class="bf-tabla"><table><thead><tr>${d.columnas.map((c) => `<th>${escF(c)}</th>`).join("")}</tr></thead>
        <tbody>${d.filas.map((f) => `<tr>${f.map((c) => `<td>${escF(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    },
  };
  function figura(f) {
    const dib = FIGURAS[f.tipo];
    if (!dib) return "";
    return `<figure class="bib-fig">${f.titulo ? `<div class="bf-titulo">${escF(f.titulo)}</div>` : ""}${dib(f.datos)}${f.pie ? `<figcaption>${escF(f.pie)}</figcaption>` : ""}</figure>`;
  }
  const figurasDe = (a, secId) => (a.figuras || []).filter((f) => f.despues === secId).map(figura).join("");
  function animaciones(a) {
    const K = root.KineUI, l = (a.animaciones || []).filter((n) => K && K.gifUrl && K.gifUrl(n));
    if (!l.length) return "";
    return `<figure class="bib-fig"><div class="bf-titulo">Ejercicios mencionados</div><div class="bf-anim">${l.map((n) => `<span><img src="${K.gifUrl(n)}" alt="Animación: ${escF(n)}" loading="lazy" decoding="async" width="180" height="180" onerror="this.parentNode.remove()"><small>${escF(n)}</small></span>`).join("")}</div>
      <figcaption>Animaciones de referencia de la biblioteca de ejercicios del sitio.</figcaption></figure>`;
  }
  const PORTADAS = ["cardio", "nutricion", "sueno", "mente", "fuerza", "longevidad"];
  const portada = (a) => (PORTADAS.indexOf(a.portada) >= 0 ? `assets/img/areas/${a.portada}.jpg` : "");

  /* ---------------- Vistas ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sinEtiquetas = (h) => String(h).replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<[^>]+>/g, " ").replace(/\[\[\d+\]\]/g, " ");
  const palabras = (a) => a.secciones.reduce((n, s) => n + sinEtiquetas(s.html).split(/\s+/).filter(Boolean).length, 0);
  const minutos = (a) => Math.max(1, Math.round(palabras(a) / 200));
  /** Números de fuente citados en el texto de un artículo. */
  function citas(a) { const out = []; a.secciones.forEach((s) => String(s.html).replace(/\[\[(\d+)\]\]/g, (m, n) => { out.push(+n); return m; })); return out; }
  const conCitas = (a, html) => html.replace(/\[\[(\d+)\]\]/g, (m, n) => `<sup class="bib-cita"><a href="#/biblioteca/${a.id}" data-bib-ir="f${n}" aria-label="Fuente ${n}">${n}</a></sup>`);
  const articulo = (id) => ARTICULOS.find((a) => a.id === id) || null;
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  let filtro = { q: "", cat: "" };
  const _texto = {};
  const texto = (a) => _texto[a.id] || (_texto[a.id] = norm(a.titulo + " " + a.resumen + " " + a.categoria + " " + a.secciones.map((s) => s.t + " " + sinEtiquetas(s.html)).join(" ")));
  function tarjeta(a) {
    const e = estado(a);
    return `<a class="bib-card ${e.archivado ? "arch" : ""}" href="#/biblioteca/${a.id}">
      ${portada(a) ? `<span class="bib-thumb"><img src="${portada(a)}" alt="" loading="lazy" decoding="async"></span>` : ""}
      <span class="bib-cat">${esc(a.categoria)}</span>
      <b>${esc(a.titulo)}</b>
      <span class="bib-res">${esc(a.resumen)}</span>
      <span class="bib-meta"><span class="bib-est ${e.clave}">${e.etiqueta}</span><span>${minutos(a)} min</span><span>${a.fuentes.length} fuentes</span></span>
      ${e.archivado ? `<span class="bib-motivo">${esc(e.detalle)}</span>` : ""}</a>`;
  }
  function lista() {
    const q = norm(filtro.q);
    const ok = (a) => (!filtro.cat || a.categoria === filtro.cat) && (!q || texto(a).indexOf(q) >= 0);
    const todos = ARTICULOS.filter(ok), vig = todos.filter((a) => !estado(a).archivado), arch = todos.filter((a) => estado(a).archivado);
    return `${vig.length ? `<div class="bib-grid">${vig.map(tarjeta).join("")}</div>` : `<p class="bib-vacio">No hay artículos vigentes con ese filtro.</p>`}
      <details class="bib-archivo" ${arch.length ? "open" : ""}><summary>Archivo · ${arch.length} ${arch.length === 1 ? "artículo" : "artículos"}</summary>
        <p class="bib-nota">Aquí quedan los artículos cuya revisión venció o que se marcaron como obsoletos. Se conservan para consulta, con el motivo a la vista.</p>
        ${arch.length ? `<div class="bib-grid">${arch.map(tarjeta).join("")}</div>` : `<p class="bib-vacio">No hay artículos archivados.</p>`}</details>`;
  }
  function vistaIndice() {
    const cats = [...new Set(ARTICULOS.map((a) => a.categoria))];
    return `<div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span>Biblioteca</div>
      <h2 class="section-title">Biblioteca</h2>
      <p class="section-sub">${ARTICULOS.length} artículos con sus fuentes para entender cómo funciona el cuerpo. Cada artículo tiene fecha de revisión: al vencer se marca y pasa al archivo.</p>
      <div class="bib-barra">
        <input type="search" id="bibQ" placeholder="Buscar en la biblioteca" value="${esc(filtro.q)}" aria-label="Buscar en la biblioteca">
        <div class="bib-cats" role="group" aria-label="Categoría">
          <button type="button" class="ex-filter ${filtro.cat ? "" : "active"}" data-bib-cat="">Todas</button>
          ${cats.map((c) => `<button type="button" class="ex-filter ${filtro.cat === c ? "active" : ""}" data-bib-cat="${esc(c)}">${esc(c)}</button>`).join("")}
        </div>
      </div>
      <div id="bibLista">${lista()}</div>`;
  }
  function vistaArticulo(a) {
    const e = estado(a);
    return `<div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span><a href="#/biblioteca">Biblioteca</a><span class="sep">›</span>${esc(a.categoria)}</div>
      <article class="bib-art">
        ${portada(a) ? `<div class="bib-portada"><img src="${portada(a)}" alt="" decoding="async"></div>` : ""}
        <header>
          <span class="bib-cat">${esc(a.categoria)}</span>
          <h1>${esc(a.titulo)}</h1>
          <p class="bib-res">${esc(a.resumen)}</p>
          <p class="bib-meta"><span class="bib-est ${e.clave}">${e.etiqueta}</span><span>${minutos(a)} min de lectura</span><span>Publicado el ${legible(fecha(a.publicado))}</span><span>Revisado el ${legible(fecha(a.revisado))}</span><span>${esc(e.detalle)}</span></p>
          ${e.archivado ? `<p class="bib-aviso" role="note"><b>Artículo archivado.</b> ${esc(e.detalle)} Su contenido puede estar desactualizado.${a.archivado && a.archivado.reemplazo && articulo(a.archivado.reemplazo) ? ` Lo reemplaza: <a href="#/biblioteca/${a.archivado.reemplazo}">${esc(articulo(a.archivado.reemplazo).titulo)}</a>.` : ""}</p>` : ""}
        </header>
        <div class="bib-cols">
          <nav class="bib-toc" aria-label="Contenido"><span>Contenido</span>
            ${a.secciones.map((s) => `<a href="#/biblioteca/${a.id}" data-bib-ir="s-${s.id}">${esc(s.t)}</a>`).join("")}
            <a href="#/biblioteca/${a.id}" data-bib-ir="fuentes">Fuentes</a></nav>
          <div class="bib-cuerpo">
            ${a.secciones.map((s, i) => `<section id="s-${s.id}"><h2>${esc(s.t)}</h2>${conCitas(a, s.html)}${figurasDe(a, s.id)}${i === a.secciones.length - 2 ? animaciones(a) : ""}</section>`).join("")}
            <section id="fuentes"><h2>Fuentes</h2>
              <ol class="bib-fuentes">${a.fuentes.map((f, i) => `<li id="f${i + 1}">${esc(f.cita)} <a href="${esc(f.url)}" target="_blank" rel="noopener">Ver fuente</a></li>`).join("")}</ol>
            </section>
          </div>
        </div>
      </article>`;
  }
  function render(parts) {
    const a = parts && parts[0] ? articulo(parts[0]) : null;
    return `<div class="bib">${a ? vistaArticulo(a) : vistaIndice()}</div>`;
  }
  function repintarLista() { const el = document.getElementById("bibLista"); if (el) el.innerHTML = lista(); }
  let enlazado = false;
  function mount() {
    if (typeof document === "undefined" || enlazado) return;
    enlazado = true;
    document.addEventListener("click", (ev) => {
      const ir = ev.target.closest ? ev.target.closest("[data-bib-ir]") : null;
      if (ir) {
        ev.preventDefault();
        const el = document.getElementById(ir.dataset.bibIr);
        if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.remove("bib-flash"); void el.offsetWidth; el.classList.add("bib-flash"); }
        return;
      }
      const c = ev.target.closest ? ev.target.closest("[data-bib-cat]") : null;
      if (c && c.closest(".bib")) {
        filtro.cat = c.dataset.bibCat;
        document.querySelectorAll("[data-bib-cat]").forEach((b) => b.classList.toggle("active", b.dataset.bibCat === filtro.cat));
        repintarLista();
      }
    });
    document.addEventListener("input", (ev) => { if (ev.target && ev.target.id === "bibQ") { filtro.q = ev.target.value; repintarLista(); } });
  }

  const Vigencia = { fecha, legible, revision, estado, sello, REVISION_SEMANAL, DIA };
  const api = { render, mount, ARTICULOS, articulo, estado, citas, palabras, minutos, figura, FIGURAS, PORTADAS, Vigencia };
  root.BibliotecaUI = api; root.Vigencia = Vigencia;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
