"use strict";
/** Coach (DEMO): el contador de repeticiones se prueba con fotogramas sintéticos. */
const assert = require("assert");
require("../assets/js/kine.js");
const C = require("../assets/js/coach.js");
const W = C.AW, H = C.AH, FPS = 15;

/** Fotograma en gris: fondo con degradado fijo y un bloque claro (el cuerpo) centrado en la fila `cy`. */
function fotograma(cy, ruido) {
  const d = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 60 + y * 0.4 + ((x * 7 + y * 13) % 5);
    if (Math.abs(y - cy) < 11 && x > 12 && x < 36) v = 200;
    d[y * W + x] = v + (ruido ? (Math.sin(x * 12.9898 + y * 78.233 + cy * 37.7) * 43758.5453 % 1) * ruido : 0);
  }
  return d;
}
/** Simula `ciclos` repeticiones de periodo `T` s y amplitud `amp` filas; devuelve las repeticiones contadas. */
function simular(ciclos, T, amp, ruido, quietoAntes) {
  const cont = C.crearContador();
  let prev = null, t = 0;
  const paso = (cy) => {
    const p = C.perfil(fotograma(cy, ruido), W, H, 1);
    if (prev) cont.push(C.desplazamiento(prev, p), t);
    prev = p; t += 1 / FPS;
  };
  for (let i = 0; i < (quietoAntes || 0) * FPS; i++) paso(26);
  const n = Math.round(ciclos * T * FPS);
  for (let i = 0; i <= n; i++) paso(26 + amp * (1 - Math.cos((2 * Math.PI * i) / (T * FPS))) / 2);
  for (let i = 0; i < FPS; i++) paso(26);
  return cont.reps;
}

/* Desplazamiento entre perfiles: signo y magnitud */
const a = C.perfil(fotograma(26), W, H, 1), b = C.perfil(fotograma(29), W, H, 1);
assert.ok(Math.abs(C.desplazamiento(a, b) - 3) < 0.6, "bajar 3 filas se mide como ≈ +3");
assert.ok(Math.abs(C.desplazamiento(b, a) + 3) < 0.6, "subir 3 filas se mide como ≈ −3");
assert.strictEqual(C.desplazamiento(a, a), 0, "sin movimiento no hay desplazamiento");

/* Conteo: distintas velocidades y recorridos */
assert.strictEqual(simular(10, 2.0, 14, 0, 2), 10, "10 repeticiones a 2 s");
assert.strictEqual(simular(8, 3.0, 18, 0, 1), 8, "8 repeticiones lentas a 3 s");
assert.strictEqual(simular(12, 1.4, 10, 0, 1), 12, "12 repeticiones rápidas a 1,4 s");
assert.strictEqual(simular(10, 2.0, 14, 3, 2), 10, "10 repeticiones con ruido de imagen");

/* Sin movimiento, o con temblor pequeño, no cuenta */
assert.strictEqual(simular(0, 2, 0, 3, 6), 0, "quieto no cuenta");
assert.strictEqual(simular(10, 2.0, 1, 0, 1), 0, "un temblor de 1 fila no cuenta");

/* ---------- Postura ---------- */
assert.ok(Math.abs(C.angulo({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }) - 90) < 1e-6);
assert.ok(Math.abs(C.angulo({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }) - 180) < 1e-6);

/** Esqueleto de perfil con la rodilla flexionada `rod` grados y el codo `cod` grados (puntos izquierdo y derecho iguales). */
function esqueleto(rod, cod, visible) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
  const rad = (g) => (g * Math.PI) / 180, set = (i, x, y) => { lm[i] = { x, y, z: 0, visibility: visible === false ? 0.1 : 0.95 }; };
  const rodX = 0.5, rodY = 0.75;
  const tob = [rodX, rodY + 0.2], cad = [rodX + 0.2 * Math.sin(rad(180 - rod)), rodY - 0.2 * Math.cos(rad(180 - rod))];
  const hom = [cad[0], cad[1] - 0.25], codo = [hom[0], hom[1] + 0.13];
  const mun = [codo[0] + 0.13 * Math.sin(rad(180 - cod)), codo[1] + 0.13 * Math.cos(rad(180 - cod))];
  [[C.P.tobI, C.P.tobD, tob], [C.P.rodI, C.P.rodD, [rodX, rodY]], [C.P.cadI, C.P.cadD, cad], [C.P.hombroI, C.P.hombroD, hom], [C.P.codoI, C.P.codoD, codo], [C.P.munI, C.P.munD, mun]]
    .forEach(([a, b, p]) => { set(a, p[0], p[1]); set(b, p[0], p[1]); });
  return lm;
}
const m90 = C.medidas(esqueleto(90, 170), 1);
assert.ok(Math.abs(m90.rodilla - 90) < 1 && Math.abs(m90.codo - 170) < 1, "ángulos de rodilla y codo");
assert.strictEqual(C.medidas(esqueleto(90, 170, false), 1).rodilla, null, "sin puntos visibles no hay medida");

