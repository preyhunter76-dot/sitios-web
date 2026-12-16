import { subirArchivo } from "./subir.js";
import { celebrate, initMotion, reducedMotion, runIntro, stepTransition } from "./motion.js";
import "./style.css";

const MAX = 250 * 1024 * 1024;
const TYPES = { mp3: "audio/mpeg", wav: "audio/wav", aif: "audio/aiff", aiff: "audio/aiff", flac: "audio/flac", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg" };
const DRAFT_KEY = "cm-demo-borrador";
const DRAFT_FIELDS = ["cancion", "estilo", "fechaLanzamiento", "tipo", "colaboradores", "compositores", "bpm", "tonalidad", "voz", "explicito", "idioma", "ia", "productores", "musicos", "isrc", "letra", "artista", "nombreCompleto", "telefono", "correo", "pais", "enlaces", "mensaje"];

const $ = (id) => document.getElementById(id);
const form = $("form"), fileInput = $("file"), drop = $("drop"), errorBox = $("error");
const steps = [...form.querySelectorAll(".step")];
const preview = new Audio();
preview.preload = "auto";
let cover = null, mark = null, file = null, step = 0, scene = null, audioLinked = false, peaks = null;

$("y").textContent = String(new Date().getFullYear());

// ── 3D stage (loaded after first paint; static gradient if WebGL is missing) ──
async function bootScene() {
  const canvas = $("stage");
  try {
    const test = document.createElement("canvas");
    if (!(test.getContext("webgl2") || test.getContext("webgl"))) throw new Error("sin WebGL");
    const { createScene } = await import("./scene.js");
    scene = createScene(canvas, { reduced: reducedMotion });
    document.documentElement.classList.add("has-3d");
  } catch {
    canvas.remove();
  }
}

// ── Helpers ──
const extOf = (name) => (name.split(".").pop() || "").toLowerCase();
const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const fmtTime = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
const v = (n) => String(form.elements[n]?.value || "").trim();

function showError(msg, field) {
  errorBox.textContent = msg;
  errorBox.hidden = !msg;
  if (field) { const el = form.elements[field]; el?.focus?.(); el?.setAttribute?.("aria-invalid", "true"); }
}
form.addEventListener("input", (e) => { e.target.removeAttribute?.("aria-invalid"); if (!errorBox.hidden) showError(""); saveDraft(); });

// ── Draft (text fields only, never the audio or the legal boxes) ──
function saveDraft() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.fromEntries(DRAFT_FIELDS.map((k) => [k, v(k)])))); } catch { /* private mode */ }
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
    for (const k of DRAFT_FIELDS) if (d[k] && form.elements[k]) form.elements[k].value = d[k];
  } catch { /* nothing saved */ }
}

// ── Release date ──
const sinFecha = form.elements.sinFecha, fecha = form.elements.fechaLanzamiento;
sinFecha.addEventListener("change", () => { fecha.disabled = sinFecha.checked; if (sinFecha.checked) fecha.value = ""; });

