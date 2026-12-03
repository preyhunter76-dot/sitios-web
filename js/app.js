import { createScene } from "./scene.js";
import { initDownloads, download, togglePick, pickMany, openPack, closePack, isFree, isPicked } from "./descargas.js";

const API = (window.PHD_API || "api").replace(/\/+$/, "");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const params = new URLSearchParams(location.search);
const state = {
  settings: null, tracks: [], room: null, genre: "", q: "", sort: "new",
  cart: read("phd-cart", []), likes: read("phd-likes", []), token: read("phd-token", ""),
  current: null, queue: [], me: null, drawer: null, chatTrack: null,
};

// Enlace privado para recuperar la conversación en otro equipo (#mi=…); no viaja al servidor en la dirección.
const mine = /[#&]mi=([0-9a-f]{64})/.exec(location.hash);
if (mine) { state.token = mine[1]; write("phd-token", state.token); history.replaceState(null, "", location.pathname + location.search); }

async function api(route, body) {
  let r;
  try {
    r = await fetch(`${API}/${route}`, {
      method: body ? "POST" : "GET",
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(state.token ? { "x-fan": state.token } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error("Sin conexión. Revisa tu internet."); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { state.token = ""; localStorage.removeItem("phd-token"); }
  if (!r.ok) throw new Error(data.error || "Algo falló. Inténtalo de nuevo.");
  return data;
}

let toastTimer;
function toast(text) {
  const t = $("#toast");
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

const money = (n) => `${state.settings.currency} ${Number(n).toLocaleString("es-CO")}`;
const priceFor = (t, id) => Number(t.prices?.[id]) || state.settings.licenses.find((l) => l.id === id)?.price || 0;
const fromPrice = (t) => Math.min(...state.settings.licenses.map((l) => priceFor(t, l.id)));
const byId = (id) => state.tracks.find((t) => t.id === id);
const SALE = { disponible: "Disponible", reservado: "Reservado", vendido: "Vendido", escuchar: "A consultar" };
let shown = 24;

// ── Catálogo ───────────────────────────────────────────────────────────────
function visibleTracks() {
  const q = state.q.toLowerCase();
  let list = state.tracks.filter((t) => (!state.genre || t.genre === state.genre) && (!q || `${t.title} ${t.subtitle} ${t.genre} ${t.bpm || ""} ${t.key}`.toLowerCase().includes(q)));
  if (state.sort === "plays") list = [...list].sort((a, b) => b.plays - a.plays);
  if (state.sort === "bpm") list = [...list].sort((a, b) => (a.bpm || 999) - (b.bpm || 999));
  if (state.sort === "likes") list = list.filter((t) => state.likes.includes(t.id));
  return list;
}

function card(t) {
  const inCart = state.cart.some((c) => c.id === t.id);
  return `<article class="card" data-id="${esc(t.id)}">
    <div class="art">
      <img src="${esc(t.cover)}" alt="" loading="lazy">
      <span class="tag ${esc(t.sale)}">${SALE[t.sale] || ""}</span>
      <button class="heart ${state.likes.includes(t.id) ? "on" : ""}" data-act="like" aria-label="Favorita" aria-pressed="${state.likes.includes(t.id)}">♥</button>
      <h3 class="art-title">${esc(t.title)}</h3>
      <button class="play" data-act="play" aria-label="Escuchar ${esc(t.title)}"><svg viewBox="0 0 24 24"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button>
    </div>
    <div class="card-body">
      <p class="who">${esc(t.subtitle || "Prey Hunter")}</p>
      <div class="meta">${[t.genre, t.bpm && `${t.bpm} BPM`, t.key, t.duration && time(t.duration)].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("")}</div>
      <div class="card-foot">
        ${t.sale === "disponible" ? `<span class="price"><small>desde</small>${esc(money(fromPrice(t)))}</span>` : `<span class="muted">${SALE[t.sale]}</span>`}
        <div class="icons">
          <button class="icon-btn" data-act="ask" title="Preguntarle a Prey por esta canción" aria-label="Preguntar">💬</button>
          <button class="icon-btn" data-act="share" title="Compartir" aria-label="Compartir">↗</button>
          ${t.sale !== "vendido" ? `<button class="btn small" data-act="add">${inCart ? "En carrito ✓" : "Añadir"}</button>` : ""}
        </div>
      </div>
      ${isFree(t) ? `<div class="card-dl">
        <button class="btn small ghost" data-act="download" aria-label="Descargar ${esc(t.title)}"><svg viewBox="0 0 24 24"><path d="M11 4h2v9l3.5-3.5 1.4 1.4L12 16.8l-5.9-5.9 1.4-1.4L11 13zM5 18h14v2H5z"/></svg> Descargar</button>
        <button class="pick ${isPicked(t.id) ? "on" : ""}" data-act="pick" aria-pressed="${isPicked(t.id)}">${isPicked(t.id) ? "✓ En el pack" : "+ Pack"}</button>
      </div>` : ""}
    </div>
  </article>`;
}

function renderGrid(animate = false) {
  const list = visibleTracks();
  if (animate) shown = 24;
  $("#grid").innerHTML = list.slice(0, shown).map(card).join("");
  $("#more").hidden = list.length <= shown;
  $("#more").textContent = `Ver más (${list.length - shown})`;
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  empty.textContent = state.sort === "likes" ? "Todavía no marcas favoritas." : state.tracks.length ? "No hay canciones con ese filtro." : "Muy pronto: los primeros demos están saliendo del estudio.";
  markPlaying();
  if (animate && window.gsap) gsap.from("#grid .card", { opacity: 0, y: 50, duration: 0.7, stagger: 0.06, ease: "power3.out", clearProps: "opacity,transform" });
}

function renderChips() {
  const genres = [...new Set(state.tracks.map((t) => t.genre).filter(Boolean))];
  $("#chips").innerHTML = genres.length ? ["", ...genres].map((g) => `<button class="chip ${state.genre === g ? "on" : ""}" data-genre="${esc(g)}">${esc(g || "Todo")}</button>`).join("") : "";
}

function renderStatic() {
  const s = state.settings;
  $("#headline").textContent = s.headline;
  $("#intro-text").textContent = s.intro;
  $("#bio").textContent = s.bio;
  $("#licenses").innerHTML = s.licenses.map((l) => `<div class="license reveal"><h3>${esc(l.name)}</h3><span class="price"><small>desde</small>${esc(money(l.price))}</span><p>${esc(l.desc)}</p></div>`).join("");
  const links = [["Instagram", s.instagram], ["TikTok", s.tiktok], ["Spotify", s.spotify], ["YouTube", s.youtube]].filter(([, u]) => /^https:\/\//.test(u));
  if (s.whatsapp) links.push(["WhatsApp", `https://wa.me/${s.whatsapp}`]);
  $("#socials").innerHTML = links.map(([n, u]) => `<a class="pill" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("");
  $("#privacy").append(` Correo: ${s.email}`);
  if (state.room) {
    const box = $("#sala");
    box.hidden = false;
    box.innerHTML = `<p class="kicker">Sala privada${state.room.guest ? ` · para ${esc(state.room.guest)}` : ""}</p><h3>${esc(state.room.title)}</h3><p>${esc(state.room.greeting)}</p>`;
    $("#kicker").textContent = "Invitación privada";
  }
}

// ── Reproductor ────────────────────────────────────────────────────────────
const audio = $("#audio");
let ctx, analyser, bins;
function wireAnalyser() {
  if (ctx) { void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    ctx.createMediaElementSource(audio).connect(analyser);
    analyser.connect(ctx.destination);
    bins = new Uint8Array(analyser.frequencyBinCount);
  } catch { ctx = null; }
}
const level = () => {
  if (!analyser || audio.paused) return 0;
  analyser.getByteFrequencyData(bins);
  let s = 0;
  for (let i = 0; i < 10; i++) s += bins[i];
  return Math.pow(s / 2550, 2);
};

let counted = "";
function play(id) {
  const t = byId(id);
  if (!t) return;
  wireAnalyser();
  if (state.current === id) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  state.current = id;
  state.queue = visibleTracks().map((x) => x.id);
  if (!state.queue.includes(id)) state.queue = state.tracks.map((x) => x.id);
  audio.src = t.audio;
  audio.play().catch(() => toast("Toca de nuevo para reproducir."));
  $("#player").hidden = false;
  $("#p-img").src = t.cover;
  $("#p-title").textContent = t.title;
  $("#p-sub").textContent = [t.subtitle, t.genre].filter(Boolean).join(" · ");
  $("#p-dur").textContent = time(t.duration || 0);
  $("#p-add").hidden = t.sale === "vendido";
  $("#p-download").hidden = !isFree(t);
  updateAddButton();
  updateCinema();
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.subtitle || "Prey Hunter", album: "Prey Hunter Demos", artwork: [{ src: new URL(t.cover, location.href).href }] });
  history.replaceState(null, "", `${location.pathname}${state.room ? `?sala=${state.room.id}&` : "?"}t=${id}`);
}
function step(d) {
  const i = state.queue.indexOf(state.current);
  const next = state.queue[(i + d + state.queue.length) % state.queue.length];
  if (next && next !== state.current) play(next);
  else { audio.currentTime = 0; audio.play().catch(() => {}); }
}
function markPlaying() {
  $$(".card").forEach((c) => { c.classList.toggle("playing", c.dataset.id === state.current); c.classList.toggle("on", !audio.paused); });
  $("#player").classList.toggle("on", !audio.paused);
  $("#c-vinyl").classList.toggle("on", !audio.paused);
}
const updateAddButton = () => { $("#p-add").textContent = state.cart.some((c) => c.id === state.current) ? "En carrito ✓" : "Añadir"; };

audio.addEventListener("play", markPlaying);
audio.addEventListener("pause", markPlaying);
audio.addEventListener("ended", () => step(1));
audio.addEventListener("error", () => { if (audio.src) toast("No se pudo cargar este audio."); });
audio.addEventListener("timeupdate", () => {
  $("#p-now").textContent = time(audio.currentTime);
  if (audio.currentTime > 20 && counted !== state.current) { counted = state.current; api("play", { id: state.current }).catch(() => {}); }
});
audio.addEventListener("contextmenu", (e) => e.preventDefault());

function drawWave() {
  const c = $("#p-canvas");
  const t = byId(state.current);
  if (!t || !c.clientWidth) return;
  const w = c.clientWidth, h = c.clientHeight, dpr = devicePixelRatio || 1;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const peaks = t.peaks.length ? t.peaks : Array(100).fill(40);
  const n = Math.min(peaks.length, Math.floor(w / 4));
  const done = audio.currentTime / (audio.duration || t.duration || 1);
  const grad = g.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, "#ff2f3f"); grad.addColorStop(1, "#ff2d87");
  for (let i = 0; i < n; i++) {
    const bh = Math.max(2, (peaks[Math.floor((i / n) * peaks.length)] / 100) * h);
    g.fillStyle = i / n <= done ? grad : "rgba(255,255,255,.22)";
    g.fillRect((i * w) / n, (h - bh) / 2, Math.max(1.5, w / n - 1.5), bh);
  }
}
function seek(e) {
  const r = $("#p-canvas").getBoundingClientRect();
  if (audio.duration) audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration;
}

function drawCinema() {
  const c = $("#c-canvas");
  if (c.width !== innerWidth) { c.width = innerWidth; c.height = innerHeight; }
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  if (!analyser) return;
  analyser.getByteFrequencyData(bins);
  const n = 64, w = c.width / (n * 2);
  g.fillStyle = "rgba(255,45,135,.5)";
  for (let i = 0; i < n; i++) {
    const h = (bins[i] / 255) ** 2 * c.height * 0.3;
    g.fillRect(c.width / 2 + i * w, c.height - h, w - 3, h);
    g.fillRect(c.width / 2 - (i + 1) * w, c.height - h, w - 3, h);
  }
}
function updateCinema() {
  const t = byId(state.current);
  if (!t) return;
  $("#c-img").src = t.cover;
  $("#c-bg").style.backgroundImage = `url("${t.cover.replace(/"/g, "%22")}")`;
  $("#c-title").textContent = t.title;
  $("#c-sub").textContent = [t.subtitle, t.genre, t.bpm && `${t.bpm} BPM`].filter(Boolean).join(" · ");
  $("#c-story").textContent = t.story || "";
}
(function tick() {
  if (state.current && !document.hidden) { drawWave(); if (!$("#cinema").hidden) drawCinema(); }
  requestAnimationFrame(tick);
})();

// ── Carrito y favoritas ────────────────────────────────────────────────────
function saveCart() {
  write("phd-cart", state.cart);
  const b = $("#cart-badge");
  b.hidden = !state.cart.length;
  b.textContent = state.cart.length;
  updateAddButton();
  $$(".card").forEach((c) => { const btn = $('[data-act="add"]', c); if (btn) btn.textContent = state.cart.some((x) => x.id === c.dataset.id) ? "En carrito ✓" : "Añadir"; });
}
function addToCart(id) {
  if (state.cart.some((c) => c.id === id)) return openDrawer("cart");
  state.cart.push({ id, license: state.settings.licenses[0].id });
  saveCart();
  toast(`«${byId(id).title}» está en tu carrito`);
  window.gsap?.fromTo("#btn-cart", { scale: 1.18 }, { scale: 1, duration: 0.5, ease: "elastic.out(1,.4)" });
}
function like(id) {
  const on = !state.likes.includes(id);
  state.likes = on ? [...state.likes, id] : state.likes.filter((x) => x !== id);
  write("phd-likes", state.likes);
  if (on) api("like", { id }).catch(() => {});
  const btn = $(`.card[data-id="${id}"] .heart`);
  btn?.classList.toggle("on", on);
  btn?.setAttribute("aria-pressed", on);
}
async function share(id) {
  const base = state.settings.publicUrl || location.origin + location.pathname;
  const url = new URL(base);
  if (state.room) url.searchParams.set("sala", state.room.id);
  if (id) url.searchParams.set("t", id);
  const title = id ? `${byId(id).title} · Prey Hunter Demos` : "Prey Hunter Demos";
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title, url: url.href });
    else { await navigator.clipboard.writeText(url.href); toast("Enlace copiado"); }
  } catch (e) { if (e.name !== "AbortError") prompt("Copia el enlace:", url.href); }
}

// Marca en las tarjetas lo que ya está en el pack de descarga.
function markPicks() {
  $$('.card [data-act="pick"]').forEach((b) => {
    const on = isPicked(b.closest(".card").dataset.id);
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    b.textContent = on ? "✓ En el pack" : "+ Pack";
  });
}

// ── Panel lateral ──────────────────────────────────────────────────────────
let poll;
function openDrawer(view, extra) {
  state.drawer = view;
  if (extra !== undefined) state.chatTrack = extra;
  $("#drawer").hidden = $("#shade").hidden = false;
  document.body.style.overflow = "hidden";
  clearInterval(poll);
  if (view === "cart") renderCart();
  else { void renderSpace(view); poll = setInterval(() => refreshMe(), 12000); }
}
function closeDrawer() {
  $("#drawer").hidden = $("#shade").hidden = true;
  document.body.style.overflow = "";
  state.drawer = null;
  clearInterval(poll);
}

function renderCart() {
  const body = $("#d-body");
  state.cart = state.cart.filter((c) => byId(c.id));
  saveCart();
  if (!state.cart.length) {
    body.innerHTML = `<h3>Tu carrito</h3><p class="muted">Está vacío. Escucha el catálogo y añade las canciones que quieras.</p><br><button class="btn" data-go="catalogo">Ver catálogo</button>`;
    return;
  }
  const priced = state.cart.filter((c) => byId(c.id).sale === "disponible");
  const total = priced.reduce((s, c) => s + priceFor(byId(c.id), c.license), 0);
  // La compra directa solo se ofrece si todo lo de la lista está en venta.
  const pays = priced.length === state.cart.length ? state.settings.payments : [];
  body.innerHTML = `<h3>Tu selección</h3>
    ${state.cart.map((c) => { const t = byId(c.id); return `<div class="item" data-id="${esc(c.id)}">
      <img src="${esc(t.cover)}" alt="">
      <div><b>${esc(t.title)}</b>${t.sale === "disponible" ? `<select aria-label="Licencia">${state.settings.licenses.map((l) => `<option value="${esc(l.id)}" ${l.id === c.license ? "selected" : ""}>${esc(l.name)} · ${esc(money(priceFor(t, l.id)))}</option>`).join("")}</select>` : `<p class="muted">A consultar con Prey</p>`}</div>
      <button class="remove">Quitar</button></div>`; }).join("")}
    <div class="total"><span class="muted">${state.cart.length} ${state.cart.length === 1 ? "canción" : "canciones"}${priced.length ? " · total estimado" : ""}</span><b>${priced.length ? esc(money(total)) : "Por acordar"}</b></div>
    <form id="checkout">
      <label>Mensaje para Prey (opcional)<textarea name="note" rows="3" maxlength="800" placeholder="¿Para qué la quieres? ¿Alguna pregunta?"></textarea></label>
      ${pays.length ? `<h4>Medio de pago</h4><div class="pay">${pays.map((p, i) => `<label><input type="radio" name="method" value="${esc(p.id)}" ${i ? "" : "checked"}>${esc(p.name)}</label>`).join("")}</div>
      <label class="check"><input type="checkbox" name="terms"><span>Entiendo que la entrega se hace cuando se confirme el pago y que el uso queda sujeto a las condiciones de la licencia que firmemos.</span></label>` : ""}
      <p class="error" id="c-error"></p>
      ${pays.length ? `<button class="btn block" value="compra">Comprar ahora</button>` : ""}
      <button class="btn ghost block" value="consulta">Enviar mi selección y conversar</button>
      ${state.cart.some((c) => isFree(byId(c.id))) ? `<button type="button" class="pill" style="justify-content:center" data-pack-cart>Descargar estas canciones</button>` : ""}
      ${state.settings.whatsapp ? `<a class="pill" style="justify-content:center" id="wa-cart" target="_blank" rel="noopener">Enviarla por WhatsApp</a>` : ""}
    </form>`;
  const wa = $("#wa-cart");
  if (wa) wa.href = `https://wa.me/${state.settings.whatsapp}?text=${encodeURIComponent(`Hola Prey, me interesa esta selección de Prey Hunter Demos:\n${state.cart.map((c) => `• ${byId(c.id).title} (${byId(c.id).sale === "disponible" ? state.settings.licenses.find((l) => l.id === c.license)?.name : "a consultar"})`).join("\n")}`)}`;
}

async function sendOrder(form, kind) {
  const error = $("#c-error");
  const data = new FormData(form);
  const payload = { kind, items: state.cart, method: data.get("method"), note: data.get("note"), terms: data.get("terms") === "on" };
  if (kind === "compra" && !payload.terms) { error.textContent = "Marca la casilla de condiciones para comprar."; return; }
  if (!state.token) { state.pending = { kind: "order", payload }; return openDrawer("orders"); }
  await submitOrder(payload);
}
async function submitOrder(payload) {
  try {
    const { order } = await api("order", payload);
    state.cart = [];
    saveCart();
    toast(`Pedido ${order.code} enviado`);
    openDrawer("orders");
  } catch (e) {
    const error = $("#c-error");
    if (error) error.textContent = e.message; else toast(e.message);
  }
}

const STATES = { nuevo: "Recibido", esperando_pago: "Esperando pago", pago_reportado: "Pago en revisión", pagado: "Pagado", entregado: "Entregado", cancelado: "Cancelado" };
const when = (iso) => new Date(iso).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function renderRegister() {
  $("#d-body").innerHTML = `<div class="who-head"><img src="assets/portrait-prey-hunter.webp" alt=""><div><b>Prey Hunter</b><p class="muted">Conversación directa y privada</p></div></div>
    <h3>${state.pending ? "Un paso más" : "Preséntate"}</h3>
    <p class="muted">Dime quién eres para poder responderte. Sin contraseñas.</p><br>
    <form id="register">
      <label>Nombre<input name="name" required maxlength="80" autocomplete="name"></label>
      <label>WhatsApp (con indicativo)<input name="phone" maxlength="25" autocomplete="tel" placeholder="+57 300 000 0000"></label>
      <label>Correo<input name="email" type="email" maxlength="120" autocomplete="email"></label>
      <label>País o ciudad<input name="country" maxlength="60" autocomplete="country-name"></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off">
      <label class="check"><input type="checkbox" name="consent" required><span>Autorizo a Prey Hunter a usar estos datos para responderme y gestionar mis pedidos (Ley 1581 de 2012).</span></label>
      <label class="check"><input type="checkbox" name="news"><span>Quiero enterarme de nuevos demos y lanzamientos.</span></label>
      <p class="error" id="r-error"></p>
      <button class="btn block">Entrar al círculo</button>
    </form>`;
}

async function renderSpace(view) {
  if (!state.token) return renderRegister();
  const t = state.chatTrack && byId(state.chatTrack);
  $("#d-body").innerHTML = `<div class="who-head"><img src="assets/portrait-prey-hunter.webp" alt=""><div><b>Prey Hunter</b><p class="muted">Tu espacio privado</p></div></div>
    <div class="tabs"><button class="chip ${view === "chat" ? "on" : ""}" data-view="chat">Chat</button><button class="chip ${view === "orders" ? "on" : ""}" data-view="orders">Mis pedidos</button><button class="chip" id="my-link">Mi enlace privado</button></div>
    <div id="space"><p class="muted">Cargando…</p></div>
    ${view === "chat" ? `${t ? `<p class="muted">Sobre: <b>${esc(t.title)}</b></p>` : ""}<form class="composer" id="composer"><textarea name="text" maxlength="1500" placeholder="Escríbele a Prey…" aria-label="Mensaje" required></textarea><button class="btn small">Enviar</button></form>` : ""}`;
  state.signature = "";
  await refreshMe(true);
}

async function refreshMe(force = false) {
  if (!state.token) return;
  const open = state.drawer === "chat" || state.drawer === "orders";
  try { state.me = await api(`me${open ? "?visto=1" : ""}`); } catch (e) {
    if (!state.token && open) renderRegister();
    else if (force) $("#space").textContent = e.message;
    return;
  }
  const badge = $("#chat-badge");
  const unread = open ? 0 : state.me.fan.unread;
  badge.hidden = !unread;
  badge.textContent = unread;
  const box = $("#space");
  if (!open || !box) return;
  const signature = JSON.stringify([state.drawer, state.me.messages.length, state.me.orders]);
  if (!force && signature === state.signature) return;
  if (!force && box.contains(document.activeElement) && document.activeElement.value) return; // no borrar lo que está escribiendo
  state.signature = signature;
  if (state.drawer === "chat") {
    box.innerHTML = state.me.messages.length
      ? `<div class="chat">${state.me.messages.map((m) => `<div class="msg ${m.from}">${m.track ? `<b>♪ ${esc(m.track.title)}</b>\n` : ""}${esc(m.text)}<time>${when(m.at)}</time></div>`).join("")}</div>`
      : `<p class="muted">Hola ${esc(state.me.fan.name.split(" ")[0])}. Escríbeme: te respondo yo.</p><br>`;
    $("#d-body").scrollTop = $("#d-body").scrollHeight;
  } else {
    box.innerHTML = state.me.orders.length ? state.me.orders.map((o) => `<div class="order">
      <div class="row" style="justify-content:space-between"><b>${esc(o.code)}</b><span class="state ${o.status}">${o.kind === "consulta" && o.status === "nuevo" ? "En conversación" : STATES[o.status]}</span></div>
      <p class="muted">${when(o.created)}</p>
      ${o.items.map((i) => `<p>♪ ${esc(i.title)} <span class="muted">· ${esc(i.licenseName)} · ${esc(o.currency)} ${i.price}</span></p>`).join("")}
      <p><b>Total: ${esc(o.currency)} ${o.total}</b></p>
      ${o.payment ? `<div class="paybox"><b>${esc(o.payment.name)}</b>\n${esc(o.payment.details)}${/^https:\/\//.test(o.payment.link) ? `\n<a class="btn small" href="${esc(o.payment.link)}" target="_blank" rel="noopener">Ir a pagar</a>` : ""}
        ${o.method !== "acordar" ? `<form class="paid" data-id="${esc(o.id)}"><input name="reference" required minlength="3" maxlength="200" placeholder="Referencia o número de comprobante" value="${esc(o.reference)}"><button class="btn small ghost">Ya pagué</button></form>` : ""}</div>` : ""}
      ${/^https:\/\//.test(o.delivery) ? `<p><a class="btn small" href="${esc(o.delivery)}" target="_blank" rel="noopener">Descargar mi música</a></p>` : ""}
    </div>`).join("") : `<p class="muted">Aún no tienes pedidos.</p>`;
  }
}

function ask(id) {
  openDrawer("chat", id);
}

// ── Eventos ────────────────────────────────────────────────────────────────
function bind() {
  $("#grid").addEventListener("click", (e) => {
    const c = e.target.closest(".card");
    if (!c) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "add") addToCart(c.dataset.id);
    else if (act === "like") like(c.dataset.id);
    else if (act === "share") share(c.dataset.id);
    else if (act === "ask") ask(c.dataset.id);
    else if (act === "download") download(c.dataset.id);
    else if (act === "pick") togglePick(c.dataset.id);
    else if (act === "play" || e.target.closest(".art")) play(c.dataset.id);
  });
  // Inclinación 3D de las tarjetas siguiendo el cursor.
  if (matchMedia("(pointer: fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("#grid").addEventListener("pointermove", (e) => {
      const c = e.target.closest(".card");
      if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty("--ry", `${(x - 0.5) * 9}deg`);
      c.style.setProperty("--rx", `${(0.5 - y) * 9}deg`);
      c.style.setProperty("--mx", `${x * 100}%`);
      c.style.setProperty("--my", `${y * 100}%`);
    });
    $("#grid").addEventListener("pointerout", (e) => {
      const c = e.target.closest(".card");
      if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty("--rx"); c.style.removeProperty("--ry"); }
    });
  }
  $("#search").addEventListener("input", (e) => { state.q = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(true); });
  $("#chips").addEventListener("click", (e) => { const b = e.target.closest("[data-genre]"); if (b) { state.genre = b.dataset.genre; renderChips(); renderGrid(true); } });

  $("#btn-listen").addEventListener("click", () => {
    $("#catalogo").scrollIntoView();
    const first = visibleTracks()[0];
    if (first && (state.current !== first.id || audio.paused)) play(first.id);
  });
  $("#btn-talk").addEventListener("click", () => openDrawer("chat", null));
  $("#btn-chat").addEventListener("click", () => openDrawer("chat", null));
  $("[data-open=chat]").addEventListener("click", () => openDrawer("chat", null));
  $("#btn-cart").addEventListener("click", () => openDrawer("cart"));
  $("#more").addEventListener("click", () => { shown += 24; renderGrid(); });
  $("#pick-visible").addEventListener("click", () => { pickMany(visibleTracks().map((t) => t.id)); openPack(); });
  $("#p-download").addEventListener("click", () => download(state.current));
  $("#btn-share").addEventListener("click", () => share());
  $("#d-close").addEventListener("click", closeDrawer);
  $("#shade").addEventListener("click", closeDrawer);

  $("#p-toggle").addEventListener("click", () => state.current && play(state.current));
  $("#p-prev").addEventListener("click", () => (audio.currentTime > 4 ? (audio.currentTime = 0) : step(-1)));
  $("#p-next").addEventListener("click", () => step(1));
  $("#p-vol").addEventListener("input", (e) => (audio.volume = e.target.value));
  $("#p-add").addEventListener("click", () => addToCart(state.current));
  $("#p-expand").addEventListener("click", () => { updateCinema(); $("#cinema").hidden = false; });
  $("#c-close").addEventListener("click", () => ($("#cinema").hidden = true));
  const wave = $("#p-canvas");
  wave.addEventListener("pointerdown", (e) => { wave.setPointerCapture(e.pointerId); seek(e); });
  wave.addEventListener("pointermove", (e) => { if (wave.hasPointerCapture(e.pointerId)) seek(e); });
  wave.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") audio.currentTime += 5; if (e.key === "ArrowLeft") audio.currentTime -= 5; });
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
  }
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!$("#pack").hidden) closePack(); else if (!$("#cinema").hidden) $("#cinema").hidden = true; else if (state.drawer) closeDrawer(); }
    if (e.code === "Space" && state.current && !e.target.closest("input,textarea,select,button,summary,a")) { e.preventDefault(); play(state.current); }
  });

  const body = $("#d-body");
  body.addEventListener("click", async (e) => {
    const item = e.target.closest(".item");
    if (item && e.target.classList.contains("remove")) { state.cart = state.cart.filter((c) => c.id !== item.dataset.id); saveCart(); renderCart(); }
    const view = e.target.closest("[data-view]");
    if (view) openDrawer(view.dataset.view);
    if (e.target.closest("[data-go]")) { closeDrawer(); $("#catalogo").scrollIntoView(); }
    if (e.target.closest("[data-pack-cart]")) { const ids = state.cart.map((c) => c.id); closeDrawer(); pickMany(ids); openPack(); }
    if (e.target.id === "my-link") {
      const url = `${state.settings.publicUrl || location.origin + location.pathname}#mi=${state.token}`;
      try { await navigator.clipboard.writeText(url); toast("Copiado. Es privado: no lo compartas."); } catch { prompt("Guarda tu enlace privado:", url); }
    }
  });
  body.addEventListener("change", (e) => {
    const item = e.target.closest(".item");
    if (!item) return;
    state.cart.find((c) => c.id === item.dataset.id).license = e.target.value;
    saveCart();
    renderCart();
  });
  body.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = e.submitter;
    if (button) button.disabled = true;
    try {
      if (form.id === "checkout") await sendOrder(form, button?.value || "consulta");
      if (form.id === "register") {
        const d = Object.fromEntries(new FormData(form));
        try {
          const { token } = await api("fan", { ...d, consent: d.consent === "on", news: d.news === "on" });
          state.token = token;
          write("phd-token", token);
        } catch (err) { $("#r-error").textContent = err.message; return; }
        const pending = state.pending;
        state.pending = null;
        if (pending) await submitOrder(pending.payload);
        else openDrawer("chat");
      }
      if (form.id === "composer") {
        const text = form.text.value.trim();
        if (!text) return;
        await api("message", { text, trackId: state.chatTrack });
        form.reset();
        state.chatTrack = null;
        await refreshMe(true);
      }
      if (form.classList.contains("paid")) {
        await api("order-paid", { id: form.dataset.id, reference: form.reference.value });
        toast("Recibido. Confirmo tu pago y te aviso.");
        document.activeElement?.blur();
        await refreshMe(true);
      }
    } catch (err) { toast(err.message); }
    finally { if (button) button.disabled = false; }
  });
  body.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && e.target.closest("#composer")) { e.preventDefault(); e.target.form.requestSubmit(); }
  });
  addEventListener("scroll", () => $("#top").classList.toggle("solid", scrollY > 30), { passive: true });
}

