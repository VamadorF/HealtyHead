#!/usr/bin/env node
"use strict";
/**
 * Importa artículos de la Biblioteca desde archivos JSON y regenera assets/js/biblioteca-datos.js.
 *   node tools/biblioteca-importar.js lote-1.json lote-2.json ... [--fecha=2026-12-01] [--solo-validar]
 * Valida cada artículo antes de aceptarlo: estructura, HTML permitido, citas que existen,
 * fuentes con enlace a un dominio admitido, figuras bien formadas y animaciones de la lista cerrada.
 * Los campos de auditoría (`verificacion`, `dudas`) no se publican.
 */
const fs = require("fs");
const path = require("path");
const raiz = path.join(__dirname, "..");
const K = require(path.join(raiz, "assets/js/kine.js"));

const CATEGORIAS = ["Anatomía y fisiología", "Entrenamiento", "Nutrición", "Sueño y mente", "Salud y prevención"];
const PORTADAS = ["cardio", "nutricion", "sueno", "mente", "fuerza", "longevidad"];
const ETIQUETAS = ["p", "ul", "ol", "li", "b", "i", "h4", "a"];
const DOMINIOS = [/(^|\.)nih\.gov$/, /(^|\.)doi\.org$/, /(^|\.)who\.int$/, /(^|\.)cdc\.gov$/, /(^|\.)openstax\.org$/, /(^|\.)medlineplus\.gov$/, /(^|\.)heart\.org$/,
  /(^|\.)ahajournals\.org$/, /(^|\.)diabetes\.org$/, /(^|\.)diabetesjournals\.org$/, /(^|\.)europa\.eu$/, /(^|\.)nhs\.uk$/, /(^|\.)cochranelibrary\.com$/, /(^|\.)cochrane\.org$/,
  /(^|\.)nationalacademies\.org$/, /(^|\.)nap\.edu$/, /(^|\.)fda\.gov$/, /(^|\.)nice\.org\.uk$/, /(^|\.)health\.gov$/, /(^|\.)acsm\.org$/, /(^|\.)nsca\.com$/, /(^|\.)escardio\.org$/,
  /(^|\.)bmj\.com$/, /(^|\.)thelancet\.com$/, /(^|\.)nejm\.org$/, /(^|\.)jamanetwork\.com$/, /(^|\.)springer\.com$/, /(^|\.)wiley\.com$/, /(^|\.)oup\.com$/, /(^|\.)nature\.com$/,
  /(^|\.)sciencedirect\.com$/, /(^|\.)aasm\.org$/, /(^|\.)sleepfoundation\.org$/, /(^|\.)thensf\.org$/, /(^|\.)lww\.com$/, /(^|\.)tandfonline\.com$/, /(^|\.)sagepub\.com$/,
  /(^|\.)efsa\.europa\.eu$/, /(^|\.)usda\.gov$/, /(^|\.)dietaryguidelines\.gov$/, /(^|\.)uspreventiveservicestaskforce\.org$/, /(^|\.)mdpi\.com$/, /(^|\.)frontiersin\.org$/, /(^|\.)plos\.org$/,
  /(^|\.)physiology\.org$/, /(^|\.)biomedcentral\.com$/, /(^|\.)karger\.com$/, /(^|\.)humankinetics\.com$/, /(^|\.)cambridge\.org$/, /(^|\.)elsevier\.com$/, /(^|\.)cell\.com$/, /(^|\.)science\.org$/,
  /(^|\.)acpjournals\.org$/, /(^|\.)ods\.od\.nih\.gov$/, /(^|\.)iofbonehealth\.org$/, /(^|\.)osteoporosis\.foundation$/, /(^|\.)rupress\.org$/, /(^|\.)aap\.org$/, /(^|\.)eatright\.org$/];

const args = process.argv.slice(2);
const archivos = args.filter((a) => !a.startsWith("--"));
const hoy = (args.find((a) => a.startsWith("--fecha=")) || "").split("=")[1] || new Date().toISOString().slice(0, 10);
const soloValidar = args.includes("--solo-validar");

