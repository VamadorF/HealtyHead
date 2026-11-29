/* ============================================================
   HEALTHYHEAD — Mi librillo de ejercicios (guía del kinesiólogo)
   Contenido transcrito del cuaderno entregado por el kinesiólogo:
   Guía 01 · Cardio por intervalos y Guía 02 · Trabajo con pesas.
   Los textos de dosis, variantes y descansos son los del cuaderno;
   la app solo añade el temporizador, los contadores y el registro.
   ============================================================ */
(function (root) {
  "use strict";

  /* ---------------- Contenido de la guía ---------------- */
  const TABATA = { trabajo: 20, pausa: 10, intervalos: 8 };
  const PREVIA = 5; // cuenta previa de la app (no forma parte de la guía)

  const CARDIO = {
    prep: [
      { id: "mov", t: "1. Movilidad inicial · 5-7 minutos", timers: [300, 420], timerLabel: "Movilidad inicial",
        d: "Moviliza columna y caderas con giros suaves y balances; lleva la rodilla hacia delante sobre el tobillo manteniendo el talón apoyado. Haz 8-10 repeticiones cómodas por movimiento y termina con marcha en el lugar." },
      { id: "zm", t: "2. Zona media · sin buscar fatiga", timers: [30, 45], timerLabel: "Descanso tras zona media",
        d: "Elige bicho muerto o toque alternado de talones: 1 x 6 por lado. En la alternativa, mantén los brazos arriba y baja un talón al suelo por vez, con rodilla flexionada. Descansa 30-45 segundos." },
    ],
    notas: [
      "En cada bloque alterna A y B cuatro veces: A - B - A - B - A - B - A - B. Cada ejercicio dura 20 segundos y siempre va seguido de 10 segundos de pausa. Total: 4 minutos por bloque.",
      "Descansa 1-2 minutos entre bloques. Son 4 bloques: 16 minutos de intervalos, más las pausas. Busca un esfuerzo cercano a 8/10 en el trabajo más demandante; la zona media puede sentirse más suave.",
      "Elige principal o alternativa ANTES de iniciar cada bloque y mantén esa elección. Si pierdes el control, reduce el ritmo o prolonga la pausa.",
    ],
    bloques: [
      { n: 1, t: "Control y movimiento",
        A: { p: ["Bicho muerto dinámico", "Alterna brazo y pierna contrarios desde la posición acostada, con control."],
             a: ["Toques de talón", "Brazos arriba, baja un talón por vez con rodilla flexionada."] },
        B: { p: ["Sentadilla libre", "Baja y sube con ambos pies apoyados y una profundidad cómoda."],
             a: ["Sentarse y levantarse", "Usa una silla firme, sin dejarte caer."] } },
      { n: 2, t: "Cadera y empuje",
        A: { p: ["Swing con kettlebell", "Con la técnica ya practicada, impulsa la pesa con la extensión de cadera."],
             a: ["Puente de glúteos con marcha", "Eleva la pelvis y despega un pie por vez."] },
        B: { p: ["Flexiones de brazos", "Baja y empuja desde el apoyo de manos, manteniendo el tronco alineado."],
             a: ["Flexiones inclinadas", "Apoya las manos en una superficie alta y firme."] } },
      { n: 3, t: "Apoyos y tracción",
        A: { p: ["Escaladores / mountain climbers", "Con manos apoyadas, acerca una rodilla al tronco y alterna sin balancearte."],
             a: ["Escaladores inclinados", "Manos sobre un banco firme, alterna las rodillas."] },
        B: { p: ["Remo con banda", "Banda anclada frente al pecho: lleva los codos atrás y vuelve con control."],
             a: ["Remo sentado con banda", "Mismo anclaje firme, siéntate y lleva los codos atrás."] } },
      { n: 4, t: "Ritmo y brazos",
        A: { p: ["Toques laterales", "Da pasos a los lados y toca una marca con el pie, controlando cada cambio."],
             a: ["Marcha rápida en el lugar", "Alterna pies y acompaña con los brazos."] },
        B: { p: ["Boxeo al aire, sin pesas", "Alterna golpes al frente y pequeños pasos; evita bloquear los codos."],
             a: ["Aperturas sin salto", "Abre un pie a la vez y eleva ambos brazos a una altura cómoda."] } },
    ],
    notaBloques12: "La alternativa reemplaza al principal durante sus cuatro intervalos. Ajusta la carga o la altura del apoyo para conservar el control.",
    cierre: "Cierra con 3-5 minutos de marcha suave y registra la sesión. Elige un ritmo exigente sin acelerar a costa del control.",
  };

  const AJ = "AJUSTES: según tu esfuerzo";
  const BICHO = { nombre: "Bicho muerto", dosis: "3 x 8 alternadas totales", series: 3, descanso: [45, 60],
    d: "Acostado, alterna la extensión de un brazo y la pierna contraria; vuelve a la posición inicial antes de cambiar de lado.",
    clave: "Prioriza el control por sobre la amplitud.",
    alt: { nombre: "Bicho muerto con toque de talón", d: "Misma dosis. Mantén los brazos arriba y baja un talón al suelo por vez, con la rodilla flexionada." } };

  const PESAS = {
    intro: [
      ["Movilidad primero", "Realiza 5-7 minutos de movilidad de columna, hombros, caderas y tobillos, según la sesión elegida. Antes del primer ejercicio de fuerza, ensaya una serie liviana."],
      ["Esfuerzo cercano a 8/10", "Ajusta los kilos para terminar las series con control, sin buscar el máximo. Si no completas las repeticiones o la técnica cambia, reduce la carga o aumenta el descanso."],
      ["Cómo leer las dosis", "3 x 10 = tres series de diez repeticiones. “Por lado” significa repetir la dosis a cada lado; “alternadas totales” cuenta ambas piernas. Completa las series de un ejercicio antes de pasar al siguiente; ajusta la dosis cuando lo necesites."],
      ["Carga y progresión", "Mantén el ejercicio indicado. Si necesitas ajustar el esfuerzo, baja la carga o las repeticiones, aumenta el descanso o utiliza el apoyo señalado. Usa una alternativa solo donde se ofrece. Registra los cambios."],
    ],
    dolor: "Si aparece dolor, mantén una intensidad leve (hasta 3/10) que no aumente con las repeticiones. Si sube, ajusta o detén ese ejercicio. Dolor y esfuerzo se registran por separado.",
    superior: {
      titulo: "Sesión superior", etiqueta: "Superior",
      grupos: [
        { t: "Zona media + transición", sub: "Día de brazos: finaliza la zona media con empuje y estocada contralateral.", ej: [
          BICHO,
          { nombre: "Press Pallof con banda", dosis: "2 x 15 por lado", series: 2, descanso: [45, 60],
            d: "De pie, con la banda anclada a un costado, lleva las manos desde el pecho hacia delante y vuelve.",
            clave: "Resiste el giro; usa un anclaje firme.",
            ajustes: "Disminuye la tensión de la banda, realiza menos repeticiones o aumenta el descanso, manteniendo el mismo ejercicio." },
          { nombre: "Empuje + estocada contralateral", dosis: "3 x 10 alternadas totales · 5 por lado", series: 3, descanso: [90, 120],
            d: "Desde rodillas, adelanta la pierna contraria al brazo que empuja y lleva la barra hacia delante y arriba. Vuelve con control y alterna.",
            clave: "Usa un anclaje firme para la barra y coordina el empuje con la estocada.",
            ajustes: "Disminuye la carga, reduce las repeticiones o aumenta el descanso, manteniendo la coordinación entre brazo y pierna contraria." },
        ] },
        { t: "Pecho, hombros y espalda", sub: "Continúa después del empuje con estocada contralateral.", ej: [
          { nombre: "Flexiones de brazos", dosis: "3 x 8", series: 3, descanso: [90, 120],
            d: "Flexiona los codos para acercar el pecho al apoyo y empuja para volver. Usa suelo o apoyo elevado según la variante practicada.",
            clave: "Mueve el tronco como una unidad, sin dejar caer la pelvis.",
            alt: { nombre: "Flexiones con rodillas apoyadas", d: "Mantén las 3 x 8 si las toleras. Apoya las rodillas y las manos; baja el pecho y empuja manteniendo alineados hombros, caderas y rodillas." } },
          { nombre: "Press de hombros con mancuernas", dosis: "3 x 10", series: 3, descanso: [90, 120],
            d: "Desde la altura de los hombros, empuja las mancuernas hacia arriba y baja con control.",
            clave: "Evita compensar inclinándote hacia atrás.",
            ajustes: "Disminuye el peso, hazlo sentado en un banco firme, reduce las repeticiones o aumenta el descanso." },
          { nombre: "Serrucho (pull dorsal)", dosis: "3 x 10 por lado", series: 3, descanso: [90, 120],
            d: "Inclina el tronco desde las caderas, apoya la mano libre en un banco firme y lleva la mancuerna hacia la cadera. Baja con control.",
            clave: "Lleva el codo hacia atrás sin girar el tronco.",
            ajustes: "Disminuye el peso, apoya la mano libre en un banco firme, reduce las repeticiones o aumenta el descanso." },
        ] },
        { t: "Brazos y hombros", sub: "Mantén el ejercicio; usa la variante o los ajustes indicados si lo necesitas.", ej: [
          { nombre: "Curl de bíceps con mancuernas", dosis: "3 x 8", series: 3, descanso: [60, 90],
            d: "Flexiona los codos para subir las mancuernas y desciende de manera controlada.",
            clave: "Mantén los brazos cerca del cuerpo, sin balancear el tronco.",
            ajustes: "Disminuye el peso, hazlo sentado, reduce las repeticiones o aumenta el descanso. Mantén el mismo tipo de agarre." },
          { nombre: "Elevaciones laterales", dosis: "3 x 10", series: 3, descanso: [60, 90],
            d: "Eleva las mancuernas hacia los lados hasta una altura cómoda y baja lentamente.",
            clave: "Usa una carga que evite impulsarte o encoger los hombros.",
            ajustes: "Disminuye el peso, hazlas sentado, reduce las repeticiones o aumenta el descanso. Mantén las elevaciones laterales como ejercicio." },
        ] },
      ],
      cierre: "Al terminar, registra la sesión superior y los ajustes realizados. Por ejemplo: “05 sentado; 08 menos peso y más descanso”.",
      registroSub: "Anota “Superior” y, en observaciones, kilos o ajustes realizados.",
    },
    inferior: {
      titulo: "Sesión inferior", etiqueta: "Inferior",
      grupos: [
        { t: "Zona media", sub: "Mantén el ejercicio; usa la variante o los ajustes indicados si lo necesitas.", ej: [
          BICHO,
          { nombre: "Plancha frontal", dosis: "3 x 30 segundos", series: 3, descanso: [45, 60], seg: 30,
            d: "Apoya antebrazos y pies; mantén el tronco alineado mientras respiras con normalidad.",
            clave: "Sigue respirando y termina antes de perder la posición.",
            alt: { nombre: "Plancha frontal con rodillas apoyadas", d: "3 x 30 s. Apoya antebrazos y rodillas; mantén alineados hombros, caderas y rodillas." } },
          { nombre: "Plancha lateral dinámica", dosis: "3 x 10 por lado", series: 3, descanso: [45, 60],
            d: "De lado, apoya un antebrazo y los pies. Eleva y baja suavemente la pelvis sin girar el tronco.",
            clave: "Mantén el hombro sobre el codo y evita girar el tronco.",
            alt: { nombre: "Plancha lateral dinámica con rodillas", d: "3 x 10 por lado. Apoya antebrazo y rodillas flexionadas; eleva y baja la pelvis sin girar." } },
        ] },
        { t: "Piernas", sub: "Mantén el ejercicio; usa la variante o los ajustes indicados si lo necesitas.",
          previo: "Ensayo previo. Antes de la carga: 1 x 10 sentadillas libres O sentarse y levantarse de una silla firme.", ej: [
          { nombre: "Sentadilla goblet", dosis: "3 x 10", series: 3, descanso: [90, 120],
            d: "Sostén la pesa cerca del pecho, baja con una profundidad cómoda y vuelve a subir.",
            clave: "Mantén los pies apoyados y acompaña el movimiento con las rodillas.",
            ajustes: "Disminuye el peso o realiza la misma sentadilla sin carga. También puedes reducir las repeticiones o aumentar el descanso." },
          { nombre: "Estocadas con mancuernas", dosis: "3 x 12 alternadas totales · 6 por pierna", series: 3, descanso: [90, 120],
            d: "Realiza la estocada practicada, vuelve a la posición inicial y cambia de pierna.",
            clave: "Usa una amplitud que te permita controlar el apoyo.",
            ajustes: "Disminuye el peso o realiza la misma estocada sin carga. Reduce las repeticiones o aumenta el descanso si lo necesitas." },
        ] },
        { t: "Cadera y técnica", sub: "Mantén el ejercicio; usa la variante o los ajustes indicados si lo necesitas.", ej: [
          { nombre: "Peso muerto con mancuernas", dosis: "Práctica técnica: 3 x 10, sin carga o carga liviana", series: 3, descanso: [60, 90],
            d: "Lleva las caderas hacia atrás con las rodillas levemente flexionadas. Mantén las mancuernas cerca de las piernas y vuelve.",
            clave: "No busques 8/10 aquí hasta consolidar la técnica con tu kinesiólogo.",
            ajustes: "Practica el mismo movimiento sin carga o con menos peso. Reduce las repeticiones o aumenta el descanso para cuidar la técnica." },
          { nombre: "Hip thrust · por incorporar", dosis: "3 x 8-10, solo tras revisar la técnica en sesión", series: 3, descanso: [90, 120], altPorDefecto: true,
            d: "Realízalo solo tras practicarlo en sesión. Apoya la espalda alta en un banco firme y eleva la pelvis; mientras tanto, elige el puente en suelo.",
            clave: "Mantén el apoyo estable y evita arquear la espalda.",
            alt: { nombre: "Puente de glúteos en el suelo", d: "3 x 8-10. Acostado, con pies apoyados y rodillas flexionadas, eleva y baja la pelvis sin arquear la espalda." } },
        ] },
      ],
      cierre: "",
      registroSub: "Anota “Inferior” y si realizaste práctica técnica o incorporaste hip thrust.",
    },
  };

  const REGISTROS = {
    cardio: { t: "Mi registro · Cardio", sub: "Sesión sugerida para anotar: “Tabata, bloques 1-4”.", sesion: "Tabata, bloques 1-4" },
    superior: { t: "Mi registro · Tren superior", sub: PESAS.superior.registroSub, sesion: "Superior" },
    inferior: { t: "Mi registro · Tren inferior", sub: PESAS.inferior.registroSub, sesion: "Inferior" },
  };
  const QUE_REGISTRAR = "RPE = esfuerzo percibido de 0 a 10. Anota bloques o ejercicios completados, kilos, variantes y ajustes: menos repeticiones, apoyo o más descanso.";
  const FILAS_IMPRESAS = 9;

  /** Lista plana de ejercicios de una sesión de pesas, numerados como en la guía. */
  function ejercicios(ses) {
    const out = [];
    PESAS[ses].grupos.forEach((g) => g.ej.forEach((e) => {
      const n = out.length + 1;
      out.push(Object.assign({}, e, { n, num: String(n).padStart(2, "0"), id: ses + "-" + n, grupo: g.t }));
    }));
    return out;
  }

  /** Secuencia de fases del temporizador desde el bloque `desde` (1-4). */
  function secuenciaCardio(desde, descanso, previa) {
    const seq = [];
    for (let b = desde; b <= CARDIO.bloques.length; b++) {
      if (previa > 0) seq.push({ tipo: "previa", dur: previa, bloque: b });
      for (let i = 1; i <= TABATA.intervalos; i++) {
        const slot = i % 2 ? "A" : "B";
        seq.push({ tipo: "trabajo", dur: TABATA.trabajo, bloque: b, intervalo: i, slot });
        seq.push({ tipo: "pausa", dur: TABATA.pausa, bloque: b, intervalo: i, slot });
      }
      if (b < CARDIO.bloques.length) seq.push({ tipo: "descanso", dur: descanso, bloque: b });
    }
    return seq;
  }

  /* ---------------- Estado persistente ---------------- */
  const KEY = "hh-kine-v1";
  function memoria() { const d = {}; return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); } }; }
  let storage = memoria();
  try { if (typeof localStorage !== "undefined" && localStorage) storage = localStorage; } catch (e) { /* modo privado */ }

  function vacio() {
    return { nombre: "", registros: { cardio: [], superior: [], inferior: [] }, variantes: {}, cargas: {},
      progreso: { fecha: "", series: {}, hechos: {} }, borrador: {}, descansoBloque: 90, descansoModo: "min", sonido: true };
  }
  let S = vacio();
  function cargar() {
    S = vacio();
    try {
      const raw = storage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          Object.assign(S, p);
          S.registros = Object.assign(vacio().registros, p.registros || {});
          S.progreso = Object.assign(vacio().progreso, p.progreso || {});
        }
      }
    } catch (e) { /* dato corrupto: se parte de cero */ }
    if (S.progreso.fecha !== hoy()) S.progreso = { fecha: hoy(), series: {}, hechos: {} };
  }
  function guardar() { try { storage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* cuota: sigue en memoria */ } }
  function useStorage(s) { storage = s; cargar(); }

  /* ---------------- Utilidades ---------------- */
  function hoy() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function fechaLegible(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    return m ? m[3] + "-" + m[2] + "-" + m[1] : (iso || "");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function mmss(seg) {
    const s = Math.max(0, Math.round(seg));
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  function rango(r) { return r[0] + "-" + r[1] + " s"; }
  function varianteCardio(b, slot) { return S.variantes["c" + b + slot] === "a" ? "a" : "p"; }
  function ejCardio(b, slot) { return CARDIO.bloques[b - 1][slot][varianteCardio(b, slot)]; }
  function usaAlt(e) {
    if (!e.alt) return false;
    const v = S.variantes[e.id];
    return v ? v === "a" : !!e.altPorDefecto;
  }
  function seriesHechas(id) { return S.progreso.series[id] || 0; }

  /* ---------------- Sonido, vibración y pantalla activa ---------------- */
  let audio = null, wake = null;
  function pitido(freq, ms) {
    if (!S.sonido) return;
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      audio = audio || new AC();
      if (audio.state === "suspended") audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.25, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
      o.start(); o.stop(audio.currentTime + ms / 1000);
    } catch (e) { /* sin audio */ }
  }
  function vibrar(p) { try { if (S.sonido && root.navigator && root.navigator.vibrate) root.navigator.vibrate(p); } catch (e) { /* noop */ } }
  function pantallaActiva(on) {
    try {
      if (on && !wake && root.navigator && root.navigator.wakeLock) {
        root.navigator.wakeLock.request("screen").then((w) => { wake = w; }).catch(() => {});
      } else if (!on && wake) { wake.release(); wake = null; }
    } catch (e) { /* noop */ }
  }

  /* ---------------- Temporizador de intervalos (cardio) ---------------- */
  const run = { estado: "inicio", seq: [], i: 0, fin: 0, resto: 0, bloque: 1, ultimoSeg: -1 };
  let tick = null;
  function reloj() { if (!tick) tick = setInterval(pulso, 200); }
  function pararReloj() { if (tick && run.estado !== "corriendo" && !aux.activo) { clearInterval(tick); tick = null; } }
  function faseActual() { return run.seq[run.i] || null; }

  function iniciarCardio(desde) {
    run.seq = secuenciaCardio(desde, S.descansoBloque, PREVIA);
    run.i = 0; run.bloque = desde; run.estado = "corriendo";
    entrarFase();
    pantallaActiva(true); reloj(); pintar();
  }
  function entrarFase() {
    const f = faseActual();
    if (!f) { run.estado = "fin"; pitido(660, 900); vibrar([200, 100, 200]); pantallaActiva(false); pararReloj(); return; }
    run.bloque = f.tipo === "descanso" ? f.bloque + 1 : f.bloque;
    run.fin = Date.now() + f.dur * 1000; run.ultimoSeg = -1;
    if (f.tipo === "trabajo") { pitido(880, 350); vibrar(200); }
    else if (f.tipo === "pausa" || f.tipo === "descanso") { pitido(440, 350); vibrar(80); }
  }
  function pausarCardio() {
    if (run.estado === "corriendo") { run.resto = run.fin - Date.now(); run.estado = "pausado"; pantallaActiva(false); }
    else if (run.estado === "pausado") { run.fin = Date.now() + run.resto; run.estado = "corriendo"; pantallaActiva(true); reloj(); }
    pintar();
  }
  /** Pasa a la fase siguiente; si cambia el bloque o termina, repinta la vista completa. */
  function avanzar() {
    const antes = run.bloque;
    run.i++; entrarFase();
    if (run.bloque !== antes || run.estado === "fin") repintar(); else pintar();
  }
  function saltarFase() { if (run.estado === "corriendo" || run.estado === "pausado") { run.estado = "corriendo"; reloj(); avanzar(); } }
  function detenerCardio() { run.estado = "inicio"; run.seq = []; run.i = 0; run.bloque = 1; pantallaActiva(false); pararReloj(); }
  function reiniciarCardio() { detenerCardio(); pintar(); }
  function restoCardio() {
    if (run.estado === "pausado") return run.resto / 1000;
    if (run.estado === "corriendo") return (run.fin - Date.now()) / 1000;
    return 0;
  }

  /* ---------------- Temporizador auxiliar (descansos, planchas, movilidad) ---------------- */
  const aux = { activo: false, etiqueta: "", fin: 0, alTerminar: null, ultimoSeg: -1, tipo: "descanso" };
  function iniciarAux(etiqueta, seg, tipo, alTerminar) {
    aux.activo = true; aux.etiqueta = etiqueta; aux.fin = Date.now() + seg * 1000;
    aux.tipo = tipo || "descanso"; aux.alTerminar = alTerminar || null; aux.ultimoSeg = -1;
    reloj(); pintarBarra();
  }
  function detenerAux() { aux.activo = false; aux.alTerminar = null; pararReloj(); pintarBarra(); }

  function pulso() {
    if (run.estado === "corriendo") {
      const r = restoCardio();
      if (r <= 0) avanzar();
      else {
        const s = Math.ceil(r);
        if (s !== run.ultimoSeg) { run.ultimoSeg = s; if (s <= 3) pitido(620, 120); setText("knTime", mmss(s)); }
      }
    }
    if (aux.activo) {
      const r = (aux.fin - Date.now()) / 1000;
      if (r <= 0) {
        const fn = aux.alTerminar;
        aux.activo = false; aux.alTerminar = null;
        pitido(aux.tipo === "previa" ? 880 : 660, 500); vibrar(250);
        if (fn) fn();
        pintarBarra(); pararReloj();
      } else {
        const s = Math.ceil(r);
        if (s !== aux.ultimoSeg) { aux.ultimoSeg = s; if (s <= 3) pitido(620, 120); setText("knBarTime", mmss(s)); }
      }
    }
  }

  /* ---------------- Render: piezas comunes ---------------- */
  let partes = [];
  let aviso = "";
  function subnav(act) {
    const it = [["", "Librillo"], ["cardio", "Cardio"], ["superior", "Pesas · superior"], ["inferior", "Pesas · inferior"], ["registro", "Registro"], ["imprimir", "Imprimir / PDF"]];
    return `<nav class="kn-subnav kn-noprint">${it.map(([k, t]) => `<a href="#/kine${k ? "/" + k : ""}" class="${k === act ? "active" : ""}">${t}</a>`).join("")}</nav>`;
  }
  function cabecera(act, kicker, titulo, sub) {
    return `<div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span><a href="#/kine">Mi librillo</a>${act ? `<span class="sep">›</span>${esc(titulo)}` : ""}</div>
      ${subnav(act)}
      <div class="kn-kicker">${esc(kicker)}</div>
      <h2 class="section-title">${esc(titulo)}</h2>
      <p class="section-sub">${esc(sub)}</p>`;
  }
  function formRegistro(tipo, obsAuto) {
    const b = S.borrador[tipo] || {};
    const R = REGISTROS[tipo];
    return `<section class="kn-card kn-noprint" id="knForm">
      <h3>Registrar esta sesión</h3>
      <p class="kn-dim">${esc(R.sub)} ${esc(QUE_REGISTRAR)}</p>
      <div class="kn-formgrid">
        <label>Fecha<input type="date" id="knF-fecha" data-kn-draft="${tipo}" data-f="fecha" value="${esc(b.fecha || hoy())}"></label>
        <label>Sesión realizada<input type="text" id="knF-sesion" data-kn-draft="${tipo}" data-f="sesion" value="${esc(b.sesion != null ? b.sesion : R.sesion)}"></label>
        <label>RPE /10<input type="number" id="knF-rpe" data-kn-draft="${tipo}" data-f="rpe" min="0" max="10" step="0.5" inputmode="decimal" value="${esc(b.rpe || "")}"></label>
        <label class="kn-wide">Carga / observación<textarea id="knF-obs" rows="2" data-kn-draft="${tipo}" data-f="obs" placeholder="Kilos, variantes y ajustes">${esc(b.obs != null ? b.obs : obsAuto)}</textarea></label>
      </div>
      <div class="kn-actions">
        <button class="btn primary" data-kn="guardar-registro" data-tipo="${tipo}">Guardar en mi registro</button>
        <a class="btn" href="#/kine/registro">Ver registro</a>
      </div>
      ${aviso ? `<p class="kn-ok" role="status">${esc(aviso)}</p>` : ""}
    </section>`;
  }

  /* ---------------- Vista: portada ---------------- */
  function vistaPortada() {
    const tarjeta = (h, n, t, d) => `<a class="kn-entry" href="${h}"><span class="kn-num">${n}</span><span><b>${t}</b><small>${d}</small></span></a>`;
    return `${cabecera("", "Cuaderno personal de entrenamiento", "Mi librillo de ejercicios", "Dos guías · Registro de sesiones")}
      <div class="kn-entries">
        ${tarjeta("#/kine/cardio", "01", "Cardio por intervalos", "Cuatro bloques tipo Tabata")}
        ${tarjeta("#/kine/superior", "02", "Trabajo con pesas · superior", "Zona media, pecho, hombros, espalda y brazos")}
        ${tarjeta("#/kine/inferior", "02", "Trabajo con pesas · inferior", "Zona media, piernas, cadera y técnica")}
      </div>
      <section class="kn-card">
        <h3>Tu referencia: alrededor de 8/10</h3>
        <p>0 = nada de esfuerzo · 10 = máximo esfuerzo percibido. El 8/10 corresponde a un trabajo exigente que todavía permite mantener el control del movimiento.</p>
      </section>
      <div class="prose kn-prose">
        <p>Elige la sesión acordada con tu kinesiólogo. Las dos guías son alternativas de entrenamiento: no es necesario realizarlas completas el mismo día.</p>
        <p>Comienza con movilidad y zona media. Usa la variante o los ajustes indicados en cada ejercicio. Registra lo realizado y la fecha.</p>
      </div>
      <label class="kn-name kn-noprint">Nombre<input type="text" data-kn-nombre value="${esc(S.nombre)}" autocomplete="name"></label>
      <div class="kn-actions kn-noprint">
        <a class="btn" href="#/kine/registro">Mi registro de sesiones</a>
        <a class="btn" href="#/kine/imprimir">Imprimir o guardar en PDF</a>
      </div>
      <p class="disclaimer-inline">Contenido transcrito del cuaderno entregado por tu kinesiólogo. La app añade el temporizador, los contadores y el registro; no modifica dosis ni ejercicios. Ante dudas, consulta a tu kinesiólogo. Los datos se guardan solo en este navegador.</p>`;
  }

  /* ---------------- Vista: cardio ---------------- */
  function htmlRunner() {
    const f = faseActual();
    const corriendo = run.estado === "corriendo", pausado = run.estado === "pausado";
    const b = CARDIO.bloques[run.bloque - 1];
    let fase = "Listo", nombre = "", desc = "", meta = "", sig = "", tiempo = mmss(TABATA.trabajo), cls = "";
    if (run.estado === "fin") {
      fase = "Sesión completa"; tiempo = "00:00"; cls = "fin";
      desc = CARDIO.cierre;
    } else if ((corriendo || pausado) && f) {
      tiempo = mmss(Math.ceil(restoCardio())); cls = f.tipo;
      const ex = (slot, bl) => ejCardio(bl, slot);
      if (f.tipo === "previa") {
        fase = "Prepárate"; nombre = ex("A", f.bloque)[0]; desc = ex("A", f.bloque)[1];
        meta = `Bloque ${f.bloque} de 4 · ${b.t}`;
      } else if (f.tipo === "trabajo") {
        fase = "Ejercicio"; nombre = ex(f.slot, f.bloque)[0]; desc = ex(f.slot, f.bloque)[1];
        meta = `Bloque ${f.bloque} de 4 · Intervalo ${f.intervalo} de 8 · ${f.slot}`;
      } else if (f.tipo === "pausa") {
        fase = "Pausa"; meta = `Bloque ${f.bloque} de 4 · Intervalo ${f.intervalo} de 8`;
        const n = run.seq[run.i + 1];
        if (n && n.tipo === "trabajo") sig = `Sigue: ${n.slot} · ${ex(n.slot, n.bloque)[0]}`;
        else if (n && n.tipo === "descanso") sig = "Sigue: descanso entre bloques";
        else sig = "Último intervalo de la sesión";
      } else {
        fase = "Descanso entre bloques"; meta = `Completado el bloque ${f.bloque} de 4`;
        sig = `Sigue: bloque ${f.bloque + 1} · ${CARDIO.bloques[f.bloque].t}`;
      }
      if (pausado) fase += " · en pausa";
    } else {
      nombre = `Bloque ${run.bloque} · ${b.t}`;
      desc = `A: ${ejCardio(run.bloque, "A")[0]} · B: ${ejCardio(run.bloque, "B")[0]}`;
      meta = "20 s de trabajo + 10 s de pausa · A/B x 4";
    }
    const puntos = (corriendo || pausado) && f && f.intervalo
      ? `<div class="kn-dots" aria-hidden="true">${Array.from({ length: 8 }, (_, k) => `<i class="${k + 1 < f.intervalo || (k + 1 === f.intervalo && f.tipo === "pausa") ? "on" : k + 1 === f.intervalo ? "now" : ""}"></i>`).join("")}</div>` : "";
    let botones;
    if (corriendo || pausado) {
      botones = `<button class="btn primary" data-kn="cardio-pausa">${pausado ? "Reanudar" : "Pausar"}</button>
        <button class="btn" data-kn="cardio-saltar">Saltar fase</button>
        ${f && f.tipo === "descanso" ? `<button class="btn" data-kn="cardio-mas">+30 s</button>` : ""}
        <button class="btn" data-kn="cardio-reiniciar">Terminar</button>`;
    } else if (run.estado === "fin") {
      botones = `<a class="btn primary" href="#/kine/cardio#knForm" data-kn="ir-form">Registrar la sesión</a><button class="btn" data-kn="cardio-reiniciar">Reiniciar</button>`;
    } else {
      botones = `<button class="btn primary" data-kn="cardio-iniciar" data-b="${run.bloque}">Iniciar desde el bloque ${run.bloque}</button>`;
    }
    return `<div class="kn-runner ${cls}" aria-live="polite">
      <div class="kn-phase">${esc(fase)}</div>
      <div class="kn-time" id="knTime">${tiempo}</div>
      ${puntos}
      ${nombre ? `<div class="kn-exname">${esc(nombre)}</div>` : ""}
      ${desc ? `<div class="kn-exdesc">${esc(desc)}</div>` : ""}
      <div class="kn-meta">${esc(meta)}</div>
      ${sig ? `<div class="kn-next">${esc(sig)}</div>` : ""}
      <div class="kn-actions kn-center">${botones}</div>
    </div>`;
  }
  function opcionCardio(b, slot, bloqueado) {
    const o = CARDIO.bloques[b - 1][slot], v = varianteCardio(b, slot);
    const radio = (k, et) => `<label class="kn-opt ${v === k ? "sel" : ""}">
        <input type="radio" name="c${b}${slot}" value="${k}" data-kn-var="c${b}${slot}" ${v === k ? "checked" : ""} ${bloqueado ? "disabled" : ""}>
        <span><b>${et}${esc(o[k][0])}</b><small>${esc(o[k][1])}</small></span></label>`;
    return `<fieldset class="kn-ab"><legend>${slot}</legend>${radio("p", "")}${radio("a", "O bien: ")}</fieldset>`;
  }
  function vistaCardio() {
    const enCurso = run.estado === "corriendo" || run.estado === "pausado";
    const prep = CARDIO.prep.map((p) => `<section class="kn-card ${S.progreso.hechos[p.id] ? "done" : ""}">
        <h3>${esc(p.t)}</h3><p>${esc(p.d)}</p>
        <div class="kn-actions kn-noprint">
          ${p.timers.map((s) => `<button class="btn" data-kn="aux" data-seg="${s}" data-et="${esc(p.timerLabel)}">${s >= 60 ? s / 60 + " min" : s + " s"}</button>`).join("")}
          <label class="kn-check"><input type="checkbox" data-kn-hecho="${p.id}" ${S.progreso.hechos[p.id] ? "checked" : ""}> Hecho</label>
        </div></section>`).join("");
    const bloques = CARDIO.bloques.map((b) => {
      const activo = enCurso && run.bloque === b.n;
      return `<section class="kn-card ${activo ? "active" : ""}">
        <div class="kn-blockhead"><h3>${String(b.n).padStart(2, "0")} · ${esc(b.t)}</h3>
          ${!enCurso ? `<button class="btn kn-noprint" data-kn="cardio-iniciar" data-b="${b.n}">Iniciar aquí</button>` : ""}</div>
        <div class="kn-dose">20 s de trabajo + 10 s de pausa · alterna A/B x 4</div>
        ${opcionCardio(b.n, "A", activo)}${opcionCardio(b.n, "B", activo)}
        <p class="kn-dim">Al completar el bloque: descansa 1-2 minutos.</p>
      </section>`;
    }).join("");
    const alts = [];
    CARDIO.bloques.forEach((b) => ["A", "B"].forEach((s) => { if (varianteCardio(b.n, s) === "a") alts.push(`B${b.n}${s} ${b[s].a[0].toLowerCase()}`); }));
    return `${cabecera("cardio", "Guía 01 · Cardio", "Cardio por intervalos", "Preparación + intervalos tipo Tabata adaptados a tu esfuerzo.")}
      <h3 class="kn-h">Antes de los bloques</h3>
      <div class="kn-grid2">${prep}</div>
      <h3 class="kn-h">3. Temporizador</h3>
      <div class="kn-stats"><div><b>20 s</b><span>Ejercicio</span></div><div><b>10 s</b><span>Pausa</span></div><div><b>8</b><span>Intervalos</span></div></div>
      <div id="knRunner">${htmlRunner()}</div>
      <div class="kn-settings kn-noprint">
        <label>Descanso entre bloques
          <select data-kn-set="descansoBloque">${[60, 90, 120].map((s) => `<option value="${s}" ${S.descansoBloque === s ? "selected" : ""}>${s} s</option>`).join("")}</select></label>
        <label class="kn-check"><input type="checkbox" data-kn-set="sonido" ${S.sonido ? "checked" : ""}> Sonido y vibración</label>
        <span class="kn-dim">La app añade ${PREVIA} s de cuenta previa antes de cada bloque.</span>
      </div>
      <div class="prose kn-prose">${CARDIO.notas.map((n) => `<p>${esc(n)}</p>`).join("")}</div>
      <h3 class="kn-h">Bloques</h3>
      <p class="section-sub">Elige una opción para A y otra para B. Mantén los mismos tiempos.</p>
      <div class="kn-grid2">${bloques}</div>
      <div class="prose kn-prose"><p>${esc(CARDIO.notaBloques12)}</p></div>
      <section class="kn-card">
        <h3>Cierre</h3><p>${esc(CARDIO.cierre)}</p>
        <div class="kn-actions kn-noprint">
          <button class="btn" data-kn="aux" data-seg="180" data-et="Marcha suave">3 min</button>
          <button class="btn" data-kn="aux" data-seg="300" data-et="Marcha suave">5 min</button>
        </div>
      </section>
      ${formRegistro("cardio", alts.length ? "Alternativas: " + alts.join("; ") : "")}`;
  }

  /* ---------------- Vista: pesas ---------------- */
  function tarjetaEjercicio(e) {
    const alt = usaAlt(e), hechas = seriesHechas(e.id), completo = hechas >= e.series;
    const series = Array.from({ length: e.series }, (_, k) =>
      `<button class="kn-set ${k < hechas ? "on" : ""}" data-kn="serie" data-ex="${e.id}" data-i="${k}" aria-pressed="${k < hechas}" title="Serie ${k + 1}">${k + 1}</button>`).join("");
    const variante = e.alt ? `<div class="kn-variant kn-noprint">
        <label class="kn-opt ${!alt ? "sel" : ""}"><input type="radio" name="v-${e.id}" value="p" data-kn-var="${e.id}" ${!alt ? "checked" : ""}><span><b>${esc(e.nombre)}</b></span></label>
        <label class="kn-opt ${alt ? "sel" : ""}"><input type="radio" name="v-${e.id}" value="a" data-kn-var="${e.id}" ${alt ? "checked" : ""}><span><b>O bien: ${esc(e.alt.nombre)}</b></span></label>
      </div>` : "";
    return `<section class="kn-card kn-ex ${completo ? "done" : ""}" id="ex-${e.id}">
      <div class="kn-exhead"><span class="kn-num">${e.num}</span><h3>${esc(e.nombre)}</h3></div>
      <div class="kn-dose">${esc(e.dosis)}</div>
      <p>${esc(e.d)}</p>
      <p class="kn-dim">Clave: ${esc(e.clave)}</p>
      ${e.alt ? `<div class="kn-alt"><b>O BIEN: ${esc(e.alt.nombre)}</b><p>${esc(e.alt.d)}</p></div>` : `<div class="kn-alt"><b>${AJ}</b><p>${esc(e.ajustes)}</p></div>`}
      <p class="kn-dim">Descanso de referencia: ${rango(e.descanso)}</p>
      ${variante}
      <div class="kn-track kn-noprint">
        <div class="kn-sets" role="group" aria-label="Series completadas">${series}<span class="kn-dim">${hechas}/${e.series} series</span></div>
        ${e.seg ? `<button class="btn" data-kn="cronometrar" data-ex="${e.id}" ${completo ? "disabled" : ""}>Cronometrar ${e.seg} s</button>` : ""}
        <label class="kn-load">Carga / ajuste<input type="text" data-kn-carga="${e.id}" value="${esc(S.cargas[e.id] || "")}" placeholder="p. ej. 8 kg"></label>
      </div>
    </section>`;
  }
  function resumenPesas(ses) {
    return ejercicios(ses).map((e) => {
      const p = [];
      if (e.alt && usaAlt(e)) p.push(e.alt.nombre.toLowerCase());
      if (S.cargas[e.id]) p.push(S.cargas[e.id]);
      const h = seriesHechas(e.id);
      if (h > 0 && h < e.series) p.push(h + "/" + e.series + " series");
      return p.length ? e.num + " " + p.join(", ") : "";
    }).filter(Boolean).join("; ");
  }
  function vistaPesas(ses) {
    const P = PESAS[ses], lista = ejercicios(ses);
    const total = lista.reduce((a, e) => a + e.series, 0);
    const hechas = lista.reduce((a, e) => a + Math.min(seriesHechas(e.id), e.series), 0);
    let k = 0;
    const grupos = P.grupos.map((g) => {
      const cards = g.ej.map(() => tarjetaEjercicio(lista[k++])).join("");
      const previo = g.previo ? `<section class="kn-card ${S.progreso.hechos[ses + "-previo"] ? "done" : ""}"><p>${esc(g.previo)}</p>
        <label class="kn-check kn-noprint"><input type="checkbox" data-kn-hecho="${ses}-previo" ${S.progreso.hechos[ses + "-previo"] ? "checked" : ""}> Hecho</label></section>` : "";
      return `<h3 class="kn-h">${esc(g.t)}</h3><p class="section-sub">${esc(g.sub)}</p>${previo}<div class="kn-list">${cards}</div>`;
    }).join("");
    return `${cabecera(ses, "Guía 02 · Pesas · " + P.titulo, P.titulo, "Elige tren superior o tren inferior según tu planificación.")}
      <details class="kn-card kn-details"><summary>Cómo usar esta guía</summary>
        ${PESAS.intro.map(([t, d]) => `<h4>${esc(t)}</h4><p>${esc(d)}</p>`).join("")}
        <p>${esc(PESAS.dolor)}</p>
      </details>
      <section class="kn-card ${S.progreso.hechos[ses + "-mov"] ? "done" : ""}">
        <h3>${esc(PESAS.intro[0][0])}</h3><p>${esc(PESAS.intro[0][1])}</p>
        <div class="kn-actions kn-noprint">
          <button class="btn" data-kn="aux" data-seg="300" data-et="Movilidad">5 min</button>
          <button class="btn" data-kn="aux" data-seg="420" data-et="Movilidad">7 min</button>
          <label class="kn-check"><input type="checkbox" data-kn-hecho="${ses}-mov" ${S.progreso.hechos[ses + "-mov"] ? "checked" : ""}> Hecho</label>
        </div>
      </section>
      <div class="kn-progress kn-noprint">
        <div class="kn-bar"><i style="width:${total ? Math.round((hechas / total) * 100) : 0}%"></i></div>
        <span>${hechas} de ${total} series</span>
        <label>Descanso al marcar una serie
          <select data-kn-set="descansoModo">
            <option value="min" ${S.descansoModo === "min" ? "selected" : ""}>mínimo del rango</option>
            <option value="max" ${S.descansoModo === "max" ? "selected" : ""}>máximo del rango</option>
            <option value="no" ${S.descansoModo === "no" ? "selected" : ""}>sin temporizador</option>
          </select></label>
        <button class="btn" data-kn="reiniciar-sesion" data-ses="${ses}">Reiniciar contadores</button>
      </div>
      ${grupos}
      ${P.cierre ? `<div class="prose kn-prose"><p>${esc(P.cierre)}</p></div>` : ""}
      <p class="disclaimer-inline">${esc(PESAS.dolor)}</p>
      ${formRegistro(ses, resumenPesas(ses))}`;
  }

  /* ---------------- Vista: registro editable ---------------- */
  function vistaRegistro() {
    const tabla = (tipo) => {
      const R = REGISTROS[tipo], filas = S.registros[tipo];
      const cuerpo = filas.length ? filas.map((r, i) => `<tr>
          <td data-l="Fecha / día"><input type="date" data-kn-reg="${tipo}" data-i="${i}" data-f="fecha" value="${esc(r.fecha)}"></td>
          <td data-l="Sesión realizada"><input type="text" data-kn-reg="${tipo}" data-i="${i}" data-f="sesion" value="${esc(r.sesion)}"></td>
          <td data-l="RPE /10"><input type="number" min="0" max="10" step="0.5" inputmode="decimal" data-kn-reg="${tipo}" data-i="${i}" data-f="rpe" value="${esc(r.rpe)}"></td>
          <td data-l="Carga / observación"><textarea rows="1" data-kn-reg="${tipo}" data-i="${i}" data-f="obs">${esc(r.obs)}</textarea></td>
          <td class="kn-del"><button class="kn-x" data-kn="borrar-fila" data-tipo="${tipo}" data-i="${i}" aria-label="Eliminar fila" title="Eliminar fila">×</button></td>
        </tr>`).join("") : `<tr><td colspan="5" class="kn-dim">Sin sesiones registradas.</td></tr>`;
      return `<section class="kn-card">
        <h3>${esc(R.t)}</h3><p class="kn-dim">${esc(R.sub)}</p>
        <div class="kn-tablewrap"><table class="kn-table">
          <thead><tr><th>Fecha / día</th><th>Sesión realizada</th><th>RPE /10</th><th>Carga / observación</th><th></th></tr></thead>
          <tbody>${cuerpo}</tbody></table></div>
        <div class="kn-actions">
          <button class="btn" data-kn="nueva-fila" data-tipo="${tipo}">Añadir fila</button>
          <a class="btn" href="#/kine/imprimir/${tipo}">Imprimir / PDF</a>
        </div>
      </section>`;
    };
    return `${cabecera("registro", "Registro de sesiones", "Mi registro", "Anota al terminar cada sesión. Los cambios se guardan automáticamente en este navegador.")}
      <label class="kn-name">Nombre<input type="text" data-kn-nombre value="${esc(S.nombre)}" autocomplete="name"></label>
      ${tabla("cardio")}${tabla("superior")}${tabla("inferior")}
      <section class="kn-card"><h3>¿Qué registrar?</h3><p>${esc(QUE_REGISTRAR)}</p></section>
      <div class="kn-actions">
        <a class="btn primary" href="#/kine/imprimir/registro">Imprimir o guardar el registro en PDF</a>
        <button class="btn" data-kn="exportar">Descargar respaldo (.json)</button>
      </div>`;
  }

  /* ---------------- Vista: versión imprimible ---------------- */
  function hojaRegistro(tipo) {
    const R = REGISTROS[tipo], filas = S.registros[tipo];
    const n = Math.max(FILAS_IMPRESAS, filas.length + 3);
    const cuerpo = Array.from({ length: n }, (_, i) => {
      const r = filas[i] || {};
      return `<tr><td>${esc(fechaLegible(r.fecha))}</td><td>${esc(r.sesion)}</td><td>${esc(r.rpe)}</td><td>${esc(r.obs)}</td></tr>`;
    }).join("");
    return `<article class="kn-sheet">
      <div class="kn-kicker">Registro de sesiones</div><h2>${esc(R.t)}</h2><p class="kn-dim">${esc(R.sub)}</p>
      <p><b>Anota al terminar cada sesión.</b></p>
      <table class="kn-ptable"><thead><tr><th>Fecha / día</th><th>Sesión realizada</th><th>RPE /10</th><th>Carga / observación</th></tr></thead><tbody>${cuerpo}</tbody></table>
      <div class="kn-box"><b>¿Qué registrar?</b><p>${esc(QUE_REGISTRAR)}</p></div>
    </article>`;
  }
  function hojaCardio() {
    const op = (b, s) => `<p><b>${s} &nbsp;${esc(b[s].p[0])}</b><br>${esc(b[s].p[1])}<br><span class="kn-alttext">O BIEN: ${esc(b[s].a[0])}: ${esc(b[s].a[1].charAt(0).toLowerCase() + b[s].a[1].slice(1))}</span></p>`;
    return `<article class="kn-sheet">
      <div class="kn-kicker">Guía 01 · Cardio</div><h2>Antes de los bloques</h2>
      ${CARDIO.prep.map((p) => `<div class="kn-box"><b>${esc(p.t)}</b><p>${esc(p.d)}</p></div>`).join("")}
      <h3>3. Configura tu temporizador</h3>
      <p><b>20 s</b> ejercicio · <b>10 s</b> pausa · <b>8</b> intervalos</p>
      ${CARDIO.notas.map((n) => `<p>${esc(n)}</p>`).join("")}
    </article>
    <article class="kn-sheet">
      <div class="kn-kicker">Guía 01 · Cardio</div><h2>Bloques 1 a 4</h2>
      <p class="kn-dim">Elige una opción para A y otra para B. Mantén los mismos tiempos.</p>
      ${CARDIO.bloques.map((b) => `<div class="kn-box"><b>${String(b.n).padStart(2, "0")} · ${esc(b.t)}</b>
        <div class="kn-dose">20 s de trabajo + 10 s de pausa · alterna A/B x 4</div>${op(b, "A")}${op(b, "B")}
        <p class="kn-dim">Al completar el bloque: descansa 1-2 minutos.</p></div>`).join("")}
      <p>${esc(CARDIO.notaBloques12)}</p><p>${esc(CARDIO.cierre)}</p>
    </article>`;
  }
  function hojaPesas(ses) {
    const P = PESAS[ses], lista = ejercicios(ses);
    let k = 0;
    return P.grupos.map((g) => `<article class="kn-sheet">
      <div class="kn-kicker">Guía 02 · ${esc(P.titulo)}</div><h2>${esc(g.t)}</h2><p class="kn-dim">${esc(g.sub)}</p>
      ${g.previo ? `<div class="kn-box"><p>${esc(g.previo)}</p></div>` : ""}
      ${g.ej.map(() => { const e = lista[k++]; return `<div class="kn-box">
        <b><span class="kn-num">${e.num}</span> ${esc(e.nombre)}</b>
        <div class="kn-dose">${esc(e.dosis)}</div><p>${esc(e.d)}</p><p class="kn-dim">Clave: ${esc(e.clave)}</p>
        ${e.alt ? `<p><span class="kn-alttext"><b>O BIEN: ${esc(e.alt.nombre)}</b></span><br>${esc(e.alt.d)}</p>` : `<p><span class="kn-alttext"><b>${AJ}</b></span><br>${esc(e.ajustes)}</p>`}
        <p class="kn-dim">Descanso de referencia: ${rango(e.descanso)}</p></div>`; }).join("")}
      ${g === P.grupos[P.grupos.length - 1] && P.cierre ? `<p>${esc(P.cierre)}</p>` : ""}
    </article>`).join("");
  }
  function hojaPortada() {
    return `<article class="kn-sheet">
      <div class="kn-kicker">Cuaderno personal de entrenamiento</div><h2>Mi librillo de ejercicios</h2>
      <p class="kn-dim">Dos guías · Tamaño carta · Registro de sesiones</p>
      <p><b>01 Cardio por intervalos.</b> Cuatro bloques tipo Tabata.<br><b>02 Trabajo con pesas.</b> Sesión superior o sesión inferior.</p>
      <div class="kn-box"><b>Tu referencia: alrededor de 8/10</b><p>0 = nada de esfuerzo · 10 = máximo esfuerzo percibido. El 8/10 corresponde a un trabajo exigente que todavía permite mantener el control del movimiento.</p></div>
      <p>Elige la sesión acordada con tu kinesiólogo. Las dos guías son alternativas de entrenamiento: no es necesario realizarlas completas el mismo día.</p>
      <p>Comienza con movilidad y zona media. Usa la variante o los ajustes indicados en cada ejercicio. Registra lo realizado y la fecha.</p>
      <p class="kn-nameline"><b>Nombre:</b> <span>${esc(S.nombre)}</span></p>
    </article>`;
  }
  function hojaUso() {
    return `<article class="kn-sheet"><div class="kn-kicker">Guía 02 · Pesas</div><h2>Cómo usar esta guía</h2>
      <p class="kn-dim">Elige tren superior o tren inferior según tu planificación.</p>
      ${PESAS.intro.map(([t, d]) => `<div class="kn-box"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("")}
      <p>${esc(PESAS.dolor)}</p></article>`;
  }
  const ALCANCES = {
    todo: ["Librillo completo", () => hojaPortada() + hojaCardio() + hojaRegistro("cardio") + hojaUso() + hojaPesas("superior") + hojaPesas("inferior") + hojaRegistro("superior") + hojaRegistro("inferior")],
    registro: ["Solo registros", () => hojaRegistro("cardio") + hojaRegistro("superior") + hojaRegistro("inferior")],
    cardio: ["Cardio", () => hojaCardio() + hojaRegistro("cardio")],
    superior: ["Pesas · superior", () => hojaUso() + hojaPesas("superior") + hojaRegistro("superior")],
    inferior: ["Pesas · inferior", () => hojaUso() + hojaPesas("inferior") + hojaRegistro("inferior")],
  };
  function vistaImprimir(alcance) {
    const a = ALCANCES[alcance] ? alcance : "todo";
    return `<div class="kn-noprint">${cabecera("imprimir", "Imprimir o guardar en PDF", "Versión imprimible", "Tamaño carta. Los registros guardados aparecen rellenos; las filas vacías quedan para completar a mano.")}
      <div class="kn-settings">
        <label>Contenido <select data-kn-alcance>${Object.keys(ALCANCES).map((k) => `<option value="${k}" ${k === a ? "selected" : ""}>${ALCANCES[k][0]}</option>`).join("")}</select></label>
        <button class="btn primary" data-kn="imprimir">Imprimir o guardar como PDF</button>
        <span class="kn-dim">En el diálogo de impresión elige “Guardar como PDF” como destino.</span>
      </div></div>
      <div class="kn-print">${ALCANCES[a][1]()}</div>`;
  }

  /* ---------------- Router interno ---------------- */
  function render(p) {
    partes = p || [];
    if (!cargado) { cargar(); cargado = true; }
    const v = partes[0] || "";
    if (v !== "cardio" && (run.estado === "corriendo" || run.estado === "pausado")) detenerCardio();
    let html;
    if (v === "") html = vistaPortada();
    else if (v === "cardio") html = vistaCardio();
    else if (v === "superior" || v === "inferior") html = vistaPesas(v);
    else if (v === "registro") html = vistaRegistro();
    else if (v === "imprimir") html = vistaImprimir(partes[1]);
    else html = vistaPortada();
    return `<div class="kn">${html}</div>`;
  }
  let cargado = false;

  /* ---------------- DOM ---------------- */
  function $(id) { return typeof document !== "undefined" ? document.getElementById(id) : null; }
  function setText(id, t) { const el = $(id); if (el) el.textContent = t; }
  function pintar() {
    const host = $("app");
    if (!host || !host.querySelector || !host.querySelector(".kn")) return;
    if (partes[0] === "cardio" && $("knRunner") && !pintar.todo) { $("knRunner").innerHTML = htmlRunner(); return; }
    pintar.todo = false;
    const y = root.scrollY;
    host.innerHTML = render(partes);
    if (root.scrollTo) root.scrollTo(0, y);
  }
  function repintar() { pintar.todo = true; pintar(); }

  function pintarBarra() {
    if (typeof document === "undefined" || !document.body) return;
    let bar = $("knBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "knBar"; bar.className = "kn-bar-fixed";
      document.body.appendChild(bar);
      bar.addEventListener("click", (ev) => {
        const b = ev.target.closest ? ev.target.closest("[data-kn]") : null;
        if (!b) return;
        if (b.dataset.kn === "aux-mas") { aux.fin += 15000; aux.ultimoSeg = -1; }
        if (b.dataset.kn === "aux-omitir") detenerAux();
      });
    }
    if (!aux.activo) { bar.hidden = true; bar.innerHTML = ""; return; }
    bar.hidden = false;
    bar.className = "kn-bar-fixed " + aux.tipo;
    bar.innerHTML = `<div><small>${esc(aux.etiqueta)}</small><b id="knBarTime">${mmss(Math.ceil((aux.fin - Date.now()) / 1000))}</b></div>
      <div class="kn-actions"><button class="btn" data-kn="aux-mas">+15 s</button><button class="btn" data-kn="aux-omitir">Omitir</button></div>`;
  }

  function buscarEj(id) {
    const ses = id.split("-")[0];
    return PESAS[ses] ? ejercicios(ses).find((e) => e.id === id) : null;
  }
  function marcarSerie(e, n) {
    const antes = seriesHechas(e.id);
    S.progreso.series[e.id] = n; guardar();
    if (n > antes && S.descansoModo !== "no") {
      const seg = e.descanso[S.descansoModo === "max" ? 1 : 0];
      iniciarAux(`Descanso · ${e.num} ${usaAlt(e) ? e.alt.nombre : e.nombre} (${n}/${e.series})`, seg, "descanso");
    }
    repintar();
  }

  function onClick(ev) {
    const b = ev.target.closest ? ev.target.closest("[data-kn]") : null;
    if (!b || !b.closest(".kn")) return;
    const d = b.dataset;
    switch (d.kn) {
      case "cardio-iniciar": iniciarCardio(+d.b); repintar(); $("knRunner") && $("knRunner").scrollIntoView({ behavior: "smooth", block: "center" }); break;
      case "cardio-pausa": pausarCardio(); break;
      case "cardio-saltar": saltarFase(); break;
      case "cardio-mas": if (run.estado === "pausado") run.resto += 30000; else run.fin += 30000; run.ultimoSeg = -1; pintar(); break;
      case "cardio-reiniciar": reiniciarCardio(); repintar(); break;
      case "ir-form": ev.preventDefault(); $("knForm") && $("knForm").scrollIntoView({ behavior: "smooth" }); break;
      case "aux": iniciarAux(d.et, +d.seg, "descanso"); break;
      case "serie": {
        const e = buscarEj(d.ex); if (!e) break;
        const i = +d.i, h = seriesHechas(e.id);
        marcarSerie(e, i + 1 === h ? i : i + 1);
        break;
      }
      case "cronometrar": {
        const e = buscarEj(d.ex); if (!e) break;
        const nombre = usaAlt(e) ? e.alt.nombre : e.nombre;
        iniciarAux(`Prepárate · ${nombre}`, PREVIA, "previa", () =>
          iniciarAux(`${nombre} · serie ${seriesHechas(e.id) + 1}/${e.series}`, e.seg, "trabajo", () => marcarSerie(e, Math.min(e.series, seriesHechas(e.id) + 1))));
        break;
      }
      case "reiniciar-sesion":
        ejercicios(d.ses).forEach((e) => { delete S.progreso.series[e.id]; });
        guardar(); detenerAux(); repintar(); break;
      case "guardar-registro": guardarRegistro(d.tipo); break;
      case "nueva-fila": S.registros[d.tipo].push({ fecha: hoy(), sesion: REGISTROS[d.tipo].sesion, rpe: "", obs: "" }); guardar(); repintar(); break;
      case "borrar-fila":
        if (!root.confirm || root.confirm("¿Eliminar esta fila del registro?")) { S.registros[d.tipo].splice(+d.i, 1); guardar(); repintar(); }
        break;
      case "imprimir": {
        const t = document.title;
        document.title = "Mi librillo de ejercicios" + (S.nombre ? " - " + S.nombre : "");
        if (root.addEventListener) root.addEventListener("afterprint", () => { document.title = t; }, { once: true });
        root.print(); break;
      }
      case "exportar": exportar(); break;
    }
  }
  function guardarRegistro(tipo) {
    const v = (id) => ($(id) ? $(id).value.trim() : "");
    const rpeTxt = v("knF-rpe").replace(",", ".");
    if (rpeTxt !== "" && !(Number(rpeTxt) >= 0 && Number(rpeTxt) <= 10)) { aviso = "El RPE debe estar entre 0 y 10."; repintar(); return; }
    S.registros[tipo].push({ fecha: v("knF-fecha") || hoy(), sesion: v("knF-sesion") || REGISTROS[tipo].sesion, rpe: rpeTxt, obs: v("knF-obs") });
    delete S.borrador[tipo];
    guardar();
    aviso = "Sesión guardada en tu registro.";
    repintar();
    aviso = "";
  }
  function exportar() {
    try {
      const blob = new Blob([JSON.stringify({ nombre: S.nombre, registros: S.registros }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "mi-librillo-registro.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { /* sin soporte de descarga */ }
  }
  function onInput(ev) {
    const t = ev.target, d = t.dataset || {};
    if (!t.closest || !t.closest(".kn")) return;
    if ("knNombre" in d) { S.nombre = t.value; guardar(); }
    else if (d.knCarga) { if (t.value.trim()) S.cargas[d.knCarga] = t.value.trim(); else delete S.cargas[d.knCarga]; guardar(); }
    else if (d.knReg) { const r = S.registros[d.knReg][+d.i]; if (r) { r[d.f] = t.value; guardar(); } }
    else if (d.knDraft) { (S.borrador[d.knDraft] = S.borrador[d.knDraft] || {})[d.f] = t.value; guardar(); }
  }
  function onChange(ev) {
    const t = ev.target, d = t.dataset || {};
    if (!t.closest || !t.closest(".kn")) return;
    if (d.knVar) { S.variantes[d.knVar] = t.value; guardar(); repintar(); }
    else if (d.knHecho) { S.progreso.hechos[d.knHecho] = t.checked; guardar(); repintar(); }
    else if (d.knSet === "sonido") { S.sonido = t.checked; guardar(); }
    else if (d.knSet === "descansoBloque") { S.descansoBloque = +t.value; guardar(); }
    else if (d.knSet === "descansoModo") { S.descansoModo = t.value; guardar(); }
    else if ("knAlcance" in d) { root.location.hash = "#/kine/imprimir/" + t.value; }
  }

  let enlazado = false;
  function mount() {
    if (typeof document === "undefined") return;
    if (!enlazado) {
      enlazado = true;
      document.addEventListener("click", onClick);
      document.addEventListener("input", onInput);
      document.addEventListener("change", onChange);
    }
    pintarBarra();
  }
  /** Al salir de #/kine: detiene temporizadores y libera la pantalla. */
  function unmount() {
    detenerCardio();
    aux.activo = false; aux.alTerminar = null;
    if (tick) { clearInterval(tick); tick = null; }
    pantallaActiva(false);
    pintarBarra();
  }

  const api = { render, mount, unmount, useStorage, memoria, secuenciaCardio, ejercicios,
    CARDIO, PESAS, REGISTROS, TABATA, estado: () => S };
  root.KineUI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
