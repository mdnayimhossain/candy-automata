// Pushdown Automaton (PDA) & Turing Machine (TM) Simulators
(function () {
  const pdaPresets = {
    anbn: {
      desc: 'L = { a^n b^n | n >= 1 }',
      input: 'aaabbb',
      rules: [
        'q0, a, Z -> q0, AZ',
        'q0, a, A -> q0, AA',
        'q0, b, A -> q1, ε',
        'q1, b, A -> q1, ε',
        'q1, ε, Z -> qf, Z'
      ].join('\n'),
      start: 'q0',
      accept: 'qf'
    },
    parens: {
      desc: 'Balanced parentheses ()',
      input: '(())()',
      rules: [
        'q0, (, Z -> q0, (Z',
        'q0, (, ( -> q0, ((',
        'q0, ), ( -> q0, ε',
        'q0, ε, Z -> qf, Z'
      ].join('\n'),
      start: 'q0',
      accept: 'qf'
    }
  };

  function runPDA(rulesText, startState, acceptState, inputStr) {
    const rules = rulesText.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
      const m = line.match(/^([^,]+),\s*([^,]+),\s*([^->]+?)\s*->\s*([^,]+),\s*(.+)$/);
      if (!m) throw new Error(`Invalid PDA rule: "${line}"`);
      return {
        from: m[1].trim(),
        read: m[2].trim(),
        pop: m[3].trim(),
        to: m[4].trim(),
        push: m[5].trim()
      };
    });

    // BFS over configurations (state, idx, stack)
    const queue = [{ state: startState, idx: 0, stack: ['Z'], trace: [`Start: (${startState}, "${inputStr}", Z)`] }];
    const visited = new Set();
    let steps = 0;

    while (queue.length && steps < 500) {
      steps++;
      const curr = queue.shift();
      if (curr.state === acceptState && curr.idx === inputStr.length) {
        return { accepted: true, trace: curr.trace };
      }
      const key = `${curr.state}|${curr.idx}|${curr.stack.join('')}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const top = curr.stack[curr.stack.length - 1] || '';
      const ch = curr.idx < inputStr.length ? inputStr[curr.idx] : null;

      for (const r of rules) {
        if (r.from !== curr.state) continue;
        const isEpsRead = r.read === 'ε' || r.read === 'eps';
        if (!isEpsRead && r.read !== ch) continue;
        if (r.pop !== 'ε' && r.pop !== top) continue;

        const nextStack = [...curr.stack];
        if (r.pop !== 'ε') nextStack.pop();
        if (r.push !== 'ε' && r.push !== 'eps') {
          for (let i = r.push.length - 1; i >= 0; i--) nextStack.push(r.push[i]);
        }
        const nextIdx = isEpsRead ? curr.idx : curr.idx + 1;
        const rem = inputStr.slice(nextIdx) || 'ε';
        const stStr = [...nextStack].reverse().join('') || 'ε';
        queue.push({
          state: r.to,
          idx: nextIdx,
          stack: nextStack,
          trace: [...curr.trace, `δ(${r.from}, ${r.read}, ${r.pop}) → (${r.to}, "${rem}", ${stStr})`]
        });
      }
    }
    return { accepted: false, trace: ['No accepting path found within 500 steps.'] };
  }

  const tmPresets = {
    binary_inc: {
      desc: 'Binary Incrementer (adds 1 to binary number)',
      tape: '1011',
      start: 'q0',
      accept: 'qh',
      rules: [
        'q0, 0 -> q0, 0, R',
        'q0, 1 -> q0, 1, R',
        'q0, _ -> q1, _, L',
        'q1, 1 -> q1, 0, L',
        'q1, 0 -> qh, 1, R',
        'q1, _ -> qh, 1, R'
      ].join('\n')
    },
    anbn_tm: {
      desc: 'Decider for L = { 0^n 1^n | n >= 1 }',
      tape: '0011',
      start: 'q0',
      accept: 'qh',
      rules: [
        'q0, 0 -> q1, X, R',
        'q0, Y -> q3, Y, R',
        'q1, 0 -> q1, 0, R',
        'q1, Y -> q1, Y, R',
        'q1, 1 -> q2, Y, L',
        'q2, 0 -> q2, 0, L',
        'q2, Y -> q2, Y, L',
        'q2, X -> q0, X, R',
        'q3, Y -> q3, Y, R',
        'q3, _ -> qh, _, R'
      ].join('\n')
    }
  };

  function runTM(rulesText, startState, acceptState, tapeStr) {
    const rules = {};
    for (const line of rulesText.split('\n').map(l => l.trim()).filter(Boolean)) {
      const m = line.match(/^([^,]+),\s*([^->]+?)\s*->\s*([^,]+),\s*([^,]+),\s*([LRlr])$/);
      if (!m) throw new Error(`Invalid TM rule: "${line}". Use: q, read -> nextQ, write, L|R`);
      rules[`${m[1].trim()}|${m[2].trim()}`] = {
        next: m[3].trim(),
        write: m[4].trim(),
        dir: m[5].trim().toUpperCase()
      };
    }

    const tape = tapeStr ? tapeStr.split('') : ['_'];
    let head = 0;
    let state = startState;
    const history = [];

    for (let step = 0; step < 300; step++) {
      if (head < 0) { tape.unshift('_'); head = 0; }
      if (head >= tape.length) tape.push('_');
      const sym = tape[head];
      history.push({ step, state, head, tape: [...tape] });
      if (state === acceptState) return { accepted: true, tape, head, history };
      const rule = rules[`${state}|${sym}`];
      if (!rule) return { accepted: false, tape, head, history };
      tape[head] = rule.write;
      state = rule.next;
      head += rule.dir === 'R' ? 1 : -1;
    }
    return { accepted: false, tape, head, history };
  }

  window.initPdaTmModule = function () {
    // PDA
    const pdaSel = document.getElementById('pdaPreset');
    const pdaRules = document.getElementById('pdaRules');
    const pdaInput = document.getElementById('pdaInput');
    const pdaOut = document.getElementById('pdaOutput');

    function loadPda(k) {
      const p = pdaPresets[k];
      if (!p) return;
      pdaRules.value = p.rules;
      pdaInput.value = p.input;
    }
    if (pdaSel) {
      pdaSel.addEventListener('change', () => loadPda(pdaSel.value));
      loadPda('anbn');
    }

    document.getElementById('btnRunPda')?.addEventListener('click', () => {
      try {
        const p = pdaPresets[pdaSel.value] || pdaPresets.anbn;
        const res = runPDA(pdaRules.value, p.start, p.accept, pdaInput.value.trim());
        pdaOut.innerHTML = (res.accepted
          ? `<span class="badge ok">Accepted</span>\n\n`
          : `<span class="badge no">Rejected</span>\n\n`) + res.trace.join('\n');
      } catch (e) { pdaOut.textContent = 'Error: ' + e.message; }
    });

    // TM
    const tmSel = document.getElementById('tmPreset');
    const tmRules = document.getElementById('tmRules');
    const tmInput = document.getElementById('tmInput');
    const tmTapeStrip = document.getElementById('tmTapeStrip');
    const tmOut = document.getElementById('tmOutput');

    function loadTm(k) {
      const p = tmPresets[k];
      if (!p) return;
      tmRules.value = p.rules;
      tmInput.value = p.tape;
    }
    if (tmSel) {
      tmSel.addEventListener('change', () => loadTm(tmSel.value));
      loadTm('binary_inc');
    }

    document.getElementById('btnRunTm')?.addEventListener('click', () => {
      try {
        const p = tmPresets[tmSel.value] || tmPresets.binary_inc;
        const res = runTM(tmRules.value, p.start, p.accept, tmInput.value.trim());
        tmTapeStrip.innerHTML = res.tape.map((c, idx) =>
          `<span class="tape-cell ${idx === res.head ? 'head' : ''}">${c}</span>`
        ).join('');
        tmOut.innerHTML = (res.accepted
          ? `<span class="badge ok">Halted & Accepted</span> in ${res.history.length - 1} steps\n\n`
          : `<span class="badge no">Halted / Rejected</span> after ${res.history.length - 1} steps\n\n`)
          + res.history.slice(-12).map(h => `Step ${h.step}: [${h.state}] ${h.tape.join('')}`).join('\n');
      } catch (e) { tmOut.textContent = 'Error: ' + e.message; }
    });
  };
})();
