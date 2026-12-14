// Context-Free Grammar (CFG) Parser, Normalization (CNF, GNF), Left Recursion, Left Factoring & CYK
(function () {
  const cfgPresets = {
    balanced: 'S -> a S b | ε',
    expr: 'E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id',
    cnf_sample: 'S -> A B | B C\nA -> B A | a\nB -> C C | b\nC -> A B | a',
    left_factor: 'S -> a B | a C | b'
  };

  function parseCFG(text) {
    const prods = {};
    const order = [];
    const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
    for (const line of lines) {
      const m = line.match(/^([A-Za-z_][A-Za-z0-9_']*)\s*->\s*(.+)$/);
      if (!m) throw new Error(`Invalid production: "${line}". Use: A -> alpha | beta`);
      const lhs = m[1].trim();
      if (!prods[lhs]) {
        prods[lhs] = [];
        order.push(lhs);
      }
      const alts = m[2].split('|').map(a => a.trim()).filter(Boolean);
      for (const alt of alts) {
        if (alt === 'ε' || alt === 'eps' || alt === 'epsilon') {
          prods[lhs].push(['ε']);
        } else {
          // Tokenize by spaces if spaces exist, else character-by-character
          const syms = alt.includes(' ') ? alt.split(/\s+/) : alt.split('');
          prods[lhs].push(syms);
        }
      }
    }
    return { start: order[0], order, prods };
  }

  function formatCFG(cfg) {
    return cfg.order
      .filter(nt => cfg.prods[nt] && cfg.prods[nt].length > 0)
      .map(nt => `${nt} -> ${cfg.prods[nt].map(rhs => rhs.join(' ')).join(' | ')}`)
      .join('\n');
  }

  function eliminateLeftRecursion(cfg) {
    const out = { start: cfg.start, order: [...cfg.order], prods: JSON.parse(JSON.stringify(cfg.prods)) };
    for (let i = 0; i < cfg.order.length; i++) {
      const Ai = cfg.order[i];
      // Immediate left recursion for Ai
      const alpha = [];
      const beta = [];
      for (const rhs of out.prods[Ai]) {
        if (rhs[0] === Ai) alpha.push(rhs.slice(1));
        else beta.push(rhs);
      }
      if (alpha.length > 0) {
        const AiPrime = Ai + "'";
        out.order.push(AiPrime);
        out.prods[Ai] = beta.map(b => (b.length === 1 && b[0] === 'ε') ? [AiPrime] : [...b, AiPrime]);
        out.prods[AiPrime] = [...alpha.map(a => [...a, AiPrime]), ['ε']];
      }
    }
    return out;
  }

  function leftFactor(cfg) {
    const out = { start: cfg.start, order: [...cfg.order], prods: JSON.parse(JSON.stringify(cfg.prods)) };
    for (const nt of cfg.order) {
      const groups = {};
      for (const rhs of out.prods[nt]) {
        const first = rhs[0];
        if (!groups[first]) groups[first] = [];
        groups[first].push(rhs);
      }
      const newRhs = [];
      let count = 1;
      for (const [first, list] of Object.entries(groups)) {
        if (list.length === 1) {
          newRhs.push(list[0]);
        } else {
          const prime = `${nt}_f${count++}`;
          out.order.push(prime);
          newRhs.push([first, prime]);
          out.prods[prime] = list.map(r => r.length > 1 ? r.slice(1) : ['ε']);
        }
      }
      out.prods[nt] = newRhs;
    }
    return out;
  }

  function toCNF(cfg) {
    // 1. Add new start symbol S0 -> S
    const cnf = { start: 'S0', order: ['S0', ...cfg.order], prods: JSON.parse(JSON.stringify(cfg.prods)) };
    cnf.prods['S0'] = [[cfg.start]];
    const isNT = s => cnf.order.includes(s);

    // 2. Find nullable symbols and remove ε-productions (except S0 -> ε if needed)
    const nullable = new Set();
    let changed = true;
    while (changed) {
      changed = false;
      for (const nt of cnf.order) {
        for (const rhs of cnf.prods[nt]) {
          if ((rhs.length === 1 && rhs[0] === 'ε') || rhs.every(s => nullable.has(s))) {
            if (!nullable.has(nt)) { nullable.add(nt); changed = true; }
          }
        }
      }
    }
    for (const nt of cnf.order) {
      const next = [];
      const seen = new Set();
      for (const rhs of cnf.prods[nt]) {
        if (rhs.length === 1 && rhs[0] === 'ε') continue;
        // Generate subsets omitting nullable symbols
        const nIdx = rhs.map((s, idx) => nullable.has(s) ? idx : -1).filter(i => i >= 0);
        const total = 1 << nIdx.length;
        for (let mask = 0; mask < total; mask++) {
          const omit = new Set();
          for (let b = 0; b < nIdx.length; b++) {
            if (mask & (1 << b)) omit.add(nIdx[b]);
          }
          const cand = rhs.filter((_, idx) => !omit.has(idx));
          if (cand.length > 0) {
            const k = cand.join(' ');
            if (!seen.has(k)) { seen.add(k); next.push(cand); }
          }
        }
      }
      cnf.prods[nt] = next;
    }
    if (nullable.has(cfg.start)) cnf.prods['S0'].push(['ε']);

    // 3. Remove unit productions A -> B
    for (const nt of cnf.order) {
      let unitChanged = true;
      while (unitChanged) {
        unitChanged = false;
        const next = [];
        const seen = new Set(cnf.prods[nt].map(r => r.join(' ')));
        for (const rhs of cnf.prods[nt]) {
          if (rhs.length === 1 && isNT(rhs[0])) {
            const target = rhs[0];
            for (const tr of cnf.prods[target] || []) {
              const k = tr.join(' ');
              if (!seen.has(k)) { seen.add(k); next.push(tr); unitChanged = true; }
            }
          } else {
            next.push(rhs);
          }
        }
        cnf.prods[nt] = next;
      }
    }

    // 4. Replace terminals in mixed rules & binarize rules > 2
    const termMap = {};
    let tCount = 1;
    let bCount = 1;
    const origOrder = [...cnf.order];
    for (const nt of origOrder) {
      const finalRhs = [];
      for (const rhs of cnf.prods[nt]) {
        if (rhs.length <= 1) {
          finalRhs.push(rhs);
          continue;
        }
        const replaced = rhs.map(sym => {
          if (isNT(sym)) return sym;
          if (!termMap[sym]) {
            const tName = `T_${tCount++}`;
            termMap[sym] = tName;
            cnf.order.push(tName);
            cnf.prods[tName] = [[sym]];
          }
          return termMap[sym];
        });
        let curr = replaced;
        while (curr.length > 2) {
          const binName = `B_${bCount++}`;
          cnf.order.push(binName);
          cnf.prods[binName] = [[curr[0], curr[1]]];
          curr = [binName, ...curr.slice(2)];
        }
        finalRhs.push(curr);
      }
      cnf.prods[nt] = finalRhs;
    }
    return cnf;
  }

  function toGNF(cfg) {
    // Convert to CNF-like form first, then ensure every production starts with a terminal
    const noLR = eliminateLeftRecursion(cfg);
    const isNT = s => noLR.order.includes(s);
    const gnf = { start: noLR.start, order: [...noLR.order], prods: JSON.parse(JSON.stringify(noLR.prods)) };

    for (let pass = 0; pass < gnf.order.length; pass++) {
      for (const nt of gnf.order) {
        const next = [];
        for (const rhs of gnf.prods[nt]) {
          if (rhs.length === 1 && rhs[0] === 'ε') continue;
          if (isNT(rhs[0]) && gnf.prods[rhs[0]]) {
            for (const sub of gnf.prods[rhs[0]]) {
              if (sub.length === 1 && sub[0] === 'ε') {
                if (rhs.length > 1) next.push(rhs.slice(1));
              } else {
                next.push([...sub, ...rhs.slice(1)]);
              }
            }
          } else {
            next.push(rhs);
          }
        }
        gnf.prods[nt] = next;
      }
    }
    return gnf;
  }

  function cykCheck(cnf, str) {
    const tokens = str.trim() === '' ? [] : (str.includes(' ') ? str.trim().split(/\s+/) : str.trim().split(''));
    const n = tokens.length;
    if (n === 0) {
      const hasEps = (cnf.prods[cnf.start] || []).some(r => r.length === 1 && r[0] === 'ε');
      return hasEps;
    }
    const table = Array.from({ length: n }, () => Array.from({ length: n }, () => new Set()));
    for (let i = 0; i < n; i++) {
      for (const nt of cnf.order) {
        for (const rhs of cnf.prods[nt] || []) {
          if (rhs.length === 1 && rhs[0] === tokens[i]) table[i][i].add(nt);
        }
      }
    }
    for (let len = 2; len <= n; len++) {
      for (let i = 0; i <= n - len; i++) {
        const j = i + len - 1;
        for (let k = i; k < j; k++) {
          for (const nt of cnf.order) {
            for (const rhs of cnf.prods[nt] || []) {
              if (rhs.length === 2 && table[i][k].has(rhs[0]) && table[k + 1][j].has(rhs[1])) {
                table[i][j].add(nt);
              }
            }
          }
        }
      }
    }
    return table[0][n - 1].has(cnf.start);
  }

  window.initCfgModule = function () {
    const presetSel = document.getElementById('cfgPreset');
    const cfgInput = document.getElementById('cfgInput');
    const cfgOutput = document.getElementById('cfgOutput');
    const cykStr = document.getElementById('cykStr');
    const cykResult = document.getElementById('cykResult');

    if (presetSel) {
      presetSel.addEventListener('change', () => {
        cfgInput.value = cfgPresets[presetSel.value] || '';
      });
      cfgInput.value = cfgPresets.balanced;
    }

    document.getElementById('btnLeftRec')?.addEventListener('click', () => {
      try {
        const cfg = parseCFG(cfgInput.value);
        cfgOutput.textContent = '=== Left Recursion Eliminated ===\n\n' + formatCFG(eliminateLeftRecursion(cfg));
      } catch (e) { cfgOutput.textContent = 'Error: ' + e.message; }
    });

    document.getElementById('btnLeftFactor')?.addEventListener('click', () => {
      try {
        const cfg = parseCFG(cfgInput.value);
        cfgOutput.textContent = '=== Left Factored Grammar ===\n\n' + formatCFG(leftFactor(cfg));
      } catch (e) { cfgOutput.textContent = 'Error: ' + e.message; }
    });

    document.getElementById('btnCNF')?.addEventListener('click', () => {
      try {
        const cfg = parseCFG(cfgInput.value);
        cfgOutput.textContent = '=== Chomsky Normal Form (CNF) ===\n\n' + formatCFG(toCNF(cfg));
      } catch (e) { cfgOutput.textContent = 'Error: ' + e.message; }
    });

    document.getElementById('btnGNF')?.addEventListener('click', () => {
      try {
        const cfg = parseCFG(cfgInput.value);
        cfgOutput.textContent = '=== Greibach Normal Form (GNF) ===\n\n' + formatCFG(toGNF(cfg));
      } catch (e) { cfgOutput.textContent = 'Error: ' + e.message; }
    });

    document.getElementById('btnCYK')?.addEventListener('click', () => {
      try {
        const cfg = parseCFG(cfgInput.value);
        const cnf = toCNF(cfg);
        const ok = cykCheck(cnf, cykStr.value);
        cykResult.innerHTML = ok
          ? `<span class="badge ok">Accepted</span> "${cykStr.value || 'ε'}" is generated by the CFG.`
          : `<span class="badge no">Rejected</span> "${cykStr.value || 'ε'}" is NOT generated by the CFG.`;
      } catch (e) {
        cykResult.textContent = 'Error: ' + e.message;
      }
    });
  };
})();
