// Everything here works on the page's EXISTING markup. Nothing in the HTML needs to
// change: new tool cards you add as <div class="tool-block"> get the same treatment
// automatically (heading first, then preview, link and paragraph).
// Elements below are created at runtime only.

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const $ = (sel, scope = document) => scope.querySelector(sel);
const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

function make(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

let revealTargets = [];

document.addEventListener("DOMContentLoaded", () => {
  const toolCount = $$(".tool-block").length;

  setupScrollUi();
  startNetwork();
  addHeroArt();
  fixBrokenImages();
  wireNavLinks();
  stampFooterYear();
  wireToolSearch();
  wireCardSpotlight();
  const badge = addToolCountBadge(toolCount);
  prepareReveal();

  const heroTitle = $("main h1");
  const heroText = heroTitle ? heroTitle.textContent : "";

  // runs the moment the opening curtain starts to lift
  const onReveal = () => {
    root.classList.add("js-hero-in");
    startReveal();
    if (heroTitle) scrambleText(heroTitle, heroText, 1100);
    countUp(badge, toolCount, 1300, (n) => `Tracking ${n} AI tools`);
  };

  if (reduceMotion) {
    startReveal();
  } else {
    playIntro(toolCount, onReveal);
  }
});

/* ---------- opening sequence ---------- */

function playIntro(toolCount, onReveal) {
  const intro = make("div", "js-intro");
  intro.setAttribute("aria-hidden", "true");

  const letters = Array.from("AI TOOLS HUB")
    .map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : ch}</span>`)
    .join("");
  const total = String(toolCount).padStart(2, "0");

  intro.innerHTML =
    '<div class="js-intro-panel top"></div>' +
    '<div class="js-intro-panel bottom"></div>' +
    '<div class="js-intro-center">' +
      '<div class="js-intro-art"></div>' +
      `<div class="js-intro-word">${letters}</div>` +
      '<div class="js-intro-meter"><div class="js-intro-fill"></div></div>' +
      `<div class="js-intro-status"><span class="js-intro-num">00</span> / ${total} tools indexed</div>` +
    "</div>";

  document.body.appendChild(intro);
  root.style.overflow = "hidden";

  const num = $(".js-intro-num", intro);
  let leaving = false;

  // counter runs alongside the progress meter
  const countStart = performance.now() + 200;
  (function tick(now) {
    if (leaving) return;
    const t = Math.min(1, Math.max(0, (now - countStart) / 1900));
    const eased = 1 - Math.pow(1 - t, 3);
    num.textContent = String(Math.round(toolCount * eased)).padStart(2, "0");
    if (t < 1) requestAnimationFrame(tick);
  })(performance.now());

  const leave = () => {
    if (leaving) return;
    leaving = true;
    num.textContent = total;
    window.removeEventListener("pointerdown", skip);
    window.removeEventListener("keydown", skip);
    intro.classList.add("is-leaving");
    onReveal();
    setTimeout(() => {
      intro.remove();
      root.style.overflow = "";
    }, 1100);
  };

  const timer = setTimeout(leave, 2500);
  function skip() {
    clearTimeout(timer);
    leave();
  }

  window.addEventListener("pointerdown", skip);
  window.addEventListener("keydown", skip);
}

// letters resolve left to right from random symbols into the real text
function scrambleText(el, finalText, duration) {
  const glyphs = "01<>/{}[]#*+=";
  const chars = Array.from(finalText);
  const start = performance.now();

  el.style.minHeight = el.offsetHeight + "px"; // keeps the layout from jumping while glyph widths change

  (function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const resolved = Math.floor(t * chars.length);
    el.textContent = chars
      .map((ch, i) => (ch === " " || ch === "\n" || i < resolved ? ch : glyphs[Math.floor(Math.random() * glyphs.length)]))
      .join("");
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      el.textContent = finalText;
      el.style.minHeight = "";
    }
  })(start);
}

function countUp(el, to, duration, format) {
  const start = performance.now();
  (function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = format(Math.round(to * eased));
    if (t < 1) requestAnimationFrame(tick);
  })(start);
}

/* ---------- live background: drifting node network that reacts to the cursor ---------- */

function startNetwork() {
  const canvas = make("canvas", "js-net");
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let nodes = [];
  const mouse = { x: -9999, y: -9999 };
  const LINK = 130;
  const MOUSE_LINK = 170;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.round(Math.min(90, Math.max(26, (w * h) / 16000)));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.4 + 0.7,
    }));
  }

  function draw(animate) {
    ctx.clearRect(0, 0, w, h);

    for (const n of nodes) {
      if (animate) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = w + 20;
        if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20;
        if (n.y > h + 20) n.y = -20;
      }
    }

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) {
          ctx.strokeStyle = `rgba(110, 170, 255, ${(1 - d / LINK) * 0.32})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (md < MOUSE_LINK) {
        ctx.strokeStyle = `rgba(102, 217, 255, ${(1 - md / MOUSE_LINK) * 0.55})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(mouse.x, mouse.y);
        ctx.stroke();
        if (animate) {
          a.x += (mouse.x - a.x) * 0.004;
          a.y += (mouse.y - a.y) * 0.004;
        }
      }
    }

    for (const n of nodes) {
      ctx.fillStyle = "rgba(160, 205, 255, 0.85)";
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    draw(true);
    requestAnimationFrame(loop);
  }

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reduceMotion) draw(false);
    }, 150);
  });

  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  resize();
  if (reduceMotion) {
    draw(false);
  } else {
    loop();
  }
}

/* ---------- hero emblem with a little cursor parallax ---------- */

function addHeroArt() {
  const main = $("main");
  if (!main) return;
  const art = make("div", "js-hero-art");
  art.setAttribute("aria-hidden", "true");
  main.prepend(art);

  if (reduceMotion) return;
  window.addEventListener("pointermove", (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;
    art.style.setProperty("--px", x.toFixed(3));
    art.style.setProperty("--py", y.toFixed(3));
  }, { passive: true });
}

/* ---------- scroll progress, back-to-top button, header state ---------- */

function setupScrollUi() {
  const bar = make("div", "js-progress-bar");
  const btn = make("button", "js-scroll-top");
  btn.type = "button";
  btn.textContent = "↑";
  btn.setAttribute("aria-label", "Back to top");
  document.body.append(bar, btn);

  const header = $("header");
  let queued = false;

  function update() {
    queued = false;
    const top = root.scrollTop || document.body.scrollTop || 0;
    const max = root.scrollHeight - root.clientHeight;
    bar.style.transform = `scaleX(${max > 0 ? top / max : 0})`;
    btn.classList.toggle("show", top > 400);
    if (header) header.classList.toggle("is-scrolled", top > 10);
  }

  window.addEventListener("scroll", () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });

  btn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  update();
}

/* ---------- cards: cursor spotlight ---------- */

function wireCardSpotlight() {
  const main = $("main");
  if (!main) return;
  main.addEventListener("pointermove", (e) => {
    const card = e.target.closest ? e.target.closest(".tool-block") : null;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - rect.left + "px");
    card.style.setProperty("--my", e.clientY - rect.top + "px");
  }, { passive: true });
}

/* ---------- cards: staggered reveal on scroll ---------- */

function prepareReveal() {
  revealTargets = $$(".tool-block");
  revealTargets.forEach((el) => el.classList.add("js-reveal"));
}

function startReveal() {
  if (!("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("js-in-view"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

    visible.forEach((entry, i) => {
      const el = entry.target;
      el.style.transitionDelay = i * 110 + "ms";
      el.classList.add("js-in-view");
      observer.unobserve(el);
      // clear the delay afterwards so hover effects respond instantly
      setTimeout(() => { el.style.transitionDelay = ""; }, 1200 + i * 110);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  revealTargets.forEach((el) => observer.observe(el));
}

/* ---------- search ---------- */

function wireToolSearch() {
  const input = document.getElementById("toolSearch");
  const noResults = document.getElementById("noResults");
  if (!input) return;

  const hint = make("span", "js-kbd");
  hint.textContent = "/";
  hint.setAttribute("aria-hidden", "true");
  input.insertAdjacentElement("afterend", hint);

  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    let visibleCount = 0;

    $$(".tool-block").forEach((block) => {
      const match = q === "" || block.textContent.toLowerCase().includes(q);
      block.style.display = match ? "" : "none";
      if (match) visibleCount++;
    });

    if (noResults) noResults.hidden = visibleCount !== 0;
  });

  // "/" jumps to the search box, Esc clears it
  document.addEventListener("keydown", (e) => {
    const typing = /^(input|textarea|select)$/i.test(document.activeElement ? document.activeElement.tagName : "");
    if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      input.focus();
    } else if (e.key === "Escape" && document.activeElement === input) {
      input.value = "";
      input.dispatchEvent(new Event("input"));
      input.blur();
    }
  });
}

/* ---------- smaller helpers ---------- */

// some <img> tags may point at expired or empty URLs; swap those for a small placeholder
function fixBrokenImages() {
  $$("main img").forEach((img) => {
    const handleBroken = () => {
      const placeholder = make("div", "js-broken-img");
      placeholder.textContent = img.alt && img.alt.trim() ? img.alt : "Image unavailable";
      img.replaceWith(placeholder);
    };
    if (!img.getAttribute("src")) {
      handleBroken();
    } else {
      img.addEventListener("error", handleBroken, { once: true });
    }
  });
}

// badge in the header; the count comes straight from the cards in the page
function addToolCountBadge(count) {
  const badge = make("span", "js-tool-count");
  badge.textContent = `Tracking ${count} AI tools`;
  const header = $("header");
  if (header) header.appendChild(badge);
  return badge;
}

// the nav links have empty hrefs: jump to the top, or to the first tool listed
function wireNavLinks() {
  const links = $$("header ul li a");
  const behavior = reduceMotion ? "auto" : "smooth";

  if (links[0]) {
    links[0].addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior });
    });
  }
  if (links[1]) {
    links[1].addEventListener("click", (e) => {
      e.preventDefault();
      const first = $(".tool-block");
      if (first) first.scrollIntoView({ behavior, block: "start" });
    });
  }
}

// drop the current year next to the existing footer copyright line
function stampFooterYear() {
  const footer = $("footer");
  if (!footer) return;
  const year = make("span");
  year.textContent = ` · ${new Date().getFullYear()}`;
  footer.appendChild(year);
}

/* =====================================================================
   AI SOLAR SYSTEM
   Built entirely at runtime from the cards already in the page, so the HTML never
   changes: the logo is the sun, every tool card becomes a planet. Earlier cards orbit
   closer to the sun. Add a new card and it gets its own planet automatically.
   ===================================================================== */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function mulberry(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // [hue, saturation, lightness, surface style], loosely modelled on the real planets
  const SPECS = [
    [30, 14, 50, "rock"],
    [40, 58, 74, "cloud"],
    [212, 72, 48, "earth"],
    [10, 62, 44, "rock"],
    [32, 48, 62, "gas"],
    [46, 54, 66, "gas"],
    [186, 52, 66, "ice"],
    [224, 74, 50, "ice"],
    [330, 46, 58, "gas"],
    [150, 40, 46, "earth"],
    [268, 48, 56, "ice"],
    [18, 72, 56, "gas"]
  ];

  // paints a wrap-around planet surface onto a small offscreen canvas
  function makeTexture(spec, seed) {
    const h = spec[0], s = spec[1], l = spec[2], style = spec[3];
    const w = 256, ht = 128;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = ht;
    const g = c.getContext("2d");
    const R = mulberry(seed);
    const hsl = (hh, ss, ll, a) =>
      `hsla(${hh}, ${clamp(ss, 0, 100)}%, ${clamp(ll, 4, 96)}%, ${a === undefined ? 1 : a})`;
    const wrap = (fn) => { fn(-w); fn(0); fn(w); };

    g.fillStyle = hsl(h, s, l);
    g.fillRect(0, 0, w, ht);

    if (style === "gas" || style === "ice" || style === "cloud") {
      const bands = style === "ice" ? 8 : 15;
      for (let i = 0; i < bands; i++) {
        const y = (i / bands) * ht + R() * 5;
        const bh = (ht / bands) * (0.6 + R() * 0.9);
        const waves = 1 + (i % 3);
        g.fillStyle = hsl(h + (R() - 0.5) * 20, s * (0.65 + R() * 0.6), l + (R() - 0.5) * 28, 0.6);
        g.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const yy = y + Math.sin((x / w) * TAU * waves + i) * 3;
          if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
        }
        for (let x = w; x >= 0; x -= 8) g.lineTo(x, y + bh + Math.sin((x / w) * TAU * 2 + i) * 2);
        g.closePath();
        g.fill();
      }
      for (let i = 0; i < 2; i++) {
        const sx = R() * w, sy = ht * (0.3 + R() * 0.4), rx = 9 + R() * 11, ry = 4 + R() * 4;
        const col = hsl(h + 14, s + 12, l + 18, 0.65);
        wrap((dx) => { g.fillStyle = col; g.beginPath(); g.ellipse(sx + dx, sy, rx, ry, 0, 0, TAU); g.fill(); });
      }
    } else if (style === "earth") {
      for (let i = 0; i < 8; i++) {
        const bx = R() * w, by = ht * (0.2 + R() * 0.6), br = 10 + R() * 20, pts = 14, jit = [];
        for (let p = 0; p < pts; p++) jit.push(0.55 + R() * 0.7);
        const col = hsl(95 + R() * 40, 42, 34 + R() * 12, 0.95);
        wrap((dx) => {
          g.fillStyle = col;
          g.beginPath();
          for (let p = 0; p < pts; p++) {
            const a = (p / pts) * TAU, rr = br * jit[p];
            const px = bx + dx + Math.cos(a) * rr * 1.4, py = by + Math.sin(a) * rr * 0.8;
            if (p === 0) g.moveTo(px, py); else g.lineTo(px, py);
          }
          g.closePath();
          g.fill();
        });
      }
      for (let i = 0; i < 16; i++) {
        const cx0 = R() * w, cy0 = R() * ht, rx = 8 + R() * 16, ry = 2 + R() * 3;
        wrap((dx) => { g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.ellipse(cx0 + dx, cy0, rx, ry, 0, 0, TAU); g.fill(); });
      }
      const pg = g.createLinearGradient(0, 0, 0, ht);
      pg.addColorStop(0, "rgba(240,248,255,0.9)");
      pg.addColorStop(0.1, "rgba(240,248,255,0)");
      pg.addColorStop(0.9, "rgba(240,248,255,0)");
      pg.addColorStop(1, "rgba(240,248,255,0.9)");
      g.fillStyle = pg;
      g.fillRect(0, 0, w, ht);
    } else {
      for (let i = 0; i < 280; i++) {
        const x = R() * w, y = R() * ht, rr = 1 + R() * 5, light = R() > 0.5;
        const col = light ? hsl(h, s, l + 14, 0.22) : hsl(h, s, l - 14, 0.28);
        wrap((dx) => { g.fillStyle = col; g.beginPath(); g.arc(x + dx, y, rr, 0, TAU); g.fill(); });
      }
      for (let i = 0; i < 14; i++) {
        const x = R() * w, y = ht * (0.12 + R() * 0.76), rr = 3 + R() * 7;
        wrap((dx) => {
          g.fillStyle = hsl(h, s, l - 20, 0.5);
          g.beginPath(); g.arc(x + dx, y, rr, 0, TAU); g.fill();
          g.strokeStyle = hsl(h, s, l + 18, 0.5);
          g.lineWidth = 1;
          g.beginPath(); g.arc(x + dx - 0.6, y - 0.6, rr, 0, TAU); g.stroke();
        });
      }
    }
    return c;
  }

  // one entry per distinct tool card (cards that share a link, like Bolt, become one planet)
  function readTools() {
    const seen = new Set();
    const tools = [];
    $$(".tool-block").forEach((block) => {
      const link = $("a", block);
      const head = Array.from(block.children).find((c) => /^H\d+$/.test(c.tagName));
      const para = $("p", block);
      const href = link ? link.getAttribute("href") : "";
      let name = link ? link.textContent.replace(/^\s*Visit\s+/i, "").trim() : "";
      if (!name && head) name = head.textContent.split("—")[0].trim();
      if (!name) return;
      const key = href || name;
      if (seen.has(key)) return;
      seen.add(key);
      let desc = para ? para.textContent.replace(/[*\s]+/g, " ").trim() : "";
      if (desc.length > 130) desc = desc.slice(0, 127).replace(/\s+\S*$/, "") + "…";
      tools.push({
        block,
        name,
        label: name.replace(/\s*\(.*\)/, ""),
        desc,
        text: block.textContent.toLowerCase()
      });
    });
    return tools;
  }

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    const main = $("main");
    const anchor = $("#noResults") || $(".search-wrap");
    if (!main || !anchor) return;
    const tools = readTools();
    if (!tools.length) return;
    const n = tools.length;

    /* ---- elements created here ---- */
    const box = make("section", "js-solar");
    box.setAttribute("aria-label", "Interactive solar system of AI tools. Every planet matches a card below.");
    const canvas = make("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const head = make("div", "js-solar-head");
    const title = make("div", "js-solar-title");
    title.textContent = "The AI Solar System";
    const sub = make("div", "js-solar-sub");
    sub.textContent = "Hover a planet · click to jump to its card";
    head.append(title, sub);
    const ctrl = make("div", "js-solar-ctrl");
    const mkBtn = (txt, pressed) => {
      const b = make("button");
      b.type = "button";
      b.textContent = txt;
      b.setAttribute("aria-pressed", String(pressed));
      return b;
    };
    let showLabels = window.innerWidth >= 560;
    const bPause = mkBtn("Pause", false);
    const bFast = mkBtn("Fast", false);
    const bLabels = mkBtn("Labels", showLabels);
    if (reduceMotion) { bPause.hidden = true; bFast.hidden = true; }
    ctrl.append(bPause, bFast, bLabels);
    const tip = make("div", "js-solar-tip");
    tip.setAttribute("role", "tooltip");
    box.append(canvas, head, ctrl, tip);
    anchor.after(box);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    /* ---- the sun is the site logo ---- */
    let sunImg = null;
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--logo-art");
    const u0 = raw.indexOf("url("), u1 = raw.lastIndexOf(")");
    if (u0 >= 0 && u1 > u0) {
      const im = new Image();
      im.onload = () => { sunImg = im; if (reduceMotion) render(); };
      im.src = raw.slice(u0 + 4, u1).trim().replace(/^["']|["']$/g, "");
    } else {
      const im = new Image();
      im.onload = () => { sunImg = im; if (reduceMotion) render(); };
      im.src = "logo.webp";
    }

    /* ---- planets ---- */
    const planets = tools.map((tool, i) => {
      const seed = hashStr(tool.name + i);
      const R = mulberry(seed);
      const base = SPECS[i % SPECS.length];
      const spec = [(base[0] + Math.floor(i / SPECS.length) * 37) % 360, base[1], base[2], base[3]];
      return {
        tool, hue: spec[0], tex: makeTexture(spec, seed),
        sizeF: 0.75 + R() * 0.75, spin: R(), spinV: 0.015 + R() * 0.03,
        ang: 0, ring: 0,
        moon: i % 5 === 2, moonA: R() * TAU,
        saturn: spec[3] === "gas" && i % 3 === 0,
        a: 1, x: 0, y: 0, z: 0, s: 1, r: 6, sr: 6
      };
    });

    /* ---- state ---- */
    let W = 0, H = 0, cx = 0, cy = 0, sunS = 100, rMin = 60, rMax = 300, baseR = 8;
    let mobile = false, baseTilt = 0.4, ringCount = 4;
    let rings = [], ringW = [], stars = [], belt = [], beltRx = 0, beltGap = 0;
    let tiltCur = 0.4, rotCur = -0.1, mx = 0, my = 0, mxT = 0, myT = 0;
    let scale = 1, paused = false, fast = false, introP = reduceMotion ? 1 : 0, introOn = false;
    let hovered = null, pinned = null, query = "";
    let meteors = [], meteorT = 2, comet = null, cometT = 7;
    let raf = 0, last = 0, lastW = 0;
    const order = planets.slice();

    function layout() {
      W = Math.max(280, box.clientWidth);
      lastW = box.clientWidth;
      mobile = W < 560;
      H = mobile ? Math.round(W * 1.12) : Math.round(clamp(W * 0.5, 400, 620));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cx = W / 2;
      cy = H / 2 + (mobile ? 16 : 10);
      sunS = mobile ? clamp(W * 0.27, 90, 118) : clamp(W * 0.18, 120, 200);
      rMax = W / 2 - (mobile ? 22 : 40);
      rMin = sunS * 0.55 + (mobile ? 20 : 30);
      baseTilt = Math.min(mobile ? 0.82 : 0.4, (H / 2 - 40) / rMax);
      baseR = mobile ? 6.5 : clamp(W * 0.0135, 7, 13);
      ringCount = Math.min(n, mobile ? 4 : n > 20 ? 6 : n > 12 ? 5 : 4);

      rings = [];
      for (let k = 0; k < ringCount; k++) rings.push(ringCount === 1 ? rMax : lerp(rMin, rMax, k / (ringCount - 1)));
      ringW = rings.map((rx) => 0.066 / (rx / rMax));

      // outer rings carry more planets
      const total = rings.reduce((a, b) => a + b, 0);
      const counts = rings.map((r) => Math.max(1, Math.floor((r / total) * n)));
      let sum = counts.reduce((a, b) => a + b, 0), k2 = rings.length - 1;
      while (sum < n) { counts[k2]++; sum++; k2 = (k2 - 1 + rings.length) % rings.length; }
      while (sum > n) { counts[counts.indexOf(Math.max.apply(null, counts))]--; sum--; }
      let idx = 0;
      for (let ri = 0; ri < rings.length; ri++) {
        const phase = ri * 1.7;
        for (let j = 0; j < counts[ri]; j++) {
          const p = planets[idx++];
          p.ring = ri;
          p.ang = phase + (j / counts[ri]) * TAU;
          p.r = baseR * p.sizeF * (0.9 + 0.2 * (ringCount === 1 ? 0 : ri / (ringCount - 1)));
        }
      }

      // asteroid belt in the gap between the two outermost rings
      belt = [];
      if (ringCount >= 3) {
        beltRx = (rings[ringCount - 1] + rings[ringCount - 2]) / 2;
        beltGap = (rings[ringCount - 1] - rings[ringCount - 2]) * 0.2;
        const Rb = mulberry(99);
        for (let i = 0; i < 170; i++) belt.push({ u: Rb() - 0.5, ang: Rb() * TAU, s: 0.5 + Rb() * 1.1, v: 0.8 + Rb() * 0.4 });
      }

      // stars in three depth layers: varied colour, size and twinkle speed; some are bright "sparkle" stars
      stars = [];
      const Rs = mulberry(7);
      const count = Math.round((W * H) / 1900);
      const tints = ["#ffffff", "#cfe0ff", "#9ec5ff", "#ffe9c4", "#ffd2b0", "#bfe9ff"];
      for (let i = 0; i < count; i++) {
        const d = [0.25, 0.6, 1][i % 3];
        const big = Rs() < 0.04;
        stars.push({
          x: Rs(), y: Rs(), d,
          s: big ? 2.2 + Rs() * 1.2 : d > 0.9 ? 1.7 : d > 0.5 ? 1.25 : 0.9,
          b: big ? 0.9 : 0.35 + Rs() * 0.65,
          tw: 0.5 + Rs() * 2.6, tw2: 3 + Rs() * 5, ph: Rs() * TAU,
          c: tints[Math.floor(Rs() * tints.length)], big
        });
      }
    }

    function dimmed(p) { return query !== "" && p.tool.text.indexOf(query) === -1; }

    function step(dt, tm) {
      scale += ((paused ? 0 : fast ? 3 : 1) - scale) * Math.min(1, dt * 4);
      if (introOn && introP < 1) introP = Math.min(1, introP + dt / 2.6);
      mx += (mxT - mx) * Math.min(1, dt * 3);
      my += (myT - my) * Math.min(1, dt * 3);
      tiltCur = baseTilt + my * 0.07;
      rotCur = -0.1 + mx * 0.1;

      for (const p of planets) {
        const slow = p === hovered ? 0.06 : 1;
        p.ang += ringW[p.ring] * dt * scale * slow;
        p.spin += p.spinV * dt * scale;
        p.moonA += 2.2 * dt * scale;
      }
      for (const b of belt) b.ang += 0.05 * b.v * dt * scale;

      meteorT -= dt;
      if (meteorT <= 0) {
        meteorT = 3 + Math.random() * 4;
        const a = 0.5 + Math.random() * 0.3, sp = 520 + Math.random() * 260;
        meteors.push({ x: Math.random() * W * 0.9, y: -10 + Math.random() * H * 0.25, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0 });
      }
      for (const m of meteors) { m.x += m.vx * dt; m.y += m.vy * dt; m.life += dt; }
      meteors = meteors.filter((m) => m.life < 1.1);

      if (comet) {
        comet.t += dt / 10;
        if (comet.t >= 1) comet = null;
      } else {
        cometT -= dt;
        if (cometT <= 0) { comet = { t: 0 }; cometT = 14 + Math.random() * 8; }
      }
      draw(tm);
    }

    function render() { layoutIfNeeded(); draw(performance.now() / 1000); }
    function layoutIfNeeded() { if (!W) layout(); }

    /* ---- drawing ---- */
    function draw(tm) {
      ctx.clearRect(0, 0, W, H);
      const e = easeOut(introP);
      const cr = Math.cos(rotCur), sr = Math.sin(rotCur);

      // night sky: deep navy fading to near-black, then a faint milky-way band
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#02040d");
      sky.addColorStop(0.55, "#050a1f");
      sky.addColorStop(1, "#0a1636");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.rotate(-0.45);
      const band = ctx.createLinearGradient(0, -H * 0.28, 0, H * 0.28);
      band.addColorStop(0, "rgba(150,180,255,0)");
      band.addColorStop(0.5, "rgba(150,180,255,0.07)");
      band.addColorStop(1, "rgba(150,180,255,0)");
      ctx.fillStyle = band;
      ctx.fillRect(-W, -H * 0.28, W * 2, H * 0.56);
      ctx.restore();

      // drifting nebula glow + three layers of twinkling stars (the near layer shifts with the cursor)
      ctx.globalCompositeOperation = "lighter";
      let nx = W * (0.3 + 0.05 * Math.sin(tm * 0.07)), ny = H * (0.35 + 0.05 * Math.cos(tm * 0.05));
      let g = ctx.createRadialGradient(nx, ny, 0, nx, ny, W * 0.45);
      g.addColorStop(0, "rgba(120,90,255,0.10)");
      g.addColorStop(1, "rgba(120,90,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      nx = W * (0.72 + 0.04 * Math.cos(tm * 0.06));
      ny = H * (0.66 + 0.05 * Math.sin(tm * 0.08));
      g = ctx.createRadialGradient(nx, ny, 0, nx, ny, W * 0.4);
      g.addColorStop(0, "rgba(40,200,255,0.07)");
      g.addColorStop(1, "rgba(40,200,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      for (const st of stars) {
        // two sine waves + an occasional sharp dip = natural, uneven twinkling
        const wave = 0.5 + 0.5 * Math.sin(tm * st.tw + st.ph);
        const flick = Math.sin(tm * st.tw2 + st.ph * 3) > 0.92 ? 0.25 : 1;
        const a = st.b * (0.18 + 0.82 * wave) * flick;
        const sx = st.x * W + mx * 14 * st.d, sy = st.y * H + my * 9 * st.d;
        ctx.globalAlpha = a;
        ctx.fillStyle = st.c;
        if (st.big) {
          const r = st.s * (0.8 + 0.5 * wave);
          const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 5);
          sg.addColorStop(0, st.c);
          sg.addColorStop(1, "rgba(160,200,255,0)");
          ctx.fillStyle = sg;
          ctx.fillRect(sx - r * 5, sy - r * 5, r * 10, r * 10);
          ctx.fillStyle = st.c;
          ctx.fillRect(sx - r * 0.5, sy - r * 0.5, r, r);
          // four-point sparkle
          const L = r * (3 + 4 * wave);
          ctx.fillRect(sx - L, sy - 0.4, L * 2, 0.8);
          ctx.fillRect(sx - 0.4, sy - L, 0.8, L * 2);
        } else {
          ctx.fillRect(sx, sy, st.s, st.s);
        }
      }
      ctx.globalAlpha = 1;

      // orbit rings
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotCur);
      for (let k = 0; k < rings.length; k++) {
        const rx = rings[k] * e;
        const hot = hovered && hovered.ring === k;
        ctx.strokeStyle = hot ? "rgba(102,217,255,0.5)" : "rgba(140,170,255,0.13)";
        ctx.lineWidth = hot ? 1.4 : 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, rx * tiltCur, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      // positions on the tilted orbits
      for (const p of planets) {
        const rx = rings[p.ring] * e, ry = rx * tiltCur;
        const ex = Math.cos(p.ang) * rx, ey = Math.sin(p.ang) * ry;
        p.x = cx + ex * cr - ey * sr;
        p.y = cy + ex * sr + ey * cr;
        p.z = Math.sin(p.ang);
        p.s = 1 + p.z * 0.28;
        p.sr = p.r * p.s * (0.35 + 0.65 * e);
        p.a += ((dimmed(p) ? 0.2 : 1) - p.a) * 0.12;
      }
      order.sort((a, b) => a.z - b.z);

      drawBelt(tm, e, cr, sr, false);
      for (const p of order) if (p.z < 0) drawPlanet(p, tm);
      drawSun(tm, e);
      drawBelt(tm, e, cr, sr, true);
      for (const p of order) if (p.z >= 0) drawPlanet(p, tm);

      drawSky(tm);
      drawLabels(tm);
      placeTip();
    }

    function drawBelt(tm, e, cr, sr, front) {
      if (!belt.length) return;
      ctx.fillStyle = "rgba(190,200,225,0.75)";
      for (const b of belt) {
        const isFront = Math.sin(b.ang) >= 0;
        if (isFront !== front) continue;
        const rx = (beltRx + b.u * beltGap * 2) * e, ry = rx * tiltCur;
        const ex = Math.cos(b.ang) * rx, ey = Math.sin(b.ang) * ry;
        ctx.globalAlpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(b.ang));
        ctx.fillRect(cx + ex * cr - ey * sr, cy + ex * sr + ey * cr, b.s, b.s);
      }
      ctx.globalAlpha = 1;
    }

    function drawSun(tm, e) {
      const s = sunS * (1 + Math.sin(tm * 1.6) * 0.02) * (0.5 + 0.5 * e);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      let g = ctx.createRadialGradient(cx, cy, s * 0.15, cx, cy, s * 2.7);
      g.addColorStop(0, "rgba(120,190,255,0.34)");
      g.addColorStop(0.3, "rgba(70,120,255,0.18)");
      g.addColorStop(1, "rgba(40,50,200,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 2.7, 0, TAU);
      ctx.fill();

      // pulses of "signal" travelling outward through the orbital plane
      for (let k = 0; k < 2; k++) {
        const ph = (tm / 5 + k * 0.5) % 1;
        const rad = lerp(s * 0.5, rMax * 0.95 * e, easeOut(ph));
        ctx.strokeStyle = `rgba(102,217,255,${(1 - ph) * 0.2})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * tiltCur, rotCur, 0, TAU);
        ctx.stroke();
      }

      // slowly turning rays
      ctx.translate(cx, cy);
      ctx.rotate(tm * 0.04);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(TAU / 16);
        const len = s * (1.2 + 0.5 * Math.sin(tm * 0.9 + i * 1.7));
        const lg = ctx.createLinearGradient(0, 0, len, 0);
        lg.addColorStop(0, "rgba(140,200,255,0.12)");
        lg.addColorStop(1, "rgba(140,200,255,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.05);
        ctx.lineTo(len, 0);
        ctx.lineTo(0, s * 0.05);
        ctx.fill();
      }
      ctx.restore();

      if (sunImg) {
        ctx.drawImage(sunImg, cx - s / 2, cy - s / 2, s, s);
      } else {
        const og = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.45);
        og.addColorStop(0, "#ffffff");
        og.addColorStop(0.4, "#8fd0ff");
        og.addColorStop(1, "rgba(60,100,255,0)");
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.45, 0, TAU);
        ctx.fill();
      }
    }

    function drawRing(p, front) {
      const r = p.sr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.32);
      const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU;
      ctx.strokeStyle = `hsla(${p.hue}, 45%, 70%, 0.35)`;
      ctx.lineWidth = Math.max(1.5, r * 0.28);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.55, 0, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = `hsla(${p.hue}, 40%, 85%, 0.55)`;
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.64, 0, a0, a1);
      ctx.stroke();
      ctx.restore();
    }

    function drawBall(x, y, r, lx, ly, light, dark) {
      const g = ctx.createRadialGradient(x + lx * r * 0.4, y + ly * r * 0.4, r * 0.1, x, y, r * 1.05);
      g.addColorStop(0, light);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }

    function drawPlanet(p, tm) {
      const r = p.sr, x = p.x, y = p.y;
      if (r < 1) return;
      const la = Math.atan2(cy - y, cx - x), lx = Math.cos(la), ly = Math.sin(la);
      ctx.save();
      ctx.globalAlpha = p.a;

      if (p.saturn) drawRing(p, false);

      // the surface texture slides sideways inside a circle, which reads as the planet spinning
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      const tw = r * 4, x0 = x - r - (p.spin % 1) * tw;
      ctx.drawImage(p.tex, x0, y - r, tw, r * 2);
      ctx.drawImage(p.tex, x0 + tw, y - r, tw, r * 2);
      // lit by the sun: bright toward it, dark on the far side, darker at the edge
      const g = ctx.createRadialGradient(x + lx * r * 0.5, y + ly * r * 0.5, r * 0.1, x, y, r * 1.12);
      g.addColorStop(0, "rgba(255,246,225,0.18)");
      g.addColorStop(0.45, "rgba(0,0,0,0.12)");
      g.addColorStop(0.8, "rgba(0,4,18,0.62)");
      g.addColorStop(1, "rgba(0,4,18,0.93)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.restore();

      // thin atmosphere
      ctx.globalCompositeOperation = "lighter";
      const ag = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.45);
      ag.addColorStop(0, `hsla(${p.hue}, 80%, 65%, 0.13)`);
      ag.addColorStop(1, `hsla(${p.hue}, 80%, 65%, 0)`);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.45, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";

      if (p.saturn) drawRing(p, true);

      if (p.moon) {
        const d = r * 2.2, mxp = x + Math.cos(p.moonA) * d, myp = y + Math.sin(p.moonA) * d * 0.45;
        const mr = Math.max(1.6, r * 0.27);
        const hidden = Math.sin(p.moonA) < 0 && Math.hypot(mxp - x, myp - y) < r;
        if (!hidden) drawBall(mxp, myp, mr, lx, ly, "#dfe6f5", "#2a3042");
      }

      ctx.restore();

      if (p === hovered) {
        ctx.save();
        ctx.strokeStyle = "rgba(102,217,255,0.95)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -tm * 12;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, TAU);
        ctx.stroke();
        ctx.restore();
      } else if (query && !dimmed(p)) {
        ctx.save();
        ctx.strokeStyle = "rgba(255,214,120,0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 5 + Math.sin(tm * 5) * 2, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawSky(tm) {
      for (const m of meteors) {
        const k = 1 - m.life / 1.1;
        const tx = m.x - m.vx * 0.14, ty = m.y - m.vy * 0.14;
        const lg = ctx.createLinearGradient(m.x, m.y, tx, ty);
        lg.addColorStop(0, `rgba(255,255,255,${0.9 * k})`);
        lg.addColorStop(1, "rgba(160,200,255,0)");
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      if (comet) {
        const t = comet.t, u = 1 - t;
        const p0x = W + 60, p0y = H * 0.12, p1x = cx + W * 0.12, p1y = cy - H * 0.28, p2x = -60, p2y = H * 0.85;
        const x = u * u * p0x + 2 * u * t * p1x + t * t * p2x;
        const y = u * u * p0y + 2 * u * t * p1y + t * t * p2y;
        const dx = x - cx, dy = y - cy, dist = Math.hypot(dx, dy) || 1;
        const len = 120 + 90 * (1 - clamp(dist / (W * 0.5), 0, 1));
        const ex = x + (dx / dist) * len, ey = y + (dy / dist) * len;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const tg = ctx.createLinearGradient(x, y, ex, ey);
        tg.addColorStop(0, "rgba(170,230,255,0.85)");
        tg.addColorStop(1, "rgba(170,230,255,0)");
        ctx.strokeStyle = tg;
        ctx.lineCap = "round";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.lineWidth = 9;
        ctx.globalAlpha = 0.18;
        ctx.stroke();
        ctx.globalAlpha = 1;
        const hg = ctx.createRadialGradient(x, y, 0, x, y, 9);
        hg.addColorStop(0, "rgba(255,255,255,1)");
        hg.addColorStop(1, "rgba(120,200,255,0)");
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawLabels() {
      if (!showLabels && !hovered) return;
      const fs = clamp(W * 0.0105, 10, 12.5);
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.95)";
      ctx.shadowBlur = 5;
      for (const p of order) {
        if (!showLabels && p !== hovered) continue;
        if (p.z < 0 && Math.hypot(p.x - cx, p.y - cy) < sunS * 0.62) continue;
        const isHot = p === hovered;
        ctx.font = `${isHot ? 700 : 600} ${isHot ? fs + 1 : fs}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillStyle = isHot ? "#ffffff" : `rgba(214,228,255,${0.82 * p.a})`;
        ctx.fillText(p.tool.label, p.x, p.y + p.sr * (p.saturn ? 1.4 : 1) + fs + 4);
      }
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
    }

    /* ---- tooltip ---- */
    let tipFor = null;
    function placeTip() {
      if (!hovered) return;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let tx = hovered.x + hovered.sr + 14;
      if (tx + tw > W - 8) tx = hovered.x - hovered.sr - 14 - tw;
      tip.style.transform = `translate(${Math.round(clamp(tx, 8, W - tw - 8))}px, ${Math.round(clamp(hovered.y - 20, 8, H - th - 8))}px)`;
    }

    function setHover(p) {
      if (p === hovered) return;
      hovered = p;
      box.classList.toggle("is-hover", !!p);
      if (p && p !== tipFor) {
        tip.textContent = "";
        const st = make("strong");
        st.textContent = p.tool.name;
        const tx = make("span");
        tx.textContent = p.tool.desc;
        const em = make("em");
        em.textContent = window.matchMedia("(hover: none)").matches ? "Tap again to open its card" : "Click to open its card";
        tip.append(st, tx, em);
        tipFor = p;
      }
      tip.classList.toggle("is-on", !!p);
      if (reduceMotion) { render(); placeTip(); }
    }

    function hitTest(px, py) {
      let best = null, bd = 1e9;
      for (const p of planets) {
        if (p.a < 0.3) continue;
        const d = Math.hypot(px - p.x, py - p.y);
        if (d <= p.sr + (mobile ? 12 : 7) && d < bd) { best = p; bd = d; }
      }
      return best;
    }

    function openCard(tool) {
      const input = document.getElementById("toolSearch");
      if (tool.block.style.display === "none" && input) {
        input.value = "";
        input.dispatchEvent(new Event("input"));
      }
      tool.block.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      tool.block.classList.remove("js-solar-flash");
      void tool.block.offsetWidth;
      tool.block.classList.add("js-solar-flash");
      setTimeout(() => tool.block.classList.remove("js-solar-flash"), 2000);
    }

    /* ---- input ---- */
    let downX = 0, downY = 0;
    const local = (e) => {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top, w: b.width, h: b.height };
    };
    canvas.addEventListener("pointermove", (e) => {
      const q = local(e);
      mxT = (q.x / q.w - 0.5) * 2;
      myT = (q.y / q.h - 0.5) * 2;
      setHover(hitTest(q.x, q.y));
    }, { passive: true });
    canvas.addEventListener("pointerleave", () => {
      mxT = 0;
      myT = 0;
      if (!pinned) setHover(null);
    });
    canvas.addEventListener("pointerdown", (e) => { downX = e.clientX; downY = e.clientY; });
    canvas.addEventListener("pointerup", (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 8) return;
      const q = local(e);
      const hit = hitTest(q.x, q.y);
      if (!hit) { pinned = null; setHover(null); return; }
      if (e.pointerType === "mouse" || pinned === hit) { pinned = null; openCard(hit.tool); }
      else { pinned = hit; setHover(hit); }
    });

    const input = document.getElementById("toolSearch");
    if (input) input.addEventListener("input", () => { query = input.value.trim().toLowerCase(); if (reduceMotion) render(); });

    bPause.addEventListener("click", () => {
      paused = !paused;
      bPause.setAttribute("aria-pressed", String(paused));
      bPause.textContent = paused ? "Play" : "Pause";
    });
    bFast.addEventListener("click", () => {
      fast = !fast;
      bFast.setAttribute("aria-pressed", String(fast));
    });
    bLabels.addEventListener("click", () => {
      showLabels = !showLabels;
      bLabels.setAttribute("aria-pressed", String(showLabels));
      if (reduceMotion) render();
    });

    /* ---- loop: only runs while the section is on screen ---- */
    function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      step(dt, now / 1000);
    }
    function start() {
      if (raf || reduceMotion) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    }

    layout();
    if (reduceMotion) {
      render();
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) { introOn = true; start(); } else { stop(); }
      }, { threshold: 0.05 }).observe(box);
    } else {
      introOn = true;
      start();
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        if (box.clientWidth === lastW) return;
        layout();
        if (reduceMotion) render();
      }).observe(box);
    } else {
      window.addEventListener("resize", () => { layout(); if (reduceMotion) render(); });
    }
  }
})();


/* ===== SEO (added by script, so index.html stays untouched) ===== */
(function seo() {
  const head = document.head;
  const TITLE = "AI Tools Hub – Best AI Tools Compared by Domain (ChatGPT, Claude, Perplexity & more)";
  const DESC = "Explore and compare the best AI tools for coding, research, writing, images, video and productivity. Simple guides with direct links to ChatGPT, Claude, Perplexity, GitHub Copilot, NotebookLM and more.";
  const isWeb = /^https?:$/.test(location.protocol);
  const url = isWeb ? location.origin + location.pathname.replace(/index\.html$/, "") : "";

  document.title = TITLE;
  document.documentElement.lang = document.documentElement.lang || "en";

  function meta(attr, key, val) {
    let m = head.querySelector("meta[" + attr + '="' + key + '"]');
    if (!m) { m = document.createElement("meta"); m.setAttribute(attr, key); head.appendChild(m); }
    m.setAttribute("content", val);
  }
  function link(rel, href) {
    let l = head.querySelector('link[rel="' + rel + '"]');
    if (!l) { l = document.createElement("link"); l.rel = rel; head.appendChild(l); }
    l.href = href;
  }

  meta("name", "description", DESC);
  meta("name", "keywords", "AI tools, best AI tools, ChatGPT, Claude, Perplexity, GitHub Copilot, NotebookLM, AI for coding, AI for research, AI directory");
  meta("name", "robots", "index, follow, max-image-preview:large, max-snippet:-1");
  meta("name", "theme-color", "#050a1f");
  meta("name", "author", "Sanyam");
  meta("property", "og:type", "website");
  meta("property", "og:site_name", "AI Tools Hub");
  meta("property", "og:title", TITLE);
  meta("property", "og:description", DESC);
  meta("name", "twitter:card", "summary_large_image");
  meta("name", "twitter:title", TITLE);
  meta("name", "twitter:description", DESC);
  if (url) { link("canonical", url); meta("property", "og:url", url); }

  /* accessibility + crawlable structure without editing the HTML */
  const main = document.querySelector("main");
  if (main) main.setAttribute("role", "main");
  const used = new Set();
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "tool";
  const items = [];

  document.querySelectorAll(".tool-block").forEach((card, i) => {
    // invalid tags such as <h10> / <h11> are invisible to search engines: tell them they are headings
    const hd = card.querySelector("h1,h2,h3,h4,h5,h6,h10,h11,h12,h13,h14,h15");
    if (hd && !/^H[1-6]$/.test(hd.tagName)) { hd.setAttribute("role", "heading"); hd.setAttribute("aria-level", "2"); }
    const name = hd ? hd.textContent.replace(/\s+/g, " ").trim() : "";
    const a = card.querySelector("a[href^='http']");
    const p = card.querySelector("p");
    if (!card.id && name) {
      let id = slug(name), n = 2;
      while (used.has(id) || document.getElementById(id)) id = slug(name) + "-" + n++;
      used.add(id); card.id = id;
    }
    card.setAttribute("role", "article");
    if (a) {
      const rel = new Set((a.getAttribute("rel") || "").split(/\s+/).filter(Boolean));
      rel.add("noopener");
      a.setAttribute("rel", Array.from(rel).join(" "));
      if (!a.getAttribute("aria-label") && name) a.setAttribute("aria-label", a.textContent.trim() + " – " + name.toLowerCase());
      if (!a.title && name) a.title = "Open " + a.textContent.replace(/^Visit\s+/i, "").trim() + " in a new tab";
    }
    if (name && a) {
      items.push({
        "@type": "ListItem", position: i + 1,
        item: {
          "@type": "SoftwareApplication",
          name: name.replace(/\s+—.*$/, "").trim(),
          url: a.href,
          applicationCategory: "AIApplication",
          description: p ? p.textContent.replace(/\s+/g, " ").trim().slice(0, 300) : undefined
        }
      });
    }
  });

  /* structured data (JSON-LD): WebSite + a list of every tool on the page */
  const ld = [
    { "@context": "https://schema.org", "@type": "WebSite", name: "AI Tools Hub", description: DESC, inLanguage: "en", url: url || undefined,
      potentialAction: url ? { "@type": "SearchAction", target: url + "?q={search_term_string}", "query-input": "required name=search_term_string" } : undefined },
    { "@context": "https://schema.org", "@type": "ItemList", name: "AI tools directory", itemListElement: items }
  ];
  const s = document.createElement("script");
  s.type = "application/ld+json";
  s.textContent = JSON.stringify(ld);
  head.appendChild(s);

  /* support ?q=term from the SearchAction */
  const q = new URLSearchParams(location.search).get("q");
  const box = document.getElementById("toolSearch");
  if (q && box) { box.value = q; box.dispatchEvent(new Event("input", { bubbles: true })); }
})();

/* ===== "Best AI for…" table (built at runtime, index.html stays untouched) ===== */
(function pickTable() {
  // [group, use case, pick (regex on the card heading), why, runner-up (regex) or ""]
  const ROWS = [
    ["Hackathon", "Hackathon: team that needs everything fast", /^raco+n? ai$/i, "Builds web apps, pitch decks and design docs from plain prompts.", /bolt\.new/i],
    ["Hackathon", "Hackathon: demo running in the browser", /^bolt\.new$/i, "Prompts, builds and deploys a full-stack app with zero setup.", /lovable/i],
    ["Hackathon", "Hackathon: polished UI in minutes", /vo by vercel/i, "Turns a text description into React / Tailwind frontend code.", /sti(t)?ch/i],
    ["Business", "Business: Word, Excel, Teams and Outlook", /^copilot ai$/i, "Summarises meetings, drafts emails and builds slides inside Microsoft 365.", /chat gpt 6 astra/i],
    ["Business", "Business: research, reports and multi-step work", /genspark/i, "Super Agents run multi-step tasks in one workspace.", /^chat gpt$/i],
    ["Business", "Startup: idea to deployable MVP", /lovable/i, "Frontend, backend, database and login from one description.", /^bolt$/i],
    ["Coding", "Coding: pro editor with AI everywhere", /^cursor$/i, "A VS Code based editor that understands your whole project.", /github copilot/i],
    ["Coding", "Coding: hand over whole tasks", /cloude code/i, "Terminal agent that edits, tests and refactors across a repo.", /antigravity/i],
    ["Coding", "Coding: best value for students", /github copilot/i, "Works inside VS Code and JetBrains, with help as you type.", /^cursor$/i],
    ["Study & research", "Research you can verify", /pre?plexity/i, "Direct answers with inline citations to check.", /^chat gpt$/i],
    ["Study & research", "Studying your own notes and PDFs", /notebooklm/i, "Answers only from the sources you upload, plus audio overviews.", /pre?plexity/i],
    ["Study & research", "Everyday questions and chat", /^chat gpt$/i, "The most familiar all-round assistant.", /^cloude$/i],
    ["Design & media", "App and website UI design", /sti(t)?ch/i, "One prompt gives several screens with a consistent design system.", /vo by vercel/i],
    ["Design & media", "Posters, social posts and presentations", /canva ai/i, "Pro layouts without design training.", /ideogram/i],
    ["Design & media", "Artistic images", /midjourney/i, "Cinematic, stylish, carefully composed results.", /nano banana/i],
    ["Design & media", "Photorealistic images", /nano banana/i, "Follows prompts closely and edits photos well.", /midjourney/i],
    ["Design & media", "Images with readable text", /ideogram/i, "Best typography accuracy for posters and logos.", /canva ai/i],
    ["Design & media", "Sharpen and upscale images", /magnific/i, "Invents realistic new detail in blurry pictures.", /nano banana/i],
    ["Design & media", "Creative video", /runway/i, "Cinematic clips plus real editing control.", /google veo/i],
    ["Design & media", "Realistic motion in video", /google veo/i, "Natural physics, water, cloth and light.", /runway/i],
    ["Design & media", "Training and explainer videos", /synthesia/i, "Script in, AI presenter video out, many languages.", /runway/i],
    ["Writing", "Writing and grammar help", /grammarly/i, "Fixes mistakes and tone in email, docs and browser.", /^chat gpt$/i],
    ["Finance", "Stock market research (India)", /stock grow|stoxo/i, "Trend, sentiment and option-chain analysis for Indian markets.", /pre?plexity/i]
  ];
  const GROUPS = ["All", "Hackathon", "Business", "Coding", "Study & research", "Design & media", "Writing", "Finance"];

  function init() {
    const main = $("main");
    const anchor = $("#noResults") || $(".search-wrap");
    if (!main || !anchor) return;

    const cards = $$(".tool-block").map((block, i) => {
      const hd = block.firstElementChild;
      const text = hd ? hd.textContent.replace(/\s*[—–-]\s.*$/, "").replace(/\s+/g, " ").trim() : "";
      if (!block.id) block.id = "tool-" + (i + 1);
      return { block, text };
    });
    const find = (re) => (re ? cards.find((c) => re.test(c.text)) : null);

    const rows = ROWS.map((r) => ({ group: r[0], use: r[1], pick: find(r[2]), why: r[3], alt: find(r[4]) })).filter((r) => r.pick);
    if (!rows.length) return;

    const box = make("section", "js-pick");
    box.id = "best-for";
    box.setAttribute("aria-labelledby", "best-for-title");
    const h = make("h2", "js-pick-title");
    h.id = "best-for-title";
    h.textContent = "Which AI is best for what?";
    const sub = make("p", "js-pick-sub");
    sub.textContent = "Pick your goal. Every name jumps to its full card below.";

    const chips = make("div", "js-pick-chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Filter by goal");

    const wrap = make("div", "js-pick-wrap");
    const table = make("table", "js-pick-table");
    table.innerHTML = '<thead><tr><th scope="col">Goal</th><th scope="col">Best pick</th><th scope="col">Why</th><th scope="col">Also try</th></tr></thead>';
    const tbody = make("tbody");

    const NAMES = [[/vo by vercel/i, "v0 by Vercel"], [/^chat gpt 6 astra$/i, "GPT-6 Astra"], [/^chat gpt$/i, "ChatGPT"], [/^cloude code$/i, "Claude Code"], [/^cloude$/i, "Claude"], [/^pre?plexity$/i, "Perplexity"], [/^raco+n? ai$/i, "Raccoon AI"], [/^sti(t)?ch ai$/i, "Stitch AI"], [/stock grow|stoxo/i, "Stoxo"], [/^bolt\.new$/i, "Bolt.new"], [/^notebooklm$/i, "NotebookLM"], [/^lovable ai$/i, "Lovable"], [/^github copilot$/i, "GitHub Copilot"], [/^copilot ai$/i, "Microsoft Copilot"], [/^google antigravity$/i, "Google Antigravity"]];
    const niceName = (t) => {
      const hit = NAMES.find((n) => n[0].test(t));
      if (hit) return hit[1];
      return t.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bAi\b/g, "AI");
    };
    window.AIHub = window.AIHub || {};
    window.AIHub.niceName = niceName;
    const link = (card) => {
      const a = make("a", "js-pick-link");
      a.href = "#" + card.block.id;
      a.textContent = niceName(card.text);
      a.addEventListener("click", (e) => {
        e.preventDefault();
        card.block.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        card.block.classList.remove("js-solar-flash");
        void card.block.offsetWidth;
        card.block.classList.add("js-solar-flash");
        setTimeout(() => card.block.classList.remove("js-solar-flash"), 2000);
      });
      return a;
    };

    rows.forEach((r) => {
      const tr = make("tr");
      tr.dataset.group = r.group;
      const td = (label) => { const c = make("td"); c.dataset.label = label; tr.appendChild(c); return c; };
      const g = td("Goal");
      const tag = make("span", "js-pick-tag");
      tag.textContent = r.group;
      const use = make("span", "js-pick-use");
      use.textContent = r.use;
      g.append(tag, use);
      td("Best pick").appendChild(link(r.pick));
      td("Why").textContent = r.why;
      const alt = td("Also try");
      if (r.alt) alt.appendChild(link(r.alt)); else alt.textContent = "–";
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);

    const used = new Set(rows.map((r) => r.group));
    GROUPS.filter((g) => g === "All" || used.has(g)).forEach((g, i) => {
      const b = make("button", "js-pick-chip");
      b.type = "button";
      b.textContent = g;
      b.setAttribute("aria-pressed", String(i === 0));
      b.addEventListener("click", () => {
        $$(".js-pick-chip", chips).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        $$("tr", tbody).forEach((tr) => { tr.hidden = g !== "All" && tr.dataset.group !== g; });
      });
      chips.appendChild(b);
    });

    box.append(h, sub, chips, wrap);
    anchor.after(box);
  }
  document.addEventListener("DOMContentLoaded", init);
})();

/* ===== Public star ratings (like Google ratings) =====
   Shows the average + number of ratings from ALL visitors, and lets each visitor rate once per tool.
   Needs a free Firebase Realtime Database: paste its URL below (steps are in README.md).
   Leave it empty and the site still works, showing only the visitor's own private stars. */
(function ratings() {
  const DB_URL = ""; // e.g. "https://your-project-default-rtdb.firebaseio.com"

  const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

  /* Google Play ratings (public app-store data, read 16 Nov 2026 – not live; update the numbers by hand now and then).
     [regex on the card heading, app name on Google Play, star rating, number of ratings] */
  const GOOGLE_AS_OF = "16 Nov 2026";
  const GOOGLE = [
    [/^chat gpt$/i, "ChatGPT", 4.67, "67.7M"],
    [/^cloude$/i, "Claude", 4.59, "171K"],
    [/^pre?plexity$/i, "Perplexity", 4.56, "2.2M"],
    [/^copilot ai$/i, "Microsoft Copilot", 4.68, "2.4M"],
    [/^notebooklm$/i, "NotebookLM", 4.69, "332K"],
    [/^canva ai$/i, "Canva", 4.72, "27.4M"],
    [/^grammarly/i, "Grammarly", 4.32, "264K"],
    [/^nano banana/i, "Gemini app", 4.57, "50M"],
    [/^google veo/i, "Gemini app", 4.57, "50M"]
  ];
  const headOf = (block) => (block.firstElementChild ? block.firstElementChild.textContent.replace(/\s*[—–-]\s.*$/, "").replace(/\s+/g, " ").trim() : "");
  const googleFor = (block) => { const t = headOf(block); const g = GOOGLE.find((x) => x[0].test(t)); return g ? { app: g[1], rating: g[2], count: g[3] } : null; };
  const LS_MINE = "aihub-ratings-v1", LS_VOTER = "aihub-voter-v1";
  const live = DB_URL.replace(/\/+$/, "");
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };

  let mine = lsGet(LS_MINE, {});
  let voter = lsGet(LS_VOTER, "");
  if (!/^[a-z0-9]{8,40}$/.test(voter)) {
    voter = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join("");
    lsSet(LS_VOTER, voter);
  }
  const agg = {};            // id -> {sum, count} from everyone
  const views = [];          // every widget on the page, kept in sync
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
  const stars5 = (cls) => { const w = make("div", cls); for (let k = 0; k < 5; k++) { const s = make("span", "js-star"); s.innerHTML = STAR; w.appendChild(s); } return w; };
  const paint = (el, n) => el.querySelectorAll(".js-star").forEach((s, i) => s.classList.toggle("is-on", i < n));

  function summary(id) {
    const a = agg[id];
    return a && a.count ? { avg: a.sum / a.count, count: a.count } : { avg: 0, count: 0 };
  }

  function refresh(id) {
    const { avg, count } = summary(id);
    views.filter((v) => v.id === id).forEach((v) => {
      if (v.kind === "mine") {
        paint(v.el, mine[id] || 0);
        v.label.textContent = mine[id] ? "You rated " + mine[id] + "/5 · " + WORDS[mine[id]] : live ? "Tap a star to rate" : "Rate this AI";
      } else if (v.kind === "avg") {
        v.el.hidden = !live;
        v.num.textContent = count ? avg.toFixed(1) : "–";
        v.bar.style.setProperty("--p", (count ? (avg / 5) * 100 : 0) + "%");
        v.cnt.textContent = count ? "(" + count.toLocaleString() + (count === 1 ? " rating)" : " ratings)") : "No ratings yet";
        v.bar.setAttribute("aria-label", count ? "Average " + avg.toFixed(1) + " out of 5 from " + count + " ratings" : "No ratings yet");
      } else if (v.kind === "badge") {
        const useG = !!v.g;
        const val = useG ? v.g.rating : count ? avg : 0;
        v.badge.innerHTML = val
          ? '<b>★ ' + val.toFixed(1) + '</b><small>' + (useG ? "Google Play" : "Visitors") + "</small>"
          : '<b>★ –</b><small>Not rated</small>';
        v.badge.classList.toggle("is-empty", !val);
        v.badge.setAttribute("aria-label", val ? (useG ? "Google Play rating " : "Visitor rating ") + val.toFixed(1) + " out of 5. Jump to rating." : "Not rated yet. Jump to rating.");
      } else if (v.kind === "cell") {
        const shown = live ? (count ? avg : 0) : mine[id] || 0;
        v.bar.style.setProperty("--p", (shown / 5) * 100 + "%");
        v.txt.textContent = live ? (count ? avg.toFixed(1) + " (" + count + ")" : "New") : mine[id] ? mine[id] + "/5" : "";
      }
    });
    queueBoard();
  }

  let boardRender = null, boardQueued = false;
  function queueBoard() {
    if (!boardRender || boardQueued) return;
    boardQueued = true;
    requestAnimationFrame(() => { boardQueued = false; boardRender(); });
  }

  async function load() {
    if (!live) return;
    try {
      const r = await fetch(live + "/ratings.json", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const data = (await r.json()) || {};
      Object.keys(agg).forEach((k) => delete agg[k]);
      Object.keys(data).forEach((id) => {
        const votes = Object.values(data[id] || {}).filter((n) => Number.isInteger(n) && n >= 1 && n <= 5);
        agg[id] = { sum: votes.reduce((a, b) => a + b, 0), count: votes.length };
        // a vote already made from this browser (even after clearing local storage of the star)
        if (data[id] && data[id][voter]) mine[id] = data[id][voter];
      });
      lsSet(LS_MINE, mine);
      views.forEach((v) => refresh(v.id));
    } catch (e) { /* offline or blocked: keep what we have */ }
  }

  async function vote(id, n) {
    const old = mine[id] || 0;
    const next = old === n ? 0 : n;           // tapping your own star again removes your rating
    if (next) mine[id] = next; else delete mine[id];
    lsSet(LS_MINE, mine);
    if (live) {                                // update the shared totals right away
      const a = agg[id] || (agg[id] = { sum: 0, count: 0 });
      if (old) { a.sum -= old; a.count -= 1; }
      if (next) { a.sum += next; a.count += 1; }
    }
    refresh(id);
    if (!live) return;
    try {
      await fetch(live + "/ratings/" + id + "/" + voter + ".json", { method: next ? "PUT" : "DELETE", body: next ? String(next) : undefined });
    } catch (e) { /* saved locally; will show for others once online */ }
  }

  // Stable key per tool: built from its website link, so editing a heading or re-ordering cards never mixes up votes.
  const seen = {};
  function rateKey(block, i) {
    const a = block.querySelector("a[href^='http']");
    let k = "";
    try { const u = new URL(a.href); k = (u.hostname.replace(/^www\./, "") + u.pathname).toLowerCase(); } catch (e) { /* no link */ }
    k = k.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "tool-" + (i + 1);
    seen[k] = (seen[k] || 0) + 1;
    return seen[k] > 1 ? k + "-" + seen[k] : k;
  }

  function init() {
    $$(".tool-block").forEach((block, i) => {
      if (!block.id) block.id = "tool-" + (i + 1);
      const id = rateKey(block, i);
      block.dataset.rateKey = id;
      const row = make("div", "js-rate");

      // 1) Google Play rating (public app-store data)
      const gBox = make("div", "js-avg js-google");
      const g = googleFor(block);
      const gCap = make("span", "js-rate-cap");
      gCap.textContent = "Google Play";
      gBox.appendChild(gCap);
      if (g) {
        const gNum = make("span", "js-avg-num");
        gNum.textContent = g.rating.toFixed(1);
        const gStars = make("span", "js-avg-stars");
        gStars.textContent = "★★★★★";
        gStars.style.setProperty("--p", (g.rating / 5) * 100 + "%");
        gStars.setAttribute("role", "img");
        gStars.setAttribute("aria-label", "Google Play rating " + g.rating.toFixed(1) + " out of 5");
        const gCnt = make("span", "js-avg-count");
        gCnt.textContent = "(" + g.count + " ratings · " + g.app + ")";
        gBox.title = "Public Google Play rating of the " + g.app + " app, read " + GOOGLE_AS_OF + ". Not a live feed.";
        gBox.append(gNum, gStars, gCnt);
      } else {
        const none = make("span", "js-avg-count");
        none.textContent = "no app listed";
        gBox.appendChild(none);
      }

      // 2) visitors' summary from this site: 4.6 ★★★★☆ (23 ratings)
      const avgBox = make("div", "js-avg");
      const vCap = make("span", "js-rate-cap");
      vCap.textContent = "Visitors";
      avgBox.appendChild(vCap);
      const num = make("span", "js-avg-num");
      const bar = make("span", "js-avg-stars");
      bar.setAttribute("role", "img");
      bar.textContent = "★★★★★";
      const cnt = make("span", "js-avg-count");
      avgBox.append(num, bar, cnt);

      // the visitor's own rating
      const mineBox = make("div", "js-mine");
      const cap = make("span", "js-rate-cap");
      cap.textContent = "Your rating";
      const group = make("div", "js-stars");
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-label", "Rate this AI from 1 to 5 stars");
      const label = make("span", "js-rate-label");
      label.setAttribute("aria-live", "polite");
      for (let k = 1; k <= 5; k++) {
        const b = make("button", "js-star");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.setAttribute("aria-label", k + " star" + (k > 1 ? "s" : "") + " – " + WORDS[k]);
        b.innerHTML = STAR;
        b.addEventListener("mouseenter", () => paint(group, k));
        b.addEventListener("focus", () => paint(group, k));
        b.addEventListener("click", () => vote(id, k));
        group.appendChild(b);
      }
      group.addEventListener("mouseleave", () => paint(group, mine[id] || 0));
      group.addEventListener("focusout", () => paint(group, mine[id] || 0));
      mineBox.append(cap, group, label);

      row.append(gBox, avgBox, mineBox);
      block.appendChild(row);

      // rating badge at the front of every card
      const badge = make("a", "js-card-badge");
      badge.href = "#" + block.id;
      badge.addEventListener("click", (e) => { e.preventDefault(); row.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }); });
      block.classList.add("has-badge");
      block.appendChild(badge);
      views.push({ id, kind: "badge", badge, g, block });
      views.push({ id, kind: "avg", el: avgBox, num, bar, cnt }, { id, kind: "mine", el: group, label });
      refresh(id);
    });

    // rating column in the "best for" table
    const table = $(".js-pick-table");
    if (table) {
      const hr = $("thead tr", table);
      if (hr) { const th = make("th"); th.scope = "col"; th.textContent = "Google Play"; hr.appendChild(th); const th2 = make("th"); th2.scope = "col"; th2.textContent = "Visitors"; hr.appendChild(th2); }
      $$("tbody tr", table).forEach((tr) => {
        const a = $("td:nth-child(2) a", tr);
        const c = make("td");
        c.dataset.label = "Visitors";
        const gc = make("td");
        gc.dataset.label = "Google Play";
        if (a) {
          const target = document.getElementById(a.getAttribute("href").slice(1));
          const id = target && target.dataset.rateKey;
          const gg = target && googleFor(target);
          if (gg) {
            const gb = make("span", "js-avg-stars is-small");
            gb.textContent = "★★★★★";
            gb.style.setProperty("--p", (gg.rating / 5) * 100 + "%");
            gb.setAttribute("aria-hidden", "true");
            const gt = make("span", "js-avg-count");
            gt.textContent = gg.rating.toFixed(1) + " (" + gg.count + ")";
            gc.title = gg.app + " on Google Play, read " + GOOGLE_AS_OF;
            gc.append(gb, gt);
          } else { gc.textContent = "–"; }
          if (!id) { tr.append(gc, c); return; }
          const bar = make("span", "js-avg-stars is-small");
          bar.textContent = "★★★★★";
          bar.setAttribute("aria-hidden", "true");
          const txt = make("span", "js-avg-count");
          c.append(bar, txt);
          views.push({ id, kind: "cell", bar, txt });
          refresh(id);
        }
        tr.append(gc, c);
      });
    }

    /* ---- leaderboard: best to lowest rated ---- */
    const pickBox = $(".js-pick");
    const anchorEl = pickBox || $("#noResults") || $(".search-wrap");
    if (anchorEl) {
      const nice = (window.AIHub && window.AIHub.niceName) || ((t) => t);
      const items = views.filter((v) => v.kind === "badge").map((v) => ({
        id: v.id, block: v.block, g: v.g,
        name: nice(headOf(v.block))
      }));
      let mode = "google";
      const sec = make("section", "js-board");
      sec.id = "ratings-board";
      sec.setAttribute("aria-labelledby", "ratings-board-title");
      const t = make("h2", "js-board-title");
      t.id = "ratings-board-title";
      t.textContent = "Top rated AI tools";
      const sub = make("p", "js-pick-sub");
      sub.textContent = "Ranked from highest to lowest rating, so you can see at a glance which AI people rate best.";
      const chips = make("div", "js-pick-chips");
      const mkChip = (label, m) => {
        const b = make("button", "js-pick-chip");
        b.type = "button";
        b.textContent = label;
        b.dataset.mode = m;
        b.setAttribute("aria-pressed", String(m === mode));
        b.addEventListener("click", () => { mode = m; $$(".js-pick-chip", chips).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mode === mode))); boardRender(); });
        chips.appendChild(b);
        return b;
      };
      mkChip("Google Play rating", "google");
      const vChip = mkChip("Visitor rating", "visitors");
      const list = make("ol", "js-board-list");
      const none = make("p", "js-board-none");
      const foot = make("p", "js-pick-note");
      foot.textContent = "Google Play = star rating of the tool's Android app (read " + GOOGLE_AS_OF + "), which reflects the app experience, not every feature of the AI. Visitor rating = votes on this site.";
      sec.append(t, sub, chips, list, none, foot);
      anchorEl.before(sec);

      boardRender = function () {
        const rows = items.map((it) => {
          const s = summary(it.id);
          return { it, g: it.g ? it.g.rating : 0, gc: it.g ? it.g.count : "", v: s.count ? s.avg : 0, vc: s.count };
        });
        vChip.hidden = !live;
        if (!live && mode === "visitors") { mode = "google"; $$(".js-pick-chip", chips).forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mode === mode))); }
        const val = (r) => (mode === "google" ? r.g : r.v);
        const rated = rows.filter((r) => val(r) > 0).sort((a, b) => val(b) - val(a) || (mode === "visitors" ? b.vc - a.vc : 0));
        const unrated = rows.filter((r) => !(val(r) > 0));
        list.textContent = "";
        rated.forEach((r, i) => {
          const li = make("li", "js-board-row");
          const rank = make("span", "js-board-rank");
          rank.textContent = "#" + (i + 1);
          const a = make("a", "js-pick-link");
          a.href = "#" + r.it.block.id;
          a.textContent = r.it.name;
          a.addEventListener("click", (e) => {
            e.preventDefault();
            r.it.block.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
            r.it.block.classList.remove("js-solar-flash"); void r.it.block.offsetWidth; r.it.block.classList.add("js-solar-flash");
            setTimeout(() => r.it.block.classList.remove("js-solar-flash"), 2000);
          });
          const bar = make("span", "js-board-bar");
          const fill = make("i");
          fill.style.width = (val(r) / 5) * 100 + "%";
          bar.appendChild(fill);
          const num = make("span", "js-board-val");
          num.textContent = "★ " + val(r).toFixed(1);
          const cnt = make("span", "js-avg-count");
          cnt.textContent = mode === "google" ? r.gc + " ratings" : r.vc + (r.vc === 1 ? " rating" : " ratings");
          const tag = make("span", "js-board-tag");
          if (rated.length >= 3 && i === 0) { tag.textContent = "Top rated"; tag.classList.add("is-top"); }
          else if (rated.length >= 3 && i === rated.length - 1) { tag.textContent = "Lowest rated"; tag.classList.add("is-low"); }
          li.append(rank, a, bar, num, cnt, tag);
          list.appendChild(li);
        });
        none.textContent = unrated.length ? "Not rated yet (" + unrated.length + "): " + unrated.map((r) => r.it.name).join(", ") + ". Be the first to rate them below." : "";
        none.hidden = !unrated.length;
      };
      boardRender();
    }
    const wrapEl = $(".js-pick-wrap");
    if (wrapEl) {
      const note = make("p", "js-pick-note");
      note.textContent = "Google Play = public star rating of the tool's Android app (read " + GOOGLE_AS_OF + ", not live; “–” means no app). Visitors = ratings left on this site.";
      wrapEl.after(note);
    }
    load();
    if (live) setInterval(load, 90000);        // pick up other visitors' ratings
  }
  document.addEventListener("DOMContentLoaded", init);
})();