// ── Audio: pick, preview, waveform, link to the 3D stage ──
function setFile(f) {
  if (!f) return;
  const ext = extOf(f.name);
  if (!TYPES[ext]) return showError("Formato no permitido. Usa MP3, WAV, AIFF, FLAC, M4A u OGG.");
  if (f.size > MAX) return showError(`El archivo pesa ${fmtSize(f.size)}. El máximo es 250 MB; exporta en MP3 320 o WAV 16-bit.`);
  file = f;
  setMark(null);
  showError("");
  drop.classList.add("has-file");
  const t = $("dropText");
  t.textContent = "";
  const b = document.createElement("b"); b.textContent = f.name;
  t.append(b, ` · ${fmtSize(f.size)} · toca para cambiarlo`);
  if (preview.src) URL.revokeObjectURL(preview.src);
  preview.src = URL.createObjectURL(f);
  $("player").hidden = false;
  $("audioInfo").textContent = "";
  peaks = null;
  drawWave();
  if (scene && !audioLinked) audioLinked = scene.connectAudio(preview);
  decodePeaks(f);
}
async function decodePeaks(f) {
  if (f.size > 80e6) return; // very large WAVs: skip decoding, the bar still works
  try {
    const ab = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await f.arrayBuffer());
    if (file !== f) return;
    const ch = ab.getChannelData(0), n = 160, step = Math.max(1, Math.floor(ch.length / n)), out = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 24) m = Math.max(m, Math.abs(ch[j])); out.push(m); }
    const top = Math.max(...out, 0.001);
    peaks = out.map((x) => x / top);
    $("audioInfo").textContent = `${fmtTime(ab.duration)} · ${ab.sampleRate / 1000} kHz · ${ab.numberOfChannels === 1 ? "mono" : "estéreo"}`;
    drawWave();
  } catch {
    $("audioInfo").textContent = "Vista previa no disponible para este formato en tu navegador; se enviará igual.";
  }
}
function drawWave() {
  const c = $("wave"), r = c.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  if (!r.width) return;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext("2d"), w = c.width, h = c.height;
  const data = peaks || Array.from({ length: 160 }, (_, i) => 0.08 + 0.05 * Math.sin(i / 3));
  const prog = preview.duration ? preview.currentTime / preview.duration : 0, bw = w / data.length;
  g.clearRect(0, 0, w, h);
  data.forEach((p, i) => {
    const bh = Math.max(2 * dpr, p * h * 0.9);
    g.fillStyle = i / data.length < prog ? "#3bf26b" : "#2b352e";
    g.fillRect(i * bw + bw * 0.18, (h - bh) / 2, Math.max(1, bw * 0.64), bh);
  });
  $("time").textContent = `${fmtTime(preview.currentTime)} / ${fmtTime(preview.duration)}`;
}
let waveRaf = 0;
const waveTick = () => { drawWave(); waveRaf = preview.paused ? 0 : requestAnimationFrame(waveTick); };
preview.addEventListener("play", () => { $("playBtn").textContent = "❚❚"; if (!waveRaf) waveRaf = requestAnimationFrame(waveTick); });
preview.addEventListener("pause", () => { $("playBtn").textContent = "▶"; drawWave(); });
preview.addEventListener("loadedmetadata", drawWave);
$("playBtn").addEventListener("click", () => (preview.paused ? preview.play() : preview.pause()));
$("wave").parentElement.addEventListener("click", (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  if (preview.duration) { preview.currentTime = ((e.clientX - r.left) / r.width) * preview.duration; drawWave(); }
});
addEventListener("resize", drawWave);
fileInput.addEventListener("change", () => setFile(fileInput.files?.[0]));
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => setFile(e.dataTransfer?.files?.[0]));

// ── Best 30 seconds and optional cover art ──
function setMark(seconds) {
  mark = seconds;
  $("markBtn").textContent = seconds === null ? "Dale play y pulsa aquí donde empieza" : `Empieza en ${fmtTime(seconds)} · pulsa para cambiarlo`;
}
$("markBtn").addEventListener("click", () => {
  if (!file) return showError("Primero sube el audio.");
  setMark(Math.floor(preview.currentTime));
});
function clearCover(msg = "") { cover = null; $("cover").value = ""; $("coverInfo").textContent = msg; }
$("cover").addEventListener("change", async () => {
  const f = $("cover").files?.[0];
  if (!f) return clearCover();
  cover = null;
  if (!["image/jpeg", "image/png"].includes(f.type)) return clearCover("Solo JPG o PNG.");
  if (f.size > 25 * 1024 * 1024) return clearCover("La carátula no puede pesar más de 25 MB.");
  try {
    const img = await createImageBitmap(f);
    if (img.width !== img.height || img.width < 3000) return clearCover(`Tu imagen es de ${img.width}×${img.height}. Debe ser cuadrada de 3000×3000 o más.`);
    cover = f;
    $("coverInfo").textContent = `Lista: ${img.width}×${img.height}`;
  } catch {
    clearCover("No pudimos leer esa imagen.");
  }
});

