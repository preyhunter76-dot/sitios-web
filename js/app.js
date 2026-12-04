import { initDownloads, download, togglePick, pickMany, openPack, closePack, isFree, isPicked } from "./descargas.js";
import { initWaves, loadWave, drawWaves } from "./onda.js";

const API = (window.PHD_API || "api").replace(/\/+$/, "");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const params = new URLSearchParams(location.search);
const state = {
  settings: null, tracks: [], room: null, genre: "", q: "", sort: "new", favs: false, selected: null,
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

// ── Catálogo (lista tipo organizador de música) ────────────────────────────
const SORTS = {
  plays: (a, b) => b.plays - a.plays,
  title: (a, b) => a.title.localeCompare(b.title, "es"),
  artist: (a, b) => a.subtitle.localeCompare(b.subtitle, "es"),
  genre: (a, b) => a.genre.localeCompare(b.genre, "es"),
  bpm: (a, b) => (a.bpm || 999) - (b.bpm || 999),
  time: (a, b) => a.duration - b.duration,
};
function visibleTracks() {
  const q = state.q.toLowerCase();
  let list = state.tracks.filter((t) => (!state.genre || t.genre === state.genre) && (!state.favs || state.likes.includes(t.id)) && (!q || `${t.title} ${t.subtitle} ${t.genre} ${t.bpm || ""} ${t.key}`.toLowerCase().includes(q)));
  if (SORTS[state.sort]) list = [...list].sort(SORTS[state.sort]);
  return list;
}

const icon = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON_DOWNLOAD = icon("M11 4h2v9l3.5-3.5 1.4 1.4L12 16.8l-5.9-5.9 1.4-1.4L11 13zM5 18h14v2H5z");
const ICON_CART = icon("M3 4h3l2.4 10h10l2.6-7H8l.5 2h9.600l-1.100 3H10L7.600 2H3zM9 19a2 2 0 1 0 .01 0zM17 19a2 2 0 1 0 .01 0z");
const DRAG = "text/x-prey-track"; // arrastrar una canción de la lista al reproductor
const canDrag = matchMedia("(pointer: fine)").matches;
const miniWave = (peaks) => {
  const p = peaks?.length ? peaks : Array(70).fill(30);
  const step = Math.max(1, Math.floor(p.length / 70));
  let d = "", n = 0;
  for (let i = 0; i < p.length; i += step, n++) { const h = Math.max(3, p[i] * 0.48); d += `M${n + 0.5} ${(50 - h).toFixed(0)}V${(50 + h).toFixed(0)}`; }
  return `<svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
};
const cartLabel = (id) => (state.cart.some((c) => c.id === id) ? "✓" : ICON_CART);

function card(t, i) {
  const free = isFree(t);
  return `<article class="card ${state.selected === t.id ? "selected" : ""}" data-id="${esc(t.id)}" tabindex="0" ${canDrag ? 'draggable="true"' : ""}>
    ${free ? `<button class="pick ${isPicked(t.id) ? "on" : ""}" data-act="pick" aria-pressed="${isPicked(t.id)}" aria-label="Sumar al pack" title="Sumar al pack">${isPicked(t.id) ? "✓" : "+"}</button>` : "<span></span>"}
    <span class="n">${i + 1}</span>
    <span class="art"><img src="${esc(t.cover)}" alt="" loading="lazy" draggable="false"><button class="play" data-act="play" aria-label="Escuchar ${esc(t.title)}"><svg viewBox="0 0 24 24"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button></span>
    <span class="c-wave">${miniWave(t.peaks)}</span>
    <span class="c-title"><b>${esc(t.title)}</b><small>${esc(t.subtitle || "Prey Hunter")}</small></span>
    <span class="c-artist">${esc(t.subtitle || "Prey Hunter")}</span>
    <span class="c-genre">${esc(t.genre)}</span>
    <span class="c-bpm">${t.bpm || "—"}</span>
    <span class="c-key">${esc(t.key || "—")}</span>
    <span class="c-time">${t.duration ? time(t.duration) : "—"}</span>
    <span class="c-sale ${esc(t.sale)}">${t.sale === "disponible" ? esc(money(fromPrice(t))) : SALE[t.sale] || ""}</span>
    <span class="acts">
      <button class="heart ${state.likes.includes(t.id) ? "on" : ""}" data-act="like" aria-label="Favorita" title="Favorita" aria-pressed="${state.likes.includes(t.id)}">♥</button>
      <button data-act="ask" title="Preguntarle a Prey por esta canción" aria-label="Preguntar">💬</button>
      <button data-act="share" title="Compartir" aria-label="Compartir">↗</button>
      ${t.sale !== "vendido" ? `<button data-act="add" title="Añadir al carrito" aria-label="Añadir al carrito">${cartLabel(t.id)}</button>` : "<i></i>"}
      ${free ? `<button class="dl" data-act="download" title="Descargar" aria-label="Descargar ${esc(t.title)}">${ICON_DOWNLOAD}</button>` : "<i></i>"}
    </span>
  </article>`;
}

function renderGrid() {
  const list = visibleTracks();
  $("#grid").innerHTML = list.map(card).join("");
  $("#count").textContent = `${list.length} ${list.length === 1 ? "pista" : "pistas"}`;
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  empty.textContent = state.favs ? "Todavía no marcas favoritas." : state.tracks.length ? "No hay canciones con ese filtro." : "Muy pronto: los primeros demos están saliendo del estudio.";
  $$(".thead [data-sort]").forEach((b) => b.classList.toggle("on", b.dataset.sort === state.sort));
  $("#t-favs").classList.toggle("on", state.favs);
  markPlaying();
}

function renderChips() {
  const genres = [...new Set(state.tracks.map((t) => t.genre).filter(Boolean))];
  const item = (g, label, n) => `<button type="button" class="${!state.favs && state.genre === g ? "on" : ""}" data-genre="${esc(g)}">${esc(label)} <i>${n}</i></button>`;
  $("#chips").innerHTML = item("", "♫ Todas", state.tracks.length) + genres.map((g) => item(g, g, state.tracks.filter((t) => t.genre === g).length)).join("");
}

// Trae canciones nuevas sin recargar la página.
let checked = Date.now(), checking = false;
async function reload(manual) {
  if (checking || (!manual && (state.room || document.hidden || Date.now() - checked < 120_000))) return;
  checking = true;
  checked = Date.now();
  try {
    const data = await api(`catalog${state.room ? `?sala=${encodeURIComponent(state.room.id)}` : ""}`);
    const stamp = (list) => list.map((t) => `${t.id}|${t.title}|${t.subtitle}|${t.genre}|${t.sale}|${t.bpm}|${t.key}`).join(";");
    const fresh = data.tracks.filter((t) => !byId(t.id)).length;
    const changed = stamp(data.tracks) !== stamp(state.tracks);
    if (changed) {
      Object.assign(state, { settings: data.settings, tracks: data.tracks });
      renderChips();
      renderGrid();
    }
    if (fresh) toast(`${fresh} ${fresh === 1 ? "canción nueva" : "canciones nuevas"}`);
    else if (manual) toast(changed ? "Lista actualizada" : "Ya tienes la lista al día");
  } catch (e) { if (manual) toast(e.message); }
  finally { checking = false; }
}

function renderStatic() {
  const s = state.settings;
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
let counted = "";
function play(id) {
  if (!byId(id)) return;
  wireAnalyser();
  if (state.current === id) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  load(id);
  audio.play().catch(() => toast("Toca de nuevo para reproducir."));
}
// Cargar en el reproductor sin sonar todavía, como al arrastrar una canción al plato.
function load(id) {
  const t = byId(id);
  if (!t) return;
  state.current = id;
  state.queue = visibleTracks().map((x) => x.id);
  if (!state.queue.includes(id)) state.queue = state.tracks.map((x) => x.id);
  audio.src = t.audio;
  void loadWave(t);
  $("#p-now").textContent = "0:00";
  $("#player").classList.remove("empty-deck");
  $("#p-bpm").textContent = t.bpm || "—";
  $("#p-key").textContent = t.key || "—";
  select(id);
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
  markPlaying();
}
function select(id) {
  state.selected = id;
  $$(".card").forEach((c) => c.classList.toggle("selected", c.dataset.id === id));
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
  if (state.current && !document.hidden) { drawWaves(); if (!$("#cinema").hidden) drawCinema(); }
  requestAnimationFrame(tick);
})();

// ── Arrastrar al reproductor ───────────────────────────────────────────────
function bindDeckDrop() {
  const grid = $("#grid"), deck = $("#player");
  grid.addEventListener("dragstart", (e) => {
    const c = e.target.closest?.(".card");
    if (!c) return;
    e.dataTransfer.setData(DRAG, c.dataset.id);
    e.dataTransfer.effectAllowed = "copy";
    const img = $("img", c);
    if (img) e.dataTransfer.setDragImage(img, 16, 16);
    c.classList.add("dragging");
    select(c.dataset.id);
  });
  grid.addEventListener("dragend", (e) => { e.target.closest?.(".card")?.classList.remove("dragging"); deck.classList.remove("drop"); });
  const ours = (e) => e.dataTransfer?.types.includes(DRAG);
  deck.addEventListener("dragover", (e) => { if (!ours(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; deck.classList.add("drop"); });
  deck.addEventListener("dragleave", (e) => { if (!deck.contains(e.relatedTarget)) deck.classList.remove("drop"); });
  deck.addEventListener("drop", (e) => {
    if (!ours(e)) return;
    e.preventDefault();
    deck.classList.remove("drop");
    const id = e.dataTransfer.getData(DRAG);
    if (id !== state.current) load(id);
  });
}

// ── Carrito y favoritas ────────────────────────────────────────────────────
function saveCart() {
  write("phd-cart", state.cart);
  const b = $("#cart-badge");
  b.hidden = !state.cart.length;
  b.textContent = state.cart.length;
  updateAddButton();
  $$(".card").forEach((c) => { const btn = $('[data-act="add"]', c); if (btn) btn.innerHTML = cartLabel(c.dataset.id); });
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
  if (state.favs) renderGrid();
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
    b.textContent = on ? "✓" : "+";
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
    else if (act === "play") play(c.dataset.id);
    // En el celular basta un toque; con ratón, un clic selecciona y dos cargan.
    else if (matchMedia("(pointer: coarse)").matches) play(c.dataset.id);
    else select(c.dataset.id);
  });
  $("#grid").addEventListener("dblclick", (e) => {
    const c = e.target.closest(".card");
    if (c && !e.target.closest("button") && (state.current !== c.dataset.id || audio.paused)) play(c.dataset.id);
  });
  $("#grid").addEventListener("keydown", (e) => {
    const c = e.target.closest(".card");
    if (!c || e.target !== c) return;
    if (e.key === "Enter") play(c.dataset.id);
    const next = e.key === "ArrowDown" ? c.nextElementSibling : e.key === "ArrowUp" ? c.previousElementSibling : null;
    if (next) { e.preventDefault(); next.focus(); select(next.dataset.id); }
  });
  $("#search").addEventListener("input", (e) => { state.q = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
  $(".thead").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sort]");
    if (!b) return;
    state.sort = state.sort === b.dataset.sort ? "new" : b.dataset.sort;
    $("#sort").value = state.sort;
    renderGrid();
  });
  $("#chips").addEventListener("click", (e) => { const b = e.target.closest("[data-genre]"); if (b) { state.genre = b.dataset.genre; state.favs = false; renderChips(); renderGrid(); } });
  $("#t-favs").addEventListener("click", () => { state.favs = !state.favs; state.genre = ""; renderChips(); renderGrid(); });
  $("#t-pack").addEventListener("click", openPack);
  $("#t-cart").addEventListener("click", () => openDrawer("cart"));
  $("#t-space").addEventListener("click", () => openDrawer("chat", null));
  $("#refresh").addEventListener("click", () => void reload(true));
  addEventListener("visibilitychange", () => void reload(false));
  setInterval(() => void reload(false), 300_000);

  $("[data-open=chat]").addEventListener("click", () => openDrawer("chat", null));
  $("#btn-chat").addEventListener("click", () => openDrawer("chat", null));
  $("#btn-cart").addEventListener("click", () => openDrawer("cart"));
  $("#pick-visible").addEventListener("click", () => { pickMany(visibleTracks().map((t) => t.id)); openPack(); });
  $("#p-download").addEventListener("click", () => (state.current ? download(state.current) : toast("Carga primero una canción.")));
  $("#btn-share").addEventListener("click", () => share());
  $("#d-close").addEventListener("click", closeDrawer);
  $("#shade").addEventListener("click", closeDrawer);

  $("#p-toggle").addEventListener("click", () => { const id = state.current || state.selected || visibleTracks()[0]?.id; if (id) play(id); });
  $("#p-prev").addEventListener("click", () => (audio.currentTime > 4 ? (audio.currentTime = 0) : step(-1)));
  $("#p-next").addEventListener("click", () => step(1));
  $("#p-vol").addEventListener("input", (e) => (audio.volume = e.target.value));
  $("#p-add").addEventListener("click", () => addToCart(state.current));
  $("#p-expand").addEventListener("click", () => { updateCinema(); $("#cinema").hidden = false; });
  $("#c-close").addEventListener("click", () => ($("#cinema").hidden = true));
  initWaves(audio, $("#p-zoom"), $("#p-canvas"));
  bindDeckDrop();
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

// ── Movimiento ─────────────────────────────────────────────────────────────
function motion() {
  const intro = $("#intro");
  const leave = () => {
    if (intro.classList.contains("out")) return;
    intro.classList.add("out");
    sessionStorage.setItem("phd-intro", "1");
    setTimeout(() => intro.remove(), 900);
  };
  if (sessionStorage.getItem("phd-intro")) intro.remove();
  else { intro.addEventListener("click", leave); setTimeout(leave, 1800); }

  const videos = new IntersectionObserver((list) => list.forEach((v) => (v.isIntersecting ? v.target.play().catch(() => {}) : v.target.pause())), { threshold: 0.3 });
  $$("video").forEach((v) => videos.observe(v));

  if (!window.gsap || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.registerPlugin(ScrollTrigger);
  $$(".reveal").forEach((el) => gsap.from(el, { opacity: 0, y: 46, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }));
  gsap.fromTo(".photo-band img", { yPercent: -6 }, { yPercent: 10, ease: "none", scrollTrigger: { trigger: ".photo-band", scrub: true } });
}

async function start() {
  $("#year").textContent = new Date().getFullYear();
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
    setTimeout(() => { card?.scrollIntoView({ block: "nearest" }); select(wanted); toast("Dale play a la canción que te compartieron"); }, 2200);
  }
  void refreshMe();
  setInterval(() => { if (!state.drawer && !document.hidden) void refreshMe(); }, 60000);
}
start();
