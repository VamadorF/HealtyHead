"use strict";
/** Biblioteca: vigencia, archivo automático e integridad de las citas. */
const assert = require("assert");
const B = require("../assets/js/biblioteca.js");
const V = B.Vigencia, D = V.DIA, dia = (s) => V.fecha(s);

/* Fechas */
assert.strictEqual(V.fecha("2026/07/18"), V.fecha("2026-07-18"));
assert.ok(isNaN(V.fecha("ayer")));
assert.strictEqual(V.legible(dia("2026-12-01")), "01-12-2026");

/* Revisión semanal de guías y tier list */
let r = V.revision("2026-12-01", 7, dia("2026-12-08"));
assert.deepStrictEqual([r.alDia, r.dias, r.atraso], [true, 7, 0], "a los 7 días sigue al día");
r = V.revision("2026-12-01", 7, dia("2026-12-09"));
assert.deepStrictEqual([r.alDia, r.atraso], [false, 1], "al octavo día queda pendiente");
assert.strictEqual(V.sello("2026/07/18", dia("2026-12-01")).cls, "pend");
assert.ok(V.sello("2026/07/18", dia("2026-12-01")).txt.includes("129 días"));
assert.strictEqual(V.sello("2026-11-28", dia("2026-12-01")).cls, "ok");
assert.strictEqual(V.sello("", dia("2026-12-01")).cls, "pend");

/* Vigencia de artículos: vigente → por revisar → vencido (archivo automático) → obsoleto (archivo manual) */
const art = { revisado: "2026-01-01", vigenciaDias: 365 };
assert.deepStrictEqual([B.estado(art, dia("2026-06-01")).clave, B.estado(art, dia("2026-06-01")).archivado], ["vigente", false]);
assert.strictEqual(B.estado(art, dia("2026-12-15")).clave, "por-vencer", "30 días antes de vencer se marca");
assert.deepStrictEqual([B.estado(art, dia("2027-01-02")).clave, B.estado(art, dia("2027-01-02")).archivado], ["vencido", true], "al vencer pasa al archivo");
assert.strictEqual(B.estado(art, dia("2027-01-01")).archivado, false, "el último día todavía está vigente");
const obs = { revisado: "2026-01-01", archivado: { fecha: "2026-03-01", motivo: "Reemplazado por una guía nueva." } };
assert.deepStrictEqual([B.estado(obs, dia("2026-03-02")).clave, B.estado(obs, dia("2026-03-02")).detalle], ["obsoleto", "Reemplazado por una guía nueva."]);
assert.strictEqual(B.estado({}, dia("2026-03-02")).archivado, true, "sin fecha de revisión no se da por vigente");

/* Artículos: identificadores únicos, fuentes con enlace y citas que existen */
assert.ok(B.ARTICULOS.length >= 1);
assert.strictEqual(new Set(B.ARTICULOS.map((a) => a.id)).size, B.ARTICULOS.length);
B.ARTICULOS.forEach((a) => {
  assert.ok(a.titulo && a.resumen && a.categoria && !isNaN(V.fecha(a.publicado)) && !isNaN(V.fecha(a.revisado)), a.id + ": metadatos");
  a.fuentes.forEach((f, i) => assert.ok(f.cita && /^https:\/\//.test(f.url), `${a.id}: fuente ${i + 1} sin enlace`));
  const usadas = new Set(B.citas(a));
  usadas.forEach((n) => assert.ok(n >= 1 && n <= a.fuentes.length, `${a.id}: cita [${n}] sin fuente`));
  a.fuentes.forEach((f, i) => assert.ok(usadas.has(i + 1), `${a.id}: la fuente ${i + 1} no se cita en el texto`));
  assert.strictEqual(new Set(a.secciones.map((s) => s.id)).size, a.secciones.length, a.id + ": secciones repetidas");
  const html = B.render([a.id]);
  assert.ok(!/\[\[\d+\]\]/.test(html), "quedan citas sin convertir");
  a.secciones.forEach((s) => assert.ok(html.includes(`id="s-${s.id}"`)));
});
const m = B.articulo("musculo-y-fuerza");
assert.ok(m && B.palabras(m) > 1300, "el artículo sobre el músculo es extenso: " + B.palabras(m) + " palabras");
assert.strictEqual(m.fuentes.length, 16);
assert.ok(B.render([]).includes("Archivo") && B.render([]).includes(m.titulo));
assert.ok(B.render(["no-existe"]).includes("Biblioteca"));

console.log("biblioteca ok ·", B.ARTICULOS.length, "artículo ·", B.palabras(m), "palabras ·", m.fuentes.length, "fuentes");
