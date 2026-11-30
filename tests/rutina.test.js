"use strict";
/** Rutina: secuencia de fases, duración y avisos sonoros por segundo. */
const assert = require("assert");
const R = require("../assets/js/rutina.js");
R.useStorage(R.memoria());

/* Tabata: 5 s de cuenta previa + 8 × 20 s de trabajo + 7 descansos de 10 s */
const tabata = R.PRESETS[0];
const seq = R.secuencia(tabata);
assert.deepStrictEqual(seq.slice(0, 4).map((f) => f.tipo), ["previa", "trabajo", "descanso", "trabajo"]);
assert.strictEqual(seq.filter((f) => f.tipo === "trabajo").length, 8);
assert.strictEqual(seq.filter((f) => f.tipo === "descanso").length, 7, "no hay descanso tras la última ronda");
assert.strictEqual(seq[seq.length - 1].tipo, "trabajo");
assert.strictEqual(R.duracionTotal(tabata), 5 + 8 * 20 + 7 * 10);

/* Sin cuenta previa ni descanso */
assert.deepStrictEqual(R.secuencia({ trabajo: 10, descanso: 0, rondas: 2, previa: 0 }).map((f) => f.tipo), ["trabajo", "trabajo"]);

/* Por series: el trabajo no tiene duración y el total es desconocido */
const series = R.secuencia({ modo: "series", descanso: 90, rondas: 3 });
assert.ok(series.filter((f) => f.tipo === "trabajo").every((f) => f.dur === null));
assert.strictEqual(R.duracionTotal({ modo: "series", descanso: 90, rondas: 3 }), null);

/* Límites */
const c = R.limpiar({ trabajo: -4, descanso: 99999, rondas: 0, previa: "x" });
assert.deepStrictEqual([c.trabajo, c.descanso, c.rondas, c.previa], [5, 1800, 1, 5]);

/* Avisos: inicio de fase, tres segundos finales y aviso de 10 s en descansos largos */
const trabajo = { tipo: "trabajo", dur: 20 }, descanso = { tipo: "descanso", dur: 45 }, previa = { tipo: "previa", dur: 5 };
assert.strictEqual(R.aviso(trabajo, 20), "trabajo");
assert.strictEqual(R.aviso(descanso, 45), "descanso");
assert.strictEqual(R.aviso(previa, 5), null);
[3, 2, 1].forEach((s) => {
  assert.strictEqual(R.aviso(trabajo, s), "por-acabar");
  assert.strictEqual(R.aviso(descanso, s), "por-empezar");
  assert.strictEqual(R.aviso(previa, s), "por-empezar");
});
assert.strictEqual(R.aviso(trabajo, 10), null);
assert.strictEqual(R.aviso(descanso, 10), "quedan-10");
assert.strictEqual(R.aviso({ tipo: "descanso", dur: 15 }, 10), null);
assert.strictEqual(R.aviso(trabajo, 7), null);

/* Render de la configuración */
const html = R.render();
["Iniciar", "Por tiempo", "Por series", "Toca descanso", "A punto de acabar", "A punto de empezar"].forEach((t) => assert.ok(html.includes(t), t));
assert.ok(html.includes('data-rt-campo="trabajo"') && html.includes('data-rt-campo="descanso"'));

console.log("rutina ok ·", seq.length, "fases en Tabata");
