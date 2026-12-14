// Pumping Lemma Explorer & Tab Navigation
(function () {
  window.initTheoryModule = function () {
    const pumpBtn = document.getElementById('btnPump');
    const pumpOut = document.getElementById('pumpOutput');

    pumpBtn?.addEventListener('click', () => {
      const lang = document.getElementById('pumpLang').value;
      const p = Math.max(1, parseInt(document.getElementById('pumpP').value || '3', 10));
      const i = Math.max(0, parseInt(document.getElementById('pumpI').value || '2', 10));

      if (lang === 'anbn') {
        const w = 'a'.repeat(p) + 'b'.repeat(p);
        // Any split xyz with |xy| <= p and |y| >= 1 means y = a^k (k >= 1)
        const k = Math.min(2, p);
        const x = 'a'.repeat(p - k);
        const y = 'a'.repeat(k);
        const z = 'b'.repeat(p);
        const pumped = x + y.repeat(i) + z;
        const aCount = (pumped.match(/a/g) || []).length;
        const bCount = (pumped.match(/b/g) || []).length;
        const inLang = aCount === bCount;
        pumpOut.innerHTML =
          `<b>Language:</b> L = { a^n b^n | n ≥ 0 } (Non-Regular)\n` +
          `<b>Chosen string w:</b> "${w}" (|w| = ${w.length} ≥ p=${p})\n` +
          `<b>Valid split (|xy| ≤ p, |y| ≥ 1):</b> x="${x}", y="${y}", z="${z}"\n` +
          `<b>Pumped string x y^${i} z:</b> "${pumped}"\n` +
          `<b>Counts:</b> #a = ${aCount}, #b = ${bCount} → ` +
          (inLang ? `<span class="badge ok">In L (try i ≠ 1)</span>` : `<span class="badge no">NOT in L! Contradiction → Not Regular</span>`);
      } else if (lang === 'ww') {
        const w = 'a'.repeat(p) + 'b' + 'a'.repeat(p) + 'b';
        pumpOut.innerHTML =
          `<b>Language:</b> L = { ww | w ∈ {a,b}* } (Non-Context-Free)\n` +
          `<b>Chosen string s:</b> "${w}" (|s| = ${w.length} ≥ p=${p})\n` +
          `<b>CFL Pumping Lemma:</b> For any split s = uvxyz with |vxy| ≤ p and |vy| ≥ 1,\n` +
          `vxy cannot span both halves' b's simultaneously. Pumping i=${i} breaks the ww symmetry → <span class="badge no">NOT in L! Not Context-Free</span>`;
      } else {
        const w = 'a'.repeat(p) + 'b'.repeat(p) + 'c'.repeat(p);
        pumpOut.innerHTML =
          `<b>Language:</b> L = { a^n b^n c^n | n ≥ 1 } (Non-Context-Free)\n` +
          `<b>Chosen string s:</b> "${w}" (|s| = ${w.length} ≥ p=${p})\n` +
          `<b>CFL Pumping Lemma:</b> Since |vxy| ≤ p, vxy can contain at most two distinct symbols (a's & b's, or b's & c's).\n` +
          `Pumping with i=${i} changes at most 2 symbol counts while leaving the 3rd unchanged → <span class="badge no">NOT in L! Not Context-Free</span>`;
      }
    });
  };

  // Tab switching
  document.addEventListener('DOMContentLoaded', () => {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        tabBtns.forEach(b => b.classList.toggle('active', b === btn));
        tabPanels.forEach(p => { p.hidden = p.id !== target; });
      });
    });

    window.initNfaDfaModule?.();
    window.initCfgModule?.();
    window.initPdaTmModule?.();
    window.initTheoryModule?.();
  });
})();

// Auto-scroll smoothly to output when action buttons are clicked
document.addEventListener('DOMContentLoaded', () => {
  const scrollMap = [
    ['buildBtn', 'out'],
    ['testBtn', 'verdict'],
    ['btnSolve', 'solverOutput'],
    ['btnNfaToDfa', 'ndOutput'],
    ['btnDfaToNfa', 'ndOutput'],
    ['btnDfaToRegex', 'ndOutput'],
    ['btnCNF', 'cfgOutput'],
    ['btnGNF', 'cfgOutput'],
    ['btnLeftRec', 'cfgOutput'],
    ['btnLeftFactor', 'cfgOutput'],
    ['btnCYK', 'cykResult'],
    ['btnRunPda', 'pdaOutput'],
    ['btnRunTm', 'tmTapeStrip'],
    ['btnPump', 'pumpOutput']
  ];

  for (const [btnId, targetId] of scrollMap) {
    document.getElementById(btnId)?.addEventListener('click', () => {
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el && !el.hidden) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 60);
    });
  }
});
