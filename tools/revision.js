#!/usr/bin/env node
"use strict";
/**
 * Informe de vigencia del contenido.
 *   node tools/revision.js            → lista guías, tier list y artículos de la biblioteca con su estado
 *   node tools/revision.js --estricto → además termina con código 1 si hay revisiones pendientes o artículos vencidos
 * Pensado para la revisión semanal: indica qué toca revisar; no modifica nada.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const raiz = path.join(__dirname, "..");
require(path.join(raiz, "assets/js/biblioteca-datos.js"));
const B = require(path.join(raiz, "assets/js/biblioteca.js"));
const V = B.Vigencia;
const DB = vm.runInNewContext(fs.readFileSync(path.join(raiz, "assets/js/data.js"), "utf8") + "; DB");

const filas = [];
let pendientes = 0;
DB.areas.forEach((a) => {
  const g = DB.guias[a.id]; if (!g) return;
  const r = V.revision(g.actualizado);
  if (!r.alDia) pendientes++;
  filas.push(["Guía", a.nombre, g.actualizado, r.alDia ? "al día" : `PENDIENTE · ${r.atraso} días de atraso`]);
});
{
  const r = V.revision(DB.tierlist.actualizado);
  if (!r.alDia) pendientes++;
  filas.push(["Tier list", DB.tierlist.version || "", DB.tierlist.actualizado, r.alDia ? "al día" : `PENDIENTE · ${r.atraso} días de atraso`]);
}
B.ARTICULOS.forEach((a) => {
  const e = B.estado(a);
  if (e.clave !== "vigente") pendientes++;
  filas.push(["Biblioteca", a.titulo, a.revisado, e.etiqueta.toUpperCase() === "VIGENTE" ? "vigente · " + e.detalle : e.etiqueta.toUpperCase() + " · " + e.detalle]);
});

const ancho = [0, 1, 2].map((i) => Math.max(...filas.map((f) => String(f[i]).length)));
console.log("Vigencia del contenido · " + V.legible(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) + "\n");
filas.forEach((f) => console.log(f.slice(0, 3).map((c, i) => String(c).padEnd(ancho[i])).join("  ") + "  " + f[3]));
console.log(`\n${pendientes} de ${filas.length} contenidos requieren revisión.`);
if (process.argv.includes("--estricto") && pendientes) process.exit(1);
