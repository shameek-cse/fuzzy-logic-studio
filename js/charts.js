/* ==========================================================================
   Fuzzy Logic & Inference Studio — Publication-Grade Charts (js/charts.js)
   Crisp SVG plots + High-DPI Canvas heatmaps & interactive 3D surface.
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;

  function themeColors() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark
      ? {
          bg: '#0f172a',
          panel: '#111827',
          grid: 'rgba(148,163,184,0.16)',
          axis: '#64748b',
          text: '#e2e8f0',
          muted: '#94a3b8',
          a: '#60a5fa',
          b: '#fb923c',
          res: '#2dd4bf',
          amber: '#fbbf24',
          red: '#f87171',
          green: '#34d399',
        }
      : {
          bg: '#ffffff',
          panel: '#f8fafc',
          grid: 'rgba(15,23,42,0.09)',
          axis: '#475569',
          text: '#0f172a',
          muted: '#64748b',
          a: '#1d4ed8',
          b: '#c2410c',
          res: '#0f766e',
          amber: '#b45309',
          red: '#dc2626',
          green: '#059669',
        };
  }

  /* Scientific perceptually balanced color ramps */
  function rampAcademic(t) {
    t = Math.min(1, Math.max(0, t));
    // Crisp light-alabaster -> sky -> indigo -> deep midnight
    const stops = [
      [244, 247, 251],
      [186, 218, 246],
      [96, 155, 224],
      [37, 99, 196],
      [23, 52, 128],
    ];
    return interpStops(stops, t);
  }

  function rampViridis(t) {
    t = Math.min(1, Math.max(0, t));
    const stops = [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37],
    ];
    return interpStops(stops, t);
  }

  function rampDiverging(t) {
    // t in [0, 1], 0.5 = neutral white
    t = Math.min(1, Math.max(0, t));
    const stops = [
      [185, 28, 28],
      [252, 165, 165],
      [248, 250, 252],
      [147, 197, 253],
      [29, 78, 216],
    ];
    return interpStops(stops, t);
  }

  function rampSurface(t) {
    t = Math.min(1, Math.max(0, t));
    const stops = [
      [30, 58, 138],
      [15, 118, 110],
      [16, 185, 129],
      [234, 179, 8],
      [220, 38, 38],
    ];
    return interpStops(stops, t);
  }

  function interpStops(stops, t) {
    const idx = t * (stops.length - 1);
    const lo = Math.floor(idx);
    const hi = Math.min(stops.length - 1, lo + 1);
    const f = idx - lo;
    const r = Math.round(stops[lo][0] + (stops[hi][0] - stops[lo][0]) * f);
    const g = Math.round(stops[lo][1] + (stops[hi][1] - stops[lo][1]) * f);
    const b = Math.round(stops[lo][2] + (stops[hi][2] - stops[lo][2]) * f);
    return [r, g, b];
  }

  const rgbStr = (c, a = 1) => (a < 1 ? `rgba(${c[0]},${c[1]},${c[2]},${a})` : `rgb(${c[0]},${c[1]},${c[2]})`);

  /* ------------------------------------------------------------------------
     1. SVG Continuous Line / Membership Function Plot
     ------------------------------------------------------------------------ */
  function svgLinePlot(opts) {
    const W = opts.width || 620;
    const H = opts.height || 240;
    const pad = opts.pad || { l: 46, r: 18, t: 18, b: 34 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const tc = themeColors();
    const xMin = opts.xMin ?? 0;
    const xMax = opts.xMax ?? 10;
    const yMin = opts.yMin ?? 0;
    const yMax = opts.yMax ?? 1.05;
    const xs = opts.xs;
    const sx = (x) => pad.l + ((x - xMin) / Math.max(xMax - xMin, 1e-9)) * iw;
    const sy = (y) => pad.t + ih - ((y - yMin) / Math.max(yMax - yMin, 1e-9)) * ih;

    let parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" class="plot-svg" role="img" aria-label="${opts.ariaLabel || 'Membership function plot'}">`);

    // Subtle gridlines
    const yTicks = opts.yTicks || [0, 0.25, 0.5, 0.75, 1];
    yTicks.forEach((yv) => {
      const yy = sy(yv);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${tc.grid}" stroke-width="1"/>`);
      parts.push(`<text x="${pad.l - 7}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" fill="${tc.muted}" font-size="10.5" font-family="ui-monospace, monospace">${M.fmt(yv, 2)}</text>`);
    });

    const xTickCount = opts.xTickCount || 6;
    for (let i = 0; i < xTickCount; i++) {
      const xv = xMin + (i / (xTickCount - 1)) * (xMax - xMin);
      const xx = sx(xv);
      parts.push(`<line x1="${xx.toFixed(1)}" y1="${pad.t}" x2="${xx.toFixed(1)}" y2="${H - pad.b}" stroke="${tc.grid}" stroke-width="1"/>`);
      parts.push(`<text x="${xx.toFixed(1)}" y="${H - pad.b + 15}" text-anchor="middle" fill="${tc.muted}" font-size="10.5" font-family="ui-monospace, monospace">${M.fmt(xv, 1)}</text>`);
    }

    // Optional shaded horizontal bands (e.g., α-cut intervals)
    if (opts.intervals && opts.intervals.length) {
      opts.intervals.forEach(([a, b]) => {
        const x1 = sx(a);
        const x2 = Math.max(x1 + 2, sx(b));
        parts.push(`<rect x="${x1.toFixed(1)}" y="${sy(yMax).toFixed(1)}" width="${(x2 - x1).toFixed(1)}" height="${(sy(yMin) - sy(yMax)).toFixed(1)}" fill="${opts.intervalColor || tc.amber}" opacity="0.12"/>`);
        parts.push(`<line x1="${x1.toFixed(1)}" y1="${sy(0).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${sy(0).toFixed(1)}" stroke="${opts.intervalColor || tc.amber}" stroke-width="4" stroke-linecap="round"/>`);
      });
    }

    // Series fills first, then strokes
    (opts.series || []).forEach((s) => {
      if (!s.fill) return;
      const d = [];
      for (let i = 0; i < xs.length; i++) {
        const cmd = i === 0 ? 'M' : 'L';
        d.push(`${cmd}${sx(xs[i]).toFixed(1)},${sy(s.ys[i]).toFixed(1)}`);
      }
      d.push(`L${sx(xs[xs.length - 1]).toFixed(1)},${sy(0).toFixed(1)}`);
      d.push(`L${sx(xs[0]).toFixed(1)},${sy(0).toFixed(1)}Z`);
      parts.push(`<path d="${d.join(' ')}" fill="${s.fill}" opacity="${s.fillOpacity ?? 0.2}"/>`);
    });

    (opts.series || []).forEach((s) => {
      const d = [];
      for (let i = 0; i < xs.length; i++) {
        d.push(`${i === 0 ? 'M' : 'L'}${sx(xs[i]).toFixed(1)},${sy(s.ys[i]).toFixed(1)}`);
      }
      parts.push(
        `<path d="${d.join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.width ?? 2.2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`
      );
    });

    // Optional horizontal threshold line (e.g. α-cut)
    if (opts.hLine) {
      const yy = sy(opts.hLine.y);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${opts.hLine.color || tc.amber}" stroke-width="1.6" stroke-dasharray="5,4"/>`);
      if (opts.hLine.label) {
        parts.push(`<text x="${W - pad.r - 4}" y="${(yy - 5).toFixed(1)}" text-anchor="end" fill="${opts.hLine.color || tc.amber}" font-size="10.5" font-weight="600" font-family="ui-monospace, monospace">${opts.hLine.label}</text>`);
      }
    }

    // Optional vertical markers (e.g. crisp inputs, centroid, bisector)
    (opts.vLines || []).forEach((vl) => {
      const xx = sx(vl.x);
      parts.push(`<line x1="${xx.toFixed(1)}" y1="${pad.t}" x2="${xx.toFixed(1)}" y2="${H - pad.b}" stroke="${vl.color}" stroke-width="${vl.width || 1.8}" ${vl.dash ? `stroke-dasharray="${vl.dash}"` : ''}/>`);
      if (vl.label) {
        const yPos = vl.labelY ?? pad.t + 11;
        const anchor = xx > W - 90 ? 'end' : xx < pad.l + 55 ? 'start' : 'middle';
        parts.push(`<rect x="${(anchor === 'middle' ? xx - 34 : anchor === 'end' ? xx - 68 : xx + 2).toFixed(1)}" y="${(yPos - 10).toFixed(1)}" width="68" height="14" rx="3" fill="${tc.bg}" opacity="0.88"/>`);
        parts.push(`<text x="${(anchor === 'end' ? xx - 4 : anchor === 'start' ? xx + 5 : xx).toFixed(1)}" y="${(yPos + 1).toFixed(1)}" text-anchor="${anchor}" fill="${vl.color}" font-size="10" font-weight="700" font-family="ui-monospace, monospace">${vl.label}</text>`);
      }
    });

    // Optional intersection dots
    (opts.dots || []).forEach((pt) => {
      const xx = sx(pt.x);
      const yy = sy(pt.y);
      parts.push(`<circle cx="${xx.toFixed(1)}" cy="${yy.toFixed(1)}" r="${pt.r || 4.2}" fill="${pt.color}" stroke="${tc.bg}" stroke-width="1.6"/>`);
      if (pt.label) {
        parts.push(`<text x="${(xx + 7).toFixed(1)}" y="${(yy - 5).toFixed(1)}" fill="${pt.color}" font-size="10" font-weight="700" font-family="ui-monospace, monospace">${pt.label}</text>`);
      }
    });

    // Optional fulcrum triangle (for Centroid)
    if (opts.fulcrum !== undefined) {
      const xx = sx(opts.fulcrum);
      const yb = sy(0);
      parts.push(`<polygon points="${xx.toFixed(1)},${yb.toFixed(1)} ${(xx - 6).toFixed(1)},${(yb + 9).toFixed(1)} ${(xx + 6).toFixed(1)},${(yb + 9).toFixed(1)}" fill="${tc.res}"/>`);
    }

    // Axes frame
    parts.push(`<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);
    parts.push(`<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);

    // Axis titles
    if (opts.xLabel) {
      parts.push(`<text x="${pad.l + iw / 2}" y="${H - 5}" text-anchor="middle" fill="${tc.text}" font-size="11" font-weight="600">${opts.xLabel}</text>`);
    }
    if (opts.yLabel) {
      parts.push(`<text x="13" y="${pad.t + ih / 2}" text-anchor="middle" fill="${tc.text}" font-size="11" font-weight="600" transform="rotate(-90 13 ${pad.t + ih / 2})">${opts.yLabel}</text>`);
    }

    parts.push('</svg>');
    return parts.join('');
  }

  /* ------------------------------------------------------------------------
     2. SVG Discrete Grouped Bar / Lollipop Chart
     ------------------------------------------------------------------------ */
  function svgDiscreteChart(opts) {
    const W = opts.width || 620;
    const H = opts.height || 235;
    const pad = { l: 46, r: 18, t: 22, b: 36 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const tc = themeColors();
    const labels = opts.labels || [];
    const series = opts.series || [];
    const n = labels.length || 1;
    const k = series.length || 1;
    const sy = (y) => pad.t + ih - y * ih;

    let parts = [`<svg viewBox="0 0 ${W} ${H}" class="plot-svg" role="img" aria-label="${opts.ariaLabel || 'Discrete fuzzy set chart'}">`];
    [0, 0.25, 0.5, 0.75, 1].forEach((yv) => {
      const yy = sy(yv);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${tc.grid}" stroke-width="1"/>`);
      parts.push(`<text x="${pad.l - 7}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" fill="${tc.muted}" font-size="10.5" font-family="ui-monospace, monospace">${M.fmt(yv, 2)}</text>`);
    });

    const groupW = iw / n;
    const barW = Math.min(28, (groupW * 0.72) / k);
    for (let i = 0; i < n; i++) {
      const cx = pad.l + (i + 0.5) * groupW;
      const startX = cx - (k * barW) / 2;
      series.forEach((s, si) => {
        const val = M.clamp01(s.values[i] ?? 0);
        const bx = startX + si * barW + 1;
        const bw = Math.max(4, barW - 2);
        const by = sy(val);
        const bh = Math.max(0, sy(0) - by);
        if (s.outline) {
          parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="none" stroke="${s.color}" stroke-width="1.8" stroke-dasharray="3,2"/>`);
        } else {
          parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${s.color}" opacity="${s.opacity ?? 0.88}"/>`);
        }
        if (val > 0.04 || k <= 2) {
          parts.push(`<text x="${(bx + bw / 2).toFixed(1)}" y="${(by - 4).toFixed(1)}" text-anchor="middle" fill="${tc.text}" font-size="9.5" font-family="ui-monospace, monospace">${M.fmt(val, 2)}</text>`);
        }
      });
      parts.push(`<text x="${cx.toFixed(1)}" y="${H - pad.b + 16}" text-anchor="middle" fill="${tc.text}" font-size="11.5" font-weight="600">${labels[i]}</text>`);
    }

    if (opts.alpha !== undefined) {
      const yy = sy(opts.alpha);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${tc.amber}" stroke-width="1.6" stroke-dasharray="5,4"/>`);
      parts.push(`<rect x="${(W - pad.r - 58).toFixed(1)}" y="${Math.max(2, yy - 18).toFixed(1)}" width="56" height="14" rx="3" fill="${tc.bg}" opacity="0.92"/>`);
      parts.push(`<text x="${W - pad.r - 4}" y="${Math.max(12, yy - 8).toFixed(1)}" text-anchor="end" fill="${tc.amber}" font-size="10" font-weight="700" font-family="ui-monospace, monospace">α = ${M.fmt(opts.alpha, 2)}</text>`);
    }

    parts.push(`<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);
    parts.push(`<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);
    parts.push('</svg>');
    return parts.join('');
  }

  /* ------------------------------------------------------------------------
     3. High-DPI Canvas Heatmap (implications, tautologies, FIS control map)
     ------------------------------------------------------------------------ */
  function drawHeatmap(canvas, opts) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = opts.width || canvas.clientWidth || 320;
    const H = opts.height || 240;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const tc = themeColors();
    const pad = opts.pad || { l: 44, r: 48, t: 16, b: 36 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;

    ctx.fillStyle = tc.bg;
    ctx.fillRect(0, 0, W, H);

    const Z = opts.Z; // rows = y (bottom->top if yAsc), cols = x
    const ny = Z.length;
    const nx = Z[0].length;
    const zMin = opts.zMin ?? 0;
    const zMax = opts.zMax ?? 1;
    const span = Math.max(zMax - zMin, 1e-9);
    const ramp =
      opts.ramp === 'diverging'
        ? rampDiverging
        : opts.ramp === 'viridis'
        ? rampViridis
        : opts.ramp === 'surface'
        ? rampSurface
        : rampAcademic;

    const cw = iw / nx;
    const ch = ih / ny;
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const val = Z[j][i];
        const t = (val - zMin) / span;
        ctx.fillStyle = rgbStr(ramp(t));
        const px = pad.l + i * cw;
        const py = opts.originBottom !== false ? pad.t + (ny - 1 - j) * ch : pad.t + j * ch;
        ctx.fillRect(px, py, cw + 0.6, ch + 0.6);
      }
    }

    // Border
    ctx.strokeStyle = tc.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, iw, ih);

    // Optional crosshair marker
    if (opts.marker) {
      const mx = pad.l + ((opts.marker.x - opts.xMin) / Math.max(opts.xMax - opts.xMin, 1e-9)) * iw;
      const my =
        opts.originBottom !== false
          ? pad.t + ih - ((opts.marker.y - opts.yMin) / Math.max(opts.yMax - opts.yMin, 1e-9)) * ih
          : pad.t + ((opts.marker.y - opts.yMin) / Math.max(opts.yMax - opts.yMin, 1e-9)) * ih;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(mx - 10, my);
      ctx.lineTo(mx + 10, my);
      ctx.moveTo(mx, my - 10);
      ctx.lineTo(mx, my + 10);
      ctx.stroke();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Ticks
    ctx.fillStyle = tc.muted;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    const xMin = opts.xMin ?? 0;
    const xMax = opts.xMax ?? 1;
    const yMin = opts.yMin ?? 0;
    const yMax = opts.yMax ?? 1;
    for (let k = 0; k <= 4; k++) {
      const fx = k / 4;
      ctx.fillText(M.fmt(xMin + fx * (xMax - xMin), 1), pad.l + fx * iw, H - pad.b + 14);
    }
    ctx.textAlign = 'right';
    for (let k = 0; k <= 4; k++) {
      const fy = k / 4;
      const val = yMin + fy * (yMax - yMin);
      const yy = opts.originBottom !== false ? pad.t + ih - fy * ih : pad.t + fy * ih;
      ctx.fillText(M.fmt(val, 1), pad.l - 6, yy + 3);
    }

    // Axis labels
    ctx.fillStyle = tc.text;
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (opts.xLabel) ctx.fillText(opts.xLabel, pad.l + iw / 2, H - 5);
    if (opts.yLabel) {
      ctx.save();
      ctx.translate(12, pad.t + ih / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(opts.yLabel, 0, 0);
      ctx.restore();
    }

    // Colorbar
    const bx = W - pad.r + 12;
    const bw = 11;
    for (let py = 0; py < ih; py++) {
      const t = 1 - py / ih;
      ctx.fillStyle = rgbStr(ramp(t));
      ctx.fillRect(bx, pad.t + py, bw, 1.5);
    }
    ctx.strokeStyle = tc.axis;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(bx, pad.t, bw, ih);
    ctx.fillStyle = tc.muted;
    ctx.font = '9.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(M.fmt(zMax, 1), bx + bw + 3, pad.t + 6);
    ctx.fillText(M.fmt((zMax + zMin) / 2, 1), bx + bw + 3, pad.t + ih / 2 + 3);
    ctx.fillText(M.fmt(zMin, 1), bx + bw + 3, pad.t + ih + 2);
  }

  /* ------------------------------------------------------------------------
     4. Interactive 3D Rotatable Control Surface (HTML5 Canvas)
     ------------------------------------------------------------------------ */
  function attach3DSurface(canvas, opts) {
    if (!canvas) return null;
    const state = {
      yaw: opts.yaw ?? -0.68,
      pitch: opts.pitch ?? 0.56,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };

    function render() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = opts.width || canvas.clientWidth || 560;
      const H = opts.height || 340;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tc = themeColors();
      ctx.fillStyle = tc.bg;
      ctx.fillRect(0, 0, W, H);

      const { Z, x1s, x2s, zMin, zMax } = opts;
      const N = Z.length;
      const xMin = x1s[0];
      const xMax = x1s[x1s.length - 1];
      const yMin = x2s[0];
      const yMax = x2s[x2s.length - 1];
      const zSpan = Math.max(zMax - zMin, 1e-6);

      const cy = Math.cos(state.yaw);
      const sy = Math.sin(state.yaw);
      const cp = Math.cos(state.pitch);
      const sp = Math.sin(state.pitch);
      const scale = Math.min(W, H) * 0.44;
      const cx0 = W * 0.5;
      const cy0 = H * 0.56;

      function proj(nx, ny, nz) {
        // nx, ny in [-1, 1], nz in [0, 1]
        const zc = (nz - 0.5) * 1.15;
        const rx = nx * cy - ny * sy;
        const ry = nx * sy + ny * cy;
        const ryy = ry * sp + zc * cp;
        const depth = ry * cp - zc * sp + 4.0;
        const f = 3.2 / depth;
        return {
          x: cx0 + rx * scale * f,
          y: cy0 - ryy * scale * f,
          depth,
        };
      }

      // Draw base floor grid
      ctx.strokeStyle = tc.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 4; g++) {
        const t = -1 + (g / 4) * 2;
        const a1 = proj(t, -1, 0);
        const a2 = proj(t, 1, 0);
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x, a2.y);
        ctx.stroke();

        const b1 = proj(-1, t, 0);
        const b2 = proj(1, t, 0);
        ctx.beginPath();
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.stroke();
      }

      // Collect quads sorted back-to-front (painter's algorithm)
      const quads = [];
      for (let j = 0; j < N - 1; j++) {
        const ny0 = -1 + (j / (N - 1)) * 2;
        const ny1 = -1 + ((j + 1) / (N - 1)) * 2;
        for (let i = 0; i < N - 1; i++) {
          const nx0 = -1 + (i / (N - 1)) * 2;
          const nx1 = -1 + ((i + 1) / (N - 1)) * 2;
          const z00 = (Z[j][i] - zMin) / zSpan;
          const z10 = (Z[j][i + 1] - zMin) / zSpan;
          const z11 = (Z[j + 1][i + 1] - zMin) / zSpan;
          const z01 = (Z[j + 1][i] - zMin) / zSpan;
          const p00 = proj(nx0, ny0, z00);
          const p10 = proj(nx1, ny0, z10);
          const p11 = proj(nx1, ny1, z11);
          const p01 = proj(nx0, ny1, z01);
          const avgDepth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
          const avgZ = (z00 + z10 + z11 + z01) * 0.25;
          quads.push({ p00, p10, p11, p01, avgDepth, avgZ });
        }
      }
      quads.sort((a, b) => b.avgDepth - a.avgDepth);

      quads.forEach((q) => {
        ctx.beginPath();
        ctx.moveTo(q.p00.x, q.p00.y);
        ctx.lineTo(q.p10.x, q.p10.y);
        ctx.lineTo(q.p11.x, q.p11.y);
        ctx.lineTo(q.p01.x, q.p01.y);
        ctx.closePath();
        ctx.fillStyle = rgbStr(rampSurface(q.avgZ), 0.92);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.18)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      });

      // Draw axis edges & labels
      const o = proj(-1, -1, 0);
      const ax = proj(1, -1, 0);
      const ay = proj(-1, 1, 0);
      const az = proj(-1, -1, 1);
      ctx.strokeStyle = tc.axis;
      ctx.lineWidth = 1.3;
      [[o, ax], [o, ay], [o, az]].forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });

      ctx.fillStyle = tc.text;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      const lx = proj(0, -1.18, 0);
      ctx.fillText(`${opts.xLabel || 'x'} [${M.fmt(xMin, 0)}–${M.fmt(xMax, 0)}]`, lx.x, lx.y + 4);
      const ly = proj(-1.22, 0.15, 0);
      ctx.fillText(`${opts.yLabel || 'y'} [${M.fmt(yMin, 0)}–${M.fmt(yMax, 0)}]`, ly.x, ly.y + 4);
      const lz = proj(-1.05, -1.05, 1.12);
      ctx.fillText(`${opts.zLabel || 'z'} [${M.fmt(zMin, 0)}–${M.fmt(zMax, 0)}]`, lz.x, lz.y);

      // Marker pin at current (x0, y0, z*)
      if (opts.marker) {
        const mnx = -1 + ((opts.marker.x - xMin) / Math.max(xMax - xMin, 1e-9)) * 2;
        const mny = -1 + ((opts.marker.y - yMin) / Math.max(yMax - yMin, 1e-9)) * 2;
        const mnz = (opts.marker.z - zMin) / zSpan;
        const base = proj(mnx, mny, 0);
        const top = proj(mnx, mny, mnz);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(top.x, top.y, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }

    canvas.style.cursor = 'grab';
    canvas.onpointerdown = (e) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    canvas.onpointermove = (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.yaw += dx * 0.01;
      state.pitch = Math.max(0.18, Math.min(1.42, state.pitch + dy * 0.009));
      render();
    };
    canvas.onpointerup = () => {
      state.dragging = false;
      canvas.style.cursor = 'grab';
    };

    render();
    return {
      render,
      setAngles(yaw, pitch) {
        state.yaw = yaw;
        state.pitch = pitch;
        render();
      },
      reset() {
        state.yaw = -0.68;
        state.pitch = 0.56;
        render();
      },
    };
  }

  /* ------------------------------------------------------------------------
     5. SVG Singleton / Impulse Stem Plot (Sugeno FIS)
     ------------------------------------------------------------------------ */
  function svgStemPlot(opts) {
    const W = opts.width || 560;
    const H = opts.height || 220;
    const pad = { l: 46, r: 20, t: 22, b: 36 };
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const tc = themeColors();
    const xMin = opts.xMin ?? 0;
    const xMax = opts.xMax ?? 30;
    const sx = (x) => pad.l + ((Math.min(xMax, Math.max(xMin, x)) - xMin) / Math.max(xMax - xMin, 1e-9)) * iw;
    const sy = (y) => pad.t + ih - M.clamp01(y) * ih;

    let parts = [`<svg viewBox="0 0 ${W} ${H}" class="plot-svg" role="img" aria-label="Sugeno singleton output plot">`];
    [0, 0.25, 0.5, 0.75, 1].forEach((yv) => {
      const yy = sy(yv);
      parts.push(`<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="${tc.grid}" stroke-width="1"/>`);
      parts.push(`<text x="${pad.l - 7}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" fill="${tc.muted}" font-size="10.5" font-family="ui-monospace, monospace">${M.fmt(yv, 2)}</text>`);
    });
    for (let i = 0; i <= 5; i++) {
      const xv = xMin + (i / 5) * (xMax - xMin);
      const xx = sx(xv);
      parts.push(`<text x="${xx.toFixed(1)}" y="${H - pad.b + 15}" text-anchor="middle" fill="${tc.muted}" font-size="10.5" font-family="ui-monospace, monospace">${M.fmt(xv, 1)}</text>`);
    }

    (opts.stems || []).forEach((st) => {
      const xx = sx(st.z);
      const yy = sy(st.w);
      parts.push(`<line x1="${xx.toFixed(1)}" y1="${sy(0).toFixed(1)}" x2="${xx.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="${st.color}" stroke-width="3.2" stroke-linecap="round"/>`);
      parts.push(`<circle cx="${xx.toFixed(1)}" cy="${yy.toFixed(1)}" r="4.5" fill="${st.color}" stroke="${tc.bg}" stroke-width="1.5"/>`);
      if (st.w > 0.02) {
        parts.push(`<text x="${xx.toFixed(1)}" y="${(yy - 8).toFixed(1)}" text-anchor="middle" fill="${tc.text}" font-size="9.5" font-weight="700" font-family="ui-monospace, monospace">${st.label}</text>`);
      }
    });

    // Weighted average vertical line
    if (opts.output !== undefined) {
      const ox = sx(opts.output);
      parts.push(`<line x1="${ox.toFixed(1)}" y1="${pad.t}" x2="${ox.toFixed(1)}" y2="${H - pad.b}" stroke="${tc.res}" stroke-width="2.2" stroke-dasharray="6,3"/>`);
      parts.push(`<polygon points="${ox.toFixed(1)},${sy(0).toFixed(1)} ${(ox - 6).toFixed(1)},${(sy(0) + 9).toFixed(1)} ${(ox + 6).toFixed(1)},${(sy(0) + 9).toFixed(1)}" fill="${tc.res}"/>`);
      parts.push(`<text x="${ox.toFixed(1)}" y="${pad.t - 6}" text-anchor="middle" fill="${tc.res}" font-size="10.5" font-weight="700" font-family="ui-monospace, monospace">z* = ${M.fmt(opts.output, 2)}</text>`);
    }

    parts.push(`<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);
    parts.push(`<line x1="${pad.l}" y1="${H - pad.b}" x2="${W - pad.r}" y2="${H - pad.b}" stroke="${tc.axis}" stroke-width="1.2"/>`);
    if (opts.xLabel) {
      parts.push(`<text x="${pad.l + iw / 2}" y="${H - 5}" text-anchor="middle" fill="${tc.text}" font-size="11" font-weight="600">${opts.xLabel}</text>`);
    }
    if (opts.yLabel) {
      parts.push(`<text x="13" y="${pad.t + ih / 2}" text-anchor="middle" fill="${tc.text}" font-size="11" font-weight="600" transform="rotate(-90 13 ${pad.t + ih / 2})">${opts.yLabel}</text>`);
    }
    parts.push('</svg>');
    return parts.join('');
  }

  global.FuzzyCharts = {
    themeColors,
    rampAcademic,
    rampViridis,
    rampDiverging,
    rampSurface,
    rgbStr,
    svgLinePlot,
    svgDiscreteChart,
    drawHeatmap,
    attach3DSurface,
    svgStemPlot,
  };
})(window);
