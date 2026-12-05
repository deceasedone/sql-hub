// A short fingerprint of what a table *shows* (title, columns, cell values),
// ignoring the hidden __keep / __grp markers. Two steps with the same
// fingerprint show the same table, so the step can be animated in place.

export function hashStr(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function tableSig(res, title = '') {
  if (res.error) return '';
  const show = res.columns.map((c) => !c.startsWith('__'));
  return hashStr(JSON.stringify([title, res.columns.filter((_, i) => show[i]), res.rows.map((r) => r.filter((_, i) => show[i]))]));
}
