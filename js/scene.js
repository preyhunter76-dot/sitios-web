// Escena 3D de fondo: campo de partículas, anillos y un haz que laten con la música.
import * as THREE from "../vendor/three.module.js";

export function createScene(canvas, getLevel) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "low-power" }); } catch { return; }
  const small = innerWidth < 720;
  let ratio = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.z = 14;

  const count = small ? 600 : 1600;
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const palette = [new THREE.Color("#ff2f3f"), new THREE.Color("#ff2d87"), new THREE.Color("#ffb259")];
  for (let i = 0; i < count; i++) {
    const r = 4 + Math.random() * 16, a = Math.random() * Math.PI * 2;
    pos.set([Math.cos(a) * r, (Math.random() - 0.5) * 18, Math.sin(a) * r - 4], i * 3);
    palette[(Math.random() * 3) | 0].toArray(col, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const g = dot.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "#fff"); grd.addColorStop(0.35, "rgba(255,255,255,.6)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const mat = new THREE.PointsMaterial({ size: 0.11, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  const rings = [5.2, 6.4, 7.9].map((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 160), new THREE.MeshBasicMaterial({ color: palette[i % 3], transparent: true, opacity: 0.22 - i * 0.04, blending: THREE.AdditiveBlending }));
    ring.rotation.x = 1.25 + i * 0.12;
    ring.position.set(small ? 0 : 4.5, -1, -3);
    scene.add(ring);
    return ring;
  });

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener("resize", resize);
  resize();
  let mx = 0, my = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  let last = performance.now(), slow = 0, level = 0;
  const frame = (t) => {
    const dt = t - last; last = t;
    // Equipos lentos: baja la resolución y, si sigue pesado, deja la escena quieta.
    if (dt > 45) slow++; else if (slow > 0) slow--;
    if (slow > 40) {
      if (ratio > 0.7) { ratio = 0.7; renderer.setPixelRatio(ratio); resize(); slow = 0; }
      else { renderer.setAnimationLoop(null); return; }
    }
    level += (getLevel() - level) * 0.2;
    points.rotation.y = t * 0.000045;
    points.position.y = (scrollY * 0.0016) % 3;
    mat.size = 0.11 + level * 0.16;
    rings.forEach((r, i) => { r.rotation.z = t * 0.00012 * (i + 1); const s = 1 + level * 0.22 * (1 + i * 0.4); r.scale.setScalar(s); });
    camera.position.x += (mx * 2.2 - camera.position.x) * 0.04;
    camera.position.y += (-my * 1.4 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(frame);
  document.addEventListener("visibilitychange", () => renderer.setAnimationLoop(document.hidden ? null : frame));
}
