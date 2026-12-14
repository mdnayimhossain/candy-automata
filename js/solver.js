// Text & Image (OCR) Formal Languages Problem Solver
(function () {
  function solveTextProblem(rawText) {
    const text = rawText.trim();
    if (!text) return 'Please enter a problem or upload an image first.';

    const lower = text.toLowerCase();

    // 1. CFG / Normalization detection (contains ->)
    if (text.includes('->') && !lower.includes('nfa') && !lower.includes('dfa')) {
      const lines = text.split('\n').filter(l => l.includes('->'));
      const cfgText = lines.join('\n');
      try {
        // Reuse CFG logic by triggering or parsing
        if (lower.includes('gnf')) {
          document.getElementById('cfgInput').value = cfgText;
          document.getElementById('btnGNF').click();
          return document.getElementById('cfgOutput').textContent;
        } else if (lower.includes('left recursion')) {
          document.getElementById('cfgInput').value = cfgText;
          document.getElementById('btnLeftRec').click();
          return document.getElementById('cfgOutput').textContent;
        } else if (lower.includes('factor')) {
          document.getElementById('cfgInput').value = cfgText;
          document.getElementById('btnLeftFactor').click();
          return document.getElementById('cfgOutput').textContent;
        } else {
          // Default to CNF
          document.getElementById('cfgInput').value = cfgText;
          document.getElementById('btnCNF').click();
          return document.getElementById('cfgOutput').textContent;
        }
      } catch (e) {
        return 'CFG Solver Error: ' + e.message;
      }
    }

    // 2. NFA / DFA transition table detection (contains , and ->)
    if (text.includes('->') && text.includes(',')) {
      const lines = text.split('\n').filter(l => l.includes('->') && l.includes(','));
      if (lines.length > 0) {
        document.getElementById('ndTrans').value = lines.join('\n');
        if (lower.includes('regex') || lower.includes('state elimination')) {
          document.getElementById('btnDfaToRegex').click();
        } else if (lower.includes('dfa to nfa')) {
          document.getElementById('btnDfaToNfa').click();
        } else {
          document.getElementById('btnNfaToDfa').click();
        }
        return document.getElementById('ndOutput').textContent;
      }
    }

    // 3. Pumping Lemma detection
    if (lower.includes('pump') || lower.includes('a^n b^n') || lower.includes('anbn')) {
      document.getElementById('pumpLang').value = lower.includes('c^n') ? 'anbncn' : (lower.includes('ww') ? 'ww' : 'anbn');
      document.getElementById('btnPump').click();
      return document.getElementById('pumpOutput').innerText;
    }

    // 4. Regex to NFA / DFA / Minimal DFA detection
    // Extract a regex-like token or use the whole line
    let regexCand = text;
    const quoted = text.match(/["'`]([^"'`]+)["'`]/);
    if (quoted) {
      regexCand = quoted[1];
    } else if (text.includes(' ')) {
      // Pick the token that looks most like a regex
      const tokens = text.split(/\s+/).filter(t => /[()*+|?]/.test(t) || /^[a-z0-9ε]+$/i.test(t));
      const best = tokens.find(t => /[()*+|?]/.test(t));
      if (best) regexCand = best;
    }

    try {
      const regexInput = document.getElementById('regex');
      const buildBtn = document.getElementById('buildBtn');
      if (regexInput && buildBtn) {
        regexInput.value = regexCand;
        buildBtn.click();
        const err = document.getElementById('error');
        if (err && !err.hidden) return 'Regex Error: ' + err.textContent;

        const postfix = document.getElementById('postfix')?.textContent || '';
        const nfaInfo = document.getElementById('nfaInfo')?.textContent || '';
        const dfaInfo = document.getElementById('dfaInfo')?.textContent || '';
        const minInfo = document.getElementById('minInfo')?.textContent || '';
        return `=== Exact Regex → Automata Solution for "${regexCand}" ===\n\n` +
          `Postfix: ${postfix}\n` +
          `NFA: ${nfaInfo}\n` +
          `DFA: ${dfaInfo}\n` +
          `Minimal DFA: ${minInfo}\n\n` +
          `(Switch to the "Regex → NFA → DFA" tab to view the full SVG graphs & transition tables!)`;
      }
    } catch (e) {
      return 'Solver Error: ' + e.message;
    }

    return 'Could not detect a specific automata problem. Try entering a regex like (a|b)*abb, a CFG like S -> a S b | ε, or NFA transitions like q0, a -> q0, q1.';
  }

  window.initSolverModule = function () {
    const imgInput = document.getElementById('solverImage');
    const imgPreview = document.getElementById('solverPreview');
    const ocrStatus = document.getElementById('ocrStatus');
    const textInput = document.getElementById('solverText');
    const solveBtn = document.getElementById('btnSolve');
    const outBox = document.getElementById('solverOutput');

    imgInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        imgPreview.src = reader.result;
        imgPreview.hidden = false;
      };
      reader.readAsDataURL(file);

      if (typeof Tesseract === 'undefined') {
        ocrStatus.textContent = 'OCR library is still loading or unavailable. Please type/paste the text below.';
        return;
      }

      ocrStatus.textContent = 'Reading text from image (OCR)...';
      try {
        const result = await Tesseract.recognize(file, 'eng');
        const extracted = result.data.text.trim();
        textInput.value = extracted;
        ocrStatus.textContent = 'Text extracted! Review/edit if needed, then click "Solve Exact Problem".';
        outBox.textContent = solveTextProblem(extracted);
      } catch (err) {
        ocrStatus.textContent = 'OCR failed: ' + err.message;
      }
    });

    solveBtn?.addEventListener('click', () => {
      outBox.textContent = solveTextProblem(textInput.value);
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    window.initSolverModule?.();
  });
})();
