/* ==========================================================================
   Module 1: Classical vs. Fuzzy Set Operations (js/mod-sets.js)
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;
  const L = global.FuzzyLatex;
  const C = global.FuzzyCharts;

  const PRESETS = {
    discrete_tall: {
      name: 'Tall vs. Short (Discrete)',
      mode: 'discrete',
      labels: ['x₁ (150)', 'x₂ (165)', 'x₃ (175)', 'x₄ (185)', 'x₅ (195)'],
      shortLabels: ['x_1', 'x_2', 'x_3', 'x_4', 'x_5'],
      A: [0.05, 0.25, 0.6, 0.85, 1.0],
      B: [1.0, 0.8, 0.4, 0.15, 0.0],
    },
    discrete_zadeh: {
      name: 'Classic Zadeh Demo',
      mode: 'discrete',
      labels: ['x₁', 'x₂', 'x₃', 'x₄', 'x₅'],
      shortLabels: ['x_1', 'x_2', 'x_3', 'x_4', 'x_5'],
      A: [0.2, 0.5, 0.8, 1.0, 0.4],
      B: [0.6, 0.5, 0.3, 0.7, 0.9],
    },
    discrete_boundary: {
      name: 'Maximum Fuzziness (μ = 0.5)',
      mode: 'discrete',
      labels: ['x₁', 'x₂', 'x₃', 'x₄', 'x₅'],
      shortLabels: ['x_1', 'x_2', 'x_3', 'x_4', 'x_5'],
      A: [0.5, 0.5, 0.5, 0.5, 0.5],
      B: [0.0, 0.25, 0.5, 0.75, 1.0],
    },
    cont_tri_trap: {
      name: 'Triangular vs. Trapezoidal (Cont.)',
      mode: 'continuous',
      xMin: 0,
      xMax: 10,
      mfA: { type: 'trimf', params: [1.5, 4.5, 7.5] },
      mfB: { type: 'trapmf', params: [3.5, 5.5, 8, 9.5] },
    },
    cont_gauss: {
      name: 'Dual Gaussians (Cont.)',
      mode: 'continuous',
      xMin: 0,
      xMax: 10,
      mfA: { type: 'gaussmf', params: [3.8, 1.4] },
      mfB: { type: 'gaussmf', params: [6.4, 1.2] },
    },
  };

  function defaultState() {
    return {
      presetId: 'discrete_zadeh',
      mode: 'discrete',
      op: 'union',
      alpha: 0.5,
      crispThreshold: 0.5,
      axiomPair: 'zadeh',
      labels: ['x₁', 'x₂', 'x₃', 'x₄', 'x₅'],
      shortLabels: ['x_1', 'x_2', 'x_3', 'x_4', 'x_5'],
      A: [0.2, 0.5, 0.8, 1.0, 0.4],
      B: [0.6, 0.5, 0.3, 0.7, 0.9],
      xMin: 0,
      xMax: 10,
      mfA: { type: 'trimf', params: [1.5, 4.5, 7.5] },
      mfB: { type: 'trapmf', params: [3.5, 5.5, 8, 9.5] },
    };
  }

  function applyPreset(state, id) {
    const p = PRESETS[id];
    if (!p) return;
    state.presetId = id;
    state.mode = p.mode;
    if (p.mode === 'discrete') {
      state.labels = p.labels.slice();
      state.shortLabels = p.shortLabels.slice();
      state.A = p.A.slice();
      state.B = p.B.slice();
    } else {
      state.xMin = p.xMin;
      state.xMax = p.xMax;
      state.mfA = { type: p.mfA.type, params: p.mfA.params.slice() };
      state.mfB = { type: p.mfB.type, params: p.mfB.params.slice() };
    }
  }

  function computeData(s) {
    const opObj = M.SET_OPS[s.op] || M.SET_OPS.union;
    const pairObj = M.TNORM_PAIRS[s.axiomPair] || M.TNORM_PAIRS.zadeh;
    if (s.mode === 'discrete') {
      const n = s.A.length;
      const Ac = s.A.map((v) => (v >= s.crispThreshold ? 1 : 0));
      const Bc = s.B.map((v) => (v >= s.crispThreshold ? 1 : 0));
      const resFuzzy = s.A.map((a, i) => M.round(opObj.fn(a, s.B[i]), 4));
      const resCrisp = Ac.map((a, i) => M.round(opObj.fn(a, Bc[i]), 4));
      const lemFuzzy = s.A.map((a) => M.round(pairObj.tconorm(a, 1 - a), 4));
      const lncFuzzy = s.A.map((a) => M.round(pairObj.tnorm(a, 1 - a), 4));
      const lemCrisp = Ac.map((a) => M.round(pairObj.tconorm(a, 1 - a), 4));
      const lncCrisp = Ac.map((a) => M.round(pairObj.tnorm(a, 1 - a), 4));
      const gap = s.A.map((_, i) => M.round(1 - lemFuzzy[i], 4));
      const mA = M.setMetricsDiscrete(s.labels, s.A, s.alpha);
      const mB = M.setMetricsDiscrete(s.labels, s.B, s.alpha);
      const mR = M.setMetricsDiscrete(s.labels, resFuzzy, s.alpha);
      return { opObj, pairObj, Ac, Bc, resFuzzy, resCrisp, lemFuzzy, lncFuzzy, lemCrisp, lncCrisp, gap, mA, mB, mR };
    } else {
      const xs = M.sampleDomain(s.xMin, s.xMax, 401);
      const ysA = xs.map((x) => M.evalMF(s.mfA, x));
      const ysB = xs.map((x) => M.evalMF(s.mfB, x));
      const Ac = ysA.map((v) => (v >= s.crispThreshold ? 1 : 0));
      const Bc = ysB.map((v) => (v >= s.crispThreshold ? 1 : 0));
      const resFuzzy = ysA.map((a, i) => opObj.fn(a, ysB[i]));
      const resCrisp = Ac.map((a, i) => opObj.fn(a, Bc[i]));
      const lemFuzzy = ysA.map((a) => pairObj.tconorm(a, 1 - a));
      const lncFuzzy = ysA.map((a) => pairObj.tnorm(a, 1 - a));
      const gap = lemFuzzy.map((v) => 1 - v);
      const mA = M.setMetricsContinuous(xs, ysA, s.alpha);
      const mB = M.setMetricsContinuous(xs, ysB, s.alpha);
      const mR = M.setMetricsContinuous(xs, resFuzzy, s.alpha);
      return { opObj, pairObj, xs, ysA, ysB, Ac, Bc, resFuzzy, resCrisp, lemFuzzy, lncFuzzy, gap, mA, mB, mR };
    }
  }

  function renderMFControls(which, mf, s, err) {
    const type = mf.type;
    const label = which === 'A' ? 'Set A (Primary)' : 'Set B (Secondary)';
    const colorClass = which === 'A' ? 'dot-a' : 'dot-b';
    const paramNames = type === 'trimf' ? ['a', 'b', 'c'] : type === 'trapmf' ? ['a', 'b', 'c', 'd'] : ['c (mean)', 'σ (std)'];
    const inputs = mf.params
      .map((v, idx) => {
        const min = type === 'gaussmf' && idx === 1 ? 0.1 : s.xMin;
        const max = type === 'gaussmf' && idx === 1 ? 5 : s.xMax;
        return `
          <label class="param-field">
            <span>${paramNames[idx]}</span>
            <input type="number" step="0.1" min="${min}" max="${max}" value="${M.fmt(v, 2)}" data-mf="${which}" data-idx="${idx}" />
          </label>`;
      })
      .join('');
    return `
      <div class="mf-editor">
        <div class="mf-editor-head">
          <span class="legend-chip"><i class="swatch ${colorClass}"></i>${label}</span>
          <select data-mf-type="${which}" class="select-sm">
            <option value="trimf" ${type === 'trimf' ? 'selected' : ''}>Triangular</option>
            <option value="trapmf" ${type === 'trapmf' ? 'selected' : ''}>Trapezoidal</option>
            <option value="gaussmf" ${type === 'gaussmf' ? 'selected' : ''}>Gaussian</option>
          </select>
        </div>
        <div class="param-grid">${inputs}</div>
        ${err ? `<div class="validation-msg">${L.esc(err)}</div>` : ''}
        <div class="mf-formula-mini">${L.renderTex(M.mfFormulaLatex(mf, which), false)}</div>
      </div>`;
  }

  function fmtIntervalList(arr) {
    if (!arr.length) return '∅';
    return arr.map(([a, b]) => `[${M.fmt(a, 2)}, ${M.fmt(b, 2)}]`).join(' ∪ ');
  }

  function render(container, state, api) {
    const errA = state.mode === 'continuous' ? M.validateMF(state.mfA) : null;
    const errB = state.mode === 'continuous' ? M.validateMF(state.mfB) : null;
    const D = computeData(state);
    const tc = C.themeColors();

    const opButtons = Object.values(M.SET_OPS)
      .map(
        (o) =>
          `<button type="button" class="pill-btn ${state.op === o.id ? 'active' : ''}" data-op="${o.id}">${L.esc(o.label)} <span class="pill-sym">${L.esc(o.symbol)}</span></button>`
      )
      .join('');

    let editorHtml = '';
    if (state.mode === 'discrete') {
      const rows = state.labels
        .map(
          (lbl, i) => `
          <tr>
            <td><input type="text" class="tbl-label-input" value="${L.esc(lbl)}" data-disc-lbl="${i}" aria-label="Label ${i + 1}"/></td>
            <td>
              <div class="inline-slider">
                <input type="range" min="0" max="1" step="0.05" value="${state.A[i]}" data-disc-set="A" data-i="${i}"/>
                <input type="number" min="0" max="1" step="0.05" value="${M.fmt(state.A[i], 2)}" data-disc-set="A" data-i="${i}" class="num-xs"/>
              </div>
            </td>
            <td>
              <div class="inline-slider">
                <input type="range" min="0" max="1" step="0.05" value="${state.B[i]}" data-disc-set="B" data-i="${i}"/>
                <input type="number" min="0" max="1" step="0.05" value="${M.fmt(state.B[i], 2)}" data-disc-set="B" data-i="${i}" class="num-xs"/>
              </div>
            </td>
            <td class="mono muted">${D.Ac[i]} / ${D.Bc[i]}</td>
            <td class="mono bold color-res">${M.fmt(D.resFuzzy[i], 2)}</td>
            <td class="mono">${D.resCrisp[i]}</td>
          </tr>`
        )
        .join('');
      editorHtml = `
        <div class="card">
          <div class="card-head">
            <h3>Discrete Universe Editor</h3>
            <div class="btn-group">
              <button type="button" class="btn-xs" id="sets-add-elem" ${state.A.length >= 8 ? 'disabled' : ''}>+ Element</button>
              <button type="button" class="btn-xs" id="sets-rem-elem" ${state.A.length <= 3 ? 'disabled' : ''}>− Element</button>
              <button type="button" class="btn-xs" id="sets-crisp-a">Snap A Crisp</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Element x</th>
                  <th>Fuzzy μ<sub>A</sub>(x)</th>
                  <th>Fuzzy μ<sub>B</sub>(x)</th>
                  <th>Crisp A<sub>c</sub> / B<sub>c</sub></th>
                  <th>Fuzzy ${L.esc(D.opObj.symbol)}</th>
                  <th>Crisp Result</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>`;
    } else {
      editorHtml = `
        <div class="card">
          <div class="card-head">
            <h3>Continuous Membership Functions</h3>
            <div class="domain-inputs">
              <label>Domain [<input type="number" id="sets-xmin" value="${state.xMin}" class="num-xs"/> , <input type="number" id="sets-xmax" value="${state.xMax}" class="num-xs"/>]</label>
            </div>
          </div>
          <div class="grid-2">
            ${renderMFControls('A', state.mfA, state, errA)}
            ${renderMFControls('B', state.mfB, state, errB)}
          </div>
        </div>`;
    }

    // Main visualization plots
    const plotFuzzyHtml =
      state.mode === 'discrete'
        ? C.svgDiscreteChart({
            labels: state.labels,
            alpha: state.alpha,
            series: [
              { values: state.A, color: tc.a },
              ...(D.opObj.unary ? [] : [{ values: state.B, color: tc.b }]),
              { values: D.resFuzzy, color: tc.res },
            ],
            ariaLabel: 'Fuzzy set operation chart',
          })
        : C.svgLinePlot({
            xs: D.xs,
            xMin: state.xMin,
            xMax: state.xMax,
            xLabel: 'Universe x',
            yLabel: 'Membership μ(x)',
            hLine: { y: state.alpha, color: tc.amber, label: `α = ${M.fmt(state.alpha, 2)}` },
            intervals: D.mA.alphaWeak,
            intervalColor: tc.amber,
            series: [
              { ys: D.ysA, color: tc.a, width: 1.9, dash: '4,3' },
              ...(D.opObj.unary ? [] : [{ ys: D.ysB, color: tc.b, width: 1.9, dash: '4,3' }]),
              { ys: D.resFuzzy, color: tc.res, width: 2.8, fill: tc.res, fillOpacity: 0.2 },
            ],
          });

    const plotCrispHtml =
      state.mode === 'discrete'
        ? C.svgDiscreteChart({
            labels: state.labels,
            series: [
              { values: D.Ac, color: tc.a, outline: true },
              ...(D.opObj.unary ? [] : [{ values: D.Bc, color: tc.b, outline: true }]),
              { values: D.resCrisp, color: tc.res },
            ],
            ariaLabel: 'Crisp set operation chart',
          })
        : C.svgLinePlot({
            xs: D.xs,
            xMin: state.xMin,
            xMax: state.xMax,
            xLabel: 'Universe x',
            yLabel: 'Characteristic χ(x)',
            series: [
              { ys: D.Ac, color: tc.a, width: 1.6, dash: '4,3' },
              ...(D.opObj.unary ? [] : [{ ys: D.Bc, color: tc.b, width: 1.6, dash: '4,3' }]),
              { ys: D.resCrisp, color: tc.res, width: 2.6, fill: tc.res, fillOpacity: 0.18 },
            ],
          });

    // LEM & LNC chart
    const lemPlotHtml =
      state.mode === 'discrete'
        ? C.svgDiscreteChart({
            labels: state.labels,
            series: [
              { values: D.lemFuzzy, color: tc.a },
              { values: D.lncFuzzy, color: tc.red },
              { values: D.gap, color: tc.amber, outline: true },
            ],
            ariaLabel: 'Law of excluded middle and non-contradiction chart',
          })
        : C.svgLinePlot({
            xs: D.xs,
            xMin: state.xMin,
            xMax: state.xMax,
            xLabel: 'Universe x',
            yLabel: 'Truth / Membership',
            hLine: { y: 1, color: tc.green, label: 'Classical A∪A′ = 1' },
            series: [
              { ys: D.lemFuzzy, color: tc.a, width: 2.5, fill: tc.a, fillOpacity: 0.12 },
              { ys: D.lncFuzzy, color: tc.red, width: 2.4, fill: tc.red, fillOpacity: 0.14 },
              { ys: D.gap, color: tc.amber, width: 1.7, dash: '5,3' },
            ],
          });

    const maxGap = Math.max(...D.gap);
    const maxLnc = Math.max(...D.lncFuzzy);
    const axiomsSatisfied = maxGap < 1e-4 && maxLnc < 1e-4;

    const alphaWeakStr =
      state.mode === 'discrete'
        ? `{${D.mA.alphaWeak.join(', ') || '∅'}}`
        : fmtIntervalList(D.mA.alphaWeak);
    const alphaStrongStr =
      state.mode === 'discrete'
        ? `{${D.mA.alphaStrong.join(', ') || '∅'}}`
        : fmtIntervalList(D.mA.alphaStrong);

    const activeFormulaLatex =
      state.mode === 'discrete'
        ? `${D.opObj.formula} \\quad\\Longrightarrow\\quad ${M.discreteSetLatex(state.shortLabels, D.resFuzzy, D.opObj.latexSym, true)}`
        : D.opObj.formula;

    container.innerHTML = `
      <div class="toolbar-card card">
        <div class="toolbar-row">
          <div class="seg-control">
            <button type="button" class="seg-btn ${state.mode === 'discrete' ? 'active' : ''}" data-mode="discrete">Discrete Universe</button>
            <button type="button" class="seg-btn ${state.mode === 'continuous' ? 'active' : ''}" data-mode="continuous">Continuous MFs</button>
          </div>
          <div class="slider-inline">
            <label for="sets-alpha">α-cut: <strong class="mono">${M.fmt(state.alpha, 2)}</strong></label>
            <input id="sets-alpha" type="range" min="0" max="1" step="0.05" value="${state.alpha}" />
          </div>
          <div class="slider-inline">
            <label for="sets-tau">Crisp τ: <strong class="mono">${M.fmt(state.crispThreshold, 2)}</strong></label>
            <input id="sets-tau" type="range" min="0.05" max="0.95" step="0.05" value="${state.crispThreshold}" />
          </div>
        </div>
        <div class="pill-wrap">${opButtons}</div>
      </div>

      ${editorHtml}

      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <h3>Fuzzy Result: ${L.esc(D.opObj.label)}</h3>
            <div class="legend-row">
              <span class="legend-chip"><i class="swatch dot-a"></i>A</span>
              ${D.opObj.unary ? '' : '<span class="legend-chip"><i class="swatch dot-b"></i>B</span>'}
              <span class="legend-chip"><i class="swatch dot-res"></i>${L.esc(D.opObj.symbol)}</span>
            </div>
          </div>
          ${plotFuzzyHtml}
        </div>
        <div class="card">
          <div class="card-head">
            <h3>Classical (Crisp) Equivalent (τ = ${M.fmt(state.crispThreshold, 2)})</h3>
            <span class="badge-muted">${L.esc(D.opObj.crispDesc)}</span>
          </div>
          ${plotCrispHtml}
        </div>
      </div>

      ${L.texBlockHtml(activeFormulaLatex, {
        label: `Derived Definition — ${D.opObj.label}`,
        download: true,
        filename: `fuzzy-set-${state.op}.tex`,
      })}

      <div class="card">
        <div class="card-head">
          <h3>Set Properties &amp; α-Cut Summary (Set A)</h3>
          <span class="badge ${D.mA.isNormal ? 'badge-ok' : 'badge-warn'}">${D.mA.isNormal ? 'Normal (Height = 1)' : `Subnormal (Height = ${M.fmt(D.mA.height, 2)})`}</span>
        </div>
        <div class="kpi-grid">
          <div class="kpi">
            <span class="kpi-label">Weak α-cut (μ ≥ ${M.fmt(state.alpha, 2)})</span>
            <span class="kpi-val mono">${L.esc(alphaWeakStr)}</span>
          </div>
          <div class="kpi">
            <span class="kpi-label">Strong α-cut (μ &gt; ${M.fmt(state.alpha, 2)})</span>
            <span class="kpi-val mono">${L.esc(alphaStrongStr)}</span>
          </div>
          <div class="kpi">
            <span class="kpi-label">Cardinality ${state.mode === 'discrete' ? 'Σμ_A(x)' : '∫μ_A(x)dx'}</span>
            <span class="kpi-val mono">${M.fmt(D.mA.cardinality, 3)} <small class="muted">(${M.fmt(D.mA.relCardinality * 100, 1)}%)</small></span>
          </div>
          <div class="kpi">
            <span class="kpi-label">Kaufmann Fuzziness F_K(A)</span>
            <span class="kpi-val mono">${M.fmt(D.mA.fuzzinessIndex, 3)} <small class="muted">[0=crisp, 1=max]</small></span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Law of Excluded Middle &amp; Non-Contradiction Visualizer</h3>
            <p class="card-sub">Testing whether ${L.renderTex("A \\cup A' = X", false)} and ${L.renderTex("A \\cap A' = \\emptyset", false)} hold under different t-norm / t-conorm pairs.</p>
          </div>
          <select id="sets-axiom-pair" class="select-sm">
            ${Object.values(M.TNORM_PAIRS)
              .map((p) => `<option value="${p.id}" ${state.axiomPair === p.id ? 'selected' : ''}>${L.esc(p.label)}</option>`)
              .join('')}
          </select>
        </div>
        <div class="status-banner ${axiomsSatisfied ? 'banner-ok' : 'banner-warn'}">
          <strong>${axiomsSatisfied ? '✓ Both Axioms SATISFIED' : '✗ Both Classical Axioms VIOLATED'}</strong>
          <span>Max LEM gap (1 − μ<sub>A∪A′</sub>): <strong class="mono">${M.fmt(maxGap, 3)}</strong> &nbsp;|&nbsp; Max LNC overlap (μ<sub>A∩A′</sub>): <strong class="mono">${M.fmt(maxLnc, 3)}</strong></span>
        </div>
        <div class="legend-row" style="margin-bottom:8px;">
          <span class="legend-chip"><i class="swatch dot-a"></i>A ∪ A′ (${L.esc(D.pairObj.label.split(' ')[0])})</span>
          <span class="legend-chip"><i class="swatch dot-red"></i>A ∩ A′ (Contradiction)</span>
          <span class="legend-chip"><i class="swatch dot-amber"></i>Excluded Middle Gap: 1 − μ<sub>A∪A′</sub></span>
        </div>
        ${lemPlotHtml}
        <div class="note-box">
          <strong>Key Theoretical Insight:</strong> Under Zadeh operators, $\\mu_{A\\cup A'}(x) = \\max(\\mu_A(x), 1-\\mu_A(x)) \\ge 0.5$ and $\\mu_{A\\cap A'}(x) = \\min(\\mu_A(x), 1-\\mu_A(x)) \\le 0.5$. The worst violation occurs exactly at the crossover point $\\mu_A(x) = 0.5$. Switching to <em>Łukasiewicz</em> restores both laws because $\\min(1, a + (1-a)) = 1$ and $\\max(0, a + (1-a) - 1) = 0$ identically!
        </div>
      </div>
    `;

    // Bind inline KaTeX in note-box
    const note = container.querySelector('.note-box');
    if (note) {
      note.innerHTML = note.innerHTML.replace(/\$([^$]+)\$/g, (_, tex) => L.renderTex(tex, false));
    }

    bindEvents(container, state, api);
  }

  function bindEvents(container, state, api) {
    container.querySelectorAll('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        state.mode = b.dataset.mode;
        api.refresh();
      })
    );
    container.querySelectorAll('[data-op]').forEach((b) =>
      b.addEventListener('click', () => {
        state.op = b.dataset.op;
        api.refresh();
      })
    );
    const alpha = container.querySelector('#sets-alpha');
    if (alpha)
      alpha.addEventListener('input', () => {
        state.alpha = parseFloat(alpha.value);
        api.refresh();
      });
    const tau = container.querySelector('#sets-tau');
    if (tau)
      tau.addEventListener('input', () => {
        state.crispThreshold = parseFloat(tau.value);
        api.refresh();
      });
    const pair = container.querySelector('#sets-axiom-pair');
    if (pair)
      pair.addEventListener('change', () => {
        state.axiomPair = pair.value;
        api.refresh();
      });

    // Discrete controls
    container.querySelectorAll('[data-disc-set]').forEach((el) =>
      el.addEventListener('input', () => {
        const setKey = el.dataset.discSet;
        const i = Number(el.dataset.i);
        const val = M.clamp01(parseFloat(el.value));
        state[setKey][i] = M.round(val, 2);
        api.refresh();
      })
    );
    container.querySelectorAll('[data-disc-lbl]').forEach((el) =>
      el.addEventListener('change', () => {
        const i = Number(el.dataset.discLbl);
        state.labels[i] = el.value.trim() || `x${i + 1}`;
        api.refresh();
      })
    );
    const addBtn = container.querySelector('#sets-add-elem');
    if (addBtn)
      addBtn.addEventListener('click', () => {
        const idx = state.A.length + 1;
        state.labels.push(`x${idx}`);
        state.shortLabels.push(`x_${idx}`);
        state.A.push(0.5);
        state.B.push(0.5);
        api.refresh();
      });
    const remBtn = container.querySelector('#sets-rem-elem');
    if (remBtn)
      remBtn.addEventListener('click', () => {
        if (state.A.length > 3) {
          state.labels.pop();
          state.shortLabels.pop();
          state.A.pop();
          state.B.pop();
          api.refresh();
        }
      });
    const snapBtn = container.querySelector('#sets-crisp-a');
    if (snapBtn)
      snapBtn.addEventListener('click', () => {
        state.A = state.A.map((v) => (v >= state.crispThreshold ? 1 : 0));
        api.refresh();
      });

    // Continuous MF controls
    const xmin = container.querySelector('#sets-xmin');
    const xmax = container.querySelector('#sets-xmax');
    if (xmin)
      xmin.addEventListener('change', () => {
        const v = parseFloat(xmin.value);
        if (Number.isFinite(v) && v < state.xMax) {
          state.xMin = v;
          api.refresh();
        }
      });
    if (xmax)
      xmax.addEventListener('change', () => {
        const v = parseFloat(xmax.value);
        if (Number.isFinite(v) && v > state.xMin) {
          state.xMax = v;
          api.refresh();
        }
      });
    container.querySelectorAll('[data-mf-type]').forEach((sel) =>
      sel.addEventListener('change', () => {
        const key = sel.dataset.mfType === 'A' ? 'mfA' : 'mfB';
        const mid = 0.5 * (state.xMin + state.xMax);
        const span = state.xMax - state.xMin;
        if (sel.value === 'trimf') state[key] = { type: 'trimf', params: [mid - span * 0.25, mid, mid + span * 0.25] };
        else if (sel.value === 'trapmf') state[key] = { type: 'trapmf', params: [mid - span * 0.3, mid - span * 0.1, mid + span * 0.1, mid + span * 0.3] };
        else state[key] = { type: 'gaussmf', params: [mid, span * 0.14] };
        api.refresh();
      })
    );
    container.querySelectorAll('[data-mf]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const key = inp.dataset.mf === 'A' ? 'mfA' : 'mfB';
        const idx = Number(inp.dataset.idx);
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          state[key].params[idx] = v;
          api.refresh();
        }
      })
    );
  }

  function buildTrace(state) {
    const D = computeData(state);
    const steps = [];
    if (state.mode === 'discrete') {
      steps.push({
        title: '1. Input Fuzzy Sets on Discrete Universe',
        tex: `${M.discreteSetLatex(state.shortLabels, state.A, 'A', true)} \\\\ ${M.discreteSetLatex(state.shortLabels, state.B, 'B', true)}`,
        note: `Crisp counterparts derived via α-cut at threshold τ = ${M.fmt(state.crispThreshold, 2)}.`,
      });
      steps.push({
        title: `2. Apply ${D.opObj.label} Element-wise`,
        tex: D.opObj.formula,
        note: state.labels
          .map(
            (lbl, i) =>
              `${lbl}: (${M.fmt(state.A[i], 2)}, ${M.fmt(state.B[i], 2)}) → ${M.fmt(D.resFuzzy[i], 2)} (crisp: ${D.resCrisp[i]})`
          )
          .join(' · '),
      });
      steps.push({
        title: '3. α-Cut Extraction (Set A)',
        tex: `A_{${M.fmt(state.alpha, 2)}} = \\{x \\in X \\mid \\mu_A(x) \\ge ${M.fmt(state.alpha, 2)}\\} = \\{${D.mA.alphaWeak.join(', ') || '\\emptyset'}\\}`,
        note: `Strong α-cut A_${M.fmt(state.alpha, 2)}+ = {${D.mA.alphaStrong.join(', ') || '∅'}}. Cardinality |A| = ${M.fmt(D.mA.cardinality, 3)}.`,
      });
    } else {
      steps.push({
        title: '1. Continuous Membership Definitions',
        tex: `${M.mfFormulaLatex(state.mfA, 'A')} \\\\ ${M.mfFormulaLatex(state.mfB, 'B')}`,
        note: `Sampled uniformly across [${state.xMin}, ${state.xMax}] with 401 quadrature points.`,
      });
      steps.push({
        title: `2. ${D.opObj.label} & Numerical Integration`,
        tex: D.opObj.formula,
        note: `∫ μ_A(x) dx ≈ ${M.fmt(D.mA.cardinality, 3)}, ∫ μ_Result(x) dx ≈ ${M.fmt(D.mR.cardinality, 3)}.`,
      });
    }
    steps.push({
      title: `${steps.length + 1}. Excluded Middle & Non-Contradiction (${D.pairObj.label})`,
      tex: `\\mu_{A\\cup A'}(x) = ${D.pairObj.formulaLem} \\\\ \\mu_{A\\cap A'}(x) = ${D.pairObj.formulaLnc}`,
      note: `Max gap = ${M.fmt(Math.max(...D.gap), 3)}; Kaufmann fuzziness F_K(A) = ${M.fmt(D.mA.fuzzinessIndex, 3)}. ${D.pairObj.satisfiesLEM ? 'Satisfied identically!' : 'Violated for interior grades μ ∈ (0, 1).' }`,
    });
    return {
      title: 'Classical vs. Fuzzy Set Operations Trace',
      steps,
    };
  }

  global.ModSets = { id: 'sets', PRESETS, defaultState, applyPreset, render, buildTrace };
})(window);
