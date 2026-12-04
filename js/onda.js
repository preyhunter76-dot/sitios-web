// Forma de onda del reproductor, como en un software de DJ:
// arriba la onda ampliada que corre bajo la línea central (se arrastra para buscar) y abajo la canción completa.
const WINDOW = 8; // segundos visibles en la onda ampliada
const COLORS = ["#1f6bff", "#ff9d2e", "#f2f6ff"]; // graves, medios, agudos
const cache = new Map();

let audio, zoom, over, track = null, data = null;
let drag = null;

const waveUrl = (url) => url.replace(/\.(mp3|m4a|wav|ogg|aac)(\?.*)?$/i, ".onda$2");

// Sin archivo de onda (canción recién subida o antigua) se dibuja con los picos del catálogo.
function fromPeaks(t) {
  const peaks = t.peaks?.length ? t.peaks : Array(100).fill(40);
  const columns = Math.max(1, Math.round((t.duration || 60) * 100));
  const out = new Uint8Array(columns * 3);
  for (let c = 0; c < columns; c++) {
    const at = (c / columns) * (peaks.length - 1), i = Math.floor(at);
    const v = (peaks[i] + ((peaks[i + 1] ?? peaks[i]) - peaks[i]) * (at - i)) * 2.4;
    out.set([v, v * 0.7, v * 0.35], c * 3);
  }
  return out;
}

// Primer golpe: el desfase en el que los ataques del bajo coinciden mejor con la rejilla del BPM.
function firstBeat(bytes, bpm) {
  if (!bpm) return null;
  const period = 6000 / bpm; // en columnas
  const columns = bytes.length / 3;
  const rise = new Float32Array(columns);
  for (let c = 1; c < columns; c++) rise[c] = Math.max(0, bytes[c * 3] - bytes[(c - 1) * 3]);
  let best = -1, offset = 0;
  for (let o = 0; o < period; o++) {
    let sum = 0;
    for (let at = o; at < columns - 1; at += period) sum += rise[Math.round(at)];
    if (sum > best) { best = sum; offset = o; }
  }
  return { offset: offset / 100, period: 60 / bpm };
}

export async function loadWave(t) {
  track = t;
  data = null;
  if (!t) return;
  let entry = cache.get(t.id);
  if (!entry) {
    let bytes = null;
    try {
      const r = await fetch(waveUrl(t.audio));
      if (r.ok && !/json|html/.test(r.headers.get("content-type") || "")) bytes = new Uint8Array(await r.arrayBuffer());
    } catch { /* se usa la onda sencilla */ }
    const real = bytes && bytes.length >= 300 && bytes.length % 3 === 0;
    if (!real) bytes = fromPeaks(t);
    entry = { bytes, beat: real ? firstBeat(bytes, t.bpm) : null };
    if (real) cache.set(t.id, entry);
  }
  if (track === t) data = entry;
}

const duration = () => audio.duration || track?.duration || 1;
// Mientras se arrastra manda el dedo o el ratón; el audio salta allí al soltar y durante el arrastre.
const position = () => (drag ? drag.at : audio.currentTime);

