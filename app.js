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

  // Escenas: cada una recibe su avance (--p de 0 a 1), suavizado para que se sienta como cámara
  const pone = (n, i, l) => { if (n.dataset.i === String(i)) return; n.dataset.i = i; l.forEach((x, k) => x.classList.toggle("on", k === i)); };
  if (!quieto) {
    const lim = (x) => Math.min(1, Math.max(0, x));
    const esc = $$("[data-pin],[data-pasa]").map((n) => ({ n, pin: "pin" in n.dataset, p: null, id: n.id }));
    // Fotogramas de baile: se cargan al acercarse; en celular, uno de cada dos
    const lz = $("#lienzo"), cx = lz.getContext("2d"), paso = innerWidth < 861 ? 2 : 1, cuadros = []; let ult = -1;
    new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect();
      for (let i = 0; i < 84; i += paso) { const m = new Image(); m.src = `cuadros/${String(i).padStart(2, "0")}.webp`; cuadros.push(m); } }, { rootMargin: "150% 0px" }).observe($("#danza"));
    const danza = (p) => { let i = Math.round(lim((p - .04) / .92) * (cuadros.length - 1)); while (i > 0 && !(cuadros[i] && cuadros[i].complete && cuadros[i].naturalWidth)) i--;
      if (i !== ult && cuadros[i] && cuadros[i].complete && cuadros[i].naturalWidth) { ult = i; cx.drawImage(cuadros[i], 0, 0, 640, 960); } };
    // Rollo: avanza de lado y cada foto se curva según su distancia al centro
    const ul = $(".tira ul"), fotos = [...ul.children]; let med = [], viaje = 0;
    const mide = () => { med = fotos.map((f) => f.offsetLeft + f.offsetWidth / 2); viaje = Math.max(0, ul.offsetWidth - innerWidth); esc.forEach((e) => (e.p = null)); };
    const rollo = (p) => { const x = -lim((p - .03) / .94) * viaje; ul.style.transform = `translate3d(${x}px,0,0)`;
      fotos.forEach((f, i) => { const o = Math.max(-1.1, Math.min(1.1, (med[i] + x - innerWidth / 2) / innerWidth)); f.style.transform = `translateZ(${-o * o * 420}px) rotateY(${-o * 34}deg)`; }); };
    const baile = $(".baile"), poses = [...baile.querySelectorAll("img")];
    const cuadroAcuadro = () => {
      const vh = innerHeight;
      for (const e of esc) {
        const b = e.n.getBoundingClientRect(); if (b.bottom < -vh * .5 || b.top > vh * 1.5) continue;
        const q = e.pin ? lim((67 - b.top) / (b.height - vh + 67)) : lim((vh - b.top) / (vh + b.height));
        if (e.p !== null && Math.abs(q - e.p) < .0004) continue;
        e.p = e.p === null ? q : e.p + (q - e.p) * .16;
        e.n.style.setProperty("--p", e.p.toFixed(4));
        if (e.id === "danza") danza(e.p); else if (e.id === "estilo") rollo(e.p);
        else if (e.id === "trayectoria") pone(baile, Math.min(3, Math.floor(lim((e.p - .26) / .46) * 4)), poses);
      }
      // con la pestaña oculta el navegador lo pausa solo
      requestAnimationFrame(cuadroAcuadro);
    };
    mide(); addEventListener("resize", mide); addEventListener("load", mide); requestAnimationFrame(cuadroAcuadro);
    // Con teclado: al enfocar el rollo las flechas mueven la página
    $(".tira").addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); scrollBy({ top: d * innerHeight * .4 }); } });
  }

  // Carta de los shows: gira y muestra la foto del formato que se está leyendo
  const filas = $$(".lista li"), giro = $(".giro"), caras = [...giro.children]; let cual = 0;
  const gira = (i) => { if (i === cual) return; cual = i; filas.forEach((f, k) => f.classList.toggle("on", k === i));
    const cambia = () => caras.forEach((c, k) => c.classList.toggle("on", k === cual));
    if (quieto) return cambia();
    giro.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }], { duration: 190, easing: "ease-in" }).onfinish = () => { cambia(); giro.animate([{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0)" }], { duration: 420, easing: "cubic-bezier(.05,.7,.1,1)" }); }; };
  filas[0].classList.add("on");
  const lee = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && gira(filas.indexOf(e.target))), { rootMargin: "-48% 0px -48% 0px" });
  if (matchMedia("(min-width:861px)").matches) filas.forEach((f, i) => { lee.observe(f); f.addEventListener("pointerenter", () => gira(i)); f.addEventListener("focusin", () => gira(i)); });

  // Videos: se reproducen sin sonido solo cuando se ven; el botón los pausa
  const vids = $$(".tri video"), btnV = $("#videos"), visibles = new Map(); let activos = !quieto;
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