// ── Motion ─────────────────────────────────────────────────────────────────
function motion() {
  const intro = $("#intro");
  const leave = () => {
    if (intro.classList.contains("out")) return;
    intro.classList.add("out");
    sessionStorage.setItem("phd-intro", "1");
    heroIn();
    setTimeout(() => intro.remove(), 900);
  };
  const heroIn = () => {
    if (!window.gsap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.from("h1 .line>span", { yPercent: 115, rotateX: -80, duration: 1.2, stagger: 0.12, ease: "expo.out", delay: 0.15 });
    gsap.from(".hero-copy>:not(h1)", { opacity: 0, y: 24, duration: 0.9, stagger: 0.1, delay: 0.5, ease: "power3.out" });
    gsap.from(".hero-photo img", { scale: 1.22, filter: "brightness(0)", duration: 1.8, ease: "power3.out", clearProps: "filter" });
  };
  if (sessionStorage.getItem("phd-intro")) { intro.remove(); heroIn(); }
  else { intro.addEventListener("click", leave); setTimeout(leave, 2600); }

  const videos = new IntersectionObserver((list) => list.forEach((v) => (v.isIntersecting ? v.target.play().catch(() => {}) : v.target.pause())), { threshold: 0.3 });
  $$("video").forEach((v) => videos.observe(v));

  if (!window.gsap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.registerPlugin(ScrollTrigger);
  $$(".reveal").forEach((el) => gsap.from(el, { opacity: 0, y: 46, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }));
  gsap.to(".hero-photo", { yPercent: 14, opacity: 0.25, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
  gsap.fromTo(".photo-band img", { yPercent: -6 }, { yPercent: 10, ease: "none", scrollTrigger: { trigger: ".photo-band", scrub: true } });
}

async function start() {
  $("#year").textContent = new Date().getFullYear();
  createScene($("#scene"), level);
  const sala = params.get("sala");
  try {
    const data = await api(`catalog${sala ? `?sala=${encodeURIComponent(sala)}` : ""}`);
    Object.assign(state, { settings: data.settings, tracks: data.tracks, room: data.room });
    if (data.roomExpired) toast("Esa sala privada ya no está activa.");
  } catch (e) {
    $("#intro").remove();
    $("#empty").hidden = false;
    $("#empty").textContent = `No pudimos cargar el catálogo. ${e.message}`;
    return;
  }
  renderStatic();
  renderChips();
  initDownloads({ byId, esc, toast, onChange: markPicks });
  renderGrid();
  bind();
  saveCart();
  motion();
  const wanted = params.get("t");
  if (wanted && byId(wanted)) {
    const card = $(`.card[data-id="${CSS.escape(wanted)}"]`);
    setTimeout(() => { card?.scrollIntoView({ block: "center" }); card?.classList.add("playing"); toast("Dale play a la canción que te compartieron"); }, 2900);
  }
  void refreshMe();
  setInterval(() => { if (!state.drawer && !document.hidden) void refreshMe(); }, 60000);
}
start();
