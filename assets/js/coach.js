/* ============================================================
   HEALTHYHEAD — Ejercicio / Coach (DEMO)
   Rutinas recomendadas listas para empezar, con o sin cámara.
   Con cámara, el Coach detecta la postura (MediaPipe Pose
   Landmarker, servido desde el propio sitio) y cuenta las
   repeticiones por el ángulo de la articulación que trabaja.
   Si el modelo no carga, o el ejercicio no tiene una regla de
   postura, cuenta por movimiento vertical. Todo ocurre en el
   dispositivo: el video no se envía ni se guarda.

   Conteo por movimiento: cada fotograma se reduce a 48×64 px en gris y se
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

  /* ---------------- Postura: ángulos y reglas por ejercicio (puro, comprobable) ---------------- */
  const P = { hombroI: 11, hombroD: 12, codoI: 13, codoD: 14, munI: 15, munD: 16, cadI: 23, cadD: 24, rodI: 25, rodD: 26, tobI: 27, tobD: 28 };
  const HUESOS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
  const VIS = 0.5;
  /** Ángulo en `b` (grados) entre los segmentos b→a y b→c. Con puntos 3D (z definida) el ángulo no depende de la
      orientación respecto a la cámara; `asp` (ancho/alto) corrige los puntos 2D normalizados. */
  function angulo(a, b, c, asp) {
    const k = asp || 1, z = asp === "3d" ? 1 : 0, kx = z ? 1 : k;
    const v1x = (a.x - b.x) * kx, v1y = a.y - b.y, v1z = z * ((a.z || 0) - (b.z || 0)), v2x = (c.x - b.x) * kx, v2y = c.y - b.y, v2z = z * ((c.z || 0) - (b.z || 0));
    const n = Math.hypot(v1x, v1y, v1z) * Math.hypot(v2x, v2y, v2z);
    if (!n) return 180;
    return (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / n))) * 180) / Math.PI;
  }
  const visto = (lm, ids) => ids.every((i) => lm[i] && (lm[i].visibility == null || lm[i].visibility >= VIS));
  /** Ángulo de una articulación tomando el lado visible; si se ven los dos, `modo` decide: media, mínimo o máximo. */
  function articulacion(lm, izq, der, asp, modo, pts) {
    const v = [], q = pts || lm;
    if (visto(lm, izq)) v.push(angulo(q[izq[0]], q[izq[1]], q[izq[2]], asp));
    if (visto(lm, der)) v.push(angulo(q[der[0]], q[der[1]], q[der[2]], asp));
    if (!v.length) return null;
    return modo === "min" ? Math.min.apply(null, v) : modo === "max" ? Math.max.apply(null, v) : v.reduce((a, b) => a + b, 0) / v.length;
  }
  /** Medidas de postura (grados). `null` cuando los puntos necesarios no se ven.
      `lm`: puntos normalizados de la imagen (con visibilidad). `mundo`: puntos 3D en metros del mismo fotograma;
      si se entregan, los ángulos se calculan en 3D. */
  function medidas(lm, asp, mundo) {
    const q = mundo || lm, k = mundo ? "3d" : asp;
    const A = (i, d, modo) => articulacion(lm, i, d, k, modo, q);
    const m = {
      codo: A([P.hombroI, P.codoI, P.munI], [P.hombroD, P.codoD, P.munD]),
      rodilla: A([P.cadI, P.rodI, P.tobI], [P.cadD, P.rodD, P.tobD]),
      rodillaMin: A([P.cadI, P.rodI, P.tobI], [P.cadD, P.rodD, P.tobD], "min"),
      cadera: A([P.hombroI, P.cadI, P.rodI], [P.hombroD, P.cadD, P.rodD]),
      hombro: A([P.cadI, P.hombroI, P.codoI], [P.cadD, P.hombroD, P.codoD]),          // separación del brazo respecto al tronco
      linea: A([P.hombroI, P.cadI, P.tobI], [P.hombroD, P.cadD, P.tobD]),              // hombro-cadera-tobillo
      tronco: null,                                                                     // inclinación del tronco respecto a la vertical
    };
    const lados = [[P.hombroI, P.cadI], [P.hombroD, P.cadD]].filter((l) => visto(lm, l));
    if (lados.length) {
      let sx = 0, sy = 0, sz = 0;
      lados.forEach(([h, c]) => { sx += (q[h].x - q[c].x) * (mundo ? 1 : asp || 1); sy += q[c].y - q[h].y; sz += (q[h].z || 0) - (q[c].z || 0); });
      m.tronco = (Math.atan2(Math.hypot(sx, mundo ? sz : 0), sy) * 180) / Math.PI;
    }
    return m;
  }
  const TRI = { codo: [[P.hombroI, P.codoI, P.munI], [P.hombroD, P.codoD, P.munD]], hombro: [[P.cadI, P.hombroI, P.codoI], [P.cadD, P.hombroD, P.codoD]],
    rodilla: [[P.cadI, P.rodI, P.tobI], [P.cadD, P.rodD, P.tobD]], cadera: [[P.hombroI, P.cadI, P.rodI], [P.hombroD, P.cadD, P.rodD]] };
  /** La medida `m` de cada lado por separado: { izq, der } (null en el lado que no se ve). Izquierda y derecha son las de la persona. */
  function medidaPorLado(lm, m, asp) {
    // Umbral de visibilidad más bajo que el general: con el brazo pegado al cuerpo el modelo baja la confianza del codo,
    // pero sigue dando su posición, y sin ese tramo no se vería el recorrido completo de cada brazo.
    const ok = (ids) => ids.every((i) => lm[i] && (lm[i].visibility == null || lm[i].visibility >= 0.15));
    const t = TRI[m], una = (ids) => (ok(ids) ? angulo(lm[ids[0]], lm[ids[1]], lm[ids[2]], asp) : null);
    return t ? { izq: una(t[0]), der: una(t[1]) } : { izq: null, der: null };
  }

  /* Reglas por ejercicio. `m`: medida que se sigue. `sentido` −1: la repetición lleva la medida hacia abajo
     (flexión) y vuelve; +1: hacia arriba y vuelve. `amp`: recorrido mínimo en grados para contar.
     No se exige un ángulo absoluto: la guía pide una profundidad o altura cómoda.
     `claves` aplican la indicación «Clave» de la guía con umbrales propios de la aplicación. */
  const R_SENT = { m: "rodilla", sentido: -1, amp: 20, vista: "De lado o en diagonal, con el cuerpo entero en el cuadro." };
  const R_FLEX = { m: "codo", sentido: -1, amp: 35, vista: "De lado, con hombros, caderas y pies en el cuadro.",
    claves: [{ si: (x) => x.linea != null && x.linea < 150, txt: "Mueve el tronco como una unidad: no dejes caer la pelvis." }] };
  const R_PUENTE = { m: "cadera", sentido: 1, amp: 15, vista: "De lado, con hombros, caderas y rodillas en el cuadro." };
  const POSE = {
    "Sentadilla": R_SENT, "Sentadilla libre": R_SENT, "Sentadilla goblet": R_SENT,
    "Estocadas con mancuernas": { m: "rodillaMin", sentido: -1, amp: 30, vista: "De lado, con el cuerpo entero en el cuadro." },
    "Flexiones de brazos": R_FLEX, "Flexiones con rodillas apoyadas": R_FLEX, "Flexiones inclinadas": R_FLEX,
    "Curl de bíceps con mancuernas": { m: "codo", sentido: -1, amp: 40, porBrazo: true, vista: "De frente, con los dos brazos y las caderas en el cuadro.",
      claves: [{ si: (x) => x.hombro != null && x.hombro > 40, txt: "Mantén los brazos cerca del cuerpo." },
        { si: (x, b) => x.tronco != null && b.tronco != null && Math.abs(x.tronco - b.tronco) > 12, txt: "Evita balancear el tronco." }] },
    "Press de hombros con mancuernas": { m: "codo", sentido: 1, amp: 35, porBrazo: true, vista: "De frente, de las manos arriba a las caderas en el cuadro.",
      claves: [{ si: (x, b) => x.tronco != null && b.tronco != null && Math.abs(x.tronco - b.tronco) > 12, txt: "Evita compensar inclinándote hacia atrás." }] },
    "Elevaciones laterales": { m: "hombro", sentido: 1, amp: 30, porBrazo: true, vista: "De frente, de la cabeza a las caderas en el cuadro.", tempoMin: 1.5, txtTempo: "Baja lentamente." },
    "Peso muerto con mancuernas": { m: "cadera", sentido: -1, amp: 30, vista: "De lado, con el cuerpo entero en el cuadro.",
      claves: [{ si: (x) => x.rodilla != null && x.rodilla < 115, txt: "Rodillas solo levemente flexionadas: lleva las caderas hacia atrás." }] },
    "Puente de glúteos en el suelo": R_PUENTE, "Hip thrust · por incorporar": R_PUENTE,
    "Plancha frontal": { m: "linea", estatico: true, vista: "De lado, con hombros, caderas y pies en el cuadro.",
      claves: [{ si: (x) => x.linea != null && x.linea < 155, txt: "Mantén el tronco alineado." }] },
  };
  /** Contador por ángulo: sigue los extremos de la medida y cuenta cuando, tras un recorrido de al menos `amp`
      grados en el sentido del ejercicio, la medida empieza a volver. */
  function crearContadorAngulo(regla) {
    const s = regla.sentido < 0 ? -1 : 1, amps = [], tempos = [];
    let y = null, dir = 0, ext = 0, base = 0, reps = 0, tPrev = null, tUlt = -1e9, pico = null;
    const u = () => (amps.length < 2 ? regla.amp : Math.max(regla.amp, 0.45 * amps.slice(-5).sort((a, b) => a - b)[Math.floor(Math.min(5, amps.length) / 2)]));
    return {
      push(a, t) {
        const v = s * a;
        if (y === null) { y = v; ext = v; base = v; return false; }
        y += 0.5 * (v - y);
        const um = u();
        if (dir <= 0) {                                        // en reposo o volviendo: se sigue el punto de partida
          if (y < ext) ext = y;
          if (y - ext > um * 0.5) { base = ext; dir = 1; ext = y; }
        } else {                                               // en la ida: se sigue el extremo
          if (y > ext) ext = y;
          if (ext - y > um * 0.5) {
            const rec = ext - base;
            dir = -1; pico = ext; ext = y;
            if (rec >= um && t - tUlt >= 0.5) {
              reps++; amps.push(rec);
              if (tPrev !== null) tempos.push(t - tPrev);
              tPrev = t; tUlt = t;
              return true;
            }
          }
        }
        return false;
      },
      get reps() { return reps; },
      get valor() { return y === null ? null : s * y; },
      /** 0 en el punto de partida, 1 en el extremo de la última repetición. */
      get avance() { return y === null || pico === null || pico === base ? (dir > 0 ? 0.5 : 0) : Math.max(0, Math.min(1, (y - base) / (pico - base))); },
      get ultimoTempo() { return tempos.length ? tempos[tempos.length - 1] : null; },
      get ultimoRecorrido() { return amps.length ? amps[amps.length - 1] : null; },
      ajustar(n) { reps = Math.max(0, reps + n); },
    };
  }

  /** Contador para ejercicios de brazos: cuenta cada brazo por separado y la serie se completa cuando los dos
      llegan al objetivo. Así vale igual subir los dos a la vez, alternarlos o hacer primero uno y luego el otro.
      Con `acompanar` (ejercicios que se hacen con los dos brazos a la vez): si un brazo cuenta una repetición y el
      otro se movió a la par durante ella, aunque su recorrido medido no alcance para contarla por sí solo, se toma
      como una repetición con los dos brazos. Sin `acompanar` (un brazo a la vez) cada brazo cuenta solo lo suyo. */
  function crearContadorPorLado(regla, objetivo, acompanar) {
    const lado = Object.assign({}, regla, { amp: regla.amp * 0.85 });    // un brazo solo suele recorrer algo menos que el promedio
    const c = { izq: crearContadorAngulo(lado), der: crearContadorAngulo(lado) };
    const hist = { izq: [], der: [] }, tEspejo = { izq: -9, der: -9 }, tPropia = { izq: -9, der: -9 };
    const VENT = 1.3, MOV = lado.amp * 0.5;
    let activo = null;
    const rango = (k) => { const h = hist[k]; if (h.length < 3) return 0; let a = Infinity, b = -Infinity; h.forEach((x) => { if (x[1] < a) a = x[1]; if (x[1] > b) b = x[1]; }); return b - a; };
    /** Correlación entre los dos brazos en la ventana: cerca de 1 si suben y bajan juntos, negativa si se alternan. */
    function juntos() {
      const a = hist.izq, b = hist.der, n = Math.min(a.length, b.length);
      if (n < 4) return 0;
      let sa = 0, sb = 0; for (let i = 1; i <= n; i++) { sa += a[a.length - i][1]; sb += b[b.length - i][1]; }
      const ma = sa / n, mb = sb / n; let num = 0, da = 0, db = 0;
      for (let i = 1; i <= n; i++) { const x = a[a.length - i][1] - ma, y = b[b.length - i][1] - mb; num += x * y; da += x * x; db += y * y; }
      return da && db ? num / Math.sqrt(da * db) : 0;
    }
    function uno(k, v, t) {
      if (v == null) return false;
      const h = hist[k]; h.push([t, v]); while (h.length && t - h[0][0] > VENT) h.shift();
      if (c[k].reps >= objetivo + 5 || !c[k].push(v, t)) return false;
      if (t - tEspejo[k] < VENT) { c[k].ajustar(-1); return false; }      // esa repetición ya se le sumó por acompañar al otro brazo
      tPropia[k] = t;
      return true;
    }
    return {
      porLado: true,
      /** Devuelve "izq", "der" o "ambos" si se acaba de contar una repetición; si no, "". */
      push(vi, vd, t) {
        const a = uno("izq", vi, t), b = uno("der", vd, t);
        if (a !== b) {                                                     // contó un solo brazo: ¿el otro también se movía?
          const k = a ? "izq" : "der", o = a ? "der" : "izq";
          if (acompanar && rango(o) >= MOV && juntos() > 0.5 && t - tPropia[o] > VENT && c[o].reps < c[k].reps) { c[o].ajustar(1); tEspejo[o] = t; activo = k; return "ambos"; }
          activo = k; return k;
        }
        if (a && b) { activo = c.izq.reps <= c.der.reps ? "izq" : "der"; return "ambos"; }
        return "";
      },
      get izq() { return c.izq.reps; },
      get der() { return c.der.reps; },
      get activo() { return activo; },
      /** Número que se muestra: la cuenta del brazo que se está moviendo. */
      get reps() { return activo ? c[activo].reps : 0; },
      get completo() { return c.izq.reps >= objetivo && c.der.reps >= objetivo; },
      /** Brazo que falta cuando el otro ya llegó al objetivo; null si no aplica. */
      get pendiente() { return c.izq.reps >= objetivo && c.der.reps < objetivo ? "der" : c.der.reps >= objetivo && c.izq.reps < objetivo ? "izq" : null; },
      get avance() { return Math.max(c.izq.avance, c.der.avance); },
      get ultimoTempo() { return activo ? c[activo].ultimoTempo : null; },
      ajustar(n) { const k = this.pendiente || activo || "izq"; c[k].ajustar(n); activo = k; },
    };
  }

  /* ---------------- Voz: números y órdenes dichos en voz alta (puro, comprobable) ---------------- */
  const NUM = { cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13,
    catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22,
    veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const DEC = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const sinTildes = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /** Números (0-99) que aparecen en un texto, en orden: «uno dos 3 treinta y uno» → [1, 2, 3, 31]. */
  function numerosEn(texto) {
    const tk = sinTildes(texto).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean), out = [];
    for (let i = 0; i < tk.length; i++) {
      const t = tk[i];
      if (/^\d{1,2}$/.test(t)) out.push(+t);
      else if (t in DEC) {
        if (tk[i + 1] === "y" && tk[i + 2] in NUM && NUM[tk[i + 2]] >= 1 && NUM[tk[i + 2]] <= 9) { out.push(DEC[t] + NUM[tk[i + 2]]); i += 2; }
        else out.push(DEC[t]);
      } else if (t in NUM && !(t === "un" || t === "una")) out.push(NUM[t]);
    }
    return out;
  }
  /** Orden reconocida en el texto: "listo" (terminar la serie o el descanso), "cuanto" (preguntar la cuenta) o "". */
  function ordenEn(texto) {
    const t = " " + sinTildes(texto).replace(/[^a-z0-9 ]/g, " ") + " ";
    if (/ (cuanto|cuantas|cuantos) /.test(t)) return "cuanto";
    if (/ (listo|lista|hecho|hecha|termine|terminado|siguiente|descanso) /.test(t)) return "listo";
    return "";
  }
  /** Nueva cuenta tras oír `texto` con `actual` repeticiones. La cuenta solo avanza, y como mucho 3 de una vez,
      para que una palabra mal reconocida no la dispare; «llevo N» o «van N» fijan la cuenta en N. */
  function cuentaPorVoz(texto, actual, tope) {
    const fijar = /\b(llevo|van|voy|vamos)\b/.test(sinTildes(texto));
    let n = actual;
    numerosEn(texto).forEach((x) => {
      if (x < 1 || (tope && x > tope)) return;
      if (fijar) n = x;
      else if (x > n && x <= n + 3) n = x;
    });
    return n;
  }

  /* ---------------- Rutinas recomendadas (de la guía del kinesiólogo) ---------------- */
  function paso(e) {
    const usaAlt = !!(e.altPorDefecto && e.alt);
    const nombre = usaAlt ? e.alt.nombre : e.nombre;
    const m = /x\s*(\d+)(?:\s*-\s*(\d+))?/.exec(e.dosis) || [];
    return {
      nombre, dosis: e.dosis, series: e.series, seg: e.seg || 0,
      reps: e.seg ? 0 : +(m[1] || 10), repsMax: m[2] ? +m[2] : 0,
      porLado: /por lado/.test(e.dosis) && !/alternadas/.test(e.dosis),
      descanso: e.descanso[0], rango: e.descanso.join("-") + " s",
      d: usaAlt ? e.alt.d : e.d, clave: e.clave, alt: !usaAlt && e.alt ? e.alt.nombre : "",
      pose: POSE[nombre] || null,
    };
  }
  let _rutinas = null;
  function rutinas() {
    if (_rutinas) return _rutinas;
    const K = root.KineUI, out = [];
    if (K && K.PESAS) {
      ["superior", "inferior"].forEach((ses) => {
        const S0 = K.PESAS[ses];
        S0.grupos.forEach((g, i) => out.push({ id: ses + "-" + (i + 1), nombre: g.t, origen: "Guía 02 · " + S0.titulo, pasos: g.ej.map(paso) }));
        out.push({ id: ses, nombre: S0.titulo + " completa", origen: "Guía 02 · Pesas", pasos: [].concat.apply([], S0.grupos.map((g) => g.ej.map(paso))) });
      });
    }
    _rutinas = out;
    return out;
  }
  const rutina = (id) => rutinas().find((r) => r.id === id) || null;
  /* Imagen que identifica cada rutina: un ejercicio propio de esa rutina con animación verificada. */
  const PORTADA = { "superior-1": "Bicho muerto", "superior-2": "Flexiones de brazos", "superior-3": "Curl de bíceps con mancuernas", superior: "Press de hombros con mancuernas",
    "inferior-1": "Plancha lateral dinámica", "inferior-2": "Sentadilla goblet", "inferior-3": "Peso muerto con mancuernas", inferior: "Estocadas con mancuernas", cardio: "Escaladores / mountain climbers" };
  const ICONO = {
    brazo: '<path d="M6.5 8.5v7M4 10v4M17.5 8.5v7M20 10v4M6.5 12h11"/>',
    pierna: '<path d="M9 3.5v6l-1.5 5.5.5 5.5h-3M14.5 3.5l.5 6 1.5 5-1 6h3"/>',
    pulso: '<path d="M3 12h4l2-5 3.5 10 2.5-7 1.5 2H21"/>',
    reloj: '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.3 1.6M9.5 3.5h5"/>',
    cuerpo: '<circle cx="12" cy="5" r="2"/><path d="M12 7.5v6.5M7 10l5-1.5 5 1.5M12 14l-3 6M12 14l3 6"/>',
    lista: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
    mic: '<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M9 20.5h6"/>',
    grilla: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  };
  const svg = (n, t) => `<svg viewBox="0 0 24 24" width="${t || 24}" height="${t || 24}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONO[n]}</svg>`;
  /** Miniatura de una rutina: animación del ejercicio de portada y, debajo, un icono que queda visible si la imagen no carga. */
  function miniatura(id, icono) {
    const K = root.KineUI, url = K && K.gifUrl && PORTADA[id] ? K.gifUrl(PORTADA[id]) : "";
    return `<span class="co-thumb ${url ? "" : "solo-icono"}">${svg(icono || (id.indexOf("inferior") === 0 ? "pierna" : "brazo"), 26)}${url ? `<img src="${url}" alt="" loading="lazy" decoding="async" width="180" height="180" onerror="this.remove()">` : ""}</span>`;
  }
  function minutos(r) {
    const s = r.pasos.reduce((a, p) => a + p.series * ((p.seg || p.reps * 3) * (p.porLado ? 2 : 1) + p.descanso), 0);
    return Math.max(1, Math.round(s / 60));
  }

  /* ---------------- Estado ---------------- */
  const LIBRES = ["Sentadilla", "Flexiones de brazos", "Curl de bíceps con mancuernas", "Press de hombros con mancuernas", "Elevaciones laterales", "Otro movimiento vertical"];
  const KEY = "hh-coach-v2";
  let S = { ej: 0, reps: 10, series: 3, descanso: 60, voz: false, sens: 2, cara: "user", ultima: "", lista: "grilla", oir: false, uni: {} };
  try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* noop */ }
  const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* noop */ } };
  const SENS = [3.4, 2.8, 2.2, 1.7, 1.3];

  const L = { vista: "", estado: "config", plan: null, i: 0, serie: 1, lado: 1, cont: null, camara: false, stream: null, timer: null, prev: null,
    t0: 0, fin: 0, seg: -1, error: "", fallos: 0, hechas: [], base: {}, sinVer: 0, aviso: "", tAviso: 0, pose: "no", lm: null, motivo: "" };
  let modelo = null, cargando = null;
  const $ = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const avisar = (t) => { if (root.RutinaUI) root.RutinaUI.avisar(t); };
  function decir(txt) {
    if (!S.voz || (typeof V !== "undefined" && V.activo)) return;   // con el micrófono abierto no habla, para no oírse a sí misma
    try { const u = new root.SpeechSynthesisUtterance(String(txt)); u.lang = "es-ES"; u.rate = 1.1; root.speechSynthesis.cancel(); root.speechSynthesis.speak(u); } catch (e) { /* noop */ }
  }
  const pasoActual = () => (L.plan ? L.plan.pasos[L.i] : null);
  /* Un brazo a la vez: por defecto en el curl de bíceps; se cambia por ejercicio desde la sesión. */
  const UNI_DEF = { "Curl de bíceps con mancuernas": true };
  const deBrazo = (p) => !!(p && p.pose && p.pose.porBrazo);
  const unBrazo = (p) => deBrazo(p) && (p.nombre in S.uni ? !!S.uni[p.nombre] : !!UNI_DEF[p.nombre]);
  /** true si la serie se hace en dos tandas (lado 1 y lado 2) marcadas por la aplicación. Con cámara y postura no hace
      falta en los ejercicios de brazo: el contador por lado ya separa los dos brazos. */
  const dosTandas = (p) => !!(p && (p.porLado || (unBrazo(p) && !(L.cont && L.cont.porLado))));
  const palabraLado = (p) => (deBrazo(p) ? "brazo" : "lado");
  function planLibre() {
    const nombre = LIBRES[S.ej] || LIBRES[0];
    return { id: "libre", nombre, origen: "Ejercicio libre", pasos: [{ nombre, dosis: `${S.series} x ${S.reps}`, series: S.series, reps: S.reps, repsMax: 0, seg: 0, porLado: false,
      descanso: S.descanso, rango: S.descanso + " s", d: "", clave: "", alt: "", pose: POSE[nombre] || null }] };
  }

  /* ---------------- Micrófono: contar por voz ---------------- */
  const V = { rec: null, activo: false, error: "", oido: "", prefijo: "", tOrden: 0, tHabla: 0 };
  const Reconocedor = () => root.SpeechRecognition || root.webkitSpeechRecognition || null;
  function hablar(txt) {
    try { const u = new root.SpeechSynthesisUtterance(String(txt)); u.lang = "es-ES"; u.rate = 1.1; V.tHabla = Date.now() + 2500; u.onend = () => { V.tHabla = Date.now() + 600; };
      root.speechSynthesis.cancel(); root.speechSynthesis.speak(u); } catch (e) { /* sin síntesis de voz */ }
  }
  /** Procesa un texto reconocido. `final`: el navegador ya no lo va a corregir. */
  function oir(texto, final) {
    if (!L.plan || Date.now() < V.tHabla) return;               // no se escucha a sí misma
    const p = pasoActual();
    V.oido = texto;
    const el = $("coOido"); if (el) el.textContent = texto ? "Oído: «" + texto.trim().slice(-40) + "»" : "";
    const orden = ordenEn(texto);
    if (orden && final && Date.now() - V.tOrden > 1500) {
      V.tOrden = Date.now();
      if (orden === "cuanto") { if (L.estado === "contando" && !p.seg) hablar(`Llevas ${L.cont.reps} de ${p.reps}`); return; }
      if (L.estado === "contando" && !p.seg) { finSerie(); return; }
      if (L.estado === "descanso" || L.estado === "previa" || L.estado === "lado") { empezarSerie(); return; }
    }
    if (L.estado !== "contando" || p.seg) return;
    // una frase que el navegador sigue alargando puede traer números de la serie anterior: se descarta esa parte
    const nuevo = V.prefijo && texto.indexOf(V.prefijo) === 0 ? texto.slice(V.prefijo.length) : texto;
    const tope = (p.repsMax || p.reps) + 5, n = cuentaPorVoz(nuevo, L.cont.reps, tope);
    if (n !== L.cont.reps) { L.cont.ajustar(n - L.cont.reps); alContar(); }
  }
  function escuchar() {
    const SR = Reconocedor();
    V.error = "";
    if (!SR) { V.error = "Este navegador no reconoce voz. Funciona en Chrome y en Safari recientes."; V.activo = false; return false; }
    if (V.rec) return true;
    try {
      const r = new SR();
      r.lang = /^es/i.test(root.navigator.language || "") ? root.navigator.language : "es-ES";
      r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.onresult = (ev) => { for (let i = ev.resultIndex; i < ev.results.length; i++) oir(ev.results[i][0].transcript, ev.results[i].isFinal); };
      r.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { V.error = "Permiso de micrófono denegado. Puedes seguir marcando «Serie hecha»."; pararVoz(); pintar(); }
        else if (ev.error === "audio-capture") { V.error = "No se encontró micrófono."; pararVoz(); pintar(); }
        else if (ev.error === "network") { V.error = "El reconocimiento de voz del navegador necesita conexión."; }
      };
      r.onend = () => { if (V.activo && V.rec === r) setTimeout(() => { try { if (V.activo && V.rec === r) r.start(); } catch (e) { /* ya iniciado */ } }, 250); };
      V.rec = r; V.activo = true;
      r.start();
      return true;
    } catch (e) { V.rec = null; V.activo = false; V.error = "No se pudo iniciar el reconocimiento de voz."; return false; }
  }
  function pararVoz() {
    V.activo = false;
    const r = V.rec; V.rec = null;
    if (r) { try { r.onend = null; r.stop(); } catch (e) { /* noop */ } }
  }

  /* ---------------- Cámara y modelo de postura ---------------- */
  function cargarModelo() {
    if (modelo) return Promise.resolve(modelo);
    if (cargando) return cargando;
    L.pose = "cargando";
    const base = new URL("assets/vendor/mediapipe/", document.baseURI).href;
    cargando = import(/* webpackIgnore: true */ base + "vision_bundle.mjs").then(async (mp) => {
      const fs = await mp.FilesetResolver.forVisionTasks(base + "wasm");
      const crear = (delegate) => mp.PoseLandmarker.createFromOptions(fs, {
        baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task", delegate }, runningMode: "VIDEO", numPoses: 1 });
      try { modelo = await crear("GPU"); } catch (e) { modelo = await crear("CPU"); }
      L.pose = "lista";
      return modelo;
    }).catch((e) => { L.pose = "error"; L.motivo = String(e && e.message || e); cargando = null; return null; })
      .then((m) => { estadoPose(); return m; });
    return cargando;
  }
  async function abrirCamara() {
    L.error = "";
    try {
      if (!root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia) throw new Error("sin-soporte");
      cerrarCamara();
      L.stream = await root.navigator.mediaDevices.getUserMedia({ video: { facingMode: S.cara, width: { ideal: 480 }, height: { ideal: 640 } }, audio: false });
      return true;
    } catch (e) {
      L.error = e && e.message === "sin-soporte" ? "Este navegador no permite usar la cámara aquí. Se necesita una conexión segura (https)."
        : e && (e.name === "NotAllowedError" || e.name === "SecurityError") ? "Permiso de cámara denegado. Puedes seguir sin cámara o activarlo en los ajustes del navegador."
        : e && e.name === "NotFoundError" ? "No se encontró ninguna cámara en este dispositivo."
        : "No se pudo abrir la cámara.";
      return false;
    }
  }
  function cerrarCamara() {
    if (L.stream) { L.stream.getTracks().forEach((t) => t.stop()); L.stream = null; }
  }
  function parar() { if (L.timer) { clearInterval(L.timer); L.timer = null; } }
  function conectarVideo() {
    const v = $("coVideo");
    if (v && L.stream && v.srcObject !== L.stream) { v.srcObject = L.stream; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }
  function estadoPose() {
    const el = $("coPose"); if (!el) return;
    const p = pasoActual();
    el.textContent = !L.camara ? "" : L.pose === "cargando" ? "Cargando detección de postura…"
      : L.pose === "error" ? "Sin modelo de postura: cuenta por movimiento."
      : p && !p.pose ? "Este ejercicio se cuenta por movimiento."
      : L.pose === "lista" ? "Detección de postura activa." : "";
  }
  function dibujar(lm) {
    const cv = $("coCanvas"), v = $("coVideo");
    if (!cv || !v) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d");
    g.clearRect(0, 0, w, h);
    if (!lm || !v.videoWidth) return;
    // el video usa object-fit: cover → misma transformación para los puntos
    const k = Math.max(w / v.videoWidth, h / v.videoHeight), ox = (w - v.videoWidth * k) / 2, oy = (h - v.videoHeight * k) / 2;
    const X = (p) => ox + p.x * v.videoWidth * k, Y = (p) => oy + p.y * v.videoHeight * k;
    g.lineWidth = 3; g.lineCap = "round"; g.strokeStyle = "rgba(255,255,255,.9)";
    HUESOS.forEach(([a, b]) => { if (visto(lm, [a, b])) { g.beginPath(); g.moveTo(X(lm[a]), Y(lm[a])); g.lineTo(X(lm[b]), Y(lm[b])); g.stroke(); } });
    g.fillStyle = "#5a9e88";
    Object.keys(P).forEach((n) => { const p = lm[P[n]]; if (visto(lm, [P[n]])) { g.beginPath(); g.arc(X(p), Y(p), 5, 0, 6.3); g.fill(); } });
  }
  function mensaje(txt, fijo) {
    const m = $("coMsg"); if (!m || !txt) return;
    if (m.textContent !== txt) m.textContent = txt;
    if (fijo) { L.aviso = txt; L.tAviso = Date.now(); }
  }

  /* ---------------- Bucle ---------------- */
  function bucle() {
    parar();
    const cv = document.createElement("canvas"); cv.width = AW; cv.height = AH;
    const g = cv.getContext("2d", { willReadFrequently: true });
    L.prev = null;
    L.timer = setInterval(() => {
      const ahora = Date.now(), p = pasoActual();
      if (L.estado === "previa" || L.estado === "descanso" || L.estado === "lado") {
        const s = Math.max(0, Math.ceil((L.fin - ahora) / 1000));
        if (s !== L.seg) { L.seg = s; if (s >= 1 && s <= 3) avisar("por-empezar"); const n = $("coNum"); if (n) n.textContent = s; }
        if (ahora >= L.fin) empezarSerie();
        if (L.camara && modelo) analizarPose(true);
        return;
      }
      if (L.estado !== "contando" || !p) return;
      if (p.seg) {                                               // ejercicio por tiempo
        const s = Math.max(0, Math.ceil((L.fin - ahora) / 1000));
        if (s !== L.seg) { L.seg = s; if (s >= 1 && s <= 3) avisar("por-acabar"); const n = $("coNum"); if (n) n.textContent = s; }
        if (L.camara && modelo && p.pose) analizarPose(false);
        if (ahora >= L.fin) finSerie();
        return;
      }
      if (!L.camara) return;
      const v = $("coVideo");
      if (!v || v.readyState < 2) return;
      if (modelo && p.pose) { analizarPose(false); return; }
      g.drawImage(v, 0, 0, AW, AH);                               // conteo por movimiento
      const pf = perfil(g.getImageData(0, 0, AW, AH).data, AW, AH, 4);
      if (L.prev && L.cont.push(desplazamiento(L.prev, pf, MAXS), (ahora - L.t0) / 1000)) alContar();
      L.prev = pf;
    }, 1000 / FPS);
  }
  let ultimoTs = 0;
  function analizarPose(soloDibujo) {
    const v = $("coVideo"), p = pasoActual();
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    let res;
    try { const ts = Math.max(ultimoTs + 1, Math.round(performance.now())); ultimoTs = ts; res = modelo.detectForVideo(v, ts); }
    catch (e) { if (++L.fallos > 10) { modelo = null; L.pose = "error"; L.motivo = String(e && e.message || e); empezarSerie(); } return; }
    L.fallos = 0;
    const lm = res && res.landmarks && res.landmarks[0] ? res.landmarks[0] : null;
    L.lm = lm; dibujar(lm);
    if (soloDibujo || !p || !p.pose) return;
    const x = lm ? medidas(lm, v.videoWidth / v.videoHeight) : null, val = x ? x[p.pose.m] : null;
    if (val == null) {
      if (!L.sinVer) L.sinVer = Date.now();
      else if (Date.now() - L.sinVer > 1500) mensaje(lm ? "No veo bien la articulación que trabaja. " + p.pose.vista : "No te veo en el cuadro. " + p.pose.vista);
      return;
    }
    L.sinVer = 0;
    if (L.base.tronco == null && x.tronco != null) L.base.tronco = x.tronco;
    const claves = p.pose.claves || [];
    const falla = claves.find((c) => c.si(x, L.base));
    if (falla) mensaje(falla.txt, true);
    else if (Date.now() - L.tAviso > 2500) mensaje(p.seg ? "Bien. Sigue respirando." : consejoPose(L.cont, p));
    if (p.pose.estatico) return;
    const bar = $("coBar"); if (bar) bar.style.transform = `translateY(${(46 - 92 * L.cont.avance).toFixed(1)}px)`;
    const t = (Date.now() - L.t0) / 1000;
    let contada;
    if (L.cont.porLado) { const d = medidaPorLado(lm, p.pose.m, v.videoWidth / v.videoHeight); contada = L.cont.push(d.izq, d.der, t); }
    else contada = L.cont.push(val, t);
    if (contada) {
      if (p.pose.tempoMin && L.cont.ultimoTempo != null && L.cont.ultimoTempo < p.pose.tempoMin) mensaje(p.pose.txtTempo, true);
      alContar();
    }
  }
  function consejoPose(c, p) {
    if (!c) return "";
    const obj = p.reps, quedan = obj - c.reps;
    if (c.reps === 0) return "Te veo. Empieza cuando quieras.";
    if (c.ultimoTempo !== null && c.ultimoTempo < 1.1) return "Más lento: controla el movimiento.";
    if (quedan === 2) return "Quedan 2.";
    if (quedan === 1) return "Queda 1.";
    return "Buen ritmo. Sigue.";
  }
  function alContar() {
    const c = L.cont, p = pasoActual();
    avisar("rep"); decir(c.reps);
    const n = $("coNum"); if (n) { n.textContent = c.reps; n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop"); }
    if (!(modelo && p.pose) && Date.now() - L.tAviso > 2500) mensaje(consejo(c, p.reps));
    const t = $("coTempo"); if (t) t.textContent = c.ultimoTempo ? c.ultimoTempo.toFixed(1) + " s por repetición" : "";
    if (c.porLado) {
      const lados = $("coLados"); if (lados) lados.textContent = `izquierdo ${c.izq} · derecho ${c.der}`;
      if (c.completo) finSerie();
      else if (c.pendiente && L.cambio !== c.pendiente) {        // un brazo terminó y el otro no: toca cambiar
        L.cambio = c.pendiente;
        avisar("cambio"); hablar("Cambia de brazo");
        mensaje(`Cambia de brazo: ahora el ${c.pendiente === "izq" ? "izquierdo" : "derecho"}.`, true); L.tAviso = Date.now() + 4000;
      }
      return;
    }
    if (c.reps >= (p.repsMax || p.reps)) finSerie();
  }

  /* ---------------- Flujo de la sesión ---------------- */
  async function comenzar(plan, conCamara) {
    if (root.RutinaUI) root.RutinaUI.desbloquear();
    L.plan = plan; L.i = 0; L.serie = 1; L.lado = 1; L.hechas = plan.pasos.map(() => []); L.error = "";
    L.camara = !!conCamara;
    if (conCamara) {
      const ok = await abrirCamara();
      if (!ok) { L.camara = false; L.estado = "config"; pintar(); return; }
      cargarModelo();
    }
    S.ultima = plan.id; guardar();
    if (!L.camara && S.oir) escuchar();                          // se inicia dentro del toque de «Empezar»
    L.estado = "previa"; L.fin = Date.now() + 5000; L.seg = -1;
    pintar(); bucle();
    try { if (root.navigator.wakeLock) root.navigator.wakeLock.request("screen").then((w) => { L.wake = w; }).catch(() => {}); } catch (e) { /* noop */ }
  }
  function empezarSerie() {
    const p = pasoActual();
    const conPose = modelo && L.camara && p.pose && !p.pose.estatico;
    L.cont = conPose && p.pose.porBrazo ? crearContadorPorLado(p.pose, p.repsMax || p.reps, !unBrazo(p)) : conPose ? crearContadorAngulo(p.pose) : crearContador({ minAmp: SENS[S.sens] });
    L.cambio = null;
    L.prev = null; L.t0 = Date.now(); L.base = {}; L.sinVer = 0; L.aviso = ""; L.tAviso = 0;
    V.prefijo = V.oido;
    L.estado = "contando";
    if (p.seg) { L.fin = Date.now() + p.seg * 1000; L.seg = -1; }
    avisar("trabajo"); decir(L.lado === 2 ? "Otro " + palabraLado(p) : "Empieza");
    pintar();
  }
  function finSerie() {
    const p = pasoActual();
    const dos = dosTandas(p);
    const hechas = p.seg ? p.seg : L.cont.porLado ? `${L.cont.izq} + ${L.cont.der}` : L.camara || (V.activo && L.cont.reps > 0) ? L.cont.reps : p.reps;
    if (dos && L.lado === 1) {
      L.hechas[L.i].push(hechas); L.lado = 2;
      L.estado = "lado"; L.fin = Date.now() + 5000; L.seg = -1; avisar("cambio"); hablar("Cambia de " + palabraLado(p)); pintar(); return;
    }
    if (dos) L.hechas[L.i][L.hechas[L.i].length - 1] += " + " + hechas; else L.hechas[L.i].push(hechas);
    L.lado = 1;
    const ultimoPaso = L.i >= L.plan.pasos.length - 1;
    if (L.serie >= p.series && ultimoPaso) return terminar(true);
    if (L.serie >= p.series) { L.i++; L.serie = 1; } else L.serie++;
    if (p.descanso > 0) { L.estado = "descanso"; L.fin = Date.now() + p.descanso * 1000; L.seg = -1; avisar("descanso"); decir("Descanso"); pintar(); }
    else empezarSerie();
  }
  function saltarEjercicio() {
    if (L.i >= L.plan.pasos.length - 1) return terminar(true);
    L.i++; L.serie = 1; L.lado = 1; L.estado = "previa"; L.fin = Date.now() + 5000; L.seg = -1; pintar();
  }
  function terminar(completa) {
    parar(); cerrarCamara(); pararVoz();
    try { if (L.wake) { L.wake.release(); L.wake = null; } } catch (e) { /* noop */ }
    if (completa) { L.estado = "fin"; avisar("fin"); decir("Sesión completa"); } else { L.estado = "config"; L.plan = null; }
    pintar();
  }

  /* ---------------- Vistas ---------------- */
  function campo(k, et, pasoN, min, max, unidad) {
    return `<div class="rt-step"><span class="rt-lab">${et}</span>
      <div class="rt-stepper"><button type="button" data-co="paso" data-k="${k}" data-d="${-pasoN}" data-min="${min}" data-max="${max}" aria-label="Menos ${et.toLowerCase()}">−</button>
      <input type="number" inputmode="numeric" data-co-campo="${k}" data-min="${min}" data-max="${max}" value="${S[k]}" aria-label="${et}">
      <button type="button" data-co="paso" data-k="${k}" data-d="${pasoN}" data-min="${min}" data-max="${max}" aria-label="Más ${et.toLowerCase()}">+</button></div>
      <span class="rt-unit">${unidad}</span></div>`;
  }
  const flecha = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function tarjeta(href, id, icono, titulo, meta, ultima) {
    return `<a class="co-rut ${ultima ? "ultima" : ""}" href="${href}">${miniatura(id, icono)}
      <span class="co-rut-t"><b>${esc(titulo)}</b><small>${esc(meta)}</small></span><span class="co-go">${flecha}</span></a>`;
  }
  function filaRutina(r) {
    const u = S.ultima === r.id;
    return tarjeta("#/coach/" + r.id, r.id, "", r.nombre, `${r.origen.replace("Guía 02 · ", "")} · ${r.pasos.length} ${r.pasos.length === 1 ? "ejercicio" : "ejercicios"} · ${minutos(r)} min${u ? " · la última" : ""}`, u);
  }
  function botonesInicio(id) {
    return `${L.error ? `<p class="co-error" role="alert">${esc(L.error)}</p>` : ""}
      <div class="co-start">
        <button type="button" class="rt-start" data-co="empezar" data-id="${id}" data-cam="1">Empezar con cámara</button>
        <button type="button" class="co-b co-wide" data-co="empezar" data-id="${id}" data-cam="0">Empezar sin cámara</button>
      </div>
      <label class="co-check"><input type="checkbox" data-co-campo="oir" ${S.oir ? "checked" : ""}> Sin cámara: contar por voz («uno», «dos», «tres»…)</label>
      <p class="rt-dim">Con cámara, el Coach cuenta las repeticiones y marca los descansos. Sin cámara, tú marcas cada serie o la cuentas en voz alta, y la aplicación cronometra el descanso.</p>`;
  }
  function vistaInicio() {
    const rs = rutinas(), grupos = rs.filter((r) => r.id.indexOf("-") > 0), completas = rs.filter((r) => r.id.indexOf("-") < 0);
    const g = S.lista !== "lista";
    const cont = (h) => `<div class="co-ruts ${g ? "grilla" : ""}">${h}</div>`;
    return `<div class="co-head"><h2 class="section-title">Ejercicio</h2>
        <div class="co-vista" role="group" aria-label="Forma de ver las rutinas">
          <button type="button" data-co="vista" data-v="grilla" class="${g ? "on" : ""}" aria-pressed="${g}" aria-label="Ver en cuadrícula" title="Cuadrícula">${svg("grilla", 20)}</button>
          <button type="button" data-co="vista" data-v="lista" class="${g ? "" : "on"}" aria-pressed="${!g}" aria-label="Ver en lista" title="Lista">${svg("lista", 20)}</button>
        </div></div>
      <p class="section-sub">Elige una rutina y empieza. Sin formularios ni calendario.</p>
      <h3 class="co-h">Rutinas recomendadas</h3>
      ${cont(grupos.map(filaRutina).join(""))}
      <h3 class="co-h">Sesiones completas</h3>
      ${cont(completas.map(filaRutina).join("") + tarjeta("#/kine/cardio", "cardio", "pulso", "Cardio por intervalos", "Guía 01 · 4 bloques tipo Tabata"))}
      <h3 class="co-h">Otras formas de empezar</h3>
      ${cont(tarjeta("#/coach/libre", "libre", "cuerpo", "Un solo ejercicio", "Eliges ejercicio, repeticiones y series")
        + tarjeta("#/rutina", "crono", "reloj", "Cronómetro", "Trabajo y descanso con avisos sonoros"))}`;
  }
  function vistaRutina(r) {
    return `<h2 class="section-title">${esc(r.nombre)}</h2>
      <p class="section-sub">${esc(r.origen)} · unos ${minutos(r)} min</p>
      ${botonesInicio(r.id)}
      <ol class="co-pasos">${r.pasos.map((p) => `<li><b>${esc(p.nombre)}</b><span class="co-dosis">${esc(p.dosis)}${unBrazo(p) ? " · un brazo a la vez" : ""}</span>
        <small>Descanso de referencia: ${esc(p.rango)}${p.alt ? ` · O bien: ${esc(p.alt)}` : ""}</small>
        <small>${p.seg ? "Por tiempo" : p.pose ? "Con cámara: conteo por postura" : "Con cámara: conteo por movimiento"}</small></li>`).join("")}</ol>
      <p class="rt-dim">Si aparece dolor, mantén una intensidad leve (hasta 3/10) que no aumente con las repeticiones. Si sube, ajusta o detén ese ejercicio.</p>
      <p class="rt-dim"><a href="#/kine/${r.id.split("-")[0]}">Ver la descripción completa en Mi librillo</a></p>`;
  }
  function vistaLibre() {
    return `<h2 class="section-title">Un solo ejercicio</h2>
      <label class="co-sel"><span class="rt-lab">Ejercicio</span>
        <select data-co-campo="ej">${LIBRES.map((e, i) => `<option value="${i}" ${i === S.ej ? "selected" : ""}>${e}</option>`).join("")}</select></label>
      <div class="rt-steps">
        ${campo("reps", "Repeticiones", 1, 1, 100, "por serie")}
        ${campo("series", "Series", 1, 1, 20, "veces")}
        ${campo("descanso", "Descanso", 5, 0, 600, "segundos")}
      </div>
      ${botonesInicio("libre")}`;
  }
  function vistaSesion() {
    const p = pasoActual(), plan = L.plan;
    if (L.estado === "fin") {
      return `<div class="co-fin"><span class="rt-fase">Sesión completa</span>
        <ul class="co-res">${plan.pasos.map((x, i) => `<li><b>${esc(x.nombre)}</b><span>${L.hechas[i].length ? L.hechas[i].join(" · ") + (x.seg ? " s" : " rep.") : "sin registrar"}</span></li>`).join("")}</ul>
        <div class="co-ctl"><a class="rt-start co-link" href="#/coach">Elegir otra rutina</a></div></div>`;
    }
    const contando = L.estado === "contando";
    const porVoz = !L.camara && V.activo;
    const num = contando && !p.seg ? (L.camara || porVoz ? L.cont.reps : p.reps) : Math.max(0, Math.ceil((L.fin - Date.now()) / 1000));
    const pl = palabraLado(p), dos = dosTandas(p), doble = contando && L.cont && L.cont.porLado;
    const fase = L.estado === "previa" ? "Prepárate" : L.estado === "descanso" ? "Descanso" : L.estado === "lado" ? "Cambia de " + pl : p.nombre;
    const meta = contando
      ? `${p.seg ? "segundos" : L.camara || porVoz ? "de " + (p.repsMax ? p.reps + "-" + p.repsMax : p.reps) : "repeticiones"} ${doble ? " por brazo" : ""} · serie ${L.serie} de ${p.series}${dos ? ` · ${pl} ${L.lado} de 2` : ""}`
      : `Sigue: ${p.nombre} · serie ${L.serie} de ${p.series}`;
    const msg = contando ? (p.seg ? p.clave : L.camara ? (p.pose ? p.pose.vista : "Mantén el teléfono fijo.") : p.clave ? "Clave: " + p.clave : "") : L.estado === "descanso" ? "Respira. La siguiente serie empieza sola." : L.estado === "lado" ? `Mismo número de repeticiones con el otro ${pl}.` : (p.pose && L.camara ? p.pose.vista : p.d);
    return `<div class="co-top"><span>${esc(plan.nombre)}</span><span>Ejercicio ${L.i + 1} de ${plan.pasos.length}</span></div>
      <div class="co-stage co-${L.estado} ${L.camara ? "" : "co-nocam"}" data-noswipe>
        ${L.camara ? `<video id="coVideo" class="${S.cara === "user" ? "espejo" : ""}" playsinline muted autoplay></video><canvas id="coCanvas" class="${S.cara === "user" ? "espejo" : ""}"></canvas>` : ""}
        <div class="co-hud">
          <span class="co-fase">${esc(fase)}</span>
          <span class="co-num" id="coNum">${num}</span>
          <span class="co-meta">${esc(meta)}</span>
          ${doble ? `<span class="co-meta" id="coLados">izquierdo ${L.cont.izq} · derecho ${L.cont.der}</span>` : ""}
        </div>
        ${contando && L.camara && !p.seg ? `<div class="co-meter" aria-hidden="true"><i id="coBar"></i></div>` : ""}
      </div>
      <p class="co-msg" id="coMsg" aria-live="polite">${esc(msg)}</p>
      <p class="rt-dim"><span id="coPose"></span> <span id="coTempo"></span></p>
      ${!L.camara ? `<div class="co-voz ${porVoz ? "on" : ""}">
        <button type="button" class="co-b co-mic" data-co="voz-in" aria-pressed="${porVoz}">${svg("mic", 20)}${porVoz ? "Escuchando" : "Contar por voz"}</button>
        <span class="rt-dim">${V.error ? esc(V.error) : porVoz ? "Di los números en voz alta: «uno», «dos», «tres»… Di «listo» para terminar la serie o «¿cuánto llevo?»." : "Cuenta en voz alta y la aplicación lleva la cuenta sin que mires la pantalla."}</span>
        <span class="rt-dim" id="coOido" aria-live="off"></span></div>` : ""}
      <div class="co-ctl">
        ${contando && !L.camara && !p.seg ? `<button type="button" class="rt-start" data-co="fin-serie">Serie hecha</button>` : ""}
        ${contando && L.camara && !p.seg ? `<button type="button" class="co-b" data-co="menos" aria-label="Restar una repetición">−1</button>
          <button type="button" class="co-b" data-co="mas" aria-label="Sumar una repetición">+1</button>
          <button type="button" class="co-b" data-co="fin-serie">Terminar serie</button>` : ""}
        ${L.estado === "descanso" || L.estado === "previa" || L.estado === "lado" ? `<button type="button" class="co-b" data-co="saltar">Empezar ya</button>` : ""}
        ${plan.pasos.length > 1 ? `<button type="button" class="co-b" data-co="saltar-ej">Saltar ejercicio</button>` : ""}
        ${L.camara ? `<button type="button" class="co-b" data-co="girar">Cambiar cámara</button>` : ""}
        <button type="button" class="co-b" data-co="salir">Terminar</button>
      </div>
      <details class="rt-opts"><summary>Cómo se hace</summary>
        <p>${esc(p.d || "")}</p>${p.clave ? `<p class="rt-dim">Clave: ${esc(p.clave)}</p>` : ""}${p.alt ? `<p class="rt-dim">O bien: ${esc(p.alt)}</p>` : ""}
        ${deBrazo(p) ? `<label><input type="checkbox" data-co-campo="uni" data-n="${esc(p.nombre)}" ${unBrazo(p) ? "checked" : ""}> Un brazo a la vez: ${p.reps} y cambio de brazo</label>
          <p class="rt-dim">Marcada: cada brazo debe llegar a ${p.reps}; al terminar uno, la aplicación avisa «Cambia de brazo». Sin marcar: la serie es con los dos brazos a la vez. Se aplica desde la siguiente serie.</p>` : ""}
        <label><input type="checkbox" data-co-campo="voz" ${S.voz ? "checked" : ""}> Contar en voz alta</label>
        <label class="co-range"><span>Sensibilidad (conteo por movimiento)</span><input type="range" min="0" max="4" step="1" value="${S.sens}" data-co-campo="sens" data-noswipe></label>
      </details>`;
  }
  function cuerpo() {
    if (L.plan && L.estado !== "config") return vistaSesion();
    if (L.vista === "libre") return vistaLibre();
    const r = rutina(L.vista);
    return r ? vistaRutina(r) : vistaInicio();
  }
  function render(parts) {
    L.vista = (parts && parts[0]) || "";
    const enSesion = L.plan && L.estado !== "config";
    return `<div class="rt co">
      <div class="crumbs"><a href="#/">Inicio</a><span class="sep">›</span>${L.vista && !enSesion ? `<a href="#/coach">Ejercicio</a>` : "Ejercicio"}</div>
      <div id="coBody">${cuerpo()}</div>
      <p class="rt-dim co-limit"><span class="co-demo">DEMO</span> El conteo con cámara es una demostración. La detección de postura estima ángulos en la imagen y puede fallar con poca luz, ropa holgada, parte del cuerpo fuera del cuadro u otras personas. No sustituye la revisión de la técnica con tu kinesiólogo. El video no sale del dispositivo.</p>
    </div>`;
  }
  function pintar() {
    const b = $("coBody");
    if (!b) return;
    b.innerHTML = cuerpo();
    conectarVideo(); estadoPose();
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
      case "voz-in":
        if (V.activo) { pararVoz(); S.oir = false; } else { if (root.RutinaUI) root.RutinaUI.desbloquear(); S.oir = escuchar(); }
        guardar(); pintar(); break;
      case "vista": S.lista = d.v === "lista" ? "lista" : "grilla"; guardar(); pintar(); break;
      case "empezar": { const plan = d.id === "libre" ? planLibre() : rutina(d.id); if (plan) comenzar(plan, d.cam === "1"); break; }
      case "mas": L.cont.ajustar(1); alContar(); break;
      case "menos": L.cont.ajustar(-1); { const n = $("coNum"); if (n) n.textContent = L.cont.reps; } break;
      case "fin-serie": finSerie(); break;
      case "saltar": empezarSerie(); break;
      case "saltar-ej": saltarEjercicio(); break;
      case "girar": S.cara = S.cara === "user" ? "environment" : "user"; guardar(); abrirCamara().then((ok) => { if (!ok) L.camara = false; pintar(); }); break;
      case "salir": if (!root.confirm || root.confirm("¿Terminar la sesión?")) terminar(false); break;
    }
  }
  function onChange(ev) {
    const t = ev.target, d = t.dataset || {};
    if (!d.coCampo || !t.closest(".co")) return;
    if (d.coCampo === "voz") S.voz = t.checked;
    else if (d.coCampo === "oir") S.oir = t.checked;
    else if (d.coCampo === "uni") { S.uni = S.uni || {}; S.uni[d.n] = t.checked; }
    else if (d.coCampo === "ej") S.ej = +t.value;
    else if (d.coCampo === "sens") S.sens = Math.max(0, Math.min(4, +t.value));
    else { const n = Math.round(+t.value); S[d.coCampo] = Math.max(+d.min, Math.min(+d.max, isFinite(n) ? n : +d.min)); t.value = S[d.coCampo]; }
    guardar();
  }
  let enlazado = false;
  function mount() {
    if (typeof document === "undefined") return;
    if (!enlazado) { enlazado = true; document.addEventListener("click", onClick); document.addEventListener("change", onChange); }
    conectarVideo(); estadoPose();
  }
  /** Al salir de la vista: apaga la cámara y detiene la sesión en curso. */
  function unmount() {
    parar(); cerrarCamara(); pararVoz();
    try { if (L.wake) { L.wake.release(); L.wake = null; } } catch (e) { /* noop */ }
    L.plan = null; L.estado = "config"; L.error = "";
  }
  /** true durante una sesión (la navegación por gestos se desactiva). */
  const activo = () => !!(L.plan && L.estado !== "config" && L.estado !== "fin");

  const api = { render, mount, unmount, activo, perfil, desplazamiento, crearContador, consejo, angulo, medidas, crearContadorAngulo, crearContadorPorLado, medidaPorLado, numerosEn, ordenEn, cuentaPorVoz, rutinas, rutina, paso, miniatura, _oir: oir, _V: V, PORTADA, POSE, P, AW, AH,
    _modelo: () => cargarModelo(), _L: L };
  root.CoachUI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
