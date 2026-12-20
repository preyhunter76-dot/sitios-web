// Cartel Music Publishing · contenido, globo 3D y motion. Datos reales del Cerebro Central (módulos 07, 12 y 24).
const CM = "https://cartel-music.vercel.app";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

const SERVICES = [
  ["◎", "Administración editorial", "Gestionamos tus obras ante las sociedades de gestión y plataformas para que cada uso quede registrado a tu nombre."],
  ["✎", "Registro de obras", "Registro en DNDA, SAYCO o tu sociedad (ASCAP, BMI, SGAE…), códigos ISWC y split sheets firmados por todos los autores."],
  ["$", "Recaudo de regalías", "Ejecución pública, derechos mecánicos y digitales (incluida The MLC en Estados Unidos): que el dinero de tus obras llegue."],
  ["▶", "Sync y licencias", "Tu música en cine, series, publicidad, videojuegos y contenido digital, con licencias claras y negociadas."],
  ["★", "Desarrollo de compositores", "A&R editorial: sesiones de composición, colaboraciones y un plan para que tu catálogo crezca."],
  ["⌁", "Auditoría de catálogo", "Revisamos tus créditos, splits y registros para encontrar lo que hoy no se está cobrando."],
];
const STEPS = [
  ["01", "Firmamos", "Un acuerdo editorial claro: qué obras, por cuánto tiempo y qué porcentaje corresponde a cada parte."],
  ["02", "Registramos", "Cada obra con sus autores, porcentajes y códigos en las sociedades y bases de datos que pagan."],
  ["03", "Recaudamos", "Regalías de ejecución, mecánicas, digitales y de sincronización, en Colombia y en el exterior."],
  ["04", "Te reportamos", "Estados de cuenta con el detalle de lo que generó cada obra, y tus pagos."],
];
const RELEASES = [
  ["Golden Boy", "Prey Hunter · Álbum · 2026", "golden-boy"], ["Serenno", "Álbum · 2026", "serenno"],
  ["Vacaciones Con Pablo", "Prey Hunter · 2025", "vacaciones-con-pablo"], ["Antava", "Disoft feat. Prey Hunter · 2023", "antava"],
  ["Karely", "Cartel Music · 2023", "karely"], ["Lele", "Felipe Vasquez Dj feat. Disoft, Prey Hunter · 2023", "lele"],
  ["Hey Mambo", "Prey Hunter feat. Cartel Music · 2024", "hey-mambo"], ["Origen de los Tambores", "EP · 2025", "origen-de-los-tambores"],
];
const HOUSES = [
  { id: "cartel-music-publishing", n: "Cartel Music Publishing", r: "Editorial principal", logo: `${CM}/img/logos/cartel-music-sm.png`,
    d: "La editorial de Cartel Music Group. Administra las obras del catálogo del sello y de los compositores que firman con nosotros.",
    items: ["Obras del catálogo de Cartel Music", "Compositores y productores que firmen con la editorial", "Sync para el catálogo completo"] },
  { id: "salsafro", n: "Salsafro Publishing", r: "Editorial asociada", logo: `${CM}/img/logos/salsafro-sm.png`,
    d: "El hogar editorial del género Salsafro: Afro House, salsa y percusión del Pacífico colombiano, creado en Cali.",
    items: ["Obras del género Salsafro", "Álbumes Serenno y Golden Boy", "Compositores del Pacífico colombiano"] },
  { id: "prey-hunter", n: "Prey Hunter Publishing", r: "Editorial asociada", logo: `${CM}/img/logos/prey-hunter-sm.png`,
    d: "Las obras de Diego Alexander Gasca Martínez, Prey Hunter, como compositor y productor: más de 140 créditos acreditados.",
    items: ["Compositor afiliado a ASCAP", "IPI de compositor registrado", "Catálogo desde 2014"] },
];
const NEWS = [
  ["Dic 2026", "Nace Cartel Music Publishing", "La editorial de Cartel Music Group inicia operaciones junto a Salsafro Publishing y Prey Hunter Publishing.", "#editoriales"],
  ["Dic 2026", "Primer paso: registrar el catálogo propio", "La prioridad es registrar las obras con más reproducciones del grupo y sus splits firmados.", "#servicios"],
  ["Dic 2026", "Portal de demos abierto", "Compositores y artistas envían su música al sello con ficha completa en cartel-music-demos.vercel.app.", "https://cartel-music-demos.vercel.app"],
];

