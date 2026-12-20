// Cartel Music · apartados de sello grande: destacado, videos, noticias, grupo, historia y redes.
// Motion: revelados con GSAP + ScrollTrigger (ya cargados por la página), inclinación 3D en tarjetas,
// parallax de la portada destacada y reproductor de video en ventana. Todo funciona sin animación si el usuario
// pide «reducir movimiento» o si GSAP no carga.
(() => {
  const C = window.CM2;
  if (!C) return;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ext = (href) => /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : "";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Destacado
  const f = $("#destacadoBox");
  if (f) {
    const d = C.destacado;
    f.innerHTML = `
      <div class="ft-art"><img src="${esc(d.img)}" width="900" height="900" alt="Portada de ${esc(d.titulo)}" loading="lazy"><span class="ft-disc" aria-hidden="true"></span></div>
      <div class="ft-copy">
        <span class="ft-tag">${esc(d.tag)}</span>
        <p class="ph-k">${esc(d.tipo)}</p>
        <h2 class="ft-title">${esc(d.titulo)}</h2>
        <p class="ft-artist">${esc(d.artista)}</p>
        <p class="ft-text">${esc(d.texto)}</p>
        <div class="cta"><a class="btn btn-light" href="${esc(C.spotify)}" target="_blank" rel="noopener">Escuchar en Spotify</a><a class="btn btn-line" href="${esc(C.bandcamp)}" target="_blank" rel="noopener">Comprar en Bandcamp</a></div>
      </div>`;
  }

  // Videos
  const v = $("#videoGrid");
  if (v) {
    v.innerHTML = C.videos.map((x, i) => `
      <button type="button" class="vid${i === 0 ? " big" : ""}" data-id="${esc(x.id)}" aria-label="Ver ${esc(x.t)}">
        <img src="https://i.ytimg.com/vi/${esc(x.id)}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360">
        <span class="vid-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="vid-in"><b>${esc(x.t)}</b><small>${esc(x.d)}</small></span>
      </button>`).join("");
    const modal = $("#vidModal"), frame = $("#vidFrame");
    const close = () => { modal.hidden = true; frame.innerHTML = ""; document.documentElement.classList.remove("vid-open"); };
    v.addEventListener("click", (e) => {
      const b = e.target.closest(".vid"); if (!b) return;
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.id)}?autoplay=1&rel=0" title="Video de Cartel Music" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      modal.hidden = false; document.documentElement.classList.add("vid-open");
      $("#vidClose").focus();
    });
    $("#vidClose").addEventListener("click", close);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) close(); });
  }

  // Noticias
  const n = $("#newsGrid");
  if (n) n.innerHTML = C.noticias.map((x) => `
    <a class="news" href="${esc(x.href)}"${ext(x.href)}>
      <span class="news-img"><img src="${esc(x.img)}" alt="" loading="lazy" width="640" height="400"></span>
      <span class="news-meta"><i>${esc(x.cat)}</i>${esc(x.f)}</span>
      <b>${esc(x.t)}</b>
      <span class="news-d">${esc(x.d)}</span>
      <u>Leer más</u>
    </a>`).join("");

  // Grupo
  const g = $("#groupGrid");
  if (g) g.innerHTML = C.grupo.map((x, i) => `
    <a class="div3d" href="${esc(x.href)}"${ext(x.href)} style="--i:${i}">
      <span class="div-logo"><img src="${esc(x.logo)}" alt="" loading="lazy" width="80" height="90"></span>
      <span class="div-r">${esc(x.r)}</span>
      <b>${esc(x.n)}</b>
      <span class="div-d">${esc(x.d)}</span>
      <span class="div-go" aria-hidden="true">→</span>
    </a>`).join("");

  // Historia
  const h = $("#historyList");
  if (h) h.innerHTML = C.historia.map(([y, t]) => `<li><b>${esc(y)}</b><span>${esc(t)}</span></li>`).join("");
  const gl = $("#genreLine");
  if (gl) gl.innerHTML = C.generos.map((x) => `<span>${esc(x)}</span>`).join("");

  // Redes
  const r = $("#socialRow");
  if (r) r.innerHTML = C.redes.map(([name, href]) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(name)} <i aria-hidden="true">↗</i></a>`).join("");

  // Demos: todos los botones de enviar demo llevan al portal nuevo
  for (const a of document.querySelectorAll('a[href="#demos"].nav-cta, .demo-portal')) { a.href = C.demosUrl; a.target = "_blank"; a.rel = "noopener"; }

  // ── Motion ──
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST || reduced) return;
  gsap.registerPlugin(ST);
  const E = "expo.out";
  gsap.from(".ft-art", { rotateY: -24, rotateX: 8, scale: .9, opacity: 0, duration: 1.4, ease: E, scrollTrigger: { trigger: "#destacado", start: "top 80%" } });
  gsap.from(".ft-copy > *", { y: 40, opacity: 0, duration: 1.1, stagger: .08, ease: E, scrollTrigger: { trigger: "#destacado", start: "top 75%" } });
  gsap.to(".ft-art img", { yPercent: -8, ease: "none", scrollTrigger: { trigger: "#destacado", start: "top bottom", end: "bottom top", scrub: true } });
  gsap.from(".vid", { y: 60, opacity: 0, rotateX: -18, duration: 1.1, stagger: .07, ease: E, scrollTrigger: { trigger: "#videoGrid", start: "top 85%" } });
  gsap.from(".news", { y: 50, opacity: 0, duration: 1, stagger: .08, ease: E, scrollTrigger: { trigger: "#newsGrid", start: "top 85%" } });
  gsap.from(".div3d", { y: 70, z: -160, rotateY: (i) => (i % 2 ? 16 : -16), opacity: 0, duration: 1.2, stagger: .07, ease: E, scrollTrigger: { trigger: "#groupGrid", start: "top 85%" } });
  gsap.from("#historyList li", { x: -40, opacity: 0, duration: .9, stagger: .1, ease: E, scrollTrigger: { trigger: "#historyList", start: "top 85%" } });
  gsap.to("#genreLine", { xPercent: -50, duration: 28, ease: "none", repeat: -1 });

  // Inclinación 3D al pasar el mouse (tarjetas del grupo, noticias y portada destacada)
  if (matchMedia("(pointer: fine)").matches) {
    for (const el of document.querySelectorAll(".div3d, .news, .ft-art")) {
      const max = el.classList.contains("ft-art") ? 10 : 7;
      el.addEventListener("pointermove", (e) => {
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
        gsap.to(el, { rotateY: x * max, rotateX: -y * max, transformPerspective: 900, duration: .5, ease: "power3.out" });
        el.style.setProperty("--mx", `${(x + .5) * 100}%`); el.style.setProperty("--my", `${(y + .5) * 100}%`);
      });
      el.addEventListener("pointerleave", () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: .9, ease: "elastic.out(1,.5)" }));
    }
  }
})();
