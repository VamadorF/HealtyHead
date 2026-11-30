"use strict";
/**
 * Guía del kinesiólogo: integridad del contenido transcrito,
 * secuencia del temporizador y render de cada vista.
 */
const assert = require("assert");
const Kine = require("../assets/js/kine.js");

Kine.useStorage(Kine.memoria());

/* Cardio: 4 bloques, cada uno con A y B, principal y alternativa */
assert.strictEqual(Kine.CARDIO.bloques.length, 4);
Kine.CARDIO.bloques.forEach((b) => ["A", "B"].forEach((s) => ["p", "a"].forEach((k) => {
  assert.ok(b[s][k][0] && b[s][k][1], `bloque ${b.n} ${s} ${k} incompleto`);
})));
assert.deepStrictEqual(Kine.CARDIO.bloques.map((b) => b.A.p[0]),
  ["Bicho muerto dinámico", "Swing con kettlebell", "Escaladores / mountain climbers", "Toques laterales"]);
assert.deepStrictEqual(Kine.CARDIO.bloques.map((b) => b.B.p[0]),
  ["Sentadilla libre", "Flexiones de brazos", "Remo con banda", "Boxeo al aire, sin pesas"]);

/* Pesas: 8 ejercicios superiores y 7 inferiores, con dosis y descanso */
const sup = Kine.ejercicios("superior"), inf = Kine.ejercicios("inferior");
assert.deepStrictEqual(sup.map((e) => e.nombre), ["Bicho muerto", "Press Pallof con banda", "Empuje + estocada contralateral",
  "Flexiones de brazos", "Press de hombros con mancuernas", "Serrucho (pull dorsal)", "Curl de bíceps con mancuernas", "Elevaciones laterales"]);
assert.deepStrictEqual(inf.map((e) => e.nombre), ["Bicho muerto", "Plancha frontal", "Plancha lateral dinámica",
  "Sentadilla goblet", "Estocadas con mancuernas", "Peso muerto con mancuernas", "Hip thrust · por incorporar"]);
assert.deepStrictEqual(sup.map((e) => e.series), [3, 2, 3, 3, 3, 3, 3, 3]);
assert.deepStrictEqual(sup.map((e) => e.descanso.join("-")), ["45-60", "45-60", "90-120", "90-120", "90-120", "90-120", "60-90", "60-90"]);
assert.deepStrictEqual(inf.map((e) => e.descanso.join("-")), ["45-60", "45-60", "45-60", "90-120", "90-120", "60-90", "90-120"]);
sup.concat(inf).forEach((e) => {
  assert.ok(e.dosis && e.d && e.clave, e.id + " sin dosis/descripción/clave");
  assert.ok(e.alt || e.ajustes, e.id + " sin variante ni ajustes");
});
assert.strictEqual(inf[1].seg, 30, "la plancha frontal se cronometra 30 s");

/* Temporizador: 8 intervalos de 20+10 por bloque, 16 min de intervalos en total */
const seq = Kine.secuenciaCardio(1, 90, 0);
const trabajo = seq.filter((f) => f.tipo === "trabajo");
assert.strictEqual(trabajo.length, 32);
assert.strictEqual(trabajo.slice(0, 8).map((f) => f.slot).join(""), "ABABABAB");
assert.strictEqual(seq.filter((f) => f.tipo !== "descanso").reduce((a, f) => a + f.dur, 0), 16 * 60);
assert.strictEqual(seq.filter((f) => f.tipo === "descanso").length, 3);
assert.strictEqual(seq[seq.length - 1].tipo, "pausa");
assert.strictEqual(Kine.secuenciaCardio(4, 60, 5).reduce((a, f) => a + f.dur, 0), 5 + 240);

/* Render: cada vista contiene el contenido esperado */
const cardio = Kine.render(["cardio"]);
Kine.CARDIO.bloques.forEach((b) => ["A", "B"].forEach((s) => ["p", "a"].forEach((k) => assert.ok(cardio.includes(b[s][k][0])))));
assert.ok(cardio.includes('id="knRunner"') && cardio.includes('id="knForm"'));
["superior", "inferior"].forEach((ses) => {
  const html = Kine.render([ses]);
  Kine.ejercicios(ses).forEach((e) => { assert.ok(html.includes(e.dosis)); assert.ok(html.includes('data-ex="' + e.id + '"')); });
});
assert.ok(Kine.render(["inferior"]).includes("Cronometrar 30 s"));

/* Registro: escapado y versión imprimible con al menos 9 filas */
const S = Kine.estado();
S.nombre = '<b>"x"</b>';
S.registros.cardio.push({ fecha: "2026-11-29", sesion: "Tabata, bloques 1-4", rpe: "8", obs: "<script>" });
const reg = Kine.render(["registro"]);
assert.ok(!reg.includes("<script>") && reg.includes("&lt;script&gt;"));
const imp = Kine.render(["imprimir", "todo"]);
assert.ok(imp.includes("29-11-2026") && imp.includes("&lt;b&gt;"));
assert.strictEqual(imp.split('class="kn-ptable"').length - 1, 3);
const filas = Kine.render(["imprimir", "registro"]).split("<tbody>")[1].split("</tbody>")[0].split("<tr>").length - 1;
assert.ok(filas >= 9);
sup.concat(inf).forEach((e) => assert.ok(imp.includes(e.nombre)));

/* Imágenes: cada asociación apunta a un GIF conocido y a un ejercicio que existe en la guía */
const nombres = new Set();
Kine.CARDIO.bloques.forEach((b) => ["A", "B"].forEach((s) => ["p", "a"].forEach((k) => nombres.add(b[s][k][0]))));
sup.concat(inf).forEach((e) => { nombres.add(e.nombre); if (e.alt) nombres.add(e.alt.nombre); });
Object.keys(Kine.IMG).forEach((n) => {
  assert.ok(nombres.has(n), "imagen para un ejercicio que no está en la guía: " + n);
  assert.ok(/^\d{4}-\w+\.gif$/.test(Kine.GIF[Kine.IMG[n][0]] || ""), "GIF desconocido para " + n);
});
assert.ok(!Kine.IMG["Toques de talón"], "sin imagen equivalente no se asocia ninguna");
assert.ok(cardio.includes('id="knRing"') && cardio.includes("kn-media"));
assert.ok(!imp.includes("<img"), "la versión imprimible no carga imágenes");

console.log("kine ok ·", sup.length + inf.length, "ejercicios de pesas ·", trabajo.length, "intervalos");
