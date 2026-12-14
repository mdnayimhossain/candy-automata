/* Regex parsing: tokenizer, explicit concatenation, shunting-yard to postfix. */
(function (root) {
  const OPS = new Set(['|', '*', '+', '?', '(', ')']);

  function tokenize(src) {
    const t = [];
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (c === ' ') continue;
      if (c === '\\') {
        if (i + 1 >= src.length) throw new Error('The pattern ends with a lone backslash.');
        t.push({ type: 'lit', v: src[++i] });
      } else if (c === 'ε') {
        t.push({ type: 'lit', v: null });
      } else if (OPS.has(c)) {
        t.push({ type: c });
      } else {
        t.push({ type: 'lit', v: c });
      }
    }
    if (!t.length) throw new Error('Enter a regular expression first.');
    return t;
  }

  function withConcat(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const a = tokens[i];
      out.push(a);
      const b = tokens[i + 1];
      if (!b) continue;
      const left = a.type === 'lit' || a.type === ')' || a.type === '*' || a.type === '+' || a.type === '?';
      const right = b.type === 'lit' || b.type === '(';
      if (left && right) out.push({ type: '.' });
    }
    return out;
  }

  function toPostfix(tokens) {
    const out = [], st = [];
    const prec = { '|': 1, '.': 2 };
    for (const t of withConcat(tokens)) {
      if (t.type === 'lit' || t.type === '*' || t.type === '+' || t.type === '?') {
        out.push(t);
      } else if (t.type === '(') {
        st.push(t);
      } else if (t.type === ')') {
        while (st.length && st[st.length - 1].type !== '(') out.push(st.pop());
        if (!st.length) throw new Error('There is a ")" with no matching "(".');
        st.pop();
      } else {
        while (st.length && st[st.length - 1].type !== '(' && prec[st[st.length - 1].type] >= prec[t.type]) out.push(st.pop());
        st.push(t);
      }
    }
    while (st.length) {
      const x = st.pop();
      if (x.type === '(') throw new Error('There is a "(" with no matching ")".');
      out.push(x);
    }
    return out;
  }

  function postfixToString(post) {
    return post.map(t => (t.type === 'lit' ? (t.v === null ? 'ε' : t.v) : t.type === '.' ? '·' : t.type)).join(' ');
  }

  root.Auto = root.Auto || {};
  Object.assign(root.Auto, { tokenize, toPostfix, postfixToString });
})(typeof window !== 'undefined' ? window : globalThis);