// ── Validation per step ──
function collect() {
  return {
    cancion: v("cancion"), estilo: v("estilo"), fechaLanzamiento: v("fechaLanzamiento"), sinFecha: sinFecha.checked, tipo: v("tipo"),
    publicada: form.elements.publicada.value === "si", colaboradores: v("colaboradores"), compositores: v("compositores"),
    voz: v("voz"), explicito: v("explicito"), idioma: v("idioma"), ia: v("ia"), productores: v("productores"), musicos: v("musicos"), isrc: v("isrc"), letra: v("letra"), previewSegundo: mark,
    bpm: v("bpm"), tonalidad: v("tonalidad"), artista: v("artista"), nombreCompleto: v("nombreCompleto"), telefono: v("telefono"),
    correo: v("correo"), pais: v("pais"), enlaces: v("enlaces"), mensaje: v("mensaje"),
    autorizacion: form.elements.autorizacion.checked, privacidad: form.elements.privacidad.checked, sitio_web: v("sitio_web"),
  };
}
function checkStep(i, d) {
  if (i === 0) {
    for (const [k, label] of [["cancion", "el nombre de la canción"], ["estilo", "el estilo de la canción"], ["compositores", "el compositor"]]) if (!d[k]) return [`Falta ${label}.`, k];
    if (!d.sinFecha && !d.fechaLanzamiento) return ["Elige la fecha de lanzamiento o marca «Aún sin fecha».", "fechaLanzamiento"];
    for (const [k, label] of [["voz", "si la canción tiene voz"], ["explicito", "si la letra es explícita"], ["ia", "si se usó inteligencia artificial"]]) if (!d[k]) return [`Indica ${label}.`, k];
    if (d.bpm && !/^\d{2,3}$/.test(d.bpm)) return ["El BPM debe ser un número (por ejemplo 124).", "bpm"];
  }
  if (i === 1) {
    for (const [k, label] of [["artista", "tu nombre artístico"], ["nombreCompleto", "tu nombre completo"], ["telefono", "tu teléfono"], ["correo", "tu correo"]]) if (!d[k]) return [`Falta ${label}.`, k];
    if (d.nombreCompleto.length < 3) return ["Escribe tu nombre completo.", "nombreCompleto"];
    if (!/^\+?[\d\s().-]{7,25}$/.test(d.telefono) || d.telefono.replace(/\D/g, "").length < 7) return ["El teléfono no es válido (incluye el indicativo del país).", "telefono"];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.correo)) return ["El correo no es válido.", "correo"];
  }
  if (i === 2 && !file) return ["Sube el audio de tu canción."];
  if (i === 3) {
    if (!d.autorizacion) return ["Confirma que tienes los derechos o la autorización de todos los participantes.", "autorizacion"];
    if (!d.privacidad) return ["Acepta el tratamiento de datos para poder enviar el demo.", "privacidad"];
  }
  return null;
}

