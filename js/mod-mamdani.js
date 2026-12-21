/* ==========================================================================
   Module 4: Mamdani Fuzzy Inference System (js/mod-mamdani.js)
   Sequential 4-stage pipeline + 2D heatmap & rotatable 3D control surface.
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;
  const L = global.FuzzyLatex;
  const C = global.FuzzyCharts;

  const PRESETS = {
    tipping: { name: 'Restaurant Tipping Controller' },
    hvac: { name: 'Smart HVAC Fan Speed Controller' },
    braking: { name: 'Autonomous Braking System' },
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
      x0: fis.input1.default,
      y0: fis.input2.default,
      andOp: 'min',
      orOp: 'max',
      impOp: 'min',
      aggOp: 'max',
      defuzzMethod: 'centroid',
      surfaceMode: '3d', // 2d | 3d
      showMFEditor: false,
      newRule: { ant1: fis.input1.mfs[0].id, op: 'AND', ant2: fis.input2.mfs[0].id, cons: fis.output.mfs[0].id, weight: 1 },
    };
  }

  function applyPreset(state, id) {
    state.presetId = id;
    state.fis = clonePreset(id);
    state.x0 = state.fis.input1.default;
    state.y0 = state.fis.input2.default;
    state.newRule = {
      ant1: state.fis.input1.mfs[0].id,
      op: 'AND',
      ant2: state.fis.input2.mfs[0].id,
      cons: state.fis.output.mfs[0].id,
      weight: 1,
    };
  }

  let surfaceController = null;

  function renderVarPlot(variable, val, label) {
    const xs = M.sampleDomain(variable.min, variable.max, 181);
    const series = variable.mfs.map((m) => ({
      ys: xs.map((x) => M.evalMF(m, x)),
      color: m.color,
      width: 2.1,
      fill: m.color,
      fillOpacity: 0.08,
    }));
    const dots = variable.mfs
      .map((m) => {
        const y = M.evalMF(m, val);
        return y > 0.01 ? { x: val, y, color: m.color, r: 4.5, label: `${m.label}:${M.fmt(y, 2)}` } : null;
      })
      .filter(Boolean);
    return C.svgLinePlot({
      xs,
      xMin: variable.min,
      xMax: variable.max,
      xLabel: `${variable.name} (${variable.unit})`,
      yLabel: 'μ',
      height: 185,
      series,
      vLines: [{ x: val, color: C.themeColors().text, width: 1.5, dash: '4,3', label: `${M.fmt(val, 1)}${variable.unit}` }],
      dots,
    });
  }

  function render(container, state, api) {
    const fis = state.fis;
    const opts = {
      andOp: state.andOp,
      orOp: state.orOp,
      impOp: state.impOp,
      aggOp: state.aggOp,
      samples: 201,
    };
    const res = M.evaluateMamdani(fis, state.x0, state.y0, opts);
    const tc = C.themeColors();
    const outZ = res.defuzz[state.defuzzMethod];

    const defuzzMeta = [
      { id: 'centroid', label: 'Centroid (COG)', val: res.defuzz.centroid, color: tc.res },
      { id: 'bisector', label: 'Bisector (BOA)', val: res.defuzz.bisector, color: tc.a },
      { id: 'mom', label: 'MOM (Mean Max)', val: res.defuzz.mom, color: tc.amber },
      { id: 'som', label: 'SOM (Smallest Max)', val: res.defuzz.som, color: tc.b },
      { id: 'lom', label: 'LOM (Largest Max)', val: res.defuzz.lom, color: tc.red },
    ];

    // Stage 2: Rule evaluation visual strips
    const ruleRowsHtml = res.ruleResults
      .map((rr) => {
        const w = rr.firing;
        const mfCPlot = C.svgLinePlot({
          xs: res.zs,
          xMin: fis.output.min,
          xMax: fis.output.max,
          width: 240,
          height: 82,
          pad: { l: 26, r: 8, t: 8, b: 18 },
          yTicks: [0, 0.5, 1],
          xTickCount: 3,
          series: [
            { ys: res.zs.map((z) => M.evalMF(rr.mfCons, z)), color: rr.mfCons.color, width: 1.2, dash: '3,2' },
            { ys: rr.curve, color: rr.mfCons.color, width: 2.0, fill: rr.mfCons.color, fillOpacity: 0.35 },
          ],
        });
        const opSym = rr.rule.op === 'OR' ? (state.orOp === 'probor' ? 'probor' : 'max') : state.andOp;
        return `
          <div class="rule-eval-row ${w > 0.001 ? 'rule-active' : 'rule-idle'}">
            <div class="rule-eval-meta">
              <span class="rule-num">R${rr.index + 1}</span>
              <div class="rule-text">
                IF <strong>${L.esc(fis.input1.name)}</strong> is <span class="term-tag" style="border-color:${rr.mf1.color}">${L.esc(rr.mf1.label)}</span>
                <span class="op-pill">${rr.rule.op}</span>
                <strong>${L.esc(fis.input2.name)}</strong> is <span class="term-tag" style="border-color:${rr.mf2.color}">${L.esc(rr.mf2.label)}</span>
                → <strong>${L.esc(fis.output.name)}</strong> is <span class="term-tag" style="border-color:${rr.mfCons.color}">${L.esc(rr.mfCons.label)}</span>
              </div>
              <div class="rule-math mono muted">
                ${opSym}(${M.fmt(rr.mu1, 2)}, ${M.fmt(rr.mu2, 2)})${(rr.rule.weight ?? 1) < 1 ? ` × ${M.fmt(rr.rule.weight, 2)}` : ''} = <strong style="color:${tc.text}">w = ${M.fmt(w, 3)}</strong>
              </div>
            </div>
            <div class="rule-eval-plot">${mfCPlot}</div>
          </div>`;
      })
      .join('');

    // Stage 3: Aggregation plot (all rule consequents + bold envelope)
    const aggSeries = res.ruleResults
      .filter((rr) => rr.firing > 0.001)
      .map((rr) => ({
        ys: rr.curve,
        color: rr.mfCons.color,
        width: 1.3,
        dash: '3,2',
        fill: rr.mfCons.color,
        fillOpacity: 0.14,
      }));
    aggSeries.push({ ys: res.agg, color: tc.res, width: 2.8 });
    const stage3Svg = C.svgLinePlot({
      xs: res.zs,
      xMin: fis.output.min,
      xMax: fis.output.max,
      xLabel: `${fis.output.name} (${fis.output.unit})`,
      yLabel: 'μ_agg(z)',
      height: 195,
      series: aggSeries,
    });

    // Stage 4: Defuzzification plot with all active markers
    const stage4VLines = defuzzMeta.map((d) => ({
      x: d.val,
      color: d.color,
      width: d.id === state.defuzzMethod ? 2.6 : 1.3,
      dash: d.id === state.defuzzMethod ? '' : '4,3',
      label: d.id === state.defuzzMethod ? `${d.id.toUpperCase()}: ${M.fmt(d.val, 2)}` : undefined,
    }));
    const stage4Svg = C.svgLinePlot({
      xs: res.zs,
      xMin: fis.output.min,
      xMax: fis.output.max,
      xLabel: `${fis.output.name} (${fis.output.unit})`,
      yLabel: 'μ_agg(z)',
      pad: { l: 46, r: 18, t: 28, b: 34 },
      height: 222,
      series: [{ ys: res.agg, color: tc.res, width: 2.6, fill: tc.res, fillOpacity: 0.24 }],
      vLines: stage4VLines.map((vl) => ({ ...vl, labelY: 16 })),
      fulcrum: state.defuzzMethod === 'centroid' ? res.defuzz.centroid : undefined,
    });

    // Editable rule table
    const editRuleRows = fis.rules
      .map((r, idx) => {
        const opts1 = fis.input1.mfs.map((m) => `<option value="${m.id}" ${r.ant1 === m.id ? 'selected' : ''}>${L.esc(m.label)}</option>`).join('');
        const opts2 = fis.input2.mfs.map((m) => `<option value="${m.id}" ${r.ant2 === m.id ? 'selected' : ''}>${L.esc(m.label)}</option>`).join('');
        const optsC = fis.output.mfs.map((m) => `<option value="${m.id}" ${r.cons === m.id ? 'selected' : ''}>${L.esc(m.label)}</option>`).join('');
        return `
          <tr>
            <td class="mono muted">R${idx + 1}</td>
            <td class="center"><input type="checkbox" data-rule-en="${idx}" ${r.enabled ? 'checked' : ''}/></td>
            <td><select class="select-xs" data-rule-f="ant1" data-ri="${idx}">${opts1}</select></td>
            <td><select class="select-xs" data-rule-f="op" data-ri="${idx}"><option value="AND" ${r.op === 'AND' ? 'selected' : ''}>AND</option><option value="OR" ${r.op === 'OR' ? 'selected' : ''}>OR</option></select></td>
            <td><select class="select-xs" data-rule-f="ant2" data-ri="${idx}">${opts2}</select></td>
            <td><select class="select-xs" data-rule-f="cons" data-ri="${idx}">${optsC}</select></td>
            <td><input type="number" min="0.1" max="1" step="0.1" value="${M.fmt(r.weight ?? 1, 2)}" class="num-xs" data-rule-f="weight" data-ri="${idx}"/></td>
            <td class="center"><button type="button" class="btn-icon-del" data-rule-del="${idx}" title="Delete rule">×</button></td>
          </tr>`;
      })
      .join('');

    const mfEditorHtml = state.showMFEditor
      ? `<div class="card">
          <div class="card-head"><h3>Output Membership Function Parameters (${L.esc(fis.output.name)})</h3></div>
          <div class="grid-3">
            ${fis.output.mfs
              .map(
                (m, mi) => `
              <div class="mf-editor">
                <div class="mf-editor-head">
                  <span class="legend-chip"><i class="swatch" style="background:${m.color}"></i>${L.esc(m.label)} (${m.type})</span>
                </div>
                <div class="param-grid">
                  ${m.params.map((pv, pi) => `<label class="param-field"><span>p${pi + 1}</span><input type="number" step="0.5" value="${M.fmt(pv, 2)}" data-out-mf="${mi}" data-pi="${pi}"/></label>`).join('')}
                </div>
              </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

    const uTex = L.texUnit(fis.output.unit);
    const defuzzFormula =
      state.defuzzMethod === 'centroid'
        ? `z^*_{\\text{COG}} = \\frac{\\int z\\,\\mu_{\\text{agg}}(z)\\,dz}{\\int \\mu_{\\text{agg}}(z)\\,dz} \\approx \\frac{\\sum z_k \\mu(z_k)}{\\sum \\mu(z_k)} = \\frac{${M.fmt(res.defuzz.sumZMu, 2)}}{${M.fmt(res.defuzz.sumMu, 2)}} = ${M.fmt(res.defuzz.centroid, 3)}\\,\\text{${uTex}}`
        : state.defuzzMethod === 'bisector'
        ? `\\int_{z_{\\min}}^{z^*_{\\text{BOA}}} \\mu_{\\text{agg}}(z)\\,dz = \\int_{z^*_{\\text{BOA}}}^{z_{\\max}} \\mu_{\\text{agg}}(z)\\,dz \\implies z^*_{\\text{BOA}} = ${M.fmt(res.defuzz.bisector, 3)}\\,\\text{${uTex}}`
        : `z^*_{\\text{${state.defuzzMethod.toUpperCase()}}} = ${M.fmt(outZ, 3)}\\,\\text{${uTex}} \\quad (\\mu_{\\max} = ${M.fmt(res.defuzz.maxMu, 3)})`;

    container.innerHTML = `
      <div class="toolbar-card card">
        <div class="toolbar-row">
          <div class="slider-inline grow">
            <label>${L.esc(fis.input1.name)}: <strong class="mono">${M.fmt(state.x0, 1)}${L.esc(fis.input1.unit)}</strong></label>
            <input type="range" id="mam-x0" min="${fis.input1.min}" max="${fis.input1.max}" step="${(fis.input1.max - fis.input1.min) / 100}" value="${state.x0}"/>
          </div>
          <div class="slider-inline grow">
            <label>${L.esc(fis.input2.name)}: <strong class="mono">${M.fmt(state.y0, 1)}${L.esc(fis.input2.unit)}</strong></label>
            <input type="range" id="mam-y0" min="${fis.input2.min}" max="${fis.input2.max}" step="${(fis.input2.max - fis.input2.min) / 100}" value="${state.y0}"/>
          </div>
          <div class="output-hero">
            <span class="kpi-label">${L.esc(fis.output.name)} (${state.defuzzMethod.toUpperCase()})</span>
            <span class="output-num mono">${M.fmt(outZ, 2)}<small>${L.esc(fis.output.unit)}</small></span>
          </div>
        </div>
        <div class="toolbar-row muted small">
          <label>AND: <select id="mam-and" class="select-xs"><option value="min" ${state.andOp === 'min' ? 'selected' : ''}>min</option><option value="prod" ${state.andOp === 'prod' ? 'selected' : ''}>prod</option></select></label>
          <label>OR: <select id="mam-or" class="select-xs"><option value="max" ${state.orOp === 'max' ? 'selected' : ''}>max</option><option value="probor" ${state.orOp === 'probor' ? 'selected' : ''}>probor</option></select></label>
          <label>Implication: <select id="mam-imp" class="select-xs"><option value="min" ${state.impOp === 'min' ? 'selected' : ''}>min (clip)</option><option value="prod" ${state.impOp === 'prod' ? 'selected' : ''}>prod (scale)</option></select></label>
          <label>Aggregation: <select id="mam-agg" class="select-xs"><option value="max" ${state.aggOp === 'max' ? 'selected' : ''}>max</option><option value="sum" ${state.aggOp === 'sum' ? 'selected' : ''}>bounded sum</option></select></label>
          <label>Defuzzify: <select id="mam-defuzz" class="select-xs">
            <option value="centroid" ${state.defuzzMethod === 'centroid' ? 'selected' : ''}>Centroid (COG)</option>
            <option value="bisector" ${state.defuzzMethod === 'bisector' ? 'selected' : ''}>Bisector (BOA)</option>
            <option value="mom" ${state.defuzzMethod === 'mom' ? 'selected' : ''}>MOM</option>
            <option value="som" ${state.defuzzMethod === 'som' ? 'selected' : ''}>SOM</option>
            <option value="lom" ${state.defuzzMethod === 'lom' ? 'selected' : ''}>LOM</option>
          </select></label>
          <button type="button" class="btn-xs" id="mam-toggle-mf">${state.showMFEditor ? 'Hide' : 'Edit'} Output MFs</button>
        </div>
      </div>

      ${mfEditorHtml}

      <div class="stage-card card">
        <div class="stage-badge">STAGE 1</div>
        <div class="card-head"><h3>Fuzzification of Crisp Inputs</h3><span class="badge-muted">x₀ = ${M.fmt(state.x0, 1)}, y₀ = ${M.fmt(state.y0, 1)}</span></div>
        <div class="grid-2">
          ${renderVarPlot(fis.input1, state.x0)}
          ${renderVarPlot(fis.input2, state.y0)}
        </div>
      </div>

      <div class="stage-card card">
        <div class="stage-badge">STAGE 2</div>
        <div class="card-head">
          <h3>Rule Evaluation &amp; ${state.impOp === 'min' ? 'Clipping (min)' : 'Scaling (prod)'}</h3>
          <span class="badge-muted">${res.ruleResults.filter((r) => r.firing > 0.001).length} / ${res.ruleResults.length} rules active</span>
        </div>
        <div class="rule-eval-list">${ruleRowsHtml}</div>
      </div>

      <div class="grid-2">
        <div class="stage-card card">
          <div class="stage-badge">STAGE 3</div>
          <div class="card-head"><h3>Aggregation (${state.aggOp === 'max' ? 'max' : 'bounded sum'})</h3></div>
          ${stage3Svg}
          <p class="muted xs" style="margin-top:6px;">Bold curve shows the combined output fuzzy set μ<sub>agg</sub>(z) formed across all active rules.</p>
        </div>
        <div class="stage-card card">
          <div class="stage-badge">STAGE 4</div>
          <div class="card-head"><h3>Defuzzification Comparison</h3></div>
          ${stage4Svg}
          <div class="defuzz-pills">
            ${defuzzMeta
              .map(
                (d) => `<button type="button" class="defuzz-chip ${state.defuzzMethod === d.id ? 'active' : ''}" data-dz="${d.id}">
                  <i class="swatch" style="background:${d.color}"></i>
                  <span>${L.esc(d.label.split(' ')[0])}</span>
                  <strong class="mono">${M.fmt(d.val, 2)}</strong>
                </button>`
              )
              .join('')}
          </div>
        </div>
      </div>

      ${L.texBlockHtml(defuzzFormula, { label: `Active Defuzzification Formula (${state.defuzzMethod.toUpperCase()})`, download: true, filename: 'mamdani-defuzz.tex' })}

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Control Surface: ${L.esc(fis.output.name)} vs. (${L.esc(fis.input1.name)}, ${L.esc(fis.input2.name)})</h3>
            <p class="card-sub">${state.surfaceMode === '3d' ? 'Drag to rotate the 3D surface mesh. Red pin marks the live operating point.' : '2D control heatmap with crosshair at the current crisp inputs.'}</p>
          </div>
          <div class="btn-group">
            <div class="seg-control">
              <button type="button" class="seg-btn ${state.surfaceMode === '3d' ? 'active' : ''}" data-smode="3d">3D Surface</button>
              <button type="button" class="seg-btn ${state.surfaceMode === '2d' ? 'active' : ''}" data-smode="2d">2D Heatmap</button>
            </div>
            ${state.surfaceMode === '3d' ? '<button type="button" class="btn-xs" id="mam-reset-3d">Reset View</button>' : ''}
          </div>
        </div>
        <div class="surface-wrap">
          <canvas id="mam-surface-canvas" class="surface-canvas" height="330"></canvas>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Rule Base Editor (${fis.rules.length} rules)</h3>
          <button type="button" class="btn-xs primary" id="mam-add-rule">+ Add Rule</button>
        </div>
        <div class="table-wrap">
          <table class="data-table compact">
            <thead>
              <tr><th>#</th><th>On</th><th>IF ${L.esc(fis.input1.name)}</th><th>Op</th><th>${L.esc(fis.input2.name)}</th><th>THEN ${L.esc(fis.output.name)}</th><th>Wt</th><th></th></tr>
            </thead>
            <tbody>${editRuleRows}</tbody>
          </table>
        </div>
      </div>
    `;

    // Draw surface / heatmap
    const surfCanvas = container.querySelector('#mam-surface-canvas');
    if (surfCanvas) {
      const grid = M.computeSurfaceGrid(
        fis,
        'mamdani',
        { andOp: state.andOp, orOp: state.orOp, impOp: state.impOp, aggOp: state.aggOp, defuzzMethod: state.defuzzMethod, surfaceSamples: 45 },
        19
      );
      if (state.surfaceMode === '3d') {
        surfaceController = C.attach3DSurface(surfCanvas, {
          Z: grid.Z,
          x1s: grid.x1s,
          x2s: grid.x2s,
          zMin: fis.output.min,
          zMax: fis.output.max,
          xLabel: fis.input1.name,
          yLabel: fis.input2.name,
          zLabel: fis.output.name,
          marker: { x: state.x0, y: state.y0, z: outZ },
          height: 330,
        });
      } else {
        surfaceController = null;
        C.drawHeatmap(surfCanvas, {
          Z: grid.Z,
          xMin: fis.input1.min, xMax: fis.input1.max,
          yMin: fis.input2.min, yMax: fis.input2.max,
          zMin: fis.output.min, zMax: fis.output.max,
          xLabel: `${fis.input1.name} (${fis.input1.unit})`,
          yLabel: `${fis.input2.name} (${fis.input2.unit})`,
          ramp: 'surface',
          marker: { x: state.x0, y: state.y0 },
          height: 300,
        });
      }
    }

    bindEvents(container, state, api);
  }

  function bindEvents(container, state, api) {
    const x0 = container.querySelector('#mam-x0');
    const y0 = container.querySelector('#mam-y0');
    if (x0) x0.addEventListener('input', () => { state.x0 = parseFloat(x0.value); api.refresh(); });
    if (y0) y0.addEventListener('input', () => { state.y0 = parseFloat(y0.value); api.refresh(); });
    [['#mam-and', 'andOp'], ['#mam-or', 'orOp'], ['#mam-imp', 'impOp'], ['#mam-agg', 'aggOp'], ['#mam-defuzz', 'defuzzMethod']].forEach(([sel, k]) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('change', () => { state[k] = el.value; api.refresh(); });
    });
    container.querySelectorAll('[data-dz]').forEach((b) =>
      b.addEventListener('click', () => { state.defuzzMethod = b.dataset.dz; api.refresh(); })
    );
    container.querySelectorAll('[data-smode]').forEach((b) =>
      b.addEventListener('click', () => { state.surfaceMode = b.dataset.smode; api.refresh(); })
    );
    const rst3d = container.querySelector('#mam-reset-3d');
    if (rst3d) rst3d.addEventListener('click', () => surfaceController && surfaceController.reset());
    const togMf = container.querySelector('#mam-toggle-mf');
    if (togMf) togMf.addEventListener('click', () => { state.showMFEditor = !state.showMFEditor; api.refresh(); });

    container.querySelectorAll('[data-out-mf]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const mi = Number(inp.dataset.outMf);
        const pi = Number(inp.dataset.pi);
        const v = parseFloat(inp.value);
        if (Number.isFinite(v)) {
          state.fis.output.mfs[mi].params[pi] = v;
          api.refresh();
        }
      })
    );

    container.querySelectorAll('[data-rule-en]').forEach((chk) =>
      chk.addEventListener('change', () => { state.fis.rules[Number(chk.dataset.ruleEn)].enabled = chk.checked; api.refresh(); })
    );
    container.querySelectorAll('[data-rule-f]').forEach((el) =>
      el.addEventListener('change', () => {
        const r = state.fis.rules[Number(el.dataset.ri)];
        const f = el.dataset.ruleF;
        r[f] = f === 'weight' ? M.clamp01(parseFloat(el.value)) || 1 : el.value;
        api.refresh();
      })
    );
    container.querySelectorAll('[data-rule-del]').forEach((b) =>
      b.addEventListener('click', () => {
        if (state.fis.rules.length > 1) {
          state.fis.rules.splice(Number(b.dataset.ruleDel), 1);
          api.refresh();
        }
      })
    );
    const addR = container.querySelector('#mam-add-rule');
    if (addR)
      addR.addEventListener('click', () => {
        const f = state.fis;
        state.fis.rules.push({
          enabled: true,
          ant1: f.input1.mfs[0].id,
          op: 'AND',
          ant2: f.input2.mfs[1] ? f.input2.mfs[1].id : f.input2.mfs[0].id,
          cons: f.output.mfs[1] ? f.output.mfs[1].id : f.output.mfs[0].id,
          weight: 1,
          sugeno0: 0.5 * (f.output.min + f.output.max),
          sugeno1: [0, 0, 0.5 * (f.output.min + f.output.max)],
        });
        api.refresh();
      });
  }

  function buildTrace(state) {
    const fis = state.fis;
    const res = M.evaluateMamdani(fis, state.x0, state.y0, {
      andOp: state.andOp, orOp: state.orOp, impOp: state.impOp, aggOp: state.aggOp, samples: 201,
    });
    const f1 = fis.input1.mfs.map((m) => `${m.label}: ${M.fmt(res.mu1Map[m.id], 3)}`).join(', ');
    const f2 = fis.input2.mfs.map((m) => `${m.label}: ${M.fmt(res.mu2Map[m.id], 3)}`).join(', ');
    const steps = [
      {
        title: '1. Fuzzification',
        tex: `x_0 = ${M.fmt(state.x0, 2)},\\quad y_0 = ${M.fmt(state.y0, 2)}`,
        note: `${fis.input1.name}: [${f1}] · ${fis.input2.name}: [${f2}]`,
      },
      {
        title: '2. Rule Firing Strengths',
        tex: res.ruleResults.map((rr) => `w_${rr.index + 1} = ${M.fmt(rr.firing, 3)}`).join(',\\; '),
        note: `Using AND = ${state.andOp}, OR = ${state.orOp}, Implication = ${state.impOp}.`,
      },
      {
        title: '3. Defuzzification Summary (201-pt quadrature)',
        tex: `z^*_{\\text{COG}} = ${M.fmt(res.defuzz.centroid, 3)},\\; z^*_{\\text{BOA}} = ${M.fmt(res.defuzz.bisector, 3)},\\; z^*_{\\text{MOM}} = ${M.fmt(res.defuzz.mom, 3)}`,
        note: `SOM = ${M.fmt(res.defuzz.som, 2)}, LOM = ${M.fmt(res.defuzz.lom, 2)}, μ_max = ${M.fmt(res.defuzz.maxMu, 3)}.`,
      },
    ];
    return { title: `Mamdani FIS Trace (${fis.name})`, steps };
  }

  global.ModMamdani = { id: 'mamdani', PRESETS, defaultState, applyPreset, render, buildTrace };
})(window);
