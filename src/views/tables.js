// The saved tables: schema, data, relationships and DDL.

import { TABLES, createSQL } from '../data/tables.js';
import { tableHTML } from '../viz.js';
import { codeBlock } from '../md.js';
import { icon } from '../icons.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const RELATIONS = TABLES.flatMap((t) => t.columns.filter((c) => c.ref).map((c) => ({ from: `${t.name}.${c.name}`, to: c.ref })));

export function renderTables(root, { focus } = {}) {
  root.innerHTML = `<div class="page">
    <header class="page-head">
      <span class="eyebrow">Saved tables</span>
      <h1 class="page-title">One small shop, reused everywhere</h1>
      <p class="muted">Every walkthrough and problem runs on these ${TABLES.length} tables, so you learn the data once. They're tiny on purpose, and include planted edge cases: a NULL city, customers who never ordered, an order whose customer doesn't exist, an employee with no department, a department with no staff.</p>
    </header>

    <section class="card rel">
      <span class="eyebrow">How they connect</span>
      <ul class="rel__list">
        ${RELATIONS.map((r) => `<li><code class="ic">${esc(r.from)}</code><span aria-hidden="true">→</span><code class="ic">${esc(r.to)}</code></li>`).join('')}
      </ul>
    </section>

    <nav class="chip-row" aria-label="Jump to a table">
      ${TABLES.map((t) => `<a class="chip-link" href="#/tables/${t.name}">${icon('table')}${t.name}</a>`).join('')}
    </nav>

    ${TABLES.map(
      (t) => `<section class="card table-card" id="t-${t.name}">
        <header class="table-card__head">
          <h2 class="table-card__title">${icon('table')}${t.name}</h2>
          <span class="muted">${t.rows.length} rows · ${t.columns.length} columns</span>
          <a class="btn btn--sm" href="#/playground/${encodeURIComponent(`SELECT *\nFROM ${t.name};`)}">${icon('code')}<span>Query it</span></a>
        </header>
        <p class="muted">${esc(t.about)}</p>
        <div class="schema">
          ${t.columns
            .map(
              (c) => `<span class="schema__col"><b>${c.name}</b><span class="muted">${c.type}</span>${c.key ? `<span class="tag tag--${c.key === 'PK' ? 'amber' : 'blue'} tag--upper">${c.key}</span>` : ''}${c.ref ? `<span class="muted">→ ${c.ref}</span>` : ''}</span>`,
            )
            .join('')}
        </div>
        <div class="vz vz--static is-live"><div class="vz__panels">${tableHTML(
          { columns: t.columns.map((c) => c.name), rows: t.rows },
          { title: t.name, key: '__none', meta: `${t.rows.length} rows` },
        )}</div></div>
        <details class="ddl"><summary>CREATE TABLE statement</summary>${codeBlock(createSQL(t))}</details>
      </section>`,
    ).join('')}
  </div>`;

  if (focus) requestAnimationFrame(() => root.querySelector(`#t-${CSS.escape(focus)}`)?.scrollIntoView({ block: 'start' }));
}
