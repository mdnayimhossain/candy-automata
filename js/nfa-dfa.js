// Interactive NFA <-> DFA Converter and DFA -> Regex (State Elimination)
(function () {
  const presets = {
    nfa_ends_ab: {
      states: 'q0, q1, q2',
      alphabet: 'a, b',
      start: 'q0',
      accept: 'q2',
      transitions: 'q0, a -> q0, q1\nq0, b -> q0\nq1, b -> q2'
    },
    nfa_epsilon: {
      states: 'q0, q1, q2',
      alphabet: 'a, b',
      start: 'q0',
      accept: 'q2',
      transitions: 'q0, ε -> q1\nq0, a -> q0\nq1, b -> q1, q2\nq2, a -> q2'
    },
    dfa_even_a: {
      states: 'q0, q1',
      alphabet: 'a, b',
      start: 'q0',
      accept: 'q0',
      transitions: 'q0, a -> q1\nq0, b -> q0\nq1, a -> q0\nq1, b -> q1'
    }
  };

  function parseAutomaton(statesStr, alphaStr, startStr, acceptStr, transStr) {
    const states = statesStr.split(',').map(s => s.trim()).filter(Boolean);
    const alphabet = alphaStr.split(',').map(s => s.trim()).filter(Boolean);
    const start = startStr.trim();
    const accept = new Set(acceptStr.split(',').map(s => s.trim()).filter(Boolean));
    const delta = {};
    for (const st of states) delta[st] = {};

    const lines = transStr.split('\n').map(l => l.trim()).filter(Boolean);
    for (const line of lines) {
      const m = line.match(/^([^,]+),\s*([^->]+?)\s*->\s*(.+)$/);
      if (!m) throw new Error(`Invalid transition: "${line}". Use: state, symbol -> target1, target2`);
      const from = m[1].trim();
      let sym = m[2].trim();
      if (sym === 'eps' || sym === 'epsilon' || sym === '') sym = 'ε';
      const targets = m[3].split(',').map(t => t.trim()).filter(Boolean);
      if (!delta[from]) delta[from] = {};
      if (!delta[from][sym]) delta[from][sym] = [];
      for (const t of targets) {
        if (!delta[from][sym].includes(t)) delta[from][sym].push(t);
      }
    }
    return { states, alphabet, start, accept, delta };
  }

  function epsClosure(nfa, stateSet) {
    const closure = new Set(stateSet);
    const stack = [...stateSet];
    while (stack.length) {
      const s = stack.pop();
      const epsTargets = (nfa.delta[s] && nfa.delta[s]['ε']) || [];
      for (const t of epsTargets) {
        if (!closure.has(t)) {
          closure.add(t);
          stack.push(t);
        }
      }
    }
    return [...closure].sort();
  }

  function nfaToDfa(nfa) {
    const startSet = epsClosure(nfa, [nfa.start]);
    const key = s => '{' + s.join(',') + '}';
    const queue = [startSet];
    const visited = new Map();
    const dfaStates = [];
    const dfaAccept = new Set();
    const dfaDelta = {};
    let idx = 0;

    visited.set(key(startSet), 'D0');
    dfaStates.push({ name: 'D0', subset: startSet });
    if (startSet.some(s => nfa.accept.has(s))) dfaAccept.add('D0');

    while (queue.length) {
      const curr = queue.shift();
      const currName = visited.get(key(curr));
      dfaDelta[currName] = {};

      for (const sym of nfa.alphabet) {
        const moveSet = new Set();
        for (const s of curr) {
          const targets = (nfa.delta[s] && nfa.delta[s][sym]) || [];
          for (const t of targets) moveSet.add(t);
        }
        const nextSet = epsClosure(nfa, [...moveSet]);
        const nextKey = key(nextSet);
        if (!visited.has(nextKey)) {
          idx++;
          const newName = 'D' + idx;
          visited.set(nextKey, newName);
          dfaStates.push({ name: newName, subset: nextSet });
          if (nextSet.some(s => nfa.accept.has(s))) dfaAccept.add(newName);
          queue.push(nextSet);
        }
        dfaDelta[currName][sym] = visited.get(nextKey);
      }
    }
    return { states: dfaStates, alphabet: nfa.alphabet, start: 'D0', accept: dfaAccept, delta: dfaDelta };
  }

  function dfaToNfa(dfa) {
    let out = 'DFA → NFA (every DFA is an NFA with singleton transition sets and no ε-moves):\n\n';
    out += `States Q = {${dfa.states.join(', ')}}\n`;
    out += `Alphabet Σ = {${dfa.alphabet.join(', ')}}\n`;
    out += `Start q0 = ${dfa.start}\n`;
    out += `Accept F = {${[...dfa.accept].join(', ')}}\n\nTransitions δ'(q, a):\n`;
    for (const s of dfa.states) {
      for (const a of dfa.alphabet) {
        const targets = (dfa.delta[s] && dfa.delta[s][a]) || [];
        out += `  δ'(${s}, ${a}) = {${targets.join(', ') || '∅'}}\n`;
      }
    }
    return out;
  }

  function dfaToRegex(dfa) {
    // State elimination: add new start S and new accept F
    const nodes = ['__S__', ...dfa.states, '__F__'];
    const R = {};
    for (const u of nodes) {
      R[u] = {};
      for (const v of nodes) R[u][v] = null;
    }
    R['__S__'][dfa.start] = 'ε';
    for (const acc of dfa.accept) R[acc]['__F__'] = 'ε';

    for (const u of dfa.states) {
      for (const a of dfa.alphabet) {
        const targets = (dfa.delta[u] && dfa.delta[u][a]) || [];
        for (const v of targets) {
          R[u][v] = R[u][v] ? `${R[u][v]}|${a}` : a;
        }
      }
    }

    const wrap = r => (r && r.includes('|') && !(r.startsWith('(') && r.endsWith(')'))) ? `(${r})` : r;
    const concat = (a, b) => {
      if (!a || !b) return null;
      if (a === 'ε') return b;
      if (b === 'ε') return a;
      return `${wrap(a)}${wrap(b)}`;
    };
    const union = (a, b) => {
      if (!a) return b;
      if (!b) return a;
      if (a === b) return a;
      return `${a}|${b}`;
    };

    const steps = [];
    for (const k of dfa.states) {
      const loop = R[k][k] ? (R[k][k].length === 1 ? `${R[k][k]}*` : `(${R[k][k]})*`) : '';
      for (const i of nodes) {
        if (i === k || !R[i][k]) continue;
        for (const j of nodes) {
          if (j === k || !R[k][j]) continue;
          const via = loop ? concat(concat(R[i][k], loop), R[k][j]) : concat(R[i][k], R[k][j]);
          R[i][j] = union(R[i][j], via);
        }
      }
      for (const i of nodes) R[i][k] = null;
      for (const j of nodes) R[k][j] = null;
      steps.push(`Eliminated state ${k}`);
    }

    const finalRegex = R['__S__']['__F__'] || '∅';
    return { regex: finalRegex, steps };
  }

  window.initNfaDfaModule = function () {
    const presetSel = document.getElementById('ndPreset');
    const statesIn = document.getElementById('ndStates');
    const alphaIn = document.getElementById('ndAlpha');
    const startIn = document.getElementById('ndStart');
    const acceptIn = document.getElementById('ndAccept');
    const transIn = document.getElementById('ndTrans');
    const outBox = document.getElementById('ndOutput');

    function loadPreset(key) {
      const p = presets[key];
      if (!p) return;
      statesIn.value = p.states;
      alphaIn.value = p.alphabet;
      startIn.value = p.start;
      acceptIn.value = p.accept;
      transIn.value = p.transitions;
    }

    if (presetSel) {
      presetSel.addEventListener('change', () => loadPreset(presetSel.value));
      loadPreset('nfa_ends_ab');
    }

    document.getElementById('btnNfaToDfa')?.addEventListener('click', () => {
      try {
        const nfa = parseAutomaton(statesIn.value, alphaIn.value, startIn.value, acceptIn.value, transIn.value);
        const dfa = nfaToDfa(nfa);
        let txt = '=== NFA → DFA (Subset Construction) ===\n\n';
        txt += 'State Mapping:\n';
        for (const s of dfa.states) {
          const mark = (s.name === dfa.start ? ' (start)' : '') + (dfa.accept.has(s.name) ? ' [accept]' : '');
          txt += `  ${s.name} = {${s.subset.join(', ') || '∅'}}${mark}\n`;
        }
        txt += '\nDFA Transition Table:\n';
        txt += `  State\t| ${dfa.alphabet.join('\t| ')}\n`;
        txt += '  ' + '-'.repeat(12 + dfa.alphabet.length * 10) + '\n';
        for (const s of dfa.states) {
          const row = dfa.alphabet.map(a => dfa.delta[s.name][a]).join('\t| ');
          txt += `  ${s.name}\t| ${row}\n`;
        }
        outBox.textContent = txt;
      } catch (e) {
        outBox.textContent = 'Error: ' + e.message;
      }
    });

    document.getElementById('btnDfaToNfa')?.addEventListener('click', () => {
      try {
        const dfa = parseAutomaton(statesIn.value, alphaIn.value, startIn.value, acceptIn.value, transIn.value);
        outBox.textContent = dfaToNfa(dfa);
      } catch (e) {
        outBox.textContent = 'Error: ' + e.message;
      }
    });

    document.getElementById('btnDfaToRegex')?.addEventListener('click', () => {
      try {
        const dfa = parseAutomaton(statesIn.value, alphaIn.value, startIn.value, acceptIn.value, transIn.value);
        const res = dfaToRegex(dfa);
        outBox.textContent = `=== DFA → Regular Expression (State Elimination) ===\n\nSteps:\n- ${res.steps.join('\n- ')}\n\nResulting Regex:\n  ${res.regex}`;
      } catch (e) {
        outBox.textContent = 'Error: ' + e.message;
      }
    });
  };
})();
