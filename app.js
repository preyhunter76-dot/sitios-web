(() => {
  const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Menú de celular
  const menu = $("#menu"), links = $("#links");
  const abre = (on) => { links.classList.toggle("on", on); menu.setAttribute("aria-expanded", on); menu.setAttribute("aria-label", on ? "Cerrar menú" : "Abrir menú"); document.body.style.overflow = on ? "hidden" : ""; };
  menu.addEventListener("click", () => abre(!links.classList.contains("on")));
  links.addEventListener("click", (e) => e.target.closest("a") && abre(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && links.classList.contains("on")) { abre(false); menu.focus(); } });
  matchMedia("(min-width:1121px)").addEventListener("change", () => abre(false));

  // Titulares y sección activa
  const ver = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("ve"); ver.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".tapa").forEach((t) => ver.observe(t));
  const act = new IntersectionObserver((es) => es.forEach((e) => { const a = links.querySelector(`a[href="#${e.target.id}"]`); a && a.classList.toggle("on", e.isIntersecting); }), { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => act.observe(s));

  // La foto de portada baja un poco más lento que la página
  if (!quieto) { const f = $("#foto"); let p = false;
    addEventListener("scroll", () => { if (p || scrollY > 1200) return; p = true; requestAnimationFrame(() => { f.style.transform = `translateY(${scrollY * .1}px)`; p = false; }); }, { passive: true }); }

  // Videos: se reproducen sin sonido solo cuando se ven; el botón los pausa
  const vids = $$(".espejo video"), btnV = $("#videos"), visibles = new Map(); let activos = !quieto;
  const rotulo = () => (btnV.textContent = activos ? "Pausar videos" : "Reproducir videos");
  const pon = (v) => (activos && visibles.get(v) ? v.play().catch(() => {}) : v.pause());
  const vio = new IntersectionObserver((es) => es.forEach((e) => { visibles.set(e.target, e.isIntersecting); pon(e.target); }), { threshold: .2 });
  vids.forEach((v) => vio.observe(v)); rotulo(); btnV.hidden = false;
  btnV.addEventListener("click", () => { activos = !activos; rotulo(); vids.forEach(pon); });

  // Cotización: arma el mensaje y abre WhatsApp
  const form = $("#form"), el = form.elements, d = new Date();
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  el.fecha.min = hoy;
  $$("[data-formato]").forEach((a) => a.addEventListener("click", () => (el.formato.value = a.dataset.formato)));
  const falta = { nombre: "Escribe tu nombre.", evento: "Indica el tipo de evento.", fecha: "Elige una fecha desde hoy.", comuna: "Indica la comuna o ciudad." };
  const revisa = (n) => { const v = el[n].value.trim(), ok = v && (n !== "fecha" || v >= hoy); el[n].setAttribute("aria-invalid", !ok); $("#e-" + n).textContent = ok ? "" : falta[n]; return ok; };
  Object.keys(falta).forEach((n) => el[n].addEventListener("input", () => el[n].hasAttribute("aria-invalid") && revisa(n)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const mal = Object.keys(falta).filter((n) => !revisa(n));
    if (mal.length) return el[mal[0]].focus();
    const v = (n) => el[n].value.trim();
    const lineas = [`Formato: ${v("formato")}`, `Evento: ${v("evento")}`, `Fecha: ${v("fecha").split("-").reverse().join("/")}${v("hora") ? `, ${v("hora")}` : ""}`, `Lugar: ${v("comuna")}`];
    if (v("publico")) lineas.push(`Público esperado: ${v("publico")}`);
    if (v("detalles")) lineas.push(`Detalles: ${v("detalles")}`);
    const msg = `Hola Reynier, quiero cotizar una presentación.\n\n${lineas.join("\n")}\n\nMi nombre es ${v("nombre")}.`;
    window.open(`https://wa.me/56928849831?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    $("#aviso").textContent = "Abrimos WhatsApp con tu solicitud. Revísala y toca enviar.";
  });
})();
