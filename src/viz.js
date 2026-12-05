// The walkthrough visualizer.
//
// A step shows one or more "panels". Each panel is a table produced by real
// SQL, optionally marked up:
//   keep:  SQL boolean   rows where it's true are "kept", the rest "dropped"
//   group: SQL expr      rows are tinted by group (DENSE_RANK of the expr)
//   hl:    [cols]        columns to highlight (new or important)
//   fade:  [cols]        columns to fade (not used by the query)
//   key:   col | [cols]  identifies rows, so links can find them (default id)
//   role:  'result'      styled as the query's output
//   before: true         read from the untouched tables even if the step
//                        ran `setup` writes
// `links` draws lines between matching rows of two panels:
//   { from: 0, to: 1, sql: 'SELECT <key in panel 0>, <key in panel 1> ...' }

import { query, sharedDb, freshDb, runAll } from './data/db.js';
import { highlightSQL } from './query.js';
import { icon } from './icons.js';
import { inline } from './md.js';
import { isoHTML } from './isoviz.js';
import { tableSig } from './sig.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const strip = (sql) => sql.trim().replace(/;\s*$/, '');

/* ------------------------------------------------------------ execution order */
export const PHASES = [
  { id: 'FROM', label: 'FROM', note: 'Load the table' },
  { id: 'JOIN', label: 'JOIN … ON', note: 'Match rows across tables' },
  { id: 'WHERE', label: 'WHERE', note: 'Filter rows' },
  { id: 'GROUP BY', label: 'GROUP BY', note: 'Collapse rows into groups' },
  { id: 'HAVING', label: 'HAVING', note: 'Filter groups' },
  { id: 'WINDOW', label: 'OVER ()', note: 'Window functions' },
  { id: 'SELECT', label: 'SELECT', note: 'Compute output columns' },
  { id: 'DISTINCT', label: 'DISTINCT', note: 'Remove duplicate rows' },
  { id: 'ORDER BY', label: 'ORDER BY', note: 'Sort' },
  { id: 'LIMIT', label: 'LIMIT', note: 'Keep the first n' },
];
const ORDER = PHASES.map((p) => p.id);

