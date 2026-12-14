/* Page logic: build the automata, draw them, and run the step-by-step test. */
(function () {
  const A = window.Auto;
  const $ = id => document.getElementById(id);
  const EXAMPLES = ['(a|b)*abb', 'a(b|c)*d', '(0|1)*101', 'ab*|c+', '(a|b)*a(a|b)', '(ab|a)(bc|c)?'];

  let nfa = null, dfa = null, mdfa = null;
  let sim = null, stepIdx = 0, timer = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const setText = ids => (ids.length ? '{' + ids.join(', ') + '}' : '∅');
  const qset = ids => setText(ids.map(i => 'q' + i));

  /* ---------- graph models ---------- */
  function nfaGraph() {
    return {
      start: nfa.start,
      states: Array.from({ length: nfa.count }, (_, i) => ({ id: i, label: 'q' + i, accept: i === nfa.accept })),
      edges: nfa.trans.map(t => ({ from: t.from, to: t.to, label: t.sym === null ? 'ε' : t.sym }))
    };
  }
  function dfaGraph(d, withTitle) {
    const edges = [];
    d.delta.forEach((row, from) => {
      for (const sym in row) edges.push({ from, to: row[sym], label: sym });
    });
    return {
      start: d.start,
      states: d.states.map(s => ({
        id: s.id, label: s.name, accept: s.accept,
        title: withTitle ? (s.set ? 'NFA states ' + qset(s.set) : 'DFA states ' + s.members.join(', ')) : undefined
      })),
      edges
    };
  }

  /* ---------- tables ---------- */
  const mark = (isStart, isAcc) => (isStart ? '→' : '') + (isAcc ? '*' : '');

  function nfaTable() {
    const syms = [...nfa.alphabet, 'ε'];
    let h = '<table><thead><tr><th class="left">State</th>' + syms.map(s => `<th>${esc(s)}</th>`).join('') + '</tr></thead><tbody>';
    for (let i = 0; i < nfa.count; i++) {
      h += `<tr><td class="left">${mark(i === nfa.start, i === nfa.accept)} q${i}</td>`;
      for (const s of syms) {
        const sym = s === 'ε' ? null : s;
        const to = nfa.out[i].filter(t => t.sym === sym).map(t => t.to);
        h += `<td>${to.length ? qset(to) : '—'}</td>`;
      }
      h += '</tr>';
    }
    return h + '</tbody><caption>→ start state, * accepting state, ε empty move</caption></table>';
  }

  function dfaTable(d, showSet) {
    let h = '<table><thead><tr><th class="left">State</th>' + (showSet ? '<th>NFA states</th>' : '<th>Merged DFA states</th>') +
      d.alphabet.map(s => `<th>${esc(s)}</th>`).join('') + '</tr></thead><tbody>';
    d.states.forEach(s => {
      h += `<tr><td class="left">${mark(s.id === d.start, s.accept)} ${s.name}</td><td>${showSet ? qset(s.set) : '{' + s.members.join(', ') + '}'}</td>`;
      for (const a of d.alphabet) {
        const t = d.delta[s.id][a];
        h += `<td>${t === undefined ? '—' : d.states[t].name}</td>`;
      }
      h += '</tr>';
    });
    return h + '</tbody><caption>→ start state, * accepting state, — means no move (the string is rejected)</caption></table>';
  }

  /* ---------- build ---------- */
  function build() {
    stop();
    const err = $('error');
    try {
      const src = $('regex').value;
      const tokens = A.tokenize(src);
      const post = A.toPostfix(tokens);
      nfa = A.thompson(post);
      dfa = A.subset(nfa);
      mdfa = A.minimize(dfa);
      err.hidden = true;

      $('out').hidden = false; // must be visible so the SVG can be measured
      $('postfix').textContent = A.postfixToString(post);
      $('nfaInfo').textContent = `${nfa.count} states and ${nfa.trans.length} moves, with one start state and one accepting state. Alphabet: ${nfa.alphabet.length ? nfa.alphabet.join(', ') : 'none'}.`;
      $('dfaInfo').textContent = `${dfa.states.length} states. Each DFA state stands for a set of NFA states reachable on the same input. A dead state is left out, so a missing arrow means rejection.`;
      $('minInfo').textContent = mdfa.states.length === dfa.states.length
        ? `${mdfa.states.length} states. This DFA is already minimal.`
        : `${mdfa.states.length} states, down from ${dfa.states.length}. Equivalent states were merged.`;

      A.Graph.render($('nfaSvg'), nfaGraph());
      A.Graph.render($('dfaSvg'), dfaGraph(dfa, true));
      A.Graph.render($('minSvg'), dfaGraph(mdfa, false));
      $('nfaTable').innerHTML = nfaTable();
      $('dfaTable').innerHTML = dfaTable(dfa, true);
      $('minTable').innerHTML = dfaTable(mdfa, false);
      startTest();
    } catch (e) {
      err.textContent = e.message;
      err.hidden = false;
      $('out').hidden = true;
    }
  }

  /* ---------- simulation ---------- */
  function simulate(str) {
    const chars = [...str];
    const r = { chars, n: [], d: [], m: [] };
    let n = A.closure(nfa, [nfa.start]), d = dfa.start, m = mdfa.start;
    r.n.push(n); r.d.push(d); r.m.push(m);
    for (const ch of chars) {
      n = A.closure(nfa, A.move(nfa, n, ch));
      d = d === null ? null : (dfa.delta[d][ch] ?? null);
      m = m === null ? null : (mdfa.delta[m][ch] ?? null);
      r.n.push(n); r.d.push(d); r.m.push(m);
    }
    return r;
  }

  function startTest() {
    stop();
    sim = simulate($('testStr').value);
    stepIdx = 0;
    drawStep();
  }

  function drawStep() {
    if (!sim) return;
    const last = sim.chars.length;
    // tape
    $('tape').innerHTML = last === 0 ? '(empty string)' :
      sim.chars.map((c, i) => `<span class="${i < stepIdx ? 'done' : i === stepIdx ? 'next' : ''}">${esc(c)}</span>`).join('');
    // graph highlight
    A.Graph.highlight($('nfaSvg'), sim.n[stepIdx]);
    A.Graph.highlight($('dfaSvg'), sim.d[stepIdx] === null ? [] : [sim.d[stepIdx]]);
    A.Graph.highlight($('minSvg'), sim.m[stepIdx] === null ? [] : [sim.m[stepIdx]]);
    // step table
    let h = '<table><thead><tr><th>Step</th><th>Symbol read</th><th>NFA states</th><th>DFA state</th><th>Minimal DFA state</th></tr></thead><tbody>';
    for (let i = 0; i <= last; i++) {
      const cls = i === stepIdx ? 'current' : i > stepIdx ? 'later' : '';
      h += `<tr class="${cls}"><td>${i}</td><td>${i === 0 ? 'start' : esc(sim.chars[i - 1])}</td><td>${qset(sim.n[i])}</td>` +
        `<td>${sim.d[i] === null ? '∅ (dead)' : dfa.states[sim.d[i]].name}</td><td>${sim.m[i] === null ? '∅ (dead)' : mdfa.states[sim.m[i]].name}</td></tr>`;
    }
    $('stepTable').innerHTML = h + '</tbody></table>';
    // verdict
    const v = $('verdict');
    v.className = 'verdict';
    if (stepIdx === last) {
      const acc = sim.n[last].includes(nfa.accept);
      v.textContent = acc ? 'Accepted: the string is in the language.' : 'Rejected: the string is not in the language.';
      v.classList.add(acc ? 'ok' : 'no');
    } else {
      v.textContent = `Read ${stepIdx} of ${last} symbols.`;
    }
    $('backBtn').disabled = stepIdx === 0;
    $('resetBtn').disabled = stepIdx === 0;
    $('nextBtn').disabled = stepIdx === last;
    $('runBtn').disabled = stepIdx === last;
  }

  function next() { if (sim && stepIdx < sim.chars.length) { stepIdx++; drawStep(); } }
  function back() { stop(); if (stepIdx > 0) { stepIdx--; drawStep(); } }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function run() {
    stop();
    if (!sim || stepIdx >= sim.chars.length) return;
    timer = setInterval(() => {
      next();
      if (stepIdx >= sim.chars.length) stop();
    }, 700);
  }

  /* ---------- wiring ---------- */
  EXAMPLES.forEach(ex => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = ex;
    b.addEventListener('click', () => { $('regex').value = ex; build(); });
    $('examples').appendChild(b);
  });
  $('buildBtn').addEventListener('click', build);
  $('regex').addEventListener('keydown', e => { if (e.key === 'Enter') build(); });
  $('testBtn').addEventListener('click', () => nfa && startTest());
  $('testStr').addEventListener('keydown', e => { if (e.key === 'Enter' && nfa) startTest(); });
  $('nextBtn').addEventListener('click', () => { stop(); next(); });
  $('backBtn').addEventListener('click', back);
  $('resetBtn').addEventListener('click', () => { stop(); stepIdx = 0; drawStep(); });
  $('runBtn').addEventListener('click', run);

  build();
})();
