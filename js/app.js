// Prey Hunter Demos · tienda. Organizador de música (lista, reproductor con onda) + venta exclusiva con precios en vivo,
// pago por varios medios y entrega automática al confirmarse el pago.
import { initWaves, loadWave, drawWaves } from "./onda.js";

const API = (window.PHD_API || "api").replace(/\/+$/, "");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const params = new URLSearchParams(location.search);

const state = {
  settings: null, tracks: [], room: null, cur: "USD", curSet: false,
  cart: read("phd-cart", []), all: false, likes: read("phd-likes", []),
  genre: "", q: "", sort: "new", favs: false, onlyPack: false, selected: null,
  token: read("phd-token", ""), me: null, view: null, current: null, queue: [],
};

// Enlace privado para recuperar «Mis pedidos» en otro equipo (#mi=…). No viaja al servidor.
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
  if (r.status === 401 && state.token) { state.token = ""; state.me = null; localStorage.removeItem("phd-token"); }
  if (!r.ok) throw Object.assign(new Error(data.error || "Algo falló. Inténtalo de nuevo."), { status: r.status });
  return data;
}

let toastTimer;
function toast(text) {
  const t = $("#toast");
  ($("#modal").open ? $("#modal") : document.body).append(t);
  t.textContent = text;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}
const safe = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

