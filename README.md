# SQL Hub

A personal SQL learning hub, from the first SELECT to window functions, query plans and vector search. Every lesson has three parts:

1. **Concept**: the idea, the syntax and the traps.
2. **Walkthrough**: the query on the left, the tables on the right (as flat tables or a 3D view). Each step lights up the line that runs and shows which rows are kept, dropped or grouped. Rows fly from table to table as the query moves them (into the result, into a new sort order), matching rows across tables are joined by lines, and hovering a row highlights everything it's connected to. Play steps through on its own; Replay re-runs the current step. Every line of the query is numbered by the order SQL actually runs it in.
3. **Practice**: write your own query, run it, check it against the answer, or reveal the answer.

Everything runs real SQL in the browser (SQLite via sql.js), so nothing needs a server.

```powershell
npm install
npm run dev
```

## Tracks

| Track | Modules |
|---|---|
| **Analyst & Data Scientist** (one shared path) | Foundations, Aggregation, Joins, Subqueries & CTEs, Window Functions, Data Cleaning, Analytics Patterns |
| **SWE & AI Engineer** | Foundations, Aggregation, Joins, Subqueries & CTEs, Window Functions, Data Modeling, Writing Data, Performance, SQL for AI Engineers |

The first five modules are shared.

## Saved tables

`customers`, `orders`, `products`, `order_items`, `employees`, `departments`, `events`, `docs`, defined in [`src/data/tables.js`](src/data/tables.js). They're small on purpose and include planted edge cases (NULLs, unmatched rows on both sides of a join). The **Tables** page shows them all; the **Playground** runs anything against them.

## Theme

**Paper & Ink**, in [`src/theme.css`](src/theme.css): two styles (*Studio* and *Notebook*), each with light and dark modes, switched from the top bar.

## Files

| Path | What it is |
|---|---|
| `src/content/*.js` | One file per module: lessons with `concept`, `walk` and `problems` |
| `src/content/index.js` | The tracks and which modules they use |
| `src/viz.js` | Walkthrough visualizer: marked-up tables, match lines, execution-order strip |
| `src/data/db.js` | SQLite engine: fresh databases, running and comparing queries |
| `src/views/*.js` | Home, lesson, tables and playground pages |
| `src/md.js` | Small Markdown renderer for lesson text |
| `src/scene.js`, `src/iso.js` | The isometric table on the home page |

## Adding a lesson

Add an object to a module's `lessons` array. Walkthrough steps describe what to show, as SQL. For example:

```js
{
  lines: [3],                 // query lines to highlight
  clause: 'WHERE',            // lights up this phase of the execution order
  title: 'WHERE keeps some rows',
  text: 'Markdown explanation…',
  panels: [{ sql: 'SELECT * FROM orders', keep: "status = 'shipped'", hl: ['status'] }],
}
```

Panels also take `group` (tint rows by an expression), `fade`, `key` and `role: 'result'`. A step can add `links` (lines between matching rows of two panels), `setup` (writes run on a throwaway copy first) and `attempt` (run a statement and show its output or error). The comment at the top of `src/viz.js` lists every option.