/** Simula repeticiones variando un ángulo entre `a0` y `a1`. */
function simularPose(regla, clave, ciclos, a0, a1, T) {
  const cont = C.crearContadorAngulo(regla);
  for (let i = 0; i <= ciclos * T * 12; i++) {
    const a = a0 + (a1 - a0) * (1 - Math.cos((2 * Math.PI * i) / (T * 12))) / 2;
    const lm = clave === "rodilla" ? esqueleto(a, 170) : esqueleto(175, a);
    cont.push(C.medidas(lm, 1)[regla.m], i / 12);
  }
  return cont.reps;
}
assert.strictEqual(simularPose(C.POSE["Sentadilla"], "rodilla", 10, 172, 85, 2.5), 10, "10 sentadillas profundas");
assert.strictEqual(simularPose(C.POSE["Sentadilla"], "rodilla", 6, 172, 135, 2.5), 6, "6 sentadillas a profundidad cómoda");
assert.strictEqual(simularPose(C.POSE["Sentadilla"], "rodilla", 6, 172, 160, 2.5), 0, "una flexión de 12° no cuenta");
assert.strictEqual(simularPose(C.POSE["Curl de bíceps con mancuernas"], "codo", 8, 165, 45, 2), 8, "8 curls por ángulo de codo");
assert.strictEqual(simularPose(C.POSE["Curl de bíceps con mancuernas"], "codo", 8, 165, 140, 2), 0, "un curl de 25° de recorrido no cuenta");
assert.strictEqual(simularPose(C.POSE["Press de hombros con mancuernas"], "codo", 10, 80, 170, 2), 10, "10 press: el codo se extiende y vuelve");

/* ---------- Brazos por separado: 8 con uno y cambio, alternados o los dos a la vez ---------- */
const CURL = C.POSE["Curl de bíceps con mancuernas"];
/** Un codo que hace `n` repeticiones entre 165° y 45° empezando en el segundo `t0`; fuera de ese tramo queda extendido. */
const codo = (t, t0, n, T) => (t < t0 || t > t0 + n * T ? 165 : 165 - 120 * (1 - Math.cos((2 * Math.PI * (t - t0)) / T)) / 2);
function simularBrazos(izq, der, dur, acompanar) {
  const c = C.crearContadorPorLado(CURL, 8, !!acompanar), hitos = {};
  for (let i = 0; i <= dur * 12; i++) {
    const t = i / 12;
    c.push(izq(t), der(t), t);
    if (c.pendiente && !hitos.cambio) hitos.cambio = { t: Math.round(t), izq: c.izq, der: c.der, pendiente: c.pendiente };
    if (c.completo && !hitos.fin) hitos.fin = Math.round(t);
  }
  return { c, hitos };
}
let r = simularBrazos((t) => codo(t, 1, 8, 2), (t) => codo(t, 20, 8, 2), 40);          // primero el izquierdo, luego el derecho
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.completo], [8, 8, true], "8 con un brazo y 8 con el otro");
assert.deepStrictEqual([r.hitos.cambio.izq, r.hitos.cambio.der, r.hitos.cambio.pendiente], [8, 0, "der"], "al llegar a 8 con un brazo pide el otro, no termina");
assert.ok(r.hitos.fin > 30, "la serie no termina hasta completar el segundo brazo");
r = simularBrazos((t) => codo(t, 1, 8, 2), (t) => codo(t, 1, 8, 2), 20);              // los dos a la vez
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.completo, r.hitos.cambio], [8, 8, true, undefined], "los dos brazos a la vez: 8 y termina, sin pedir cambio");
r = simularBrazos((t) => codo(t, 1, 8, 4), (t) => codo(t, 3, 8, 4), 40);              // alternados
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.completo], [8, 8, true], "alternados: 8 por brazo");
r = simularBrazos((t) => codo(t, 1, 8, 2), () => null, 20);                            // solo se ve un brazo
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.completo, r.c.pendiente], [8, 0, false, "der"], "si solo se ve un brazo, pide el otro");
r = simularBrazos((t) => codo(t, 1, 8, 2), (t) => 165 - (165 - codo(t, 1, 8, 2)) * 0.3, 20, true);   // los dos a la vez, pero un brazo se mide con poco recorrido
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.completo, r.hitos.cambio], [8, 8, true, undefined], "si el otro brazo se mueve a la par, cuenta para los dos y no pide cambio");
r = simularBrazos((t) => codo(t, 1, 8, 2), (t) => 165 + 4 * Math.sin(t * 3), 20, true);                // un brazo trabaja y el otro apenas oscila
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.pendiente], [8, 0, "der"], "un brazo casi quieto no se cuenta por acompañar");
r = simularBrazos((t) => codo(t, 1, 8, 4), (t) => codo(t, 3, 8, 4), 40, true);
assert.deepStrictEqual([r.c.izq, r.c.der], [8, 8], "alternados no se duplican aunque se permita acompañar");
r = simularBrazos((t) => codo(t, 1, 8, 2), (t) => 165 - (165 - codo(t, 1, 8, 2)) * 0.22, 20, false);
assert.deepStrictEqual([r.c.izq, r.c.der, r.c.pendiente], [8, 0, "der"], "en modo un brazo a la vez, cada brazo cuenta solo lo suyo");
const ml = C.medidaPorLado(esqueleto(175, 60), "codo", 1);
assert.ok(Math.abs(ml.izq - 60) < 1 && Math.abs(ml.der - 60) < 1);
assert.ok(CURL.porBrazo && C.POSE["Elevaciones laterales"].porBrazo && C.POSE["Press de hombros con mancuernas"].porBrazo && !C.POSE["Sentadilla"].porBrazo);

