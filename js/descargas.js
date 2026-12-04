// Descarga libre: una canción con un clic, o varias juntas en un pack (.zip con una carpeta).
import { zip } from "./zip.js";

// La descarga trae la canción completa desde el PC de Prey Hunter; escuchar sigue siendo el demo.
// PHD_FULL: dirección fija (en el propio PC). PHD_ENLACE: archivo donde el PC anota su dirección del momento.
const FIXED = (window.PHD_FULL || "").replace(/\/+$/, "");
const LINK = window.PHD_ENLACE || "";
const FULL = !!(FIXED || LINK);
const MAX = FULL ? 15 : 60; // por pack: cuida la memoria del celular y el tráfico
const OFFLINE = "La canción completa se descarga cuando el PC de Prey Hunter está encendido. Inténtalo más tarde.";
const FOLDER = "Prey Hunter Demos";
const $ = (s) => document.querySelector(s);

let byId, esc, toast, onChange;
let picks = [];
let job = null; // pack en preparación (AbortController)

try { picks = JSON.parse(localStorage.getItem("phd-pack")) || []; } catch { picks = []; }

// Lo vendido o reservado en exclusiva no se regala.
export const isFree = (t) => !!t?.audio && t.sale !== "vendido" && t.sale !== "reservado";
export const isPicked = (id) => picks.includes(id);