// ── Moneda y precios ───────────────────────────────────────────────────────
const FLAGS = { Colombia: "🇨🇴", Chile: "🇨🇱", "Estados Unidos": "🇺🇸", Europa: "🇪🇺" };
function detectCurrency() {
  const saved = read("phd-cur", "");
  if (saved && state.settings.pricing[saved]) return saved;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "", lang = (navigator.language || "").toLowerCase();
  if (/Bogota/.test(tz) || lang.endsWith("-co")) return "COP";
  if (/Santiago|Punta_Arenas/.test(tz) || lang.endsWith("-cl")) return "CLP";
  if (/^Europe\//.test(tz)) return "EUR";
  return "USD";
}
const fmt = (n, cur = state.cur) => new Intl.NumberFormat("es-CO", { style: "currency", currency: cur, currencyDisplay: "narrowSymbol", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
const fmtc = (n, cur = state.cur) => `${fmt(n, cur)} ${cur}`;
const pr = () => state.settings.pricing[state.cur];
const unit = (n) => { const p = pr(); let u = p.tiers[0][1]; for (const [m, v] of p.tiers) if (n >= m) u = v; return u; };
const packOf = (n) => Math.min(unit(n) * n, pr().all);
const byId = (id) => state.tracks.find((t) => t.id === id);
const onSale = () => state.tracks.filter((t) => t.sale === "disponible");
const picked = () => (state.all ? onSale() : state.cart.map(byId).filter((t) => t && t.sale === "disponible"));
const totalFor = (n) => (state.all ? pr().all : packOf(n));
const inPack = (id) => byId(id)?.sale === "disponible" && (state.all || state.cart.includes(id));
const wa = (text) => `https://wa.me/${String(state.settings?.whatsapp || "573163136529").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

// ── Lista de canciones (organizador) ───────────────────────────────────────
const RANK = { disponible: 0, escuchar: 1, reservado: 2, vendido: 3 };
const LABEL = { escuchar: "Consultar", reservado: "Reservada", vendido: "Vendida" };
const SORTS = {
  new: (a, b) => RANK[a.sale] - RANK[b.sale] || Number(!!b.featured) - Number(!!a.featured) || String(b.created).localeCompare(String(a.created)),
  plays: (a, b) => b.plays - a.plays,
  title: (a, b) => a.title.localeCompare(b.title, "es"),
  artist: (a, b) => (a.subtitle || "").localeCompare(b.subtitle || "", "es"),
  genre: (a, b) => (a.genre || "").localeCompare(b.genre || "", "es"),
  bpm: (a, b) => (a.bpm || 999) - (b.bpm || 999),
  time: (a, b) => (a.duration || 0) - (b.duration || 0),
};
function visibleTracks() {
  const q = state.q.trim().toLowerCase();
  return state.tracks
    .filter((t) => (!state.genre || t.genre === state.genre) && (!state.favs || state.likes.includes(t.id)) && (!state.onlyPack || inPack(t.id))
      && (!q || `${t.title} ${t.subtitle} ${t.genre} ${t.bpm || ""} ${t.key}`.toLowerCase().includes(q)))
    .sort(SORTS[state.sort] || SORTS.new);
}

const DRAG = "text/x-prey-track"; // arrastrar una canción de la lista al reproductor
const canDrag = matchMedia("(pointer: fine)").matches;
const miniWave = (peaks) => {
  const p = peaks?.length ? peaks : Array(70).fill(30);
  const step = Math.max(1, Math.floor(p.length / 70));
  let d = "", n = 0;
  for (let i = 0; i < p.length; i += step, n++) { const h = Math.max(3, p[i] * 0.48); d += `M${n + 0.5} ${(50 - h).toFixed(0)}V${(50 + h).toFixed(0)}`; }
  return `<svg viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
};

function card(t, i) {
  const sale = t.sale === "disponible", on = inPack(t.id), liked = state.likes.includes(t.id);
  const cover = t.cover || "assets/icon.png";
  return `<article class="card ${state.selected === t.id ? "selected" : ""} ${on ? "in" : ""} ${t.sale === "vendido" ? "sold" : ""}" data-id="${esc(t.id)}" tabindex="0" ${canDrag ? 'draggable="true"' : ""}>
    ${sale ? `<button class="pick ${on ? "on" : ""}" data-act="pick" aria-pressed="${on}" aria-label="${on ? "Quitar del pack" : "Sumar al pack"}" title="${on ? "Quitar del pack" : "Sumar al pack"}">${on ? "✓" : "＋"}</button>` : "<span></span>"}
    <span class="n">${i + 1}</span>
    <span class="art"><img src="${esc(cover)}" alt="" loading="lazy" draggable="false"><button class="play" data-act="play" aria-label="Escuchar ${esc(t.title)}"><svg viewBox="0 0 24 24"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button></span>
    <span class="c-wave">${miniWave(t.peaks)}</span>
    <span class="c-title"><b>${esc(t.title)}</b><small>${esc(t.subtitle || "Prey Hunter")}</small></span>
    <span class="c-artist">${esc(t.subtitle || "Prey Hunter")}</span>
    <span class="c-genre">${esc(t.genre || "")}</span>
    <span class="c-bpm">${t.bpm || "—"}</span>
    <span class="c-key">${esc(t.key || "—")}</span>
    <span class="c-time">${t.duration ? time(t.duration) : "—"}</span>
    <span class="c-sale ${esc(t.sale)}">${esc(sale ? fmt(unit(1)) : LABEL[t.sale] || "")}</span>
    <span class="acts">
      <button class="heart ${liked ? "on" : ""}" data-act="like" aria-label="Favorita" title="Favorita" aria-pressed="${liked}">♥</button>
      <button data-act="ask" title="Preguntarle a Prey por esta canción" aria-label="Preguntar por WhatsApp">💬</button>
      <button data-act="share" title="Compartir" aria-label="Compartir">↗</button>
    </span>
  </article>`;
}

function renderGrid() {
  const scroller = $(".list-scroll"), top = scroller.scrollTop;
  const list = visibleTracks();
  $("#grid").innerHTML = list.map(card).join("");
  scroller.scrollTop = top;
  const sale = onSale().length;
  $("#count").textContent = `${list.length} ${list.length === 1 ? "pista" : "pistas"}${sale ? ` · ${sale} a la venta` : ""}`;
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  empty.textContent = state.favs ? "Todavía no marcas favoritas." : state.onlyPack ? "Tu pack está vacío. Toca ＋ en las canciones que quieras." : state.tracks.length ? "No hay canciones con ese filtro." : "Muy pronto: los primeros demos están saliendo del estudio.";
  $$(".thead [data-sort]").forEach((b) => b.classList.toggle("on", b.dataset.sort === state.sort));
  $("#t-favs").classList.toggle("on", state.favs);
  $("#t-pack").classList.toggle("on", state.onlyPack);
  const n = picked().length;
  $("#t-pack-n").textContent = n ? n : "";
  markPlaying();
}

function renderChips() {
  const genres = [...new Set(state.tracks.map((t) => t.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const none = !state.favs && !state.onlyPack;
  const item = (g, label, n) => `<button type="button" class="${none && state.genre === g ? "on" : ""}" data-genre="${esc(g)}">${esc(label)} <i>${n}</i></button>`;
  $("#chips").innerHTML = item("", "♫ Todas", state.tracks.length) + genres.map((g) => item(g, g, state.tracks.filter((t) => t.genre === g).length)).join("");
}

// ── Planes y barra de compra ───────────────────────────────────────────────
function renderPlans() {
  const p = pr(), n = onSale().length;
  const t2 = p.tiers.filter(([m]) => m > 1);
  $("#plans").innerHTML = `
    <button class="license reveal" data-plan="one"><h3>Canción exclusiva</h3><span class="big">${fmt(unit(1))}</span><small>Una canción, solo tuya.</small></button>
    <button class="license reveal" data-plan="custom"><h3>Pack a tu medida</h3><span class="big">desde ${fmt(p.tiers[p.tiers.length - 1][1])} c/u</span><small>Más canciones, menos pagas por cada una.</small>
      <ul class="tiers">${t2.map(([m, v]) => `<li><b>${m}+</b> canciones · ${fmt(v)} c/u</li>`).join("")}</ul></button>
    <button class="license top reveal" data-plan="all"><span class="tag">TODO</span><h3>Pack exclusivo completo</h3><span class="big">${fmt(p.all)}</span><small>${n ? `Las ${n} canciones a la venta, en un solo pago.` : "Todo el catálogo a la venta."}</small></button>`;
  $("#buy-all").textContent = n ? `★ Pack completo · ${fmt(p.all)}` : "★ Pack completo";
  $("#buy-all").hidden = !n;
}
function renderBar() {
  const list = picked(), n = list.length, bar = $("#buybar");
  if (!onSale().length) { bar.hidden = true; document.body.classList.remove("has-bar"); return; }
  bar.hidden = false;
  document.body.classList.add("has-bar");
  const sw = $("#bb-switch");
  sw.hidden = true;
  if (!n) {
    $("#bb-total").textContent = `Desde ${fmt(pr().tiers[pr().tiers.length - 1][1])} por canción`;
    $("#bb-nudge").textContent = "Elige tus canciones con ＋ o llévate todo";
    $("#bb-buy").textContent = `Pack completo · ${fmt(pr().all)}`;
    $("#bb-buy").dataset.mode = "all";
    return;
  }
  const total = totalFor(n), solo = unit(1) * n;
  const saved = state.all ? onSale().length * unit(1) - total : solo - total;
  $("#bb-total").textContent = `${state.all ? "Pack completo" : `${n === 1 ? "1 canción" : `${n} canciones`}`} · ${fmtc(total)}`;
  let nudge = saved > 0 ? `Ahorras ${fmt(saved)}` : "";
  if (!state.all) {
    const next = pr().tiers.find(([m]) => m > n);
    if (next) nudge = `Añade ${next[0] - n} más y cada una baja a ${fmt(next[1])}${saved > 0 ? ` · Ahorras ${fmt(saved)}` : ""}`;
    if (n < onSale().length && total >= pr().all * 0.75) { sw.hidden = false; sw.textContent = `Llévate todo por ${fmt(pr().all)}`; nudge = "El pack completo te sale mejor"; }
  }
  $("#bb-nudge").textContent = nudge || "Cada canción es exclusiva";
  $("#bb-buy").textContent = "Comprar";
  $("#bb-buy").dataset.mode = "buy";
}
const saveCart = () => write("phd-cart", state.cart);
function toggle(id) {
  const t = byId(id);
  if (!t || t.sale !== "disponible") return;
  if (state.all) { state.all = false; state.cart = onSale().map((x) => x.id); }
  state.cart = state.cart.includes(id) ? state.cart.filter((x) => x !== id) : [...state.cart, id];
  saveCart();
  refreshSale();
}
function refreshSale() { renderGrid(); renderBar(); updateAddButton(); }

// ── Reproductor ────────────────────────────────────────────────────────────
const audio = $("#audio");
let ctx, analyser, bins, counted = "";
const corsMemo = new Map();
// El analizador (modo cine) solo funciona si el audio permite CORS; si no, se reproduce sin él.
async function corsOK(url) {
  const origin = new URL(url, location.href).origin;
  if (origin === location.origin) return true;
  if (!corsMemo.has(origin)) {
    let ok = false;
    try { ok = (await fetch(url, { method: "HEAD", mode: "cors" })).ok; } catch { /* sin CORS */ }
    corsMemo.set(origin, ok);
  }
  return corsMemo.get(origin);
}
async function prepare(t) {
  if (!(await corsOK(t.audio))) { if (!ctx) audio.removeAttribute("crossorigin"); return; }
  audio.crossOrigin = "anonymous";
  if (ctx) { void ctx.resume(); return; }
  try {
    ctx = new AudioContext();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;
    ctx.createMediaElementSource(audio).connect(analyser);
    analyser.connect(ctx.destination);
    bins = new Uint8Array(analyser.frequencyBinCount);
  } catch { ctx = null; analyser = null; }
}
async function play(id) {
  const t = byId(id);
  if (!t || !t.audio) return;
  if (state.current === id) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  await load(id);
  audio.play().catch(() => toast("Toca de nuevo para reproducir."));
}
// Cargar en el reproductor sin sonar todavía, como al arrastrar una canción al plato.
async function load(id) {
  const t = byId(id);
  if (!t) return;
  state.current = id;
  state.queue = visibleTracks().map((x) => x.id);
  if (!state.queue.includes(id)) state.queue = state.tracks.map((x) => x.id);
  await prepare(t);
  if (state.current !== id) return;
  audio.src = t.audio;
  void loadWave(t);
  $("#p-now").textContent = "0:00";
  $("#player").classList.remove("empty-deck");
  $("#p-bpm").textContent = t.bpm || "—";
  $("#p-key").textContent = t.key || "—";
  select(id);
  const cover = t.cover || "assets/icon.png";
  $("#p-img").src = cover;
  $("#p-title").textContent = t.title;
  $("#p-sub").textContent = [t.subtitle, t.genre].filter(Boolean).join(" · ");
  $("#p-dur").textContent = time(t.duration || 0);
  updateAddButton();
  updateCinema();
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.subtitle || "Prey Hunter", album: "Prey Hunter Demos", artwork: [{ src: new URL(cover, location.href).href }] });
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
  if (next && next !== state.current) void play(next);
  else { audio.currentTime = 0; audio.play().catch(() => {}); }
}
function markPlaying() {
  $$(".card").forEach((c) => { c.classList.toggle("playing", c.dataset.id === state.current); c.classList.toggle("on", !audio.paused); });
  $("#player").classList.toggle("on", !audio.paused);
  $("#c-vinyl").classList.toggle("on", !audio.paused);
}
function updateAddButton() {
  const b = $("#p-add"), t = byId(state.current);
  b.hidden = !t || t.sale !== "disponible";
  if (!b.hidden) b.textContent = inPack(t.id) ? "En tu pack ✓" : `Añadir · ${fmt(unit(1))}`;
}

audio.addEventListener("play", markPlaying);
audio.addEventListener("pause", markPlaying);
audio.addEventListener("ended", () => step(1));
audio.addEventListener("error", () => { if (audio.getAttribute("src")) toast("No se pudo cargar este audio."); });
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
  g.fillStyle = "rgba(30,144,255,.5)";
  for (let i = 0; i < n; i++) {
    const h = (bins[i] / 255) ** 2 * c.height * 0.3;
    g.fillRect(c.width / 2 + i * w, c.height - h, w - 3, h);
    g.fillRect(c.width / 2 - (i + 1) * w, c.height - h, w - 3, h);
  }
}
function updateCinema() {
  const t = byId(state.current);
  if (!t) return;
  const cover = t.cover || "assets/icon.png";
  $("#c-img").src = cover;
  $("#c-bg").style.backgroundImage = `url("${cover.replace(/"/g, "%22")}")`;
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
    if (id !== state.current) void load(id);
  });
}