// Which clause does a line start? undefined = it continues the line above.
export function linePhase(line) {
  const s = line.trim().toUpperCase();
  if (!s || s.startsWith('--')) return null;
  if (/^SELECT\b/.test(s)) return 'SELECT';
  if (/^FROM\b/.test(s)) return 'FROM';
  if (/^((LEFT|RIGHT|FULL|INNER|CROSS)\s+(OUTER\s+)?)?JOIN\b/.test(s) || /^ON\b/.test(s)) return 'JOIN';
  if (/^WHERE\b/.test(s)) return 'WHERE';
  if (/^GROUP\s+BY\b/.test(s)) return 'GROUP BY';
  if (/^HAVING\b/.test(s)) return 'HAVING';
  if (/^ORDER\s+BY\b/.test(s)) return 'ORDER BY';
  if (/^(LIMIT|OFFSET)\b/.test(s)) return 'LIMIT';
  if (/\bOVER\s*\(/.test(s)) return 'WINDOW';
  return undefined;
}

export function linePhases(lines) {
  let prev = null;
  return lines.map((l) => {
    const p = linePhase(l);
    if (p === null) return null;
    if (p === undefined) return prev;
    prev = p === 'WINDOW' ? 'SELECT' : p;
    return p;
  });
}

export function presentPhases(sql) {
  const found = new Set(linePhases(sql.split('\n')).filter(Boolean));
  if (/\bSELECT\s+DISTINCT\b/i.test(sql)) found.add('DISTINCT');
  if (/\bOVER\s*\(/i.test(sql)) found.add('WINDOW');
  return ORDER.filter((p) => found.has(p));
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

// The query, line-numbered, with each clause tagged by the order it runs in.
export function renderCode(sql, { active = [], badges = true } = {}) {
  const lines = sql.split('\n');
  const per = linePhases(lines);
  const present = presentPhases(sql);
  return `<pre class="code code--query"><code>${lines
    .map((line, i) => {
      const starts = linePhase(line);
      const ph = starts && starts !== null ? starts : null;
      const n = ph ? present.indexOf(ph) + 1 : 0;
      const label = PHASES.find((p) => p.id === ph)?.label;
      const badge = badges && n ? `<span class="code__ord" title="Runs ${ordinal(n)}: ${esc(label)}">${n}</span>` : '';
      const cls = active.includes(i + 1) ? ' is-active' : per[i] && active.length ? ' is-idle' : '';
      return `<span class="code__line${cls}"${per[i] ? ' data-run="1"' : ''}><span class="code__ln">${i + 1}</span><span class="code__src">${highlightSQL(line) || ' '}</span>${badge}</span>`;
    })
    .join('')}</code></pre>`;
}

// The full logical order, with this query's clauses numbered and the
// current one lit.
export function renderRail(sql, active) {
  const present = presentPhases(sql);
  return `<ol class="rail" aria-label="Logical order of execution">${PHASES.map((p) => {
    const on = present.includes(p.id);
    const cls = `rail__step${on ? ' is-on' : ''}${p.id === active ? ' is-active' : ''}`;
    return `<li class="${cls}" data-phase="${p.id}" title="${esc(p.note)}"><span class="rail__n">${on ? present.indexOf(p.id) + 1 : '·'}</span>${esc(p.label)}</li>`;
  }).join('')}</ol>`;
}

/* ------------------------------------------------------------ tables */
function panelQuery(p) {
  const keep = p.keep ? `CASE WHEN (${p.keep}) THEN 1 ELSE 0 END` : 'NULL';
  const grp = p.group ? `DENSE_RANK() OVER (ORDER BY ${p.group})` : 'NULL';
  return `WITH __base AS (SELECT *, ROW_NUMBER() OVER () AS __n FROM (${strip(p.sql)}))
          SELECT *, ${keep} AS __keep, ${grp} AS __grp FROM __base ORDER BY __n`;
}

export const fmt = (v) => {
  if (v === null || v === undefined) return '<span class="vt__null">NULL</span>';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  return esc(v);
};

const guessTitle = (sql) => sql.match(/\bFROM\s+([A-Za-z_]\w*)/i)?.[1] ?? 'rows';

export function tableHTML(res, p = {}) {
  if (res.error) {
    return `<figure class="vt vt--error"><figcaption class="vt__cap"><span class="vt__name">${icon('alert')}Error</span></figcaption><p class="vt__err">${esc(res.error)}</p></figure>`;
  }
  const idx = Object.fromEntries(res.columns.map((c, i) => [c, i]));
  const cols = res.columns.map((c, i) => [c, i]).filter(([c]) => !c.startsWith('__'));
  const keys = [p.key ?? 'id'].flat();
  const hl = p.hl ?? [];
  const fade = p.fade ?? [];
  const hasKeep = p.keep != null;
  const kept = hasKeep ? res.rows.filter((r) => r[idx.__keep] === 1).length : 0;
  const count = res.rows.length;
  const meta = p.meta ?? (hasKeep ? `${count} → ${kept} kept` : `${count} row${count === 1 ? '' : 's'}`);
  const title = p.title ?? (p.role === 'result' ? 'Result' : guessTitle(p.sql ?? ''));

  const body = count
    ? res.rows
        .map((r, ri) => {
          const keyVal = keys.every((k) => k in idx) ? keys.map((k) => r[idx[k]]).join('-') : String(ri);
          const state = hasKeep ? (r[idx.__keep] === 1 ? ' is-keep' : ' is-drop') : '';
          const g = idx.__grp !== undefined ? r[idx.__grp] : null;
          const grp = g ? ` has-grp" style="--i:${ri};--g:var(--grp-${((g - 1) % 6) + 1})` : `" style="--i:${ri}`;
          return `<tr data-key="${esc(keyVal)}" class="vt__row${state}${grp}">${cols
            .map(([c, i]) => `<td class="${hl.includes(c) ? 'is-hl' : ''}${fade.includes(c) ? ' is-fade' : ''}">${fmt(r[i])}</td>`)
            .join('')}</tr>`;
        })
        .join('')
    : `<tr><td class="vt__empty" colspan="${cols.length || 1}">no rows</td></tr>`;

  return `<figure class="vt${p.role === 'result' ? ' vt--result' : ''}" data-sig="${tableSig(res, title)}">
    <figcaption class="vt__cap">
      <span class="vt__name">${icon(p.role === 'result' ? 'check' : 'table')}${esc(title)}</span>
      ${p.tag ? `<span class="vt__tag">${esc(p.tag)}</span>` : ''}
      <span class="vt__meta">${esc(meta)}</span>
    </figcaption>
    <div class="vt__scroll"><table class="vt__table">
      <thead><tr>${cols.map(([c]) => `<th class="${hl.includes(c) ? 'is-hl' : ''}${fade.includes(c) ? ' is-fade' : ''}">${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody>
    </table></div>
    ${p.note ? `<p class="vt__note">${inline(p.note)}</p>` : ''}
  </figure>`;
}

/* ------------------------------------------------------------ links */
function drawLinks(root) {
  const svg = root.querySelector('.vz__links');
  if (!svg) return;
  const box = root.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  const figures = root.querySelectorAll('.vz__panels > .vt');
  const paths = [];
  for (const link of root.__links ?? []) {
    const A = figures[link.from]?.querySelector('table');
    const B = figures[link.to]?.querySelector('table');
    if (!A || !B) continue;
    const pa = A.getBoundingClientRect();
    const pb = B.getBoundingClientRect();
    const side = pb.left >= pa.right - 2;
    for (const [a, b] of link.pairs) {
      const rowA = A.querySelector(`tr[data-key="${CSS.escape(String(a))}"]`);
      const rowB = B.querySelector(`tr[data-key="${CSS.escape(String(b))}"]`);
      if (!rowA || !rowB) continue;
      const ra = rowA.getBoundingClientRect();
      const rb = rowB.getBoundingClientRect();
      const y1 = ra.top + ra.height / 2 - box.top;
      const y2 = rb.top + rb.height / 2 - box.top;
      let d;
      if (side) {
        const x1 = pa.right - box.left;
        const x2 = pb.left - box.left;
        const c = Math.max(12, (x2 - x1) / 2);
        d = `M${x1} ${y1}C${x1 + c} ${y1} ${x2 - c} ${y2} ${x2} ${y2}`;
      } else {
        const x = Math.max(pa.right, pb.right) - box.left;
        const x1 = pa.right - box.left;
        const x2 = pb.right - box.left;
        d = `M${x1} ${y1}C${x + 34} ${y1} ${x + 34} ${y2} ${x2} ${y2}`;
      }
      paths.push(`<path class="vz__link" pathLength="1" d="${d}"/><circle class="vz__end" cx="${d.match(/^M([\d.-]+) ([\d.-]+)/).slice(1).join('" cy="')}" r="3"/>`);
    }
  }
  svg.innerHTML = paths.join('');
}

// The outcome of running a statement for real: its rows, a change count, or
// the database's error message.
export function outcomeHTML(title, out) {
  if (out.error) {
    return `<figure class="vt vt--error"><figcaption class="vt__cap"><span class="vt__name">${icon('alert')}${esc(title)}</span><span class="vt__meta">rejected</span></figcaption><p class="vt__err">${esc(out.error)}</p></figure>`;
  }
  if (out.res?.columns.length) return tableHTML(out.res, { title, role: 'result', key: '__none' });
  return `<figure class="vt vt--ok"><figcaption class="vt__cap"><span class="vt__name">${icon('check')}${esc(title)}</span><span class="vt__meta">ran OK</span></figcaption><p class="vt__err">${out.changes ?? 0} row${out.changes === 1 ? '' : 's'} changed</p></figure>`;
}

export function runOutcome(db, sql) {
  try {
    const { sets, changes } = runAll(db, sql);
    return { res: sets[sets.length - 1], changes };
  } catch (e) {
    return { error: e.message };
  }
}

/* ------------------------------------------------------------ step */
export async function renderStep(root, step, { sql, mode = 'tables' }) {
  const token = (root.__token = (root.__token ?? 0) + 1);
  let temp = null;
  try {
    const pristine = await sharedDb();
    let db = pristine;
    let attempt = '';
    if (step.setup || step.attempt) {
      temp = await freshDb();
      if (step.setup) runAll(temp, step.setup);
      db = temp;
    }
    if (step.attempt) attempt = outcomeHTML(step.attempt.title ?? 'Run', runOutcome(temp, step.attempt.sql));
    const specs = [...(step.panels ?? [])];
    if (step.result) specs.push({ role: 'result', sql: typeof step.result === 'string' ? step.result : sql, ...(step.resultOpts ?? {}) });
    const computed = specs.map((p) => {
      try {
        return { p, res: query(p.before ? pristine : db, panelQuery(p)) };
      } catch (e) {
        return { p, res: { error: e.message } };
      }
    });
    const links = [step.links ?? []].flat().map((l) => {
      try {
        return { ...l, pairs: query(db, strip(l.sql)).rows };
      } catch {
        return { ...l, pairs: [] };
      }
    });
    if (token !== root.__token) return;

    root.__links = links;
    const top = attempt ? `<div class="vz__attempt">${attempt}</div>` : '';
    let html;
    if (mode === 'iso') {
      const errors = computed.filter((c) => c.res.error).map((c) => tableHTML(c.res, c.p));
      const svg = isoHTML(computed, links);
      html = `${top}${errors.length ? `<div class="vz__attempt">${errors.join('')}</div>` : ''}${svg ? `<div class="vz__iso">${svg}</div>` : ''}${legendHTML('iso', links.length > 0)}`;
    } else {
      const panels = computed.map((c, i) => tableHTML(c.res, c.p).replace('<figure class="vt', `<figure style="--p:${i}" class="vt`));
      html = `${top}<div class="vz__panels${panels.length > 1 ? ' is-multi' : ''}">${panels.join('')}</div><svg class="vz__links" aria-hidden="true"></svg>${legendHTML('tables', links.length > 0)}`;
    }

    // Same tables as the step before? Change only the highlights, so the
    // CSS transitions carry each row and column from its old state to its new one.
    if (root.dataset.mode === mode && root.classList.contains('is-live') && patchInPlace(root, html, mode)) {
      if (mode === 'tables') drawLinks(root);
      return;
    }

    // Different tables: draw them fresh and let them fade in.
    root.classList.remove('is-live');
    root.__ro?.disconnect();
    root.innerHTML = html;
    root.dataset.mode = mode;
    // on phones the 3D view is wider than the screen: start it centred
    const iso = root.querySelector('.vz__iso');
    if (iso && iso.scrollWidth > iso.clientWidth) iso.scrollLeft = (iso.scrollWidth - iso.clientWidth) / 2;
    if (mode === 'tables') {
      root.__ro = new ResizeObserver(() => drawLinks(root));
      root.__ro.observe(root);
    }
    requestAnimationFrame(() => {
      root.classList.add('is-live');
      if (mode === 'tables') drawLinks(root);
    });
  } finally {
    temp?.close();
  }
}

const copyAttr = (a, b, name) => {
  const v = b.getAttribute(name);
  if (v === null) a.removeAttribute(name);
  else if (a.getAttribute(name) !== v) a.setAttribute(name, v);
};

function patchFigure(a, b) {
  copyAttr(a, b, 'class');
  a.querySelector('.vt__cap').innerHTML = b.querySelector('.vt__cap').innerHTML;
  const ha = a.querySelectorAll('th');
  const hb = b.querySelectorAll('th');
  ha.forEach((th, i) => copyAttr(th, hb[i], 'class'));
  const ra = a.querySelectorAll('tbody tr');
  const rb = b.querySelectorAll('tbody tr');
  ra.forEach((tr, i) => {
    copyAttr(tr, rb[i], 'class');
    copyAttr(tr, rb[i], 'style');
    copyAttr(tr, rb[i], 'data-key');
    [...tr.children].forEach((td, k) => copyAttr(td, rb[i].children[k], 'class'));
  });
  const na = a.querySelector('.vt__note');
  const nb = b.querySelector('.vt__note');
  if (na && nb) na.innerHTML = nb.innerHTML;
  else if (na) na.remove();
  else if (nb) a.append(nb);
}

// Returns false when the tables differ and a full redraw is needed.
function patchInPlace(root, html, mode) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const next = tpl.content;

  if (mode === 'iso') {
    const a = root.querySelector('.isoviz');
    const b = next.querySelector('.isoviz');
    if (!a || !b || a.dataset.sig !== b.dataset.sig) return false;
    const ra = a.querySelectorAll('.ic-row');
    const rb = b.querySelectorAll('.ic-row');
    ra.forEach((g, i) => {
      copyAttr(g, rb[i], 'class');
      copyAttr(g, rb[i], 'style');
      const cb = rb[i].querySelectorAll('.ic');
      g.querySelectorAll('.ic').forEach((c, k) => copyAttr(c, cb[k], 'class'));
    });
    const pb = b.querySelectorAll('.plate');
    a.querySelectorAll('.plate').forEach((p, i) => {
      copyAttr(p, pb[i], 'class');
      p.querySelector('text').textContent = pb[i].querySelector('text').textContent;
    });
    a.querySelector('.ic-links').innerHTML = b.querySelector('.ic-links').innerHTML;
  } else {
    const fa = root.querySelectorAll('.vz__panels > .vt');
    const fb = next.querySelectorAll('.vz__panels > .vt');
    if (!fa.length || fa.length !== fb.length || [...fa].some((f, i) => !f.dataset.sig || f.dataset.sig !== fb[i].dataset.sig)) return false;
    fa.forEach((f, i) => patchFigure(f, fb[i]));
  }

  // swap what surrounds the tables: attempt / error cards and the legend
  root.querySelectorAll(':scope > .vz__attempt').forEach((n) => n.remove());
  root.prepend(...[...next.children].filter((n) => n.classList.contains('vz__attempt')));
  const legend = next.querySelector('.vz__legend');
  if (legend) root.querySelector(':scope > .vz__legend')?.replaceWith(legend);
  return true;
}

function legendHTML(mode, hasLinks) {
  const items =
    mode === 'iso'
      ? [['keep', 'raised = kept'], ['drop', 'faded = dropped'], ['grp', 'same colour = same group'], ['hl', 'column in focus']]
      : [['keep', 'kept'], ['drop', 'dropped'], ['grp', 'same colour = same group'], ['hl', 'column in focus']];
  if (hasLinks) items.push(['link', mode === 'iso' ? 'arc = matched rows' : 'line = matched rows']);
  return `<div class="vz__legend">${items.map(([k, label]) => `<span><i class="swatch swatch--${k}"></i>${label}</span>`).join('')}</div>`;
}
