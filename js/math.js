/* ==========================================================================
   Fuzzy Logic & Inference Studio — Core Mathematical Engine (js/math.js)
   Pure, dependency-free, rigorously exact fuzzy mathematics.
   ========================================================================== */
(function (global) {
  'use strict';

  const EPS = 1e-9;
  const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
  const round = (v, d = 4) => {
    if (!Number.isFinite(v)) return 0;
    const f = Math.pow(10, d);
    const r = Math.round((v + Number.EPSILON) * f) / f;
    return Object.is(r, -0) ? 0 : r;
  };
  const fmt = (v, d = 3) => {
    if (!Number.isFinite(v)) return '0';
    const s = round(v, d).toFixed(d);
    if (!s.includes('.')) return s;
    return s.replace(/\.?0+$/, '') || '0';
  };
  const fmtFixed = (v, d = 2) => (Number.isFinite(v) ? round(v, d).toFixed(d) : '0.00');

  /* ------------------------------------------------------------------------
     1. Membership Functions (Continuous)
     ------------------------------------------------------------------------ */
  function evalMF(mf, x) {
    if (!mf) return 0;
    const p = mf.params || [];
    switch (mf.type) {
      case 'trimf': {
        const [a, b, c] = p;
        if (x < a || x > c) return 0;
        if (x === b) return 1;
        if (x < b) return b === a ? 1 : clamp01((x - a) / (b - a));
        return c === b ? 1 : clamp01((c - x) / (c - b));
      }
      case 'trapmf': {
        const [a, b, c, d] = p;
        if (x < a || x > d) return 0;
        if (x >= b && x <= c) return 1;
        if (x < b) return b === a ? 1 : clamp01((x - a) / (b - a));
        return d === c ? 1 : clamp01((d - x) / (d - c));
      }
      case 'gaussmf': {
        const [center, sigma] = p;
        const s = Math.max(Math.abs(sigma), 1e-4);
        const z = (x - center) / s;
        return clamp01(Math.exp(-0.5 * z * z));
      }
      default:
        return 0;
    }
  }

  function validateMF(mf) {
    const p = mf.params || [];
    if (mf.type === 'trimf') {
      if (p.length < 3 || p.some((v) => !Number.isFinite(v))) return 'Parameters a, b, c must be valid numbers.';
      if (p[0] > p[1] || p[1] > p[2]) return 'Triangular MF requires a ≤ b ≤ c.';
      return null;
    }
    if (mf.type === 'trapmf') {
      if (p.length < 4 || p.some((v) => !Number.isFinite(v))) return 'Parameters a, b, c, d must be valid numbers.';
      if (p[0] > p[1] || p[1] > p[2] || p[2] > p[3]) return 'Trapezoidal MF requires a ≤ b ≤ c ≤ d.';
      return null;
    }
    if (mf.type === 'gaussmf') {
      if (p.length < 2 || p.some((v) => !Number.isFinite(v))) return 'Parameters c and σ must be valid numbers.';
      if (p[1] <= 0) return 'Gaussian MF requires standard deviation σ > 0.';
      return null;
    }
    return 'Unknown membership function type.';
  }

  function mfFormulaLatex(mf, name = 'A') {
    const p = mf.params.map((v) => fmt(v, 2));
    if (mf.type === 'trimf') {
      const [a, b, c] = p;
      return `\\mu_{${name}}(x) = \\max\\!\\left(0, \\min\\!\\left(\\frac{x-${a}}{${fmt(mf.params[1] - mf.params[0], 2)}}, \\frac{${c}-x}{${fmt(mf.params[2] - mf.params[1], 2)}}\\right)\\right)`;
    }
    if (mf.type === 'trapmf') {
      const [a, b, c, d] = p;
      return `\\mu_{${name}}(x) = \\max\\!\\left(0, \\min\\!\\left(\\frac{x-${a}}{${fmt(mf.params[1] - mf.params[0], 2)}}, 1, \\frac{${d}-x}{${fmt(mf.params[3] - mf.params[2], 2)}}\\right)\\right)`;
    }
    const [c, s] = p;
    return `\\mu_{${name}}(x) = \\exp\\!\\left(-\\frac{(x - ${c})^2}{2(${s})^2}\\right)`;
  }

  function sampleDomain(min, max, n = 401) {
    const xs = new Array(n);
    const step = (max - min) / (n - 1);
    for (let i = 0; i < n; i++) xs[i] = min + i * step;
    return xs;
  }

  /* ------------------------------------------------------------------------
     2. Fuzzy Set Operations & Axioms
     ------------------------------------------------------------------------ */
  const SET_OPS = {
    union: {
      id: 'union',
      label: 'Union',
      symbol: 'A ∪ B',
      latexSym: 'A \\cup B',
      formula: '\\mu_{A \\cup B}(x) = \\max(\\mu_A(x), \\mu_B(x))',
      crispDesc: 'x ∈ A or x ∈ B',
      fn: (a, b) => Math.max(a, b),
      unary: false,
    },
    intersection: {
      id: 'intersection',
      label: 'Intersection',
      symbol: 'A ∩ B',
      latexSym: 'A \\cap B',
      formula: '\\mu_{A \\cap B}(x) = \\min(\\mu_A(x), \\mu_B(x))',
      crispDesc: 'x ∈ A and x ∈ B',
      fn: (a, b) => Math.min(a, b),
      unary: false,
    },
    complement: {
      id: 'complement',
      label: 'Complement',
      symbol: "A'",
      latexSym: "A'",
      formula: "\\mu_{A'}(x) = 1 - \\mu_A(x)",
      crispDesc: 'x ∉ A',
      fn: (a) => clamp01(1 - a),
      unary: true,
    },
    difference: {
      id: 'difference',
      label: 'Difference',
      symbol: 'A \\ B',
      latexSym: 'A \\setminus B',
      formula: '\\mu_{A \\setminus B}(x) = \\min(\\mu_A(x), 1 - \\mu_B(x))',
      crispDesc: 'x ∈ A and x ∉ B',
      fn: (a, b) => Math.min(a, clamp01(1 - b)),
      unary: false,
    },
    boundedSum: {
      id: 'boundedSum',
      label: 'Bounded Sum',
      symbol: 'A ⊕ B',
      latexSym: 'A \\oplus B',
      formula: '\\mu_{A \\oplus B}(x) = \\min(1, \\mu_A(x) + \\mu_B(x))',
      crispDesc: 'min(1, a + b) = union on {0,1}',
      fn: (a, b) => Math.min(1, a + b),
      unary: false,
    },
    boundedDiff: {
      id: 'boundedDiff',
      label: 'Bounded Difference',
      symbol: 'A ⊖ B',
      latexSym: 'A \\ominus B',
      formula: '\\mu_{A \\ominus B}(x) = \\max(0, \\mu_A(x) - \\mu_B(x))',
      crispDesc: 'max(0, a − b) = diff on {0,1}',
      fn: (a, b) => Math.max(0, a - b),
      unary: false,
    },
    algProduct: {
      id: 'algProduct',
      label: 'Algebraic Product',
      symbol: 'A · B',
      latexSym: 'A \\cdot B',
      formula: '\\mu_{A \\cdot B}(x) = \\mu_A(x) \\cdot \\mu_B(x)',
      crispDesc: 'a · b = intersection on {0,1}',
      fn: (a, b) => clamp01(a * b),
      unary: false,
    },
    algSum: {
      id: 'algSum',
      label: 'Algebraic Sum',
      symbol: 'A +̂ B',
      latexSym: 'A \\mathbin{\\hat{+}} B',
      formula: '\\mu_{A \\hat{+} B}(x) = \\mu_A(x) + \\mu_B(x) - \\mu_A(x)\\mu_B(x)',
      crispDesc: 'a + b − ab = union on {0,1}',
      fn: (a, b) => clamp01(a + b - a * b),
      unary: false,
    },
    lukasiewiczAnd: {
      id: 'lukasiewiczAnd',
      label: 'Łukasiewicz t-norm',
      symbol: 'A ⊗_Ł B',
      latexSym: 'A \\otimes_{\\text{Ł}} B',
      formula: '\\mu_{A \\otimes_{\\text{Ł}} B}(x) = \\max(0, \\mu_A(x) + \\mu_B(x) - 1)',
      crispDesc: 'max(0, a+b−1)',
      fn: (a, b) => Math.max(0, a + b - 1),
      unary: false,
    },
  };

  const TNORM_PAIRS = {
    zadeh: {
      id: 'zadeh',
      label: 'Zadeh (Standard Min / Max)',
      tnorm: (a, b) => Math.min(a, b),
      tconorm: (a, b) => Math.max(a, b),
      formulaAnd: '\\min(a, b)',
      formulaOr: '\\max(a, b)',
      formulaLem: '\\max(\\mu_A, 1 - \\mu_A)',
      formulaLnc: '\\min(\\mu_A, 1 - \\mu_A)',
      satisfiesLEM: false,
    },
    algebraic: {
      id: 'algebraic',
      label: 'Algebraic (Product / Prob. Sum)',
      tnorm: (a, b) => a * b,
      tconorm: (a, b) => a + b - a * b,
      formulaAnd: 'a \\cdot b',
      formulaOr: 'a + b - ab',
      formulaLem: '\\mu_A + (1 - \\mu_A) - \\mu_A(1 - \\mu_A)',
      formulaLnc: '\\mu_A \\cdot (1 - \\mu_A)',
      satisfiesLEM: false,
    },
    lukasiewicz: {
      id: 'lukasiewicz',
      label: 'Łukasiewicz (Bounded Diff / Sum)',
      tnorm: (a, b) => Math.max(0, a + b - 1),
      tconorm: (a, b) => Math.min(1, a + b),
      formulaAnd: '\\max(0, a + b - 1)',
      formulaOr: '\\min(1, a + b)',
      formulaLem: '\\min(1, \\mu_A + (1 - \\mu_A)) = 1',
      formulaLnc: '\\max(0, \\mu_A + (1 - \\mu_A) - 1) = 0',
      satisfiesLEM: true,
    },
  };

  function setMetricsDiscrete(labels, vals, alpha = 0.5) {
    const n = vals.length || 1;
    const card = vals.reduce((s, v) => s + v, 0);
    const height = vals.reduce((m, v) => Math.max(m, v), 0);
    const support = labels.filter((_, i) => vals[i] > EPS);
    const core = labels.filter((_, i) => vals[i] >= 1 - EPS);
    const alphaWeak = labels.filter((_, i) => vals[i] >= alpha - EPS);
    const alphaStrong = labels.filter((_, i) => vals[i] > alpha + EPS);
    const kaufmann = (2 / n) * vals.reduce((s, v) => s + Math.min(v, 1 - v), 0);
    const isNormal = Math.abs(height - 1) < EPS;
    return {
      cardinality: card,
      relCardinality: card / n,
      height,
      isNormal,
      support,
      core,
      alphaWeak,
      alphaStrong,
      fuzzinessIndex: kaufmann,
    };
  }

  function setMetricsContinuous(xs, vals, alpha = 0.5) {
    const n = xs.length;
    const dx = n > 1 ? (xs[n - 1] - xs[0]) / (n - 1) : 1;
    let area = 0;
    let height = 0;
    let fuzzArea = 0;
    for (let i = 0; i < n; i++) {
      const w = i === 0 || i === n - 1 ? 0.5 : 1;
      area += w * vals[i] * dx;
      fuzzArea += w * Math.min(vals[i], 1 - vals[i]) * dx;
      if (vals[i] > height) height = vals[i];
    }
    const span = Math.max(xs[n - 1] - xs[0], EPS);
    const intervals = (pred) => {
      const out = [];
      let start = null;
      for (let i = 0; i < n; i++) {
        const hit = pred(vals[i]);
        if (hit && start === null) start = xs[i];
        if (!hit && start !== null) {
          out.push([start, xs[i - 1]]);
          start = null;
        }
      }
      if (start !== null) out.push([start, xs[n - 1]]);
      return out;
    };
    return {
      cardinality: area,
      relCardinality: area / span,
      height,
      isNormal: Math.abs(height - 1) < 1e-3,
      support: intervals((v) => v > 1e-4),
      core: intervals((v) => v >= 1 - 1e-3),
      alphaWeak: intervals((v) => v >= alpha - 1e-4),
      alphaStrong: intervals((v) => v > alpha + 1e-4),
      fuzzinessIndex: (2 * fuzzArea) / span,
    };
  }

  function discreteSetLatex(labels, vals, name = 'A', showZeros = false) {
    const terms = [];
    for (let i = 0; i < labels.length; i++) {
      if (!showZeros && vals[i] === 0) continue;
      terms.push(`\\frac{${fmt(vals[i], 2)}}{${labels[i]}}`);
    }
    if (!terms.length) return `${name} = \\emptyset`;
    return `${name} = ${terms.join(' + ')}`;
  }

  /* ------------------------------------------------------------------------
     3. Fuzzy Relations & Composition
     ------------------------------------------------------------------------ */
  const COMP_OPS = {
    maxmin: {
      id: 'maxmin',
      label: 'Max-Min',
      symbol: 'R ∘ S',
      latexSym: 'R \\circ S',
      innerLabel: 'min',
      outerLabel: 'max',
      inner: (a, b) => Math.min(a, b),
      innerLatex: (a, b) => `\\min(${fmt(a, 2)}, ${fmt(b, 2)})`,
      formula: 't_{ij} = \\max_{k=1}^{n} \\min(r_{ik}, s_{kj})',
    },
    maxprod: {
      id: 'maxprod',
      label: 'Max-Product',
      symbol: 'R • S',
      latexSym: 'R \\bullet S',
      innerLabel: '·',
      outerLabel: 'max',
      inner: (a, b) => clamp01(a * b),
      innerLatex: (a, b) => `(${fmt(a, 2)} \\cdot ${fmt(b, 2)})`,
      formula: 't_{ij} = \\max_{k=1}^{n} (r_{ik} \\cdot s_{kj})',
    },
    maxavg: {
      id: 'maxavg',
      label: 'Max-Average',
      symbol: 'R ∘_avg S',
      latexSym: 'R \\circ_{\\text{avg}} S',
      innerLabel: 'avg',
      outerLabel: 'max',
      inner: (a, b) => clamp01(0.5 * (a + b)),
      innerLatex: (a, b) => `\\tfrac{${fmt(a, 2)}+${fmt(b, 2)}}{2}`,
      formula: 't_{ij} = \\max_{k=1}^{n} \\frac{r_{ik} + s_{kj}}{2}',
    },
  };

  function composeRelations(R, S, mode = 'maxmin') {
    const op = COMP_OPS[mode] || COMP_OPS.maxmin;
    const m = R.length;
    const n = R[0].length;
    const p = S[0].length;
    const T = [];
    const traces = [];
    for (let i = 0; i < m; i++) {
      const row = [];
      const rowTrace = [];
      for (let j = 0; j < p; j++) {
        const terms = [];
        let best = -1;
        let bestK = 0;
        for (let k = 0; k < n; k++) {
          const val = round(op.inner(R[i][k], S[k][j]), 4);
          terms.push({ k, r: R[i][k], s: S[k][j], val });
          if (val > best + EPS) {
            best = val;
            bestK = k;
          }
        }
        const finalVal = round(Math.max(0, best), 4);
        row.push(finalVal);
        rowTrace.push({ i, j, value: finalVal, bestK, terms, mode });
      }
      T.push(row);
      traces.push(rowTrace);
    }
    return { matrix: T, traces, mode };
  }

  function cartesianProduct(A, B, mode = 'min') {
    return A.map((a) => B.map((b) => round(mode === 'prod' ? a * b : Math.min(a, b), 4)));
  }

  function analyzeRelationProperties(R) {
    const m = R.length;
    const n = R[0] ? R[0].length : 0;
    const isSquare = m === n && m > 0;
    if (!isSquare) {
      return { isSquare: false, note: `Matrix is ${m}×${n}; relational properties require a square n×n relation.` };
    }
    const diagViolations = [];
    let minDiag = 1;
    let maxDiag = 0;
    for (let i = 0; i < n; i++) {
      const v = R[i][i];
      if (v < minDiag) minDiag = v;
      if (v > maxDiag) maxDiag = v;
      if (Math.abs(v - 1) > 1e-6) diagViolations.push({ i, val: v });
    }
    const reflexive = diagViolations.length === 0;
    const irreflexive = maxDiag <= 1e-6;

    const symViolations = [];
    let antisymmetric = true;
    let asymmetric = irreflexive;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(R[i][j] - R[j][i]) > 1e-6) {
          symViolations.push({ i, j, rij: R[i][j], rji: R[j][i] });
        }
        if (R[i][j] > 1e-6 && R[j][i] > 1e-6) {
          antisymmetric = false;
          asymmetric = false;
        }
      }
    }
    const symmetric = symViolations.length === 0;

    // Max-min transitivity: R² ⊆ R
    const R2 = composeRelations(R, R, 'maxmin').matrix;
    const transViolations = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (R2[i][j] > R[i][j] + 1e-6) {
          transViolations.push({ i, j, rij: R[i][j], r2ij: R2[i][j] });
        }
      }
    }
    const transitive = transViolations.length === 0;

    // Reflexive & Symmetric closures
    const reflClosure = R.map((row, i) => row.map((v, j) => (i === j ? 1 : v)));
    const symClosure = R.map((row, i) => row.map((v, j) => round(Math.max(v, R[j][i]), 4)));

    // Transitive closure via repeated union: R_T = R ∪ R² ∪ R³ ∪ ...
    let curr = R.map((row) => row.slice());
    let prev = null;
    let iter = 0;
    const history = [curr.map((row) => row.slice())];
    while (iter < n + 2) {
      prev = curr;
      const sq = composeRelations(curr, curr, 'maxmin').matrix;
      curr = curr.map((row, i) => row.map((v, j) => round(Math.max(v, sq[i][j]), 4)));
      iter++;
      let changed = false;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (Math.abs(curr[i][j] - prev[i][j]) > 1e-6) changed = true;
        }
      }
      history.push(curr.map((row) => row.slice()));
      if (!changed) break;
    }

    // Equivalence closure (reflexive + symmetric + transitive)
    let eq = reflClosure.map((row, i) => row.map((v, j) => round(Math.max(v, reflClosure[j][i]), 4)));
    for (let s = 0; s < n + 2; s++) {
      const sq = composeRelations(eq, eq, 'maxmin').matrix;
      let changed = false;
      eq = eq.map((row, i) =>
        row.map((v, j) => {
          const nv = round(Math.max(v, sq[i][j]), 4);
          if (Math.abs(nv - v) > 1e-6) changed = true;
          return nv;
        })
      );
      if (!changed) break;
    }

    return {
      isSquare: true,
      n,
      reflexive,
      alphaReflexive: minDiag,
      irreflexive,
      diagViolations,
      symmetric,
      antisymmetric,
      asymmetric,
      symViolations,
      transitive,
      transViolations,
      R2,
      isTolerance: reflexive && symmetric,
      isEquivalence: reflexive && symmetric && transitive,
      reflClosure,
      symClosure,
      transClosure: curr,
      transIterations: iter,
      transHistory: history,
      equivClosure: eq,
    };
  }

  function matrixLatex(M, rowLabels = null, colLabels = null) {
    const body = M.map((row) => row.map((v) => fmt(v, 2)).join(' & ')).join(' \\\\ ');
    if (rowLabels || colLabels) {
      return `\\begin{bmatrix} ${body} \\end{bmatrix}`;
    }
    return `\\begin{bmatrix} ${body} \\end{bmatrix}`;
  }

  /* ------------------------------------------------------------------------
     4. Fuzzy Propositions, Implications & Tautologies
     ------------------------------------------------------------------------ */
  const IMPLICATIONS = {
    mamdani: {
      id: 'mamdani',
      label: 'Mamdani',
      shortLabel: 'Mamdani (min)',
      category: 'Engineering (Conjunctive)',
      formula: 'I_M(a, b) = \\min(a, b)',
      fn: (a, b) => Math.min(a, b),
      note: 'Symmetrical conjunctive operator used widely in control systems; does NOT match classical material implication when a = 0.',
    },
    larsen: {
      id: 'larsen',
      label: 'Larsen',
      shortLabel: 'Larsen (prod)',
      category: 'Engineering (Conjunctive)',
      formula: 'I_L(a, b) = a \\cdot b',
      fn: (a, b) => clamp01(a * b),
      note: 'Preserves the shape of the consequent MF by proportional scaling rather than flat clipping.',
    },
    zadeh: {
      id: 'zadeh',
      label: 'Zadeh',
      shortLabel: 'Zadeh (max-min)',
      category: 'Classical Extension',
      formula: 'I_Z(a, b) = \\max(1 - a, \\min(a, b))',
      fn: (a, b) => Math.max(1 - a, Math.min(a, b)),
      note: 'Matches classical implication on {0,1}; fails the identity principle I(0.5, 0.5) = 0.5.',
    },
    kleeneDienes: {
      id: 'kleeneDienes',
      label: 'Kleene–Dienes',
      shortLabel: 'Kleene–Dienes',
      category: 'S-Implication',
      formula: 'I_{KD}(a, b) = \\max(1 - a, b)',
      fn: (a, b) => Math.max(1 - a, b),
      note: 'Direct fuzzy analogue of ¬a ∨ b; satisfies contraposition and classical boundaries, but I(0.5, 0.5) = 0.5.',
    },
    lukasiewicz: {
      id: 'lukasiewicz',
      label: 'Łukasiewicz',
      shortLabel: 'Łukasiewicz',
      category: 'R- & S-Implication',
      formula: 'I_{\\text{Ł}}(a, b) = \\min(1, 1 - a + b)',
      fn: (a, b) => Math.min(1, 1 - a + b),
      note: 'Satisfies Identity, Neutrality, Dominance of Falsity, Contraposition, and Modus Ponens residuation.',
    },
  };

  function checkImplicationAxioms(impId) {
    const fn = IMPLICATIONS[impId].fn;
    const grid = [0, 0.25, 0.5, 0.75, 1];
    const eq = (x, y) => Math.abs(x - y) < 1e-6;
    const classicalTable =
      eq(fn(0, 0), 1) && eq(fn(0, 1), 1) && eq(fn(1, 0), 0) && eq(fn(1, 1), 1);
    const identity = grid.every((a) => eq(fn(a, a), 1));
    const neutrality = grid.every((b) => eq(fn(1, b), b));
    const dominanceF = grid.every((b) => eq(fn(0, b), 1));
    const contraposition = grid.every((a) =>
      grid.every((b) => eq(fn(a, b), fn(1 - b, 1 - a)))
    );
    const orderProp = grid.every((a) =>
      grid.every((b) => (a <= b ? eq(fn(a, b), 1) : true))
    );
    const exchange = grid.every((a) =>
      grid.every((b) => grid.every((c) => eq(fn(a, fn(b, c)), fn(b, fn(a, c)))))
    );
    return { classicalTable, identity, neutrality, dominanceF, contraposition, orderProp, exchange };
  }

  const HEDGES = {
    none: { label: 'None (plain)', latex: '\\mu', fn: (v) => v, desc: 'Unmodified membership' },
    very: { label: 'Very (concentration)', latex: '\\mu^2', fn: (v) => v * v, desc: 'Concentrates high values toward 1' },
    extremely: { label: 'Extremely', latex: '\\mu^3', fn: (v) => v * v * v, desc: 'Strong concentration' },
    somewhat: { label: 'Somewhat / More or less (dilation)', latex: '\\sqrt{\\mu}', fn: (v) => Math.sqrt(v), desc: 'Dilates membership upward' },
    not: { label: 'Not (complement)', latex: '1 - \\mu', fn: (v) => 1 - v, desc: 'Standard Zadeh negation' },
    fairly: { label: 'Indeed (INT operator)', latex: '\\text{INT}(\\mu)', fn: (v) => (v <= 0.5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v)), desc: 'Intensifies contrast around 0.5' },
  };

  const LOGIC_SYSTEMS = {
    zadeh: {
      id: 'zadeh',
      label: 'Zadeh (Standard)',
      not: (a) => 1 - a,
      and: (a, b) => Math.min(a, b),
      or: (a, b) => Math.max(a, b),
      imp: (a, b) => Math.max(1 - a, Math.min(a, b)),
      iff: (a, b) => Math.min(Math.max(1 - a, Math.min(a, b)), Math.max(1 - b, Math.min(b, a))),
      desc: 'Standard min/max with Zadeh implication max(1−a, min(a,b)).',
    },
    kleeneDienes: {
      id: 'kleeneDienes',
      label: 'Kleene–Dienes',
      not: (a) => 1 - a,
      and: (a, b) => Math.min(a, b),
      or: (a, b) => Math.max(a, b),
      imp: (a, b) => Math.max(1 - a, b),
      iff: (a, b) => Math.min(Math.max(1 - a, b), Math.max(1 - b, a)),
      desc: 'Standard min/max with binary implication max(1−a, b).',
    },
    lukasiewicz: {
      id: 'lukasiewicz',
      label: 'Łukasiewicz (Ł∞)',
      not: (a) => 1 - a,
      and: (a, b) => Math.max(0, a + b - 1),
      or: (a, b) => Math.min(1, a + b),
      imp: (a, b) => Math.min(1, 1 - a + b),
      iff: (a, b) => 1 - Math.abs(a - b),
      desc: 'Strong conjunction max(0, a+b−1), bounded sum min(1, a+b), and I_Ł.',
    },
    godel: {
      id: 'godel',
      label: 'Gödel',
      not: (a) => (a === 0 ? 1 : 0),
      and: (a, b) => Math.min(a, b),
      or: (a, b) => Math.max(a, b),
      imp: (a, b) => (a <= b ? 1 : b),
      iff: (a, b) => Math.min(a <= b ? 1 : b, b <= a ? 1 : a),
      desc: 'Intuitionistic residuated logic; ¬a = 1 iff a = 0.',
    },
    product: {
      id: 'product',
      label: 'Product (Goguen)',
      not: (a) => (a === 0 ? 1 : 0),
      and: (a, b) => a * b,
      or: (a, b) => a + b - a * b,
      imp: (a, b) => (a <= b ? 1 : b / a),
      iff: (a, b) => Math.min(a <= b ? 1 : b / a, b <= a ? 1 : a / b),
      desc: 'Algebraic product t-norm with Goguen residuum b/a (when a > b).',
    },
  };

  const TAUTOLOGIES = [
    {
      id: 'lem',
      name: 'Law of Excluded Middle',
      latex: 'p \\lor \\neg p',
      vars: 1,
      eval: (L, p) => L.or(p, L.not(p)),
      explain:
        'A classical axiom. Under Zadeh and Kleene–Dienes, p ∨ ¬p drops to 0.5 at p = 0.5. Under Łukasiewicz strong disjunction min(1, p + (1−p)) = 1, it holds identically!',
    },
    {
      id: 'lnc',
      name: 'Law of Non-Contradiction',
      latex: '\\neg(p \\land \\neg p)',
      vars: 1,
      eval: (L, p) => L.not(L.and(p, L.not(p))),
      explain:
        'Dual of Excluded Middle. Under Zadeh min, min(0.5, 0.5) = 0.5 so ¬(p ∧ ¬p) = 0.5. Under Łukasiewicz strong conjunction, max(0, p + (1−p) − 1) = 0, so it is a 1-tautology.',
    },
    {
      id: 'mp',
      name: 'Modus Ponens',
      latex: '(p \\land (p \\rightarrow q)) \\rightarrow q',
      vars: 2,
      eval: (L, p, q) => L.imp(L.and(p, L.imp(p, q)), q),
      explain:
        'In Łukasiewicz, Gödel, and Product logics, residuation guarantees (p ∧ (p → q)) ≤ q, making Modus Ponens a strict 1-tautology. Under Zadeh/Kleene–Dienes, partial truth leaks!',
    },
    {
      id: 'impEq',
      name: 'Implication Equivalence',
      latex: '(p \\rightarrow q) \\leftrightarrow (\\neg p \\lor q)',
      vars: 2,
      eval: (L, p, q) => L.iff(L.imp(p, q), L.or(L.not(p), q)),
      explain:
        'Holds identically in Kleene–Dienes (by definition) and Łukasiewicz (since min(1,1−a+b) = min(1,(1−a)+b)), but fails in Gödel, Product, and Zadeh.',
    },
    {
      id: 'contra',
      name: 'Contraposition',
      latex: '(p \\rightarrow q) \\leftrightarrow (\\neg q \\rightarrow \\neg p)',
      vars: 2,
      eval: (L, p, q) => L.iff(L.imp(p, q), L.imp(L.not(q), L.not(p))),
      explain:
        'Involutive negation (¬¬a = a) preserves contraposition in Łukasiewicz and Kleene–Dienes, whereas non-involutive Gödel/Product negations break it for interior values.',
    },
    {
      id: 'peirce',
      name: "Peirce's Law",
      latex: '((p \\rightarrow q) \\rightarrow p) \\rightarrow p',
      vars: 2,
      eval: (L, p, q) => L.imp(L.imp(L.imp(p, q), p), p),
      explain:
        'Famous separator between classical and non-classical logic: valid in Boolean {0,1} logic, yet FAILS as a 1-tautology in ALL continuous infinite-valued fuzzy logics (Ł∞, Gödel, Product, Zadeh)!',
    },
    {
      id: 'dneg',
      name: 'Double Negation',
      latex: '\\neg\\neg p \\leftrightarrow p',
      vars: 1,
      eval: (L, p) => L.iff(L.not(L.not(p)), p),
      explain:
        'Because Zadeh/Łukasiewicz/Kleene–Dienes use 1−a, ¬¬p = p. In Gödel/Product, ¬0.5 = 0 and ¬0 = 1, giving ¬¬0.5 = 1 ≠ 0.5!',
    },
    {
      id: 'demorgan',
      name: "De Morgan's Law",
      latex: '\\neg(p \\land q) \\leftrightarrow (\\neg p \\lor \\neg q)',
      vars: 2,
      eval: (L, p, q) => L.iff(L.not(L.and(p, q)), L.or(L.not(p), L.not(q))),
      explain:
        'Always produces equal values for both sides under dual (t-norm, t-conorm, 1−x), yet in Zadeh and Kleene–Dienes the biconditional a ↔ a itself can dip to 0.5 when a = 0.5!',
    },
  ];

  function analyzeTautology(tautId, logicId, steps = 21) {
    const T = TAUTOLOGIES.find((t) => t.id === tautId) || TAUTOLOGIES[0];
    const L = LOGIC_SYSTEMS[logicId] || LOGIC_SYSTEMS.lukasiewicz;
    const grid = [];
    let minV = Infinity;
    let maxV = -Infinity;
    let sumV = 0;
    let count = 0;
    let minP = 0;
    let minQ = 0;
    let classicOk = true;

    const classicPts = [0, 1];
    for (const cp of classicPts) {
      for (const cq of T.vars === 2 ? classicPts : [0]) {
        const cv = T.eval(L, cp, cq);
        if (Math.abs(cv - 1) > 1e-6) classicOk = false;
      }
    }

    for (let i = 0; i < steps; i++) {
      const p = i / (steps - 1);
      const row = [];
      for (let j = 0; j < steps; j++) {
        const q = j / (steps - 1);
        const v = clamp01(round(T.eval(L, p, q), 6));
        row.push(v);
        if (v < minV) {
          minV = v;
          minP = p;
          minQ = q;
        }
        if (v > maxV) maxV = v;
        sumV += v;
        count++;
      }
      grid.push(row);
    }

    return {
      tautology: T,
      logic: L,
      grid,
      steps,
      min: minV,
      max: maxV,
      mean: sumV / count,
      counterexample: { p: round(minP, 2), q: round(minQ, 2), value: round(minV, 4) },
      isClassicalTautology: classicOk,
      isOneTautology: minV >= 1 - 1e-5,
      isPositiveTautology: minV >= 0.5 - 1e-5,
    };
  }

  /* ------------------------------------------------------------------------
     5. Mamdani & Sugeno FIS Shared Presets & Engines
     ------------------------------------------------------------------------ */
  function createFISPresets() {
    return {
      tipping: {
        id: 'tipping',
        name: 'Restaurant Tipping Controller',
        desc: 'Classic 2-input benchmark mapping Service Quality and Food Quality to Tip %.',
        input1: {
          name: 'Service',
          unit: '/10',
          min: 0,
          max: 10,
          default: 3.5,
          mfs: [
            { id: 'poor', label: 'Poor', type: 'gaussmf', params: [0, 1.5], color: '#dc2626' },
            { id: 'good', label: 'Good', type: 'gaussmf', params: [5, 1.5], color: '#d97706' },
            { id: 'excellent', label: 'Excellent', type: 'gaussmf', params: [10, 1.5], color: '#059669' },
          ],
        },
        input2: {
          name: 'Food',
          unit: '/10',
          min: 0,
          max: 10,
          default: 7.5,
          mfs: [
            { id: 'rancid', label: 'Rancid', type: 'trapmf', params: [0, 0, 1.5, 4], color: '#dc2626' },
            { id: 'average', label: 'Average', type: 'trimf', params: [2.5, 5, 7.5], color: '#d97706' },
            { id: 'delicious', label: 'Delicious', type: 'trapmf', params: [6, 8.5, 10, 10], color: '#059669' },
          ],
        },
        output: {
          name: 'Tip',
          unit: '%',
          min: 0,
          max: 30,
          mfs: [
            { id: 'low', label: 'Low', type: 'trimf', params: [0, 5, 12], color: '#dc2626' },
            { id: 'medium', label: 'Medium', type: 'trimf', params: [8, 15, 22], color: '#d97706' },
            { id: 'high', label: 'High', type: 'trimf', params: [18, 25, 30], color: '#059669' },
          ],
        },
        rules: [
          { enabled: true, ant1: 'poor', op: 'OR', ant2: 'rancid', cons: 'low', weight: 1, sugeno0: 5, sugeno1: [0.3, 0.2, 3] },
          { enabled: true, ant1: 'good', op: 'AND', ant2: 'average', cons: 'medium', weight: 1, sugeno0: 15, sugeno1: [0.8, 0.6, 8] },
          { enabled: true, ant1: 'excellent', op: 'OR', ant2: 'delicious', cons: 'high', weight: 1, sugeno0: 25, sugeno1: [1.1, 0.9, 9] },
          { enabled: true, ant1: 'poor', op: 'AND', ant2: 'delicious', cons: 'medium', weight: 0.9, sugeno0: 14, sugeno1: [0.6, 1.0, 6] },
          { enabled: true, ant1: 'excellent', op: 'AND', ant2: 'rancid', cons: 'medium', weight: 0.8, sugeno0: 13, sugeno1: [0.9, 0.3, 7] },
        ],
      },
      hvac: {
        id: 'hvac',
        name: 'Smart HVAC Fan Controller',
        desc: 'Temperature & Humidity → Cooling Fan Speed %.',
        input1: {
          name: 'Temperature',
          unit: '°C',
          min: 10,
          max: 40,
          default: 29,
          mfs: [
            { id: 'cool', label: 'Cool', type: 'trapmf', params: [10, 10, 16, 23], color: '#2563eb' },
            { id: 'warm', label: 'Warm', type: 'trimf', params: [18, 26, 33], color: '#d97706' },
            { id: 'hot', label: 'Hot', type: 'trapmf', params: [28, 34, 40, 40], color: '#dc2626' },
          ],
        },
        input2: {
          name: 'Humidity',
          unit: '%',
          min: 0,
          max: 100,
          default: 68,
          mfs: [
            { id: 'dry', label: 'Dry', type: 'trapmf', params: [0, 0, 25, 45], color: '#d97706' },
            { id: 'comfy', label: 'Moderate', type: 'trimf', params: [30, 52, 75], color: '#059669' },
            { id: 'humid', label: 'Humid', type: 'trapmf', params: [60, 80, 100, 100], color: '#2563eb' },
          ],
        },
        output: {
          name: 'Fan Speed',
          unit: '%',
          min: 0,
          max: 100,
          mfs: [
            { id: 'slow', label: 'Slow', type: 'trimf', params: [0, 18, 40], color: '#2563eb' },
            { id: 'med', label: 'Medium', type: 'trimf', params: [25, 50, 75], color: '#d97706' },
            { id: 'fast', label: 'Fast', type: 'trimf', params: [60, 85, 100], color: '#dc2626' },
          ],
        },
        rules: [
          { enabled: true, ant1: 'cool', op: 'AND', ant2: 'dry', cons: 'slow', weight: 1, sugeno0: 15, sugeno1: [1.2, 0.15, -5] },
          { enabled: true, ant1: 'cool', op: 'AND', ant2: 'humid', cons: 'slow', weight: 1, sugeno0: 28, sugeno1: [1.3, 0.35, -8] },
          { enabled: true, ant1: 'warm', op: 'AND', ant2: 'comfy', cons: 'med', weight: 1, sugeno0: 50, sugeno1: [1.8, 0.3, -12] },
          { enabled: true, ant1: 'warm', op: 'AND', ant2: 'humid', cons: 'fast', weight: 1, sugeno0: 76, sugeno1: [2.0, 0.45, -10] },
          { enabled: true, ant1: 'hot', op: 'OR', ant2: 'humid', cons: 'fast', weight: 1, sugeno0: 88, sugeno1: [2.2, 0.35, -8] },
          { enabled: true, ant1: 'warm', op: 'AND', ant2: 'dry', cons: 'slow', weight: 0.9, sugeno0: 32, sugeno1: [1.5, 0.2, -10] },
        ],
      },
      braking: {
        id: 'braking',
        name: 'Autonomous Braking System',
        desc: 'Obstacle Distance & Vehicle Speed → Brake Force %.',
        input1: {
          name: 'Distance',
          unit: 'm',
          min: 0,
          max: 100,
          default: 32,
          mfs: [
            { id: 'near', label: 'Near', type: 'trapmf', params: [0, 0, 20, 45], color: '#dc2626' },
            { id: 'mid', label: 'Medium', type: 'trimf', params: [25, 52, 80], color: '#d97706' },
            { id: 'far', label: 'Far', type: 'trapmf', params: [60, 82, 100, 100], color: '#059669' },
          ],
        },
        input2: {
          name: 'Speed',
          unit: 'km/h',
          min: 0,
          max: 120,
          default: 82,
          mfs: [
            { id: 'slow', label: 'Slow', type: 'trapmf', params: [0, 0, 25, 55], color: '#059669' },
            { id: 'mod', label: 'Moderate', type: 'trimf', params: [35, 65, 95], color: '#d97706' },
            { id: 'fast', label: 'Fast', type: 'trapmf', params: [75, 100, 120, 120], color: '#dc2626' },
          ],
        },
        output: {
          name: 'Brake Force',
          unit: '%',
          min: 0,
          max: 100,
          mfs: [
            { id: 'light', label: 'Light', type: 'trimf', params: [0, 15, 38], color: '#059669' },
            { id: 'mod', label: 'Moderate', type: 'trimf', params: [28, 52, 75], color: '#d97706' },
            { id: 'hard', label: 'Emergency', type: 'trimf', params: [65, 88, 100], color: '#dc2626' },
          ],
        },
        rules: [
          { enabled: true, ant1: 'near', op: 'AND', ant2: 'fast', cons: 'hard', weight: 1, sugeno0: 95, sugeno1: [-0.35, 0.55, 55] },
          { enabled: true, ant1: 'near', op: 'AND', ant2: 'mod', cons: 'hard', weight: 1, sugeno0: 82, sugeno1: [-0.4, 0.5, 52] },
          { enabled: true, ant1: 'near', op: 'AND', ant2: 'slow', cons: 'mod', weight: 1, sugeno0: 55, sugeno1: [-0.3, 0.4, 42] },
          { enabled: true, ant1: 'mid', op: 'AND', ant2: 'fast', cons: 'mod', weight: 1, sugeno0: 66, sugeno1: [-0.25, 0.45, 30] },
          { enabled: true, ant1: 'mid', op: 'AND', ant2: 'mod', cons: 'mod', weight: 0.9, sugeno0: 44, sugeno1: [-0.2, 0.35, 28] },
          { enabled: true, ant1: 'far', op: 'OR', ant2: 'slow', cons: 'light', weight: 1, sugeno0: 14, sugeno1: [-0.12, 0.2, 12] },
        ],
      },
    };
  }

  function findMF(variable, id) {
    return variable.mfs.find((m) => m.id === id) || variable.mfs[0];
  }

  function evaluateMamdani(fis, x0, y0, opts = {}) {
    const andOp = opts.andOp || 'min';
    const orOp = opts.orOp || 'max';
    const impOp = opts.impOp || 'min';
    const aggOp = opts.aggOp || 'max';
    const samples = opts.samples || 201;

    const zs = sampleDomain(fis.output.min, fis.output.max, samples);
    const mu1Map = {};
    const mu2Map = {};
    fis.input1.mfs.forEach((m) => (mu1Map[m.id] = evalMF(m, x0)));
    fis.input2.mfs.forEach((m) => (mu2Map[m.id] = evalMF(m, y0)));

    const ruleResults = [];
    const agg = new Array(samples).fill(0);

    for (let i = 0; i < fis.rules.length; i++) {
      const r = fis.rules[i];
      if (!r.enabled) continue;
      const m1 = findMF(fis.input1, r.ant1);
      const m2 = findMF(fis.input2, r.ant2);
      const mc = findMF(fis.output, r.cons);
      const a = mu1Map[m1.id] ?? evalMF(m1, x0);
      const b = mu2Map[m2.id] ?? evalMF(m2, y0);
      let rawW;
      if (r.op === 'OR') {
        rawW = orOp === 'probor' ? a + b - a * b : Math.max(a, b);
      } else {
        rawW = andOp === 'prod' ? a * b : Math.min(a, b);
      }
      const w = clamp01(rawW * (r.weight ?? 1));

      const curve = new Array(samples);
      for (let s = 0; s < samples; s++) {
        const cm = evalMF(mc, zs[s]);
        const v = impOp === 'prod' ? w * cm : Math.min(w, cm);
        curve[s] = v;
        if (aggOp === 'sum') {
          agg[s] = Math.min(1, agg[s] + v);
        } else {
          if (v > agg[s]) agg[s] = v;
        }
      }
      ruleResults.push({
        index: i,
        rule: r,
        mf1: m1,
        mf2: m2,
        mfCons: mc,
        mu1: a,
        mu2: b,
        rawW,
        firing: w,
        curve,
      });
    }

    // Defuzzification (all 5 methods simultaneously)
    const defuzz = defuzzifyAll(zs, agg);
    return { x0, y0, zs, mu1Map, mu2Map, ruleResults, agg, defuzz, opts: { andOp, orOp, impOp, aggOp } };
  }

  function defuzzifyAll(zs, agg) {
    const n = zs.length;
    const midDefault = 0.5 * (zs[0] + zs[n - 1]);
    let sumMu = 0;
    let sumZMu = 0;
    let maxMu = 0;
    for (let i = 0; i < n; i++) {
      const m = agg[i];
      sumMu += m;
      sumZMu += zs[i] * m;
      if (m > maxMu) maxMu = m;
    }

    if (sumMu <= 1e-12 || maxMu <= 1e-12) {
      return {
        empty: true,
        sumMu: 0,
        sumZMu: 0,
        maxMu: 0,
        centroid: midDefault,
        bisector: midDefault,
        mom: midDefault,
        som: midDefault,
        lom: midDefault,
      };
    }

    const centroid = sumZMu / sumMu;

    // Bisector: z where cumulative area reaches 50% of total trapezoidal area
    const dx = (zs[n - 1] - zs[0]) / (n - 1);
    let totalArea = 0;
    for (let i = 0; i < n - 1; i++) totalArea += 0.5 * (agg[i] + agg[i + 1]) * dx;
    let cum = 0;
    let bisector = centroid;
    for (let i = 0; i < n - 1; i++) {
      const seg = 0.5 * (agg[i] + agg[i + 1]) * dx;
      if (cum + seg >= 0.5 * totalArea) {
        const frac = seg > 1e-12 ? (0.5 * totalArea - cum) / seg : 0;
        bisector = zs[i] + frac * dx;
        break;
      }
      cum += seg;
    }

    // MOM, SOM, LOM
    const maxPts = [];
    for (let i = 0; i < n; i++) {
      if (Math.abs(agg[i] - maxMu) <= 1e-4) maxPts.push(zs[i]);
    }
    const som = maxPts[0];
    const lom = maxPts[maxPts.length - 1];
    const mom = maxPts.reduce((s, v) => s + v, 0) / maxPts.length;

    return {
      empty: false,
      sumMu,
      sumZMu,
      maxMu,
      totalArea,
      centroid,
      bisector,
      mom,
      som,
      lom,
    };
  }

  function evaluateSugeno(fis, x0, y0, opts = {}) {
    const order = opts.order === 1 ? 1 : 0;
    const andOp = opts.andOp || 'min';
    const orOp = opts.orOp || 'max';

    const mu1Map = {};
    const mu2Map = {};
    fis.input1.mfs.forEach((m) => (mu1Map[m.id] = evalMF(m, x0)));
    fis.input2.mfs.forEach((m) => (mu2Map[m.id] = evalMF(m, y0)));

    const ruleResults = [];
    let sumW = 0;
    let sumWZ = 0;

    for (let i = 0; i < fis.rules.length; i++) {
      const r = fis.rules[i];
      if (!r.enabled) continue;
      const m1 = findMF(fis.input1, r.ant1);
      const m2 = findMF(fis.input2, r.ant2);
      const a = mu1Map[m1.id] ?? evalMF(m1, x0);
      const b = mu2Map[m2.id] ?? evalMF(m2, y0);
      let rawW;
      if (r.op === 'OR') {
        rawW = orOp === 'probor' ? a + b - a * b : Math.max(a, b);
      } else {
        rawW = andOp === 'prod' ? a * b : Math.min(a, b);
      }
      const w = clamp01(rawW * (r.weight ?? 1));
      const [p, q, rr] = r.sugeno1 || [0, 0, r.sugeno0 ?? 0];
      const z = order === 1 ? p * x0 + q * y0 + rr : (r.sugeno0 ?? rr);

      sumW += w;
      sumWZ += w * z;
      ruleResults.push({
        index: i,
        rule: r,
        mf1: m1,
        mf2: m2,
        mu1: a,
        mu2: b,
        firing: w,
        z,
        p: order === 1 ? p : 0,
        q: order === 1 ? q : 0,
        r: order === 1 ? rr : (r.sugeno0 ?? rr),
        wz: w * z,
      });
    }

    const output = sumW > 1e-12 ? sumWZ / sumW : 0.5 * (fis.output.min + fis.output.max);
    ruleResults.forEach((item) => {
      item.normW = sumW > 1e-12 ? item.firing / sumW : 0;
      item.contrib = item.normW * item.z;
    });

    return { x0, y0, order, ruleResults, sumW, sumWZ, output, empty: sumW <= 1e-12 };
  }

  function computeSurfaceGrid(fis, type, opts = {}, gridN = 21) {
    const x1s = sampleDomain(fis.input1.min, fis.input1.max, gridN);
    const x2s = sampleDomain(fis.input2.min, fis.input2.max, gridN);
    const Z = new Array(gridN);
    const defuzzMethod = opts.defuzzMethod || 'centroid';

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (let j = 0; j < gridN; j++) {
      const row = new Array(gridN);
      for (let i = 0; i < gridN; i++) {
        if (type === 'mamdani') {
          const res = evaluateMamdani(fis, x1s[i], x2s[j], { ...opts, samples: opts.surfaceSamples || 61 });
          row[i] = res.defuzz[defuzzMethod];
        } else {
          const res = evaluateSugeno(fis, x1s[i], x2s[j], opts);
          row[i] = res.output;
        }
      }
      Z[j] = row;
    }
    const elapsedMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return { x1s, x2s, Z, gridN, elapsedMs };
  }

  global.FuzzyMath = {
    EPS,
    clamp01,
    round,
    fmt,
    fmtFixed,
    evalMF,
    validateMF,
    mfFormulaLatex,
    sampleDomain,
    SET_OPS,
    TNORM_PAIRS,
    setMetricsDiscrete,
    setMetricsContinuous,
    discreteSetLatex,
    COMP_OPS,
    composeRelations,
    cartesianProduct,
    analyzeRelationProperties,
    matrixLatex,
    IMPLICATIONS,
    checkImplicationAxioms,
    HEDGES,
    LOGIC_SYSTEMS,
    TAUTOLOGIES,
    analyzeTautology,
    createFISPresets,
    findMF,
    evaluateMamdani,
    defuzzifyAll,
    evaluateSugeno,
    computeSurfaceGrid,
  };
})(window);
