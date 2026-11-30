/* ============================================================
   HEALTHYHEAD — Coach (DEMO)
   Cuenta repeticiones con la cámara mediante un algoritmo de
   movimiento, sin modelos ni servidores: todo ocurre en el
   dispositivo y el video no se envía ni se guarda.

   Método: cada fotograma se reduce a 48×64 px en gris y se
   resume en un perfil de brillo por filas. El desplazamiento
   vertical entre perfiles consecutivos se integra en una señal
   de posición; cada ciclo bajada-subida con amplitud suficiente
   cuenta una repetición.

   Límite: mide movimiento vertical, no reconoce la postura ni
   evalúa la técnica.
   ============================================================ */
(function (root) {
  "use strict";

  const AW = 48, AH = 64, FPS = 15, MAXS = 6;

  /* ---------------- Algoritmo (puro, comprobable) ---------------- */
  /** Brillo medio por fila en la franja central del fotograma (RGBA o gris). */
  function perfil(data, w, h, canales) {
    const c = canales || 4, x0 = Math.floor(w * 0.15), x1 = Math.ceil(w * 0.85), out = new Float32Array(h);
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * c;
        s += c === 1 ? data[i] : data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      }
      out[y] = s / (x1 - x0);
    }
    return out;
  }
  /** Desplazamiento vertical (en filas, con fracción) que mejor alinea el perfil `b` con `a`. Positivo = hacia abajo. */
  function desplazamiento(a, b, max) {
    const n = a.length, m = max || MAXS, err = [];
    let mejor = 0, emin = Infinity;
    for (let s = -m; s <= m; s++) {
      let e = 0, k = 0;
      for (let i = m; i < n - m; i++) { e += Math.abs(b[i + s] - a[i]); k++; }
      e /= k; err.push(e);
      if (e < emin) { emin = e; mejor = s; }
    }
    const e0 = err[m];                                     // error sin desplazar
    if (e0 - emin < 0.35) return 0;                        // cambio insuficiente: se trata como quieto
    const i = mejor + m;
    if (i > 0 && i < err.length - 1) {                     // ajuste parabólico sub-fila
      const d = err[i - 1] - 2 * err[i] + err[i + 1];
      if (d > 1e-6) return mejor + 0.5 * (err[i - 1] - err[i + 1]) / d;
    }
    return mejor;
  }
  /** Detector de ciclos sobre la señal de posición. Cuenta la repetición cuando, tras bajar, el movimiento vuelve a subir. */
  function crearContador(opts) {
    const o = Object.assign({ minAmp: 2.2, minSeg: 0.55 }, opts || {});
    let pos = 0, suave = 0, dir = 0, ext = 0, alto = 0, reps = 0, tUlt = -1e9, tPrev = null;
    const amps = [], tempos = [];
    function umbral() {
      if (amps.length < 2) return o.minAmp;
      const m = amps.slice(-5).sort((a, b) => a - b)[Math.floor(Math.min(5, amps.length) / 2)];
      return Math.max(o.minAmp, 0.4 * m);
    }
    return {
      /** dy: desplazamiento del fotograma; t: segundos. Devuelve true si se acaba de contar una repetición. */
      push(dy, t) {
        pos = pos * 0.995 + dy;
        suave += 0.45 * (pos - suave);
        let contada = false;
        const u = umbral();
        if (dir >= 0) {                                    // subiendo o al inicio: se sigue el punto alto (y mínima)
          if (suave < ext) ext = suave;
          if (suave - ext > u) { alto = ext; dir = -1; ext = suave; }      // empezó a bajar: `ext` fue el punto alto
        } else {                                           // bajando: se sigue el punto bajo (y máxima)
          if (suave > ext) ext = suave;
          if (ext - suave > u) {                           // empezó a subir: `ext` fue el punto bajo → repetición
            if (ext - alto > u && t - tUlt >= o.minSeg) {
              reps++; contada = true;
              amps.push(ext - alto);
              if (tPrev !== null) tempos.push(t - tPrev);
              tPrev = t; tUlt = t;
            }
            dir = 1; ext = suave;
          }
        }
        return contada;
      },
      get reps() { return reps; },
      get posicion() { return suave; },
      get umbral() { return umbral(); },
      get fase() { return dir < 0 ? "bajando" : dir > 0 ? "subiendo" : "quieto"; },
      get ultimoTempo() { return tempos.length ? tempos[tempos.length - 1] : null; },
      get ultimaAmplitud() { return amps.length ? amps[amps.length - 1] : null; },
      get amplitudInicial() { return amps.length >= 2 ? (amps[0] + amps[1]) / 2 : null; },
      ajustar(n) { reps = Math.max(0, reps + n); },
    };
  }
  /** Mensaje del coach a partir de lo medido (ritmo, recorrido y repeticiones restantes). */
  function consejo(c, objetivo) {
    const quedan = objetivo - c.reps;
    if (c.reps === 0) return "Cuando quieras: baja y sube con control.";
    if (quedan <= 0) return "Serie completa.";
    if (c.ultimoTempo !== null && c.ultimoTempo < 1.1) return "Más lento: controla la bajada.";
    if (c.amplitudInicial && c.ultimaAmplitud && c.ultimaAmplitud < 0.6 * c.amplitudInicial) return "Recorrido más corto que al inicio.";
    if (quedan <= 2) return quedan === 1 ? "Queda 1." : "Quedan 2.";
    return "Buen ritmo. Sigue.";
  }

  /* ---------------- Estado y cámara ---------------- */
  const EJ = [
    ["Sentadilla", "Teléfono fijo a la altura de la cadera, de frente o de lado, con el cuerpo entero en el cuadro."],
    ["Flexiones de brazos", "Teléfono fijo en el suelo, de lado, con tronco y brazos en el cuadro."],
    ["Curl de bíceps", "Teléfono fijo de frente; acerca el cuadro al tronco y los brazos."],
    ["Press de hombros", "Teléfono fijo de frente, con brazos y cabeza en el cuadro."],
    ["Otro movimiento vertical", "Teléfono fijo; el movimiento debe subir y bajar dentro del cuadro."],
  ];
  const KEY = "hh-coach-v1";
  let S = { ej: 0, reps: 10, series: 3, descanso: 60, voz: false, sens: 2, cara: "user" };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* noop */ }
  const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* noop */ } };
  const SENS = [3.4, 2.8, 2.2, 1.7, 1.3];

  const L = { estado: "config", serie: 1, cont: null, stream: null, timer: null, prev: null, t0: 0, fin: 0, seg: -1, error: "", totales: [] };
  const $ = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const avisar = (t) => { if (root.RutinaUI) root.RutinaUI.avisar(t); };
  function decir(txt) {
    if (!S.voz) return;
    try { const u = new root.SpeechSynthesisUtterance(String(txt)); u.lang = "es-ES"; u.rate = 1.1; root.speechSynthesis.cancel(); root.speechSynthesis.speak(u); } catch (e) { /* noop */ }
  }

  async function abrirCamara() {
    L.error = "";
    try {
      if (!root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia) throw new Error("sin-soporte");
      cerrarCamara();
      L.stream = await root.navigator.mediaDevices.getUserMedia({ video: { facingMode: S.cara, width: { ideal: 480 }, height: { ideal: 640 } }, audio: false });
      L.estado = "lista";
    } catch (e) {
      L.estado = "config";
      L.error = e && e.message === "sin-soporte" ? "Este navegador no permite usar la cámara aquí. Se necesita una conexión segura (https)."
        : e && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "Permiso de cámara denegado. Actívalo en los ajustes del navegador para este sitio."
        : e && e.name === "NotFoundError" ? "No se encontró ninguna cámara en este dispositivo."
        : "No se pudo abrir la cámara.";
    }
    pintar();
  }
  function cerrarCamara() {
    if (L.stream) { L.stream.getTracks().forEach((t) => t.stop()); L.stream = null; }
    if (L.timer) { clearInterval(L.timer); L.timer = null; }
  }
  function conectarVideo() {
    const v = $("coVideo");
    if (v && L.stream && v.srcObject !== L.stream) { v.srcObject = L.stream; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }
  function bucle() {
    if (L.timer) clearInterval(L.timer);
    const cv = document.createElement("canvas"); cv.width = AW; cv.height = AH;
    const g = cv.getContext("2d", { willReadFrequently: true });
    L.prev = null;
    L.timer = setInterval(() => {
      const v = $("coVideo");
      const ahora = Date.now();
      if (L.estado === "previa" || L.estado === "descanso") {
        const s = Math.max(0, Math.ceil((L.fin - ahora) / 1000));
        if (s !== L.seg) { L.seg = s; if (s >= 1 && s <= 3) avisar("por-empezar"); const n = $("coNum"); if (n) n.textContent = s; }
        if (ahora >= L.fin) empezarSerie();
        return;
      }
      if (L.estado !== "contando" || !v || v.readyState < 2) return;
      g.drawImage(v, 0, 0, AW, AH);
      const p = perfil(g.getImageData(0, 0, AW, AH).data, AW, AH, 4);
      if (L.prev) {
        const dy = desplazamiento(L.prev, p, MAXS);
        if (L.cont.push(dy, (ahora - L.t0) / 1000)) alContar();
        const bar = $("coBar");
        if (bar) bar.style.transform = `translateY(${Math.max(-46, Math.min(46, L.cont.posicion * 4)).toFixed(1)}px)`;
      }
      L.prev = p;
    }, 1000 / FPS);
  }
  function alContar() {
    const c = L.cont;
    avisar("rep"); decir(c.reps);
    const n = $("coNum"); if (n) { n.textContent = c.reps; n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop"); }
    const m = $("coMsg"); if (m) m.textContent = consejo(c, S.reps);
    const t = $("coTempo"); if (t) t.textContent = c.ultimoTempo ? c.ultimoTempo.toFixed(1) + " s por repetición" : "";
    if (c.reps >= S.reps) finSerie();
  }
  function comenzar() {
    if (root.RutinaUI) root.RutinaUI.desbloquear();
    L.serie = 1; L.totales = [];
    L.estado = "previa"; L.fin = Date.now() + 5000; L.seg = -1;
    pintar(); bucle();
  }
  function empezarSerie() {
    L.cont = crearContador({ minAmp: SENS[S.sens] });
    L.prev = null; L.t0 = Date.now(); L.estado = "contando";
    avisar("trabajo"); decir("Empieza");
    pintar();
  }
  function finSerie() {
    L.totales.push(L.cont.reps);
    if (L.serie >= S.series) { L.estado = "fin"; avisar("fin"); decir("Sesión completa"); cerrarCamara(); pintar(); return; }
    L.serie++;
    if (S.descanso > 0) { L.estado = "descanso"; L.fin = Date.now() + S.descanso * 1000; L.seg = -1; avisar("descanso"); decir("Descanso"); pintar(); }
    else empezarSerie();
  }

  /* ---------------- Vista ---------------- */
  function campo(k, et, paso, min, max, unidad) {
    return `<div class="rt-step"><span class="rt-lab">${et}</span>
      <div class="rt-stepper"><button type="button" data-co="paso" data-k="${k}" data-d="${-paso}" data-min="${min}" data-max="${max}" aria-label="Menos ${et.toLowerCase()}">−</button>
      <input type="number" inputmode="numeric" data-co-campo="${k}" data-min="${min}" data-max="${max}" value="${S[k]}" aria-label="${et}">
      <button type="button" data-co="paso" data-k="${k}" data-d="${paso}" data-min="${min}" data-max="${max}" aria-label="Más ${et.toLowerCase()}">+</button></div>
      <span class="rt-unit">${unidad}</span></div>`;
  }
  function cuerpo() {
    const ej = EJ[S.ej] || EJ[0];
    if (L.estado === "fin") {
      return `<div class="co-fin"><span class="rt-fase">Sesión completa</span>
        <span class="co-total">${L.totales.reduce((a, b) => a + b, 0)}</span>
        <span class="rt-dim">repeticiones de ${esc(ej[0].toLowerCase())} · series: ${L.totales.join(" + ")}</span>
        <div class="co-ctl"><button type="button" class="rt-start" data-co="camara">Otra sesión</button></div></div>`;
    }
    if (L.estado === "config") {
      return `${L.error ? `<p class="co-error" role="alert">${esc(L.error)}</p>` : ""}
        <label class="co-sel"><span class="rt-lab">Ejercicio</span>
          <select data-co-campo="ej">${EJ.map((e, i) => `<option value="${i}" ${i === S.ej ? "selected" : ""}>${e[0]}</option>`).join("")}</select></label>
        <p class="rt-dim" id="coTip">${esc(ej[1])}</p>
        <div class="rt-steps">
          ${campo("reps", "Repeticiones", 1, 1, 100, "por serie")}
          ${campo("series", "Series", 1, 1, 20, "veces")}
          ${campo("descanso", "Descanso", 5, 0, 600, "segundos")}
        </div>
        <div class="rt-go"><span class="rt-total">La cámara se usa solo en este dispositivo; el video no se envía ni se guarda.</span>
          <button type="button" class="rt-start" data-co="camara">Activar cámara</button></div>
        <details class="rt-opts"><summary>Opciones</summary>
          <label><input type="checkbox" data-co-campo="voz" ${S.voz ? "checked" : ""}> Contar en voz alta</label>
          <label class="co-range"><span>Sensibilidad</span><input type="range" min="0" max="4" step="1" value="${S.sens}" data-co-campo="sens" data-noswipe></label>
          <p class="rt-dim">Más sensibilidad cuenta movimientos más cortos; menos sensibilidad evita contar movimientos pequeños.</p>
          <p class="rt-dim">Los sonidos y la vibración se ajustan en <a href="#/rutina">Rutina</a>.</p>
        </details>`;
    }
    const c = L.cont, contando = L.estado === "contando";
    const num = contando ? c.reps : Math.max(0, Math.ceil((L.fin - Date.now()) / 1000));
    const fase = L.estado === "lista" ? "Colócate en el cuadro" : L.estado === "previa" ? "Prepárate" : L.estado === "descanso" ? "Descanso" : ej[0];
    return `<div class="co-stage co-${L.estado}" data-noswipe>
        <video id="coVideo" class="${S.cara === "user" ? "espejo" : ""}" playsinline muted autoplay></video>
        <div class="co-hud">
          <span class="co-fase">${esc(fase)}</span>
          ${L.estado === "lista" ? "" : `<span class="co-num" id="coNum">${num}</span>`}
          ${contando ? `<span class="co-meta">de ${S.reps} · serie ${L.serie} de ${S.series}</span>` : L.estado === "descanso" ? `<span class="co-meta">sigue la serie ${L.serie} de ${S.series}</span>` : ""}
        </div>
        ${contando ? `<div class="co-meter" aria-hidden="true"><i id="coBar"></i></div>` : ""}
      </div>
      <p class="co-msg" id="coMsg" aria-live="polite">${L.estado === "lista" ? esc(ej[1]) : contando ? consejo(c, S.reps) : L.estado === "previa" ? "La cuenta empieza al terminar la cuenta atrás. Mantén el teléfono fijo." : "Respira. La siguiente serie empieza sola."}</p>
      <p class="rt-dim" id="coTempo"></p>
      <div class="co-ctl">
        ${L.estado === "lista" ? `<button type="button" class="rt-start" data-co="comenzar">Empezar</button>` : ""}
        ${contando ? `<button type="button" class="co-b" data-co="menos" aria-label="Restar una repetición">−1</button>
          <button type="button" class="co-b" data-co="mas" aria-label="Sumar una repetición">+1</button>
          <button type="button" class="co-b" data-co="fin-serie">Terminar serie</button>` : ""}
        ${L.estado === "descanso" ? `<button type="button" class="co-b" data-co="saltar">Saltar descanso</button>` : ""}
        <button type="button" class="co-b" data-co="girar">Cambiar cámara</button>
        <button type="button" class="co-b" data-co="salir">Salir</button>
      </div>`;
  }
  function render() {
    return `<div class="rt co">
      <div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span>Coach</div>
      <h2 class="section-title">Coach <span class="co-demo">DEMO</span></h2>
      <p class="section-sub">Cuenta tus repeticiones con la cámara y marca los descansos entre series.</p>
      <div id="coBody">${cuerpo()}</div>
      <p class="rt-dim co-limit">Versión de demostración: el algoritmo detecta movimiento vertical. No reconoce la postura ni corrige la técnica, y puede fallar con poca luz, con el teléfono en movimiento o con otras personas en el cuadro. Usa −1 y +1 para corregir la cuenta.</p>
    </div>`;
  }
  function pintar() {
    const b = $("coBody");
    if (!b) return;
    b.innerHTML = cuerpo();
    conectarVideo();
  }

  function onClick(ev) {
    const b = ev.target.closest ? ev.target.closest("[data-co]") : null;
    if (!b || !b.closest(".co")) return;
    const d = b.dataset;
    switch (d.co) {
      case "paso": {
        S[d.k] = Math.max(+d.min, Math.min(+d.max, (+S[d.k] || 0) + +d.d)); guardar();
        const i = b.parentNode.querySelector("input"); if (i) i.value = S[d.k]; break;
      }
      case "camara": if (root.RutinaUI) root.RutinaUI.desbloquear(); abrirCamara(); break;
      case "comenzar": comenzar(); break;
      case "mas": L.cont.ajustar(1); alContar(); break;
      case "menos": L.cont.ajustar(-1); pintar(); break;
      case "fin-serie": finSerie(); break;
      case "saltar": empezarSerie(); break;
      case "girar": S.cara = S.cara === "user" ? "environment" : "user"; guardar(); { const e = L.estado; abrirCamara().then(() => { if (L.stream && e !== "config") { L.estado = e; pintar(); } }); } break;
      case "salir": unmount(); L.estado = "config"; pintar(); break;
    }
  }
  function onChange(ev) {
    const t = ev.target, d = t.dataset || {};
    if (!d.coCampo || !t.closest(".co")) return;
    if (d.coCampo === "voz") S.voz = t.checked;
    else if (d.coCampo === "ej") { S.ej = +t.value; const tip = $("coTip"); if (tip) tip.textContent = EJ[S.ej][1]; }
    else if (d.coCampo === "sens") S.sens = Math.max(0, Math.min(4, +t.value));
    else { const n = Math.round(+t.value); S[d.coCampo] = Math.max(+d.min, Math.min(+d.max, isFinite(n) ? n : +d.min)); t.value = S[d.coCampo]; }
    guardar();
  }
  let enlazado = false;
  function mount() {
    if (typeof document === "undefined") return;
    if (!enlazado) { enlazado = true; document.addEventListener("click", onClick); document.addEventListener("change", onChange); }
    conectarVideo();
  }
  /** Al salir de la vista: apaga la cámara y detiene el análisis. */
  function unmount() { cerrarCamara(); if (L.estado !== "fin") L.estado = "config"; L.error = ""; }

  const api = { render, mount, unmount, perfil, desplazamiento, crearContador, consejo, AW, AH };
  root.CoachUI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
