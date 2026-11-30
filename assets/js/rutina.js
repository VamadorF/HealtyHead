/* ============================================================
   HEALTHYHEAD — Rutina: cronómetro de trabajo y descanso
   Cuenta los segundos de cada fase y avisa con sonido:
   a punto de empezar, inicio de trabajo, a punto de acabar,
   inicio de descanso y fin de la rutina.
   ============================================================ */
(function (root) {
  "use strict";

  const KEY = "hh-rutina-v1";
  const LIM = { trabajo: [5, 3600], descanso: [0, 1800], rondas: [1, 99], previa: [0, 60] };
  const PASO = { trabajo: 5, descanso: 5, rondas: 1, previa: 5 };
  const BASE = { nombre: "Rutina", modo: "tiempo", trabajo: 30, descanso: 15, rondas: 8, previa: 5 };
  const PRESETS = [
    { nombre: "Tabata", modo: "tiempo", trabajo: 20, descanso: 10, rondas: 8, previa: 5, nota: "20 s / 10 s × 8" },
    { nombre: "Intervalos", modo: "tiempo", trabajo: 30, descanso: 30, rondas: 10, previa: 5, nota: "30 s / 30 s × 10" },
    { nombre: "Plancha", modo: "tiempo", trabajo: 30, descanso: 45, rondas: 3, previa: 5, nota: "30 s / 45 s × 3" },
    { nombre: "Fuerza por series", modo: "series", trabajo: 30, descanso: 90, rondas: 3, previa: 5, nota: "3 series · 90 s de descanso" },
  ];

  /* ---------------- Lógica pura ---------------- */
  function limpiar(c) {
    const o = Object.assign({}, BASE, c || {});
    o.modo = o.modo === "series" ? "series" : "tiempo";
    Object.keys(LIM).forEach((k) => {
      const n = Math.round(Number(o[k]));
      o[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], isFinite(n) ? n : BASE[k]));
    });
    o.nombre = String(o.nombre || "Rutina").slice(0, 40);
    return o;
  }
  /** Fases en orden. En modo "series" el trabajo no tiene duración: termina cuando la persona lo indica. */
  function secuencia(c) {
    c = limpiar(c);
    const seq = [];
    if (c.previa > 0) seq.push({ tipo: "previa", dur: c.previa, ronda: 1 });
    for (let r = 1; r <= c.rondas; r++) {
      seq.push({ tipo: "trabajo", dur: c.modo === "series" ? null : c.trabajo, ronda: r });
      if (r < c.rondas && c.descanso > 0) seq.push({ tipo: "descanso", dur: c.descanso, ronda: r });
    }
    return seq;
  }
  /** Duración total en segundos; null si el trabajo es por series (no se conoce de antemano). */
  function duracionTotal(c) {
    c = limpiar(c);
    if (c.modo === "series") return null;
    return secuencia(c).reduce((a, f) => a + f.dur, 0);
  }
  /** Aviso sonoro que corresponde a una fase cuando quedan `s` segundos (s = dur al entrar en la fase). */
  function aviso(fase, s) {
    if (!fase || fase.dur == null) return s === "inicio" ? "trabajo" : null;
    if (s === fase.dur) return fase.tipo === "previa" ? null : fase.tipo;     // inicio de trabajo / de descanso
    if (s >= 1 && s <= 3) return fase.tipo === "trabajo" ? "por-acabar" : "por-empezar";
    if (s === 10 && fase.dur >= 30 && fase.tipo === "descanso") return "quedan-10";
    return null;
  }
  function mmss(seg) {
    const s = Math.max(0, Math.round(seg));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  /* ---------------- Estado guardado ---------------- */
  function memoria() { const d = {}; return { getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); } }; }
  let storage = memoria();
  try { if (typeof localStorage !== "undefined" && localStorage) storage = localStorage; } catch (e) { /* modo privado */ }
  let S = { cfg: limpiar(PRESETS[0]), mias: [], sonido: true, voz: false, vibrar: true };
  function cargar() {
    try {
      const p = JSON.parse(storage.getItem(KEY) || "null");
      if (p && typeof p === "object") {
        S.cfg = limpiar(p.cfg);
        S.mias = Array.isArray(p.mias) ? p.mias.slice(0, 8).map(limpiar) : [];
        S.sonido = p.sonido !== false; S.voz = !!p.voz; S.vibrar = p.vibrar !== false;
      }
    } catch (e) { /* dato corrupto */ }
  }
  function guardar() { try { storage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* cuota */ } }
  function useStorage(s) { storage = s; S = { cfg: limpiar(PRESETS[0]), mias: [], sonido: true, voz: false, vibrar: true }; cargar(); }
  cargar();

  /* ---------------- Sonido, voz y vibración ---------------- */
  let ctx = null;
  function audio() {
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = ctx || new AC();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tono(freq, en, dur, vol, tipo) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + en;
    o.type = tipo || "sine"; o.frequency.value = freq; o.connect(g); g.connect(a.destination);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.03);
  }
  const SONIDOS = {
    "por-empezar": () => tono(520, 0, 0.11, 0.28, "square"),                                   // 3-2-1 antes de trabajar
    "por-acabar": () => tono(880, 0, 0.11, 0.28, "square"),                                    // 3-2-1 antes de descansar o terminar
    "quedan-10": () => { tono(440, 0, 0.09, 0.2); tono(440, 0.16, 0.09, 0.2); },
    trabajo: () => { tono(660, 0, 0.13, 0.32); tono(990, 0.15, 0.42, 0.34); },                 // ascendente: empieza el trabajo
    descanso: () => { tono(660, 0, 0.16, 0.32); tono(415, 0.18, 0.5, 0.34); },                 // descendente: toca descanso
    rep: () => tono(740, 0, 0.07, 0.22, "triangle"),
    cambio: () => { tono(587, 0, 0.11, 0.3); tono(587, 0.17, 0.11, 0.3); tono(880, 0.34, 0.34, 0.32); },   // cambio de brazo o de lado (Coach)                                            // una repetición contada (Coach)
    fin: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, i * 0.16, i === 3 ? 0.7 : 0.18, 0.34)),
  };
  const VOZ = { trabajo: "Trabajo", descanso: "Descanso", fin: "Rutina completa" };
  const VIBRA = { cambio: [80, 60, 80, 60, 200], trabajo: [220], descanso: [90, 70, 90], fin: [200, 90, 200, 90, 400], "por-empezar": [30], "por-acabar": [30] };
  function avisar(tipo) {
    if (!tipo) return;
    if (S.sonido && SONIDOS[tipo]) SONIDOS[tipo]();
    if (S.vibrar) { try { if (root.navigator && root.navigator.vibrate && VIBRA[tipo]) root.navigator.vibrate(VIBRA[tipo]); } catch (e) { /* noop */ } }
    if (S.voz && VOZ[tipo]) {
      try {
        const u = new root.SpeechSynthesisUtterance(VOZ[tipo]); u.lang = "es-ES"; u.rate = 1.05;
        root.speechSynthesis.cancel(); root.speechSynthesis.speak(u);
      } catch (e) { /* sin síntesis de voz */ }
    }
  }
  let wake = null;
  function pantallaActiva(on) {
    try {
      if (on && !wake && root.navigator && root.navigator.wakeLock) root.navigator.wakeLock.request("screen").then((w) => { wake = w; }).catch(() => {});
      else if (!on && wake) { wake.release(); wake = null; }
    } catch (e) { /* noop */ }
  }

  /* ---------------- Reproductor ---------------- */
  const R = { estado: "inactivo", seq: [], i: 0, fin: 0, inicio: 0, resto: 0, seg: -1, t0: 0, total: 0, cfg: BASE };
  let tick = null;
  const fase = () => R.seq[R.i] || null;
  function $(id) { return typeof document !== "undefined" ? document.getElementById(id) : null; }

  function iniciar() {
    audio();                                   // desbloquea el audio dentro del gesto del usuario
    R.cfg = limpiar(S.cfg); R.seq = secuencia(R.cfg); R.i = 0; R.estado = "corriendo"; R.t0 = Date.now(); R.total = 0;
    entrar(true);
    pantallaActiva(true);
    if (!tick) tick = setInterval(pulso, 200);
    pintarPlayer();
  }
  function entrar(primera) {
    const f = fase();
    if (!f) { terminar(true); return; }
    R.inicio = Date.now(); R.seg = -1;
    R.fin = f.dur == null ? 0 : Date.now() + f.dur * 1000;
    if (f.tipo !== "previa") avisar(f.tipo);
    else if (primera && f.dur <= 3) avisar("por-empezar");
  }
  function avanzar(n) {
    if (R.estado !== "corriendo" && R.estado !== "pausado") return;
    R.i = Math.max(0, R.i + n); R.estado = "corriendo";
    entrar(false); pintarPlayer();
  }
  function pausar() {
    const f = fase(); if (!f) return;
    if (R.estado === "corriendo") { R.resto = f.dur == null ? Date.now() - R.inicio : R.fin - Date.now(); R.estado = "pausado"; pantallaActiva(false); }
    else if (R.estado === "pausado") {
      if (f.dur == null) R.inicio = Date.now() - R.resto; else R.fin = Date.now() + R.resto;
      R.estado = "corriendo"; pantallaActiva(true);
    }
    pintarPlayer();
  }
  function terminar(completa) {
    R.total = Math.round((Date.now() - R.t0) / 1000);
    R.estado = completa ? "fin" : "inactivo";
    if (tick) { clearInterval(tick); tick = null; }
    pantallaActiva(false);
    if (completa) avisar("fin");
    pintarPlayer();
  }
  function segundos() {
    const f = fase(); if (!f) return 0;
    if (f.dur == null) return Math.floor((R.estado === "pausado" ? R.resto : Date.now() - R.inicio) / 1000);
    return Math.max(0, Math.ceil((R.estado === "pausado" ? R.resto : R.fin - Date.now()) / 1000));
  }
  function progreso() {
    const f = fase(); if (!f) return 1;
    const N = R.cfg.rondas;
    let dentro = 0;
    if (f.tipo === "trabajo") dentro = f.dur == null ? 0.5 : 0.7 * (1 - segundos() / f.dur);
    else if (f.tipo === "descanso") dentro = 0.7 + 0.3 * (1 - segundos() / f.dur);
    return Math.min(1, (f.ronda - 1 + (f.tipo === "previa" ? 0 : dentro)) / N);
  }
  function pulso() {
    if (R.estado !== "corriendo") return;
    const f = fase(); if (!f) return;
    if (f.dur != null && R.fin - Date.now() <= 0) { R.i++; entrar(false); pintarPlayer(); return; }
    const s = segundos();
    if (s !== R.seg) {
      R.seg = s;
      if (f.dur != null && s < f.dur) avisar(aviso(f, s));
      const n = $("rtNum"), largo = f.dur == null || s >= 100;
      if (n) { n.textContent = largo ? mmss(s) : String(s); n.classList.toggle("long", largo); }
    }
    const m = $("rtMark"), b = $("rtFill"), p = (progreso() * 100).toFixed(2) + "%";
    if (m) m.style.left = p; if (b) b.style.width = p;
  }

  function textoFase(f) {
    if (f.tipo === "previa") return "prepárate";
    if (f.tipo === "descanso") return "segundos de descanso";
    return f.dur == null ? "trabajando · toca «Serie hecha» al terminar" : "segundos de trabajo";
  }
  function htmlPlayer() {
    const c = R.cfg;
    if (R.estado === "fin") {
      return `<div class="rt-in rt-fin">
        <header class="rt-top"><span>${esc(c.nombre)}</span><span>Completa</span></header>
        <div class="rt-big"><span class="rt-fase">Rutina completa</span><span class="rt-num long">${mmss(R.total)}</span><span class="rt-sub">tiempo total · ${c.rondas} ${c.rondas === 1 ? "ronda" : "rondas"}</span></div>
        <div class="rt-ctl"><button type="button" class="rt-b pri" data-rt="iniciar">Repetir</button><button type="button" class="rt-b" data-rt="cerrar">Cerrar</button></div>
      </div>`;
    }
    const f = fase(); if (!f) return "";
    const s = segundos(), pausado = R.estado === "pausado";
    const sig = R.seq[R.i + 1];
    const despues = !sig ? "Última fase de la rutina"
      : sig.tipo === "descanso" ? `Después: descanso de ${sig.dur} s`
      : `Después: trabajo${sig.dur == null ? "" : " de " + sig.dur + " s"} · ronda ${sig.ronda}`;
    const p = (progreso() * 100).toFixed(2) + "%";
    return `<div class="rt-in rt-${f.tipo} ${pausado ? "rt-pausa" : ""}">
      <header class="rt-top"><span>${esc(c.nombre)}</span><span>Ronda ${f.ronda} de ${c.rondas}</span></header>
      <button type="button" class="rt-big" data-rt="pausa" aria-label="${pausado ? "Reanudar" : "Pausar"}">
        <span class="rt-fase">${f.tipo === "previa" ? "Prepárate" : f.tipo === "trabajo" ? "Trabajo" : "Descanso"}${pausado ? " · en pausa" : ""}</span>
        <span class="rt-num ${f.dur == null || s >= 100 ? "long" : ""}" id="rtNum" aria-live="off">${f.dur == null || s >= 100 ? mmss(s) : s}</span>
        <span class="rt-sub">${textoFase(f)}</span>
      </button>
      <div class="rt-rule" style="--n:${c.rondas}" aria-hidden="true"><i id="rtFill" style="width:${p}"></i><b id="rtMark" style="left:${p}"></b></div>
      <div class="rt-next">${esc(despues)}</div>
      <div class="rt-ctl">
        ${f.tipo === "trabajo" && f.dur == null ? `<button type="button" class="rt-b pri" data-rt="hecho">Serie hecha</button>` : `<button type="button" class="rt-b pri" data-rt="pausa">${pausado ? "Reanudar" : "Pausar"}</button>`}
        <button type="button" class="rt-b" data-rt="saltar">Saltar</button>
        <button type="button" class="rt-b" data-rt="terminar">Terminar</button>
      </div>
      <p class="rt-hint">Desliza a la izquierda para saltar · a la derecha para repetir la fase anterior</p>
    </div>`;
  }
  function pintarPlayer() {
    if (typeof document === "undefined" || !document.body) return;
    let el = $("rtPlayer");
    if (R.estado === "inactivo") { if (el) el.remove(); document.documentElement.classList.remove("rt-open"); return; }
    if (!el) {
      el = document.createElement("div");
      el.id = "rtPlayer"; el.className = "rt-player"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Rutina en curso");
      document.body.appendChild(el);
      el.addEventListener("click", (ev) => {
        const b = ev.target.closest ? ev.target.closest("[data-rt]") : null; if (!b) return;
        const a = b.dataset.rt;
        if (a === "pausa") pausar();
        else if (a === "saltar" || a === "hecho") avanzar(1);
        else if (a === "terminar") { if (!root.confirm || root.confirm("¿Terminar la rutina?")) terminar(false); }
        else if (a === "iniciar") iniciar();
        else if (a === "cerrar") terminar(false);
      });
      let x0 = 0, y0 = 0, t0 = 0;
      el.addEventListener("touchstart", (ev) => { const t = ev.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
      el.addEventListener("touchend", (ev) => {
        const t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        if (Date.now() - t0 > 700 || Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return;
        avanzar(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    document.documentElement.classList.add("rt-open");
    el.innerHTML = htmlPlayer();
  }

  /* ---------------- Pantalla de configuración ---------------- */
  function campo(k, etiqueta, unidad) {
    const v = S.cfg[k];
    return `<div class="rt-step">
      <span class="rt-lab">${etiqueta}</span>
      <div class="rt-stepper">
        <button type="button" data-rt="menos" data-k="${k}" aria-label="Menos ${etiqueta.toLowerCase()}">−</button>
        <input type="number" inputmode="numeric" data-rt-campo="${k}" value="${v}" min="${LIM[k][0]}" max="${LIM[k][1]}" aria-label="${etiqueta}">
        <button type="button" data-rt="mas" data-k="${k}" aria-label="Más ${etiqueta.toLowerCase()}">+</button>
      </div>
      <span class="rt-unit">${unidad}</span>
    </div>`;
  }
  function resumen() {
    const c = S.cfg, t = duracionTotal(c);
    return t == null
      ? `${c.rondas} ${c.rondas === 1 ? "serie" : "series"} · descanso ${c.descanso} s`
      : `${c.rondas} × (${c.trabajo} s + ${c.descanso} s) · total ${mmss(t)}`;
  }
  function render() {
    const c = S.cfg, igual = (p) => ["modo", "trabajo", "descanso", "rondas"].every((k) => p[k] === c[k]);
    const chip = (p, i, mia) => `<button type="button" class="rt-preset ${igual(p) ? "on" : ""}" data-rt="${mia ? "mia" : "preset"}" data-i="${i}"><b>${esc(p.nombre)}</b><small>${esc(p.nota || (p.modo === "series" ? `${p.rondas} series · ${p.descanso} s` : `${p.trabajo} s / ${p.descanso} s × ${p.rondas}`))}</small></button>`;
    return `<div class="rt">
      <div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span>Rutina</div>
      <h2 class="section-title">Rutina</h2>
      <p class="section-sub">Cronómetro de trabajo y descanso con avisos sonoros.</p>

      <div class="rt-presets" role="group" aria-label="Rutinas guardadas">
        ${PRESETS.map((p, i) => chip(p, i, false)).join("")}${S.mias.map((p, i) => chip(p, i, true)).join("")}
      </div>

      <div class="rt-modo" role="group" aria-label="Tipo de trabajo">
        <button type="button" class="${c.modo === "tiempo" ? "on" : ""}" data-rt="modo" data-m="tiempo" aria-pressed="${c.modo === "tiempo"}">Por tiempo</button>
        <button type="button" class="${c.modo === "series" ? "on" : ""}" data-rt="modo" data-m="series" aria-pressed="${c.modo === "series"}">Por series</button>
      </div>
      <p class="rt-dim">${c.modo === "series" ? "El trabajo no tiene límite: cuenta los segundos y tú marcas «Serie hecha» para iniciar el descanso." : "El trabajo y el descanso tienen duración fija y se encadenan solos."}</p>

      <div class="rt-steps">
        ${c.modo === "tiempo" ? campo("trabajo", "Trabajo", "segundos") : ""}
        ${campo("descanso", "Descanso", "segundos")}
        ${campo("rondas", c.modo === "series" ? "Series" : "Rondas", "veces")}
        ${campo("previa", "Cuenta previa", "segundos")}
      </div>

      <div class="rt-go">
        <span class="rt-total" id="rtResumen">${resumen()}</span>
        <button type="button" class="rt-start" data-rt="iniciar">Iniciar</button>
      </div>

      <details class="rt-opts"><summary>Avisos y opciones</summary>
        <label><input type="checkbox" data-rt-opt="sonido" ${S.sonido ? "checked" : ""}> Sonido</label>
        <label><input type="checkbox" data-rt-opt="vibrar" ${S.vibrar ? "checked" : ""}> Vibración</label>
        <label><input type="checkbox" data-rt-opt="voz" ${S.voz ? "checked" : ""}> Voz («Trabajo», «Descanso»)</label>
        <div class="rt-test">
          <span class="rt-lab">Probar avisos</span>
          <button type="button" data-rt="probar" data-s="por-empezar">A punto de empezar</button>
          <button type="button" data-rt="probar" data-s="trabajo">Empieza el trabajo</button>
          <button type="button" data-rt="probar" data-s="por-acabar">A punto de acabar</button>
          <button type="button" data-rt="probar" data-s="descanso">Toca descanso</button>
          <button type="button" data-rt="probar" data-s="fin">Rutina completa</button>
        </div>
        <div class="rt-save">
          <input type="text" id="rtNombre" maxlength="40" placeholder="Nombre de la rutina" aria-label="Nombre de la rutina" value="${esc(c.nombre === "Rutina" ? "" : c.nombre)}">
          <button type="button" data-rt="guardar">Guardar rutina</button>
        </div>
        ${S.mias.length ? `<div class="rt-mias">${S.mias.map((p, i) => `<button type="button" data-rt="borrar" data-i="${i}">Eliminar «${esc(p.nombre)}»</button>`).join("")}</div>` : ""}
        <p class="rt-dim">El cronómetro necesita la pantalla encendida: la aplicación la mantiene activa mientras corre, si el navegador lo permite. Con el teléfono en silencio puede no oírse el aviso; la vibración sigue funcionando en los dispositivos que la admiten.</p>
      </details>
      <p class="rt-dim">Para la guía del kinesiólogo con sus ejercicios, usa <a href="#/kine/cardio">Mi librillo · Cardio</a>.</p>
    </div>`;
  }
  function repintar() {
    const host = $("app");
    if (!host || !host.querySelector || !host.querySelector(".rt")) return;
    const abierto = !!(host.querySelector(".rt-opts") && host.querySelector(".rt-opts").open);
    host.innerHTML = render();
    if (abierto) host.querySelector(".rt-opts").open = true;
  }
  function ajustar(k, v) { S.cfg[k] = v; S.cfg = limpiar(S.cfg); guardar(); }

  function onClick(ev) {
    const b = ev.target.closest ? ev.target.closest("[data-rt]") : null;
    if (!b || !b.closest(".rt")) return;
    const d = b.dataset;
    switch (d.rt) {
      case "preset": S.cfg = limpiar(PRESETS[+d.i]); guardar(); repintar(); break;
      case "mia": if (S.mias[+d.i]) { S.cfg = limpiar(S.mias[+d.i]); guardar(); repintar(); } break;
      case "modo": ajustar("modo", d.m); repintar(); break;
      case "menos": case "mas": {
        const paso = PASO[d.k] * (d.rt === "mas" ? 1 : -1);
        ajustar(d.k, S.cfg[d.k] + paso);
        const inp = b.parentNode.querySelector("input"); if (inp) inp.value = S.cfg[d.k];
        const r = $("rtResumen"); if (r) r.textContent = resumen();
        try { if (S.vibrar && root.navigator.vibrate) root.navigator.vibrate(8); } catch (e) { /* noop */ }
        break;
      }
      case "iniciar": iniciar(); break;
      case "probar": audio(); avisar(d.s); break;
      case "guardar": {
        const n = ($("rtNombre") ? $("rtNombre").value : "").trim();
        if (!n) { if ($("rtNombre")) $("rtNombre").focus(); break; }
        S.cfg.nombre = n; S.cfg = limpiar(S.cfg);
        S.mias = S.mias.filter((p) => p.nombre !== S.cfg.nombre).concat([Object.assign({}, S.cfg)]).slice(-8);
        guardar(); repintar(); break;
      }
      case "borrar": S.mias.splice(+d.i, 1); guardar(); repintar(); break;
    }
  }
  function onChange(ev) {
    const t = ev.target, d = t.dataset || {};
    if (!t.closest || !t.closest(".rt")) return;
    if (d.rtCampo) { ajustar(d.rtCampo, t.value); t.value = S.cfg[d.rtCampo]; const r = $("rtResumen"); if (r) r.textContent = resumen(); }
    else if (d.rtOpt) { S[d.rtOpt] = t.checked; guardar(); }
  }
  let enlazado = false;
  function mount() {
    if (typeof document === "undefined" || enlazado) return;
    enlazado = true;
    document.addEventListener("click", onClick);
    document.addEventListener("change", onChange);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && R.estado === "corriendo") pantallaActiva(true); });
  }
  /** true mientras el reproductor ocupa la pantalla (la navegación por gestos se desactiva). */
  function activo() { return R.estado !== "inactivo"; }

  const api = { render, mount, activo, avisar, desbloquear: audio, opciones: () => S, secuencia, duracionTotal, aviso, limpiar, useStorage, memoria, PRESETS, estado: () => S };
  root.RutinaUI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
