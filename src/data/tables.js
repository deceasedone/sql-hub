// The saved tables every lesson, walkthrough and problem reuses.
// Small on purpose (6–12 rows) so a whole table fits on screen, with a few
// planted edge cases: a NULL city, customers with no orders, an order whose
// customer doesn't exist, an employee with no department, a department with
// no employees.

export const TABLES = [
  {
    name: 'customers',
    about: 'People who signed up. Farah has no city (NULL); Farah and Hana have never ordered.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'name', type: 'TEXT' },
      { name: 'city', type: 'TEXT' },
      { name: 'country', type: 'TEXT' },
      { name: 'plan', type: 'TEXT' },
      { name: 'signup_date', type: 'TEXT' },
    ],
    rows: [
      [1, 'Asha', 'Pune', 'India', 'pro', '2024-01-15'],
      [2, 'Ben', 'Leeds', 'UK', 'free', '2024-02-03'],
      [3, 'Chen', 'Pune', 'India', 'free', '2024-02-20'],
      [4, 'Dara', 'Oslo', 'Norway', 'pro', '2024-03-11'],
      [5, 'Eli', 'Leeds', 'UK', 'team', '2024-03-28'],
      [6, 'Farah', null, 'UAE', 'free', '2024-04-09'],
      [7, 'Gus', 'Austin', 'USA', 'pro', '2024-05-02'],
      [8, 'Hana', 'Austin', 'USA', 'free', '2024-05-19'],
    ],
  },
  {
    name: 'orders',
    about: 'One row per order. Order 108 points at customer 9, who does not exist.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'customer_id', type: 'INTEGER', key: 'FK', ref: 'customers.id' },
      { name: 'order_date', type: 'TEXT' },
      { name: 'status', type: 'TEXT' },
      { name: 'amount', type: 'REAL' },
    ],
    rows: [
      [101, 1, '2024-02-01', 'shipped', 120],
      [102, 2, '2024-02-10', 'shipped', 40],
      [103, 1, '2024-03-05', 'returned', 75.5],
      [104, 3, '2024-03-07', 'shipped', 210],
      [105, 4, '2024-03-15', 'pending', 60],
      [106, 5, '2024-04-02', 'shipped', 330],
      [107, 3, '2024-04-18', 'shipped', 90],
      [108, 9, '2024-04-20', 'shipped', 55],
      [109, 7, '2024-05-06', 'cancelled', 150],
      [110, 1, '2024-05-21', 'shipped', 95],
    ],
  },
  {
    name: 'products',
    about: 'The catalogue: six products in three categories.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'name', type: 'TEXT' },
      { name: 'category', type: 'TEXT' },
      { name: 'price', type: 'REAL' },
    ],
    rows: [
      [1, 'Notebook', 'Stationery', 4.5],
      [2, 'Pen set', 'Stationery', 12],
      [3, 'Desk lamp', 'Home', 35],
      [4, 'Headphones', 'Electronics', 89],
      [5, 'Keyboard', 'Electronics', 49],
      [6, 'Mug', 'Home', 9],
    ],
  },
  {
    name: 'order_items',
    about: 'Which products are in which order. The key is (order_id, product_id).',
    columns: [
      { name: 'order_id', type: 'INTEGER', key: 'PK', ref: 'orders.id' },
      { name: 'product_id', type: 'INTEGER', key: 'PK', ref: 'products.id' },
      { name: 'qty', type: 'INTEGER' },
    ],
    rows: [
      [101, 4, 1], [101, 1, 3], [102, 2, 2], [103, 3, 1], [103, 6, 2], [104, 4, 2],
      [105, 5, 1], [106, 4, 3], [106, 3, 2], [107, 6, 4], [109, 5, 1], [110, 1, 5],
    ],
  },
  {
    name: 'employees',
    about: 'Staff with a manager_id pointing back into the same table. Tara has no department.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'name', type: 'TEXT' },
      { name: 'dept_id', type: 'INTEGER', key: 'FK', ref: 'departments.id' },
      { name: 'manager_id', type: 'INTEGER', key: 'FK', ref: 'employees.id' },
      { name: 'salary', type: 'INTEGER' },
      { name: 'hire_date', type: 'TEXT' },
    ],
    rows: [
      [1, 'Maya', 1, null, 180000, '2018-03-01'],
      [2, 'Noah', 1, 1, 140000, '2019-07-15'],
      [3, 'Omar', 1, 2, 120000, '2021-01-10'],
      [4, 'Priya', 2, 1, 135000, '2020-05-20'],
      [5, 'Quinn', 2, 4, 110000, '2022-02-14'],
      [6, 'Rosa', 3, 1, 95000, '2019-11-03'],
      [7, 'Sam', 3, 6, 70000, '2023-06-01'],
      [8, 'Tara', null, 6, 65000, '2024-01-08'],
    ],
  },
  {
    name: 'departments',
    about: 'Four departments. Legal has nobody in it yet.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'name', type: 'TEXT' },
      { name: 'budget', type: 'INTEGER' },
    ],
    rows: [
      [1, 'Engineering', 900000],
      [2, 'Data', 500000],
      [3, 'Sales', 300000],
      [4, 'Legal', 150000],
    ],
  },
  {
    name: 'events',
    about: 'Product analytics: each visit, signup and purchase by user, with a timestamp.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'user_id', type: 'INTEGER' },
      { name: 'event', type: 'TEXT' },
      { name: 'ts', type: 'TEXT' },
    ],
    rows: [
      [1, 1, 'visit', '2024-06-01 09:00'],
      [2, 1, 'signup', '2024-06-01 09:05'],
      [3, 1, 'purchase', '2024-06-02 10:00'],
      [4, 2, 'visit', '2024-06-01 11:00'],
      [5, 2, 'signup', '2024-06-01 11:20'],
      [6, 3, 'visit', '2024-06-02 08:30'],
      [7, 4, 'visit', '2024-06-02 14:00'],
      [8, 4, 'signup', '2024-06-03 09:10'],
      [9, 4, 'purchase', '2024-06-03 09:45'],
      [10, 5, 'visit', '2024-06-03 16:00'],
      [11, 3, 'visit', '2024-06-04 08:00'],
      [12, 5, 'signup', '2024-06-04 12:00'],
    ],
  },
  {
    name: 'docs',
    about: 'Help-centre articles with a toy 3-number embedding (e1, e2, e3) and a JSON meta column. Used for search and AI lessons.',
    columns: [
      { name: 'id', type: 'INTEGER', key: 'PK' },
      { name: 'title', type: 'TEXT' },
      { name: 'topic', type: 'TEXT' },
      { name: 'e1', type: 'REAL' },
      { name: 'e2', type: 'REAL' },
      { name: 'e3', type: 'REAL' },
      { name: 'meta', type: 'TEXT' },
    ],
    rows: [
      [1, 'Reset your password', 'account', 0.9, 0.1, 0.0, '{"views":120,"lang":"en"}'],
      [2, 'Change billing email', 'billing', 0.6, 0.7, 0.1, '{"views":45,"lang":"en"}'],
      [3, 'Refund policy', 'billing', 0.1, 0.9, 0.2, '{"views":310,"lang":"en"}'],
      [4, 'Two-factor login', 'account', 0.8, 0.0, 0.3, '{"views":88,"lang":"de"}'],
      [5, 'Export your data', 'data', 0.2, 0.2, 0.9, '{"views":27,"lang":"en"}'],
      [6, 'Delete account', 'account', 0.7, 0.3, 0.4, '{"views":64,"lang":"fr"}'],
    ],
  },
];

export const tableByName = new Map(TABLES.map((t) => [t.name, t]));

const literal = (v) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

function createStatement(t) {
  const pk = t.columns.filter((c) => c.key === 'PK').map((c) => c.name);
  const defs = t.columns.map((c) => {
    let def = `${c.name} ${c.type}`;
    if (pk.length === 1 && c.key === 'PK') def += ' PRIMARY KEY';
    if (c.ref && !(pk.length > 1 && c.key === 'PK')) def += ` REFERENCES ${c.ref.replace('.', '(')})`;
    return def;
  });
  if (pk.length > 1) defs.push(`PRIMARY KEY (${pk.join(', ')})`);
  return `CREATE TABLE ${t.name} (\n  ${defs.join(',\n  ')}\n);`;
}

export const createSQL = (t) => createStatement(t);

// One script that builds every table. Foreign keys stay unenforced (SQLite's
// default), which is what lets order 108 exist for the join lessons.
export const seedSQL = TABLES.map((t) => {
  const values = t.rows.map((row) => `(${row.map(literal).join(', ')})`).join(',\n  ');
  return `${createStatement(t)}\nINSERT INTO ${t.name} VALUES\n  ${values};`;
}).join('\n\n');
