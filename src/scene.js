// An isometric picture of a SQL table. Each cell is a small slab; a step's
// state lifts, colours, dims and reorders them, and a label chip points at
// the part that matters.

import { project, prism, faceMatrix, gridPattern, r } from './iso.js';
import { evaluate } from './query.js';

const NS = 'http://www.w3.org/2000/svg';
const CW = 68;      // footprint of a cell along x (column width)
const CD = 30;      // footprint of a cell along y (row depth)
const H = 9;        // slab height
const GAP = 5;      // space between slabs
const LIFT = 10;    // how far kept cells rise
const HOP = 24;     // how high a row hops when it changes place
const DUR = 720;    // ms
const PAD = 12;     // plate margin around the table
const PLATE_H = 12;

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function make(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (parent) parent.appendChild(node);
  return node;
}

const at = (x, y, z) => {
  const [sx, sy] = project(x, y, z);
  return `translate(${r(sx)} ${r(sy)})`;
};

function slab(parent, cls, label) {
  const w = CW - GAP;
  const d = CD - GAP;
  const g = make('g', { class: cls }, parent);
  const faces = prism(w, d, H);
  make('polygon', { class: 'f-left', points: faces.left }, g);
  make('polygon', { class: 'f-right', points: faces.right }, g);
  make('polygon', { class: 'f-top', points: faces.top }, g);
  const [tx, ty] = project(w / 2, d / 2, H);
  const text = make('text', { transform: faceMatrix.top(tx, ty), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
  text.textContent = label;
  return g;
}

// padRight: extra room on the right for labels next to the last column.
export function createTableScene(svg, table, { padRight = 0 } = {}) {
  const cols = table.columns;
  const W = cols.length * CW - GAP;
  const D = (table.rows.length + 1) * CD - GAP; // +1 for the header row
  const PW = W + PAD * 2;
  const PD = D + PAD * 2;

  const left = project(-PAD, D + PAD)[0];
  const right = project(W + PAD, -PAD)[0];
  const top = project(-PAD, -PAD, H + LIFT)[1] - 30;
  const bottom = project(W + PAD, D + PAD, -PLATE_H)[1];
  const vb = [left - 16, top, right - left + 32 + padRight, bottom - top + 16].map(r);
  svg.setAttribute('viewBox', vb.join(' '));
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  svg.innerHTML = `<defs>
    ${gridPattern('iso-grid', 15)}
    <pattern id="hatch-l" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
      <rect class="hatch-l" width="5" height="5"/><rect class="hatch-stripe" width="1.8" height="5"/>
    </pattern>
    <pattern id="hatch-r" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
      <rect class="hatch-r" width="5" height="5"/><rect class="hatch-stripe" width="1.8" height="5"/>
    </pattern>
    <radialGradient id="floor-fade" cx="50%" cy="58%" r="58%">
      <stop offset="0" stop-color="#fff"/>
      <stop offset=".55" stop-color="#fff" stop-opacity=".6"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="floor-mask" maskUnits="userSpaceOnUse" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}">
      <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#floor-fade)"/>
    </mask>
  </defs>`;

  make('rect', { class: 'floor', x: vb[0], y: vb[1], width: vb[2], height: vb[3], fill: 'url(#iso-grid)', mask: 'url(#floor-mask)' }, svg);

  // the plate the table sits on, with the table's name on its front edge
  const plate = make('g', { class: 'plate', transform: at(-PAD, -PAD, -PLATE_H) }, svg);
  const plateFaces = prism(PW, PD, PLATE_H);
  for (const face of ['left', 'right', 'top']) make('polygon', { class: `f-${face}`, points: plateFaces[face] }, plate);
  const [lx, ly] = project(12, PD, PLATE_H / 2);
  const plateLabel = make('text', { class: 'plate__label', transform: faceMatrix.left(lx, ly), 'dominant-baseline': 'central' }, plate);
  plateLabel.textContent = `TABLE ${table.name.toUpperCase()} · ${table.rows.length} ROWS`;

  // rows of slabs
  const layer = make('g', { class: 'rows' }, svg);
  const makeRow = (id, y, labels, isHead) => {
    const g = make('g', { class: isHead ? 'row row--head' : 'row', transform: at(0, y, 0) }, layer);
    const cells = cols.map((col, c) => {
      const cg = slab(g, isHead ? 'cell is-head' : 'cell', labels[c]);
      const cell = { g: cg, col, x: c * CW, z: 0, z0: 0, z1: 0 };
      cg.setAttribute('transform', at(cell.x, 0, 0));
      return cell;
    });
    return { id, g, cells, y, y0: y, y1: y, hop: 0 };
  };
  const head = makeRow('head', 0, cols.map((c) => c.toUpperCase()), true);
  const rows = table.rows.map((row, i) => makeRow(row.id, (i + 1) * CD, cols.map((c) => String(row[c])), false));
  const all = [head, ...rows];

  // the label chip
  const chip = make('g', { class: 'chip' }, svg);
  const lead = make('line', { class: 'chip__lead' }, chip);
  const dot = make('circle', { class: 'chip__dot', r: 3.5 }, chip);
  const shadow = make('rect', { class: 'chip__shadow', rx: 7 }, chip);
  const box = make('rect', { class: 'chip__box', rx: 7 }, chip);
  const label = make('text', { class: 'chip__text', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, chip);
  let chipSpec = null;

  const setAttrs = (node, attrs) => {
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, typeof value === 'number' ? r(value) : value);
  };

  function placeChip() {
    if (!chipSpec) return chip.classList.remove('is-shown');
    const row = chipSpec.row === 'head' ? head : rows.find((rw) => rw.id === chipSpec.row);
    const cell = row?.cells.find((c) => c.col === chipSpec.col);
    if (!cell) return chip.classList.remove('is-shown');

    // anchor on the middle of the slab's right face, so the label on top stays readable
    const [px, py] = project(cell.x + CW - GAP, row.y1 + (CD - GAP) / 2, cell.z1 + H / 2);
    label.textContent = chipSpec.text;
    const textWidth = label.getComputedTextLength() || chipSpec.text.length * 7.5;
    const w = textWidth + 22;
    const h = 26;
    const cx = px + (chipSpec.dx ?? 40);
    const cy = py + (chipSpec.dy ?? -40);

    setAttrs(box, { x: cx - w / 2, y: cy - h / 2, width: w, height: h });
    setAttrs(shadow, { x: cx - w / 2 + 2, y: cy - h / 2 + 2.5, width: w, height: h });
    setAttrs(label, { x: cx, y: cy + 0.5 });
    setAttrs(lead, { x1: px, y1: py, x2: cx, y2: cy + h / 2 });
    setAttrs(dot, { cx: px, cy: py });
    chip.classList.add('is-shown');
  }

  // painter's order: rows further back (smaller y) are drawn first
  let drawn = '';
  function depthSort() {
    const sorted = [...rows].sort((a, b) => a.y - b.y);
    const key = sorted.map((row) => row.id).join();
    if (key === drawn) return;
    drawn = key;
    for (const row of sorted) layer.appendChild(row.g);
  }

  let raf = 0;

  function set(state = {}, { animate = true } = {}) {
    const result = evaluate(table, state);
    const filtering = Boolean(state.all || state.match || state.cols || state.cut != null);
    const sequence = state.order ?? table.rows.map((row) => row.id);

    for (const row of rows) {
      row.y0 = row.y;
      row.y1 = (sequence.indexOf(row.id) + 1) * CD;
      // rows heading back hop higher than rows heading forward, so they pass over
      row.hop = Math.abs(row.y1 - row.y0) < 0.5 ? 0 : row.y1 < row.y0 ? HOP * 1.3 : HOP * 0.5;
      const kept = result.ids.includes(row.id);
      for (const cell of row.cells) {
        const on = filtering && kept && result.cols.includes(cell.col);
        cell.g.classList.toggle('is-hi', on);
        cell.g.classList.toggle('is-dim', filtering && !on);
        cell.z0 = cell.z;
        cell.z1 = on ? LIFT : 0;
      }
    }
    for (const cell of head.cells) {
      const on = Boolean(state.cols?.includes(cell.col));
      cell.g.classList.toggle('is-hi', on);
      cell.g.classList.toggle('is-dim', Boolean(state.cols) && !on);
      cell.z0 = cell.z;
      cell.z1 = on ? LIFT * 0.6 : 0;
    }

    chipSpec = state.chip ?? null;
    chip.classList.remove('is-shown');
    cancelAnimationFrame(raf);

    const dur = animate && !reduceMotion.matches ? DUR : 0;
    const start = performance.now();
    const frame = (now) => {
      const t = dur ? Math.min(1, (now - start) / dur) : 1;
      const e = ease(t);
      for (const row of all) {
        row.y = row.y0 + (row.y1 - row.y0) * e;
        const hop = row.hop * Math.sin(Math.PI * e);
        row.g.setAttribute('transform', at(0, row.y, 0));
        for (const cell of row.cells) {
          cell.z = cell.z0 + (cell.z1 - cell.z0) * e;
          cell.g.setAttribute('transform', at(cell.x, 0, cell.z + hop));
        }
      }
      depthSort();
      if (t < 1) raf = requestAnimationFrame(frame);
      else placeChip();
    };
    frame(start);
  }

  return {
    set,
    // jump to `from` without animating, then play the move to `to`
    replay(from, to) {
      set(from, { animate: false });
      svg.getBoundingClientRect();
      set(to);
    },
    // fonts or flavor changed: re-measure the chip
    relayout() {
      if (chip.classList.contains('is-shown')) placeChip();
    },
  };
}
