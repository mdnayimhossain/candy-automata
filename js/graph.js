/* Small SVG graph renderer for automata. No libraries needed. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const R = 20;

  function el(name, attrs, parent, text) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function render(svg, g) {
    svg.innerHTML = '';
    const markerId = (svg.id || 'g') + '-arrow';
    const defs = el('defs', {}, svg);
    const mk = el('marker', { id: markerId, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '8', markerHeight: '8', orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', class: 'arrowhead' }, mk);

    // Layers by breadth-first distance from the start state.
    const adj = {};
    g.states.forEach(s => (adj[s.id] = []));
    g.edges.forEach(e => adj[e.from].push(e.to));
    const layer = { [g.start]: 0 };
    const q = [g.start];
    while (q.length) {
      const u = q.shift();
      for (const v of adj[u]) if (layer[v] === undefined) { layer[v] = layer[u] + 1; q.push(v); }
    }
    g.states.forEach(s => { if (layer[s.id] === undefined) layer[s.id] = 0; });
    const cols = {};
    g.states.forEach(s => (cols[layer[s.id]] = cols[layer[s.id]] || []).push(s.id));
    const GX = 120, GY = 112, PX = 70, PY = 80;
    const maxRows = Math.max(...Object.values(cols).map(c => c.length));
    const pos = {};
    for (const L in cols) {
      const c = cols[L];
      const off = ((maxRows - c.length) * GY) / 2;
      c.forEach((id, i) => (pos[id] = { x: PX + L * GX, y: PY + off + i * GY }));
    }

    // Merge parallel edges into one arrow with a combined label.
    const merged = new Map();
    for (const e of g.edges) {
      const k = e.from + '>' + e.to;
      if (!merged.has(k)) merged.set(k, { from: e.from, to: e.to, labels: [] });
      const m = merged.get(k);
      if (!m.labels.includes(e.label)) m.labels.push(e.label);
    }
    const has = (a, b) => merged.has(a + '>' + b);

    const edgeLayer = el('g', { class: 'edges' }, svg);
    const nodeLayer = el('g', { class: 'nodes' }, svg);

    for (const m of merged.values()) {
      const label = m.labels.join(', ');
      const a = pos[m.from], b = pos[m.to];
      if (m.from === m.to) {
        el('path', {
          d: `M ${a.x - 9} ${a.y - 18} C ${a.x - 32} ${a.y - R - 42} ${a.x + 32} ${a.y - R - 42} ${a.x + 9} ${a.y - 18}`,
          class: 'edge', 'marker-end': `url(#${markerId})`
        }, edgeLayer);
        el('text', { x: a.x, y: a.y - R - 50, 'text-anchor': 'middle', class: 'elabel' }, edgeLayer, label);
        continue;
      }
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      let off = 0;
      if (has(m.to, m.from)) off = 26;
      else if (layer[m.to] <= layer[m.from]) off = 44;
      else if (layer[m.to] - layer[m.from] > 1) off = 34;
      const cx = (a.x + b.x) / 2 + nx * off * 2, cy = (a.y + b.y) / 2 + ny * off * 2;
      const toward = (p, q2, r) => {
        const d = Math.hypot(q2.x - p.x, q2.y - p.y) || 1;
        return [p.x + ((q2.x - p.x) / d) * r, p.y + ((q2.y - p.y) / d) * r];
      };
      const c = { x: cx, y: cy };
      const [x0, y0] = toward(a, c, R);
      const [x1, y1] = toward(b, c, R + 1);
      el('path', { d: `M ${x0} ${y0} Q ${cx} ${cy} ${x1} ${y1}`, class: 'edge', 'marker-end': `url(#${markerId})` }, edgeLayer);
      const lx = 0.25 * x0 + 0.5 * cx + 0.25 * x1, ly = 0.25 * y0 + 0.5 * cy + 0.25 * y1;
      const side = off > 0 ? 11 : -11;
      el('text', { x: lx + nx * side, y: ly + ny * side + 4, 'text-anchor': 'middle', class: 'elabel' }, edgeLayer, label);
    }

    for (const s of g.states) {
      const p = pos[s.id];
      const grp = el('g', { class: 'node', 'data-id': s.id }, nodeLayer);
      if (s.title) el('title', {}, grp, s.title);
      el('circle', { cx: p.x, cy: p.y, r: R, class: 'outer' }, grp);
      if (s.accept) el('circle', { cx: p.x, cy: p.y, r: R - 5, class: 'inner' }, grp);
      el('text', { x: p.x, y: p.y + 5, 'text-anchor': 'middle', class: 'nlabel' }, grp, s.label);
      if (s.id === g.start) {
        el('line', { x1: p.x - R - 36, y1: p.y, x2: p.x - R - 1, y2: p.y, class: 'edge', 'marker-end': `url(#${markerId})` }, nodeLayer);
      }
    }

    const bb = svg.getBBox();
    const pad = 16;
    const vb = [bb.x - pad, bb.y - pad, bb.width + pad * 2, bb.height + pad * 2];
    svg.setAttribute('viewBox', vb.join(' '));
    svg.setAttribute('width', Math.round(vb[2]));
    svg.setAttribute('height', Math.round(vb[3]));
  }

  function highlight(svg, ids) {
    const set = new Set(ids);
    svg.querySelectorAll('.node').forEach(n => n.classList.toggle('active', set.has(Number(n.dataset.id))));
  }

  root.Auto = root.Auto || {};
  root.Auto.Graph = { render, highlight };
})(typeof window !== 'undefined' ? window : globalThis);
