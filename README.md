# Regex to Automata

A browser tool that turns a regular expression into automata and lets you test strings one symbol at a time.

- Regex to postfix (shunting-yard, explicit concatenation)
- NFA by Thompson's construction
- DFA by subset construction (each DFA state shows the NFA states it stands for)
- Minimal DFA by partition refinement
- Step-by-step string tester, with active states shaded in all three graphs
- Transition tables written in the usual notebook layout (→ start, * accepting)

Everything runs in the browser. There is no backend, no API and no build step, so hosting is free.

## Run it

Open `index.html` in a browser. Or serve the folder:

```
npx serve .
```

## Deploy for free

Drag the folder onto Netlify Drop, or push it to GitHub and enable GitHub Pages, Vercel or Cloudflare Pages. No build command is needed and the output folder is the project root.

## Syntax

| Symbol | Meaning |
| --- | --- |
| `a` | the symbol a (any character that is not an operator) |
| `x\|y` | union |
| `x*` `x+` `x?` | zero or more, one or more, zero or one |
| `( )` | grouping |
| `\*` | an operator written as a plain symbol |
| `ε` | the empty string |

## Tests

```
npm test
```

The test compares the NFA, the DFA and the minimal DFA against JavaScript's own `RegExp` on every string up to length 7 for ten patterns.

## Structure

```
index.html        page
css/style.css     styles (Times New Roman throughout)
js/regex.js       tokenizer and postfix conversion
js/nfa.js         Thompson's construction, closure, move
js/dfa.js         subset construction and minimization
js/graph.js       SVG graph drawing
js/app.js         page logic and step-by-step tester
tests/test.js     correctness test
```

## Owner

MD. Nayim Hossain
Phone: 01642-470613
E-mail: md.nayimhossain.me.bd@gmail.com

Released under the MIT License.