// ── Render ──
$("#services").innerHTML = SERVICES.map(([i, t, d]) => `<article class="card"><span class="ico" aria-hidden="true">${i}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></article>`).join("");
$("#steps").innerHTML = STEPS.map(([n, t, d]) => `<li><span>${n}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></li>`).join("");
$("#releases").innerHTML = RELEASES.map(([t, a, img]) => `<a class="rel" href="${CM}/#lanzamientos" target="_blank" rel="noopener"><span class="rel-img"><img src="${CM}/img/covers/${img}.webp" alt="Portada de ${esc(t)}" loading="lazy" width="400" height="400"></span><b>${esc(t)}</b><small>${esc(a)}</small></a>`).join("");
$("#rosterGrid").innerHTML = `
  <article class="person"><span class="avatar"><img src="${CM}/img/artistas/prey-hunter.webp" alt="Prey Hunter" loading="lazy" width="400" height="400"></span>
    <div><p class="k">Compositor y productor</p><h3>Prey Hunter</h3><p>Diego Alexander Gasca Martínez. Fundador de Cartel Music y creador del Salsafro. Más de 140 créditos como compositor.</p>
    <a class="more" href="https://prey-hunter.vercel.app" target="_blank" rel="noopener">Perfil del artista ↗</a></div></article>
  <a class="person join" href="#contacto"><span class="avatar plus" aria-hidden="true">+</span>
    <div><p class="k">Convocatoria abierta</p><h3>Tu catálogo aquí</h3><p>Compositores y productores de Salsafro, Afro House, House, Tech House, Deep House, Freseo y Guaracha.</p><span class="more">Escríbenos →</span></div></a>`;
$("#houses").innerHTML = HOUSES.map((h) => `
  <article class="house" id="${h.id}">
    <span class="house-logo"><img src="${h.logo}" alt="" loading="lazy" width="80" height="90"></span>
    <p class="k">${esc(h.r)}</p><h3>${esc(h.n)}</h3><p>${esc(h.d)}</p>
    <ul>${h.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
  </article>`).join("");
$("#news").innerHTML = NEWS.map(([f, t, d, href]) => `<a class="item" href="${href}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}><small>${esc(f)}</small><b>${esc(t)}</b><span>${esc(d)}</span><u>Leer más</u></a>`).join("");
const wa = (txt) => `https://wa.me/573163136529?text=${encodeURIComponent(txt)}`;
$("#contactActions").innerHTML = `
  <a class="cbox" href="${wa("Hola, quiero hablar con Cartel Music Publishing sobre mi catálogo.")}" target="_blank" rel="noopener"><b>Soy compositor o productor</b><span>Registro y administración de mi catálogo</span><i>WhatsApp →</i></a>
  <a class="cbox" href="mailto:prey-hunter-oficial@hotmail.com?subject=${encodeURIComponent("Licencia sync · Cartel Music Publishing")}"><b>Necesito una licencia sync</b><span>Cine, series, publicidad o videojuegos</span><i>Correo →</i></a>
  <a class="cbox" href="https://cartel-music-demos.vercel.app" target="_blank" rel="noopener"><b>Quiero enviar una canción</b><span>Portal de demos de Cartel Music</span><i>Portal →</i></a>`;
$("#year").textContent = new Date().getFullYear();

// ── Menú móvil ──
const burger = $("#burger"), links = $("#links");
burger.addEventListener("click", () => { const open = burger.getAttribute("aria-expanded") !== "true"; burger.setAttribute("aria-expanded", String(open)); links.classList.toggle("open", open); });
links.addEventListener("click", (e) => { if (e.target.closest("a")) { burger.setAttribute("aria-expanded", "false"); links.classList.remove("open"); } });

// ── Títulos rotativos de la portada ──
const slides = [...document.querySelectorAll(".slide")];
let si = 0;
if (!reduced) setInterval(() => { slides[si].classList.remove("on"); si = (si + 1) % slides.length; slides[si].classList.add("on"); }, 3800);

// ── Barra de progreso y menú sólido ──
addEventListener("scroll", () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $("#bar").style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  $("#nav").classList.toggle("solid", scrollY > 40);
}, { passive: true });

