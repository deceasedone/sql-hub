// Playground: run any SQL against the saved tables. Writes persist until reset.

import { TABLES } from '../data/tables.js';
import { freshDb, runAll } from '../data/db.js';
import { tableHTML, outcomeHTML } from '../viz.js';
import { icon } from '../icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const EXAMPLES = [
  ['Top customers by revenue', "SELECT c.name, SUM(o.amount) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id\nWHERE o.status = 'shipped'\nGROUP BY c.id, c.name\nORDER BY revenue DESC;"],
  ['Running total by date', 'SELECT order_date, amount,\n       SUM(amount) OVER (ORDER BY order_date) AS running_total\nFROM orders;'],
  ['Org chart (recursive)', 'WITH RECURSIVE chain(id, name, depth) AS (\n  SELECT id, name, 0 FROM employees WHERE manager_id IS NULL\n  UNION ALL\n  SELECT e.id, e.name, chain.depth + 1\n  FROM employees AS e JOIN chain ON e.manager_id = chain.id\n)\nSELECT * FROM chain ORDER BY depth;'],
  ['Query plan', "CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);\nEXPLAIN QUERY PLAN\nSELECT * FROM orders WHERE status = 'shipped';"],
  ['Vector top-3', 'SELECT title, e1 * 0.85 + e2 * 0.15 + e3 * 0.2 AS score\nFROM docs\nORDER BY score DESC\nLIMIT 3;'],
];

let db = null; // survives navigation, so tables you create stay until reset
let draft = null;

export function renderPlayground(root, { initial } = {}) {
  const sql = initial ?? draft ?? EXAMPLES[0][1];
  root.innerHTML = `<div class="page">
    <header class="page-head">
      <span class="eyebrow">Playground</span>
      <h1 class="page-title">Run anything</h1>
      <p class="muted">Real SQLite in your browser, loaded with the saved tables. Create, insert and update freely: changes last until you reset.</p>
    </header>
    <div class="pg">
      <section class="card pg__editor">
        <header class="card__head">${icon('code')}SQL<span class="muted">Ctrl + Enter runs</span></header>
        <div class="editor"><textarea class="editor__input editor__input--tall" id="pg-sql" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="SQL to run">${esc(sql)}</textarea></div>
        <div class="problem__actions">
          <button class="btn btn--primary btn--sm" type="button" id="pg-run">${icon('play')}<span>Run</span></button>
          <button class="btn btn--sm" type="button" id="pg-reset">${icon('replay')}<span>Reset tables</span></button>
          <label class="pg__examples"><span class="muted">Examples</span>
            <select id="pg-example"><option value="">Choose…</option>${EXAMPLES.map(([name], i) => `<option value="${i}">${esc(name)}</option>`).join('')}</select>
          </label>
        </div>
      </section>
      <aside class="card pg__schema" aria-label="Tables">
        <header class="card__head">${icon('database')}Tables</header>
        <ul class="pg__tables">
          ${TABLES.map((t) => `<li><button type="button" class="pg__table" data-insert="${t.name}">${icon('table')}<b>${t.name}</b></button><span class="muted">${t.columns.map((c) => c.name).join(', ')}</span></li>`).join('')}
        </ul>
      </aside>
    </div>
    <section class="pg__out vz vz--static is-live" id="pg-out" aria-live="polite"><p class="muted">Results appear here.</p></section>
  </div>`;

  const input = root.querySelector('#pg-sql');
  const out = root.querySelector('#pg-out');

  async function run() {
    draft = input.value;
    db ??= await freshDb();
    try {
      const { sets, changes } = runAll(db, input.value);
      out.innerHTML = `<div class="vz__panels">${
        sets.length
          ? sets.map((s, i) => tableHTML(s, { title: sets.length > 1 ? `Result ${i + 1}` : 'Result', role: 'result', key: '__none' })).join('')
          : outcomeHTML('Done', { changes })
      }</div>`;
    } catch (e) {
      out.innerHTML = `<div class="vz__panels">${outcomeHTML('Error', { error: e.message })}</div>`;
    }
  }

  root.querySelector('#pg-run').addEventListener('click', run);
  root.querySelector('#pg-reset').addEventListener('click', () => {
    db?.close();
    db = null;
    out.innerHTML = '<p class="muted">Tables reset to their saved state.</p>';
  });
  root.querySelector('#pg-example').addEventListener('change', (e) => {
    if (e.target.value === '') return;
    input.value = EXAMPLES[Number(e.target.value)][1];
    e.target.value = '';
    run();
  });
  root.querySelector('.pg__tables').addEventListener('click', (e) => {
    const b = e.target.closest('[data-insert]');
    if (!b) return;
    input.setRangeText(b.dataset.insert, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run();
    }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end');
    }
  });
  input.addEventListener('input', () => {
    draft = input.value;
  });
  if (initial) run();
}
