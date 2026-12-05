// SQLite in the browser (sql.js). Every example and problem runs real SQL
// against the saved tables.

import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { seedSQL } from './tables.js';

let enginePromise = null;
let shared = null;

export function engine() {
  enginePromise ??= initSqlJs({ locateFile: () => wasmUrl, useOldExtensionFunctions: false });
  return enginePromise;
}

// A brand-new database holding the saved tables. Use it for anything that
// writes, so the saved tables never change between examples.
export async function freshDb() {
  const SQL = await engine();
  const db = new SQL.Database();
  db.run(seedSQL);
  return db;
}

// One read-only-by-convention database for SELECT-only work.
export async function sharedDb() {
  shared ??= await freshDb();
  return shared;
}

// Run one or more statements. Returns every result set, plus how many rows
// the last write changed. Throws SQLite's own error message on bad SQL.
export function runAll(db, sql) {
  const sets = db.exec(sql).map((r) => ({ columns: r.columns, rows: r.values }));
  return { sets, changes: db.getRowsModified() };
}

// The last result set, or an empty one.
export function query(db, sql) {
  const { sets } = runAll(db, sql);
  return sets[sets.length - 1] ?? { columns: [], rows: [] };
}

// Run SQL on a throwaway copy of the saved tables, then optionally read back.
export async function sandbox(sql, readBack) {
  const db = await freshDb();
  try {
    const out = runAll(db, sql);
    if (readBack) out.after = query(db, readBack);
    return out;
  } finally {
    db.close();
  }
}

// Same rows, same order? Used to check a learner's answer against the key.
export function sameResult(a, b, { ordered = false } = {}) {
  if (!a || !b || a.columns.length !== b.columns.length || a.rows.length !== b.rows.length) return false;
  const norm = (rows) => rows.map((r) => JSON.stringify(r.map((v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v))));
  const x = norm(a.rows);
  const y = norm(b.rows);
  if (!ordered) {
    x.sort();
    y.sort();
  }
  return x.every((v, i) => v === y[i]);
}
