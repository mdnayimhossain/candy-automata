/* Thompson's construction, epsilon closure and move. */
(function (root) {
  function thompson(post) {
    let n = 0;
    const trans = [];
    const ns = () => n++;
    const add = (from, to, sym) => trans.push({ from, to, sym });
    const st = [];
    const pop = () => {
      if (!st.length) throw new Error('An operator has nothing to work on. Check the pattern near |, *, + or ?.');
      return st.pop();
    };

    for (const t of post) {
      if (t.type === 'lit') {
        const s = ns(), a = ns();
        add(s, a, t.v);
        st.push({ s, a });
      } else if (t.type === '.') {
        const f2 = pop(), f1 = pop();
        add(f1.a, f2.s, null);
        st.push({ s: f1.s, a: f2.a });
      } else if (t.type === '|') {
        const f2 = pop(), f1 = pop();
        const s = ns(), a = ns();
        add(s, f1.s, null); add(s, f2.s, null);
        add(f1.a, a, null); add(f2.a, a, null);
        st.push({ s, a });
      } else if (t.type === '*') {
        const f = pop(), s = ns(), a = ns();
        add(s, f.s, null); add(s, a, null);
        add(f.a, f.s, null); add(f.a, a, null);
        st.push({ s, a });
      } else if (t.type === '+') {
        const f = pop(), s = ns(), a = ns();
        add(s, f.s, null);
        add(f.a, f.s, null); add(f.a, a, null);
        st.push({ s, a });
      } else if (t.type === '?') {
        const f = pop(), s = ns(), a = ns();
        add(s, f.s, null); add(s, a, null);
        add(f.a, a, null);
        st.push({ s, a });
      }
    }
    if (st.length !== 1) throw new Error('The pattern is not well formed. Check for a missing operator or an empty group.');
    const frag = st[0];

    // Renumber states in breadth-first order from the start state.
    const adj = Array.from({ length: n }, () => []);
    trans.forEach(t => adj[t.from].push(t.to));
    const map = new Map([[frag.s, 0]]);
    const q = [frag.s];
    while (q.length) {
      const u = q.shift();
      for (const v of adj[u]) if (!map.has(v)) { map.set(v, map.size); q.push(v); }
    }
    const tr = trans.map(t => ({ from: map.get(t.from), to: map.get(t.to), sym: t.sym }));
    const count = map.size;
    const out = Array.from({ length: count }, () => []);
    tr.forEach(t => out[t.from].push(t));
    const alphabet = [...new Set(tr.filter(t => t.sym !== null).map(t => t.sym))].sort();
    return { count, start: 0, accept: map.get(frag.a), trans: tr, out, alphabet };
  }

  function closure(nfa, ids) {
    const seen = new Set(ids);
    const st = [...ids];
    while (st.length) {
      const u = st.pop();
      for (const t of nfa.out[u]) if (t.sym === null && !seen.has(t.to)) { seen.add(t.to); st.push(t.to); }
    }
    return [...seen].sort((a, b) => a - b);
  }

  function move(nfa, ids, sym) {
    const r = new Set();
    for (const u of ids) for (const t of nfa.out[u]) if (t.sym === sym) r.add(t.to);
    return [...r];
  }

  root.Auto = root.Auto || {};
  Object.assign(root.Auto, { thompson, closure, move });
})(typeof window !== 'undefined' ? window : globalThis);