// ── Favoritas y compartir ──────────────────────────────────────────────────
function like(id) {
  const on = !state.likes.includes(id);
  state.likes = on ? [...state.likes, id] : state.likes.filter((x) => x !== id);
  write("phd-likes", state.likes);
  if (on) api("like", { id }).catch(() => {});
  const btn = $(`.card[data-id="${CSS.escape(id)}"] .heart`);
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

// ── Ventanas ───────────────────────────────────────────────────────────────
const modal = $("#modal");
function sheet(html, view = null) {
  state.view = view;
  document.body.append($("#toast")); // el aviso vive fuera de la ventana para que no se borre al redibujarla
  modal.innerHTML = `<div class="sheet"><button class="x" data-close aria-label="Cerrar">✕</button>${html}</div>`;
  if (!modal.open) modal.showModal();
}
modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("[data-close]")) modal.close(); });
modal.addEventListener("close", () => { state.view = null; });
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch { prompt("Copia:", text); return; }
  if (btn) { const old = btn.textContent; btn.textContent = "✓ Copiado"; btn.classList.add("ok"); setTimeout(() => { btn.textContent = old; btn.classList.remove("ok"); }, 1600); }
}
const wiz = (n) => `<div class="wiz">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;
const payLines = (p, withAmount = "") => `<div class="pay">${(p.lines || []).map(([k, v]) => `<div class="ln"><div><span>${esc(k)}</span><br><b>${esc(v)}</b></div><button class="cp" data-copy="${esc(v)}">Copiar</button></div>`).join("")}${p.link ? `<div class="ln"><div><span>Enlace de pago</span><br><b>${esc(p.name)}</b></div><a class="cp" href="${esc(p.link)}" target="_blank" rel="noopener">Abrir</a></div>` : ""}</div>${withAmount}${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}`;

// ── Datos del comprador ────────────────────────────────────────────────────
async function loadMe(markSeen = false) {
  if (!state.token) { state.me = null; renderBadge(); return null; }
  try { state.me = await api(`me${markSeen ? "?visto=1" : ""}`); } catch { state.me = null; }
  renderBadge();
  return state.me;
}
function renderBadge() {
  const b = $("#mine-badge"), me = state.me;
  const n = me ? me.orders.filter((o) => ["nuevo", "esperando_pago", "pago_reportado"].includes(o.status)).length + (me.fan.unread || 0) : 0;
  b.hidden = !n;
  b.textContent = n;
}
const guessCountry = () => ({ COP: "Colombia", CLP: "Chile", EUR: "", USD: "" }[state.cur] || "");
function dataForm() {
  const total = totalFor(picked().length);
  sheet(`${wiz(1)}<h2>Tus datos</h2>
    <div class="sum"><b>${picked().length === 1 ? "1 canción" : `${picked().length} canciones`}</b> · ${fmtc(total)}</div>
    <form class="f" id="fan-form" autocomplete="on">
      <label>Nombre<input name="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="Tu nombre"></label>
      <label>WhatsApp (con indicativo)<input name="phone" type="tel" required maxlength="25" autocomplete="tel" placeholder="+57 300 000 0000"></label>
      <div class="two"><label>Correo<input name="email" type="email" required maxlength="120" autocomplete="email" placeholder="tu@correo.com"></label>
      <label>País<input name="country" maxlength="60" autocomplete="country-name" value="${esc(guessCountry())}" placeholder="Colombia"></label></div>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label class="chk"><input type="checkbox" name="consent" required> Acepto que guarden mis datos para gestionar mi compra y escribirme sobre ella.</label>
      <label class="chk"><input type="checkbox" name="news"> Quiero enterarme cuando salgan canciones nuevas.</label>
      <button class="btn big">Continuar al pago</button>
    </form>`, { type: "data" });
}
async function submitFan(form) {
  const d = Object.fromEntries(new FormData(form));
  const btn = $("button.big", form);
  btn.disabled = true;
  try {
    const { token } = await api("fan", { name: d.name, phone: d.phone, email: d.email, country: d.country, website: d.website, consent: !!d.consent, news: !!d.news });
    state.token = token;
    write("phd-token", token);
    await loadMe();
    methodStep();
  } finally { btn.disabled = false; }
}

// ── Compra: elegir medio de pago → instrucciones → «Ya pagué» → entrega ────
async function startCheckout() {
  const list = picked();
  if (!list.length) { toast("Elige al menos una canción"); return $("#catalogo").scrollIntoView(); }
  if (!state.token || !(await loadMe())) return dataForm();
  methodStep();
}
function methodStep() {
  const list = picked(), total = totalFor(list.length);
  const options = state.settings.pay.filter((p) => p.currency === state.cur);
  const who = state.me?.fan?.name ? `<p class="muted">Comprando como <b>${esc(state.me.fan.name)}</b> · <a href="#" data-notme>no soy yo</a></p>` : "";
  sheet(`${wiz(2)}<h2>¿Cómo quieres pagar?</h2>${who}
    <div class="sum">${state.all ? `<b>Pack exclusivo completo</b> · ${list.length} canciones` : `<ul>${list.slice(0, 12).map((t) => `<li>${esc(t.title)}</li>`).join("")}${list.length > 12 ? `<li>y ${list.length - 12} más…</li>` : ""}</ul>`}
      <div class="tot"><span>Total</span><span>${fmtc(total)}</span></div></div>
    ${options.length ? `<div class="methods">${options.map((p) => `<button class="method" data-method="${esc(p.id)}"><span class="fl">${FLAGS[p.country] || "💳"}</span><span><b>${esc(p.name)}</b><small>${esc(p.country)} · ${esc(p.currency)}</small></span></button>`).join("")}</div>`
      : `<p class="muted">Todavía no tengo un medio de pago en ${state.cur}. Cambia la moneda arriba o <a href="${wa("Hola Prey Hunter, quiero comprar y necesito otra forma de pago.")}" target="_blank" rel="noopener">escríbeme por WhatsApp</a>.</p>`}`, { type: "method" });
}
async function createOrder(methodId) {
  const list = picked();
  try {
    const { order } = await api("order", { mode: state.all ? "all" : "custom", ids: list.map((t) => t.id), currency: state.cur, method: methodId });
    state.cart = [];
    state.all = false;
    saveCart();
    await Promise.all([loadMe(), loadCatalog()]);
    orderStep(order.id);
  } catch (e) {
    if (e.status === 409) { await loadCatalog(); state.cart = state.cart.filter((id) => byId(id)?.sale === "disponible"); saveCart(); refreshSale(); modal.close(); }
    throw e;
  }
}
const dlBase = (() => {
  const fixed = (window.PHD_FULL || "").replace(/\/+$/, ""), link = window.PHD_ENLACE || "";
  let found = { at: 0, url: "" };
  const okUrl = (url) => (/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.trycloudflare\.com$/.test(url) ? url : "");
  // raw.githubusercontent.com guarda cada archivo unos 5 minutos; la API de GitHub no, así que sirve cuando el PC acaba de abrir una dirección nueva.
  const viaApi = async () => {
    const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/(.+)\/([^/?]+)$/.exec(link);
    if (!m) return "";
    const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2]}/contents/${m[4]}?ref=${encodeURIComponent(m[3])}&t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    return okUrl(JSON.parse(atob((await r.json()).content.replace(/\s/g, ""))).url);
  };
  return async (force = false) => {
    if (fixed || !link) return fixed;
    if (force || Date.now() - found.at > 60_000) {
      let url = "";
      if (force) url = await viaApi().catch(() => "");
      if (!url) {
        try {
          const j = await (await fetch(`${link}${link.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) })).json();
          url = okUrl(j.url);
        } catch { url = ""; }
      }
      found = { at: url ? Date.now() : 0, url };
    }
    return found.url;
  };
})();
async function downloadOne(path) {
  const down = new Error("Ahora mismo no puedo entregarte el archivo (mi PC está reconectando). Tu compra está guardada: vuelve a intentar en 1–2 minutos o escríbeme por WhatsApp.");
  for (let attempt = 0; attempt < 2; attempt++) {
    const base = await dlBase(attempt > 0);
    if (!base) { if (attempt) throw down; continue; }
    // Se comprueba que el enlace responde antes de salir de la tienda (un enlace caído mostraría una página de error del navegador).
    const r = await fetch(`${base}${path}`, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(12_000) }).catch(() => null);
    if (!r) continue;
    if (r.status === 404) throw new Error("Este enlace de descarga ya no es válido. Abre tu pedido de nuevo o escríbeme por WhatsApp.");
    if (!r.ok) continue;
    const a = document.createElement("a");
    a.href = `${base}${path}`;
    a.rel = "noopener";
    document.body.append(a);
    a.click();
    a.remove();
    return;
  }
  throw down;
}
function orderCard(o, full = true) {
  const open = ["nuevo", "esperando_pago"].includes(o.status), reported = o.status === "pago_reportado", done = ["pagado", "entregado"].includes(o.status);
  const badge = done ? `<span class="status ok">PAGADO</span>` : reported ? `<span class="status wait">VERIFICANDO PAGO</span>` : open ? `<span class="status wait">ESPERANDO TU PAGO</span>` : `<span class="status bad">CANCELADO</span>`;
  const items = o.mode === "all" ? `Pack exclusivo completo · ${o.items.length} canciones` : o.items.length <= 3 ? o.items.map((i) => i.title).join(", ") : `${o.items.length} canciones`;
  let body = "";
  if (open && o.payment) {
    body = `<div class="amount"><span>Envía exactamente</span><b>${fmtc(o.total, o.currency)}</b></div>
      <p><b>${esc(o.payment.name)}</b></p>${payLines(o.payment)}
      <form class="f" data-report="${esc(o.id)}"><label>Cuando pagues, escribe aquí el número de comprobante o referencia<input name="reference" required minlength="3" maxlength="200" placeholder="Ej. M1234567 o últimos dígitos"></label><button class="btn big">Ya pagué</button></form>`;
  } else if (reported) {
    body = `<div class="center-box"><div class="spinner"></div><p><b>Estoy verificando tu pago</b><br><span class="muted">Referencia: ${esc(o.reference)}. Cuando lo confirme, tus canciones aparecen aquí solas. Puedes dejar esta ventana abierta.</span></p></div>`;
  } else if (done) {
    body = o.downloads?.length
      ? `<div class="dls">${o.downloads.map((d) => `<a class="dl" href="#" data-dl="${esc(d.path)}"><span>⬇ ${esc(d.title)}</span><b>Descargar</b></a>`).join("")}</div>
         ${o.downloads.length > 1 ? `<button class="btn" data-dlall="${esc(o.id)}">Descargar todas (${o.downloads.length})</button>` : ""}
         <p class="muted">Cada canción es exclusiva y para tocarla en tus shows. No se distribuye. Guarda esta página: puedes volver a descargar cuando quieras.</p>`
      : `<p class="muted">Tu pago está confirmado. Estoy preparando los archivos; si no aparecen en unos minutos, escríbeme.</p>`;
  }
  return `<div class="ord" data-order="${esc(o.id)}"><header><div><b>${esc(o.code)}</b><br><small class="muted">${esc(items)} · ${fmtc(o.total, o.currency)}</small></div>${badge}</header>${full ? body : ""}</div>`;
}
function orderStep(id) {
  const o = state.me?.orders.find((x) => x.id === id);
  if (!o) return;
  const done = ["pagado", "entregado"].includes(o.status);
  sheet(`${wiz(done || o.status === "pago_reportado" ? 3 : 2)}<h2>${done ? "¡Listo, son tuyas!" : o.status === "pago_reportado" ? "Pago en revisión" : "Realiza tu pago"}</h2>${orderCard(o)}<p class="muted">¿Dudas? <a href="${wa(`Hola Prey Hunter, tengo una duda con mi pedido ${o.code}.`)}" target="_blank" rel="noopener">Escríbeme por WhatsApp</a></p>`, { type: "order", id });
}
async function reportPaid(form) {
  const id = form.dataset.report;
  await api("order-paid", { id, reference: new FormData(form).get("reference") });
  await loadMe();
  toast("Recibido. Verifico tu pago en breve.");
  state.view?.type === "order" ? orderStep(id) : mineView();
}

