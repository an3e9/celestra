/* =========================================================
   CELESTRA — Procedural ceiling designs, perspective warp
   and the sample-room renderer. Pure Canvas 2D, no images.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- colour helpers ---------- */
  function hexToRgb(hex) {
    let h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return "#" + c(r) + c(g) + c(b);
  }
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  // amt > 0 lightens toward white, amt < 0 darkens toward black
  function shade(hex, amt) { return amt >= 0 ? mix(hex, "#ffffff", amt) : mix(hex, "#000000", -amt); }
  function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function luminance(hex) { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- shared drawing helpers ---------- */
  let noiseCanvas = null;
  function noise() {
    if (noiseCanvas) return noiseCanvas;
    noiseCanvas = document.createElement("canvas");
    noiseCanvas.width = noiseCanvas.height = 160;
    const c = noiseCanvas.getContext("2d");
    const img = c.createImageData(160, 160);
    const r = rng(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 14;
    }
    c.putImageData(img, 0, 0);
    return noiseCanvas;
  }

  function paintBase(ctx, W, H, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(255,255,255,0.10)");
    g.addColorStop(1, "rgba(0,0,0,0.10)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ctx.createPattern(noise(), "repeat");
    ctx.fillRect(0, 0, W, H);
  }

  function innerShadow(ctx, pathFn, d, alpha) {
    ctx.save();
    pathFn(); ctx.clip();
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = d;
    ctx.lineWidth = d * 2;
    ctx.strokeStyle = "#000";
    pathFn(d); ctx.stroke();
    ctx.restore();
  }
  function rectPath(ctx, x, y, w, h) {
    return (grow = 0) => { ctx.beginPath(); ctx.rect(x - grow, y - grow, w + grow * 2, h + grow * 2); };
  }
  function circlePath(ctx, cx, cy, r) {
    return (grow = 0) => { ctx.beginPath(); ctx.arc(cx, cy, r + grow, 0, Math.PI * 2); };
  }

  function recess(ctx, x, y, w, h, color, depth) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, shade(color, 0.04));
    g.addColorStop(1, shade(color, -0.05));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    innerShadow(ctx, rectPath(ctx, x, y, w, h), depth, 0.32);
  }

  function edgeGlow(ctx, x, y, w, h, color, size, alpha) {
    const sides = [
      [x, y, w, size, x, y, x, y + size],
      [x, y + h - size, w, size, x, y + h, x, y + h - size],
      [x, y, size, h, x, y, x + size, y],
      [x + w - size, y, size, h, x + w, y, x + w - size, y],
    ];
    for (const s of sides) {
      const g = ctx.createLinearGradient(s[4], s[5], s[6], s[7]);
      g.addColorStop(0, rgba(color, alpha));
      g.addColorStop(0.35, rgba(color, alpha * 0.45));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(s[0], s[1], s[2], s[3]);
    }
  }

  function spot(ctx, x, y, r, warm) {
    ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#d9d6d0"; ctx.fill();
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.75);
    g.addColorStop(0, "#ffffff"); g.addColorStop(1, warm || "#ffe9c2");
    ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
  }
  function halo(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(0.3, rgba(color, a * 0.35));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function spotsAlongBand(W, H, b, step) {
    const pts = [];
    const nx = Math.max(2, Math.round((W - b * 2) / step));
    const ny = Math.max(1, Math.round((H - b * 2) / step));
    for (let i = 0; i <= nx; i++) {
      const x = b + ((W - 2 * b) * i) / nx;
      pts.push([x, b / 2], [x, H - b / 2]);
    }
    for (let j = 1; j < ny; j++) {
      const y = b + ((H - 2 * b) * j) / ny;
      pts.push([b / 2, y], [W - b / 2, y]);
    }
    return pts;
  }
  function woodRect(ctx, x, y, w, h, color, r, vertical) {
    const g = vertical ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, shade(color, -0.22));
    g.addColorStop(0.25, shade(color, 0.06));
    g.addColorStop(0.6, color);
    g.addColorStop(1, shade(color, -0.3));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.strokeStyle = rgba(shade(color, -0.35), 0.35);
    ctx.lineWidth = Math.max(0.6, (vertical ? w : h) * 0.04);
    const n = 5;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      if (vertical) {
        const gx = x + w * (0.15 + 0.7 * r());
        ctx.moveTo(gx, y);
        for (let t = 0; t <= 1.001; t += 0.1) ctx.lineTo(gx + Math.sin(t * 9 + i) * w * 0.08, y + h * t);
      } else {
        const gy = y + h * (0.15 + 0.7 * r());
        ctx.moveTo(x, gy);
        for (let t = 0; t <= 1.001; t += 0.1) ctx.lineTo(x + w * t, gy + Math.sin(t * 9 + i) * h * 0.08);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }

  /* =========================================================
     PATTERNS — each has draw() (the surface) and glow()
     (light only, drawn on transparent for additive blending)
     ========================================================= */
  const P = {};

  P.tray = {
    label: "Peripheral Cove",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.17;
      paintBase(ctx, W, H, o.base);
      recess(ctx, b, b, W - 2 * b, H - 2 * b, shade(o.base, -0.03), m * 0.05);
      edgeGlow(ctx, b, b, W - 2 * b, H - 2 * b, o.led, m * 0.09, 0.35);
      ctx.strokeStyle = rgba(o.accent, 0.9); ctx.lineWidth = m * 0.006;
      ctx.strokeRect(b, b, W - 2 * b, H - 2 * b);
      for (const [x, y] of spotsAlongBand(W, H, b, m * 0.3)) spot(ctx, x, y, m * 0.014);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.17;
      edgeGlow(ctx, b, b, W - 2 * b, H - 2 * b, o.led, m * 0.16, 0.95);
      for (const [x, y] of spotsAlongBand(W, H, b, m * 0.3)) halo(ctx, x, y, m * 0.07, "#fff3dc", 0.9);
    },
  };

  P.double = {
    label: "Two-Tier Layered",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), b1 = m * 0.12, b2 = m * 0.11;
      paintBase(ctx, W, H, o.base);
      recess(ctx, b1, b1, W - 2 * b1, H - 2 * b1, shade(o.base, -0.02), m * 0.04);
      edgeGlow(ctx, b1, b1, W - 2 * b1, H - 2 * b1, o.led, m * 0.06, 0.3);
      const i = b1 + b2;
      ctx.fillStyle = rgba(o.accent, 0.18); ctx.fillRect(b1 + b2 * 0.35, b1 + b2 * 0.35, W - 2 * (b1 + b2 * 0.35), H - 2 * (b1 + b2 * 0.35));
      recess(ctx, i, i, W - 2 * i, H - 2 * i, shade(o.base, -0.05), m * 0.045);
      edgeGlow(ctx, i, i, W - 2 * i, H - 2 * i, o.led, m * 0.08, 0.35);
      ctx.strokeStyle = o.accent; ctx.lineWidth = m * 0.008;
      ctx.strokeRect(i, i, W - 2 * i, H - 2 * i);
      ctx.lineWidth = m * 0.004;
      ctx.strokeRect(b1 + b2 * 0.35, b1 + b2 * 0.35, W - 2 * (b1 + b2 * 0.35), H - 2 * (b1 + b2 * 0.35));
      for (const [x, y] of spotsAlongBand(W, H, b1, m * 0.26)) spot(ctx, x, y, m * 0.012);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), b1 = m * 0.12, i = b1 + m * 0.11;
      edgeGlow(ctx, b1, b1, W - 2 * b1, H - 2 * b1, o.led, m * 0.1, 0.7);
      edgeGlow(ctx, i, i, W - 2 * i, H - 2 * i, o.led, m * 0.15, 0.95);
      for (const [x, y] of spotsAlongBand(W, H, b1, m * 0.26)) halo(ctx, x, y, m * 0.06, "#fff3dc", 0.85);
    },
  };

  function cofferCells(W, H, o) {
    const m = Math.min(W, H), b = m * 0.08, bw = m * 0.045;
    const rows = Math.max(2, Math.round(3.5 * o.scale));
    const cols = Math.max(2, Math.round(rows * (W / H)));
    const cw = (W - 2 * b - bw * (cols - 1)) / cols, ch = (H - 2 * b - bw * (rows - 1)) / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      cells.push([b + c * (cw + bw), b + r * (ch + bw), cw, ch]);
    return { cells, bw, m };
  }
  P.coffered = {
    label: "Coffered Grid",
    draw(ctx, W, H, o) {
      paintBase(ctx, W, H, o.base);
      const { cells, bw, m } = cofferCells(W, H, o);
      const inner = mix(o.base, o.accent, 0.55);
      for (const [x, y, w, h] of cells) {
        const e = bw * 0.7;
        poly(ctx, [[x, y], [x + w, y], [x + w - e, y + e], [x + e, y + e]], shade(inner, 0.12));
        poly(ctx, [[x, y], [x + e, y + e], [x + e, y + h - e], [x, y + h]], shade(inner, 0.04));
        poly(ctx, [[x, y + h], [x + e, y + h - e], [x + w - e, y + h - e], [x + w, y + h]], shade(inner, -0.16));
        poly(ctx, [[x + w, y], [x + w, y + h], [x + w - e, y + h - e], [x + w - e, y + e]], shade(inner, -0.1));
        recess(ctx, x + e, y + e, w - 2 * e, h - 2 * e, inner, m * 0.025);
        spot(ctx, x + w / 2, y + h / 2, m * 0.012);
      }
    },
    glow(ctx, W, H, o) {
      const { cells } = cofferCells(W, H, o);
      for (const [x, y, w, h] of cells) halo(ctx, x + w / 2, y + h / 2, Math.min(w, h) * 0.55, "#fff1d6", 0.75);
    },
  };

  P.circle = {
    label: "Circular Dome",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), cx = W / 2, cy = H / 2, R = m * 0.4, r = R * 0.76;
      paintBase(ctx, W, H, o.base);
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = shade(o.base, -0.025); ctx.fill();
      ctx.strokeStyle = rgba("#000000", 0.08); ctx.lineWidth = m * 0.004; ctx.stroke();
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      const inner = mix(o.base, o.accent, 0.45);
      g.addColorStop(0, shade(inner, 0.1)); g.addColorStop(1, shade(inner, -0.06));
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      innerShadow(ctx, circlePath(ctx, cx, cy, r), m * 0.05, 0.35);
      const lg = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
      lg.addColorStop(0, rgba(o.led, 0)); lg.addColorStop(1, rgba(o.led, 0.4));
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = lg; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = o.accent; ctx.lineWidth = m * 0.007; ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        spot(ctx, cx + Math.cos(a) * (R + r) / 2, cy + Math.sin(a) * (R + r) / 2, m * 0.011);
      }
      const c = m * 0.1;
      for (const [x, y] of [[c, c], [W - c, c], [c, H - c], [W - c, H - c]]) spot(ctx, x, y, m * 0.013);
      // pendant
      ctx.beginPath(); ctx.arc(cx, cy, m * 0.03, 0, Math.PI * 2); ctx.fillStyle = o.accent; ctx.fill();
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), cx = W / 2, cy = H / 2, R = m * 0.4, r = R * 0.76;
      const lg = ctx.createRadialGradient(cx, cy, r * 0.35, cx, cy, r);
      lg.addColorStop(0, rgba(o.led, 0)); lg.addColorStop(0.75, rgba(o.led, 0.35)); lg.addColorStop(1, rgba(o.led, 0.95));
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = lg; ctx.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        halo(ctx, cx + Math.cos(a) * (R + r) / 2, cy + Math.sin(a) * (R + r) / 2, m * 0.05, "#fff3dc", 0.8);
      }
      halo(ctx, cx, cy, m * 0.12, o.led, 0.6);
    },
  };

  P.wave = {
    label: "Sculpted Wave",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.1;
      paintBase(ctx, W, H, o.base);
      const x = b, y = b, w = W - 2 * b, h = H - 2 * b;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      const n = Math.max(5, Math.round(9 * o.scale));
      const step = h / n, A = step * 0.9;
      const curve = (i, px) => y + i * step + A * Math.sin((px / W) * Math.PI * 2.4 + i * 0.55);
      const strip = mix(o.base, o.accent, 0.4);
      for (let i = -1; i <= n + 1; i++) {
        ctx.beginPath();
        for (let px = x; px <= x + w + 4; px += 8) ctx.lineTo(px, curve(i, px));
        for (let px = x + w + 4; px >= x - 4; px -= 8) ctx.lineTo(px, curve(i + 1, px));
        ctx.closePath();
        const g = ctx.createLinearGradient(0, y + i * step - A, 0, y + (i + 1) * step + A);
        g.addColorStop(0, shade(strip, 0.16)); g.addColorStop(0.5, strip); g.addColorStop(1, shade(strip, -0.18));
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = rgba("#000000", 0.18); ctx.lineWidth = m * 0.004; ctx.stroke();
      }
      ctx.restore();
      innerShadow(ctx, rectPath(ctx, x, y, w, h), m * 0.04, 0.3);
      edgeGlow(ctx, x, y, w, h, o.led, m * 0.06, 0.3);
      for (const [sx, sy] of spotsAlongBand(W, H, b, m * 0.3)) spot(ctx, sx, sy, m * 0.011);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.1;
      edgeGlow(ctx, b, b, W - 2 * b, H - 2 * b, o.led, m * 0.13, 0.85);
      for (const [x, y] of spotsAlongBand(W, H, b, m * 0.3)) halo(ctx, x, y, m * 0.05, "#fff3dc", 0.8);
    },
  };

  function slatLayout(W, H, o, widthK, gapK) {
    const m = Math.min(W, H);
    const sw = (m * widthK) / o.scale, gap = sw * gapK;
    const out = [];
    for (let x = gap; x < W; x += sw + gap) out.push([x, sw]);
    return { out, m };
  }
  P.slats = {
    label: "Wooden Slats",
    draw(ctx, W, H, o) {
      ctx.fillStyle = shade(o.base, -0.1); ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = ctx.createPattern(noise(), "repeat"); ctx.fillRect(0, 0, W, H);
      const r = rng(11);
      const { out, m } = slatLayout(W, H, o, 0.045, 0.55);
      for (const [x, sw] of out) {
        ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(x + sw * 0.15, 0, sw, H);
        woodRect(ctx, x, 0, sw, H, o.accent, r, true);
      }
      for (const fy of [0.33, 0.67]) {
        ctx.fillStyle = "#151515"; ctx.fillRect(0, H * fy - m * 0.012, W, m * 0.024);
        ctx.fillStyle = shade(o.led, 0.3); ctx.fillRect(0, H * fy - m * 0.005, W, m * 0.01);
      }
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H);
      for (const fy of [0.33, 0.67]) {
        const g = ctx.createLinearGradient(0, H * fy - m * 0.08, 0, H * fy + m * 0.08);
        g.addColorStop(0, rgba(o.led, 0)); g.addColorStop(0.5, rgba(o.led, 1)); g.addColorStop(1, rgba(o.led, 0));
        ctx.fillStyle = g; ctx.fillRect(0, H * fy - m * 0.08, W, m * 0.16);
      }
    },
  };

  P.baffle = {
    label: "Metal Baffle",
    draw(ctx, W, H, o) {
      ctx.fillStyle = shade(o.base, -0.15); ctx.fillRect(0, 0, W, H);
      const { out, m } = slatLayout(W, H, o, 0.016, 2.1);
      for (const [x, sw] of out) {
        ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(x + sw * 0.4, 0, sw, H);
        const g = ctx.createLinearGradient(x, 0, x + sw, 0);
        g.addColorStop(0, shade(o.accent, -0.3)); g.addColorStop(0.45, shade(o.accent, 0.35)); g.addColorStop(1, shade(o.accent, -0.2));
        ctx.fillStyle = g; ctx.fillRect(x, 0, sw, H);
      }
      for (const fy of [0.25, 0.5, 0.75]) {
        ctx.fillStyle = "#0e0e0e"; ctx.fillRect(0, H * fy - m * 0.01, W, m * 0.02);
        ctx.fillStyle = shade(o.led, 0.4); ctx.fillRect(0, H * fy - m * 0.004, W, m * 0.008);
      }
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H);
      for (const fy of [0.25, 0.5, 0.75]) {
        const g = ctx.createLinearGradient(0, H * fy - m * 0.06, 0, H * fy + m * 0.06);
        g.addColorStop(0, rgba(o.led, 0)); g.addColorStop(0.5, rgba(o.led, 1)); g.addColorStop(1, rgba(o.led, 0));
        ctx.fillStyle = g; ctx.fillRect(0, H * fy - m * 0.06, W, m * 0.12);
      }
    },
  };

  function gridLayout(W, H, o) {
    const m = Math.min(W, H), ts = m / (5 * o.scale);
    const cols = Math.ceil(W / ts), rows = Math.ceil(H / ts);
    const ox = (W - cols * ts) / 2, oy = (H - rows * ts) / 2;
    const panels = [];
    for (let r = 1; r < rows; r += 3) for (let c = 1; c < cols; c += 3) panels.push([ox + c * ts, oy + r * ts]);
    return { ts, cols, rows, ox, oy, panels, m };
  }
  P.grid = {
    label: "Grid Tiles",
    draw(ctx, W, H, o) {
      const L = gridLayout(W, H, o), r = rng(5);
      paintBase(ctx, W, H, o.base);
      ctx.fillStyle = rgba(shade(o.base, -0.35), 0.25);
      for (let i = 0; i < (W * H) / 260; i++) ctx.fillRect(r() * W, r() * H, 1.4, 1.4);
      for (const [x, y] of L.panels) {
        const g = ctx.createLinearGradient(x, y, x + L.ts, y + L.ts);
        g.addColorStop(0, "#ffffff"); g.addColorStop(1, shade(o.led, 0.2));
        ctx.fillStyle = g; ctx.fillRect(x, y, L.ts, L.ts);
        ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = L.ts * 0.06;
        ctx.strokeRect(x + L.ts * 0.08, y + L.ts * 0.08, L.ts * 0.84, L.ts * 0.84);
      }
      ctx.strokeStyle = shade(o.accent, -0.15); ctx.lineWidth = Math.max(1.2, L.ts * 0.045);
      ctx.beginPath();
      for (let c = 0; c <= L.cols; c++) { ctx.moveTo(L.ox + c * L.ts, 0); ctx.lineTo(L.ox + c * L.ts, H); }
      for (let rr = 0; rr <= L.rows; rr++) { ctx.moveTo(0, L.oy + rr * L.ts); ctx.lineTo(W, L.oy + rr * L.ts); }
      ctx.stroke();
    },
    glow(ctx, W, H, o) {
      const L = gridLayout(W, H, o);
      for (const [x, y] of L.panels) {
        halo(ctx, x + L.ts / 2, y + L.ts / 2, L.ts * 1.1, o.led, 0.9);
        ctx.fillStyle = rgba("#ffffff", 0.7); ctx.fillRect(x + L.ts * 0.1, y + L.ts * 0.1, L.ts * 0.8, L.ts * 0.8);
      }
    },
  };

  function facets(W, H, o) {
    const m = Math.min(W, H), b = m * 0.1, r = rng(23);
    const cols = Math.max(3, Math.round(5 * o.scale)), rows = Math.max(2, Math.round(3.6 * o.scale));
    const pts = [];
    for (let j = 0; j <= rows; j++) {
      const row = [];
      for (let i = 0; i <= cols; i++) {
        const edge = i === 0 || j === 0 || i === cols || j === rows;
        const jx = edge ? 0 : (r() - 0.5) * 0.5, jy = edge ? 0 : (r() - 0.5) * 0.5;
        row.push([b + ((W - 2 * b) * (i + jx)) / cols, b + ((H - 2 * b) * (j + jy)) / rows]);
      }
      pts.push(row);
    }
    const tris = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = pts[j][i], bb = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
      if ((i + j) % 2) { tris.push([a, bb, c], [a, c, d]); } else { tris.push([a, bb, d], [bb, c, d]); }
    }
    return { tris, b, m, r };
  }
  P.geometric = {
    label: "Faceted Geometric",
    draw(ctx, W, H, o) {
      paintBase(ctx, W, H, o.base);
      const F = facets(W, H, o);
      for (const t of F.tris) {
        const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
        const light = Math.sin(cx * 0.013 + cy * 0.007) * 0.07 + (F.r() - 0.5) * 0.08;
        poly(ctx, t, shade(o.base, light));
        ctx.strokeStyle = rgba(o.accent, 0.85); ctx.lineWidth = F.m * 0.004; ctx.stroke();
      }
      innerShadow(ctx, rectPath(ctx, F.b, F.b, W - 2 * F.b, H - 2 * F.b), F.m * 0.04, 0.3);
      edgeGlow(ctx, F.b, F.b, W - 2 * F.b, H - 2 * F.b, o.led, F.m * 0.06, 0.3);
      for (const [x, y] of spotsAlongBand(W, H, F.b, F.m * 0.28)) spot(ctx, x, y, F.m * 0.011);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.1;
      edgeGlow(ctx, b, b, W - 2 * b, H - 2 * b, o.led, m * 0.13, 0.85);
      for (const [x, y] of spotsAlongBand(W, H, b, m * 0.28)) halo(ctx, x, y, m * 0.05, "#fff3dc", 0.8);
    },
  };

  function linearSegs(W, H) {
    return [
      [0.14, 0.28, 0.86, 0.28], [0.14, 0.72, 0.86, 0.72],
      [0.14, 0.28, 0.14, 0.72], [0.62, 0.28, 0.62, 0.72],
    ].map(([a, b, c, d]) => [a * W, b * H, c * W, d * H]);
  }
  P.linear = {
    label: "Profile Light Lines",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H);
      paintBase(ctx, W, H, o.base);
      ctx.lineCap = "square";
      for (const [x1, y1, x2, y2] of linearSegs(W, H)) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.strokeStyle = o.accent; ctx.lineWidth = m * 0.016; ctx.stroke();
        ctx.strokeStyle = shade(o.led, 0.35); ctx.lineWidth = m * 0.007; ctx.stroke();
      }
      for (const fx of [0.38, 0.76]) spot(ctx, W * fx, H * 0.5, m * 0.014);
      for (const fx of [0.07, 0.93]) for (const fy of [0.12, 0.5, 0.88]) spot(ctx, W * fx, H * fy, m * 0.012);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H);
      ctx.save(); ctx.filter = `blur(${Math.round(m * 0.02)}px)`; ctx.lineCap = "round";
      for (const [x1, y1, x2, y2] of linearSegs(W, H)) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba(o.led, 0.95); ctx.lineWidth = m * 0.05; ctx.stroke();
      }
      ctx.restore();
      for (const [x1, y1, x2, y2] of linearSegs(W, H)) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = m * 0.008; ctx.stroke();
      }
      for (const fx of [0.38, 0.76]) halo(ctx, W * fx, H * 0.5, m * 0.06, "#fff3dc", 0.8);
    },
  };

  P.sky = {
    label: "Stretch Sky",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.14, r = rng(3);
      paintBase(ctx, W, H, o.base);
      const x = b, y = b, w = W - 2 * b, h = H - 2 * b;
      const g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h);
      g.addColorStop(0, shade(o.accent, 0.35)); g.addColorStop(1, o.accent);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      for (let i = 0; i < 9; i++) {
        const cx = x + r() * w, cy = y + r() * h, s = m * (0.06 + r() * 0.07);
        for (let k = 0; k < 6; k++) halo(ctx, cx + (r() - 0.5) * s * 2.6, cy + (r() - 0.5) * s * 0.9, s * (0.8 + r() * 0.6), "#ffffff", 0.75);
      }
      const gl = ctx.createLinearGradient(x, y, x + w, y + h);
      gl.addColorStop(0, "rgba(255,255,255,0.0)"); gl.addColorStop(0.45, "rgba(255,255,255,0.18)"); gl.addColorStop(0.55, "rgba(255,255,255,0)");
      ctx.fillStyle = gl; ctx.fillRect(x, y, w, h);
      ctx.restore();
      innerShadow(ctx, rectPath(ctx, x, y, w, h), m * 0.04, 0.35);
      edgeGlow(ctx, x, y, w, h, o.led, m * 0.07, 0.3);
      for (const [sx, sy] of spotsAlongBand(W, H, b, m * 0.3)) spot(ctx, sx, sy, m * 0.013);
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.14;
      ctx.fillStyle = rgba(o.accent, 0.35); ctx.fillRect(b, b, W - 2 * b, H - 2 * b);
      edgeGlow(ctx, b, b, W - 2 * b, H - 2 * b, o.led, m * 0.14, 0.9);
      for (const [x, y] of spotsAlongBand(W, H, b, m * 0.3)) halo(ctx, x, y, m * 0.06, "#fff3dc", 0.8);
    },
  };

  P.pvc = {
    label: "PVC Planks",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), pw = (m * 0.075) / o.scale;
      paintBase(ctx, W, H, o.base);
      let k = 0;
      for (let x = 0; x < W; x += pw, k++) {
        const c = k % 2 ? o.base : mix(o.base, o.accent, 0.25);
        const g = ctx.createLinearGradient(x, 0, x + pw, 0);
        g.addColorStop(0, shade(c, 0.06)); g.addColorStop(1, shade(c, -0.05));
        ctx.fillStyle = g; ctx.fillRect(x, 0, pw, H);
        ctx.fillStyle = rgba("#000000", 0.28); ctx.fillRect(x, 0, Math.max(1.5, pw * 0.05), H);
        ctx.fillStyle = rgba("#ffffff", 0.5); ctx.fillRect(x + pw * 0.05, 0, Math.max(1, pw * 0.025), H);
      }
      const gl = ctx.createLinearGradient(0, 0, W, H);
      gl.addColorStop(0.3, "rgba(255,255,255,0)"); gl.addColorStop(0.5, "rgba(255,255,255,0.22)"); gl.addColorStop(0.62, "rgba(255,255,255,0)");
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.3, 0.7]) spot(ctx, W * fx, H * fy, m * 0.014);
    },
    glow(ctx, W, H) {
      const m = Math.min(W, H);
      for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.3, 0.7]) halo(ctx, W * fx, H * fy, m * 0.09, "#fff3dc", 0.85);
    },
  };

  P.cross = {
    label: "Cross Beam Cove",
    draw(ctx, W, H, o) {
      const m = Math.min(W, H), b = m * 0.15, bw = m * 0.075, r = rng(17);
      P.tray.draw(ctx, W, H, o);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(W / 2 - bw / 2 + bw * 0.12, b, bw, H - 2 * b);
      ctx.fillRect(b, H / 2 - bw / 2 + bw * 0.12, W - 2 * b, bw);
      woodRect(ctx, W / 2 - bw / 2, b * 1.1, bw, H - 2.2 * b, o.accent, r, true);
      woodRect(ctx, b * 1.1, H / 2 - bw / 2, W - 2.2 * b, bw, o.accent, r, false);
      ctx.beginPath(); ctx.arc(W / 2, H / 2, bw * 0.8, 0, Math.PI * 2);
      ctx.fillStyle = shade(o.accent, -0.1); ctx.fill();
      ctx.strokeStyle = "#c8a96a"; ctx.lineWidth = m * 0.005; ctx.stroke();
    },
    glow(ctx, W, H, o) {
      const m = Math.min(W, H);
      P.tray.glow(ctx, W, H, o);
      halo(ctx, W / 2, H / 2, m * 0.15, o.led, 0.6);
    },
  };

  function hexCells(W, H, o) {
    const m = Math.min(W, H), b = m * 0.1, R = (m * 0.095) / o.scale;
    const hw = Math.sqrt(3) * R, cells = [];
    for (let row = 0, y = b; y < H - b + R; row++, y += R * 1.5)
      for (let x = b + (row % 2 ? hw / 2 : 0); x < W - b + hw; x += hw) cells.push([x, y]);
    return { cells, R, b, m };
  }
  function hexPath(ctx, x, y, R) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
    }
    ctx.closePath();
  }
  P.hex = {
    label: "Honeycomb",
    draw(ctx, W, H, o) {
      paintBase(ctx, W, H, o.base);
      const C = hexCells(W, H, o);
      ctx.save(); ctx.beginPath(); ctx.rect(C.b, C.b, W - 2 * C.b, H - 2 * C.b); ctx.clip();
      ctx.fillStyle = shade(o.base, -0.06); ctx.fillRect(0, 0, W, H);
      for (const [x, y] of C.cells) {
        const r = C.R * 0.86;
        const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
        g.addColorStop(0, shade(o.base, 0.05)); g.addColorStop(1, shade(o.base, -0.1));
        hexPath(ctx, x, y, r); ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = o.accent; ctx.lineWidth = C.R * 0.06; ctx.stroke();
      }
      ctx.restore();
      innerShadow(ctx, rectPath(ctx, C.b, C.b, W - 2 * C.b, H - 2 * C.b), C.m * 0.04, 0.3);
      for (const [x, y] of spotsAlongBand(W, H, C.b, C.m * 0.3)) spot(ctx, x, y, C.m * 0.011);
    },
    glow(ctx, W, H, o) {
      const C = hexCells(W, H, o);
      edgeGlow(ctx, C.b, C.b, W - 2 * C.b, H - 2 * C.b, o.led, C.m * 0.12, 0.8);
      ctx.save(); ctx.beginPath(); ctx.rect(C.b, C.b, W - 2 * C.b, H - 2 * C.b); ctx.clip();
      for (const [x, y] of C.cells) { hexPath(ctx, x, y, C.R * 0.86); ctx.strokeStyle = rgba(o.led, 0.6); ctx.lineWidth = C.R * 0.1; ctx.stroke(); }
      ctx.restore();
    },
  };

  P.plain = {
    label: "Plain Ceiling",
    draw(ctx, W, H, o) { paintBase(ctx, W, H, o.base); },
    glow() {},
  };

  /* ---------- texture factory with cache ---------- */
  const cache = new Map();
  function renderTexture(o, W = 1024, H = 768) {
    const opts = Object.assign({ base: "#f3efe6", accent: "#c8a96a", led: "#ffc874", scale: 1, pattern: "tray", rotate: false }, o);
    const key = [opts.pattern, opts.base, opts.accent, opts.led, opts.scale, opts.rotate, W, H].join("|");
    if (cache.has(key)) return cache.get(key);
    const pat = P[opts.pattern] || P.tray;
    const make = (fn) => {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const ctx = c.getContext("2d");
      if (opts.rotate) {
        ctx.translate(W, 0); ctx.rotate(Math.PI / 2);
        fn(ctx, H, W, opts);
      } else fn(ctx, W, H, opts);
      return c;
    };
    const out = {
      tex: make(pat.draw.bind(pat)),
      glow: make((c, w, h, op) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, h); pat.glow(c, w, h, op); }),
    };
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    cache.set(key, out);
    return out;
  }

  /* =========================================================
     PERSPECTIVE WARP — homography + subdivided affine triangles
     quad = [tl, tr, br, bl] each [x, y]
     ========================================================= */
  function homography(q) {
    const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    let a, b, c, d, e, f, g, h;
    if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
      a = x1 - x0; b = x3 - x0; c = x0; d = y1 - y0; e = y3 - y0; f = y0; g = 0; h = 0;
    } else {
      const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
      g = (dx3 * dy2 - dx2 * dy3) / den;
      h = (dx1 * dy3 - dx3 * dy1) / den;
      a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0;
      d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
    }
    return (u, v) => {
      const w = g * u + h * v + 1;
      return [(a * u + b * v + c) / w, (d * u + e * v + f) / w];
    };
  }

  function drawTri(ctx, img, p0, p1, p2, t0, t1, t2) {
    const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2;
    const [u0, v0] = t0, [u1, v1] = t1, [u2, v2] = t2;
    const den = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(den) < 1e-9) return;
    const a = ((x1 - x0) * (v2 - v0) - (x2 - x0) * (v1 - v0)) / den;
    const c = ((x2 - x0) * (u1 - u0) - (x1 - x0) * (u2 - u0)) / den;
    const b = ((y1 - y0) * (v2 - v0) - (y2 - y0) * (v1 - v0)) / den;
    const d = ((y2 - y0) * (u1 - u0) - (y1 - y0) * (u2 - u0)) / den;
    const e = x0 - a * u0 - c * v0, f = y0 - b * u0 - d * v0;
    // inflate slightly to hide seams
    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3;
    const inf = (x, y) => {
      const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1;
      return [x + (dx / L) * 0.7, y + (dy / L) * 0.7];
    };
    const q0 = inf(x0, y0), q1 = inf(x1, y1), q2 = inf(x2, y2);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  function drawWarped(ctx, img, quad, opts = {}) {
    const N = opts.grid || 16;
    const map = homography(quad);
    const W = img.width, H = img.height;
    const pts = [];
    for (let j = 0; j <= N; j++) {
      const row = [];
      for (let i = 0; i <= N; i++) row.push(map(i / N, j / N));
      pts.push(row);
    }
    ctx.save();
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    if (opts.composite) ctx.globalCompositeOperation = opts.composite;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const u0 = (i / N) * W, u1 = ((i + 1) / N) * W, v0 = (j / N) * H, v1 = ((j + 1) / N) * H;
        drawTri(ctx, img, pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], [u0, v0], [u1, v0], [u1, v1]);
        drawTri(ctx, img, pts[j][i], pts[j + 1][i + 1], pts[j + 1][i], [u0, v0], [u1, v1], [u0, v1]);
      }
    }
    ctx.restore();
  }

  /* =========================================================
     SAMPLE ROOM — a one-point-perspective living room
     ========================================================= */
  function roomGeometry(W, H) {
    const bx0 = W * 0.24, bx1 = W * 0.76, by0 = H * 0.42, by1 = H * 0.82;
    return {
      bx0, bx1, by0, by1,
      ceiling: [[0, 0], [W, 0], [bx1, by0], [bx0, by0]],
      vp: [W * 0.5, H * 0.6],
    };
  }

  function renderRoom(ctx, W, H, opts = {}) {
    const G = roomGeometry(W, H);
    const { bx0, bx1, by0, by1 } = G;
    const night = !!opts.night;
    const ext = H * 1.4;
    // side wall helpers
    const leftPt = (s, t) => { const x = s * bx0; const yT = (x / bx0) * by0; const yB = ext + (x / bx0) * (by1 - ext); return [x, yT + (yB - yT) * t]; };
    const rightPt = (s, t) => { const x = W - s * (W - bx1); const k = s; const yT = k * by0; const yB = ext + k * (by1 - ext); return [x, yT + (yB - yT) * t]; };

    // ceiling (plain)
    poly(ctx, G.ceiling, "#efebe4");
    // back wall
    let g = ctx.createLinearGradient(0, by0, 0, by1);
    g.addColorStop(0, "#e8e0d2"); g.addColorStop(1, "#d9cfbf");
    ctx.fillStyle = g; ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    // left wall
    g = ctx.createLinearGradient(0, 0, bx0, 0);
    g.addColorStop(0, "#cfc4b2"); g.addColorStop(1, "#ddd3c3");
    poly(ctx, [[0, 0], [bx0, by0], [bx0, by1], [0, ext]], g);
    // right wall
    g = ctx.createLinearGradient(W, 0, bx1, 0);
    g.addColorStop(0, "#c9bead"); g.addColorStop(1, "#dbd1c1");
    poly(ctx, [[W, 0], [bx1, by0], [bx1, by1], [W, ext]], g);
    // floor
    g = ctx.createLinearGradient(0, by1, 0, H);
    g.addColorStop(0, "#7a5a3f"); g.addColorStop(1, "#5a3f2b");
    poly(ctx, [[bx0, by1], [bx1, by1], [W * 1.6, ext], [-W * 0.6, ext]], g);
    ctx.save();
    poly(ctx, [[bx0, by1], [bx1, by1], [W * 1.6, ext], [-W * 0.6, ext]]); ctx.clip();
    ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 1.2;
    const [vx, vy] = G.vp;
    for (let i = -10; i <= 20; i++) {
      const xb = bx0 + ((bx1 - bx0) * i) / 10;
      const t = (H - vy) / (by1 - vy);
      ctx.beginPath(); ctx.moveTo(xb, by1); ctx.lineTo(vx + (xb - vx) * t, H); ctx.stroke();
    }
    const sheen = ctx.createRadialGradient(W * 0.5, H * 0.95, 0, W * 0.5, H * 0.95, W * 0.5);
    sheen.addColorStop(0, "rgba(255,240,220,0.18)"); sheen.addColorStop(1, "rgba(255,240,220,0)");
    ctx.fillStyle = sheen; ctx.fillRect(0, by1, W, H - by1);
    ctx.restore();
    // skirting
    ctx.fillStyle = "#f2ede4"; ctx.fillRect(bx0, by1 - H * 0.012, bx1 - bx0, H * 0.012);

    // window on left wall
    const wq = [leftPt(0.22, 0.2), leftPt(0.72, 0.2), leftPt(0.72, 0.62), leftPt(0.22, 0.62)];
    g = ctx.createLinearGradient(wq[0][0], wq[0][1], wq[2][0], wq[2][1]);
    if (night) { g.addColorStop(0, "#0b1424"); g.addColorStop(1, "#1d2c45"); }
    else { g.addColorStop(0, "#cfe4f3"); g.addColorStop(1, "#f6efe0"); }
    poly(ctx, wq, g);
    ctx.strokeStyle = "#f7f4ee"; ctx.lineWidth = W * 0.008; ctx.stroke();
    const mid1 = leftPt(0.47, 0.2), mid2 = leftPt(0.47, 0.62);
    ctx.beginPath(); ctx.moveTo(mid1[0], mid1[1]); ctx.lineTo(mid2[0], mid2[1]); ctx.lineWidth = W * 0.005; ctx.stroke();
    // curtain
    poly(ctx, [leftPt(0.74, 0.16), leftPt(0.86, 0.16), leftPt(0.86, 0.9), leftPt(0.74, 0.9)], "#b9a68a");
    poly(ctx, [leftPt(0.08, 0.16), leftPt(0.2, 0.16), leftPt(0.2, 0.9), leftPt(0.08, 0.9)], "#b9a68a");
    if (!night) { // light patch on floor
      ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = "#fff6e0";
      poly(ctx, [[W * 0.14, H * 0.9], [W * 0.36, H * 0.86], [W * 0.42, H * 1.0], [W * 0.1, H * 1.0]]); ctx.fill(); ctx.restore();
    }
    // art on right wall
    const aq = [rightPt(0.35, 0.22), rightPt(0.7, 0.22), rightPt(0.7, 0.45), rightPt(0.35, 0.45)];
    poly(ctx, aq, "#2f3a3f");
    const inner = [rightPt(0.39, 0.25), rightPt(0.66, 0.25), rightPt(0.66, 0.42), rightPt(0.39, 0.42)];
    g = ctx.createLinearGradient(inner[0][0], inner[0][1], inner[2][0], inner[2][1]);
    g.addColorStop(0, "#c8a96a"); g.addColorStop(0.5, "#b5654a"); g.addColorStop(1, "#2f5d62");
    poly(ctx, inner, g);

    // rug
    poly(ctx, [[W * 0.3, H * 0.86], [W * 0.7, H * 0.86], [W * 0.84, H * 1.02], [W * 0.16, H * 1.02]], "#cbbba3");
    ctx.strokeStyle = "rgba(90,70,50,0.35)"; ctx.lineWidth = 3;
    poly(ctx, [[W * 0.32, H * 0.875], [W * 0.68, H * 0.875], [W * 0.8, H * 1.0], [W * 0.2, H * 1.0]]); ctx.stroke();
    // sofa
    const sx0 = W * 0.33, sx1 = W * 0.67, sy = by1;
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(sx0 - W * 0.01, sy - H * 0.01, sx1 - sx0 + W * 0.02, H * 0.02);
    ctx.fillStyle = "#4f5d63"; roundRect(ctx, sx0, sy - H * 0.16, sx1 - sx0, H * 0.1, H * 0.02); ctx.fill();
    ctx.fillStyle = "#5c6b72"; roundRect(ctx, sx0 - W * 0.015, sy - H * 0.085, sx1 - sx0 + W * 0.03, H * 0.075, H * 0.015); ctx.fill();
    ctx.fillStyle = "#44525a";
    roundRect(ctx, sx0 - W * 0.03, sy - H * 0.12, W * 0.035, H * 0.11, H * 0.012); ctx.fill();
    roundRect(ctx, sx1 - W * 0.005, sy - H * 0.12, W * 0.035, H * 0.11, H * 0.012); ctx.fill();
    ctx.fillStyle = "#c8a96a"; roundRect(ctx, sx0 + W * 0.03, sy - H * 0.14, W * 0.05, H * 0.05, H * 0.01); ctx.fill();
    ctx.fillStyle = "#e5cfc4"; roundRect(ctx, sx1 - W * 0.08, sy - H * 0.14, W * 0.05, H * 0.05, H * 0.01); ctx.fill();
    // coffee table
    ctx.fillStyle = "#2a2522";
    roundRect(ctx, W * 0.4, H * 0.885, W * 0.2, H * 0.03, H * 0.008); ctx.fill();
    ctx.fillRect(W * 0.415, H * 0.91, W * 0.01, H * 0.05); ctx.fillRect(W * 0.575, H * 0.91, W * 0.01, H * 0.05);
    // plant
    ctx.fillStyle = "#cfc6b8"; roundRect(ctx, W * 0.265, by1 - H * 0.07, W * 0.04, H * 0.07, H * 0.008); ctx.fill();
    ctx.fillStyle = "#3f5a44";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(W * 0.285 + Math.sin(i * 1.7) * W * 0.02, by1 - H * 0.1 - i * H * 0.018, W * 0.018, H * 0.035, Math.sin(i) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    // floor lamp
    ctx.fillStyle = "#2a2522"; ctx.fillRect(W * 0.715, by1 - H * 0.2, W * 0.004, H * 0.2);
    ctx.beginPath(); ctx.moveTo(W * 0.7, by1 - H * 0.2); ctx.lineTo(W * 0.734, by1 - H * 0.2); ctx.lineTo(W * 0.727, by1 - H * 0.245); ctx.lineTo(W * 0.707, by1 - H * 0.245); ctx.closePath();
    ctx.fillStyle = night ? "#ffe2a8" : "#efe6d6"; ctx.fill();

    // cornice / ceiling-wall shadow line
    ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 2;
    poly(ctx, G.ceiling); ctx.stroke();

    if (night) {
      ctx.save();
      ctx.fillStyle = "rgba(8,12,24,0.62)";
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      halo(ctx, W * 0.717, by1 - H * 0.22, W * 0.12, "#ffcf7a", 0.35);
      ctx.restore();
    }
    return G;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* Light spill below the ceiling (night mode) */
  function lightSpill(ctx, quad, color, strength) {
    const map = homography(quad);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i <= 6; i++) {
      for (const v of [0.02, 0.98]) {
        const [x, y] = map(i / 6, v);
        halo(ctx, x, y, Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]) * 0.12, color, 0.12 * strength);
      }
    }
    ctx.restore();
  }

  /* Compose a ceiling onto a room/photo canvas.
     The warp is drawn into an opaque offscreen buffer first so the
     overlapping triangle edges never show up as seams. */
  let buf = null;
  function warpToBuffer(img, quad, W, H, grid) {
    if (!buf) buf = document.createElement("canvas");
    if (buf.width !== W || buf.height !== H) { buf.width = W; buf.height = H; }
    const b = buf.getContext("2d");
    b.clearRect(0, 0, W, H);
    drawWarped(b, img, quad, { grid });
    return buf;
  }
  function composeCeiling(ctx, quad, design, o = {}) {
    const { tex, glow } = renderTexture(design, o.texW || 1024, o.texH || 768);
    const grid = o.grid || 16;
    const op = o.opacity == null ? 1 : o.opacity;
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const g = o.glow == null ? 1 : o.glow;
    ctx.save();
    ctx.globalAlpha = op;
    ctx.drawImage(warpToBuffer(tex, quad, W, H, grid), 0, 0);
    ctx.restore();
    if (o.night) {
      ctx.save();
      ctx.beginPath(); quad.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
      ctx.clip();
      ctx.fillStyle = `rgba(8,12,24,${0.55 * op})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    const amount = o.night ? Math.min(1.4, g) * op : 0.35 * g * op;
    if (amount > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(1, amount);
      const wb = warpToBuffer(glow, quad, W, H, grid);
      ctx.drawImage(wb, 0, 0);
      if (amount > 1) { ctx.globalAlpha = amount - 1; ctx.drawImage(wb, 0, 0); }
      ctx.restore();
    }
    if (o.night) lightSpill(ctx, quad, design.led || "#ffc874", g);
  }

  window.Ceil = {
    patterns: P, renderTexture, drawWarped, homography, renderRoom, roomGeometry, composeCeiling,
    color: { mix, shade, rgba, luminance, hexToRgb },
  };
})();
