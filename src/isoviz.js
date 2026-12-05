// The 3D view of a walkthrough step: every table becomes an isometric grid
// of slabs on a plate. Kept rows rise, dropped rows fade, groups share a
// colour, and matching rows across tables are joined by arcs.
// Takes the same computed panels as the flat table view.

import { project, prism, faceMatrix, gridPattern, r } from './iso.js';
import { hashStr, tableSig } from './sig.js';

const CD = 26;        // depth of one row
const H = 8;          // slab height
const GAP = 4;        // space between slabs
const LIFT = 9;       // must match the CSS lift in hub.css
const PAD = 10;       // plate margin
const PLATE_H = 10;
const SPACING = 64;   // space between tables
const MAXCH = 14;     // longest text shown in a cell

let uid = 0;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const text = (v) =>
  v === null || v === undefined ? 'NULL' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100)) : String(v);
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// Rows, states and labels from a computed panel (same rules as the table view).
function shape(res, p) {
  const idx = Object.fromEntries(res.columns.map((c, i) => [c, i]));
  const cols = res.columns.map((c, i) => [c, i]).filter(([c]) => !c.startsWith('__'));
  const keys = [p.key ?? 'id'].flat();
  const hasKeep = p.keep != null;
  const rows = res.rows.map((row, ri) => ({
    key: keys.every((k) => k in idx) ? keys.map((k) => row[idx[k]]).join('-') : String(ri),
    cells: cols.map(([, i]) => clip(text(row[i]), MAXCH)),
    state: hasKeep ? (row[idx.__keep] === 1 ? 'keep' : 'drop') : null,
    grp: idx.__grp !== undefined ? row[idx.__grp] : null,
  }));
  const kept = rows.filter((row) => row.state === 'keep').length;
  const title = p.title ?? (p.role === 'result' ? 'Result' : p.sql?.match(/\bFROM\s+([A-Za-z_]\w*)/i)?.[1] ?? 'rows');
  const meta = p.meta ?? (hasKeep ? `${rows.length} → ${kept} kept` : `${rows.length} row${rows.length === 1 ? '' : 's'}`);
  return { title, meta, role: p.role, columns: cols.map(([c]) => c), rows, hl: p.hl ?? [], fade: p.fade ?? [] };
}

function slab(x, y, w, cls, label) {
  const d = CD - GAP;
  const f = prism(w, d, H);
  const [ox, oy] = project(x, y, 0);
  const [tx, ty] = project(w / 2, d / 2, H);
  return `<g class="ic ${cls}" transform="translate(${r(ox)} ${r(oy)})"><polygon class="f-left" points="${f.left}"/><polygon class="f-right" points="${f.right}"/><polygon class="f-top" points="${f.top}"/><text transform="${faceMatrix.top(tx, ty)}" text-anchor="middle" dominant-baseline="central">${esc(label)}</text></g>`;
}

