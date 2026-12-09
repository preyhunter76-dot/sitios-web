// Motion design of the page: cinematic intro, split-text reveals, scroll-scrubbed camera, counters,
// magnetic buttons, 3D-tilt cards and a cursor glow. Everything degrades to a static page with reduced motion.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;

function splitChars(el) {
  // Keeps <br> and <em>; wraps every character in a span so it can be animated.
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const word of child.textContent.split(/(\s+)/)) {
          if (!word) continue;
          if (/^\s+$/.test(word)) { frag.append(document.createTextNode(" ")); continue; }
          const w = document.createElement("span");
          w.className = "w";
          for (const ch of word) {
            const c = document.createElement("span");
            c.className = "ch";
            c.textContent = ch;
            w.append(c);
          }
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") walk(child);
    }
  };
  el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
  walk(el);
  for (const c of el.querySelectorAll(".w")) c.setAttribute("aria-hidden", "true");
  return el.querySelectorAll(".ch");
}

export function runIntro() {
  const intro = document.getElementById("intro");
  const seen = (() => { try { return sessionStorage.getItem("cm-intro") === "1"; } catch { return false; } })();
  if (!intro) return Promise.resolve();
  if (reducedMotion || seen) { intro.remove(); return Promise.resolve(); }
  try { sessionStorage.setItem("cm-intro", "1"); } catch { /* private mode */ }
  document.documentElement.classList.add("intro-on");
  return new Promise((resolve) => {
    const tl = gsap.timeline({ onComplete: () => { intro.remove(); document.documentElement.classList.remove("intro-on"); resolve(); } });
    tl.from(".intro-pre", { opacity: 0, y: 14, letterSpacing: "0.6em", duration: 0.9, ease: "power3.out" })
      .from(".intro-title", { opacity: 0, scale: 1.25, filter: "blur(14px)", duration: 1.1, ease: "expo.out" }, "-=0.3")
      .to(".intro-pre, .intro-title", { opacity: 0, y: -10, duration: 0.5, ease: "power2.in" }, "+=0.5")
      .to(".intro-bar.top", { yPercent: -100, duration: 1.1, ease: "expo.inOut" }, "-=0.1")
      .to(".intro-bar.bottom", { yPercent: 100, duration: 1.1, ease: "expo.inOut" }, "<")
      .to(intro, { backgroundColor: "rgba(5,6,5,0)", duration: 0.8 }, "<0.2");
    const skip = () => tl.progress(1);
    intro.addEventListener("click", skip, { once: true });
    addEventListener("keydown", skip, { once: true });
  });
}

