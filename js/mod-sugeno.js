/* ==========================================================================
   Module 5: Sugeno (Takagi–Sugeno–Kang) FIS (js/mod-sugeno.js)
   Zero-order & First-order TSK + live diff & benchmark vs. Mamdani FIS.
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;
  const L = global.FuzzyLatex;
  const C = global.FuzzyCharts;

  const PRESETS = {
    tipping: { name: 'Tipping (Synced with Mamdani)' },
    hvac: { name: 'HVAC Fan Speed (Synced)' },
    braking: { name: 'Autonomous Braking (Synced)' },
  };

  function clonePreset(id) {
    const all = M.createFISPresets();
    return JSON.parse(JSON.stringify(all[id] || all.tipping));
  }

  function defaultState() {
    const fis = clonePreset('tipping');
    return {
      presetId: 'tipping',
      fis,
      order: 1, // 0 = constant, 1 = linear
      andOp: 'min',
      orOp: 'max',
      x0: fis.input1.default,
      y0: fis.input2.default,
      syncFromMamdani: true,
    };
  }

  function applyPreset(state, id) {
    state.presetId = id;
    state.fis = clonePreset(id);
    state.x0 = state.fis.input1.default;
    state.y0 = state.fis.input2.default;
  }

  function render(container, state, api) {
    // Optionally sync with Mamdani's live inputs & rulebase
    const mamState = api.getModuleState('mamdani');
    const fis = state.syncFromMamdani && mamState ? mamState.fis : state.fis;
    if (state.syncFromMamdani && mamState) {
      state.x0 = mamState.x0;
      state.y0 = mamState.y0;
      state.andOp = mamState.andOp;
      state.orOp = mamState.orOp;
    }

    const sugRes = M.evaluateSugeno(fis, state.x0, state.y0, {
      order: state.order,
      andOp: state.andOp,
      orOp: state.orOp,
    });
    const mamRes = M.evaluateMamdani(fis, state.x0, state.y0, {
      andOp: state.andOp,
      orOp: state.orOp,
      impOp: 'min',
      aggOp: 'max',
      samples: 201,
    });
    const diffPoint = sugRes.output - mamRes.defuzz.centroid;

    // Benchmark both systems over 17×17 grid
    const gridN = 17;
    const mamGrid = M.computeSurfaceGrid(fis, 'mamdani', { andOp: state.andOp, orOp: state.orOp, impOp: 'min', defuzzMethod: 'centroid', surfaceSamples: 61 }, gridN);
    const sugGrid = M.computeSurfaceGrid(fis, 'sugeno', { order: state.order, andOp: state.andOp, orOp: state.orOp }, gridN);

    let sumSq = 0;
    let maxAbs = 0;
    const diffZ = [];
    for (let j = 0; j < gridN; j++) {
      const dRow = [];
      for (let i = 0; i < gridN; i++) {
        const d = sugGrid.Z[j][i] - mamGrid.Z[j][i];
        dRow.push(d);
        sumSq += d * d;
        if (Math.abs(d) > maxAbs) maxAbs = Math.abs(d);
      }
      diffZ.push(dRow);
    }
    const rmse = Math.sqrt(sumSq / (gridN * gridN));
    const speedup = mamGrid.elapsedMs / Math.max(sugGrid.elapsedMs, 0.01);

    const tc = C.themeColors();
    const palette = [tc.a, tc.b, tc.res, tc.amber, tc.red, tc.green];

    // Table of rules with editable consequent coefficients
    const ruleRows = sugRes.ruleResults
      .map((rr, idx) => {
        const rIdx = rr.index;
        const barPct = Math.round(rr.normW * 100);
        const eqEdit =
          state.order === 0
            ? `<input type="number" step="0.5" class="num-sm" value="${M.fmt(rr.r, 2)}" data-sug-r="${rIdx}" aria-label="Rule ${rIdx + 1} constant"/>`
            : `<span class="lin-eq">
                <input type="number" step="0.1" class="num-xs" value="${M.fmt(rr.p, 2)}" data-sug-c="0" data-ri="${rIdx}"/>x +
                <input type="number" step="0.1" class="num-xs" value="${M.fmt(rr.q, 2)}" data-sug-c="1" data-ri="${rIdx}"/>y +
                <input type="number" step="0.5" class="num-xs" value="${M.fmt(rr.r, 2)}" data-sug-c="2" data-ri="${rIdx}"/>
              </span>`;
        return `
          <tr>
            <td class="mono muted">R${rIdx + 1}</td>
            <td><span class="term-tag" style="border-color:${rr.mf1.color}">${L.esc(rr.mf1.label)}</span> ${rr.rule.op} <span class="term-tag" style="border-color:${rr.mf2.color}">${L.esc(rr.mf2.label)}</span></td>
            <td class="mono">${M.fmt(rr.mu1, 2)} / ${M.fmt(rr.mu2, 2)}</td>
            <td class="mono bold">${M.fmt(rr.firing, 3)}</td>
            <td>
              <div class="wbar-cell">
                <div class="wbar-bg"><div class="wbar-fill" style="width:${barPct}%;background:${palette[idx % palette.length]}"></div></div>
                <span class="mono">${M.fmt(rr.normW, 3)}</span>
              </div>
            </td>
            <td>${eqEdit}</td>
            <td class="mono bold">${M.fmt(rr.z, 2)}</td>
            <td class="mono color-res">${M.fmt(rr.contrib, 3)}</td>
          </tr>`;
      })
      .join('');

    const stems = sugRes.ruleResults.map((rr, idx) => ({
      z: rr.z,
      w: rr.firing,
      color: palette[idx % palette.length],
      label: `R${rr.index + 1}: ${M.fmt(rr.z, 1)}`,
    }));

    const stemPlot = C.svgStemPlot({
      stems,
      xMin: fis.output.min,
      xMax: fis.output.max,
      output: sugRes.output,
      xLabel: `Rule Consequent z_i (${fis.output.unit})`,
      yLabel: 'Firing Strength w_i',
      height: 225,
    });

    const uTex = L.texUnit(fis.output.unit);
    const numTerms = sugRes.ruleResults.filter((r) => r.firing > 0).map((r) => `(${M.fmt(r.firing, 2)})(${M.fmt(r.z, 2)})`).join(' + ') || '0';
    const denTerms = sugRes.ruleResults.filter((r) => r.firing > 0).map((r) => M.fmt(r.firing, 2)).join(' + ') || '0';
    const exactLatex = `z^* = \\frac{\\sum_{i=1}^{R} w_i z_i}{\\sum_{i=1}^{R} w_i} = \\frac{${numTerms}}{${denTerms}} = \\frac{${M.fmt(sugRes.sumWZ, 3)}}{${M.fmt(sugRes.sumW, 3)}} = ${M.fmt(sugRes.output, 3)}\\,\\text{${uTex}}`;

    container.innerHTML = `
      <div class="toolbar-card card">
        <div class="toolbar-row">
          <div class="seg-control">
            <button type="button" class="seg-btn ${state.order === 0 ? 'active' : ''}" data-order="0">Zero-Order (z = r)</button>
            <button type="button" class="seg-btn ${state.order === 1 ? 'active' : ''}" data-order="1">First-Order (z = px + qy + r)</button>
          </div>
          <label class="toggle-inline"><input type="checkbox" id="sug-sync" ${state.syncFromMamdani ? 'checked' : ''}/> Sync inputs &amp; rules with Mamdani</label>
          <div class="output-hero">
            <span class="kpi-label">Sugeno Output z*</span>
            <span class="output-num mono">${M.fmt(sugRes.output, 2)}<small>${L.esc(fis.output.unit)}</small></span>
          </div>
        </div>
        <div class="toolbar-row">
          <div class="slider-inline grow">
            <label>${L.esc(fis.input1.name)} (x): <strong class="mono">${M.fmt(state.x0, 1)}${L.esc(fis.input1.unit)}</strong></label>
            <input type="range" id="sug-x0" min="${fis.input1.min}" max="${fis.input1.max}" step="${(fis.input1.max - fis.input1.min) / 100}" value="${state.x0}"/>
          </div>
          <div class="slider-inline grow">
            <label>${L.esc(fis.input2.name)} (y): <strong class="mono">${M.fmt(state.y0, 1)}${L.esc(fis.input2.unit)}</strong></label>
            <input type="range" id="sug-y0" min="${fis.input2.min}" max="${fis.input2.max}" step="${(fis.input2.max - fis.input2.min) / 100}" value="${state.y0}"/>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Rule Firing Strengths, Normalized Weights &amp; Linear Consequents</h3>
          <span class="badge-muted">${state.order === 0 ? 'Constant Singletons' : 'Linear Planes z_i = p_i·x + q_i·y + r_i'}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table compact">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Antecedent</th>
                <th>μ₁ / μ₂</th>
                <th>w<sub>i</sub></th>
                <th>Normalized w̄<sub>i</sub> = w<sub>i</sub>/Σw</th>
                <th>Consequent ${state.order === 0 ? 'r<sub>i</sub>' : 'p<sub>i</sub>x + q<sub>i</sub>y + r<sub>i</sub>'}</th>
                <th>z<sub>i</sub></th>
                <th>w̄<sub>i</sub> · z<sub>i</sub></th>
              </tr>
            </thead>
            <tbody>${ruleRows}</tbody>
            <tfoot>
              <tr>
                <td colspan="3" class="bold">Totals</td>
                <td class="mono bold">${M.fmt(sugRes.sumW, 3)}</td>
                <td class="mono bold">${sugRes.empty ? '0.000' : '1.000'}</td>
                <td class="muted xs">Weighted Average z* =</td>
                <td></td>
                <td class="mono bold color-res">${M.fmt(sugRes.output, 3)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      ${L.texBlockHtml(exactLatex, { label: `Exact Weighted-Average Calculation (TSK Order ${state.order})`, download: true, filename: `sugeno-order-${state.order}.tex` })}

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><h3>Singleton Impulse Plot</h3></div>
          ${stemPlot}
        </div>
        <div class="card">
          <div class="card-head">
            <h3>Live Diff vs. Mamdani FIS</h3>
            <span class="badge badge-info">${speedup >= 1 ? `${M.fmt(speedup, 1)}× faster` : 'Comparable'}</span>
          </div>
          <div class="kpi-grid cols-2">
            <div class="kpi">
              <span class="kpi-label">Sugeno Output</span>
              <span class="kpi-val mono color-res">${M.fmt(sugRes.output, 3)} ${L.esc(fis.output.unit)}</span>
            </div>
            <div class="kpi">
              <span class="kpi-label">Mamdani (Centroid)</span>
              <span class="kpi-val mono">${M.fmt(mamRes.defuzz.centroid, 3)} ${L.esc(fis.output.unit)}</span>
            </div>
            <div class="kpi">
              <span class="kpi-label">Point Diff (Δ = S − M)</span>
              <span class="kpi-val mono">${diffPoint >= 0 ? '+' : ''}${M.fmt(diffPoint, 3)} ${L.esc(fis.output.unit)}</span>
            </div>
            <div class="kpi">
              <span class="kpi-label">Domain RMSE / Max |Δ|</span>
              <span class="kpi-val mono">${M.fmt(rmse, 2)} / ${M.fmt(maxAbs, 2)}</span>
            </div>
            <div class="kpi">
              <span class="kpi-label">Sugeno Grid (289 pts)</span>
              <span class="kpi-val mono color-res">${M.fmt(sugGrid.elapsedMs, 2)} ms</span>
            </div>
            <div class="kpi">
              <span class="kpi-label">Mamdani Grid (289 pts)</span>
              <span class="kpi-val mono">${M.fmt(mamGrid.elapsedMs, 2)} ms</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Side-by-Side Control Surface Comparison (17×17 Domain)</h3></div>
        <div class="grid-3">
          <div>
            <div class="mini-title">Mamdani (Centroid)</div>
            <canvas id="sug-hm-mam" class="hm-canvas" height="210"></canvas>
          </div>
          <div>
            <div class="mini-title">Sugeno (Order ${state.order})</div>
            <canvas id="sug-hm-sug" class="hm-canvas" height="210"></canvas>
          </div>
          <div>
            <div class="mini-title">Signed Diff: Δ = Sugeno − Mamdani</div>
            <canvas id="sug-hm-diff" class="hm-canvas" height="210"></canvas>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Mamdani vs. Sugeno: Engineering &amp; Theoretical Trade-offs</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Dimension</th><th>Mamdani FIS</th><th>Sugeno (TSK) FIS</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Consequent Form</strong></td><td>Linguistic fuzzy set B<sub>i</sub></td><td>Crisp constant (0th order) or linear function p·x + q·y + r (1st order)</td></tr>
              <tr><td><strong>Output Aggregation &amp; Defuzz.</strong></td><td>Shape clipping/scaling + max union + numerical integration</td><td>Direct closed-form weighted average Σw<sub>i</sub>z<sub>i</sub> / Σw<sub>i</sub></td></tr>
              <tr><td><strong>Computational Cost</strong></td><td>Higher: O(R · N<sub>z</sub>) per query</td><td>Very low: O(R) per query (ideal for embedded real-time control)</td></tr>
              <tr><td><strong>Interpretability</strong></td><td>High: intuitive linguistic rules for domain experts</td><td>Moderate/Low: mathematical equations harder for non-engineers</td></tr>
              <tr><td><strong>Optimization / Learning</strong></td><td>Harder to differentiate through Centroid</td><td>Native to ANFIS: linear in (p,q,r) → exact least-squares &amp; gradient descent</td></tr>
              <tr><td><strong>Output Continuity</strong></td><td>Piecewise smooth (can plateau under MOM/SOM)</td><td>Guaranteed continuous &amp; differentiable for smooth input MFs</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    const cMam = container.querySelector('#sug-hm-mam');
    const cSug = container.querySelector('#sug-hm-sug');
    const cDiff = container.querySelector('#sug-hm-diff');
    if (cMam) {
      C.drawHeatmap(cMam, {
        Z: mamGrid.Z,
        xMin: fis.input1.min, xMax: fis.input1.max,
        yMin: fis.input2.min, yMax: fis.input2.max,
        zMin: fis.output.min, zMax: fis.output.max,
        xLabel: fis.input1.name, yLabel: fis.input2.name,
        ramp: 'surface', marker: { x: state.x0, y: state.y0 }, height: 210,
      });
    }
    if (cSug) {
      C.drawHeatmap(cSug, {
        Z: sugGrid.Z,
        xMin: fis.input1.min, xMax: fis.input1.max,
        yMin: fis.input2.min, yMax: fis.input2.max,
        zMin: fis.output.min, zMax: fis.output.max,
        xLabel: fis.input1.name, yLabel: fis.input2.name,
        ramp: 'surface', marker: { x: state.x0, y: state.y0 }, height: 210,
      });
    }
    if (cDiff) {
      const lim = Math.max(maxAbs, 1);
      C.drawHeatmap(cDiff, {
        Z: diffZ,
        xMin: fis.input1.min, xMax: fis.input1.max,
        yMin: fis.input2.min, yMax: fis.input2.max,
        zMin: -lim, zMax: lim,
        xLabel: fis.input1.name, yLabel: fis.input2.name,
        ramp: 'diverging', marker: { x: state.x0, y: state.y0 }, height: 210,
      });
    }

    bindEvents(container, state, api, fis, mamState);
  }

  function bindEvents(container, state, api, fis, mamState) {
    container.querySelectorAll('[data-order]').forEach((b) =>
      b.addEventListener('click', () => { state.order = Number(b.dataset.order); api.refresh(); })
    );
    const sync = container.querySelector('#sug-sync');
    if (sync) sync.addEventListener('change', () => { state.syncFromMamdani = sync.checked; api.refresh(); });

    const x0 = container.querySelector('#sug-x0');
    const y0 = container.querySelector('#sug-y0');
    if (x0)
      x0.addEventListener('input', () => {
        const v = parseFloat(x0.value);
        state.x0 = v;
        if (state.syncFromMamdani && mamState) mamState.x0 = v;
        api.refresh();
      });
    if (y0)
      y0.addEventListener('input', () => {
        const v = parseFloat(y0.value);
        state.y0 = v;
        if (state.syncFromMamdani && mamState) mamState.y0 = v;
        api.refresh();
      });

    container.querySelectorAll('[data-sug-r]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const rIdx = Number(inp.dataset.sugR);
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          fis.rules[rIdx].sugeno0 = v;
          api.refresh();
        }
      })
    );
    container.querySelectorAll('[data-sug-c]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const ci = Number(inp.dataset.sugC);
        const ri = Number(inp.dataset.ri);
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          if (!fis.rules[ri].sugeno1) fis.rules[ri].sugeno1 = [0, 0, fis.rules[ri].sugeno0 ?? 0];
          fis.rules[ri].sugeno1[ci] = v;
          api.refresh();
        }
      })
    );
  }

  function buildTrace(state, api) {
    const mamState = api && api.getModuleState ? api.getModuleState('mamdani') : null;
    const fis = state.syncFromMamdani && mamState ? mamState.fis : state.fis;
    const x0 = state.syncFromMamdani && mamState ? mamState.x0 : state.x0;
    const y0 = state.syncFromMamdani && mamState ? mamState.y0 : state.y0;
    const res = M.evaluateSugeno(fis, x0, y0, { order: state.order, andOp: state.andOp, orOp: state.orOp });
    const steps = [
      {
        title: `1. Rule Evaluations (Order ${state.order} TSK)`,
        tex: res.ruleResults.map((rr) => `z_${rr.index + 1} = ${M.fmt(rr.z, 2)}`).join(',\\; '),
        note: `Evaluated at (x, y) = (${M.fmt(x0, 2)}, ${M.fmt(y0, 2)}).`,
      },
      {
        title: '2. Normalization of Firing Weights',
        tex: `\\bar{w}_i = \\frac{w_i}{\\sum_{j} w_j},\\quad \\sum w_j = ${M.fmt(res.sumW, 3)}`,
        note: res.ruleResults.map((rr) => `w̄_${rr.index + 1} = ${M.fmt(rr.normW, 3)}`).join(' · '),
      },
      {
        title: '3. Exact Weighted-Average Output',
        tex: `z^* = \\frac{\\sum w_i z_i}{\\sum w_i} = \\frac{${M.fmt(res.sumWZ, 3)}}{${M.fmt(res.sumW, 3)}} = ${M.fmt(res.output, 3)}\\,\\text{${L.texUnit(fis.output.unit)}}`,
        note: 'No numerical integration or defuzzification stage required.',
      },
    ];
    return { title: `Sugeno (TSK) Inference Trace`, steps };
  }

  global.ModSugeno = { id: 'sugeno', PRESETS, defaultState, applyPreset, render, buildTrace };
})(window);
