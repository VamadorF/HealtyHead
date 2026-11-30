"use strict";
/** Coach (DEMO): el contador de repeticiones se prueba con fotogramas sintéticos. */
const assert = require("assert");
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

/* Consejos */
const cont = C.crearContador();
assert.ok(C.consejo(cont, 10).includes("Cuando quieras"));
assert.ok(C.render().includes("DEMO") && C.render().includes("Activar cámara"));

console.log("coach ok · conteo sintético correcto en 4 escenarios");