/** getScene() returns the 3D stage once it has loaded (or null). Returns the hero timeline, paused until the intro ends. */
export function initMotion(getScene) {
  // Split headings into characters
  const heroChars = [...document.querySelectorAll(".hero .split")].map(splitChars);
  const sectionTitles = [...document.querySelectorAll(".section .split")];
  sectionTitles.forEach(splitChars);

  if (reducedMotion) {
    document.documentElement.classList.add("static");
    counters(true);
    return null;
  }

  // Hero entrance
  const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
  heroChars.forEach((chars) => tl.from(chars, { yPercent: 115, rotateX: -80, opacity: 0, duration: 1.2, stagger: 0.025 }, 0.05));
  tl.from(".hero .reveal", { y: 28, opacity: 0, filter: "blur(8px)", duration: 1.1, stagger: 0.12 }, 0.35)
    .from(".nav", { y: -30, opacity: 0, duration: 1 }, 0.2)
    .from("#stage", { opacity: 0, scale: 1.08, duration: 2.2, ease: "power2.out" }, 0);
  tl.add(() => counters(false), 0.8);

  // Camera dolly as the hero scrolls away
  ScrollTrigger.create({
    trigger: ".hero", start: "top top", end: "bottom top", scrub: true,
    onUpdate: (self) => getScene()?.setScroll(self.progress),
  });
  gsap.to(".hero-copy", { yPercent: -18, opacity: 0.15, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

  // Section titles: characters rise in, kickers slide
  for (const h of sectionTitles) {
    gsap.from(h.querySelectorAll(".ch"), { yPercent: 110, opacity: 0, duration: 1, stagger: 0.018, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%" } });
  }
  gsap.utils.toArray(".kicker").forEach((k) => gsap.from(k, { x: -30, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: k, start: "top 88%" } }));

  // Timeline: line draws, items pop in sequence
  gsap.from(".timeline", { "--line": 0, duration: 1.6, ease: "power2.inOut", scrollTrigger: { trigger: ".timeline", start: "top 75%" } });
  gsap.from(".tl-item", { y: 50, opacity: 0, rotateX: -25, duration: 1, stagger: 0.15, ease: "expo.out", scrollTrigger: { trigger: ".timeline", start: "top 75%" } });

  // Cards fly in with depth
  gsap.from(".card3d", { y: 80, z: -200, rotateY: (i) => (i % 2 ? 18 : -18), opacity: 0, duration: 1.2, stagger: 0.1, ease: "expo.out", scrollTrigger: { trigger: ".cards", start: "top 80%" } });
  gsap.from(".wizard", { y: 60, opacity: 0, scale: 0.97, duration: 1.2, ease: "expo.out", scrollTrigger: { trigger: ".wizard", start: "top 82%" } });
  gsap.from(".faq details", { y: 30, opacity: 0, duration: 0.8, stagger: 0.07, ease: "power3.out", scrollTrigger: { trigger: ".faq", start: "top 85%" } });

  // Marquee speed follows scroll velocity
  const track = document.querySelector(".marquee-track");
  if (track) {
    const loop = gsap.to(track, { xPercent: -50, duration: 32, ease: "none", repeat: -1 });
    ScrollTrigger.create({ onUpdate: (s) => { loop.timeScale(1 + Math.min(Math.abs(s.getVelocity()) / 600, 5)); gsap.to(loop, { timeScale: 1, duration: 1.2, overwrite: true }); } });
  }

  // Scroll progress line
  const bar = document.getElementById("scrollBar");
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: (s) => { bar.style.transform = `scaleX(${s.progress})`; } });

  // Nav gets solid after the hero
  ScrollTrigger.create({ start: 80, end: "max", toggleClass: { targets: ".nav", className: "solid" } });

  if (finePointer) {
    magnetic();
    tiltCards();
    cursorGlow();
  }
  return tl;
}

function counters(instant) {
  for (const el of document.querySelectorAll("[data-count]")) {
    const end = Number(el.dataset.count), suffix = el.dataset.suffix || "", plain = el.dataset.plain === "1";
    const fmt = (v) => (plain ? String(Math.round(v)) : Math.round(v).toLocaleString("es-CO")) + suffix;
    if (instant) { el.textContent = fmt(end); continue; }
    const o = { v: plain ? end - 40 : 0 };
    gsap.to(o, { v: end, duration: 2.2, ease: "expo.out", onUpdate: () => { el.textContent = fmt(o.v); } });
  }
}

function magnetic() {
  for (const el of document.querySelectorAll(".magnetic")) {
    const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "elastic.out(1, 0.4)" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "elastic.out(1, 0.4)" });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.25);
      yTo((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
  }
}

function tiltCards() {
  for (const el of document.querySelectorAll(".card3d, .panel")) {
    const max = el.classList.contains("panel") ? 2.5 : 10;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(el, { rotateY: x * max, rotateX: -y * max, transformPerspective: 900, duration: 0.6, ease: "power3.out" });
      el.style.setProperty("--mx", `${(x + 0.5) * 100}%`);
      el.style.setProperty("--my", `${(y + 0.5) * 100}%`);
    });
    el.addEventListener("pointerleave", () => gsap.to(el, { rotateY: 0, rotateX: 0, duration: 0.9, ease: "elastic.out(1, 0.5)" }));
  }
}

function cursorGlow() {
  const g = document.querySelector(".cursor-glow");
  if (!g) return;
  const xTo = gsap.quickTo(g, "x", { duration: 0.6, ease: "power3.out" });
  const yTo = gsap.quickTo(g, "y", { duration: 0.6, ease: "power3.out" });
  addEventListener("pointermove", (e) => { g.style.opacity = "1"; xTo(e.clientX); yTo(e.clientY); }, { passive: true });
}

export function stepTransition(from, to, dir) {
  if (reducedMotion) { from.hidden = true; to.hidden = false; return Promise.resolve(); }
  return new Promise((resolve) => {
    gsap.to(from, {
      x: -60 * dir, opacity: 0, rotateY: 12 * dir, filter: "blur(6px)", duration: 0.35, ease: "power2.in",
      onComplete: () => {
        from.hidden = true;
        gsap.set(from, { clearProps: "all" });
        to.hidden = false;
        gsap.fromTo(to, { x: 60 * dir, opacity: 0, rotateY: -12 * dir, filter: "blur(6px)" },
          { x: 0, opacity: 1, rotateY: 0, filter: "blur(0px)", duration: 0.6, ease: "expo.out", clearProps: "transform,filter", onComplete: resolve });
        to.querySelectorAll(".f, .drop, .review, .legal").forEach((el, i) => gsap.from(el, { y: 16, opacity: 0, duration: 0.5, delay: 0.05 + i * 0.035, ease: "power3.out" }));
      },
    });
  });
}

export function celebrate(el) {
  if (reducedMotion) return;
  gsap.from(el, { scale: 0.9, opacity: 0, duration: 0.9, ease: "expo.out" });
  gsap.from(el.querySelector(".done-ring"), { scale: 0, rotate: -180, duration: 1.2, ease: "elastic.out(1, 0.5)", delay: 0.1 });
}
