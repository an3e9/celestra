/* =========================================================
   CELESTRA — Ceiling Lens: apply a ceiling to your own photo
   ========================================================= */
(function () {
  "use strict";
  const D = window.CELESTRA, App = window.App;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const wrap = $("#vizWrap"), canvas = $("#vizCanvas"), ctx = canvas.getContext("2d");
  const handlesEl = $("#vizHandles"), hint = $("#vizHint");

  const S = {
    src: null,          // canvas holding the photo (already scaled)
    quad: null,         // [[x,y] x4] in canvas px: tl, tr, br, bl
    defaultQuad: null,
    design: null,
    opts: { pattern: "tray", base: "#f3efe6", accent: "#c8a96a", led: "#ffc874", scale: 1, rotate: false },
    night: false, glow: 0.9, opacity: 0.96, split: 100, dragging: false,
  };

  /* ---------- source images ---------- */
  function setSource(srcCanvas, quad) {
    S.src = srcCanvas;
    canvas.width = srcCanvas.width;
    canvas.height = srcCanvas.height;
    S.defaultQuad = quad.map((p) => p.slice());
    S.quad = quad.map((p) => p.slice());
    hint.classList.remove("is-gone");
    buildHandles();
    render();
  }

  function loadSample() {
    S.isSample = true;
    // Prefer a real 3D render of the empty room; fall back to the 2D drawing
    if (App.studio && App.studio.sampleRoom) {
      const r = App.studio.sampleRoom(1400, 1050);
      if (r) { setSource(r.canvas, r.quad); return; }
    }
    const W = 1400, H = 1050;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const G = Ceil.renderRoom(c.getContext("2d"), W, H, { night: false });
    const q = G.ceiling.map((p) => p.slice());
    q[0] = [W * 0.035, H * 0.03]; q[1] = [W * 0.965, H * 0.03];
    setSource(c, q);
  }

  function loadFile(file) {
    if (!file || !file.type.startsWith("image/")) { App.toast("Please choose an image file"); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1600;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      c.getContext("2d").drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      S.isSample = false;
      // Sensible starting quad: the upper part of the photo, in mild perspective
      const portrait = H > W;
      const top = portrait ? 0.03 : 0.03, bot = portrait ? 0.34 : 0.4;
      setSource(c, [[W * 0.06, H * top], [W * 0.94, H * top], [W * 0.8, H * bot], [W * 0.2, H * bot]]);
      App.toast("Photo loaded — drag the gold corners onto your ceiling");
    };
    img.onerror = () => App.toast("Sorry, that image couldn't be opened");
    img.src = url;
  }
  $("#vizUpload").addEventListener("change", (e) => { loadFile(e.target.files[0]); e.target.value = ""; });
  $("#vizCamera").addEventListener("change", (e) => { loadFile(e.target.files[0]); e.target.value = ""; });
  $("#vizSample").addEventListener("click", () => { loadSample(); App.toast("Sample room loaded"); });

  // drag & drop
  ["dragover", "dragenter"].forEach((ev) => wrap.addEventListener(ev, (e) => { e.preventDefault(); wrap.style.outline = "2px dashed #c8a96a"; }));
  ["dragleave", "drop"].forEach((ev) => wrap.addEventListener(ev, () => (wrap.style.outline = "")));
  wrap.addEventListener("drop", (e) => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });

  /* ---------- render ---------- */
  let raf = 0;
  function render(final) {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => draw(ctx, final || !S.dragging ? 22 : 10));
  }
  function draw(c, grid) {
    if (!S.src) return;
    const W = canvas.width, H = canvas.height;
    c.clearRect(0, 0, W, H);
    c.drawImage(S.src, 0, 0);
    if (S.night) { c.fillStyle = "rgba(8,12,24,0.58)"; c.fillRect(0, 0, W, H); }
    const tW = 1024, tH = Math.round(1024 * 0.75);
    Ceil.composeCeiling(c, S.quad, S.opts, { night: S.night, glow: S.glow, opacity: S.opacity, grid, texW: tW, texH: tH });
    // soft shadow under the front edge to ground the ceiling
    if (S.split < 100) {
      const x = W * (1 - S.split / 100);
      c.save(); c.beginPath(); c.rect(0, 0, x, H); c.clip(); c.drawImage(S.src, 0, 0); c.restore();
      c.fillStyle = "#c8a96a"; c.fillRect(x - 1.5, 0, 3, H);
      c.font = `600 ${Math.round(W * 0.016)}px Manrope, sans-serif`;
      c.fillStyle = "rgba(14,14,16,0.7)";
      const pad = W * 0.012;
      if (x > W * 0.1) { c.fillRect(pad, pad, W * 0.085, W * 0.03); c.fillStyle = "#fff"; c.fillText("BEFORE", pad * 1.8, pad + W * 0.021); }
      c.fillStyle = "rgba(14,14,16,0.7)";
      if (x < W * 0.9) { c.fillRect(W - pad - W * 0.075, pad, W * 0.075, W * 0.03); c.fillStyle = "#fff"; c.fillText("AFTER", W - pad - W * 0.066, pad + W * 0.021); }
    }
    positionHandles();
  }

  /* ---------- handles ---------- */
  let handleEls = [], poly = null;
  function buildHandles() {
    handlesEl.innerHTML = '<svg aria-hidden="true"><polygon /></svg>';
    poly = $("polygon", handlesEl);
    handleEls = S.quad.map((_, i) => {
      const h = document.createElement("div");
      h.className = "handle";
      h.setAttribute("role", "slider");
      h.setAttribute("aria-label", ["Top-left", "Top-right", "Bottom-right", "Bottom-left"][i] + " corner");
      h.tabIndex = 0;
      handlesEl.appendChild(h);
      attachDrag(h, (dx, dy) => { S.quad[i][0] += dx; S.quad[i][1] += dy; clampPoint(S.quad[i]); });
      h.addEventListener("keydown", (e) => {
        const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!k) return;
        e.preventDefault();
        const step = e.shiftKey ? 20 : 5;
        S.quad[i][0] += k[0] * step; S.quad[i][1] += k[1] * step; clampPoint(S.quad[i]); render(true);
      });
      return h;
    });
    positionHandles();
  }
  function clampPoint(p) {
    const m = 0.25;
    p[0] = Math.max(-canvas.width * m, Math.min(canvas.width * (1 + m), p[0]));
    p[1] = Math.max(-canvas.height * m, Math.min(canvas.height * (1 + m), p[1]));
  }
  function scale() { return wrap.clientWidth / canvas.width || 1; }
  function positionHandles() {
    if (!S.quad) return;
    const k = scale();
    handleEls.forEach((h, i) => { h.style.left = S.quad[i][0] * k + "px"; h.style.top = S.quad[i][1] * k + "px"; });
    if (poly) poly.setAttribute("points", S.quad.map((p) => `${p[0] * k},${p[1] * k}`).join(" "));
  }
  function attachDrag(el, move) {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-drag");
      S.dragging = true;
      hint.classList.add("is-gone");
      let lx = e.clientX, ly = e.clientY;
      const onMove = (ev) => {
        const k = scale();
        move((ev.clientX - lx) / k, (ev.clientY - ly) / k);
        lx = ev.clientX; ly = ev.clientY;
        render();
      };
      const onUp = () => {
        el.classList.remove("is-drag");
        S.dragging = false;
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        render(true);
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
    });
  }
  // drag the whole quad by grabbing inside it
  function inside(pt, q) {
    let c = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      if ((q[i][1] > pt[1]) !== (q[j][1] > pt[1]) && pt[0] < ((q[j][0] - q[i][0]) * (pt[1] - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c;
    }
    return c;
  }
  wrap.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".handle") || !S.quad) return;
    const r = canvas.getBoundingClientRect(), k = scale();
    const p = [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
    if (!inside(p, S.quad)) return;
    e.preventDefault();
    wrap.setPointerCapture(e.pointerId);
    S.dragging = true; hint.classList.add("is-gone");
    let lx = e.clientX, ly = e.clientY;
    const onMove = (ev) => {
      const dx = (ev.clientX - lx) / k, dy = (ev.clientY - ly) / k;
      S.quad.forEach((q) => { q[0] += dx; q[1] += dy; });
      lx = ev.clientX; ly = ev.clientY; render();
    };
    const onUp = () => {
      S.dragging = false; render(true);
      wrap.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerup", onUp);
      wrap.removeEventListener("pointercancel", onUp);
    };
    wrap.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerup", onUp);
    wrap.addEventListener("pointercancel", onUp);
  });
  window.addEventListener("resize", positionHandles);
  if (window.ResizeObserver) new ResizeObserver(positionHandles).observe(wrap);

  /* ---------- design picker ---------- */
  const picker = $("#vizDesigns");
  D.designs.forEach((d) => {
    const b = document.createElement("button");
    b.className = "design-thumb";
    b.dataset.id = d.id;
    b.title = d.name;
    const cv = document.createElement("canvas");
    cv.width = 160; cv.height = 160;
    b.appendChild(cv);
    b.insertAdjacentHTML("beforeend", `<span>${d.name}</span>`);
    picker.appendChild(b);
    b.addEventListener("click", () => setDesign(d.id));
    // lazy draw thumbnail (plan view)
    requestIdleCallbackSafe(() => {
      const { tex } = Ceil.renderTexture({ pattern: d.pattern, base: d.base, accent: d.accent, led: d.led }, 400, 300);
      const c2 = cv.getContext("2d");
      c2.drawImage(tex, 50, 0, 300, 300, 0, 0, 160, 160);
    });
  });
  function requestIdleCallbackSafe(fn) { (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(fn); }

  const baseName = $("#vizBaseName"), accName = $("#vizAccentName"), ledName = $("#vizLedName");
  App.buildSwatches($("#vizBase"), D.baseColors, S.opts.base, (h) => { S.opts.base = h; render(true); updatePrice(); }, baseName);
  App.buildSwatches($("#vizAccent"), D.accentColors, S.opts.accent, (h) => { S.opts.accent = h; render(true); }, accName);
  App.buildSwatches($("#vizLed"), D.ledColors, S.opts.led, (h) => { S.opts.led = h; render(true); }, ledName);

  function setDesign(id, colors) {
    const d = App.designById(id);
    if (!d) return;
    S.design = d;
    S.opts.pattern = d.pattern;
    S.opts.base = (colors && colors.base) || d.base;
    S.opts.accent = (colors && colors.accent) || d.accent;
    S.opts.led = (colors && colors.led) || d.led;
    $$(".design-thumb", picker).forEach((b) => b.classList.toggle("is-active", b.dataset.id === id));
    App.setActiveSwatch($("#vizBase"), S.opts.base, baseName, D.baseColors);
    App.setActiveSwatch($("#vizAccent"), S.opts.accent, accName, D.accentColors);
    App.setActiveSwatch($("#vizLed"), S.opts.led, ledName, D.ledColors);
    updatePrice();
    render(true);
  }

  /* ---------- controls ---------- */
  $$("[data-viz-mode]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-viz-mode]").forEach((x) => x.classList.toggle("is-active", x === b));
    S.night = b.dataset.vizMode === "night"; render(true);
  }));
  $("#vizScale").addEventListener("input", (e) => { S.opts.scale = +e.target.value; render(true); });
  $("#vizGlow").addEventListener("input", (e) => { S.glow = +e.target.value; render(true); });
  $("#vizOpacity").addEventListener("input", (e) => { S.opacity = +e.target.value; render(true); });
  $("#vizSplit").addEventListener("input", (e) => { S.split = +e.target.value; render(true); });
  $("#vizReset").addEventListener("click", () => { S.quad = S.defaultQuad.map((p) => p.slice()); render(true); });
  $("#vizRotate").addEventListener("click", () => { S.opts.rotate = !S.opts.rotate; render(true); App.toast(S.opts.rotate ? "Design rotated 90°" : "Design orientation reset"); });
  $("#vizDownload").addEventListener("click", () => {
    const out = document.createElement("canvas");
    out.width = canvas.width; out.height = canvas.height;
    const oc = out.getContext("2d");
    draw(oc, 30);
    // watermark
    const W = out.width;
    oc.font = `500 ${Math.round(W * 0.022)}px "Cormorant Garamond", serif`;
    oc.fillStyle = "rgba(255,255,255,0.85)";
    oc.textAlign = "right";
    oc.fillText(`Celestra · ${S.design ? S.design.name : ""}`, W - W * 0.02, out.height - W * 0.02);
    draw(ctx, 22);
    out.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `celestra-${S.design ? S.design.id : "ceiling"}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      App.toast("Image saved");
    }, "image/png");
  });

  const areaIn = $("#vizArea");
  function updatePrice() {
    const d = S.design; if (!d) return;
    const area = Math.max(0, +areaIn.value || 0);
    $("#vizPrice").textContent = App.money(area * d.rate);
    $("#vizRate").textContent = `${d.name} · ${App.money(d.rate)}/sq.ft × ${area.toLocaleString("en-IN")} sq.ft`;
  }
  areaIn.addEventListener("input", updatePrice);
  $("#vizQuote").addEventListener("click", () => {
    const d = S.design;
    const nm = (list, hex) => (list.find((c) => c.hex.toLowerCase() === hex.toLowerCase()) || { name: hex }).name;
    App.whatsapp(`Hi Celestra! I tried a design on my room with your visualizer.\n\nDesign: ${d.name}\nCeiling colour: ${nm(D.baseColors, S.opts.base)}\nAccent: ${nm(D.accentColors, S.opts.accent)}\nLED: ${nm(D.ledColors, S.opts.led)}\nArea: ${areaIn.value} sq.ft\nWebsite estimate: ${$("#vizPrice").textContent}\n\nI'll attach my preview image. Please share an exact quote.`);
    App.toast("Tip: download the preview and attach it in WhatsApp");
  });

  /* ---------- boot ---------- */
  App.viz = { setDesign, onStudioReady() { if (S.isSample) loadSample(); } };
  loadSample();
  setDesign("aurora-cove");
})();
