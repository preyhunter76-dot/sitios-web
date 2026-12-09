// 3D stage of the demos page: a Cartel Music vinyl spinning in a cloud of light, with a ring of equalizer bars.
// Idle it breathes; when the artist previews their song (connectAudio) the bars, the glow and the dust follow it.
import * as THREE from "three";

const GREEN = new THREE.Color("#3bf26b");
const GOLD = new THREE.Color("#f5c542");

function labelTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  const m = 512;
  // grooves
  g.fillStyle = "#050605";
  g.fillRect(0, 0, 1024, 1024);
  for (let r = 500; r > 190; r -= 2.2) {
    g.beginPath();
    g.arc(m, m, r, 0, Math.PI * 2);
    const shade = 14 + ((r * 7) % 13);
    g.strokeStyle = `rgb(${shade},${shade + 3},${shade})`;
    g.lineWidth = 1.1;
    g.stroke();
  }
  // light sheen across the grooves
  const sheen = g.createLinearGradient(0, 0, 1024, 1024);
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, "rgba(120,255,160,0.10)");
  sheen.addColorStop(0.65, "rgba(255,255,255,0)");
  g.fillStyle = sheen;
  g.beginPath(); g.arc(m, m, 500, 0, Math.PI * 2); g.fill();
  // centre label
  const lab = g.createRadialGradient(m, m, 20, m, m, 190);
  lab.addColorStop(0, "#5cff86");
  lab.addColorStop(1, "#16a33c");
  g.fillStyle = lab;
  g.beginPath(); g.arc(m, m, 188, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#f5c542"; g.lineWidth = 6;
  g.beginPath(); g.arc(m, m, 176, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#04140a";
  g.textAlign = "center";
  g.font = "600 20px Inter, Arial, sans-serif";
  g.fillText("CARTEL MUSIC · SIDE A", m, m + 150);
  const hole = () => { g.beginPath(); g.arc(m, m, 12, 0, Math.PI * 2); g.fillStyle = "#050605"; g.fill(); };
  hole();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  // The label carries the real Cartel Music logo (the frog with the crown) once it has loaded.
  const logo = new Image();
  logo.onload = () => {
    const h = 250, w = h * (logo.width / logo.height);
    g.save();
    g.beginPath(); g.arc(m, m, 168, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#06140a"; g.fill();
    g.drawImage(logo, m - w / 2, m - h / 2 - 22, w, h);
    g.restore();
    g.fillStyle = "#3bf26b"; g.font = "600 19px Inter, Arial, sans-serif"; g.textAlign = "center";
    g.fillText("CARTEL MUSIC · SIDE A", m, m + 142);
    hole();
    t.needsUpdate = true;
  };
  logo.crossOrigin = "anonymous";
  logo.src = "https://cartel-music.vercel.app/img/logos/cartel-music-sm.png";
  return t;
}

function glowSprite(color, size) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

export function createScene(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#050605", 0.055);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.2, 9);

  // lights
  scene.add(new THREE.AmbientLight("#ffffff", 0.35));
  const key = new THREE.PointLight(GREEN, 40, 30); key.position.set(4, 5, 6); scene.add(key);
  const rim = new THREE.PointLight(GOLD, 25, 30); rim.position.set(-6, -2, 2); scene.add(rim);

  // vinyl
  const rig = new THREE.Group();
  rig.rotation.x = 1.12; // label (top cap) facing the camera
  rig.position.set(2.2, 0.15, 0);
  scene.add(rig);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 0.06, 128, 1),
    [
      new THREE.MeshStandardMaterial({ color: "#0b0e0c", metalness: 0.6, roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: labelTexture(), metalness: 0.35, roughness: 0.42 }),
      new THREE.MeshStandardMaterial({ color: "#0b0e0c", metalness: 0.6, roughness: 0.4 }),
    ],
  );
  rig.add(disc);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.018, 12, 200), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.9 }));
  halo.rotation.x = Math.PI / 2;
  rig.add(halo);
  const glow = glowSprite("rgba(59,242,107,0.55)", 9);
  glow.position.set(2.2, 0, -1.5);
  scene.add(glow);

  // equalizer ring
  const BARS = 96;
  const barGeo = new THREE.BoxGeometry(0.06, 1, 0.06);
  barGeo.translate(0, 0.5, 0);
  const bars = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.85 }), BARS);
  const tmp = new THREE.Object3D();
  const barColor = new THREE.Color();
  for (let i = 0; i < BARS; i++) bars.setColorAt(i, barColor.copy(GREEN).lerp(GOLD, (Math.sin((i / BARS) * Math.PI * 2) + 1) / 4));
  rig.add(bars);

  // dust
  const N = reduced ? 400 : 1400;
  const pos = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 14;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
    speed[i] = 0.2 + Math.random() * 0.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: "#b9ffcd", size: 0.035, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // light beams
  const beams = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(1.6, 16, 32, 1, true), new THREE.MeshBasicMaterial({ color: i === 1 ? GOLD : GREEN, transparent: true, opacity: 0.035, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    b.position.set(-5 + i * 5, 7, -6);
    b.rotation.z = (i - 1) * 0.35;
    beams.add(b);
  }
  scene.add(beams);

  // audio
  let analyser = null, freq = null, level = 0, burst = 0;
  const state = { scroll: 0, mx: 0, my: 0, spin: 0.25 };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // The disc always sits on the right so the title stays readable: on phones it shrinks into the top-right corner.
    const halfW = Math.tan((camera.fov * Math.PI) / 360) * 10 * camera.aspect;
    if (w < 820) { rig.scale.setScalar(0.3); rig.position.set(Math.max(halfW - 0.8, 0.4), 2.05, 0); }
    else { rig.scale.setScalar(0.82); rig.position.set(Math.min(halfW * 0.55, 3.6), 0.1, 0); }
    glow.position.set(rig.position.x, rig.position.y, -1.5);
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();

  addEventListener("pointermove", (e) => { state.mx = e.clientX / innerWidth - 0.5; state.my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const clock = new THREE.Clock();
  let raf = 0, visible = true, lastT = 0;
  // Adaptive quality: weak GPUs (or software WebGL) must never freeze the page. Level 0 = full, 1 = lighter
  // (lower resolution, fewer particles), 2 = 12 fps, 3 = stopped on its last frame.
  let quality = 0, lastDraw = 0, prevNow = 0, measuring = true, healthy = 0, warmup = 30, strikes = 0;
  const perfWindow = [];
  function degrade() {
    quality++;
    if (quality === 1) { renderer.setPixelRatio(1); resize(); dust.geometry.setDrawRange(0, Math.floor(N / 3)); }
    if (quality >= 3) cancelAnimationFrame(raf);
  }
  function frame(now = performance.now()) {
    raf = requestAnimationFrame(frame);
    if (!visible) { prevNow = 0; return; }
    if (quality === 2 && now - lastDraw < 83) return;
    const started = performance.now();
    lastDraw = now;
    const t = clock.getElapsedTime();
    const dt = Math.min(Math.max(t - lastT, 0), 0.05);
    lastT = t;

    let bass = 0;
    if (analyser) {
      analyser.getByteFrequencyData(freq);
      for (let i = 0; i < 8; i++) bass += freq[i];
      bass /= 8 * 255;
    }
    level += ((analyser ? bass : 0.12 + Math.sin(t * 1.6) * 0.05) - level) * 0.18;
    burst *= 0.96;

    const spinSpeed = state.spin + level * 2.2 + burst * 6;
    disc.rotation.y += spinSpeed * dt * (reduced ? 0.3 : 1);
    halo.material.opacity = 0.45 + level * 1.2;
    glow.scale.setScalar(7 + level * 9 + burst * 8);

    for (let i = 0; i < BARS; i++) {
      const a = (i / BARS) * Math.PI * 2;
      let v;
      if (analyser) v = freq[Math.floor((i % (BARS / 2)) / (BARS / 2) * (freq.length * 0.6))] / 255;
      else v = 0.25 + 0.2 * Math.sin(t * 2 + i * 0.35) * Math.sin(t * 0.7 + i * 0.11);
      const hgt = 0.08 + v * 1.4 + burst;
      tmp.position.set(Math.cos(a) * 2.85, 0.03, Math.sin(a) * 2.85);
      tmp.rotation.set(0, -a, 0);
      tmp.scale.set(1, hgt, 1);
      tmp.updateMatrix();
      bars.setMatrixAt(i, tmp.matrix);
    }
    bars.instanceMatrix.needsUpdate = true;

    const p = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.array[i * 3 + 1] + speed[i] * dt * (0.25 + level * 2 + burst * 4);
      if (y > 7) y = -7;
      p.array[i * 3 + 1] = y;
    }
    p.needsUpdate = true;
    beams.rotation.z = Math.sin(t * 0.25) * 0.08;

    // cinematic camera: slow drift + mouse parallax + scroll dolly
    const s = state.scroll;
    camera.position.x = Math.sin(t * 0.12) * 0.25 + state.mx * 0.6 + s * 1.2;
    camera.position.y = 1.2 + Math.cos(t * 0.1) * 0.2 - state.my * 0.6 + s * 2.2;
    camera.position.z = 10 - s * 3;
    camera.lookAt(s * rig.position.x * 0.5, rig.position.y * 0.15 - s * 0.8, 0);
    rig.rotation.z = Math.sin(t * 0.3) * 0.05 + s * 0.4;

    renderer.render(scene, camera);

    // Watch the real frame interval (and our own render cost) until the device proves it keeps up.
    if (warmup > 0) warmup--; // first frames include page load work: not representative
    else if (measuring && prevNow && !document.hidden) {
      perfWindow.push(Math.max(now - prevNow, performance.now() - started));
      if (perfWindow.length >= 24) {
        const avg = perfWindow.reduce((x, y) => x + y, 0) / perfWindow.length;
        perfWindow.length = 0;
        // two slow windows in a row before stepping down, so a single hiccup never costs quality
        if (avg > (quality === 2 ? 120 : 40)) { if (++strikes >= 2) { strikes = 0; degrade(); } }
        else { strikes = 0; if (++healthy >= 4) measuring = false; }
      }
    }
    prevNow = now;
  }
  frame();

  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 });
  io.observe(canvas);

  return {
    setScroll(v) { state.scroll = Math.max(0, Math.min(1, v)); },
    connectAudio(audioEl) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const src = ctx.createMediaElementSource(audioEl);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        freq = new Uint8Array(analyser.frequencyBinCount);
        src.connect(analyser);
        analyser.connect(ctx.destination);
        audioEl.addEventListener("play", () => ctx.resume());
        return true;
      } catch {
        return false;
      }
    },
    celebrate() { burst = 1; },
    dispose() { cancelAnimationFrame(raf); io.disconnect(); renderer.dispose(); },
  };
}
