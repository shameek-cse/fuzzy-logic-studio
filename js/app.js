/* ==========================================================================
   Fuzzy Logic & Inference Studio — App Controller (js/app.js)
   Manages routing, state, presets, Proof/Trace drawer, Exam Check & theme.
   ========================================================================== */
(function () {
  'use strict';

  const L = window.FuzzyLatex;
  const ExamBank = window.FuzzyExamBank;

  const MODULES = {
    sets: {
      mod: window.ModSets,
      title: 'Classical vs. Fuzzy Set Operations',
      desc: 'Side-by-side comparison of crisp Boolean logic, fuzzy operators, α-cuts, and classical axiom violations.',
    },
    relations: {
      mod: window.ModRelations,
      title: 'Fuzzy Relations & Composition',
      desc: 'Editable matrices, animated Max-Min / Max-Product / Max-Average composition, properties, and closure hints.',
    },
    logic: {
      mod: window.ModLogic,
      title: 'Fuzzy Propositions & Tautology',
      desc: 'Canonical fuzzy statements, 5 implication operators with axiom checks, and graded truth tautology evaluation.',
    },
    mamdani: {
      mod: window.ModMamdani,
      title: 'Mamdani Fuzzy Inference System',
      desc: 'Interactive 2-input, 1-output pipeline: Fuzzification → Rule Evaluation → Aggregation → Defuzzification & 3D Surface.',
    },
    sugeno: {
      mod: window.ModSugeno,
      title: 'Sugeno (Takagi–Sugeno–Kang) FIS',
      desc: 'Zero- and first-order linear consequents, normalized weights, and live side-by-side diff vs. Mamdani FIS.',
    },
  };

  const state = {
    activeModule: 'sets',
    moduleStates: {},
    examOpen: false,
    examAnswers: {}, // { moduleId: { idx: { ok, picked } } }
    traceOpen: false,
  };

  Object.keys(MODULES).forEach((id) => {
    state.moduleStates[id] = MODULES[id].mod.defaultState();
    state.examAnswers[id] = {};
  });

  const api = {
    refresh() {
      renderWorkspace();
      if (state.traceOpen) renderTraceDrawer();
    },
    getModuleState(id) {
      return state.moduleStates[id];
    },
  };

  function renderPresetSelect() {
    const sel = document.getElementById('preset-select');
    const info = MODULES[state.activeModule];
    const presets = info.mod.PRESETS || {};
    const cur = state.moduleStates[state.activeModule].presetId;
    sel.innerHTML = Object.entries(presets)
      .map(([k, p]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${L.esc(p.name)}</option>`)
      .join('');
  }

  function renderHeader() {
    const info = MODULES[state.activeModule];
    document.getElementById('module-title').textContent = info.title;
    document.getElementById('module-desc').textContent = info.desc;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.module === state.activeModule);
    });
    renderPresetSelect();
    updateExamBadges();
  }

  function updateExamBadges() {
    Object.keys(MODULES).forEach((id) => {
      const bank = ExamBank[id] || [];
      const ans = state.examAnswers[id] || {};
      const ok = Object.values(ans).filter((a) => a.ok).length;
      const el = document.getElementById(`score-${id}`);
      if (el) {
        el.textContent = `${ok}/${bank.length}`;
        el.classList.toggle('done', ok === bank.length && bank.length > 0);
      }
    });
    const curBank = ExamBank[state.activeModule] || [];
    const curOk = Object.values(state.examAnswers[state.activeModule] || {}).filter((a) => a.ok).length;
    document.getElementById('exam-badge').textContent = `${curOk}/${curBank.length}`;
  }

  function renderWorkspace() {
    const ws = document.getElementById('workspace');
    const info = MODULES[state.activeModule];
    info.mod.render(ws, state.moduleStates[state.activeModule], api);
  }

  function renderExamPanel() {
    const panel = document.getElementById('exam-panel');
    if (!state.examOpen) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    const id = state.activeModule;
    const bank = ExamBank[id] || [];
    const ans = state.examAnswers[id] || {};
    const okCount = Object.values(ans).filter((a) => a.ok).length;

    const cards = bank
      .map((item, qi) => {
        const rec = ans[qi];
        const statusCls = rec ? (rec.ok ? 'correct' : 'wrong') : '';
        let body = '';
        if (item.type === 'mcq') {
          body = `<div class="exam-opts">
            ${item.options
              .map((opt, oi) => {
                let cls = '';
                if (rec) {
                  if (oi === item.answer) cls = 'picked-ok';
                  else if (oi === rec.picked && !rec.ok) cls = 'picked-bad';
                }
                return `<button type="button" class="exam-opt ${cls}" data-eq="${qi}" data-eo="${oi}">${L.esc(opt)}</button>`;
              })
              .join('')}
          </div>`;
        } else {
          body = `<div class="exam-num-row">
            <input type="number" step="0.01" class="num-sm" id="enum-${qi}" placeholder="Value" value="${rec ? rec.picked : ''}"/>
            <button type="button" class="btn-xs primary" data-echeck="${qi}">Check</button>
          </div>`;
        }
        return `
          <div class="exam-q ${statusCls}">
            <div class="exam-q-text">Q${qi + 1}. ${L.esc(item.q)}</div>
            ${body}
            ${rec ? `<div class="exam-explain"><strong>${rec.ok ? '✓ Correct.' : '✗ Review:'}</strong> ${L.esc(item.explain)}</div>` : ''}
          </div>`;
      })
      .join('');

    panel.innerHTML = `
      <div class="exam-box">
        <div class="card-head" style="margin-bottom:0;">
          <div>
            <h3>Exam Check — ${L.esc(MODULES[id].title)}</h3>
            <p class="card-sub">Self-test MCQs &amp; numerical verification (${okCount}/${bank.length} correct).</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn-xs" id="exam-reset">Reset Quiz</button>
            <button type="button" class="btn-xs" id="exam-hide">Hide</button>
          </div>
        </div>
        <div class="exam-grid">${cards}</div>
      </div>`;

    panel.querySelectorAll('[data-eq]').forEach((b) =>
      b.addEventListener('click', () => {
        const qi = Number(b.dataset.eq);
        const oi = Number(b.dataset.eo);
        state.examAnswers[id][qi] = { ok: oi === bank[qi].answer, picked: oi };
        updateExamBadges();
        renderExamPanel();
      })
    );
    panel.querySelectorAll('[data-echeck]').forEach((b) =>
      b.addEventListener('click', () => {
        const qi = Number(b.dataset.echeck);
        const val = parseFloat(panel.querySelector(`#enum-${qi}`).value);
        if (!Number.isFinite(val)) return;
        const ok = Math.abs(val - bank[qi].answer) <= (bank[qi].tol || 0.02);
        state.examAnswers[id][qi] = { ok, picked: val };
        updateExamBadges();
        renderExamPanel();
      })
    );
    const rst = panel.querySelector('#exam-reset');
    if (rst) rst.addEventListener('click', () => { state.examAnswers[id] = {}; updateExamBadges(); renderExamPanel(); });
    const hide = panel.querySelector('#exam-hide');
    if (hide) hide.addEventListener('click', () => { state.examOpen = false; renderExamPanel(); });
  }

  let lastTraceLatex = '';
  function renderTraceDrawer() {
    const info = MODULES[state.activeModule];
    const data = info.mod.buildTrace(state.moduleStates[state.activeModule], api);
    document.getElementById('trace-title').textContent = data.title;
    const body = document.getElementById('trace-body');
    body.innerHTML = data.steps
      .map(
        (st) => `
        <div class="trace-step">
          <h4>${L.esc(st.title)}</h4>
          <div class="tex-rendered">${L.renderTex(st.tex, true)}</div>
          <p>${L.esc(st.note)}</p>
        </div>`
      )
      .join('');
    lastTraceLatex = `% ${data.title}\n\n` + data.steps.map((st) => `\\section*{${st.title}}\n\\[\n${st.tex}\n\\]\n${st.note}`).join('\n\n');
  }

  function switchModule(id) {
    if (!MODULES[id]) return;
    if (window.ModRelations && window.ModRelations.stopAnim) {
      window.ModRelations.stopAnim(state.moduleStates.relations);
    }
    state.activeModule = id;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('backdrop').classList.remove('show');
    renderHeader();
    renderExamPanel();
    renderWorkspace();
    if (state.traceOpen) renderTraceDrawer();
    window.scrollTo({ top: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function openCheatSheet() {
    const body = document.getElementById('cheatsheet-body');
    const items = [
      ['Standard Fuzzy Set Operations', "\\mu_{A\\cup B}=\\max(\\mu_A,\\mu_B),\\quad \\mu_{A\\cap B}=\\min(\\mu_A,\\mu_B),\\quad \\mu_{A'}=1-\\mu_A"],
      ['Bounded & Algebraic Operators', "\\mu_{A\\oplus B}=\\min(1,a+b),\\quad \\mu_{A\\ominus B}=\\max(0,a-b),\\quad \\mu_{A\\hat{+}B}=a+b-ab"],
      ['Max-Min & Max-Product Composition', "t_{ij}=\\max_k \\min(r_{ik},s_{kj}),\\quad (R\\bullet S)_{ij}=\\max_k (r_{ik}\\cdot s_{kj})"],
      ['Five Implication Operators', "I_M=\\min(a,b),\\; I_L=ab,\\; I_Z=\\max(1-a,\\min(a,b)),\\; I_{KD}=\\max(1-a,b),\\; I_{\\text{Ł}}=\\min(1,1-a+b)"],
      ['Mamdani Centroid Defuzzification', "z^*_{\\text{COG}}=\\frac{\\int z\\,\\mu_{\\text{agg}}(z)\\,dz}{\\int \\mu_{\\text{agg}}(z)\\,dz}"],
      ['Sugeno (TSK) Weighted Average', "z^*=\\frac{\\sum_{i=1}^{R} w_i (p_i x + q_i y + r_i)}{\\sum_{i=1}^{R} w_i}"],
    ];
    body.innerHTML = items.map(([label, tex]) => L.texBlockHtml(tex, { label, display: true })).join('');
    document.getElementById('cheatsheet-modal').classList.remove('hidden');
  }

  function init() {
    document.querySelectorAll('.nav-item').forEach((btn) =>
      btn.addEventListener('click', () => switchModule(btn.dataset.module))
    );
    document.getElementById('preset-select').addEventListener('change', (e) => {
      const mod = MODULES[state.activeModule].mod;
      mod.applyPreset(state.moduleStates[state.activeModule], e.target.value);
      api.refresh();
    });

    document.getElementById('btn-exam-toggle').addEventListener('click', () => {
      state.examOpen = !state.examOpen;
      renderExamPanel();
    });

    const drawer = document.getElementById('trace-drawer');
    const backdrop = document.getElementById('backdrop');
    document.getElementById('btn-trace-toggle').addEventListener('click', () => {
      state.traceOpen = true;
      renderTraceDrawer();
      drawer.classList.add('open');
      backdrop.classList.add('show');
    });
    const closeAll = () => {
      state.traceOpen = false;
      drawer.classList.remove('open');
      backdrop.classList.remove('show');
      document.getElementById('sidebar').classList.remove('open');
    };
    document.getElementById('btn-trace-close').addEventListener('click', closeAll);
    backdrop.addEventListener('click', closeAll);
    document.getElementById('btn-trace-copy').addEventListener('click', () => L.copyTex(lastTraceLatex));
    document.getElementById('btn-trace-dl').addEventListener('click', () => L.downloadTex(lastTraceLatex, `fuzzy-trace-${state.activeModule}.tex`));

    document.getElementById('btn-menu').addEventListener('click', () => {
      document.getElementById('sidebar').classList.toggle('open');
      backdrop.classList.toggle('show');
    });

    document.getElementById('btn-theme').addEventListener('click', () => {
      const root = document.documentElement;
      const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      document.getElementById('theme-label').textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
      api.refresh();
    });

    document.getElementById('btn-cheatsheet').addEventListener('click', openCheatSheet);
    document.getElementById('btn-cs-close').addEventListener('click', () =>
      document.getElementById('cheatsheet-modal').classList.add('hidden')
    );

    // Re-render once KaTeX finishes loading (if loaded from CDN)
    window.addEventListener('load', () => {
      setTimeout(() => {
        if (window.katex) api.refresh();
      }, 250);
    });

    renderHeader();
    renderWorkspace();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