/* ---------- Rutinas recomendadas de la guía ---------- */
const hoy = C.rutina("superior-3");
assert.strictEqual(hoy.nombre, "Brazos y hombros");
assert.deepStrictEqual(hoy.pasos.map((p) => [p.nombre, p.series, p.reps, p.descanso]),
  [["Curl de bíceps con mancuernas", 3, 8, 60], ["Elevaciones laterales", 3, 10, 60]]);
assert.strictEqual(C.POSE["Serrucho (pull dorsal)"], undefined, "el serrucho se cuenta por movimiento: el codo casi no cambia de ángulo");
assert.ok(hoy.pasos.every((p) => p.pose), "los dos ejercicios de Brazos y hombros tienen regla de postura");
assert.strictEqual(C.rutinas().length, 8);
assert.strictEqual(C.rutina("superior").pasos.length, 8);
assert.strictEqual(C.rutina("inferior").pasos.length, 7);
const inf = C.rutina("inferior").pasos;
assert.strictEqual(inf[1].seg, 30, "la plancha frontal va por tiempo");
assert.deepStrictEqual([inf[6].nombre, inf[6].reps, inf[6].repsMax], ["Puente de glúteos en el suelo", 8, 10], "hip thrust por incorporar → puente en suelo, 8-10");
assert.strictEqual(C.rutina("superior").pasos[1].porLado, true, "Press Pallof: por lado");
assert.strictEqual(C.rutina("superior").pasos[2].porLado, false, "alternadas totales no se duplica por lado");

/* Portadas: cada imagen es de un ejercicio que pertenece a esa rutina y tiene animación verificada */
const K = require("../assets/js/kine.js");
C.rutinas().forEach((r) => {
  const nombre = C.PORTADA[r.id];
  assert.ok(nombre && r.pasos.some((p) => p.nombre === nombre), "portada ajena a la rutina " + r.id);
  assert.ok(K.gifUrl(nombre), "portada sin animación: " + nombre);
});
assert.strictEqual(new Set(C.rutinas().map((r) => C.PORTADA[r.id])).size, 8, "cada rutina tiene una imagen distinta");
assert.ok(C.miniatura("superior-3").includes("<img") && C.miniatura("crono", "reloj").includes("solo-icono"));

/* ---------- Voz ---------- */
assert.deepStrictEqual(C.numerosEn("uno dos 3 y cuatro"), [1, 2, 3, 4]);
assert.deepStrictEqual(C.numerosEn("Dieciséis, veintidós, treinta y uno, cuarenta"), [16, 22, 31, 40]);
assert.deepStrictEqual(C.numerosEn("una más y un descanso"), [], "«un» y «una» no cuentan como 1");
assert.strictEqual(C.cuentaPorVoz("uno", 0), 1);
assert.strictEqual(C.cuentaPorVoz("uno dos tres", 0), 3, "varios números seguidos");
assert.strictEqual(C.cuentaPorVoz("tres", 3), 3, "repetir el mismo número no suma");
assert.strictEqual(C.cuentaPorVoz("dos", 5), 5, "la cuenta no retrocede");
assert.strictEqual(C.cuentaPorVoz("nueve", 2), 2, "un salto de más de 3 se ignora");
assert.strictEqual(C.cuentaPorVoz("cinco", 3), 5, "se toleran hasta dos números no oídos");
assert.strictEqual(C.cuentaPorVoz("llevo ocho", 2), 8, "«llevo N» fija la cuenta");
assert.strictEqual(C.cuentaPorVoz("cuarenta", 7, 13), 7, "por encima del tope se ignora");
assert.strictEqual(C.ordenEn("ya, listo"), "listo");
assert.strictEqual(C.ordenEn("¿Cuánto llevo?"), "cuanto");
assert.strictEqual(C.ordenEn("uno dos"), "");

/* Consejos y vistas */
const cont = C.crearContador();
assert.ok(C.consejo(cont, 10).includes("Cuando quieras"));
const inicio = C.render([]);
assert.ok(inicio.includes("Rutinas recomendadas") && inicio.includes("Brazos y hombros") && inicio.includes("#/coach/superior-3"));
assert.ok(inicio.includes("co-ruts grilla") && inicio.includes('data-co="vista"') && inicio.includes("co-thumb"));
const det = C.render(["superior-3"]);
assert.ok(det.includes("3 x 8 · un brazo a la vez"), "el curl se anuncia de a un brazo");
assert.ok(det.includes("Empezar con cámara") && det.includes("Empezar sin cámara") && det.includes("3 x 8") && det.includes("DEMO"));

console.log("coach ok · movimiento, postura y", C.rutinas().length, "rutinas de la guía");