const clean = (s) => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Demo";
const extension = (url) => /\.(mp3|m4a|wav|ogg|aac)(?:\?|$)/i.exec(url)?.[1].toLowerCase() || "mp3";
const fileName = (t) => (FULL ? `${clean(t.title)} (Prey Hunter).mp3` : `${clean(t.title)} (Prey Hunter Demo).${extension(t.audio)}`);
let found = { at: 0, url: "" };
async function base() {
  if (FIXED || !LINK) return FIXED;
  if (Date.now() - found.at > 60_000) {
    try {
      const { url } = await (await fetch(`${LINK}?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(8000) })).json();
      found = { at: Date.now(), url: /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url) ? url : "" };
    } catch { found = { at: 0, url: "" }; }
  }
  return found.url;
}
const source = (t, from) => (FULL ? `${from}/d/${encodeURIComponent(t.id)}` : t.audio);
// Comprueba que el PC esté respondiendo antes de intentar la descarga.
async function reach(t) {
  const from = await base();
  const ok = from && (await fetch(source(t, from), { method: "HEAD", signal: AbortSignal.timeout(12000) }).then((r) => r.ok, () => false));
  if (!ok) found.at = 0;
  return ok ? from : "";
}
const count = (n) => `${n} ${n === 1 ? "canción" : "canciones"}`;

function save(href, name) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.rel = "noopener";
  document.body.append(a);
  a.click();
  a.remove();
}

export async function download(id) {
  const t = byId(id);
  if (!isFree(t)) return toast("Esta canción no está en descarga libre.");
  if (FULL) {
    toast("Preparando la descarga…");
    const from = await reach(t);
    if (!from) return toast(OFFLINE);
    save(source(t, from), fileName(t));
    return toast(`Descargando «${t.title}» completa`);
  }
  const url = new URL(t.audio, location.href);
  // En la nube el propio servidor la entrega como archivo adjunto (funciona mejor en celulares).
  if (url.pathname.includes("/storage/v1/object/public/")) url.searchParams.set("download", fileName(t));
  save(url.href, fileName(t));
  toast(`Descargando «${t.title}»`);
}

function store() {
  localStorage.setItem("phd-pack", JSON.stringify(picks));
  const n = picks.length;
  const badge = $("#pack-badge");
  badge.hidden = !n;
  badge.textContent = n;
  $("#packbar").hidden = !n;
  $("#packbar-count").textContent = `${count(n)} en tu pack`;
  document.body.classList.toggle("has-pack", n > 0);
  if (!$("#pack").hidden) render();
  onChange();
}

export function togglePick(id) {
  if (isPicked(id)) picks = picks.filter((x) => x !== id);
  else if (!isFree(byId(id))) return toast("Esta canción no está en descarga libre.");
  else if (picks.length >= MAX) return toast(`Cada pack lleva hasta ${MAX} canciones. Descarga este y arma otro.`);
  else picks = [...picks, id];
  store();
}

export function pickMany(ids) {
  const fresh = ids.filter((id) => !isPicked(id) && isFree(byId(id)));
  const room = MAX - picks.length;
  picks = [...picks, ...fresh.slice(0, room)];
  store();
  if (fresh.length > room) toast(`Entraron ${room}: cada pack lleva hasta ${MAX} canciones.`);
}

const megas = (list) => Math.max(1, Math.round(list.reduce((s, t) => s + (FULL ? 12e6 : (t.duration || 75) * 16000), 0) / 1e6));

function render() {
  const list = picks.map(byId);
  $("#pack-list").innerHTML = list.length
    ? list.map((t) => `<div class="item" data-id="${esc(t.id)}"><img src="${esc(t.cover)}" alt=""><div><b>${esc(t.title)}</b><p class="muted">${esc(t.genre || "Prey Hunter")}</p></div>${job ? "" : `<button class="remove" type="button">Quitar</button>`}</div>`).join("")
    : `<p class="muted">Todavía no eliges canciones. Marca la casilla «+» de las que quieras.</p>`;
  $("#pack-total").textContent = list.length ? `${count(list.length)} · unos ${megas(list)} MB` : "";
  $("#pack-go").disabled = !list.length || !!job;
  $("#pack-clear").hidden = !list.length || !!job;
  $("#pack-progress").hidden = !job;
}

export function openPack() {
  $("#pack").hidden = false;
  document.body.style.overflow = "hidden";
  if (!job) $("#pack-status").textContent = "";
  render();
  $("#pack-close").focus();
}
export function closePack() {
  job?.abort();
  $("#pack").hidden = true;
  document.body.style.overflow = "";
}

async function grab(t, signal, from) {
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(source(t, from), { signal });
      if (!r.ok) throw new Error(r.status);
      return new Uint8Array(await r.arrayBuffer());
    } catch (e) {
      if (signal.aborted || tries >= 2) throw e;
    }
  }
}

async function downloadPack() {
  const list = picks.map(byId);
  if (!list.length || job) return;
  const mine = (job = new AbortController());
  const files = new Array(list.length);
  const status = $("#pack-status"), bar = $("#pack-progress");
  bar.max = list.length;
  bar.value = 0;
  status.textContent = `Preparando 0 de ${list.length}…`;
  render();
  let next = 0, done = 0;
  const from = await base();
  const worker = async () => {
    while (next < list.length && !mine.signal.aborted) {
      const i = next++;
      try { files[i] = { t: list[i], data: await grab(list[i], mine.signal, from) }; } catch { /* se informa al final */ }
      if (mine.signal.aborted) return;
      bar.value = ++done;
      status.textContent = `Preparando ${done} de ${list.length}…`;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (mine.signal.aborted) { job = null; if (!$("#pack").hidden) render(); return; }

  const used = new Set();
  const entries = files.filter(Boolean).map(({ t, data }) => {
    let name = fileName(t);
    for (let n = 2; used.has(name.toLowerCase()); n++) name = fileName({ ...t, title: `${t.title} ${n}` });
    used.add(name.toLowerCase());
    return { name: `${FOLDER}/${name}`, data };
  });
  job = null;
  if (!entries.length) {
    status.textContent = FULL ? OFFLINE : "No se pudo descargar. Revisa tu internet e inténtalo de nuevo.";
    return render();
  }
  const url = URL.createObjectURL(zip(entries));
  save(url, `${FOLDER} - ${count(entries.length)}.zip`);
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  const failed = list.length - entries.length;
  status.textContent = failed
    ? `Listo, pero ${count(failed)} no se pudo bajar. Vuelve a intentarlo.`
    : `Listo: ${count(entries.length)} en la carpeta «${FOLDER}». Búscalo en tus descargas.`;
  render();
}

export function initDownloads(deps) {
  ({ byId, esc, toast, onChange } = deps);
  picks = picks.filter((id) => isFree(byId(id))).slice(0, MAX);
  $("#btn-pack").addEventListener("click", openPack);
  $("#packbar-open").addEventListener("click", openPack);
  $("#packbar-go").addEventListener("click", () => { openPack(); void downloadPack(); });
  $("#packbar-clear").addEventListener("click", () => { picks = []; store(); });
  $("#pack-close").addEventListener("click", closePack);
  $("#pack").addEventListener("click", (e) => { if (e.target.id === "pack") closePack(); });
  $("#pack-go").addEventListener("click", () => void downloadPack());
  $("#pack-clear").addEventListener("click", () => { picks = []; $("#pack-status").textContent = ""; store(); });
  $("#pack-list").addEventListener("click", (e) => {
    if (e.target.classList.contains("remove")) togglePick(e.target.closest(".item").dataset.id);
  });
  store();
}
