/* ============================================================
   HEALTHYHEAD — Gestos táctiles
   · Deslizar a izquierda/derecha: pasa a la sección vecina
     (pestañas principales, o las pestañas internas de Entrenar
     y Mi librillo).
   · Deslizar hacia abajo: cierra el menú «Más» y la imagen ampliada.
   No interfiere con carruseles, tablas ni campos deslizables.
   ============================================================ */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  const TABS = ["#/", "#/entrenar", "#/coach", "#/kine"];
  const MIN_X = 64, MAX_T = 650, BORDE = 22;
  let x0 = 0, y0 = 0, t0 = 0, ok = false, modo = "";

  const tactil = () => window.matchMedia("(max-width: 780px), (pointer: coarse)").matches;
  function deslizable(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.isContentEditable) return true;
      if (n.dataset && "noswipe" in n.dataset) return true;
      if (n.scrollWidth > n.clientWidth + 4) {
        const o = getComputedStyle(n).overflowX;
        if (o === "auto" || o === "scroll") return true;
      }
    }
    return false;
  }
  /** Lista ordenada de destinos hermanos de la vista actual y la posición en ella. */
  function vecinos() {
    const sub = document.querySelector("#app .kn-subnav, #app .tr-subnav");
    if (sub) {
      const links = [...sub.querySelectorAll("a")].map((a) => a.getAttribute("href")).filter((h) => h && h.indexOf("imprimir") < 0);
      const act = sub.querySelector("a.active");
      const i = act ? links.indexOf(act.getAttribute("href")) : -1;
      if (i >= 0) return { links, i };
    }
    const h = location.hash.replace(/#$/, "") || "#/";
    const i = TABS.indexOf(h === "#" ? "#/" : h);
    return i >= 0 ? { links: TABS, i } : null;
  }
  function ir(dir) {
    const v = vecinos();
    if (!v) return false;
    let j = v.i + dir, links = v.links;
    if ((j < 0 || j >= links.length) && links !== TABS) {
      // en el extremo de las pestañas internas se continúa con la sección principal vecina
      const base = TABS.findIndex((t) => t !== "#/" && location.hash.indexOf(t) === 0);
      if (base >= 0) { links = TABS; j = base + dir; }
    }
    if (j < 0 || j >= links.length) { rebote(dir); return true; }
    document.documentElement.dataset.nav = dir > 0 ? "fwd" : "back";
    try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { /* noop */ }
    location.hash = links[j];
    setTimeout(() => { delete document.documentElement.dataset.nav; }, 380);
    return true;
  }
  function rebote(dir) {
    const app = document.getElementById("app");
    if (!app || !app.animate) return;
    app.animate([{ transform: "none" }, { transform: `translateX(${dir > 0 ? -18 : 18}px)` }, { transform: "none" }], { duration: 240, easing: "ease-out" });
  }

  document.addEventListener("touchstart", (ev) => {
    ok = false;
    if (ev.touches.length !== 1 || !tactil()) return;
    const t = ev.touches[0], el = ev.target;
    if (window.RutinaUI && RutinaUI.activo()) return;
    if (window.CoachUI && CoachUI.activo()) return;              // no se cambia de sección en mitad de una sesión            // el reproductor tiene sus propios gestos
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    if (el.closest("#topnav.open")) { modo = "hoja"; ok = true; return; }
    if (el.closest("#knZoom")) { modo = "zoom"; ok = true; return; }
    if (!el.closest("#app")) return;
    if (x0 < BORDE || x0 > innerWidth - BORDE) return;            // deja libre el gesto «atrás» del sistema
    if (deslizable(el)) return;
    modo = "nav"; ok = true;
  }, { passive: true });

  document.addEventListener("touchend", (ev) => {
    if (!ok) return;
    ok = false;
    const t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Date.now() - t0 > MAX_T) return;
    if (modo === "hoja" || modo === "zoom") {
      if (dy > 60 && Math.abs(dy) > 1.5 * Math.abs(dx)) {
        if (modo === "hoja") { const nav = document.getElementById("topnav"); if (nav.scrollTop <= 0 && window.setNavOpen) setNavOpen(false); }
        else { const z = document.getElementById("knZoom"); if (z) z.click(); }
      }
      return;
    }
    if (Math.abs(dx) < MIN_X || Math.abs(dx) < 2.2 * Math.abs(dy)) return;
    if (window.getSelection && String(getSelection())) return;   // no interrumpe una selección de texto
    ir(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* Mantiene visible la pestaña interna activa tras cada navegación */
  window.addEventListener("hashchange", () => setTimeout(() => {
    const a = document.querySelector("#app .kn-subnav a.active, #app .tr-subnav a.active");
    if (a && a.scrollIntoView) a.scrollIntoView({ inline: "center", block: "nearest" });
  }, 60));
})();
