// Works out which rows and columns a step's state keeps, and colours SQL.

// state: { order?: ids, match?: ids, cols?: names, cut?: n }
export function evaluate(table, state = {}) {
  const order = state.order ?? table.rows.map((row) => row.id);
  let ids = state.match ? order.filter((id) => state.match.includes(id)) : [...order];
  if (state.cut != null) ids = ids.slice(0, state.cut);
  const cols = state.cols ?? table.columns;
  const byId = new Map(table.rows.map((row) => [row.id, row]));
  return { ids, cols, rows: ids.map((id) => byId.get(id)) };
}

const KEYWORDS = new Set(
  'SELECT FROM WHERE AND OR NOT IN IS NULL AS ORDER BY GROUP HAVING LIMIT OFFSET ASC DESC JOIN LEFT RIGHT INNER OUTER ON WITH DISTINCT CASE WHEN THEN ELSE END'.split(' '),
);
const FUNCTIONS = new Set('COUNT SUM AVG MIN MAX ROW_NUMBER RANK COALESCE'.split(' '));

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function highlightSQL(line) {
  // a -- comment (outside a string) runs to the end of the line
  const at = line.indexOf('--');
  if (at >= 0 && (line.slice(0, at).split("'").length - 1) % 2 === 0) {
    return `${highlightSQL(line.slice(0, at))}<span class="tok-com">${esc(line.slice(at))}</span>`;
  }
  return line.replace(
    /('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|([^\sA-Za-z0-9_']+)|(\s+)/g,
    (match, str, num, word, punc) => {
      if (str) return `<span class="tok-str">${esc(str)}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      if (word) {
        const upper = word.toUpperCase();
        if (KEYWORDS.has(upper)) return `<span class="tok-kw">${word}</span>`;
        if (FUNCTIONS.has(upper)) return `<span class="tok-fn">${word}</span>`;
        return word;
      }
      if (punc) return `<span class="tok-punc">${esc(punc)}</span>`;
      return match;
    },
  );
}