// ── Mis pedidos y mensajes ─────────────────────────────────────────────────
async function mineView(tab = "orders") {
  if (!state.token || !(await loadMe(tab === "chat"))) {
    return sheet(`<h2>Mis pedidos</h2><p class="muted">Aquí verás tus pedidos y descargas. Todavía no has comprado en este dispositivo.</p>
      <p class="muted">¿Compraste antes? Abre el enlace privado que guardaste (termina en <code>#mi=…</code>).</p><a class="btn" href="#catalogo" data-close>Ver canciones</a>`, { type: "mine" });
  }
  const me = state.me;
  const body = tab === "chat"
    ? `<div class="chat" id="chat">${me.messages.length ? me.messages.map((m) => `<div class="msg ${m.from}">${esc(m.text)}<time>${new Date(m.at).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</time></div>`).join("") : `<p class="muted">Escríbeme lo que necesites.</p>`}</div>
      <form class="f" id="msg-form"><textarea name="text" rows="2" maxlength="1500" required placeholder="Tu mensaje…"></textarea><button class="btn">Enviar</button></form>`
    : me.orders.length ? me.orders.map((o) => orderCard(o)).join("") : `<p class="muted">Todavía no tienes pedidos.</p>`;
  sheet(`<h2>Hola, ${esc(me.fan.name.split(" ")[0])}</h2>
    <div class="tabs"><button class="chip ${tab === "orders" ? "on" : ""}" data-tab="orders">Pedidos</button><button class="chip ${tab === "chat" ? "on" : ""}" data-tab="chat">Mensajes${me.fan.unread && tab !== "chat" ? ` (${me.fan.unread})` : ""}</button></div>${body}
    <p class="muted">Tu enlace privado para entrar desde otro equipo: <a href="#" data-mylink>copiar</a></p>`, { type: "mine", tab });
  const chat = $("#chat");
  if (chat) chat.scrollTop = chat.scrollHeight;
}

// Mientras haya algo por confirmar, se revisa solo: cuando el pago entra, aparece la descarga sin recargar.
let pollTimer;
function poll() {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    if (document.hidden || !state.token) return poll();
    const before = JSON.stringify((state.me?.orders || []).map((o) => [o.id, o.status]));
    const pending = (state.me?.orders || []).some((o) => ["esperando_pago", "pago_reportado", "nuevo"].includes(o.status));
    if (pending || state.view) {
      await loadMe(state.view?.tab === "chat");
      const after = JSON.stringify((state.me?.orders || []).map((o) => [o.id, o.status]));
      if (before !== after && state.me) {
        if ((state.me.orders || []).some((o) => ["pagado", "entregado"].includes(o.status) && before.includes(`"${o.id}","`) && !before.includes(`"${o.id}","${o.status}"`))) {
          toast("¡Pago confirmado! Ya puedes descargar");
          loadCatalog();
        }
        if (state.view?.type === "order") orderStep(state.view.id);
        else if (state.view?.type === "mine" && state.view.tab !== "chat") mineView("orders");
      }
    }
    poll();
  }, 7000);
}

