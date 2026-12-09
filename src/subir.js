// Sube un archivo directo al almacén privado con los permisos de un solo uso que entrega /api/subir.
// Los audios grandes viajan en partes; cada parte se reintenta sola si se corta la conexión.
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

function put(url, body, type, onProgress) {
  return new Promise((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", type);
    x.setRequestHeader("x-upsert", "false");
    x.upload.onprogress = (e) => onProgress(e.loaded);
    x.onload = () => {
      // 409 = esa parte ya había llegado en un intento anterior.
      if ((x.status >= 200 && x.status < 300) || x.status === 409 || /already exists|Duplicate/i.test(x.responseText)) ok();
      else fail(new Error(`No pudimos subir el archivo (error ${x.status}). Inténtalo de nuevo.`));
    };
    x.onerror = x.onabort = () => fail(new Error("Se cortó la conexión durante la subida. Revisa tu internet y vuelve a intentarlo."));
    x.send(body);
  });
}

export async function subirArchivo(file, extra = {}, onProgress = () => {}) {
  const r = await fetch("/api/subir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...extra, nombre: file.name, size: file.size }),
  });
  const permiso = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(permiso.error || "No pudimos preparar la subida. Inténtalo de nuevo en un momento.");
  const { urls, partSize, contentType } = permiso;
  for (let i = 0; i < urls.length; i++) {
    const from = i * partSize;
    const part = file.slice(from, from + partSize);
    for (let attempt = 1; ; attempt++) {
      try {
        await put(urls[i], part, contentType, (loaded) => onProgress(from + loaded));
        break;
      } catch (e) {
        if (attempt >= 3) throw e;
        await wait(1500 * attempt);
      }
    }
  }
  return { id: permiso.id, path: permiso.path, partes: urls.length };
}
