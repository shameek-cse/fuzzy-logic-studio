/* ==========================================================================
   Module 2: Fuzzy Relations & Composition (js/mod-relations.js)
   ========================================================================== */
(function (global) {
  'use strict';

  const M = global.FuzzyMath;
  const L = global.FuzzyLatex;
  const C = global.FuzzyCharts;

  const PRESETS = {
    diagnostic: {
      name: 'Medical Diagnosis (3×3 ∘ 3×3)',
      m: 3, n: 3, p: 3,
      rowLabels: ['Fever', 'Cough', 'Fatigue'],
      midLabels: ['Flu', 'Cold', 'Allergy'],
      colLabels: ['Rest', 'Antiviral', 'Antihist.'],
      R: [[0.9, 0.4, 0.1], [0.7, 0.8, 0.6], [0.8, 0.5, 0.3]],
      S: [[0.8, 0.7, 0.2], [0.9, 0.1, 0.3], [0.3, 0.0, 0.9]],
    },
    equiv: {
      name: 'Equivalence Relation (Similarity)',
      m: 3, n: 3, p: 3,
      rowLabels: ['x₁', 'x₂', 'x₃'],
      midLabels: ['x₁', 'x₂', 'x₃'],
      colLabels: ['x₁', 'x₂', 'x₃'],
      R: [[1.0, 0.8, 0.4], [0.8, 1.0, 0.4], [0.4, 0.4, 1.0]],
      S: [[1.0, 0.8, 0.4], [0.8, 1.0, 0.4], [0.4, 0.4, 1.0]],
    },
    nontrans: {
      name: 'Non-Transitive Cycle (Closure Demo)',
      m: 4, n: 4, p: 4,
      rowLabels: ['a', 'b', 'c', 'd'],
      midLabels: ['a', 'b', 'c', 'd'],
      colLabels: ['a', 'b', 'c', 'd'],
      R: [
        [1.0, 0.9, 0.2, 0.0],
        [0.9, 1.0, 0.8, 0.1],
        [0.2, 0.8, 1.0, 0.7],
        [0.0, 0.1, 0.7, 1.0],
      ],
      S: [
        [1.0, 0.9, 0.2, 0.0],
        [0.9, 1.0, 0.8, 0.1],
        [0.2, 0.8, 1.0, 0.7],
        [0.0, 0.1, 0.7, 1.0],
      ],
    },
    rect: {
      name: 'Candidate → Skill → Role (3×4 ∘ 4×2)',
      m: 3, n: 4, p: 2,
      rowLabels: ['Alice', 'Bob', 'Chen'],
      midLabels: ['ML', 'Systems', 'Math', 'UI'],
      colLabels: ['Research', 'Platform'],
      R: [
        [0.9, 0.4, 0.8, 0.3],
        [0.5, 0.95, 0.6, 0.5],
        [0.7, 0.6, 0.75, 0.85],
      ],
      S: [
        [0.95, 0.4],
        [0.5, 0.95],
        [0.9, 0.6],
        [0.3, 0.7],
      ],
    },
  };

  let animTimer = null;

  function defaultState() {
    const p = PRESETS.diagnostic;
    return {
      presetId: 'diagnostic',
      mode: 'maxmin',
      compareAll: false,
      m: p.m, n: p.n, p: p.p,
      rowLabels: p.rowLabels.slice(),
      midLabels: p.midLabels.slice(),
      colLabels: p.colLabels.slice(),
      R: p.R.map((r) => r.slice()),
      S: p.S.map((r) => r.slice()),
      selectedCell: { i: 0, j: 0 },
      animating: false,
      animStep: null, // {i, j, k}
      cartA: [0.2, 0.8, 1.0],
      cartB: [0.5, 0.9, 0.3],
      cartOp: 'min',
      showClosurePreview: false,
    };
  }

  function applyPreset(state, id) {
    stopAnim(state);
    const p = PRESETS[id];
    if (!p) return;
    state.presetId = id;
    state.m = p.m; state.n = p.n; state.p = p.p;
    state.rowLabels = p.rowLabels.slice();
    state.midLabels = p.midLabels.slice();
    state.colLabels = p.colLabels.slice();
    state.R = p.R.map((r) => r.slice());
    state.S = p.S.map((r) => r.slice());
    state.selectedCell = { i: 0, j: 0 };
    state.cartA = Array.from({ length: p.m }, (_, i) => M.round((i + 1) / (p.m + 0.5), 2));
    state.cartB = Array.from({ length: p.n }, (_, i) => M.round(1 - i / (p.n + 0.5), 2));
  }

  function resizeMatrix(mat, rows, cols, fill = 0.5) {
    const out = [];
    for (let i = 0; i < rows; i++) {
      const r = [];
      for (let j = 0; j < cols; j++) {
        r.push(mat[i] && mat[i][j] !== undefined ? mat[i][j] : (i === j ? 1 : fill));
      }
      out.push(r);
    }
    return out;
  }

  function stopAnim(state) {
    if (animTimer) {
      clearInterval(animTimer);
      animTimer = null;
    }
    state.animating = false;
  }

  function cellBg(val) {
    const c = C.rampAcademic(M.clamp01(val));
    return {
      bg: C.rgbStr(c),
      fg: val >= 0.58 ? '#ffffff' : '#0f172a',
    };
  }

  function renderMatrixEditor(name, Mtx, rLabels, cLabels, animHighlight) {
    const head = cLabels.map((l) => `<th>${L.esc(l)}</th>`).join('');
    const body = Mtx.map((row, i) => {
      const cells = row
        .map((v, j) => {
          const st = cellBg(v);
          const isHL = animHighlight && animHighlight(i, j);
          return `<td class="hm-cell ${isHL ? 'hl-active' : ''}" style="background:${st.bg};color:${st.fg};">
            <input type="number" min="0" max="1" step="0.05" value="${M.fmt(v, 2)}" data-mat="${name}" data-i="${i}" data-j="${j}" style="color:${st.fg};" aria-label="${name}[${i + 1},${j + 1}]"/>
          </td>`;
        })
        .join('');
      return `<tr><th>${L.esc(rLabels[i])}</th>${cells}</tr>`;
    }).join('');
    return `<table class="matrix-table"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  function renderResultMatrix(T, rLabels, cLabels, selected, animStep) {
    const head = cLabels.map((l) => `<th>${L.esc(l)}</th>`).join('');
    const body = T.map((row, i) => {
      const cells = row
        .map((v, j) => {
          const st = cellBg(v);
          const isSel = selected && selected.i === i && selected.j === j;
          const isAnim = animStep && animStep.i === i && animStep.j === j;
          return `<td class="hm-cell hm-clickable ${isSel ? 'hl-selected' : ''} ${isAnim ? 'hl-active' : ''}" style="background:${st.bg};color:${st.fg};" data-sel-i="${i}" data-sel-j="${j}" title="Click to inspect cell (${i + 1}, ${j + 1})">
            <span class="mono bold">${M.fmt(v, 2)}</span>
          </td>`;
        })
        .join('');
      return `<tr><th>${L.esc(rLabels[i])}</th>${cells}</tr>`;
    }).join('');
    return `<table class="matrix-table"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  function renderStaticMatrix(Mtx, rLabels, cLabels, highlightFn) {
    const head = cLabels.map((l) => `<th>${L.esc(l)}</th>`).join('');
    const body = Mtx.map((row, i) => {
      const cells = row
        .map((v, j) => {
          const st = cellBg(v);
          const hl = highlightFn && highlightFn(i, j, v);
          return `<td class="hm-cell ${hl ? 'hl-warn' : ''}" style="background:${st.bg};color:${st.fg};"><span class="mono">${M.fmt(v, 2)}</span></td>`;
        })
        .join('');
      return `<tr><th>${L.esc(rLabels[i])}</th>${cells}</tr>`;
    }).join('');
    return `<table class="matrix-table compact"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
  }

  function render(container, state, api) {
    const op = M.COMP_OPS[state.mode] || M.COMP_OPS.maxmin;
    const res = M.composeRelations(state.R, state.S, state.mode);
    const si = Math.min(state.selectedCell.i, state.m - 1);
    const sj = Math.min(state.selectedCell.j, state.p - 1);
    state.selectedCell = { i: si, j: sj };
    const trace = res.traces[si][sj];

    const prop = M.analyzeRelationProperties(state.R);
    const cartM = M.cartesianProduct(state.cartA, state.cartB, state.cartOp);

    // Live animation step readout
    let animBanner = '';
    if (state.animStep) {
      const { i, j, k } = state.animStep;
      const tCur = res.traces[i][j];
      const partial = tCur.terms.slice(0, k + 1);
      const runningMax = Math.max(...partial.map((t) => t.val));
      const curTerm = tCur.terms[k];
      animBanner = `
        <div class="status-banner banner-info">
          <strong>Animating T[${i + 1}, ${j + 1}] (${L.esc(state.rowLabels[i])} → ${L.esc(state.colLabels[j])})</strong>
          <span class="mono">k=${k + 1}/${state.n} (${L.esc(state.midLabels[k])}): ${op.innerLabel}(${M.fmt(curTerm.r, 2)}, ${M.fmt(curTerm.s, 2)}) = <strong>${M.fmt(curTerm.val, 2)}</strong> &nbsp;|&nbsp; running max = <strong>${M.fmt(runningMax, 2)}</strong></span>
        </div>`;
    }

    // Comparison matrices if toggled
    let compareHtml = '';
    if (state.compareAll) {
      const rMM = M.composeRelations(state.R, state.S, 'maxmin').matrix;
      const rMP = M.composeRelations(state.R, state.S, 'maxprod').matrix;
      const rMA = M.composeRelations(state.R, state.S, 'maxavg').matrix;
      compareHtml = `
        <div class="card">
          <div class="card-head">
            <h3>Operator Comparison: R • S ≤ R ∘ S ≤ R ∘<sub>avg</sub> S</h3>
            <span class="badge-muted">Holds element-wise on [0,1]</span>
          </div>
          <div class="grid-3">
            <div>
              <div class="mini-title">Max-Product (R • S)</div>
              ${renderStaticMatrix(rMP, state.rowLabels, state.colLabels)}
            </div>
            <div>
              <div class="mini-title">Max-Min (R ∘ S)</div>
              ${renderStaticMatrix(rMM, state.rowLabels, state.colLabels)}
            </div>
            <div>
              <div class="mini-title">Max-Average (R ∘<sub>avg</sub> S)</div>
              ${renderStaticMatrix(rMA, state.rowLabels, state.colLabels)}
            </div>
          </div>
        </div>`;
    }

    // Cell trace expansion
    const termPills = trace.terms
      .map(
        (t) => `
        <div class="trace-term ${t.k === trace.bestK ? 'winner' : ''}">
          <span class="muted">k=${t.k + 1} (${L.esc(state.midLabels[t.k])})</span>
          <span class="mono">${op.innerLabel}(${M.fmt(t.r, 2)}, ${M.fmt(t.s, 2)}) = <strong>${M.fmt(t.val, 2)}</strong></span>
          ${t.k === trace.bestK ? '<span class="badge-win">MAX</span>' : ''}
        </div>`
      )
      .join('');

    const cellLatex = `t_{${si + 1},${sj + 1}} = \\max\\!\\left(${trace.terms.map((t) => op.innerLatex(t.r, t.s)).join(', ')}\\right) = \\max(${trace.terms.map((t) => M.fmt(t.val, 2)).join(', ')}) = ${M.fmt(trace.value, 2)}`;
    const fullEqLatex = `T = R ${op.latexSym.replace('R ', '').replace(' S', '')} S = ${M.matrixLatex(state.R)} ${op.latexSym.replace('R ', '').replace(' S', '')} ${M.matrixLatex(state.S)} = ${M.matrixLatex(res.matrix)}`;

    // Relational Properties card
    let propsHtml = '';
    if (!prop.isSquare) {
      propsHtml = `<div class="note-box">${L.esc(prop.note)} Switch to a square preset (e.g., <em>Equivalence Relation</em> or <em>Non-Transitive Cycle</em>) or set m = n.</div>`;
    } else {
      const badge = (ok, yes, no) => `<span class="badge ${ok ? 'badge-ok' : 'badge-err'}">${ok ? `✓ ${yes}` : `✗ ${no}`}</span>`;
      const violSet = new Set(prop.transViolations.map((v) => `${v.i},${v.j}`));
      propsHtml = `
        <div class="prop-grid">
          <div class="prop-item">
            <div class="prop-top"><strong>Reflexivity</strong>${badge(prop.reflexive, 'Reflexive', 'Not Reflexive')}</div>
            <p class="muted">∀i, r<sub>ii</sub> = 1. α-reflexive level: <strong class="mono">${M.fmt(prop.alphaReflexive, 2)}</strong>. ${prop.irreflexive ? 'Irreflexive (diag = 0).' : ''}</p>
          </div>
          <div class="prop-item">
            <div class="prop-top"><strong>Symmetry</strong>${badge(prop.symmetric, 'Symmetric', 'Not Symmetric')}</div>
            <p class="muted">∀i,j, r<sub>ij</sub> = r<sub>ji</sub>. ${prop.symViolations.length ? `${prop.symViolations.length} asymmetric pair(s).` : 'All off-diagonal pairs match.'} ${prop.antisymmetric ? 'Antisymmetric.' : ''}</p>
          </div>
          <div class="prop-item">
            <div class="prop-top"><strong>Max-Min Transitivity</strong>${badge(prop.transitive, 'Transitive', `${prop.transViolations.length} Violation(s)`)}</div>
            <p class="muted">∀i,j, r<sub>ij</sub> ≥ (R ∘ R)<sub>ij</sub>. ${prop.transViolations.length ? `First violation at (${prop.transViolations[0].i + 1},${prop.transViolations[0].j + 1}): ${M.fmt(prop.transViolations[0].r2ij, 2)} &gt; ${M.fmt(prop.transViolations[0].rij, 2)}.` : 'R² ⊆ R holds everywhere.'}</p>
          </div>
          <div class="prop-item">
            <div class="prop-top"><strong>Classification</strong>
              ${prop.isEquivalence ? '<span class="badge badge-ok">Equivalence / Similarity</span>' : prop.isTolerance ? '<span class="badge badge-info">Tolerance Relation</span>' : '<span class="badge badge-muted">General Fuzzy Relation</span>'}
            </div>
            <p class="muted">Transitive closure R<sub>T</sub> converges in <strong>${prop.transIterations}</strong> squaring step(s).</p>
          </div>
        </div>
        <div class="btn-group" style="margin:12px 0 8px;">
          <button type="button" class="btn-xs ${state.showClosurePreview ? 'active' : ''}" id="rel-toggle-closure">${state.showClosurePreview ? 'Hide' : 'Show'} R² &amp; Closures</button>
          <button type="button" class="btn-xs" id="rel-apply-equiv">Replace R with Equivalence Closure</button>
        </div>
        ${
          state.showClosurePreview
            ? `<div class="grid-3">
                <div><div class="mini-title">R² = R ∘ R (red = violates R)</div>${renderStaticMatrix(prop.R2, state.rowLabels, state.midLabels, (i, j) => violSet.has(`${i},${j}`))}</div>
                <div><div class="mini-title">Transitive Closure R<sub>T</sub></div>${renderStaticMatrix(prop.transClosure, state.rowLabels, state.midLabels)}</div>
                <div><div class="mini-title">Equivalence Closure R*</div>${renderStaticMatrix(prop.equivClosure, state.rowLabels, state.midLabels)}</div>
              </div>`
            : ''
        }`;
    }

    container.innerHTML = `
      <div class="toolbar-card card">
        <div class="toolbar-row">
          <div class="seg-control">
            ${Object.values(M.COMP_OPS)
              .map((o) => `<button type="button" class="seg-btn ${state.mode === o.id ? 'active' : ''}" data-comp="${o.id}">${L.esc(o.label)} (${L.esc(o.symbol)})</button>`)
              .join('')}
          </div>
          <label class="toggle-inline"><input type="checkbox" id="rel-compare" ${state.compareAll ? 'checked' : ''}/> Compare all 3</label>
          <div class="btn-group">
            <button type="button" class="btn-xs primary" id="rel-play">${state.animating ? '⏸ Pause' : '▶ Animate'}</button>
            <button type="button" class="btn-xs" id="rel-step">Step k</button>
            <button type="button" class="btn-xs" id="rel-reset-anim">Reset</button>
          </div>
        </div>
        <div class="toolbar-row muted small">
          <span>Dimensions:
            m=<select id="rel-m" class="select-xs">${[2,3,4,5].map(v => `<option ${state.m===v?'selected':''}>${v}</option>`).join('')}</select>
            n=<select id="rel-n" class="select-xs">${[2,3,4,5].map(v => `<option ${state.n===v?'selected':''}>${v}</option>`).join('')}</select>
            p=<select id="rel-p" class="select-xs">${[2,3,4,5].map(v => `<option ${state.p===v?'selected':''}>${v}</option>`).join('')}</select>
          </span>
          <span>Click any cell in <strong>T</strong> to expand its min/max reduction trace.</span>
        </div>
      </div>

      ${animBanner}

      <div class="matrix-trio">
        <div class="card">
          <div class="card-head"><h3>Matrix R (${state.m}×${state.n})</h3></div>
          <div class="table-wrap">${renderMatrixEditor('R', state.R, state.rowLabels, state.midLabels, (i, k) => state.animStep && state.animStep.i === i && state.animStep.k === k)}</div>
        </div>
        <div class="op-glyph">${L.renderTex(op.id === 'maxprod' ? '\\bullet' : op.id === 'maxavg' ? '\\circ_{\\text{avg}}' : '\\circ', false)}</div>
        <div class="card">
          <div class="card-head"><h3>Matrix S (${state.n}×${state.p})</h3></div>
          <div class="table-wrap">${renderMatrixEditor('S', state.S, state.midLabels, state.colLabels, (k, j) => state.animStep && state.animStep.k === k && state.animStep.j === j)}</div>
        </div>
        <div class="op-glyph">=</div>
        <div class="card">
          <div class="card-head"><h3>Result T (${state.m}×${state.p})</h3></div>
          <div class="table-wrap">${renderResultMatrix(res.matrix, state.rowLabels, state.colLabels, state.selectedCell, state.animStep)}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Cell-by-Cell Trace: T[${si + 1}, ${sj + 1}] (${L.esc(state.rowLabels[si])} → ${L.esc(state.colLabels[sj])})</h3>
          <span class="badge badge-ok">Result = ${M.fmt(trace.value, 2)}</span>
        </div>
        <div class="trace-terms">${termPills}</div>
        ${L.texBlockHtml(cellLatex, { label: `Expansion (${op.label})`, display: true })}
      </div>

      ${L.texBlockHtml(fullEqLatex, { label: 'Full Matrix Composition Equation', download: true, filename: `fuzzy-composition-${state.mode}.tex` })}

      ${compareHtml}

      <div class="card">
        <div class="card-head"><h3>Relational Properties &amp; Closure Analysis (Matrix R)</h3></div>
        ${propsHtml}
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Cartesian Product Generator: A × B</h3>
          <div class="btn-group">
            <select id="rel-cart-op" class="select-sm">
              <option value="min" ${state.cartOp === 'min' ? 'selected' : ''}>Min: min(μ_A, μ_B)</option>
              <option value="prod" ${state.cartOp === 'prod' ? 'selected' : ''}>Product: μ_A · μ_B</option>
            </select>
            <button type="button" class="btn-xs primary" id="rel-load-cart">Load into R</button>
          </div>
        </div>
        <div class="grid-2">
          <div>
            <div class="mini-title">Vector A (length ${state.cartA.length})</div>
            <div class="vec-row">
              ${state.cartA.map((v, i) => `<label class="param-field"><span>a${i+1}</span><input type="number" min="0" max="1" step="0.05" value="${M.fmt(v,2)}" data-cart="A" data-i="${i}"/></label>`).join('')}
            </div>
            <div class="mini-title" style="margin-top:10px;">Vector B (length ${state.cartB.length})</div>
            <div class="vec-row">
              ${state.cartB.map((v, i) => `<label class="param-field"><span>b${i+1}</span><input type="number" min="0" max="1" step="0.05" value="${M.fmt(v,2)}" data-cart="B" data-i="${i}"/></label>`).join('')}
            </div>
          </div>
          <div>
            <div class="mini-title">Generated Relation A × B (${cartM.length}×${cartM[0].length})</div>
            ${renderStaticMatrix(cartM, state.cartA.map((_,i)=>`a${i+1}`), state.cartB.map((_,j)=>`b${j+1}`))}
          </div>
        </div>
      </div>
    `;

    bindEvents(container, state, api);
  }

  function advanceAnim(state, api) {
    if (!state.animStep) {
      state.animStep = { i: 0, j: 0, k: 0 };
    } else {
      let { i, j, k } = state.animStep;
      k++;
      if (k >= state.n) {
        k = 0; j++;
        if (j >= state.p) {
          j = 0; i++;
          if (i >= state.m) {
            stopAnim(state);
            state.animStep = null;
            api.refresh();
            return;
          }
        }
      }
      state.animStep = { i, j, k };
    }
    state.selectedCell = { i: state.animStep.i, j: state.animStep.j };
    api.refresh();
  }

  function bindEvents(container, state, api) {
    container.querySelectorAll('[data-comp]').forEach((b) =>
      b.addEventListener('click', () => {
        state.mode = b.dataset.comp;
        api.refresh();
      })
    );
    const cmp = container.querySelector('#rel-compare');
    if (cmp) cmp.addEventListener('change', () => { state.compareAll = cmp.checked; api.refresh(); });

    const play = container.querySelector('#rel-play');
    if (play)
      play.addEventListener('click', () => {
        if (state.animating) {
          stopAnim(state);
          api.refresh();
        } else {
          state.animating = true;
          advanceAnim(state, api);
          animTimer = setInterval(() => advanceAnim(state, api), 560);
        }
      });
    const step = container.querySelector('#rel-step');
    if (step) step.addEventListener('click', () => { stopAnim(state); advanceAnim(state, api); });
    const reset = container.querySelector('#rel-reset-anim');
    if (reset) reset.addEventListener('click', () => { stopAnim(state); state.animStep = null; api.refresh(); });

    ['m', 'n', 'p'].forEach((k) => {
      const sel = container.querySelector(`#rel-${k}`);
      if (sel)
        sel.addEventListener('change', () => {
          stopAnim(state);
          state.animStep = null;
          state[k] = Number(sel.value);
          state.R = resizeMatrix(state.R, state.m, state.n);
          state.S = resizeMatrix(state.S, state.n, state.p);
          state.rowLabels = Array.from({ length: state.m }, (_, i) => state.rowLabels[i] || `x${i + 1}`);
          state.midLabels = Array.from({ length: state.n }, (_, i) => state.midLabels[i] || `y${i + 1}`);
          state.colLabels = Array.from({ length: state.p }, (_, i) => state.colLabels[i] || `z${i + 1}`);
          state.cartA = Array.from({ length: state.m }, (_, i) => state.cartA[i] ?? 0.5);
          state.cartB = Array.from({ length: state.n }, (_, i) => state.cartB[i] ?? 0.5);
          api.refresh();
        });
    });

    container.querySelectorAll('[data-mat]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const key = inp.dataset.mat;
        const i = Number(inp.dataset.i);
        const j = Number(inp.dataset.j);
        state[key][i][j] = M.round(M.clamp01(parseFloat(inp.value)), 2);
        api.refresh();
      })
    );

    container.querySelectorAll('[data-sel-i]').forEach((td) =>
      td.addEventListener('click', () => {
        state.selectedCell = { i: Number(td.dataset.selI), j: Number(td.dataset.selJ) };
        api.refresh();
      })
    );

    const togCl = container.querySelector('#rel-toggle-closure');
    if (togCl) togCl.addEventListener('click', () => { state.showClosurePreview = !state.showClosurePreview; api.refresh(); });

    const appEq = container.querySelector('#rel-apply-equiv');
    if (appEq)
      appEq.addEventListener('click', () => {
        const pr = M.analyzeRelationProperties(state.R);
        if (pr.isSquare) {
          state.R = pr.equivClosure.map((r) => r.slice());
          L.showToast('Replaced R with its Equivalence Closure R*');
          api.refresh();
        }
      });

    const cartOp = container.querySelector('#rel-cart-op');
    if (cartOp) cartOp.addEventListener('change', () => { state.cartOp = cartOp.value; api.refresh(); });
    container.querySelectorAll('[data-cart]').forEach((inp) =>
      inp.addEventListener('change', () => {
        const k = inp.dataset.cart === 'A' ? 'cartA' : 'cartB';
        state[k][Number(inp.dataset.i)] = M.round(M.clamp01(parseFloat(inp.value)), 2);
        api.refresh();
      })
    );
    const loadCart = container.querySelector('#rel-load-cart');
    if (loadCart)
      loadCart.addEventListener('click', () => {
        state.R = M.cartesianProduct(state.cartA, state.cartB, state.cartOp);
        L.showToast('Cartesian product A × B loaded into R');
        api.refresh();
      });
  }

  function buildTrace(state) {
    const op = M.COMP_OPS[state.mode];
    const res = M.composeRelations(state.R, state.S, state.mode);
    const steps = [
      {
        title: `1. ${op.label} Composition Formula`,
        tex: op.formula,
        note: `Combining R (${state.m}×${state.n}) with S (${state.n}×${state.p}) yields T (${state.m}×${state.p}).`,
      },
    ];
    for (let i = 0; i < state.m; i++) {
      for (let j = 0; j < state.p; j++) {
        const tr = res.traces[i][j];
        steps.push({
          title: `Cell (${i + 1}, ${j + 1}): ${state.rowLabels[i]} → ${state.colLabels[j]}`,
          tex: `t_{${i + 1},${j + 1}} = \\max(${tr.terms.map((t) => op.innerLatex(t.r, t.s)).join(', ')}) = ${M.fmt(tr.value, 2)}`,
          note: `Winning intermediate term: k = ${tr.bestK + 1} (${state.midLabels[tr.bestK]}).`,
        });
      }
    }
    return { title: `Fuzzy Relation Composition (${op.label})`, steps };
  }

  global.ModRelations = { id: 'relations', PRESETS, defaultState, applyPreset, render, buildTrace, stopAnim };
})(window);
