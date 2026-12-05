// Module: Subqueries & CTEs (shared by every track)

const BIG_BUYERS = 'SELECT customer_id FROM orders WHERE amount > 100';
// "__base" is the visualizer's name for the panel's own rows
const HAS_SHIPPED = "EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = __base.id AND o.status = 'shipped')";
const ORDERS_COLS = 'SELECT id, customer_id, status FROM orders';
const VIEW_SQL = "CREATE VIEW customer_revenue AS SELECT c.id, c.name, SUM(o.amount) AS revenue FROM customers AS c JOIN orders AS o ON o.customer_id = c.id WHERE o.status = 'shipped' GROUP BY c.id, c.name;";

export default {
  id: 'subqueries',
  title: 'Subqueries & CTEs',
  blurb: 'Queries inside queries, named steps with WITH, recursion and set operations.',
  lessons: [
    {
      id: 'in-exists',
      title: 'Subqueries: IN & EXISTS',
      minutes: 12,
      level: 'Intermediate',
      summary: 'Filter one table by what is (or isn\'t) in another.',
      concept: `
        A **subquery** is a query in parentheses inside another query. Its result feeds the outer query.

        ### IN: is the value in this list?
        \`\`\`sql
        SELECT name FROM customers
        WHERE id IN (SELECT customer_id FROM orders);
        \`\`\`

        ### EXISTS: is there at least one matching row?
        \`\`\`sql
        SELECT name FROM customers AS c
        WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.customer_id = c.id);
        \`\`\`
        This subquery is **correlated**: it mentions \`c.id\` from the outer query, so it's re-checked for each customer. It can stop at the first match.

        ### Why not just JOIN?
        A join repeats a customer once per order. IN / EXISTS only asks yes or no, so each customer appears once. This is called a **semi-join**.

        ### The NOT IN trap
        If the subquery returns even one NULL, \`NOT IN\` matches nothing. \`x NOT IN (1, NULL)\` is unknown, never true. Prefer \`NOT EXISTS\`, which handles NULLs the way you expect.
      `,
      walk: {
        badges: false,
        sql: `SELECT name, city
FROM customers
WHERE id IN (SELECT customer_id
             FROM orders
             WHERE amount > 100);`,
        steps: [
          {
            lines: [4, 5],
            clause: 'WHERE',
            title: 'The inner query runs first',
            text: 'It scans orders and keeps the ones over 100.',
            panels: [{ title: 'orders', sql: 'SELECT id, customer_id, amount FROM orders', keep: 'amount > 100', hl: ['amount'] }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'It returns a list',
            text: 'Just the `customer_id`s: 1, 3, 5 and 7.',
            panels: [{ title: 'subquery result', sql: BIG_BUYERS, key: 'customer_id', hl: ['customer_id'] }],
          },
          {
            lines: [2, 3],
            clause: 'WHERE',
            title: 'Each customer checks the list',
            text: '`id IN (…)` is true when the id appears in the list.',
            panels: [
              { title: 'customers', sql: 'SELECT id, name, city FROM customers', keep: `id IN (${BIG_BUYERS})`, hl: ['id'] },
              { title: 'the list', sql: BIG_BUYERS, key: 'customer_id' },
            ],
            links: { from: 0, to: 1, sql: `SELECT DISTINCT c.id, o.customer_id FROM customers c JOIN (${BIG_BUYERS}) o ON o.customer_id = c.id` },
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Each customer once',
            text: 'No duplicates, even if a customer had several big orders.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'Using `NOT EXISTS`, find customers who have never placed an order.',
          answer: 'SELECT name\nFROM customers AS c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders AS o WHERE o.customer_id = c.id\n);',
        },
        {
          q: 'List employees who work in a department with a budget over 400000.',
          answer: 'SELECT name\nFROM employees\nWHERE dept_id IN (SELECT id FROM departments WHERE budget > 400000);',
        },
        {
          q: 'Legal has no staff, yet this returns nothing. Why? Fix it.\n\n```sql\nSELECT name FROM departments\nWHERE id NOT IN (SELECT dept_id FROM employees);\n```',
          answer: 'SELECT name\nFROM departments AS d\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees AS e WHERE e.dept_id = d.id\n);',
          why: "Tara's `dept_id` is NULL, so the list contains a NULL and every `NOT IN` test becomes unknown. NOT EXISTS avoids that (so would adding `WHERE dept_id IS NOT NULL` inside).",
        },
      ],
    },

    {
      id: 'correlated',
      title: 'Correlated Subqueries & EXISTS',
      minutes: 12,
      level: 'Intermediate',
      summary: 'A subquery that is asked again for every row of the outer query.',
      concept: `
        Most subqueries run once and hand back a list or a value. A **correlated** subquery mentions a column from the outer query, so it is (logically) asked again **for every outer row**:

        \`\`\`sql
        SELECT c.name
        FROM customers AS c
        WHERE EXISTS (SELECT 1 FROM orders AS o
                      WHERE o.customer_id = c.id);   -- c.id comes from outside
        \`\`\`

        ### EXISTS and NOT EXISTS
        - \`EXISTS (…)\` is true if the subquery returns **at least one row**. What it selects doesn't matter, so \`SELECT 1\` is the convention.
        - It can stop at the first match, which is why it is often faster than counting.
        - \`NOT EXISTS (…)\` finds rows with **no** match: customers who never ordered, products never sold. Unlike \`NOT IN\`, it behaves sensibly around NULLs.

        ### Correlated values in SELECT or WHERE
        \`\`\`sql
        WHERE salary > (SELECT AVG(salary) FROM employees AS x
                        WHERE x.dept_id = e.dept_id)
        \`\`\`
        reads "earns more than the average **of their own department**".

        > "Once per row" is the logical meaning. Good databases usually rewrite it into a join behind the scenes, so it is rarely as slow as it sounds. Still check the plan on big tables.
      `,
      walk: {
        badges: false,
        sql: `SELECT c.name
FROM customers AS c
WHERE EXISTS (
  SELECT 1
  FROM orders AS o
  WHERE o.customer_id = c.id
    AND o.status = 'shipped'
);`,
        steps: [
          {
            lines: [1, 2],
            clause: 'FROM',
            title: 'Take customers one at a time',
            text: 'The outer query walks through the customers. For each one, it will ask the inner query a question.',
            panels: [{ title: 'customers', sql: 'SELECT id, name FROM customers' }],
          },
          {
            lines: [3, 4, 5, 6, 7, 8],
            clause: 'WHERE',
            title: 'Asha (id 1): any shipped orders?',
            text: 'With `c.id = 1` plugged in, the inner query finds two shipped orders. One is enough: **EXISTS is true** and Asha stays.',
            panels: [
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: 'id = 1', tag: 'checking' },
              { title: 'inner query, c.id = 1', sql: ORDERS_COLS, keep: "customer_id = 1 AND status = 'shipped'", hl: ['customer_id', 'status'] },
            ],
            links: { from: 0, to: 1, sql: "SELECT 1, id FROM orders WHERE customer_id = 1 AND status = 'shipped'" },
          },
          {
            lines: [3, 4, 5, 6, 7, 8],
            clause: 'WHERE',
            title: 'Dara (id 4): nothing shipped',
            text: "Dara's only order is still pending, so the inner query returns no rows. **EXISTS is false** and Dara is dropped.",
            panels: [
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: 'id = 4', tag: 'checking' },
              { title: 'inner query, c.id = 4', sql: ORDERS_COLS, keep: "customer_id = 4 AND status = 'shipped'", hl: ['customer_id', 'status'] },
            ],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'Every customer gets the same question',
            text: 'Four customers have a shipped order. Dara (pending), Gus (cancelled), Farah and Hana (no orders) do not.',
            panels: [
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: HAS_SHIPPED },
              { title: 'shipped orders', sql: ORDERS_COLS, keep: "status = 'shipped' AND customer_id IN (SELECT id FROM customers)", hl: ['status'] },
            ],
            links: { from: 0, to: 1, sql: "SELECT c.id, o.id FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.status = 'shipped'" },
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Each customer once',
            text: 'Asha had two shipped orders but appears once: EXISTS answers yes or no, it never multiplies rows.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'Using EXISTS, find customers with at least one order over 100.',
          answer: 'SELECT c.name\nFROM customers AS c\nWHERE EXISTS (\n  SELECT 1 FROM orders AS o\n  WHERE o.customer_id = c.id AND o.amount > 100\n);',
        },
        {
          q: 'Which products has nobody in the UK ever ordered?',
          hint: 'NOT EXISTS, with the inner query joining order_items → orders → customers.',
          answer: "SELECT p.name\nFROM products AS p\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM order_items AS oi\n  JOIN orders AS o ON o.id = oi.order_id\n  JOIN customers AS c ON c.id = o.customer_id\n  WHERE oi.product_id = p.id AND c.country = 'UK'\n);",
        },
        {
          q: 'Who earns more than the average salary of their own department?',
          answer: 'SELECT e.name, e.salary\nFROM employees AS e\nWHERE e.salary > (\n  SELECT AVG(x.salary) FROM employees AS x\n  WHERE x.dept_id = e.dept_id\n);',
          why: "Tara has no department, so her inner query compares `x.dept_id = NULL`, matches nothing, and AVG returns NULL. Comparing with NULL is unknown, so she's left out.",
        },
      ],
    },

    {
      id: 'scalar-derived',
      title: 'Scalar Subqueries & Derived Tables',
      minutes: 11,
      level: 'Intermediate',
      summary: 'Use a single computed value anywhere, or treat a query as a table.',
      concept: `
        ### Scalar subquery: one row, one column
        If a subquery returns exactly one value, use it anywhere a value fits:
        \`\`\`sql
        WHERE price > (SELECT AVG(price) FROM products)
        \`\`\`
        In SELECT it can be correlated, so it runs for each row: \`(SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id)\`. Easy to read, but on big tables a join with GROUP BY is usually faster.

        ### Derived table: a subquery in FROM
        \`\`\`sql
        SELECT AVG(total)
        FROM (SELECT customer_id, SUM(amount) AS total
              FROM orders GROUP BY customer_id) AS t;
        \`\`\`
        - The inner query becomes a temporary table and **needs an alias** (\`AS t\`).
        - It's how you aggregate an aggregate (an average of totals) or filter on an alias.
        - A CTE (next lesson) does the same with a name up front.
      `,
      walk: {
        sql: `SELECT name, price,
       price - (SELECT AVG(price) FROM products) AS vs_avg
FROM products
WHERE price > (SELECT AVG(price) FROM products);`,
        steps: [
          {
            lines: [4],
            clause: 'WHERE',
            title: 'The subquery is one number',
            text: 'Average price: 198.5 / 6 ≈ **33.08**.',
            panels: [{ title: 'scalar subquery', sql: 'SELECT AVG(price) AS avg_price FROM products', hl: ['avg_price'] }],
          },
          {
            lines: [3],
            clause: 'FROM',
            title: 'Six products',
            text: 'The outer query starts here.',
            panels: [{ sql: 'SELECT * FROM products', hl: ['price'] }],
          },
          {
            lines: [4],
            clause: 'WHERE',
            title: 'Compare each price to it',
            text: 'Three products cost more than average.',
            panels: [{ sql: 'SELECT * FROM products', keep: 'price > (SELECT AVG(price) FROM products)', hl: ['price'] }],
          },
          {
            lines: [1, 2],
            clause: 'SELECT',
            title: 'The same value in SELECT',
            text: '`vs_avg` shows how far above average each one is.',
            result: true,
            resultOpts: { hl: ['vs_avg'] },
          },
        ],
      },
      problems: [
        {
          q: 'Find orders bigger than the average order amount.',
          answer: 'SELECT *\nFROM orders\nWHERE amount > (SELECT AVG(amount) FROM orders);',
        },
        {
          q: 'List each customer with their number of orders, using a subquery in SELECT.',
          answer: 'SELECT c.name,\n       (SELECT COUNT(*) FROM orders AS o WHERE o.customer_id = c.id) AS orders\nFROM customers AS c;',
        },
        {
          q: "What is the average of each customer's total order amount?",
          hint: 'Total per customer first, then average those totals.',
          answer: 'SELECT AVG(total) AS avg_customer_total\nFROM (\n  SELECT customer_id, SUM(amount) AS total\n  FROM orders\n  GROUP BY customer_id\n) AS t;',
        },
      ],
    },

    {
      id: 'ctes',
      title: 'CTEs with WITH (and Recursion)',
      minutes: 14,
      level: 'Intermediate',
      summary: 'Name each step of a query, and walk hierarchies with recursion.',
      concept: `
        A **CTE** (common table expression) names a subquery up front so the main query reads top to bottom:

        \`\`\`sql
        WITH shipped AS (
          SELECT customer_id, SUM(amount) AS total
          FROM orders WHERE status = 'shipped'
          GROUP BY customer_id
        )
        SELECT * FROM shipped WHERE total > 100;
        \`\`\`

        - Chain several: \`WITH a AS (...), b AS (SELECT ... FROM a) SELECT ...\`.
        - Refer to a CTE as often as you like in the main query.
        - It only lives for that one statement.

        ### Recursive CTEs
        A recursive CTE refers to itself. It has two halves joined by \`UNION ALL\`:
        1. the **anchor**, the starting rows (the boss: \`manager_id IS NULL\`);
        2. the **recursive part**, which joins back to the CTE to find the next level.

        It repeats until the recursive part returns no new rows. Use it for org charts, category trees, graph paths and generating series.

        > Always make sure the recursion stops: a \`WHERE depth < 10\` guard is cheap insurance.
      `,
      walk: {
        badges: false,
        sql: `WITH shipped AS (
  SELECT customer_id, SUM(amount) AS total
  FROM orders
  WHERE status = 'shipped'
  GROUP BY customer_id
)
SELECT c.name, s.total
FROM shipped AS s
JOIN customers AS c ON c.id = s.customer_id
ORDER BY s.total DESC;`,
        steps: [
          {
            lines: [1, 2, 3, 4, 5, 6],
            clause: 'GROUP BY',
            title: 'The CTE builds a named table',
            text: '`shipped` holds one row per customer with their shipped total.',
            panels: [{ title: 'shipped', sql: "SELECT customer_id, SUM(amount) AS total FROM orders WHERE status = 'shipped' GROUP BY customer_id", key: 'customer_id', hl: ['total'] }],
          },
          {
            lines: [8, 9],
            clause: 'JOIN',
            title: 'The main query joins it like any table',
            text: 'Customer 9 has no customer row, so the inner join drops them.',
            panels: [
              { title: 'shipped', sql: "SELECT customer_id, SUM(amount) AS total FROM orders WHERE status = 'shipped' GROUP BY customer_id", key: 'customer_id', keep: 'customer_id IN (SELECT id FROM customers)' },
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: "id IN (SELECT customer_id FROM orders WHERE status = 'shipped')" },
            ],
            links: { from: 0, to: 1, sql: "SELECT DISTINCT o.customer_id, c.id FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.status = 'shipped'" },
          },
          {
            lines: [7, 10],
            clause: 'ORDER BY',
            title: 'Named, joined, sorted',
            text: 'Each step has a name, so the query reads like a recipe.',
            result: true,
          },
          {
            lines: [],
            clause: 'SELECT',
            title: 'Bonus: a recursive CTE',
            text: 'Start at Maya (no manager), then repeatedly add anyone whose manager is already in the list. `depth` counts the levels.',
            panels: [{
              role: 'result',
              title: 'org chart',
              sql: 'WITH RECURSIVE chain(id, name, depth) AS (SELECT id, name, 0 FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.id, e.name, chain.depth + 1 FROM employees e JOIN chain ON e.manager_id = chain.id) SELECT * FROM chain ORDER BY depth, id',
              group: 'depth',
              hl: ['depth'],
            }],
          },
        ],
      },
      problems: [
        {
          q: 'With a CTE, find customers whose total order amount is above the average customer total.',
          answer: 'WITH totals AS (\n  SELECT customer_id, SUM(amount) AS total\n  FROM orders\n  GROUP BY customer_id\n)\nSELECT *\nFROM totals\nWHERE total > (SELECT AVG(total) FROM totals);',
        },
        {
          q: 'Find everyone who reports to Rosa, directly or indirectly.',
          hint: "Anchor: Rosa's direct reports. Recursive part: their reports.",
          answer: "WITH RECURSIVE team(id, name) AS (\n  SELECT id, name FROM employees\n  WHERE manager_id = (SELECT id FROM employees WHERE name = 'Rosa')\n  UNION ALL\n  SELECT e.id, e.name\n  FROM employees AS e\n  JOIN team ON e.manager_id = team.id\n)\nSELECT * FROM team;",
        },
        {
          q: 'Generate the numbers 1 to 10 with a recursive CTE.',
          answer: 'WITH RECURSIVE n(x) AS (\n  SELECT 1\n  UNION ALL\n  SELECT x + 1 FROM n WHERE x < 10\n)\nSELECT x FROM n;',
          ordered: true,
        },
      ],
    },

    {
      id: 'views',
      title: 'Views',
      minutes: 10,
      level: 'Intermediate',
      summary: 'Save a query under a name and use it like a table.',
      concept: `
        A **view** is a saved query with a name. You select from it exactly as from a table:

        \`\`\`sql
        CREATE VIEW customer_revenue AS
        SELECT c.id, c.name, SUM(o.amount) AS revenue
        FROM customers c JOIN orders o ON o.customer_id = c.id
        GROUP BY c.id, c.name;

        SELECT * FROM customer_revenue WHERE revenue > 200;
        \`\`\`

        ### What a view is (and isn't)
        - It stores the **query, not the rows**. Every time you read it, the query runs again, so it is always up to date.
        - It is a **shared building block**: define "revenue" once, and every report, dashboard and teammate uses the same definition.
        - It is a **security boundary**: grant access to a view that shows only some columns or rows, not to the raw table. (Handy for BI tools and LLM agents.)
        - Unlike a CTE, it outlives the statement: it lives in the database until \`DROP VIEW\`.

        ### Materialized views
        Postgres and others also have \`CREATE MATERIALIZED VIEW\`, which **stores** the result for speed. It goes stale until you \`REFRESH MATERIALIZED VIEW\`, so use it for heavy reports that can be a little behind.

        > Simple views (one table, no GROUP BY) can often be updated through. Most real views are read-only.
      `,
      walk: {
        rail: false,
        badges: false,
        sql: `CREATE VIEW customer_revenue AS
SELECT c.id, c.name, SUM(o.amount) AS revenue
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
WHERE o.status = 'shipped'
GROUP BY c.id, c.name;

SELECT name, revenue
FROM customer_revenue
WHERE revenue > 200;`,
        steps: [
          {
            lines: [1, 2, 3, 4, 5, 6],
            title: 'CREATE VIEW stores the query',
            text: "The database now knows a **view** called `customer_revenue`. No rows were copied anywhere: only the query was saved.",
            setup: VIEW_SQL,
            panels: [{ title: 'in the database', sql: "SELECT type, name FROM sqlite_schema WHERE name = 'customer_revenue'", key: 'name', hl: ['type'] }],
          },
          {
            lines: [9],
            title: 'Read it like a table',
            text: 'Selecting from the view runs its saved query right now and returns the rows.',
            setup: VIEW_SQL,
            panels: [{ title: 'customer_revenue (view)', sql: 'SELECT * FROM customer_revenue', hl: ['revenue'] }],
          },
          {
            lines: [10],
            title: 'Filter it like a table',
            text: 'WHERE, JOIN, ORDER BY: everything works on a view.',
            setup: VIEW_SQL,
            panels: [{ title: 'customer_revenue (view)', sql: 'SELECT * FROM customer_revenue', keep: 'revenue > 200', hl: ['revenue'] }],
          },
          {
            lines: [8, 9, 10],
            title: 'The answer',
            text: 'Three customers with over 200 in shipped orders.',
            setup: VIEW_SQL,
            result: 'SELECT name, revenue FROM customer_revenue WHERE revenue > 200',
          },
          {
            lines: [],
            title: 'Always up to date',
            text: "Ben places a new shipped order of 500. Nobody refreshes anything: the next read of the view already includes it, because the query runs again.",
            setup: `${VIEW_SQL}\nINSERT INTO orders VALUES (111, 2, '2024-06-01', 'shipped', 500);`,
            panels: [{ title: 'customer_revenue (view)', sql: 'SELECT * FROM customer_revenue', keep: 'id = 2', hl: ['revenue'] }],
          },
        ],
      },
      problems: [
        {
          q: 'Create a view `active_orders` with every order that is not cancelled, then count its rows.',
          answer: "CREATE VIEW active_orders AS\nSELECT * FROM orders WHERE status <> 'cancelled';\n\nSELECT COUNT(*) AS active FROM active_orders;",
        },
        {
          q: 'Create a view `dept_payroll` with each department name, its headcount and its total salary (0 for empty departments). Then show the department with the biggest payroll.',
          answer: 'CREATE VIEW dept_payroll AS\nSELECT d.name, COUNT(e.id) AS headcount, COALESCE(SUM(e.salary), 0) AS payroll\nFROM departments AS d\nLEFT JOIN employees AS e ON e.dept_id = d.id\nGROUP BY d.id, d.name;\n\nSELECT * FROM dept_payroll ORDER BY payroll DESC LIMIT 1;',
        },
        {
          q: 'A teammate says "the view will be out of date after new orders come in". Are they right?',
          answerMd: 'Not for a normal view: it stores only the query, and every read runs it again on the current data. They would be right about a **materialized** view, which stores its result and needs `REFRESH MATERIALIZED VIEW` to catch up.',
        },
      ],
    },

    {
      id: 'set-ops',
      title: 'UNION, INTERSECT & EXCEPT',
      minutes: 9,
      level: 'Intermediate',
      summary: 'Stack results on top of each other, or compare two result sets.',
      concept: `
        Joins put tables **side by side**. Set operations stack results **on top of each other**.

        | Operator | Returns |
        |---|---|
        | \`UNION\` | rows in either result, duplicates removed |
        | \`UNION ALL\` | rows in either result, duplicates kept (faster: no de-dup step) |
        | \`INTERSECT\` | rows in both results |
        | \`EXCEPT\` | rows in the first but not the second (\`MINUS\` in Oracle) |

        - Both queries need the **same number of columns** with compatible types.
        - Output column names come from the first query.
        - One \`ORDER BY\` at the very end sorts the combined result.

        > Reach for UNION ALL by default and only use UNION when you actually need duplicates removed.
      `,
      walk: {
        badges: false,
        sql: `SELECT id FROM customers WHERE plan = 'pro'
UNION
SELECT customer_id FROM orders WHERE amount > 100;`,
        steps: [
          {
            lines: [1],
            clause: 'SELECT',
            title: 'First query: pro customers',
            text: 'Ids 1, 4 and 7.',
            panels: [{ title: 'first query', sql: "SELECT id FROM customers WHERE plan = 'pro'", group: 'id' }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'Second query: big buyers',
            text: 'Ids 1, 3, 5 and 7. Two of them overlap with the first list.',
            panels: [
              { title: 'first query', sql: "SELECT id FROM customers WHERE plan = 'pro'", group: 'id' },
              { title: 'second query', sql: 'SELECT customer_id FROM orders WHERE amount > 100', group: 'customer_id' },
            ],
          },
          {
            lines: [2],
            clause: 'DISTINCT',
            title: 'UNION ALL would keep both copies',
            text: 'Stacked, 1 and 7 appear twice (same colour).',
            panels: [{ title: 'UNION ALL', role: 'result', sql: "SELECT id FROM customers WHERE plan = 'pro' UNION ALL SELECT customer_id FROM orders WHERE amount > 100", group: 'id' }],
          },
          {
            lines: [2],
            clause: 'DISTINCT',
            title: 'UNION removes duplicates',
            text: 'Five distinct ids.',
            result: true,
            resultOpts: { group: 'id' },
          },
        ],
      },
      problems: [
        {
          q: 'Put every customer city and every customer country into one column, each value once.',
          answer: 'SELECT city AS place FROM customers WHERE city IS NOT NULL\nUNION\nSELECT country FROM customers;',
        },
        {
          q: 'Which customer ids have orders but are **not** on the pro plan?',
          answer: "SELECT customer_id FROM orders\nEXCEPT\nSELECT id FROM customers WHERE plan = 'pro';",
        },
        {
          q: 'Which free-plan customers have placed an order? Use INTERSECT.',
          answer: "SELECT id FROM customers WHERE plan = 'free'\nINTERSECT\nSELECT customer_id FROM orders;",
        },
      ],
    },
  ],
};
