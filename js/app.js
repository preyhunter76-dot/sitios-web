// Prey Hunter Demos · tienda. Vinilos, precios en vivo, compra en pocos pasos y entrega automática al confirmarse el pago.
const API = (window.PHD_API || "api").replace(/\/+$/, "");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const params = new URLSearchParams(location.search);

const state = {
  settings: null, tracks: [], room: null, cur: "USD", cart: read("phd-cart", []), all: false,
  genre: "", q: "", sort: "new", token: read("phd-token", ""), me: null, view: null, current: null, order: null,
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

// ── Vinilos ────────────────────────────────────────────────────────────────
const PAL = [["#ff2f3f", "#ff2d87"], ["#18c8ff", "#3b4bff"], ["#ffb259", "#ff5a1f"], ["#3ddc97", "#b4f23a"], ["#a45bff", "#ff49d4"], ["#ff2d55", "#8a0f2a"], ["#e9f2ff", "#8fa6c9"], ["#12e0c4", "#0a7cff"], ["#ffd23f", "#ff2f3f"], ["#ff6ad5", "#7a5cff"]];
const palOf = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
const discStyle = (id) => { const [a, b] = palOf(id); return `--c1:${a};--c2:${b}`; };
const disc = (id) => `<div class="disc" style="${discStyle(id)}"><span class="lab"><img src="assets/logo-prey-hunter.webp" alt="" loading="lazy"></span></div>`;

// ── Catálogo ───────────────────────────────────────────────────────────────
const SORTS = {
  new: (a, b) => String(b.created).localeCompare(String(a.created)),
  plays: (a, b) => b.plays - a.plays,
  bpm: (a, b) => (a.bpm || 999) - (b.bpm || 999),
  title: (a, b) => a.title.localeCompare(b.title, "es"),
};
const RANK = { disponible: 0, escuchar: 1, reservado: 2, vendido: 3 };
function visible() {
  const q = state.q.trim().toLowerCase();
  return state.tracks
    .filter((t) => (!state.genre || t.genre === state.genre) && (!q || [t.title, t.subtitle, t.genre, t.key, t.bpm].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => RANK[a.sale] - RANK[b.sale] || Number(!!b.featured) - Number(!!a.featured) || SORTS[state.sort](a, b));
}
function cardHtml(t) {
  const inCart = state.all || state.cart.includes(t.id);
  const cls = ["card", t.sale === "vendido" ? "sold" : "", t.sale === "escuchar" ? "listen" : "", inCart && t.sale === "disponible" ? "in" : "", state.current?.id === t.id && !$("#audio").paused ? "playing" : ""].join(" ");
  let action = "";
  if (t.sale === "disponible") action = `<div class="buy"><span class="price">${fmt(unit(1))}</span><button class="add" data-add="${esc(t.id)}" aria-pressed="${inCart}">${inCart ? "✓ En tu pack" : "+ Añadir"}</button></div>`;
  else if (t.sale === "escuchar") action = `<div class="buy"><span class="price"><small>Consultar</small></span><a class="add" href="${wa(`Hola Prey Hunter, quiero información de «${t.title}».`)}" target="_blank" rel="noopener">Escribir</a></div>`;
  const stamp = { vendido: "VENDIDA", reservado: "RESERVADA", escuchar: "SOLO ESCUCHAR" }[t.sale];
  return `<article class="${cls}" data-id="${esc(t.id)}">
    ${stamp ? `<span class="stamp">${stamp}</span>` : ""}
    <button class="disc-btn" data-play="${esc(t.id)}" aria-label="Escuchar ${esc(t.title)}">${disc(t.id)}<span class="play" aria-hidden="true">${state.current?.id === t.id && !$("#audio").paused ? "❚❚" : "▶"}</span></button>
    <h3 title="${esc(t.title)}">${esc(t.title)}</h3>
    <p class="meta">${esc([t.genre, t.bpm ? `${t.bpm} BPM` : "", t.key].filter(Boolean).join(" · "))}</p>
    ${action}</article>`;
}
function renderGrid() {
  const list = visible();
  $("#grid").innerHTML = list.map(cardHtml).join("");
  $("#empty").hidden = list.length > 0 || !state.tracks.length;
  const sale = onSale().length;
  $("#count").textContent = state.tracks.length ? `· ${sale} a la venta de ${state.tracks.length}` : "";
}
function renderChips() {
  const genres = [...new Set(state.tracks.map((t) => t.genre).filter(Boolean))].sort();
  $("#chips").innerHTML = genres.length > 1 ? ["", ...genres].map((g) => `<button class="chip ${g === state.genre ? "on" : ""}" data-genre="${esc(g)}">${g ? esc(g) : "Todo"}</button>`).join("") : "";
}

// ── Planes y barra de compra ───────────────────────────────────────────────
function renderPlans() {
  const p = pr(), n = onSale().length;
  const t2 = p.tiers.filter(([m]) => m > 1);
  $("#plans").innerHTML = `
    <button class="plan" data-plan="one"><h3>Canción exclusiva</h3><span class="big">${fmt(unit(1))}</span><small>Una canción, solo tuya.</small></button>
    <button class="plan" data-plan="custom"><h3>Pack a tu medida</h3><span class="big">desde ${fmt(p.tiers[p.tiers.length - 1][1])} c/u</span><small>Más canciones, menos pagas por cada una.</small>
      <ul class="tiers">${t2.map(([m, v]) => `<li><b>${m}+</b> canciones · ${fmt(v)} c/u</li>`).join("")}</ul></button>
    <button class="plan top" data-plan="all"><span class="tag">TODO</span><h3>Pack exclusivo completo</h3><span class="big">${fmt(p.all)}</span><small>${n ? `Las ${n} canciones a la venta, en un solo pago.` : "Todo el catálogo a la venta."}</small></button>`;
  $("#hero-all-price").textContent = n ? fmt(p.all) : "";
}
function renderBar() {
  const list = picked(), n = list.length, bar = $("#buybar");
  document.body.classList.toggle("nobar", !n && !onSale().length);
  if (!onSale().length) { bar.hidden = true; document.body.classList.add("nobar"); return; }
  bar.hidden = false;
  const sw = $("#bb-switch");
  sw.hidden = true;
  if (!n) {
    $("#bb-total").textContent = `Desde ${fmt(pr().tiers[pr().tiers.length - 1][1])} por canción`;
    $("#bb-nudge").textContent = "Elige tus canciones o llévate todo";
    $("#bb-buy").textContent = `Pack completo · ${fmt(pr().all)}`;
    $("#bb-buy").dataset.mode = "all";
    document.body.classList.remove("nobar");
    return;
  }
  const total = totalFor(n), solo = unit(1) * n;
  const saved = state.all ? onSale().length * unit(1) - total : solo - total;
  $("#bb-total").textContent = `${state.all ? "Pack completo" : `${n} canción${n === 1 ? "" : "es"}`} · ${fmtc(total)}`;
  let nudge = saved > 0 ? `Ahorras ${fmt(saved)}` : "";
  if (!state.all) {
    const next = pr().tiers.find(([m]) => m > n);
    if (next) nudge = `Añade ${next[0] - n} más y cada una baja a ${fmt(next[1])}${saved > 0 ? ` · Ahorras ${fmt(saved)}` : ""}`;
    if (n < onSale().length && total >= pr().all * 0.75) { sw.hidden = false; sw.textContent = `Llévate todo por ${fmt(pr().all)}`; nudge = "El pack completo te sale mejor"; }
  }
  $("#bb-nudge").textContent = nudge || "Cada canción es exclusiva";
  $("#bb-buy").textContent = "Comprar";
  $("#bb-buy").dataset.mode = "buy";
  document.body.classList.remove("nobar");
}
function saveCart() { write("phd-cart", state.cart); }
function toggle(id) {
  const t = byId(id);
  if (!t || t.sale !== "disponible") return;
  if (state.all) { state.all = false; state.cart = onSale().map((x) => x.id); }
  state.cart = state.cart.includes(id) ? state.cart.filter((x) => x !== id) : [...state.cart, id];
  saveCart();
  refreshSale();
}
function refreshSale() { renderGrid(); renderBar(); }

// ── Reproductor ────────────────────────────────────────────────────────────
const audio = $("#audio");
const counted = new Set();
function play(id) {
  const t = byId(id);
  if (!t) return;
  if (state.current?.id === id) { audio.paused ? audio.play().catch(() => {}) : audio.pause(); return; }
  state.current = t;
  audio.src = t.audio;
  audio.play().catch(() => toast("No se pudo reproducir. Toca de nuevo."));
  $("#miniplayer").hidden = false;
  $("#mp-title").textContent = t.title;
  $("#mp-sub").textContent = [t.genre, t.bpm ? `${t.bpm} BPM` : ""].filter(Boolean).join(" · ") || "Prey Hunter";
  $("#mp-disc").setAttribute("style", discStyle(t.id));
  $("#mp-disc").className = "disc mini";
  if (!counted.has(id)) { counted.add(id); api("play", { id }).catch(() => {}); }
  drawWave();
}
function step(dir) {
  const list = visible().filter((t) => t.audio);
  if (!list.length) return;
  const i = list.findIndex((t) => t.id === state.current?.id);
  play(list[(i + dir + list.length) % list.length].id);
}
const PLAY_ICON = '<path fill="currentColor" d="M8 5v14l11-7z"/>', PAUSE_ICON = '<path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/>';
function syncPlaying() {
  const on = !audio.paused;
  $("#miniplayer").classList.toggle("on", on);
  $("#mp-ico").innerHTML = on ? PAUSE_ICON : PLAY_ICON;
  $$(".card").forEach((c) => {
    const here = on && c.dataset.id === state.current?.id;
    c.classList.toggle("playing", here);
    const p = $(".play", c);
    if (p) p.textContent = here ? "❚❚" : "▶";
  });
}
function drawWave() {
  const c = $("#mp-wave");
  if (!c || c.offsetParent === null) return;
  const dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
  const g = c.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const peaks = state.current?.peaks?.length ? state.current.peaks : Array.from({ length: 60 }, (_, i) => 30 + 25 * Math.sin(i / 3));
  const k = audio.duration ? audio.currentTime / audio.duration : 0, bw = w / peaks.length;
  peaks.forEach((p, i) => {
    const bh = Math.max(3, (p / 100) * h);
    g.fillStyle = i / peaks.length <= k ? "#ff2d87" : "rgba(255,255,255,.28)";
    g.fillRect(i * bw + 0.5, (h - bh) / 2, Math.max(1, bw - 1.5), bh);
  });
}
audio.addEventListener("play", syncPlaying);
audio.addEventListener("pause", syncPlaying);
audio.addEventListener("ended", () => step(1));
audio.addEventListener("timeupdate", () => { $("#mp-time").textContent = time(audio.currentTime || 0); drawWave(); });
$("#mp-wave").addEventListener("click", (e) => { const r = e.currentTarget.getBoundingClientRect(); if (audio.duration) audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration; });
$("#mp-play").addEventListener("click", () => (state.current ? play(state.current.id) : step(1)));
$("#mp-prev").addEventListener("click", () => step(-1));
$("#mp-next").addEventListener("click", () => step(1));
addEventListener("resize", drawWave);

// ── Utilidades de pantalla ─────────────────────────────────────────────────
const modal = $("#modal");
const wa = (text) => `https://wa.me/${String(state.settings?.whatsapp || "573163136529").replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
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
const steps = (n) => `<div class="steps">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;
const payLines = (p, withAmount = "") => `<div class="pay">${(p.lines || []).map(([k, v]) => `<div class="ln"><div><span>${esc(k)}</span><br><b>${esc(v)}</b></div><button class="cp" data-copy="${esc(v)}">Copiar</button></div>`).join("")}${p.link ? `<div class="ln"><div><span>Enlace de pago</span><br><b>${esc(p.name)}</b></div><a class="cp" href="${esc(p.link)}" target="_blank" rel="noopener">Abrir</a></div>` : ""}</div>${withAmount}${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}`;

// ── Datos del comprador ────────────────────────────────────────────────────
async function loadMe(markSeen = false) {
  if (!state.token) { state.me = null; return null; }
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
function guessCountry() {
  return { COP: "Colombia", CLP: "Chile", EUR: "", USD: "" }[state.cur] || "";
}
function dataForm() {
  const total = totalFor(picked().length);
  sheet(`${steps(1)}<h2>Tus datos</h2>
    <div class="sum"><b>${picked().length} canción${picked().length === 1 ? "" : "es"}</b> · ${fmtc(total)}</div>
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
  if (!list.length) { toast("Elige al menos una canción"); return location.hash = "#catalogo"; }
  if (!state.token || !(await loadMe())) return dataForm();
  methodStep();
}
function methodStep() {
  const list = picked(), total = totalFor(list.length);
  const options = state.settings.pay.filter((p) => p.currency === state.cur);
  const who = state.me?.fan?.name ? `<p class="muted">Comprando como <b>${esc(state.me.fan.name)}</b> · <a href="#" data-notme>no soy yo</a></p>` : "";
  sheet(`${steps(2)}<h2>¿Cómo quieres pagar?</h2>${who}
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
    await Promise.all([loadMe(), reloadCatalog()]);
    orderStep(order.id);
  } catch (e) {
    if (e.status === 409) { await reloadCatalog(); state.cart = state.cart.filter((id) => byId(id)?.sale === "disponible"); saveCart(); refreshSale(); modal.close(); }
    throw e;
  }
}
const dlBase = (() => {
  const fixed = (window.PHD_FULL || "").replace(/\/+$/, ""), link = window.PHD_ENLACE || "";
  let found = { at: 0, url: "" };
  return async () => {
    if (fixed || !link) return fixed;
    if (Date.now() - found.at > 60_000) {
      try {
        const { url } = await (await fetch(`${link}${link.includes("?") ? "&" : "?"}t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) })).json();
        found = { at: Date.now(), url: /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url) ? url : "" };
      } catch { found = { at: 0, url: "" }; }
    }
    return found.url;
  };
})();
async function downloadOne(path) {
  const base = await dlBase();
  if (!base) throw new Error("Mi PC está apagado ahora mismo. Tu compra está guardada: vuelve en unos minutos o escríbeme por WhatsApp.");
  const a = document.createElement("a");
  a.href = `${base}${path}`;
  a.rel = "noopener";
  document.body.append(a);
  a.click();
  a.remove();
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
         <p class="muted" style="font-size:.8rem">Cada canción es exclusiva y para tocarla en tus shows. No se distribuye. Guarda esta página: puedes volver a descargar cuando quieras.</p>`
      : `<p class="muted">Tu pago está confirmado. Estoy preparando los archivos; si no aparecen en unos minutos, escríbeme.</p>`;
  }
  return `<div class="ord" data-order="${esc(o.id)}"><header><div><b>${esc(o.code)}</b><br><small class="muted">${esc(items)} · ${fmtc(o.total, o.currency)}</small></div>${badge}</header>${full ? body : ""}</div>`;
}
function orderStep(id) {
  const o = state.me?.orders.find((x) => x.id === id);
  if (!o) return;
  const done = ["pagado", "entregado"].includes(o.status);
  sheet(`${steps(done || o.status === "pago_reportado" ? 3 : 2)}<h2>${done ? "¡Listo, son tuyas!" : o.status === "pago_reportado" ? "Pago en revisión" : "Realiza tu pago"}</h2>${orderCard(o)}<p class="muted" style="font-size:.8rem">¿Dudas? <a href="${wa(`Hola Prey Hunter, tengo una duda con mi pedido ${o.code}.`)}" target="_blank" rel="noopener">Escríbeme por WhatsApp</a></p>`, { type: "order", id });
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
    <p class="muted" style="font-size:.78rem">Tu enlace privado para entrar desde otro equipo: <a href="#" data-mylink>copiar</a></p>`, { type: "mine", tab });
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
          reloadCatalog();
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

// ── Carga ──────────────────────────────────────────────────────────────────
async function reloadCatalog() {
  const data = await api(`catalog${params.get("sala") ? `?sala=${encodeURIComponent(params.get("sala"))}` : ""}`);
  state.settings = data.settings;
  state.tracks = data.tracks;
  state.room = data.room;
  state.cart = state.cart.filter((id) => byId(id)?.sale === "disponible");
  saveCart();
  renderAll();
}
function renderSocial() {
  const s = state.settings;
  $("#social").innerHTML = [["Instagram", s.instagram], ["TikTok", s.tiktok], ["Spotify", s.spotify], ["YouTube", s.youtube]].filter(([, u]) => u).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("");
  $("#artist-name").textContent = s.artist;
  $("#bio").textContent = s.bio;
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
  const sel = $("#cur");
  sel.innerHTML = Object.keys(state.settings.pricing).map((c) => `<option ${c === state.cur ? "selected" : ""}>${c}</option>`).join("");
}
function renderAll() {
  renderCur(); renderRoom(); renderPlans(); renderChips(); renderGrid(); renderBar(); renderPay(); renderSocial();
}

document.addEventListener("click", safe(async (e) => {
  const t = e.target;
  const add = t.closest("[data-add]"), pl = t.closest("[data-play]"), chip = t.closest("[data-genre]");
  if (add) return toggle(add.dataset.add);
  if (pl) return play(pl.dataset.play);
  if (chip) { state.genre = chip.dataset.genre; renderChips(); return renderGrid(); }
  const plan = t.closest("[data-plan]");
  if (plan) {
    if (plan.dataset.plan === "all") { state.all = true; refreshSale(); return startCheckout(); }
    state.all = false; refreshSale();
    toast(plan.dataset.plan === "one" ? "Elige tu canción y pulsa «+ Añadir»" : "Añade las que quieras: entre más, menos pagas por cada una");
    return $("#catalogo").scrollIntoView();
  }
  if (t.closest("#hero-all")) { state.all = true; refreshSale(); return startCheckout(); }
  if (t.closest("#bb-buy")) { if ($("#bb-buy").dataset.mode === "all") state.all = true; refreshSale(); return startCheckout(); }
  if (t.closest("#bb-switch")) { state.all = true; refreshSale(); return startCheckout(); }
  if (t.closest("#btn-mine")) return mineView();
  const cp = t.closest("[data-copy]");
  if (cp) return copyText(cp.dataset.copy, cp);
  const method = t.closest("[data-method]");
  if (method) return createOrder(method.dataset.method);
  const pc = t.closest("[data-paycard]");
  if (pc) return showPay(pc.dataset.paycard);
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
  if (t.closest("[data-mylink]")) { e.preventDefault(); return copyText(`${location.origin}${location.pathname}#mi=${state.token}`, null).then(() => toast("Enlace privado copiado. No lo compartas.")); }
  const go = t.closest("[data-goto]");
  if (go) setTimeout(() => (location.hash = go.dataset.goto), 50);
}));
document.addEventListener("submit", safe(async (e) => {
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
$("#cur").addEventListener("change", (e) => { state.cur = e.target.value; write("phd-cur", state.cur); renderPlans(); refreshSale(); });
$("#q").addEventListener("input", (e) => { state.q = e.target.value; renderGrid(); });
$("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(); });

(async function init() {
  $("#year").textContent = new Date().getFullYear();
  try {
    await reloadCatalog();
  } catch (e) {
    $("#grid").innerHTML = `<p class="muted">${esc(e.message)} <a href="">Reintentar</a></p>`;
    return;
  }
  state.cur = detectCurrency();
  renderAll();
  await loadMe();
  poll();
  const only = params.get("t");
  if (only && byId(only)) {
    const el = $(`.card[data-id="${CSS.escape(only)}"]`);
    el?.classList.add("hl");
    el?.scrollIntoView({ block: "center" });
  }
})();