function surface(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
  if (!w || !h) return null;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

// Dibuja una columna de pantalla que resume las columnas de datos [from, to).
function column(g, x, width, from, to, middle, half) {
  const bytes = data.bytes, columns = bytes.length / 3;
  if (to <= 0 || from >= columns) return;
  let low = 0, mid = 0, high = 0;
  for (let c = Math.max(0, Math.floor(from)), end = Math.min(columns, Math.max(Math.floor(from) + 1, Math.ceil(to))); c < end; c++) {
    low = Math.max(low, bytes[c * 3]); mid = Math.max(mid, bytes[c * 3 + 1]); high = Math.max(high, bytes[c * 3 + 2]);
  }
  [low, mid * 0.8, high * 0.9].forEach((v, band) => {
    const bh = (v / 255) * half;
    if (bh < 0.5) return;
    g.fillStyle = COLORS[band];
    g.fillRect(x, middle - bh, width, bh * 2);
  });
}

export function drawWaves() {
  if (!track) return;
  const now = position();
  const z = surface(zoom);
  if (z) {
    const { g, w, h } = z;
    if (data) {
      const perPixel = (WINDOW * 100) / w, left = now * 100 - (w / 2) * perPixel;
      // Se ancla a los datos (no a la pantalla) para que la onda no «hierva» al correr.
      const first = Math.floor(left / (perPixel * 2));
      for (let n = first; n * perPixel * 2 < left + w * perPixel; n++) {
        const from = n * perPixel * 2;
        column(g, (from - left) / perPixel, 1.7, from, from + perPixel * 2, h / 2, h / 2 - 6);
      }
      if (data.beat) {
        const { offset, period } = data.beat;
        const start = now - WINDOW / 2;
        for (let n = Math.max(0, Math.ceil((start - offset) / period)); offset + n * period < start + WINDOW; n++) {
          const x = ((offset + n * period - start) / WINDOW) * w;
          const bar = n % 4 === 0;
          g.fillStyle = bar ? "#ff3b30" : "rgba(255,255,255,.55)";
          g.fillRect(x, 0, 1, bar ? 9 : 5);
          g.fillRect(x, h - (bar ? 9 : 5), 1, bar ? 9 : 5);
        }
      }
    }
    // Lo que ya sonó queda apagado; la línea del centro marca dónde va la canción.
    g.fillStyle = "rgba(0,0,0,.42)";
    g.fillRect(0, 0, w / 2, h);
    g.fillStyle = "#fff";
    g.fillRect(Math.round(w / 2) - 1, 0, 2, h);
  }
  const o = surface(over);
  if (o) {
    const { g, w, h } = o;
    const total = duration(), done = Math.min(1, now / total);
    if (data) {
      const perPixel = (data.bytes.length / 3) / w;
      for (let x = 0; x < w; x += 2) column(g, x, 1.5, x * perPixel, (x + 2) * perPixel, h / 2, h / 2 - 1);
    }
    g.fillStyle = "rgba(0,0,0,.55)";
    g.fillRect(0, 0, done * w, h);
    g.fillStyle = "#ff3b30";
    g.fillRect(Math.min(w - 2, done * w), 0, 2, h);
  }
  zoom.setAttribute("aria-valuenow", Math.round(now));
  zoom.setAttribute("aria-valuemax", Math.round(duration()));
}

const clamp = (s) => Math.max(0, Math.min(duration() - 0.05, s));
const jump = (s) => { if (track && audio.src) audio.currentTime = clamp(s); };

export function initWaves(player, zoomCanvas, overCanvas) {
  audio = player;
  zoom = zoomCanvas;
  over = overCanvas;

  // Onda ampliada: se agarra y se mueve, como girar el plato.
  zoom.addEventListener("pointerdown", (e) => {
    if (!track) return;
    zoom.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, from: audio.currentTime, at: audio.currentTime, resume: !audio.paused, sent: 0 };
    audio.pause();
    zoom.classList.add("grabbing");
  });
  zoom.addEventListener("pointermove", (e) => {
    if (!drag || !zoom.hasPointerCapture(e.pointerId)) return;
    drag.at = clamp(drag.from - ((e.clientX - drag.x) / zoom.clientWidth) * WINDOW);
    if (performance.now() - drag.sent > 90) { drag.sent = performance.now(); jump(drag.at); }
  });
  const release = () => {
    if (!drag) return;
    const { at, resume } = drag;
    jump(at);
    drag = null;
    zoom.classList.remove("grabbing");
    if (resume) audio.play().catch(() => {});
  };
  zoom.addEventListener("pointerup", release);
  zoom.addEventListener("pointercancel", release);

  // Canción completa: clic o arrastre para saltar.
  const seek = (e) => {
    const r = over.getBoundingClientRect();
    jump(((e.clientX - r.left) / r.width) * duration());
  };
  over.addEventListener("pointerdown", (e) => { over.setPointerCapture(e.pointerId); seek(e); });
  over.addEventListener("pointermove", (e) => { if (over.hasPointerCapture(e.pointerId)) seek(e); });

  zoom.addEventListener("keydown", (e) => {
    const move = { ArrowRight: 5, ArrowLeft: -5 }[e.key];
    if (move) { e.preventDefault(); jump(audio.currentTime + move); }
  });
}
