/* Checks that NFA, DFA and minimal DFA all agree with JavaScript's own RegExp. */
require('../js/regex.js'); require('../js/nfa.js'); require('../js/dfa.js');
const A = globalThis.Auto;

const cases = [
  ['(a|b)*abb', '(a|b)*abb', 'ab'],
  ['a(b|c)*d', 'a(b|c)*d', 'abcd'],
  ['(0|1)*101', '(0|1)*101', '01'],
  ['ab*|c+', 'ab*|c+', 'abc'],
  ['(a|b)*a(a|b)', '(a|b)*a(a|b)', 'ab'],
  ['a?b+', 'a?b+', 'ab'],
  ['(ab|a)(bc|c)?', '(ab|a)(bc|c)?', 'abc'],
  ['a*', 'a*', 'ab'],
  ['(a*b*)*', '(a*b*)*', 'ab'],
  ['ε|a', '|a', 'a']
];

const runNFA = (n, s) => {
  let cur = A.closure(n, [n.start]);
  for (const ch of s) cur = A.closure(n, A.move(n, cur, ch));
  return cur.includes(n.accept);
};
const runDFA = (d, s) => {
  let c = d.start;
  for (const ch of s) { c = d.delta[c][ch]; if (c === undefined) return false; }
  return d.states[c].accept;
};
function strings(alpha, maxLen) {
  let out = [''], layer = [''];
  for (let i = 0; i < maxLen; i++) {
    layer = layer.flatMap(p => [...alpha].map(c => p + c));
    out = out.concat(layer);
  }
  return out;
}

let failed = 0, checked = 0;
for (const [src, js, alpha] of cases) {
  const nfa = A.thompson(A.toPostfix(A.tokenize(src)));
  const dfa = A.subset(nfa);
  const min = A.minimize(dfa);
  const re = new RegExp('^(?:' + js + ')$');
  for (const s of strings(alpha, 7)) {
    const want = re.test(s);
    const got = [runNFA(nfa, s), runDFA(dfa, s), runDFA(min, s)];
    checked++;
    if (got.some(g => g !== want)) { failed++; console.log('MISMATCH', src, JSON.stringify(s), want, got); }
  }
  console.log(`${src.padEnd(14)} NFA ${nfa.count} states, DFA ${dfa.states.length}, minimal DFA ${min.states.length}`);
}
for (const bad of ['(a', 'a)', '*a', 'a||b', '()', '']) {
  try { A.thompson(A.toPostfix(A.tokenize(bad))); failed++; console.log('Should have failed:', bad); } catch (e) { /* expected */ }
}
console.log(`${checked} strings checked, ${failed} failures`);
process.exit(failed ? 1 : 0);