// ── Wizard ──
function renderRail() {
  for (const li of $("rail").children) {
    const n = Number(li.dataset.step);
    li.toggleAttribute("data-done", n < step);
    if (n === step) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
  }
  $("railBar").style.transform = `scaleY(${(step + 1) / steps.length})`;
  $("back").hidden = step === 0;
  $("next").hidden = step === steps.length - 1;
  $("send").hidden = step !== steps.length - 1;
}
function renderReview(d) {
  const rows = [
    ["Canción", d.cancion], ["Estilo", d.estilo], ["Tipo", d.tipo], ["Lanzamiento", d.sinFecha ? "Aún sin fecha" : d.fechaLanzamiento],
    ["Estado", d.publicada ? "Ya publicada" : "Inédita"], ["Colaboradores", d.colaboradores || "Ninguno"], ["Compositor(es)", d.compositores],
    ["BPM / tonalidad", [d.bpm, d.tonalidad].filter(Boolean).join(" · ") || "—"], ["Artista", d.artista], ["Nombre completo", d.nombreCompleto],
    ["Teléfono", d.telefono], ["Correo", d.correo], ["País / ciudad", d.pais || "—"], ["Audio", file ? `${file.name} · ${fmtSize(file.size)}` : "—"],
    ["Tiene voz", d.voz === "si" ? "Sí" : "No"], ["Explícita", d.explicito === "si" ? "Sí" : "No"], ["Uso de IA", d.ia === "AI-Assisted" ? "Con ayuda de IA" : "Sin IA"],
    ["Mejor parte", mark === null ? "La elige el sello" : `Desde ${fmtTime(mark)}`], ["Carátula", cover ? cover.name : "Sin carátula"],
  ];
  const dl = $("review");
  dl.textContent = "";
  for (const [k, val] of rows) {
    const wrap = document.createElement("div");
    const dt = document.createElement("dt"); dt.textContent = k;
    const dd = document.createElement("dd"); dd.textContent = val;
    wrap.append(dt, dd);
    dl.append(wrap);
  }
}
async function go(to) {
  if (to === step || to < 0 || to >= steps.length) return;
  const dir = to > step ? 1 : -1;
  if (dir > 0) {
    for (let i = step; i < to; i++) { const bad = checkStep(i, collect()); if (bad) { await jump(i); return showError(bad[0], bad[1]); } }
  }
  showError("");
  if (to === 3) renderReview(collect());
  const from = steps[step];
  step = to;
  renderRail();
  await stepTransition(from, steps[to], dir);
  drawWave();
  const top = form.getBoundingClientRect().top + scrollY - 110;
  if (scrollY > top) scrollTo({ top, behavior: reducedMotion ? "auto" : "smooth" });
}
async function jump(i) {
  if (i === step) return;
  const from = steps[step]; step = i; renderRail();
  await stepTransition(from, steps[i], -1);
}
$("next").addEventListener("click", () => go(step + 1));
$("back").addEventListener("click", () => go(step - 1));
for (const li of $("rail").children) li.addEventListener("click", () => go(Number(li.dataset.step)));
form.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.type !== "checkbox" && step < steps.length - 1) { e.preventDefault(); go(step + 1); }
});

// ── Send ──
function setBusy(on, pct = 0) {
  $("send").disabled = on;
  $("back").disabled = on;
  $("send").textContent = on ? (pct >= 100 ? "Registrando…" : "Subiendo…") : "Enviar demo";
  $("progress").hidden = !on;
  $("bar").style.width = `${pct}%`;
  $("pct").textContent = `${Math.round(pct)}%`;
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const d = collect();
  for (let i = 0; i < steps.length; i++) { const bad = checkStep(i, d); if (bad) { if (i !== step) await jump(i); return showError(bad[0], bad[1]); } }
  showError("");
  setBusy(true, 0);
  try {
    const subida = await subirArchivo(file, {}, (loaded) => setBusy(true, Math.min(99, (loaded / file.size) * 100)));
    const art = cover ? await subirArchivo(cover, { portada: true, contentType: cover.type }) : null;
    setBusy(true, 100);
    const r = await fetch("/api/enviar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...d, ...(art ? { portada: { path: art.path } } : {}), audio: { id: subida.id, partes: subida.partes, nombreArchivo: file.name } }),
    });
    const res = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(res.error || "No pudimos registrar el envío.");
    preview.pause();
    form.hidden = true;
    $("done").hidden = false;
    $("doneText").textContent = `Gracias, ${d.artista}. «${d.cancion}» ya está en el estudio de Cartel Music. Si encaja con el sello te escribimos a ${d.correo} o al ${d.telefono}.`;
    $("doneId").textContent = (res.id || "").slice(0, 8).toUpperCase();
    scene?.celebrate();
    celebrate($("done"));
    try { const keep = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}"); localStorage.setItem(DRAFT_KEY, JSON.stringify({ artista: keep.artista, nombreCompleto: keep.nombreCompleto, telefono: keep.telefono, correo: keep.correo, pais: keep.pais, enlaces: keep.enlaces })); } catch { /* */ }
    $("done").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  } catch (err) {
    setBusy(false);
    const msg = err instanceof Error ? err.message : String(err);
    showError(/network|failed to fetch|load failed/i.test(msg) ? "Se cortó la conexión durante la subida. Revisa tu internet y vuelve a intentarlo." : msg);
  }
});