// ── Medios de pago visibles para todos ─────────────────────────────────────
function renderPay() {
  $("#paygrid").innerHTML = state.settings.pay.map((p) => `<button class="paycard" data-paycard="${esc(p.id)}"><span class="fl">${FLAGS[p.country] || "💳"}</span><b>${esc(p.name)}</b><small>${esc(p.country)}</small><i>${esc(p.currency)}</i></button>`).join("");
}
function showPay(id) {
  const p = state.settings.pay.find((x) => x.id === id);
  if (!p) return;
  sheet(`<h2>${FLAGS[p.country] || ""} ${esc(p.name)}</h2><p class="muted">Pagos en ${esc(p.currency)}. Copia cada dato con un toque.</p>${payLines(p)}
    <button class="btn big" data-close data-goto="#catalogo">Elegir canciones y pagar</button>`, { type: "pay" });
}

// ── Carga del catálogo ─────────────────────────────────────────────────────
const stamp = (d) => JSON.stringify([d.tracks.map((t) => [t.id, t.title, t.subtitle, t.genre, t.sale, t.bpm, t.key, t.cover]), d.settings.pricing, d.settings.pay]);
let checked = Date.now(), checking = false;
// Trae el catálogo; devuelve las canciones nuevas y si algo cambió.
async function loadCatalog() {
  const sala = state.room?.id || params.get("sala");
  const data = await api(`catalog${sala ? `?sala=${encodeURIComponent(sala)}` : ""}`);
  const first = !state.settings;
  const changed = first || stamp(data) !== stamp({ tracks: state.tracks, settings: state.settings });
  const fresh = first ? 0 : data.tracks.filter((t) => !byId(t.id)).length;
  Object.assign(state, { settings: data.settings, tracks: data.tracks, room: data.room });
  if (!state.curSet || !state.settings.pricing[state.cur]) { state.cur = detectCurrency(); state.curSet = true; }
  state.cart = state.cart.filter((id) => byId(id)?.sale === "disponible");
  saveCart();
  if (changed) renderAll();
  return { fresh, changed, expired: !!data.roomExpired };
}
async function reload(manual) {
  if (checking || (!manual && (state.room || document.hidden || Date.now() - checked < 120_000))) return;
  checking = true;
  checked = Date.now();
  try {
    const { fresh, changed } = await loadCatalog();
    if (fresh) toast(`${fresh} ${fresh === 1 ? "canción nueva" : "canciones nuevas"}`);
    else if (manual) toast(changed ? "Lista actualizada" : "Ya tienes la lista al día");
  } catch (e) { if (manual) toast(e.message); }
  finally { checking = false; }
}

