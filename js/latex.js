/* ==========================================================================
   Fuzzy Logic & Inference Studio — LaTeX Rendering & Export (js/latex.js)
   Uses KaTeX when available, with a crisp offline HTML math fallback so
   formulas, fractions, sums, and matrices always look publication-grade.
   ========================================================================== */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function extractBraceGroup(str, startIdx) {
    if (str[startIdx] !== '{') return null;
    let depth = 0;
    for (let i = startIdx; i < str.length; i++) {
      if (str[i] === '{' && str[i - 1] !== '\\') depth++;
      else if (str[i] === '}' && str[i - 1] !== '\\') {
        depth--;
        if (depth === 0) return { content: str.slice(startIdx + 1, i), end: i + 1 };
      }
    }
    return null;
  }

  function renderFallbackLatex(tex, display = false) {
    let s = String(tex || '').trim();

    // Matrices: \begin{bmatrix} ... \end{bmatrix}
    s = s.replace(/\\begin\{bmatrix\}([\s\S]*?)\\end\{bmatrix\}/g, (_, inner) => {
      const rows = inner.split(/\\\\/).map((r) => r.trim()).filter(Boolean);
      const htmlRows = rows
        .map((r) => {
          const cells = r.split('&').map((c) => `<td>${renderFallbackInline(c.trim())}</td>`).join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      return `<span class="math-matrix"><span class="math-bracket-l"></span><table>${htmlRows}</table><span class="math-bracket-r"></span></span>`;
    });

    const out = renderFallbackInline(s);
    return display
      ? `<span class="math-fb math-fb-display">${out}</span>`
      : `<span class="math-fb">${out}</span>`;
  }

  function renderFallbackInline(s) {
    // Handle \frac{a}{b} and \tfrac{a}{b} recursively
    let out = '';
    let i = 0;
    while (i < s.length) {
      if (s.startsWith('\\frac', i) || s.startsWith('\\tfrac', i)) {
        const cmdLen = s.startsWith('\\tfrac', i) ? 6 : 5;
        let p = i + cmdLen;
        while (s[p] === ' ') p++;
        const g1 = extractBraceGroup(s, p);
        if (g1) {
          let p2 = g1.end;
          while (s[p2] === ' ') p2++;
          const g2 = extractBraceGroup(s, p2);
          if (g2) {
            out += `<span class="math-frac"><span class="num">${renderFallbackInline(g1.content)}</span><span class="den">${renderFallbackInline(g2.content)}</span></span>`;
            i = g2.end;
            continue;
          }
        }
      }
      if (s.startsWith('\\text{', i) || s.startsWith('\\mathrm{', i)) {
        const cmdLen = s.startsWith('\\mathrm{', i) ? 7 : 5;
        const g = extractBraceGroup(s, i + cmdLen);
        if (g) {
          out += `<span class="math-rm">${esc(g.content.replace(/\\L/g, 'Ł'))}</span>`;
          i = g.end;
          continue;
        }
      }
      if (s.startsWith('\\overline{', i) || s.startsWith('\\bar{', i)) {
        const cmdLen = s.startsWith('\\overline{', i) ? 9 : 4;
        const g = extractBraceGroup(s, i + cmdLen);
        if (g) {
          out += `<span class="math-over">${renderFallbackInline(g.content)}</span>`;
          i = g.end;
          continue;
        }
      }
      if (s.startsWith('\\hat{', i)) {
        const g = extractBraceGroup(s, i + 4);
        if (g) {
          out += `${renderFallbackInline(g.content)}\u0302`;
          i = g.end;
          continue;
        }
      }
      if (s.startsWith('\\sqrt{', i)) {
        const g = extractBraceGroup(s, i + 5);
        if (g) {
          out += `<span class="math-sqrt">&radic;<span class="rad">${renderFallbackInline(g.content)}</span></span>`;
          i = g.end;
          continue;
        }
      }
      if (s[i] === '_' || s[i] === '^') {
        const tag = s[i] === '_' ? 'sub' : 'sup';
        if (s[i + 1] === '{') {
          const g = extractBraceGroup(s, i + 1);
          if (g) {
            out += `<${tag}>${renderFallbackInline(g.content)}</${tag}>`;
            i = g.end;
            continue;
          }
        } else if (i + 1 < s.length) {
          const ch = s[i + 1];
          out += `<${tag}>${esc(ch)}</${tag}>`;
          i += 2;
          continue;
        }
      }
      if (s[i] === '\\') {
        const m = s.slice(i).match(/^\\([a-zA-Z]+|[^a-zA-Z])/);
        if (m) {
          const cmd = m[1];
          const sym = SYMBOL_MAP[cmd];
          if (sym !== undefined) {
            out += sym;
            i += m[0].length;
            continue;
          }
          if (cmd === 'left' || cmd === 'right' || cmd === '!' || cmd === 'mathbin') {
            i += m[0].length;
            continue;
          }
          if (cmd === ',' || cmd === ';') {
            out += '&thinsp;';
            i += m[0].length;
            continue;
          }
          if (cmd === 'quad') {
            out += '&emsp;';
            i += m[0].length;
            continue;
          }
          if (cmd === ' ') {
            out += '&nbsp;';
            i += m[0].length;
            continue;
          }
          out += `<span class="math-op">${esc(cmd)}</span>`;
          i += m[0].length;
          continue;
        }
      }
      if (s[i] === '{' || s[i] === '}') {
        i++;
        continue;
      }
      // Keep matrix HTML untouched if nested
      if (s.startsWith('<span class="math-matrix">', i)) {
        const endTag = '</table><span class="math-bracket-r"></span></span>';
        const idx = s.indexOf(endTag, i);
        if (idx !== -1) {
          out += s.slice(i, idx + endTag.length);
          i = idx + endTag.length;
          continue;
        }
      }
      out += esc(s[i]);
      i++;
    }
    return out;
  }

  const SYMBOL_MAP = {
    mu: 'μ',
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    delta: 'δ',
    Delta: 'Δ',
    sigma: 'σ',
    Sigma: 'Σ',
    tau: 'τ',
    phi: 'φ',
    Phi: 'Φ',
    lambda: 'λ',
    epsilon: 'ε',
    infty: '∞',
    sum: '∑',
    int: '∫',
    prod: '∏',
    cup: '∪',
    cap: '∩',
    setminus: '\\',
    emptyset: '∅',
    subseteq: '⊆',
    subset: '⊂',
    in: '∈',
    notin: '∉',
    forall: '∀',
    exists: '∃',
    circ: '∘',
    bullet: '•',
    cdot: '·',
    times: '×',
    oplus: '⊕',
    ominus: '⊖',
    otimes: '⊗',
    neg: '¬',
    land: '∧',
    lor: '∨',
    rightarrow: '→',
    to: '→',
    Rightarrow: '⇒',
    leftrightarrow: '↔',
    Leftrightarrow: '⇔',
    equiv: '≡',
    le: '≤',
    leq: '≤',
    ge: '≥',
    geq: '≥',
    ne: '≠',
    neq: '≠',
    approx: '≈',
    pm: '±',
    L: 'Ł',
    max: '<span class="math-op">max</span>',
    min: '<span class="math-op">min</span>',
    exp: '<span class="math-op">exp</span>',
    sin: '<span class="math-op">sin</span>',
    cos: '<span class="math-op">cos</span>',
    log: '<span class="math-op">log</span>',
    '\\': '<br>',
    '{': '{',
    '}': '}',
  };

  function renderTex(tex, display = false) {
    if (global.katex && typeof global.katex.renderToString === 'function') {
      try {
        return global.katex.renderToString(tex, {
          displayMode: display,
          throwOnError: false,
          strict: false,
        });
      } catch (e) {
        return renderFallbackLatex(tex, display);
      }
    }
    return renderFallbackLatex(tex, display);
  }

  function texBlockHtml(tex, opts = {}) {
    const label = opts.label || '';
    const display = opts.display !== false;
    const encoded = encodeURIComponent(tex);
    const filename = opts.filename || 'formula.tex';
    return `
      <div class="tex-card ${display ? 'tex-display' : 'tex-inline'}">
        ${label ? `<div class="tex-label">${esc(label)}</div>` : ''}
        <div class="tex-rendered">${renderTex(tex, display)}</div>
        <div class="tex-actions">
          <button type="button" class="btn-mini" data-copy-tex="${encoded}" title="Copy LaTeX source">
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="5" width="9" height="9" rx="1.5"/><path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5"/></svg>
            <span>Copy LaTeX</span>
          </button>
          ${
            opts.download
              ? `<button type="button" class="btn-mini" data-download-tex="${encoded}" data-tex-file="${esc(filename)}" title="Download .tex file">
                  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 2v8m0 0-3-3m3 3 3-3M2.5 12.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1"/></svg>
                  <span>.tex</span>
                </button>`
              : ''
          }
        </div>
      </div>`;
  }

  function showToast(msg) {
    let el = document.getElementById('studio-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'studio-toast';
      el.className = 'studio-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  function copyTex(tex) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tex).then(
        () => showToast('LaTeX copied to clipboard'),
        () => fallbackCopy(tex)
      );
    } else {
      fallbackCopy(tex);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('LaTeX copied to clipboard');
    } catch (e) {
      showToast('Could not copy automatically');
    }
    document.body.removeChild(ta);
  }

  function downloadTex(tex, filename = 'fuzzy-derivation.tex') {
    const doc = `\\documentclass[11pt]{article}\n\\usepackage{amsmath,amssymb}\n\\begin{document}\n\n${tex}\n\n\\end{document}\n`;
    const blob = new Blob([doc], { type: 'application/x-tex;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${filename}`);
  }

  // Global delegated click handler for Copy LaTeX & Download .tex
  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-tex]');
    if (copyBtn) {
      copyTex(decodeURIComponent(copyBtn.getAttribute('data-copy-tex')));
      return;
    }
    const dlBtn = e.target.closest('[data-download-tex]');
    if (dlBtn) {
      downloadTex(
        decodeURIComponent(dlBtn.getAttribute('data-download-tex')),
        dlBtn.getAttribute('data-tex-file') || 'derivation.tex'
      );
    }
  });

  function texUnit(unit) {
    return String(unit || '')
      .replace(/%/g, '\\%')
      .replace(/°/g, '^\\circ ')
      .trim();
  }

  global.FuzzyLatex = {
    esc,
    texUnit,
    renderTex,
    texBlockHtml,
    copyTex,
    downloadTex,
    showToast,
  };
})(window);