$("again").addEventListener("click", () => {
  const keep = ["artista", "nombreCompleto", "telefono", "correo", "pais", "enlaces"];
  for (const el of form.elements) {
    if (!el.name || keep.includes(el.name) || el.type === "radio") continue;
    if (el.type === "checkbox") el.checked = false; else if (el.tagName === "SELECT") el.selectedIndex = 0; else el.value = "";
  }
  form.elements.publicada.value = "no";
  fecha.disabled = false;
  file = null; fileInput.value = ""; peaks = null;
  setMark(null); clearCover();
  preview.pause(); preview.removeAttribute("src");
  drop.classList.remove("has-file");
  $("dropText").innerHTML = "<b>Arrastra tu canción aquí</b> o toca para elegirla";
  $("player").hidden = true;
  $("audioInfo").textContent = "";
  setBusy(false);
  steps.forEach((s, i) => { s.hidden = i !== 0; });
  step = 0; renderRail();
  $("done").hidden = true;
  form.hidden = false;
  form.elements.cancion.focus();
});

// ── «Pregúntale al sello»: chat with the label's assistant ──
const chat = $("chat"), chatBtn = $("chatBtn"), chatLog = $("chatLog"), chatInput = $("chatInput");
const history = [];
function bubble(role, text) {
  const b = document.createElement("div");
  b.className = `msg ${role}`;
  b.textContent = text;
  chatLog.append(b);
  chatLog.scrollTop = chatLog.scrollHeight;
  return b;
}
function openChat(open) {
  chat.hidden = !open;
  chatBtn.setAttribute("aria-expanded", String(open));
  chatBtn.classList.toggle("on", open);
  if (open) {
    if (!chatLog.children.length) bubble("bot", "¡Hola! Soy el asistente de Cartel Music. Pregúntame cómo enviar tu demo, qué géneros aceptamos o qué pasa si te firmamos.");
    setTimeout(() => chatInput.focus(), 50);
  }
}
async function ask(q) {
  q = q.trim();
  if (!q) return;
  $("chatChips").hidden = true;
  bubble("user", q);
  history.push({ role: "user", content: q });
  const wait = bubble("bot typing", "Escribiendo…");
  chatInput.disabled = true;
  try {
    const r = await fetch("/api/agente", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-10) }) });
    const res = await r.json().catch(() => ({}));
    const answer = res.answer || res.error || "No pude responder ahora. Escríbenos por WhatsApp al +57 316 313 6529.";
    wait.className = "msg bot";
    wait.textContent = answer;
    history.push({ role: "assistant", content: answer });
  } catch {
    wait.className = "msg bot";
    wait.textContent = "Se cortó la conexión. Inténtalo de nuevo o escríbenos por WhatsApp al +57 316 313 6529.";
  } finally {
    chatInput.disabled = false;
    chatInput.focus();
    chatLog.scrollTop = chatLog.scrollHeight;
  }
}
chatBtn.addEventListener("click", () => openChat(chat.hidden));
$("chatClose").addEventListener("click", () => openChat(false));
$("chatForm").addEventListener("submit", (e) => { e.preventDefault(); const q = chatInput.value; chatInput.value = ""; ask(q); });
for (const c of $("chatChips").children) c.addEventListener("click", () => ask(c.textContent));
addEventListener("keydown", (e) => { if (e.key === "Escape" && !chat.hidden) openChat(false); });

// ── Boot ──
loadDraft();
renderRail();
const hero = initMotion(() => scene); // sets the starting poses now, so nothing flashes when the intro opens
bootScene();
runIntro().then(() => hero?.play());