function renderSocial() {
  const s = state.settings;
  $("#bio").textContent = s.bio || "";
  const links = [["Instagram", s.instagram], ["TikTok", s.tiktok], ["Spotify", s.spotify], ["YouTube", s.youtube]].filter(([, u]) => /^https:\/\//.test(u || ""));
  $("#socials").innerHTML = links.map(([n, u]) => `<a class="pill" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("");
  $("#wa").href = wa("Hola Prey Hunter, vi tu tienda de demos y quiero información.");
}
function renderRoom() {
  const box = $("#sala");
  if (state.room) {
    box.hidden = false;
    box.innerHTML = `<b>${esc(state.room.title)}</b>${state.room.guest ? ` · para ${esc(state.room.guest)}` : ""}${state.room.greeting ? `<br><span class="muted">${esc(state.room.greeting)}</span>` : ""}`;
  } else if (params.get("sala")) { box.hidden = false; box.textContent = "Esta sala privada ya no está disponible. Aquí tienes la colección completa."; }
  else box.hidden = true;
}
function renderCur() {
  $("#cur").innerHTML = Object.keys(state.settings.pricing).map((c) => `<option ${c === state.cur ? "selected" : ""}>${c}</option>`).join("");
}
function renderAll() {
  renderCur(); renderRoom(); renderPlans(); renderChips(); renderGrid(); renderBar(); updateAddButton(); renderPay(); renderSocial();
}

// ── Eventos ────────────────────────────────────────────────────────────────
function bind() {
  $("#grid").addEventListener("click", (e) => {
    const c = e.target.closest(".card");
    if (!c) return;
    const id = c.dataset.id;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "pick") toggle(id);
    else if (act === "like") like(id);
    else if (act === "share") safe(share)(id);
    else if (act === "ask") window.open(wa(`Hola Prey Hunter, quiero información de «${byId(id).title}».`), "_blank", "noopener");
    else if (act === "play") void play(id);
    // Un clic en la fila la reproduce y la pone en la línea de tiempo. Nunca la pausa: para eso está ▶/⏸.
    else if (!e.target.closest(".acts") && (state.current !== id || audio.paused)) void play(id);
  });
  $("#grid").addEventListener("keydown", (e) => {
    const c = e.target.closest(".card");
    if (!c || e.target !== c) return;
    if (e.key === "Enter") void play(c.dataset.id);
    const next = e.key === "ArrowDown" ? c.nextElementSibling : e.key === "ArrowUp" ? c.previousElementSibling : null;
    if (next) { e.preventDefault(); next.focus(); select(next.dataset.id); }
  });
  $("#search").addEventListener("input", (e) => { state.q = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });
  $(".thead").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sort]");
    if (!b) return;
    state.sort = state.sort === b.dataset.sort ? "new" : b.dataset.sort;
    $("#sort").value = SORTS[state.sort] && [...$("#sort").options].some((o) => o.value === state.sort) ? state.sort : "new";
    renderGrid();
  });
  $("#chips").addEventListener("click", (e) => { const b = e.target.closest("[data-genre]"); if (b) { state.genre = b.dataset.genre; state.favs = false; state.onlyPack = false; renderChips(); renderGrid(); } });
  $("#t-favs").addEventListener("click", () => { state.favs = !state.favs; state.onlyPack = false; state.genre = ""; renderChips(); renderGrid(); });
  $("#t-pack").addEventListener("click", () => { state.onlyPack = !state.onlyPack; state.favs = false; state.genre = ""; renderChips(); renderGrid(); });
  $("#t-orders").addEventListener("click", safe(() => mineView()));
  $("#t-pay").addEventListener("click", () => $("#pagar").scrollIntoView());
  $("#refresh").addEventListener("click", () => void reload(true));
  addEventListener("visibilitychange", () => void reload(false));
  setInterval(() => void reload(false), 300_000);
  $("#pick-visible").addEventListener("click", () => {
    const ids = visibleTracks().filter((t) => t.sale === "disponible").map((t) => t.id);
    if (!ids.length) return toast("No hay canciones a la venta en esta lista");
    state.all = false;
    state.cart = [...new Set([...state.cart, ...ids])];
    saveCart();
    refreshSale();
    toast(`${ids.length} canciones sumadas a tu pack`);
  });
  $("#btn-share").addEventListener("click", safe(() => share()));

  $("#p-toggle").addEventListener("click", () => { const id = state.current || state.selected || visibleTracks().find((t) => t.audio)?.id; if (id) void play(id); });
  $("#p-prev").addEventListener("click", () => (audio.currentTime > 4 ? (audio.currentTime = 0) : step(-1)));
  $("#p-next").addEventListener("click", () => step(1));
  $("#p-vol").addEventListener("input", (e) => (audio.volume = e.target.value));
  $("#p-add").addEventListener("click", () => toggle(state.current));
  $("#p-expand").addEventListener("click", () => { updateCinema(); $("#cinema").hidden = false; });
  $("#c-close").addEventListener("click", () => ($("#cinema").hidden = true));
  initWaves(audio, $("#p-zoom"), $("#p-canvas"));
  bindDeckDrop();
  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
    navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
  }
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("#cinema").hidden) $("#cinema").hidden = true;
    if (e.code === "Space" && state.current && !modal.open && !e.target.closest("input,textarea,select,button,summary,a,dialog")) { e.preventDefault(); void play(state.current); }
  });

  $("#cur").addEventListener("change", (e) => { state.cur = e.target.value; write("phd-cur", state.cur); renderPlans(); refreshSale(); });
  $("#btn-mine").addEventListener("click", safe(() => mineView()));
  $("#buy-all").addEventListener("click", safe(() => { state.all = true; refreshSale(); return startCheckout(); }));
  $("#bb-buy").addEventListener("click", safe(() => { if ($("#bb-buy").dataset.mode === "all") state.all = true; refreshSale(); return startCheckout(); }));
  $("#bb-switch").addEventListener("click", safe(() => { state.all = true; refreshSale(); return startCheckout(); }));
  $("#plans").addEventListener("click", safe((e) => {
    const plan = e.target.closest("[data-plan]")?.dataset.plan;
    if (!plan) return;
    if (plan === "all") { state.all = true; refreshSale(); return startCheckout(); }
    state.all = false;
    refreshSale();
    toast(plan === "one" ? "Elige tu canción y toca ＋" : "Suma las que quieras con ＋: entre más, menos pagas por cada una");
    $("#catalogo").scrollIntoView();
  }));
  $("#paygrid").addEventListener("click", (e) => { const pc = e.target.closest("[data-paycard]"); if (pc) showPay(pc.dataset.paycard); });
  addEventListener("scroll", () => $("#top").classList.toggle("solid", scrollY > 30), { passive: true });
}

// Acciones dentro de las ventanas (compra, pedidos, mensajes).
modal.addEventListener("click", safe(async (e) => {
  const t = e.target;
  const cp = t.closest("[data-copy]");
  if (cp) return copyText(cp.dataset.copy, cp);
  const method = t.closest("[data-method]");
  if (method) return createOrder(method.dataset.method);
  const dl = t.closest("[data-dl]");
  if (dl) { e.preventDefault(); return downloadOne(dl.dataset.dl); }
  const dlAll = t.closest("[data-dlall]");
  if (dlAll) {
    const o = state.me?.orders.find((x) => x.id === dlAll.dataset.dlall);
    for (const d of o?.downloads || []) { await downloadOne(d.path); await new Promise((r) => setTimeout(r, 900)); }
    return;
  }
  const tab = t.closest("[data-tab]");
  if (tab) return mineView(tab.dataset.tab);
  if (t.closest("[data-notme]")) { e.preventDefault(); state.token = ""; state.me = null; localStorage.removeItem("phd-token"); renderBadge(); return dataForm(); }
  if (t.closest("[data-mylink]")) { e.preventDefault(); await copyText(`${location.origin}${location.pathname}#mi=${state.token}`, null); return toast("Enlace privado copiado. No lo compartas."); }
  const go = t.closest("[data-goto]");
  if (go) setTimeout(() => (location.hash = go.dataset.goto), 50);
}));
modal.addEventListener("submit", safe(async (e) => {
  const f = e.target;
  e.preventDefault();
  if (f.id === "fan-form") return submitFan(f);
  if (f.dataset.report) return reportPaid(f);
  if (f.id === "msg-form") {
    const text = new FormData(f).get("text").trim();
    if (!text) return;
    await api("message", { text });
    return mineView("chat");
  }
}));

// ── Movimiento ─────────────────────────────────────────────────────────────
function motion() {
  const intro = $("#intro");
  const leave = () => {
    if (!intro.isConnected || intro.classList.contains("out")) return;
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

(async function start() {
  $("#year").textContent = new Date().getFullYear();
  let info;
  try {
    info = await loadCatalog();
  } catch (e) {
    $("#intro")?.remove();
    $("#empty").hidden = false;
    $("#empty").textContent = `No pudimos cargar el catálogo. ${e.message}`;
    return;
  }
  if (info.expired) toast("Esa sala privada ya no está activa.");
  bind();
  renderAll();
  motion();
  await loadMe();
  poll();
  const wanted = params.get("t");
  if (wanted && byId(wanted)) {
    const row = $(`.card[data-id="${CSS.escape(wanted)}"]`);
    setTimeout(() => { row?.scrollIntoView({ block: "center" }); row?.classList.add("hl"); select(wanted); toast("Dale play a la canción que te compartieron"); }, 2200);
  }
})();
