/* =========================================================
   CELESTRA — page interactions & motion
   ========================================================= */
(function () {
  "use strict";
  const D = window.CELESTRA, C = D.config;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const money = (n) => C.currency + Math.round(n).toLocaleString("en-IN");
  const designById = (id) => D.designs.find((d) => d.id === id);
  const materialById = (id) => D.materials.find((m) => m.id === id);

  /* Shared app bus so visualizer / 3D studio can talk to each other */
  const App = (window.App = window.App || {});
  App.money = money;
  App.designById = designById;
  App.toast = function (msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-shown");
    clearTimeout(App._tt);
    App._tt = setTimeout(() => t.classList.remove("is-shown"), 2800);
  };
  // Sends an enquiry by WhatsApp, else e-mail; until contact details are
  // configured in data.js the enquiry text is copied for the visitor instead.
  App.whatsapp = function (text) {
    if (C.whatsapp) { window.open(`https://wa.me/${C.whatsapp}?text=${encodeURIComponent(text)}`, "_blank", "noopener"); return; }
    if (C.email) { window.location.href = `mailto:${C.email}?subject=${encodeURIComponent("Enquiry from website")}&body=${encodeURIComponent(text)}`; return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    App.toast("Enquiry prepared — contact details will be available soon");
  };
  App.scrollTo = function (sel) {
    const el = $(sel);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 60, behavior: reduced ? "auto" : "smooth" });
  };

  /* ---------- config into page (only details that are filled in) ---------- */
  $("#year").textContent = new Date().getFullYear();
  const contactItems = [
    C.phone && `<li><svg><use href="#i-phone"/></svg><a href="tel:${C.phone.replace(/\s/g, "")}">${C.phone}</a></li>`,
    C.email && `<li><svg><use href="#i-mail"/></svg><a href="mailto:${C.email}">${C.email}</a></li>`,
    C.address && `<li><svg><use href="#i-pin"/></svg><span>${C.address}</span></li>`,
    C.hours && `<li><svg><use href="#i-clock"/></svg><span>${C.hours}</span></li>`,
  ].filter(Boolean);
  $("#contactList").innerHTML = contactItems.join("");
  if (!contactItems.length) $("#contactList").remove();
  const waFloat = $("#waFloat");
  if (C.whatsapp) waFloat.href = `https://wa.me/${C.whatsapp}?text=${encodeURIComponent("Hi, I'd like to know more about false ceiling / plastering work.")}`;
  else waFloat.remove();
  if (!C.email) $("#fEmail").remove();
  if (!C.whatsapp) $("#contactForm button[type=submit]").innerHTML = '<svg><use href="#i-arrow"/></svg>Send enquiry';

  /* ---------- colour wheel (custom colours) ---------- */
  const hex2 = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
  function hsvToHex(h, sat, v) {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)); };
    return "#" + hex2(f(5) * 255) + hex2(f(3) * 255) + hex2(f(1) * 255);
  }
  function hexToHsv(hex) {
    const [r, g, b] = Ceil.color.hexToRgb(hex).map((x) => x / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
  }
  const CW = (() => {
    const el = document.createElement("div");
    el.className = "cwheel";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Colour wheel");
    el.innerHTML = `
      <div class="cwheel__head"><strong>Pick any colour</strong><button class="icon-btn cwheel__x" aria-label="Close"><svg><use href="#i-x"/></svg></button></div>
      <div class="cwheel__disc"><canvas width="240" height="240"></canvas><span class="cwheel__knob"></span></div>
      <label class="range"><span>Brightness</span><input type="range" class="cwheel__v" min="5" max="100" value="100" /></label>
      <div class="cwheel__row"><span class="cwheel__preview"></span><input class="cwheel__hex" maxlength="7" spellcheck="false" aria-label="Hex colour code" /><button class="btn btn--gold btn--sm cwheel__done">Done</button></div>`;
    document.body.appendChild(el);
    const cv = $("canvas", el), cx = cv.getContext("2d"), knob = $(".cwheel__knob", el);
    const vIn = $(".cwheel__v", el), hexIn = $(".cwheel__hex", el), prev = $(".cwheel__preview", el);
    let h = 0, sat = 0, v = 1, cb = null, raf = 0, drawnV = -1;
    function drawWheel() {
      if (drawnV === v) return; drawnV = v;
      const N = 240, R = N / 2, img = cx.createImageData(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x - R + 0.5, dy = y - R + 0.5, r = Math.hypot(dx, dy), i = (y * N + x) * 4;
        if (r > R) continue;
        const [rr, gg, bb] = Ceil.color.hexToRgb(hsvToHex((Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, r / R, v));
        img.data[i] = rr; img.data[i + 1] = gg; img.data[i + 2] = bb; img.data[i + 3] = r > R - 1 ? 120 : 255;
      }
      cx.putImageData(img, 0, 0);
    }
    function update(emit) {
      const hex = hsvToHex(h, sat, v);
      const a = (h * Math.PI) / 180;
      knob.style.left = 50 + Math.cos(a) * sat * 50 + "%";
      knob.style.top = 50 + Math.sin(a) * sat * 50 + "%";
      knob.style.background = hex; prev.style.background = hex;
      if (document.activeElement !== hexIn) hexIn.value = hex.toUpperCase();
      vIn.style.setProperty("--p", ((v * 100 - 5) / 95) * 100 + "%");
      drawWheel();
      if (emit && cb) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => cb(hex)); }
    }
    function pick(e) {
      const r = cv.getBoundingClientRect();
      const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      sat = Math.min(1, Math.hypot(dx, dy) / (r.width / 2));
      update(true);
    }
    const disc = $(".cwheel__disc", el);
    disc.addEventListener("pointerdown", (e) => {
      e.preventDefault(); disc.setPointerCapture(e.pointerId); pick(e);
      const mv = (ev) => pick(ev), up = () => { disc.removeEventListener("pointermove", mv); disc.removeEventListener("pointerup", up); };
      disc.addEventListener("pointermove", mv); disc.addEventListener("pointerup", up);
    });
    vIn.addEventListener("input", () => { v = vIn.value / 100; update(true); });
    hexIn.addEventListener("input", () => {
      const t = hexIn.value.trim(); const hx = t.startsWith("#") ? t : "#" + t;
      if (/^#[0-9a-f]{6}$/i.test(hx)) { [h, sat, v] = hexToHsv(hx); vIn.value = Math.max(5, Math.round(v * 100)); update(true); }
    });
    function close() { el.classList.remove("is-open"); cb = null; }
    $(".cwheel__done", el).addEventListener("click", close);
    $(".cwheel__x", el).addEventListener("click", close);
    document.addEventListener("pointerdown", (e) => { if (el.classList.contains("is-open") && !el.contains(e.target) && !e.target.closest(".swatch--wheel")) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    return {
      open(anchor, hex, onChange) {
        [h, sat, v] = hexToHsv(hex || "#f3efe6");
        vIn.value = Math.max(5, Math.round(v * 100));
        cb = null; update(false); cb = onChange;
        el.classList.add("is-open");
        if (innerWidth > 720) {
          const r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
          let left = Math.min(innerWidth - w - 12, Math.max(12, r.left + r.width / 2 - w / 2));
          let top = r.bottom + 12; if (top + hh > innerHeight - 12) top = Math.max(12, r.top - hh - 12);
          el.style.left = left + "px"; el.style.top = top + "px";
        } else { el.style.left = ""; el.style.top = ""; }
      },
    };
  })();

  /* ---------- swatch builder (shared) ---------- */
  App.buildSwatches = function (el, list, current, onPick, nameEl) {
    el.innerHTML = "";
    list.forEach((c) => {
      const b = document.createElement("button");
      b.className = "swatch" + (c.hex.toLowerCase() === (current || "").toLowerCase() ? " is-active" : "");
      b.style.background = c.hex;
      b.style.setProperty("--c", c.hex);
      b.title = c.name;
      b.setAttribute("aria-label", c.name);
      b.dataset.hex = c.hex;
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        $$(".swatch", el).forEach((s) => s.classList.remove("is-active"));
        b.classList.add("is-active");
        if (nameEl) nameEl.textContent = c.name;
        onPick(c.hex);
      });
      el.appendChild(b);
    });
    // the colour wheel: any shade the customer wants
    const wb = document.createElement("button");
    wb.className = "swatch swatch--wheel";
    wb.title = "Choose any colour";
    wb.setAttribute("aria-label", "Choose any colour from the colour wheel");
    wb.addEventListener("click", (e) => {
      e.stopPropagation();
      CW.open(wb, el.dataset.current || current, (hex) => {
        $$(".swatch", el).forEach((s) => s.classList.remove("is-active"));
        wb.classList.add("is-active"); wb.style.setProperty("--custom", hex);
        el.dataset.current = hex;
        if (nameEl) nameEl.textContent = "Custom " + hex.toUpperCase();
        onPick(hex);
      });
    });
    el.appendChild(wb);
    el.dataset.current = current || "";
    $$(".swatch:not(.swatch--wheel)", el).forEach((b) => b.addEventListener("click", () => (el.dataset.current = b.dataset.hex)));
    App.setActiveSwatch(el, current || "", nameEl, list);
  };
  App.setActiveSwatch = function (el, hex, nameEl, list) {
    if (!hex) return;
    let found = false;
    $$(".swatch:not(.swatch--wheel)", el).forEach((s) => { const on = s.dataset.hex.toLowerCase() === hex.toLowerCase(); s.classList.toggle("is-active", on); found = found || on; });
    const wb = $(".swatch--wheel", el);
    if (wb) { wb.classList.toggle("is-active", !found); if (!found) wb.style.setProperty("--custom", hex); }
    el.dataset.current = hex;
    if (nameEl && list) { const f = list.find((c) => c.hex.toLowerCase() === hex.toLowerCase()); nameEl.textContent = f ? f.name : "Custom " + hex.toUpperCase(); }
  };
  // A design's own colour, prepended to a palette when it isn't in it
  App.withOriginal = (list, hex) =>
    list.some((c) => c.hex.toLowerCase() === hex.toLowerCase()) ? list : [{ name: "Original", hex }].concat(list);

  /* ---------- room preview renderer (shared) ----------
     Uses real 3D renders from the studio (js/studio3d.js) once it is ready.
     Until then requests wait; if 3D can't load, a 2D drawing is used. */
  const pending = new Map();
  function draw2D(canvas, design, night) {
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const G = Ceil.renderRoom(ctx, W, H, { night: !!night });
    Ceil.composeCeiling(ctx, G.ceiling, design, { night: !!night, glow: night ? 1 : 0.8, grid: 14, texW: 800, texH: 600 });
  }
  App.renderRoomPreview = function (canvas, design, night, done, room) {
    if (App.snap) return App.snap(canvas, design, night ? "night" : "day", done, room);
    if (App.studioFailed) { draw2D(canvas, design, night); if (done) done(); return; }
    pending.set(canvas, [design, night, done, room]);
  };
  App.onStudioReady = function () {
    pending.forEach((args, canvas) => App.snap(canvas, args[0], args[1] ? "night" : "day", args[2], args[3]));
    pending.clear();
    if (App.viz && App.viz.onStudioReady) App.viz.onStudioReady();
  };
  App.onStudioFailed = function () {
    App.studioFailed = true;
    pending.forEach((args, canvas) => { draw2D(canvas, args[0], args[1]); if (args[2]) args[2](); });
    pending.clear();
  };

  /* =========================================================
     LOADER
     ========================================================= */
  $$(".loader__word span").forEach((s, i) => s.style.setProperty("--i", i));
  const bar = $(".loader__bar i");
  let loadP = 0;
  const loadTick = setInterval(() => { loadP = Math.min(0.9, loadP + Math.random() * 0.18); bar.style.transform = `scaleX(${loadP})`; }, 160);
  function finishLoad() {
    if (finishLoad.done) return; finishLoad.done = true;
    performance.mark("loader-finish");
    clearInterval(loadTick);
    bar.style.transform = "scaleX(1)";
    setTimeout(() => {
      $("#loader").classList.add("is-done");
      document.body.classList.remove("is-loading");
      setTimeout(startReveals, 250);
    }, reduced ? 0 : 450);
  }
  window.addEventListener("load", () => setTimeout(finishLoad, reduced ? 0 : 700));
  setTimeout(() => { if (document.body.classList.contains("is-loading")) finishLoad(); }, 2600);

  /* =========================================================
     SPLIT TEXT + REVEAL
     ========================================================= */
  function splitWords(el) {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.textContent = part; inner.style.setProperty("--i", i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  }
  $$(".split").forEach(splitWords);
  $$(".reveal[data-delay]").forEach((el) => el.style.setProperty("--d", el.dataset.delay + "ms"));

  function startReveals() {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal, .split").forEach((el) => io.observe(el));
  }

  /* =========================================================
     HEADER, PROGRESS, NAV
     ========================================================= */
  const header = $("#header"), prog = $(".scroll-progress i"), wa = $("#waFloat");
  let lastY = 0;
  function onScroll() {
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 30);
    header.classList.toggle("is-hidden", y > 400 && y > lastY && !$("#mobileMenu").classList.contains("is-open"));
    lastY = y;
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (wa) wa.classList.toggle("is-shown", y > innerHeight * 0.6);
    const g = $(".hero__grid");
    if (g && y < innerHeight * 1.2) g.style.setProperty("--gy", y * 0.25 + "px");
    // steps line
    const steps = $("#steps"), line = $("#stepsLine");
    if (steps && line) {
      const r = steps.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.4)));
      line.style.transform = `scaleX(${p})`;
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const sections = $$("main section[id]");
  const navLinks = $$(".nav a");
  const sio = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) navLinks.forEach((a) => a.classList.toggle("is-current", a.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => sio.observe(s));

  const burger = $("#burger"), menu = $("#mobileMenu");
  function toggleMenu(open) {
    const o = open == null ? !menu.classList.contains("is-open") : open;
    menu.classList.toggle("is-open", o);
    burger.classList.toggle("is-open", o);
    burger.setAttribute("aria-expanded", o);
    menu.setAttribute("aria-hidden", !o);
    document.body.classList.toggle("no-scroll", o);
  }
  burger.addEventListener("click", () => toggleMenu());
  $$("#mobileMenu a").forEach((a) => a.addEventListener("click", () => toggleMenu(false)));

  /* =========================================================
     CURSOR, MAGNETIC, TILT
     ========================================================= */
  if (fine && !reduced) {
    const cur = $(".cursor"), dot = $(".cursor__dot"), ring = $(".cursor__ring"), label = $(".cursor__label");
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px)`; }, { passive: true });
    (function loop() {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.transform = `translate(${rx}px,${ry}px)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest("a, button, label, .swatch, [data-cursor], input[type=range], .handle, select");
      cur.classList.toggle("is-hover", !!t);
      const lab = e.target.closest("[data-cursor]");
      cur.classList.toggle("has-label", !!lab);
      label.textContent = lab ? lab.dataset.cursor : "";
      cur.classList.toggle("is-hidden", !!e.target.closest("#studioView, #vizWrap"));
    });
    document.addEventListener("pointerleave", () => cur.classList.add("is-hidden"));

    $$(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }
  function tilt(el, max = 8) {
    if (!fine || reduced) return;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.transform = `perspective(1000px) rotateY(${(px - 0.5) * max}deg) rotateX(${(0.5 - py) * max}deg)`;
      el.style.setProperty("--mx", px * 100 + "%"); el.style.setProperty("--my", py * 100 + "%");
    });
    el.addEventListener("pointerleave", () => (el.style.transform = ""));
  }
  $$(".tilt").forEach((el) => tilt(el, 10));

  /* =========================================================
     HERO — cycling ceiling showcase
     ========================================================= */
  const heroCanvas = $("#heroCanvas");
  const heroOrder = ["aurora-cove", "halo-orbit", "hearth-cove", "nordic-slat", "spa-cove", "regal-tier", "ocean-wave", "royal-cross", "heritage-coffer", "midnight-cove"];
  let heroIdx = 0, heroNight = true, heroTimer = null;
  const heroBuf = document.createElement("canvas");
  heroBuf.width = heroCanvas.width; heroBuf.height = heroCanvas.height;
  function heroShow(idx, instant) {
    const d = designById(heroOrder[idx]);
    App.renderRoomPreview(heroBuf, d, heroNight, () => heroReveal(d, instant));
  }
  function heroReveal(d, instant) {
    const ctx = heroCanvas.getContext("2d");
    $("#heroName").textContent = d.name;
    $("#heroPrice").textContent = `${money(d.rate)} / sq.ft`;
    if (instant || reduced) { ctx.drawImage(heroBuf, 0, 0); return; }
    // ceiling-sweep transition: new image wipes in from the top
    const t0 = performance.now(), dur = 1100, H = heroCanvas.height, W = heroCanvas.width;
    const prev = document.createElement("canvas"); prev.width = W; prev.height = H;
    prev.getContext("2d").drawImage(heroCanvas, 0, 0);
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      ctx.drawImage(prev, 0, 0);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H * k); ctx.clip();
      ctx.drawImage(heroBuf, 0, 0);
      ctx.restore();
      if (p < 1) {
        const g = ctx.createLinearGradient(0, H * k - 40, 0, H * k + 2);
        g.addColorStop(0, "rgba(226,200,143,0)"); g.addColorStop(1, "rgba(226,200,143,0.85)");
        ctx.fillStyle = g; ctx.fillRect(0, H * k - 40, W, 42);
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }
  function heroCycle() {
    clearInterval(heroTimer);
    heroTimer = setInterval(() => { heroIdx = (heroIdx + 1) % heroOrder.length; heroShow(heroIdx); }, 3600);
  }
  heroShow(0, true); heroCycle();
  $$("[data-hero-mode]").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    $$("[data-hero-mode]").forEach((x) => x.classList.toggle("is-active", x === b));
    heroNight = b.dataset.heroMode === "night";
    heroShow(heroIdx); heroCycle();
  }));
  $(".stage-card").addEventListener("click", () => openModal(heroOrder[heroIdx]));

  /* =========================================================
     COLLECTION GALLERY
     ========================================================= */
  const gallery = $("#gallery");
  const cardState = {};
  let activeFilter = "all";
  // the room a card is shown in: the chosen filter, or the design's main room
  const roomFor = (d) => (activeFilter !== "all" && d.rooms.includes(activeFilter) ? activeFilter : d.rooms[0]);
  const roomName = (id) => (D.roomTypes.find((r) => r.id === id) || {}).name || "";
  D.designs.forEach((d, i) => {
    cardState[d.id] = { base: d.base, accent: d.accent, led: d.led, night: false };
    const mat = materialById(d.material);
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.rooms = d.rooms.join(" ");
    card.innerHTML = `
      <div class="card__media" data-cursor="View">
        <canvas width="640" height="480" aria-label="${d.name} ceiling preview"></canvas>
        <span class="card__tag">${d.style}</span>
        <span class="card__price">${money(d.rate)}<small>/sq.ft</small></span>
        <span class="card__night" title="Hover to see it at night"><svg><use href="#i-moon"/></svg></span>
        <div class="card__quick">
          <button class="btn btn--gold btn--sm" data-act="try"><svg><use href="#i-camera"/></svg>Try on room</button>
          <button class="btn btn--ghost btn--sm" data-act="3d"><svg><use href="#i-cube"/></svg>3D</button>
        </div>
      </div>
      <div class="card__body">
        <div class="card__title"><h3>${d.name}</h3><span>${mat ? mat.name : ""}</span></div>
        <p class="card__room"></p>
        <div class="swatches"></div>
      </div>`;
    gallery.appendChild(card);
    const cv = $("canvas", card);
    const draw = () => {
      card._drawn = true;
      $(".card__room", card).textContent = "Shown in: " + roomName(roomFor(d));
      App.renderRoomPreview(cv, Object.assign({}, d, cardState[d.id]), cardState[d.id].night, null, roomFor(d));
    };
    card._draw = draw;
    // lazy render
    const lio = new IntersectionObserver((en) => { if (en[0].isIntersecting) { lio.disconnect(); setTimeout(draw, i * 40); } }, { rootMargin: "300px" });
    lio.observe(card);
    const sw = $(".swatches", card);
    const quick = D.baseColors.slice(0, 6);
    if (!quick.some((c) => c.hex === d.base)) quick.unshift({ name: "Original", hex: d.base });
    App.buildSwatches(sw, quick.slice(0, 7), d.base, (hex) => { cardState[d.id].base = hex; draw(); });
    // night on hover (desktop)
    if (fine) {
      const media = $(".card__media", card);
      media.addEventListener("pointerenter", () => { cardState[d.id].night = true; draw(); });
      media.addEventListener("pointerleave", () => { cardState[d.id].night = false; draw(); });
    }
    card.addEventListener("click", (e) => {
      const act = e.target.closest("[data-act]");
      if (act) {
        e.stopPropagation();
        const opts = Object.assign({}, cardState[d.id]);
        if (act.dataset.act === "try") { App.viz && App.viz.setDesign(d.id, opts); App.scrollTo("#visualizer"); }
        else { App.studio && App.studio.setDesign(d.id, opts, roomFor(d)); App.scrollTo("#studio"); }
        return;
      }
      if (e.target.closest(".card__media")) openModal(d.id, roomFor(d));
    });
    tilt(card, 5);
  });

  $$(".filters .chip").forEach((chip) => chip.addEventListener("click", () => {
    $$(".filters .chip").forEach((c) => c.classList.toggle("is-active", c === chip));
    const f = chip.dataset.filter;
    activeFilter = f;
    let k = 0;
    $$(".card", gallery).forEach((card) => {
      const show = f === "all" || card.dataset.rooms.split(" ").includes(f);
      card.classList.toggle("is-hidden", !show);
      if (show && card._drawn) card._draw();
      card.classList.remove("is-entering");
      if (show) { void card.offsetWidth; card.style.setProperty("--d", k++ * 60 + "ms"); card.classList.add("is-entering"); }
    });
  }));

  /* =========================================================
     DESIGN MODAL
     ========================================================= */
  const modal = $("#modal"), mCanvas = $("#mCanvas");
  let mDesign = null, mState = null, mRoom = null;
  const mMedia = $("#mMedia");
  function drawModal() {
    if (App.studio) {
      App.studio.setDesign(mDesign.id, mState, mRoom);
      App.studio.setMode(mState.night ? "night" : "day");
    } else App.renderRoomPreview(mCanvas, Object.assign({}, mDesign, mState), mState.night, null, mRoom);
  }
  function openModal(id, room) {
    mDesign = designById(id);
    mRoom = room && mDesign.rooms.includes(room) ? room : mDesign.rooms[0];
    mState = Object.assign({ night: false }, cardState[id] || { base: mDesign.base, accent: mDesign.accent, led: mDesign.led });
    mState.night = false;
    const mat = materialById(mDesign.material);
    $("#mTitle").textContent = mDesign.name;
    $("#mMeta").textContent = `${mDesign.style} · ${mat ? mat.name : ""} · ${roomName(mRoom)}`;
    $("#mDesc").textContent = mDesign.desc;
    $("#mPrice").textContent = money(mDesign.rate);
    App.buildSwatches($("#mBase"), App.withOriginal(D.baseColors, mDesign.base), mState.base, (h) => { mState.base = h; drawModal(); });
    App.buildSwatches($("#mAccent"), App.withOriginal(D.accentColors, mDesign.accent), mState.accent, (h) => { mState.accent = h; drawModal(); });
    App.buildSwatches($("#mLed"), App.withOriginal(D.ledColors, mDesign.led), mState.led, (h) => { mState.led = h; drawModal(); });
    $$("[data-m-mode]").forEach((b) => b.classList.toggle("is-active", b.dataset.mMode === "day"));
    if (App.studio) { mMedia.classList.add("is-3d"); App.studio.mount(mMedia); }
    drawModal();
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    setTimeout(() => $(".modal__close").focus(), 300);
  }
  App.openModal = openModal;
  function closeModal() {
    if (!modal.classList.contains("is-open")) return;
    if (App.studio && mMedia.classList.contains("is-3d")) { App.studio.unmount(); mMedia.classList.remove("is-3d"); }
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
  }
  $$("[data-close]", modal).forEach((b) => b.addEventListener("click", closeModal));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); toggleMenu(false); } });
  $$("[data-m-mode]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-m-mode]").forEach((x) => x.classList.toggle("is-active", x === b));
    mState.night = b.dataset.mMode === "night"; drawModal();
  }));
  $("#mTry").addEventListener("click", () => { closeModal(); App.viz && App.viz.setDesign(mDesign.id, mState); setTimeout(() => App.scrollTo("#visualizer"), 200); });
  $("#m3d").addEventListener("click", () => { closeModal(); setTimeout(() => App.scrollTo("#studio"), 200); });

  /* =========================================================
     SERVICES
     ========================================================= */
  const sg = $("#servicesGrid");
  D.services.forEach((s, i) => {
    const el = document.createElement("article");
    el.className = "service reveal";
    el.style.setProperty("--d", (i % 4) * 90 + "ms");
    el.innerHTML = `<svg class="service__arrow"><use href="#i-arrow"/></svg><svg><use href="#i-${s.icon}"/></svg><h3>${s.title}</h3><p>${s.text}</p>`;
    sg.appendChild(el);
  });

  /* =========================================================
     PRICING CALCULATOR
     ========================================================= */
  const rl = $("#rateList");
  D.materials.forEach((m) => {
    const li = document.createElement("li");
    li.innerHTML = `<div><b>${m.name}</b><small>${m.note}</small></div><span>${money(m.rate[0])} – ${money(m.rate[1])}</span>`;
    rl.appendChild(li);
  });
  rl.insertAdjacentHTML("beforeend", `<li><div><b>Wall plastering</b><small>Internal / external, per sq.ft of wall</small></div><span>${money(28)} – ${money(55)}</span></li>`);
  const cMat = $("#cMat");
  D.materials.forEach((m) => cMat.insertAdjacentHTML("beforeend", `<option value="${m.id}">${m.name} · ${money(m.rate[0])}–${money(m.rate[1])}</option>`));
  let complexity = 0;
  $$("#cComplex button").forEach((b) => b.addEventListener("click", () => {
    $$("#cComplex button").forEach((x) => x.classList.toggle("is-active", x === b));
    complexity = +b.dataset.k; calc();
  }));
  let lastTotal = 0;
  function animateNumber(el, from, to) {
    const t0 = performance.now(), dur = 700;
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 3);
      el.textContent = money(from + (to - from) * k);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  let calcSummary = "";
  function calc() {
    const L = Math.max(0, +$("#cLen").value || 0), Wd = Math.max(0, +$("#cWid").value || 0);
    const area = L * Wd;
    const m = materialById(cMat.value);
    const rate = m.rate[0] + (m.rate[1] - m.rate[0]) * complexity;
    const parts = [
      ["Ceiling", area * rate],
      ["Cove LED", (+$("#cCove").value || 0) * 165],
      ["Spotlights", (+$("#cSpots").value || 0) * 650],
      ["Painting", $("#cPaint").checked ? area * 18 : 0],
      ["Plastering", $("#cPlaster").checked ? 2 * (L + Wd) * 10 * 38 : 0],
    ];
    const total = parts.reduce((s, p) => s + p[1], 0);
    $("#cArea").textContent = `${Math.round(area).toLocaleString("en-IN")} sq.ft`;
    animateNumber($("#cTotal"), lastTotal, total);
    lastTotal = total;
    const bars = $("#cBars");
    bars.innerHTML = parts.filter((p) => p[1] > 0).map((p) => `<div class="bar"><span>${p[0]}</span><i><b style="transform:scaleX(${total ? p[1] / total : 0})"></b></i><em>${money(p[1])}</em></div>`).join("");
    calcSummary = `Room: ${L} × ${Wd} ft (${Math.round(area)} sq.ft)\nMaterial: ${m.name} (${["Simple", "Designer", "Signature"][complexity * 2]})\nCove LED: ${$("#cCove").value} rft · Spotlights: ${$("#cSpots").value}\nPainting: ${$("#cPaint").checked ? "Yes" : "No"} · Wall plastering: ${$("#cPlaster").checked ? "Yes" : "No"}\nWebsite estimate: ${money(total)}`;
  }
  ["#cLen", "#cWid", "#cCove", "#cSpots"].forEach((s) => $(s).addEventListener("input", calc));
  ["#cMat", "#cPaint", "#cPlaster"].forEach((s) => $(s).addEventListener("change", calc));
  calc();
  $("#cSend").addEventListener("click", () => App.whatsapp(`Hi Celestra! I used the calculator on your website.\n\n${calcSummary}\n\nI'd like to book a free site visit.`));

  /* =========================================================
     FAQ
     ========================================================= */
  const fl = $("#faqList");
  D.faqs.forEach((f, i) => {
    const el = document.createElement("div");
    el.className = "acc reveal" + (i === 0 ? " is-open" : "");
    el.style.setProperty("--d", i * 70 + "ms");
    el.innerHTML = `<button aria-expanded="${i === 0}"><span>${f.q}</span><svg><use href="#i-plus"/></svg></button><div class="acc__body"><div><p>${f.a}</p></div></div>`;
    $("button", el).addEventListener("click", () => {
      const open = !el.classList.contains("is-open");
      $$(".acc", fl).forEach((a) => { a.classList.remove("is-open"); $("button", a).setAttribute("aria-expanded", "false"); });
      el.classList.toggle("is-open", open);
      $("button", el).setAttribute("aria-expanded", open);
    });
    fl.appendChild(el);
  });

  /* =========================================================
     CONTACT
     ========================================================= */
  $$("#fInterest .chip").forEach((c) => c.addEventListener("click", () => c.classList.toggle("is-active")));
  function formText() {
    const name = $("#fName").value.trim(), phone = $("#fPhone").value.trim();
    let ok = true;
    [["#fName", name.length > 1], ["#fPhone", /\d{7,}/.test(phone.replace(/\D/g, ""))]].forEach(([s, v]) => {
      $(s).closest(".field").classList.toggle("is-invalid", !v); if (!v) ok = false;
    });
    if (!ok) { App.toast("Please add your name and a valid phone number"); return null; }
    const interest = $$("#fInterest .chip.is-active").map((c) => c.textContent).join(", ") || "General enquiry";
    return `Hi Celestra! I'd like to book a free site visit.\n\nName: ${name}\nPhone: ${phone}\nArea: ${$("#fArea").value.trim() || "-"}\nInterested in: ${interest}\n${$("#fMsg").value.trim() ? "\nDetails: " + $("#fMsg").value.trim() : ""}`;
  }
  $("#contactForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const t = formText(); if (!t) return;
    App.whatsapp(t); if (C.whatsapp) App.toast("Opening WhatsApp — thank you!");
  });
  if ($("#fEmail")) $("#fEmail").addEventListener("click", () => {
    const t = formText(); if (!t) return;
    window.location.href = `mailto:${C.email}?subject=${encodeURIComponent("Site visit request — " + $("#fName").value.trim())}&body=${encodeURIComponent(t)}`;
  });

  /* =========================================================
     FOOTER LETTERS & range fill
     ========================================================= */
  const big = $(".footer__big");
  big.innerHTML = big.textContent.split("").map((ch) => `<span>${ch}</span>`).join("");
  function rangeFill(r) { const p = ((r.value - r.min) / (r.max - r.min)) * 100; r.style.setProperty("--p", p + "%"); }
  App.rangeFill = rangeFill;
  $$('input[type="range"]').forEach((r) => { rangeFill(r); r.addEventListener("input", () => rangeFill(r)); });

  // 3D studio needs the Three.js CDN; explain if it never loads
  setTimeout(() => {
    if (!App.studio) {
      const l = $("#studioLoading");
      if (l) l.innerHTML = "<span></span>The 3D studio needs an internet connection.";
      App.onStudioFailed();
    }
  }, 12000);

  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length > 1 && $(id)) { e.preventDefault(); App.scrollTo(id); }
    else if (id === "#top") { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }
  }));
})();