// ── Motion (GSAP) ──
const gsap = window.gsap, ST = window.ScrollTrigger;
if (gsap && ST && !reduced) {
  gsap.registerPlugin(ST);
  const E = "expo.out";
  gsap.from(".hero-copy > *", { y: 40, opacity: 0, filter: "blur(8px)", duration: 1.3, stagger: .12, ease: E, delay: .1 });
  for (const h of document.querySelectorAll(".head")) gsap.from(h.children, { y: 50, opacity: 0, duration: 1.1, stagger: .08, ease: E, scrollTrigger: { trigger: h, start: "top 85%" } });
  gsap.from(".card", { y: 70, z: -150, rotateY: (i) => (i % 2 ? 14 : -14), opacity: 0, duration: 1.2, stagger: .07, ease: E, scrollTrigger: { trigger: "#services", start: "top 82%" } });
  gsap.from(".steps li", { y: 50, opacity: 0, duration: 1, stagger: .12, ease: E, scrollTrigger: { trigger: "#steps", start: "top 82%" } });
  gsap.from(".rel", { y: 60, rotateX: -20, opacity: 0, duration: 1.1, stagger: .06, ease: E, scrollTrigger: { trigger: "#releases", start: "top 85%" } });
  gsap.from(".person, .house, .item, .cbox", { y: 50, opacity: 0, duration: 1, stagger: .08, ease: E, scrollTrigger: { trigger: "#roster", start: "top 80%" } });
  gsap.to(".globe", { yPercent: 18, opacity: .35, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  if (matchMedia("(pointer: fine)").matches) {
    for (const el of document.querySelectorAll(".card, .house, .rel, .cbox")) {
      el.addEventListener("pointermove", (e) => {
        const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
        gsap.to(el, { rotateY: x * 8, rotateX: -y * 8, transformPerspective: 900, duration: .5, ease: "power3.out" });
        el.style.setProperty("--mx", `${(x + .5) * 100}%`); el.style.setProperty("--my", `${(y + .5) * 100}%`);
      });
      el.addEventListener("pointerleave", () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: .9, ease: "elastic.out(1,.5)" }));
    }
  }
}

// ── Globo 3D: la red de derechos alrededor del mundo ──
async function globe() {
  const canvas = $("#globe");
  try {
    const t = document.createElement("canvas");
    if (!(t.getContext("webgl2") || t.getContext("webgl"))) throw 0;
    const THREE = await import("three");
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
    camera.position.set(0, 0, 7.2);
    const group = new THREE.Group();
    scene.add(group);
    // Puntos sobre la esfera (distribución de Fibonacci)
    const N = reduced ? 900 : 2400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    const green = new THREE.Color("#00ff7b"), gold = new THREE.Color("#f5c542"), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
      pos.set([Math.cos(th) * r * 2.2, y * 2.2, Math.sin(th) * r * 2.2], i * 3);
      c.copy(green).lerp(gold, Math.random() < .12 ? 1 : 0); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    group.add(new THREE.Points(g, new THREE.PointsMaterial({ size: .028, vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false })));
    // Anillos orbitales y arcos de «recaudo» entre ciudades
    for (let k = 0; k < 3; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6 + k * .28, .006, 8, 220), new THREE.MeshBasicMaterial({ color: k === 1 ? gold : green, transparent: true, opacity: .45 - k * .1 }));
      ring.rotation.set(Math.PI / 2 + k * .35, k * .5, 0);
      group.add(ring);
    }
    const toV = (lat, lon) => { const p = (90 - lat) * Math.PI / 180, l = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-2.2 * Math.sin(p) * Math.cos(l), 2.2 * Math.cos(p), 2.2 * Math.sin(p) * Math.sin(l)); };
    const cali = toV(3.45, -76.53);
    const cities = [[-33.45, -70.66], [40.71, -74.0], [40.42, -3.7], [19.43, -99.13], [51.5, -0.12], [-23.55, -46.63]];
    const arcs = [];
    for (const [la, lo] of cities) {
      const end = toV(la, lo), mid = cali.clone().add(end).multiplyScalar(.5).normalize().multiplyScalar(3.1);
      const curve = new THREE.QuadraticBezierCurve3(cali, mid, end);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)), new THREE.LineBasicMaterial({ color: gold, transparent: true, opacity: .75 }));
      line.geometry.setDrawRange(0, 0);
      group.add(line); arcs.push(line);
    }
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.06, 16, 16), new THREE.MeshBasicMaterial({ color: green }));
    dot.position.copy(cali); group.add(dot);
    group.rotation.set(.25, 1.25, 0);
    let mx = 0, my = 0;
    addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, { passive: true });
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      group.position.x = w < 820 ? 0 : 1.9; group.position.y = w < 820 ? 1.5 : 0; group.scale.setScalar(w < 820 ? .62 : .82);
    };
    addEventListener("resize", resize); resize();
    let visible = true, last = performance.now(), slow = 0;
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    const clock = new THREE.Clock();
    (function loop(now) {
      const raf = requestAnimationFrame(loop);
      if (!visible) { last = now || performance.now(); return; }
      const t2 = clock.getElapsedTime();
      group.rotation.y += reduced ? .0008 : .0022;
      group.rotation.x += ((.25 + my * .3) - group.rotation.x) * .04;
      camera.position.x += (mx * .8 - camera.position.x) * .04;
      arcs.forEach((a, i) => a.geometry.setDrawRange(0, Math.floor(((Math.sin(t2 * .6 - i * .7) + 1) / 2) * 61)));
      renderer.render(scene, camera);
      // Si el equipo no da abasto, el globo se queda quieto en vez de trabar la página.
      if (now && now - last > 60) { if (++slow > 40) cancelAnimationFrame(raf); } else slow = Math.max(0, slow - 1);
      last = now || performance.now();
    })();
  } catch {
    canvas.remove();
  }
}
globe();