export function isoHTML(computed, links = []) {
  const id = `iz${++uid}`;
  const tables = [];
  const anchors = new Map();
  const corners = [];
  let x0 = 0;

  computed.forEach(({ p, res }, ti) => {
    if (res.error) return;
    const t = shape(res, p);
    const widths = t.columns.map((c, ci) => {
      const longest = Math.max(c.length, ...t.rows.map((row) => row.cells[ci].length));
      return Math.max(44, Math.min(MAXCH, longest) * 6.4 + 16);
    });
    const xs = [];
    widths.reduce((acc, w) => (xs.push(acc), acc + w), 0);
    const W = widths.reduce((a, b) => a + b, 0) - GAP;
    const D = (t.rows.length + 1) * CD - GAP;
    const PW = W + PAD * 2;
    const PD = D + PAD * 2;

    // the plate, with the table's name on its front edge
    const pf = prism(PW, PD, PLATE_H);
    const [px, py] = project(x0 - PAD, -PAD, -PLATE_H);
    const [lx, ly] = project(10, PD, PLATE_H / 2);
    let svg = `<g class="plate${t.role === 'result' ? ' is-result' : ''}" transform="translate(${r(px)} ${r(py)})">
      <polygon class="f-left" points="${pf.left}"/><polygon class="f-right" points="${pf.right}"/><polygon class="f-top" points="${pf.top}"/>
      <text class="plate__label" transform="${faceMatrix.left(lx, ly)}" dominant-baseline="central">${esc(`${t.title} · ${t.meta}`.toUpperCase())}</text>
    </g>`;

    // header row
    svg += `<g class="ic-row ic-row--head"><g class="ic-lift">${t.columns
      .map((c, ci) => slab(x0 + xs[ci], 0, widths[ci] - GAP, `is-head${t.hl.includes(c) ? ' is-hl' : ''}${t.fade.includes(c) ? ' is-fade' : ''}`, c.toUpperCase()))
      .join('')}</g></g>`;

    // data rows, back to front
    t.rows.forEach((row, ri) => {
      const y = (ri + 1) * CD;
      const cls = `${row.state ? ` is-${row.state}` : ''}${row.grp ? ' has-grp' : ''}`;
      const style = `--i:${ri}${row.grp ? `;--g:var(--grp-${((row.grp - 1) % 6) + 1})` : ''}`;
      svg += `<g class="ic-row${cls}" style="${style}"><g class="ic-lift">${row.cells
        .map((v, ci) => slab(x0 + xs[ci], y, widths[ci] - GAP, `${t.hl.includes(t.columns[ci]) ? 'is-hl' : ''}${t.fade.includes(t.columns[ci]) ? ' is-fade' : ''}`, v))
        .join('')}</g></g>`;
      const z = H + (row.state === 'keep' ? LIFT : 0);
      const mid = y + (CD - GAP) / 2;
      anchors.set(`${ti}:${row.key}`, {
        first: project(x0 + xs[0] + (widths[0] - GAP) / 2, mid, z),
        last: project(x0 + W - (widths.at(-1) - GAP) / 2, mid, z),
      });
    });

    for (const [cx, cy] of [[x0 - PAD, -PAD], [x0 + W + PAD, -PAD], [x0 - PAD, D + PAD], [x0 + W + PAD, D + PAD]]) {
      corners.push(project(cx, cy, -PLATE_H), project(cx, cy, H + LIFT));
    }
    tables.push(svg);
    x0 += PW + SPACING;
  });

  // arcs between matching rows
  const arcs = [];
  for (const link of links) {
    for (const [a, b] of link.pairs) {
      const A = anchors.get(`${link.from}:${a}`);
      const B = anchors.get(`${link.to}:${b}`);
      if (!A || !B) continue;
      const same = link.from === link.to;
      const p1 = A.last;
      const p2 = same ? B.last : B.first;
      const mx = (p1[0] + p2[0]) / 2 + (same ? 46 : 0);
      const my = Math.min(p1[1], p2[1]) - 16 - Math.abs(p1[0] - p2[0]) * 0.12;
      arcs.push(`<path class="ic-link" pathLength="1" d="M${r(p1[0])} ${r(p1[1])}Q${r(mx)} ${r(my)} ${r(p2[0])} ${r(p2[1])}"/><circle class="ic-end" cx="${r(p1[0])}" cy="${r(p1[1])}" r="2.6"/><circle class="ic-end" cx="${r(p2[0])}" cy="${r(p2[1])}" r="2.6"/>`);
    }
  }

  if (!tables.length) return '';
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  // The frame depends only on the tables (not the arcs), so it stays put
  // from step to step and in-place transitions don't jump. 40 units of
  // headroom leave space for the arcs.
  const vb = [Math.min(...xs) - 14, Math.min(...ys) - 40, Math.max(...xs) - Math.min(...xs) + 28, Math.max(...ys) - Math.min(...ys) + 54].map(r);
  const sig = hashStr(computed.map(({ p, res }) => tableSig(res, p.title ?? '')).join('|'));

  return `<svg class="isoviz" data-sig="${sig}" viewBox="${vb.join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Isometric view of the tables in this step">
    <defs>
      ${gridPattern(`${id}g`, 14)}
      <pattern id="izhatch-l" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)"><rect class="hatch-l" width="5" height="5"/><rect class="hatch-stripe" width="1.8" height="5"/></pattern>
      <pattern id="izhatch-r" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><rect class="hatch-r" width="5" height="5"/><rect class="hatch-stripe" width="1.8" height="5"/></pattern>
      <radialGradient id="${id}f" cx="50%" cy="55%" r="60%"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <mask id="${id}m" maskUnits="userSpaceOnUse" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}"><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#${id}f)"/></mask>
    </defs>
    <rect class="floor" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#${id}g)" mask="url(#${id}m)"/>
    ${tables.join('')}
    <g class="ic-links">${arcs.join('')}</g>
  </svg>`;
}
