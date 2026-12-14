/* Subset construction and DFA minimization (partition refinement). */
(function (root) {
  const A = root.Auto;

  function nameFor(i) {
    return i < 26 ? String.fromCharCode(65 + i) : 'D' + i;
  }

  function subset(nfa) {
    const key = s => s.join(',');
    const startSet = A.closure(nfa, [nfa.start]);
    const states = [{ id: 0, name: nameFor(0), set: startSet, accept: startSet.includes(nfa.accept) }];
    const index = new Map([[key(startSet), 0]]);
    const delta = [{}];
    for (let i = 0; i < states.length; i++) {
      for (const sym of nfa.alphabet) {
        const T = A.closure(nfa, A.move(nfa, states[i].set, sym));
        if (!T.length) continue;
        const k = key(T);
        if (!index.has(k)) {
          const id = states.length;
          index.set(k, id);
          states.push({ id, name: nameFor(id), set: T, accept: T.includes(nfa.accept) });
          delta.push({});
        }
        delta[i][sym] = index.get(k);
      }
    }
    return { states, start: 0, alphabet: nfa.alphabet, delta };
  }

  function minimize(dfa) {
    const alpha = dfa.alphabet;
    const N = dfa.states.length, DEAD = N;
    const d = (s, a) => (s === DEAD ? DEAD : (dfa.delta[s][a] ?? DEAD));
    const acc = s => s !== DEAD && dfa.states[s].accept;

    let cls = [];
    for (let s = 0; s <= N; s++) cls[s] = acc(s) ? 1 : 0;
    let count = new Set(cls).size;
    for (;;) {
      const sigs = new Map();
      const next = cls.map((c, s) => {
        const sig = c + '|' + alpha.map(a => cls[d(s, a)]).join(',');
        if (!sigs.has(sig)) sigs.set(sig, sigs.size);
        return sigs.get(sig);
      });
      cls = next;
      if (sigs.size === count) break;
      count = sigs.size;
    }

    const deadClass = cls[DEAD];
    const members = new Map();
    for (let s = 0; s < N; s++) {
      if (!members.has(cls[s])) members.set(cls[s], []);
      members.get(cls[s]).push(s);
    }
    const rep = c => members.get(c)[0];

    // Breadth-first renumbering, dropping the dead class.
    const order = new Map([[cls[0], 0]]);
    const q = [cls[0]];
    while (q.length) {
      const c = q.shift();
      for (const a of alpha) {
        const t = cls[d(rep(c), a)];
        if (t === deadClass || order.has(t)) continue;
        order.set(t, order.size);
        q.push(t);
      }
    }
    const states = [], delta = [];
    for (const [c, id] of order) {
      const mem = members.get(c);
      states[id] = {
        id, name: nameFor(id), set: null,
        members: mem.map(m => dfa.states[m].name),
        accept: dfa.states[mem[0]].accept
      };
      delta[id] = {};
    }
    for (const [c, id] of order) {
      for (const a of alpha) {
        const t = cls[d(rep(c), a)];
        if (t !== deadClass) delta[id][a] = order.get(t);
      }
    }
    return { states, start: 0, alphabet: alpha, delta };
  }

  A.subset = subset;
  A.minimize = minimize;
})(typeof window !== 'undefined' ? window : globalThis);
