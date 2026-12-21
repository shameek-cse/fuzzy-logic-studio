/* ==========================================================================
   Module 3: Fuzzy Propositions & Tautology (js/mod-logic.js)
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;
  const L = global.FuzzyLatex;
  const C = global.FuzzyCharts;

  const PRESETS = {
    standard: {
      name: 'Modus Ponens & Implication Comparison',
      a: 0.7, b: 0.45, c: 0.8, hedge: 'very', impId: 'lukasiewicz',
      tautId: 'mp', logicId: 'lukasiewicz',
    },
    lem_fail: {
      name: 'Excluded Middle Failure (Zadeh, p=0.5)',
      a: 0.5, b: 0.5, c: 0.5, hedge: 'none', impId: 'zadeh',
      tautId: 'lem', logicId: 'zadeh',
    },
    peirce_break: {
      name: "Peirce's Law Counterexample",
      a: 0.5, b: 0.0, c: 0.5, hedge: 'none', impId: 'lukasiewicz',
      tautId: 'peirce', logicId: 'lukasiewicz',
    },
    mamdani_vs_kd: {
      name: 'Engineering vs. Classical (a=0.1, b=0.2)',
      a: 0.1, b: 0.2, c: 0.9, hedge: 'somewhat', impId: 'mamdani',
      tautId: 'impEq', logicId: 'kleeneDienes',
    },
  };

  function defaultState() {
    return {
      presetId: 'standard',
      tab: 'implications', // propositions | implications | tautology
      a: 0.7,
      b: 0.45,
      c: 0.8,
      hedge: 'very',
      impId: 'lukasiewicz',
      ruleOp: 'AND',
      tautId: 'lem',
      logicId: 'zadeh',
      p: 0.5,
      q: 0.4,
    };
  }

  function applyPreset(state, id) {
    const p = PRESETS[id];
    if (!p) return;
    state.presetId = id;
    state.a = p.a; state.b = p.b; state.c = p.c;
    state.p = p.a; state.q = p.b;
    state.hedge = p.hedge;
    state.impId = p.impId;
    state.tautId = p.tautId;
    state.logicId = p.logicId;
  }

  function buildImpGrid(impId, n = 21) {
    const fn = M.IMPLICATIONS[impId].fn;
    const Z = [];
    for (let j = 0; j < n; j++) {
      const b = j / (n - 1);
      const row = [];
      for (let i = 0; i < n; i++) {
        const a = i / (n - 1);
        row.push(fn(a, b));
      }
      Z.push(row);
    }
    return Z;
  }

  function render(container, state, api) {
    const hedge = M.HEDGES[state.hedge] || M.HEDGES.none;
    const qualifiedA = M.round(hedge.fn(state.a), 4);
    const imp = M.IMPLICATIONS[state.impId] || M.IMPLICATIONS.lukasiewicz;

    // Proposition canonical forms calculations
    const condVal = M.round(imp.fn(state.a, state.b), 4);
    const conjAnt = M.round(Math.min(state.a, state.b), 4);
    const disjAnt = M.round(Math.max(state.a, state.b), 4);
    const conjRule = M.round(imp.fn(conjAnt, state.c), 4);
    const disjRule = M.round(imp.fn(disjAnt, state.c), 4);
    const elseRule = M.round(Math.max(imp.fn(state.a, state.b), Math.min(1 - state.a, state.c)), 4);

    // Implication comparison matrix rows
    const impIds = Object.keys(M.IMPLICATIONS);
    const compRows = impIds
      .map((id) => {
        const obj = M.IMPLICATIONS[id];
        const ax = M.checkImplicationAxioms(id);
        const tick = (ok) => (ok ? '<span class="ok-mark">✓</span>' : '<span class="err-mark">✗</span>');
        return `
          <tr class="${state.impId === id ? 'row-active' : ''}" data-pick-imp="${id}" style="cursor:pointer;">
            <td><strong>${L.esc(obj.label)}</strong><div class="muted xs">${L.esc(obj.category)}</div></td>
            <td>${L.renderTex(obj.formula, false)}</td>
            <td class="mono bold color-res">${M.fmt(obj.fn(state.a, state.b), 3)}</td>
            <td class="center">${tick(ax.classicalTable)}</td>
            <td class="center">${tick(ax.identity)}</td>
            <td class="center">${tick(ax.neutrality)}</td>
            <td class="center">${tick(ax.dominanceF)}</td>
            <td class="center">${tick(ax.contraposition)}</td>
            <td class="center">${tick(ax.orderProp)}</td>
          </tr>`;
      })
      .join('');

    // Boundary truth table for all 5 operators
    const bCases = [[0,0],[0,1],[1,0],[1,1]];
    const bRows = bCases
      .map(([a, b]) => {
        const classic = a === 0 || b === 1 ? 1 : 0;
        const cells = impIds
          .map((id) => {
            const v = M.IMPLICATIONS[id].fn(a, b);
            const match = v === classic;
            return `<td class="mono center ${match ? '' : 'cell-mismatch'}">${v}</td>`;
          })
          .join('');
        return `<tr><td class="mono center">${a}</td><td class="mono center">${b}</td><td class="mono center bold">${classic}</td>${cells}</tr>`;
      })
      .join('');

    // Tautology analysis
    const ta = M.analyzeTautology(state.tautId, state.logicId, 21);
    const Lsys = ta.logic;
    const curTautVal = M.round(ta.tautology.eval(Lsys, state.p, state.q), 4);

    container.innerHTML = `
      <div class="toolbar-card card">
        <div class="toolbar-row">
          <div class="slider-inline">
            <label>a = μ<sub>A</sub>(x): <strong class="mono">${M.fmt(state.a, 2)}</strong></label>
            <input type="range" id="log-a" min="0" max="1" step="0.05" value="${state.a}"/>
          </div>
          <div class="slider-inline">
            <label>b = μ<sub>B</sub>(y): <strong class="mono">${M.fmt(state.b, 2)}</strong></label>
            <input type="range" id="log-b" min="0" max="1" step="0.05" value="${state.b}"/>
          </div>
          <div class="slider-inline">
            <label>c = μ<sub>C</sub>(z): <strong class="mono">${M.fmt(state.c, 2)}</strong></label>
            <input type="range" id="log-c" min="0" max="1" step="0.05" value="${state.c}"/>
          </div>
          <select id="log-imp" class="select-sm">
            ${impIds.map((id) => `<option value="${id}" ${state.impId === id ? 'selected' : ''}>${L.esc(M.IMPLICATIONS[id].label)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Canonical Fuzzy Proposition Forms</h3>
          <select id="log-hedge" class="select-sm">
            ${Object.entries(M.HEDGES).map(([k, h]) => `<option value="${k}" ${state.hedge === k ? 'selected' : ''}>Hedge: ${L.esc(h.label)}</option>`).join('')}
          </select>
        </div>
        <div class="grid-3">
          <div class="prop-card">
            <div class="mini-title">1. Unconditional &amp; Unqualified</div>
            <div class="prop-expr"><em>"x is A"</em></div>
            ${L.renderTex(`T(p) = \\mu_A(x) = ${M.fmt(state.a, 2)}`, true)}
          </div>
          <div class="prop-card">
            <div class="mini-title">2. Qualified (Linguistic Hedge)</div>
            <div class="prop-expr"><em>"x is ${L.esc(state.hedge === 'none' ? 'A' : state.hedge + ' A')}"</em></div>
            ${L.renderTex(`T(p) = ${hedge.latex} = ${M.fmt(qualifiedA, 3)}`, true)}
          </div>
          <div class="prop-card">
            <div class="mini-title">3. Conditional Rule (${L.esc(imp.label)})</div>
            <div class="prop-expr"><em>"IF x is A THEN y is B"</em></div>
            ${L.renderTex(`I(a, b) = ${M.fmt(condVal, 3)}`, true)}
          </div>
          <div class="prop-card">
            <div class="mini-title">4. Conjunctive Antecedent</div>
            <div class="prop-expr"><em>"IF x is A <strong>AND</strong> y is B THEN z is C"</em></div>
            ${L.renderTex(`I(\\min(${M.fmt(state.a,2)},${M.fmt(state.b,2)}), ${M.fmt(state.c,2)}) = ${M.fmt(conjRule, 3)}`, true)}
          </div>
          <div class="prop-card">
            <div class="mini-title">5. Disjunctive Antecedent</div>
            <div class="prop-expr"><em>"IF x is A <strong>OR</strong> y is B THEN z is C"</em></div>
            ${L.renderTex(`I(\\max(${M.fmt(state.a,2)},${M.fmt(state.b,2)}), ${M.fmt(state.c,2)}) = ${M.fmt(disjRule, 3)}`, true)}
          </div>
          <div class="prop-card">
            <div class="mini-title">6. Conditional with ELSE</div>
            <div class="prop-expr"><em>"IF x is A THEN y is B ELSE z is C"</em></div>
            ${L.renderTex(`\\max(I(a,b), \\min(1-a,c)) = ${M.fmt(elseRule, 3)}`, true)}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Implication Operators Comparison Matrix</h3>
          <span class="badge-muted">Click a row to highlight its 2D surface</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Operator</th>
                <th>Formula I(a, b)</th>
                <th>I(${M.fmt(state.a,2)}, ${M.fmt(state.b,2)})</th>
                <th title="Matches Boolean table on {0,1}">{0,1}</th>
                <th title="I(a,a) = 1">Identity</th>
                <th title="I(1,b) = b">Neutral</th>
                <th title="I(0,b) = 1">Dom. F</th>
                <th title="I(a,b) = I(1-b,1-a)">Contrap.</th>
                <th title="a ≤ b ⇒ I(a,b) = 1">Order</th>
              </tr>
            </thead>
            <tbody>${compRows}</tbody>
          </table>
        </div>
        <div class="grid-2" style="margin-top:14px;">
          <div>
            <div class="mini-title">Classical Boundary Check (red = disagrees with Boolean a ⇒ b)</div>
            <table class="data-table compact">
              <thead>
                <tr><th>a</th><th>b</th><th>a ⇒ b</th><th>Mam.</th><th>Lar.</th><th>Zad.</th><th>K–D</th><th>Łuk.</th></tr>
              </thead>
              <tbody>${bRows}</tbody>
            </table>
            <div class="note-box" style="margin-top:10px;">
              <strong>${L.esc(imp.label)}:</strong> ${L.esc(imp.note)}
            </div>
          </div>
          <div>
            <div class="mini-title">2D Truth Surface: ${L.esc(imp.label)} I(a, b)</div>
            <canvas id="log-imp-canvas" class="hm-canvas" height="230"></canvas>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3>Fuzzy Tautology &amp; Truth-Value Evaluator</h3>
            <p class="card-sub">Testing classical Boolean tautologies across graded truth assignments (p, q) ∈ [0, 1]².</p>
          </div>
          <div class="btn-group">
            <select id="log-taut" class="select-sm">
              ${M.TAUTOLOGIES.map((t) => `<option value="${t.id}" ${state.tautId === t.id ? 'selected' : ''}>${L.esc(t.name)}</option>`).join('')}
            </select>
            <select id="log-sys" class="select-sm">
              ${Object.values(M.LOGIC_SYSTEMS).map((ls) => `<option value="${ls.id}" ${state.logicId === ls.id ? 'selected' : ''}>${L.esc(ls.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        ${L.texBlockHtml(ta.tautology.latex, { label: `${ta.tautology.name} in ${ta.logic.label}`, display: true })}

        <div class="status-banner ${ta.isOneTautology ? 'banner-ok' : ta.isPositiveTautology ? 'banner-warn' : 'banner-err'}">
          <strong>
            ${ta.isOneTautology ? '✓ Strict 1-Tautology (v(φ) ≡ 1)' : ta.isPositiveTautology ? '◐ Partial / 0.5-Valid (fails strict 1-tautology)' : '✗ NOT a Tautology (drops below 0.5)'}
          </strong>
          <span class="mono">Classical {0,1}: ${ta.isClassicalTautology ? 'VALID' : 'INVALID'} &nbsp;|&nbsp; min = <strong>${M.fmt(ta.min, 3)}</strong> &nbsp;|&nbsp; mean = <strong>${M.fmt(ta.mean, 3)}</strong></span>
        </div>

        <div class="grid-2" style="margin-top:12px;">
          <div>
            <div class="slider-stack">
              <div class="slider-inline">
                <label>p: <strong class="mono">${M.fmt(state.p, 2)}</strong></label>
                <input type="range" id="log-p" min="0" max="1" step="0.05" value="${state.p}"/>
              </div>
              ${
                ta.tautology.vars === 2
                  ? `<div class="slider-inline">
                      <label>q: <strong class="mono">${M.fmt(state.q, 2)}</strong></label>
                      <input type="range" id="log-q" min="0" max="1" step="0.05" value="${state.q}"/>
                    </div>`
                  : ''
              }
            </div>
            <div class="kpi-grid" style="margin-top:10px;">
              <div class="kpi">
                <span class="kpi-label">Evaluated Truth v(φ)</span>
                <span class="kpi-val mono">${M.fmt(curTautVal, 4)}</span>
              </div>
              <div class="kpi">
                <span class="kpi-label">Worst Counterexample</span>
                <span class="kpi-val mono">(${M.fmt(ta.counterexample.p, 2)}${ta.tautology.vars === 2 ? `, ${M.fmt(ta.counterexample.q, 2)}` : ''}) → ${M.fmt(ta.counterexample.value, 3)}</span>
              </div>
            </div>
            <button type="button" class="btn-xs primary" id="log-load-ce" style="margin-top:10px;">Load Counterexample into Sliders</button>
            <div class="note-box" style="margin-top:10px;">
              <strong>Why Graded Truth Differs:</strong> ${L.esc(ta.tautology.explain)}
            </div>
          </div>
          <div>
            <div class="mini-title">${ta.tautology.vars === 2 ? 'v(φ) Heatmap over (p, q) ∈ [0, 1]²' : 'v(φ) Curve vs. p ∈ [0, 1]'}</div>
            ${
              ta.tautology.vars === 2
                ? `<canvas id="log-taut-canvas" class="hm-canvas" height="230"></canvas>`
                : C.svgLinePlot({
                    xs: M.sampleDomain(0, 1, 101),
                    xMin: 0, xMax: 1, yMin: 0, yMax: 1.05,
                    xLabel: 'Truth value p', yLabel: 'v(φ)',
                    hLine: { y: 1, color: C.themeColors().green, label: 'Tautology = 1' },
                    series: [{ ys: M.sampleDomain(0, 1, 101).map((x) => ta.tautology.eval(Lsys, x, 0)), color: C.themeColors().a, width: 2.6, fill: C.themeColors().a, fillOpacity: 0.14 }],
                    dots: [{ x: state.p, y: curTautVal, color: C.themeColors().red, label: M.fmt(curTautVal, 2) }],
                    height: 225,
                  })
            }
          </div>
        </div>
      </div>
    `;

    // Draw Canvas heatmaps
    const impCanvas = container.querySelector('#log-imp-canvas');
    if (impCanvas) {
      C.drawHeatmap(impCanvas, {
        Z: buildImpGrid(state.impId, 25),
        xMin: 0, xMax: 1, yMin: 0, yMax: 1, zMin: 0, zMax: 1,
        xLabel: 'Antecedent a = μ_A(x)', yLabel: 'Consequent b = μ_B(y)',
        ramp: 'viridis',
        marker: { x: state.a, y: state.b },
        height: 230,
      });
    }
    const tautCanvas = container.querySelector('#log-taut-canvas');
    if (tautCanvas && ta.tautology.vars === 2) {
      // grid is indexed [p][q]; transpose so x=p, y=q
      const Z = [];
      for (let qIdx = 0; qIdx < ta.steps; qIdx++) {
        const row = [];
        for (let pIdx = 0; pIdx < ta.steps; pIdx++) row.push(ta.grid[pIdx][qIdx]);
        Z.push(row);
      }
      C.drawHeatmap(tautCanvas, {
        Z,
        xMin: 0, xMax: 1, yMin: 0, yMax: 1, zMin: 0, zMax: 1,
        xLabel: 'p', yLabel: 'q',
        ramp: 'surface',
        marker: { x: state.p, y: state.q },
        height: 230,
      });
    }

    bindEvents(container, state, api, ta);
  }

  function bindEvents(container, state, api, ta) {
    [['#log-a', 'a'], ['#log-b', 'b'], ['#log-c', 'c'], ['#log-p', 'p'], ['#log-q', 'q']].forEach(([sel, key]) => {
      const el = container.querySelector(sel);
      if (el) el.addEventListener('input', () => { state[key] = parseFloat(el.value); api.refresh(); });
    });
    const imp = container.querySelector('#log-imp');
    if (imp) imp.addEventListener('change', () => { state.impId = imp.value; api.refresh(); });
    container.querySelectorAll('[data-pick-imp]').forEach((tr) =>
      tr.addEventListener('click', () => { state.impId = tr.dataset.pickImp; api.refresh(); })
    );
    const hd = container.querySelector('#log-hedge');
    if (hd) hd.addEventListener('change', () => { state.hedge = hd.value; api.refresh(); });
    const ts = container.querySelector('#log-taut');
    if (ts) ts.addEventListener('change', () => { state.tautId = ts.value; api.refresh(); });
    const ls = container.querySelector('#log-sys');
    if (ls) ls.addEventListener('change', () => { state.logicId = ls.value; api.refresh(); });
    const ce = container.querySelector('#log-load-ce');
    if (ce)
      ce.addEventListener('click', () => {
        state.p = ta.counterexample.p;
        state.q = ta.counterexample.q;
        api.refresh();
      });
  }

  function buildTrace(state) {
    const imp = M.IMPLICATIONS[state.impId];
    const ta = M.analyzeTautology(state.tautId, state.logicId, 21);
    const val = M.round(imp.fn(state.a, state.b), 4);
    const tv = M.round(ta.tautology.eval(ta.logic, state.p, state.q), 4);
    return {
      title: 'Fuzzy Propositions & Tautology Proof Trace',
      steps: [
        {
          title: `1. ${imp.label} Implication Evaluation`,
          tex: `${imp.formula} = ${M.fmt(val, 4)}`,
          note: `Evaluated at a = ${M.fmt(state.a, 2)}, b = ${M.fmt(state.b, 2)}.`,
        },
        {
          title: `2. ${ta.tautology.name} in ${ta.logic.label}`,
          tex: `v(${ta.tautology.latex}) = ${M.fmt(tv, 4)}`,
          note: `Sampled over 21×21 = 441 truth assignments: min = ${M.fmt(ta.min, 3)}, max = ${M.fmt(ta.max, 3)}, mean = ${M.fmt(ta.mean, 3)}.`,
        },
        {
          title: '3. Counterexample Check',
          tex: `v(\\phi(${M.fmt(ta.counterexample.p, 2)}${ta.tautology.vars === 2 ? `, ${M.fmt(ta.counterexample.q, 2)}` : ''})) = ${M.fmt(ta.counterexample.value, 4)}`,
          note: ta.isOneTautology
            ? 'No counterexample found — formula is a strict 1-tautology across the sampled domain.'
            : 'Strict 1-tautology fails at the assignment above.',
        },
      ],
    };
  }

  global.ModLogic = { id: 'logic', PRESETS, defaultState, applyPreset, render, buildTrace };
})(window);