const texto = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/\[\[\d+\]\]/g, " ");
const errores = [], avisos = [], aceptados = [], ids = new Set(["musculo-y-fuerza"]);

function validar(a, origen) {
  const E = (m) => errores.push(`${origen} · ${a && a.id}: ${m}`), A = (m) => avisos.push(`${origen} · ${a.id}: ${m}`);
  const n0 = errores.length;
  if (!a || typeof a !== "object") { errores.push(`${origen}: entrada que no es un objeto`); return false; }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.id || "")) E("id inválido");
  if (ids.has(a.id)) E("id repetido");
  ["titulo", "resumen"].forEach((k) => { if (typeof a[k] !== "string" || a[k].trim().length < 10) E(`falta ${k}`); });
  if (CATEGORIAS.indexOf(a.categoria) < 0) E(`categoría no admitida: ${a.categoria}`);
  if (PORTADAS.indexOf(a.portada) < 0) E(`portada no admitida: ${a.portada}`);
  if (!Array.isArray(a.secciones) || a.secciones.length < 5) { E("menos de 5 secciones"); return false; }
  if (!Array.isArray(a.fuentes) || a.fuentes.length < 6) { E("menos de 6 fuentes"); return false; }
  const secIds = new Set();
  a.secciones.forEach((s, i) => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id || "") || secIds.has(s.id)) E(`sección ${i + 1}: id inválido o repetido`);
    secIds.add(s.id);
    if (!s.t || !s.html) E(`sección ${s.id}: sin título o sin texto`);
    String(s.html).replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (m, tag, attrs) => {
      tag = tag.toLowerCase();
      if (ETIQUETAS.indexOf(tag) < 0) E(`sección ${s.id}: etiqueta no permitida <${tag}>`);
      else if (tag === "a" && m[1] !== "/" && !/^\s+href="#\/[a-z0-9/_-]*"\s*$/i.test(attrs)) E(`sección ${s.id}: enlace no interno ${m}`);
      else if (tag !== "a" && attrs.trim()) E(`sección ${s.id}: atributos no permitidos en ${m}`);
      return m;
    });
    if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s.html)) E(`sección ${s.id}: contiene emojis`);
    if (/¡|!/.test(texto(s.html))) A(`sección ${s.id}: signo de exclamación`);
  });
  if (a.secciones[0].id !== "resumen") E("la primera sección debe ser «resumen»");
  if (a.secciones[a.secciones.length - 1].id !== "limites") E("la última sección debe ser «limites»");
  const usadas = new Set();
  a.secciones.forEach((s) => String(s.html).replace(/\[\[(\d+)\]\]/g, (m, n) => { usadas.add(+n); return m; }));
  usadas.forEach((n) => { if (n < 1 || n > a.fuentes.length) E(`cita [${n}] sin fuente`); });
  a.fuentes.forEach((f, i) => {
    if (!f.cita || f.cita.length < 20) E(`fuente ${i + 1}: cita incompleta`);
    let host = "";
    try { const u = new URL(f.url); if (u.protocol !== "https:") E(`fuente ${i + 1}: enlace sin https`); host = u.hostname; } catch (e) { E(`fuente ${i + 1}: enlace inválido`); }
    if (host && !DOMINIOS.some((d) => d.test(host))) E(`fuente ${i + 1}: dominio no admitido (${host})`);
    if (!usadas.has(i + 1)) E(`fuente ${i + 1} no se cita en el texto`);
  });
  const palabras = a.secciones.reduce((n, s) => n + texto(s.html).split(/\s+/).filter(Boolean).length, 0);
  if (palabras < 700) E(`demasiado corto: ${palabras} palabras`);
  if (!Array.isArray(a.figuras) || !a.figuras.length) E("sin figuras");
  (a.figuras || []).forEach((f, i) => {
    const d = f.datos || {}, F = (m) => E(`figura ${i + 1} (${f.tipo}): ${m}`);
    if (!secIds.has(f.despues)) F(`«despues» apunta a una sección inexistente: ${f.despues}`);
    if (!f.pie) F("sin pie");
    if (f.tipo === "pasos") { if (!Array.isArray(d.items) || d.items.length < 2 || d.items.length > 7 || d.items.some((x) => !x.t || !x.d)) F("items inválidos"); }
    else if (f.tipo === "barras") { if (!Array.isArray(d.items) || d.items.length < 2 || d.items.length > 7 || d.items.some((x) => !x.etiqueta || typeof x.valor !== "number" || !(x.valor >= 0))) F("items inválidos"); }
    else if (f.tipo === "escala") {
      if (!Array.isArray(d.tramos) || d.tramos.length < 2 || d.tramos.length > 6) F("tramos inválidos");
      else d.tramos.forEach((t, k) => { if (typeof t.desde !== "number" || typeof t.hasta !== "number" || !(t.hasta > t.desde) || !t.etiqueta || (k && t.desde !== d.tramos[k - 1].hasta)) F(`tramo ${k + 1} no contiguo o mal formado`); });
    } else if (f.tipo === "tabla") { if (!Array.isArray(d.columnas) || d.columnas.length < 2 || d.columnas.length > 4 || !Array.isArray(d.filas) || !d.filas.length || d.filas.length > 8 || d.filas.some((r) => !Array.isArray(r) || r.length !== d.columnas.length)) F("tabla mal formada"); }
    else F("tipo desconocido");
  });
  (a.animaciones || []).forEach((n) => { if (!K.gifUrl(n)) E(`animación fuera de la lista: ${n}`); });
  (a.dudas || []).forEach((d) => A("DUDA: " + d));
  if (!Array.isArray(a.verificacion) || a.verificacion.length < a.fuentes.length) A(`verificación incompleta: ${(a.verificacion || []).length} de ${a.fuentes.length} fuentes`);
  if (errores.length > n0) return false;
  ids.add(a.id);
  aceptados.push({ id: a.id, titulo: a.titulo.trim(), resumen: a.resumen.trim(), categoria: a.categoria, portada: a.portada,
    publicado: hoy, revisado: hoy, vigenciaDias: 365,
    secciones: a.secciones.map((s) => ({ id: s.id, t: s.t.trim(), html: s.html.trim() })),
    figuras: a.figuras.map((f) => ({ despues: f.despues, tipo: f.tipo, titulo: f.titulo || "", pie: f.pie, datos: f.datos })),
    animaciones: a.animaciones || [],
    fuentes: a.fuentes.map((f) => ({ cita: f.cita.trim(), url: f.url.trim() })), _palabras: palabras });
  return true;
}

