// Module: Subqueries & CTEs (shared by every track)

const BIG_BUYERS = 'SELECT customer_id FROM orders WHERE amount > 100';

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
