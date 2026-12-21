/* ==========================================================================
   Fuzzy Logic & Inference Studio — Exam Check Question Bank (js/exam-data.js)
   MCQs and numerical verification prompts per module for CS self-testing.
   ========================================================================== */
(function (global) {
  'use strict';

  global.FuzzyExamBank = {
    sets: [
      {
        type: 'mcq',
        q: 'Under Zadeh standard operators (min, max, 1−μ), at what membership value μ_A(x) is the violation of the Law of Excluded Middle (1 − μ_{A∪A′}(x)) maximized?',
        options: ['μ = 0', 'μ = 0.25', 'μ = 0.5', 'μ = 1'],
        answer: 2,
        explain: 'μ_{A∪A′}(x) = max(μ, 1−μ) achieves its minimum of 0.5 at μ = 0.5, producing the maximum gap 1 − 0.5 = 0.5 from X. Simultaneously, μ_{A∩A′}(x) = min(0.5, 0.5) = 0.5.',
      },
      {
        type: 'num',
        q: 'Given μ_A(x) = 0.7 and μ_B(x) = 0.6, compute the Bounded Sum μ_{A⊕B}(x) = min(1, μ_A + μ_B).',
        answer: 1.0,
        tol: 0.01,
        explain: 'min(1, 0.7 + 0.6) = min(1, 1.3) = 1.0.',
      },
      {
        type: 'num',
        q: 'Given μ_A(x) = 0.8 and μ_B(x) = 0.3, compute the Algebraic Sum μ_{A+̂B}(x) = a + b − ab.',
        answer: 0.86,
        tol: 0.01,
        explain: '0.8 + 0.3 − (0.8 × 0.3) = 1.1 − 0.24 = 0.86.',
      },
      {
        type: 'mcq',
        q: 'Which t-norm / t-conorm pair (with standard negation 1−μ) DOES satisfy both the Law of Excluded Middle and Non-Contradiction identically for all μ ∈ [0,1]?',
        options: ['Zadeh (min / max)', 'Algebraic (product / prob. sum)', 'Łukasiewicz (bounded diff / bounded sum)', 'None of them'],
        answer: 2,
        explain: 'In Łukasiewicz: max(0, a + (1−a) − 1) = max(0, 0) = 0 and min(1, a + (1−a)) = min(1, 1) = 1 for every a ∈ [0, 1].',
      },
    ],
    relations: [
      {
        type: 'num',
        q: 'Compute the single entry (R ∘ S)_{1,1} under Max-Min composition for row R₁ = [0.8, 0.4, 0.7] and column S₁ = [0.6, 0.9, 0.5].',
        answer: 0.6,
        tol: 0.01,
        explain: 'max(min(0.8,0.6), min(0.4,0.9), min(0.7,0.5)) = max(0.6, 0.4, 0.5) = 0.6.',
      },
      {
        type: 'num',
        q: 'Using the same vectors R₁ = [0.8, 0.4, 0.7] and S₁ = [0.6, 0.9, 0.5], compute (R • S)_{1,1} under Max-Product composition.',
        answer: 0.48,
        tol: 0.01,
        explain: 'max(0.8×0.6, 0.4×0.9, 0.7×0.5) = max(0.48, 0.36, 0.35) = 0.48.',
      },
      {
        type: 'mcq',
        q: 'A fuzzy relation R on a finite set X is called a Fuzzy Equivalence (Similarity) Relation if and only if it is:',
        options: [
          'Reflexive and Antisymmetric',
          'Reflexive, Symmetric, and Max-Min Transitive',
          'Symmetric and Irreflexive',
          'Normal and Convex',
        ],
        answer: 1,
        explain: 'By Zadeh (1971), a fuzzy similarity/equivalence relation satisfies r_ii = 1 (reflexive), r_ij = r_ji (symmetric), and R ∘ R ⊆ R (max-min transitive).',
      },
      {
        type: 'mcq',
        q: 'Which inequality always holds between Max-Product (R • S) and Max-Min (R ∘ S) for any matrices with entries in [0, 1]?',
        options: [
          'R • S ≥ R ∘ S element-wise',
          'R • S ≤ R ∘ S element-wise',
          'They are always equal',
          'No ordering holds in general',
        ],
        answer: 1,
        explain: 'For any a, b ∈ [0, 1], a·b ≤ min(a, b). Taking max over k preserves the inequality, so Max-Product ≤ Max-Min ≤ Max-Average.',
      },
    ],
    logic: [
      {
        type: 'num',
        q: 'Evaluate the Łukasiewicz implication I_Ł(0.8, 0.5) = min(1, 1 − a + b).',
        answer: 0.7,
        tol: 0.01,
        explain: 'min(1, 1 − 0.8 + 0.5) = min(1, 0.7) = 0.7.',
      },
      {
        type: 'num',
        q: 'Evaluate Zadeh implication I_Z(0.4, 0.2) = max(1 − a, min(a, b)).',
        answer: 0.6,
        tol: 0.01,
        explain: 'max(1 − 0.4, min(0.4, 0.2)) = max(0.6, 0.2) = 0.6.',
      },
      {
        type: 'mcq',
        q: 'Which implication operator is NOT a classical extension (i.e., disagrees with Boolean material implication when a = 0)?',
        options: ['Łukasiewicz', 'Kleene–Dienes', 'Zadeh', 'Mamdani (min)'],
        answer: 3,
        explain: 'Mamdani gives I_M(0, 0) = min(0, 0) = 0 and I_M(0, 1) = 0, whereas classical material implication gives 1 whenever the antecedent is false.',
      },
      {
        type: 'mcq',
        q: 'Which classical Boolean tautology fails as a 1-tautology in ALL continuous infinite-valued fuzzy logics (Ł∞, Gödel, Product, Zadeh)?',
        options: ['Double Negation ¬¬p ↔ p', 'Law of Excluded Middle', "Peirce's Law ((p→q)→p)→p", 'Modus Ponens'],
        answer: 2,
        explain: "Peirce's Law is strictly classical (characterizes Boolean algebras among Heyting/MV algebras). For example, in Ł∞ at p = 0.5, q = 0: ((0.5→0)→0.5)→0.5 = (0.5→0.5)→0.5 = 1→0.5 = 0.5 < 1.",
      },
    ],
    mamdani: [
      {
        type: 'mcq',
        q: 'Which Mamdani defuzzification method computes the exact center of gravity (first moment divided by area) of the aggregated output fuzzy set?',
        options: ['MOM (Mean of Maxima)', 'Bisector (BOA)', 'Centroid (COG)', 'SOM (Smallest of Maxima)'],
        answer: 2,
        explain: 'Centroid (Center of Gravity) computes z* = ∫ z·μ(z) dz / ∫ μ(z) dz, balancing the area around a vertical fulcrum.',
      },
      {
        type: 'num',
        q: 'A discrete aggregated output set is {(10, 0.5), (20, 1.0), (30, 0.5)}. Compute its Centroid z* = Σ z·μ(z) / Σ μ(z).',
        answer: 20,
        tol: 0.05,
        explain: 'Numerator = 10(0.5) + 20(1.0) + 30(0.5) = 5 + 20 + 15 = 40. Denominator = 0.5 + 1.0 + 0.5 = 2.0. z* = 40/2 = 20.',
      },
      {
        type: 'mcq',
        q: 'In Mamdani inference, what is the visual difference between min-implication and product-implication on a triangular consequent MF?',
        options: [
          'min scales the triangle proportionally; prod clips its peak flat',
          'min clips the top flat at firing strength w; prod scales the entire triangle height by w',
          'Both produce identical curves',
          'prod ignores the firing strength completely',
        ],
        answer: 1,
        explain: 'min(w, μ(z)) truncates (clips) the consequent at height w; Larsen product w·μ(z) preserves its triangular slopes by scaling.',
      },
      {
        type: 'mcq',
        q: 'If an aggregated output curve has a flat plateau of maximum membership 0.8 spanning z ∈ [18, 26], what is MOM?',
        options: ['18', '22', '26', '0.8'],
        answer: 1,
        explain: 'SOM = 18, LOM = 26, and MOM (Mean of Maxima) = (18 + 26) / 2 = 22.',
      },
    ],
    sugeno: [
      {
        type: 'num',
        q: 'Two zero-order Sugeno rules fire with w₁ = 0.6 (z₁ = 10) and w₂ = 0.4 (z₂ = 25). Compute the weighted average output z*.',
        answer: 16,
        tol: 0.05,
        explain: 'z* = (0.6×10 + 0.4×25) / (0.6 + 0.4) = (6 + 10) / 1.0 = 16.',
      },
      {
        type: 'num',
        q: 'For a first-order Sugeno rule z = 0.5x + 1.2y + 4, evaluate z at x = 6, y = 5.',
        answer: 13,
        tol: 0.05,
        explain: 'z = 0.5(6) + 1.2(5) + 4 = 3 + 6 + 4 = 13.',
      },
      {
        type: 'mcq',
        q: 'What is the primary computational advantage of Sugeno FIS over Mamdani FIS?',
        options: [
          'Sugeno supports linguistic output fuzzy sets natively',
          'Sugeno replaces expensive output aggregation & numerical integration with a closed-form weighted average',
          'Sugeno requires fewer input membership functions',
          'Sugeno never divides by zero',
        ],
        answer: 1,
        explain: 'Because consequents are crisp constants or linear functions, Sugeno computes z* = Σ(w_i z_i) / Σ w_i directly in O(R) time with zero numerical integration.',
      },
      {
        type: 'mcq',
        q: 'Why is Sugeno FIS strongly preferred for adaptive neuro-fuzzy systems (like ANFIS)?',
        options: [
          'Its output is piecewise smooth and linear in consequent parameters (p, q, r), enabling least-squares & gradient tuning',
          'It only uses triangular MFs',
          'It eliminates fuzzification entirely',
          'It uses Łukasiewicz implication',
        ],
        answer: 0,
        explain: 'Because z* = Σ w̄_i (p_i x + q_i y + r_i) is strictly linear in the consequent parameters, exact least-squares estimation solves them in a single forward pass.',
      },
    ],
  };
})(window);