archivos.forEach((ruta) => {
  let lote;
  try { lote = JSON.parse(fs.readFileSync(ruta, "utf8")); } catch (e) { errores.push(`${ruta}: JSON inválido (${e.message})`); return; }
  (Array.isArray(lote) ? lote : [lote]).forEach((a) => validar(a, path.basename(ruta)));
});

aceptados.forEach((a) => console.log(`ok  ${a.id.padEnd(34)} ${String(a._palabras).padStart(5)} palabras · ${a.fuentes.length} fuentes · ${a.figuras.length} fig. · ${a.categoria}`));
if (avisos.length) console.log("\nAvisos:\n- " + avisos.join("\n- "));
if (errores.length) console.log("\nErrores:\n- " + errores.join("\n- "));
console.log(`\n${aceptados.length} artículos aceptados, ${errores.length} errores, ${avisos.length} avisos.`);
if (!soloValidar && aceptados.length) {
  aceptados.forEach((a) => delete a._palabras);
  const js = "/* Artículos de la Biblioteca (solo datos). Generado por tools/biblioteca-importar.js: no editar a mano. */\n"
    + "(function (root) { root.BIBLIOTECA_DATOS = " + JSON.stringify(aceptados, null, 1) + "; })(typeof window !== \"undefined\" ? window : globalThis);\n";
  fs.writeFileSync(path.join(raiz, "assets/js/biblioteca-datos.js"), js);
  console.log("Escrito assets/js/biblioteca-datos.js");
}
if (errores.length) process.exit(1);
