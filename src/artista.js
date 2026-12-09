// Portal of a signed artist: sends career information and files to Cartel Music (artista.html?t=<token>).
import { subirArchivo } from "./subir.js";
import "./style.css";
import "./artista.css";

const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.search).get("t") || "";
const form = $("pform"), list = $("flist");
const GENEROS = ["Salsafro", "House", "Afro House", "Tech House", "Deep House", "Freseo", "Guaracha"];
const AYUDA = ["Lanzamientos", "Booking y shows", "Marketing y redes", "Imagen y fotos", "Video y visualizers", "Publishing y derechos", "Prensa y medios"];
const IMG = ["image/jpeg", "image/png", "image/webp"], DOC = ["application/pdf"];
const MAX = 25 * 1024 * 1024;
const DRAFT = `cm-artista-${token.slice(0, 8)}`;
let files = [];

const fmtSize = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

function chips(boxId, items, name) {
  const box = $(boxId);
  for (const it of items) {
    const l = document.createElement("label");
    l.innerHTML = `<input type="checkbox" name="${name}"><span></span>`;
    l.querySelector("input").value = it;
    l.querySelector("span").textContent = it;
    box.append(l);
  }
}
chips("generos", GENEROS, "generos");
chips("ayuda", AYUDA, "ayuda");

function err(msg) { $("perror").textContent = msg; $("perror").hidden = !msg; }

function renderFiles() {
  list.textContent = "";
  files.forEach((f, i) => {
    const li = document.createElement("li");
    if (IMG.includes(f.type)) {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(f); img.alt = ""; img.onload = () => URL.revokeObjectURL(img.src);
      li.append(img);
    } else {
      const s = document.createElement("span"); s.className = "doc"; s.textContent = "PDF"; li.append(s);
    }
    const t = document.createElement("div");
    t.innerHTML = "<b></b><small></small>";
    t.querySelector("b").textContent = f.name;
    t.querySelector("small").textContent = fmtSize(f.size);
    const x = document.createElement("button");
    x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", `Quitar ${f.name}`);
    x.onclick = () => { files.splice(i, 1); renderFiles(); };
    li.append(t, x);
    list.append(li);
  });
}
function addFiles(list) {
  for (const f of list) {
    if (![...IMG, ...DOC].includes(f.type)) { err(`«${f.name}»: solo fotos JPG, PNG, WebP o PDF.`); continue; }
    if (f.size > MAX) { err(`«${f.name}» pesa ${fmtSize(f.size)}; el máximo es 25 MB.`); continue; }
    if (files.length >= 30) { err("Máximo 30 archivos por envío."); break; }
    files.push(f);
  }
  renderFiles();
}
$("pfiles").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });
const drop = $("pdrop");
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => addFiles(e.dataTransfer?.files || []));

// Draft of the text fields in this browser
const TEXT = [...form.querySelectorAll("input[name]:not([type=checkbox]), textarea[name], select[name]")].map((el) => el.name);
form.addEventListener("input", () => {
  try { localStorage.setItem(DRAFT, JSON.stringify(Object.fromEntries(TEXT.map((n) => [n, form.elements[n].value])))); } catch { /* private mode */ }
  err("");
});
try { const d = JSON.parse(localStorage.getItem(DRAFT) || "{}"); for (const n of TEXT) if (d[n]) form.elements[n].value = d[n]; } catch { /* none */ }

async function boot() {
  if (!/^[0-9a-f]{32}$/.test(token)) { $("state").textContent = "Este enlace no es válido. Pídele al sello tu enlace personal."; return; }
  try {
    const r = await fetch(`/api/artista?t=${token}`);
    const d = await r.json();
    if (!r.ok) { $("state").textContent = d.error || "Este enlace no está activo."; return; }
    $("hello").textContent = `Bienvenido, ${d.nombre}`;
    if (!form.elements.nombreArtistico.value) form.elements.nombreArtistico.value = d.nombre;
    form.hidden = false;
  } catch {
    $("state").textContent = "No pudimos conectar. Revisa tu internet y recarga la página.";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  err("");
  if (!form.elements.autorizaImagen.checked) return err("Confirma la autorización de uso de imagen e información.");
  const correo = form.elements.correo.value.trim();
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return err("El correo no es válido.");
  const btn = $("psend");
  btn.disabled = true;
  $("pprogress").hidden = false;
  try {
    const total = files.reduce((a, f) => a + f.size, 0) || 1;
    let done = 0;
    const archivos = [];
    for (const f of files) {
      const subida = await subirArchivo(f, { t: token, contentType: f.type }, (loaded) => { const pct = Math.min(99, ((done + loaded) / total) * 100); $("pbar").style.width = `${pct}%`; $("ppct").textContent = `${Math.round(pct)}%`; });
      done += f.size;
      archivos.push({ path: subida.path, nombre: f.name, tipo: DOC.includes(f.type) ? "documento" : "foto" });
    }
    const body = { t: token, archivos, autorizaImagen: true };
    for (const n of TEXT) body[n] = form.elements[n].value;
    body.generos = [...form.querySelectorAll("input[name=generos]:checked")].map((i) => i.value);
    body.ayuda = [...form.querySelectorAll("input[name=ayuda]:checked")].map((i) => i.value);
    const r = await fetch("/api/artista", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const res = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(res.error || "No pudimos guardar tu información.");
    files = []; renderFiles();
    form.hidden = true;
    $("pdone").hidden = false;
    $("pdone").scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (ex) {
    err(ex instanceof Error ? ex.message : String(ex));
  } finally {
    btn.disabled = false;
    $("pprogress").hidden = true;
  }
});
$("pagain").addEventListener("click", () => { $("pdone").hidden = true; form.hidden = false; form.elements.autorizaImagen.checked = false; });

boot();
