// ZIP sin compresión (los MP3 ya vienen comprimidos), sin librerías. Nombres en UTF-8.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// record([[2, v], [4, v]…]) → cabecera little-endian
function record(fields) {
  const out = new Uint8Array(fields.reduce((s, [n]) => s + n, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [n, v] of fields) {
    n === 2 ? view.setUint16(at, v, true) : view.setUint32(at, v, true);
    at += n;
  }
  return out;
}

/** files: [{ name, data: Uint8Array }] → Blob .zip */
export function zip(files, now = new Date()) {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name);
    const crc = crc32(f.data), size = f.data.length;
    // versión, UTF-8, sin comprimir, hora, fecha, crc, tamaños, largo del nombre, extra
    const common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, size], [4, size], [2, name.length], [2, 0]];
    const local = record([[4, 0x04034b50], ...common]);
    parts.push(local, name, f.data);
    central.push(record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
    offset += local.length + name.length + size;
  }
  const centralSize = central.reduce((s, p) => s + p.length, 0);
  const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, centralSize], [4, offset], [2, 0]]);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}
