// Module: Joins (shared by every track)

const OI_KEY = "oi.order_id || '-' || oi.product_id";

export default {
  id: 'joins',
  title: 'Joins',
  blurb: 'Match rows across tables: inner, outer, self and many-to-many.',
  lessons: [
    {
      id: 'inner-join',
      title: 'INNER JOIN',
      minutes: 12,
      level: 'Beginner',
      summary: 'Combine two tables by matching a column in one with a column in the other.',
      concept: `
        Data is split across tables on purpose: an order stores \`customer_id\`, not the customer's name. A **join** puts the pieces back together.

        \`\`\`sql
        SELECT o.id, c.name
        FROM orders AS o
        JOIN customers AS c
          ON c.id = o.customer_id;
        \`\`\`

        - \`ON\` says which rows belong together. Here, an order matches the customer whose \`id\` equals its \`customer_id\`.
        - \`JOIN\` means \`INNER JOIN\`: **only rows with a match on both sides** survive. Unmatched rows disappear from both tables.
        - \`AS o\` gives the table a short alias. Prefix columns with it (\`o.id\`, \`c.id\`) whenever both tables have a column of that name.
        - One order matches one customer, but one customer can match many orders, so the customer's details repeat on each of their orders.

        > Join on keys: a **foreign key** (\`orders.customer_id\`) pointing at a **primary key** (\`customers.id\`).
      `,
      walk: {
        sql: `SELECT o.id, o.amount, c.name
FROM orders AS o
JOIN customers AS c
  ON c.id = o.customer_id;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Start with orders',
            text: 'Each order knows only a `customer_id`.',
            panels: [{ title: 'orders', sql: 'SELECT id, customer_id, amount FROM orders', hl: ['customer_id'] }],
          },
          {
            lines: [3],
            clause: 'JOIN',
            title: 'Bring in customers',
            text: 'The second table. Nothing is matched yet.',
            panels: [
              { title: 'orders', sql: 'SELECT id, customer_id, amount FROM orders', hl: ['customer_id'] },
              { title: 'customers', sql: 'SELECT id, name FROM customers', hl: ['id'] },
            ],
          },
          {
            lines: [4],
            clause: 'JOIN',
            title: 'ON matches the rows',
            text: 'Each order finds the customer with that id. Order **108** points at customer 9, who doesn\'t exist. **Farah** and **Hana** have no orders. INNER JOIN drops all three.',
            panels: [
              { title: 'orders', sql: 'SELECT id, customer_id, amount FROM orders', keep: 'customer_id IN (SELECT id FROM customers)', hl: ['customer_id'] },
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: 'id IN (SELECT customer_id FROM orders)', hl: ['id'] },
            ],
            links: { from: 0, to: 1, sql: 'SELECT o.id, c.id FROM orders o JOIN customers c ON c.id = o.customer_id' },
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'One row per match',
            text: "Nine matched pairs. Asha appears three times, once for each of her orders.",
            result: true,
            resultOpts: { group: 'name', hl: ['name'] },
          },
        ],
      },
      problems: [
        {
          q: "Show each order's id with the customer's country.",
          answer: 'SELECT o.id, c.country\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id;',
        },
        {
          q: 'List each employee with their department name.',
          answer: 'SELECT e.name, d.name AS department\nFROM employees AS e\nJOIN departments AS d ON d.id = e.dept_id;',
          why: 'Tara has no department, so the inner join leaves her out. The next lesson shows how to keep her.',
        },
        {
          q: 'Total shipped revenue per customer country.',
          answer: "SELECT c.country, SUM(o.amount) AS revenue\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id\nWHERE o.status = 'shipped'\nGROUP BY c.country;",
        },
      ],
    },

    {
      id: 'left-join',
      title: 'LEFT JOIN & Missing Rows',
      minutes: 12,
      level: 'Intermediate',
      summary: 'Keep every row from one side, and find rows with no match.',
      concept: `
        \`LEFT JOIN\` keeps **every row of the left table**. Where there's no match on the right, the right-hand columns are filled with NULL.

        ### The anti-join: "which rows have no match?"
        \`\`\`sql
        SELECT c.name
        FROM customers AS c
        LEFT JOIN orders AS o ON o.customer_id = c.id
        WHERE o.id IS NULL;      -- customers with no orders
        \`\`\`
        \`NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)\` does the same and is often clearer.

        ### Two traps
        - **A filter on the right table in WHERE undoes the LEFT JOIN.** \`WHERE o.status = 'shipped'\` drops the NULL rows, so it behaves like an inner join. Put that condition in \`ON\` instead.
        - **Count the right table's column, not \`*\`.** After a LEFT JOIN a customer with no orders still has one row, so \`COUNT(*)\` says 1. \`COUNT(o.id)\` says 0.
      `,
      walk: {
        sql: `SELECT c.name, o.id AS order_id
FROM customers AS c
LEFT JOIN orders AS o
  ON o.customer_id = c.id
WHERE o.id IS NULL;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Every customer',
            text: 'The left table. LEFT JOIN promises to keep all eight.',
            panels: [{ title: 'customers', sql: 'SELECT id, name FROM customers' }],
          },
          {
            lines: [3, 4],
            clause: 'JOIN',
            title: 'Match orders to customers',
            text: 'Customers with orders link to each one. **Farah** and **Hana** link to nothing, but they stay because they are on the left.',
            panels: [
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: '1 = 1' },
              { title: 'orders', sql: 'SELECT id, customer_id FROM orders', keep: 'customer_id IN (SELECT id FROM customers)', hl: ['customer_id'] },
            ],
            links: { from: 0, to: 1, sql: 'SELECT c.id, o.id FROM customers c JOIN orders o ON o.customer_id = c.id' },
          },
          {
            lines: [3, 4],
            clause: 'JOIN',
            title: 'NULLs fill the gaps',
            text: 'The joined rows: 9 matches plus 2 customers with NULL in every order column.',
            panels: [{ title: 'after LEFT JOIN', sql: 'SELECT c.name, o.id AS order_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id', hl: ['order_id'] }],
          },
          {
            lines: [5],
            clause: 'WHERE',
            title: 'Keep only the gaps',
            text: '`o.id IS NULL` is only true where nothing matched.',
            panels: [{ title: 'after LEFT JOIN', sql: 'SELECT c.name, o.id AS order_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id', keep: 'order_id IS NULL', hl: ['order_id'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Customers who never ordered',
            text: 'A classic report: sign-ups who never bought.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'List every customer with how many orders they placed, including those with zero.',
          hint: 'Count a column from the orders side.',
          answer: 'SELECT c.name, COUNT(o.id) AS orders\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name;',
          why: '`COUNT(*)` would give Farah and Hana 1, because the LEFT JOIN still produces a row for them.',
        },
        {
          q: 'Which departments have no employees?',
          answer: 'SELECT d.name\nFROM departments AS d\nLEFT JOIN employees AS e ON e.dept_id = d.id\nWHERE e.id IS NULL;',
        },
        {
          q: 'List all customers with their **shipped** orders, still including customers who have none.',
          hint: 'Where does the status test go?',
          answer: "SELECT c.name, o.id AS order_id\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON o.customer_id = c.id\n AND o.status = 'shipped';",
          why: "With `WHERE o.status = 'shipped'`, customers without a shipped order would get NULL status and be filtered out. In `ON`, the test only decides which orders match.",
        },
      ],
    },

    {
      id: 'multi-join',
      title: 'Joining Three or More Tables',
      minutes: 12,
      level: 'Intermediate',
      summary: 'Follow a chain of keys: orders → order_items → products.',
      concept: `
        Each JOIN adds one table to the rows you already have. Chain them to follow keys across the schema.

        ### Many-to-many needs a bridge
        An order holds many products and a product appears in many orders. Neither table can hold that, so \`order_items\` sits between them: one row per (order, product) pair.

        \`\`\`
        orders.id ─< order_items.order_id
                     order_items.product_id >─ products.id
        \`\`\`

        - Joins run left to right: \`orders\` + \`order_items\`, then that result + \`products\`.
        - Prefix every column with its table alias. With three tables, \`id\` alone is ambiguous.
        - The row count follows the most detailed table: one row per order **item**, not per order.
      `,
      walk: {
        sql: `SELECT o.id AS order_id, p.name, oi.qty
FROM orders AS o
JOIN order_items AS oi ON oi.order_id = o.id
JOIN products AS p ON p.id = oi.product_id
WHERE o.customer_id = 1;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Orders',
            text: 'The starting table.',
            panels: [{ title: 'orders', sql: 'SELECT id, customer_id FROM orders', hl: ['id'] }],
          },
          {
            lines: [3],
            clause: 'JOIN',
            title: 'Orders → order items',
            text: 'Each order fans out to its items. Order 108 has no items, so it drops.',
            panels: [
              { title: 'orders', sql: 'SELECT id, customer_id FROM orders', keep: 'id IN (SELECT order_id FROM order_items)', hl: ['id'] },
              { title: 'order_items', sql: 'SELECT * FROM order_items', key: ['order_id', 'product_id'], hl: ['order_id'] },
            ],
            links: { from: 0, to: 1, sql: `SELECT o.id, ${OI_KEY} FROM orders o JOIN order_items oi ON oi.order_id = o.id` },
          },
          {
            lines: [4],
            clause: 'JOIN',
            title: 'Order items → products',
            text: 'Each item looks up its product. Now every row knows a product name.',
            panels: [
              { title: 'order_items', sql: 'SELECT * FROM order_items', key: ['order_id', 'product_id'], hl: ['product_id'] },
              { title: 'products', sql: 'SELECT id, name FROM products', hl: ['id'] },
            ],
            links: { from: 0, to: 1, sql: `SELECT ${OI_KEY}, p.id FROM order_items oi JOIN products p ON p.id = oi.product_id` },
          },
          {
            lines: [5],
            clause: 'WHERE',
            title: 'Keep customer 1',
            text: 'All twelve joined rows are tested; Asha owns five of them.',
            panels: [{ title: 'joined', sql: 'SELECT o.id AS order_id, o.customer_id, p.name, oi.qty FROM orders o JOIN order_items oi ON oi.order_id = o.id JOIN products p ON p.id = oi.product_id', keep: 'customer_id = 1', hl: ['customer_id'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: "Asha's basket",
            text: 'One row per item across her three orders.',
            result: true,
            resultOpts: { group: 'order_id' },
          },
        ],
      },
      problems: [
        {
          q: 'Which products has Chen bought? List each name once.',
          answer: "SELECT DISTINCT p.name\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.id\nJOIN order_items AS oi ON oi.order_id = o.id\nJOIN products AS p ON p.id = oi.product_id\nWHERE c.name = 'Chen';",
        },
        {
          q: 'How many units were sold in each product category?',
          answer: 'SELECT p.category, SUM(oi.qty) AS units\nFROM order_items AS oi\nJOIN products AS p ON p.id = oi.product_id\nGROUP BY p.category;',
        },
        {
          q: 'List every order item with `line_total` = qty × price, biggest first.',
          answer: 'SELECT oi.order_id, p.name, oi.qty * p.price AS line_total\nFROM order_items AS oi\nJOIN products AS p ON p.id = oi.product_id\nORDER BY line_total DESC;',
          ordered: true,
        },
      ],
    },

    {
      id: 'self-join',
      title: 'Self Joins',
      minutes: 10,
      level: 'Intermediate',
      summary: 'Join a table to itself, for managers, pairs and comparisons.',
      concept: `
        A table can point at itself: \`employees.manager_id\` holds the \`id\` of another employee. To read both people side by side, join the table to itself under **two aliases**.

        \`\`\`sql
        FROM employees AS e          -- the employee
        LEFT JOIN employees AS m     -- their manager
          ON m.id = e.manager_id
        \`\`\`

        - The aliases make it two separate copies as far as the query is concerned.
        - Use LEFT JOIN to keep the person at the top, who has no manager.
        - To find pairs within one table (two customers in the same city) join on the shared value and add \`a.id < b.id\`, so each pair appears once and nobody pairs with themselves.
        - Walking a whole hierarchy (manager's manager's manager…) needs a recursive CTE, covered later.
      `,
      walk: {
        sql: `SELECT e.name AS employee, m.name AS manager
FROM employees AS e
LEFT JOIN employees AS m
  ON m.id = e.manager_id;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Employees as e',
            text: 'Each row has a `manager_id` pointing back into this same table.',
            panels: [{ title: 'employees e', sql: 'SELECT id, name, manager_id FROM employees', hl: ['manager_id'] }],
          },
          {
            lines: [3, 4],
            clause: 'JOIN',
            title: 'The same table again, as m',
            text: 'Each employee links to their manager. Four people manage someone.',
            panels: [
              { title: 'employees e', sql: 'SELECT id, name, manager_id FROM employees', keep: '1 = 1', hl: ['manager_id'] },
              { title: 'employees m', sql: 'SELECT id, name FROM employees', keep: 'id IN (SELECT manager_id FROM employees)', hl: ['id'] },
            ],
            links: { from: 0, to: 1, sql: 'SELECT e.id, m.id FROM employees e JOIN employees m ON m.id = e.manager_id' },
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Employee beside manager',
            text: "Maya has no manager. LEFT JOIN keeps her, with NULL.",
            result: true,
            resultOpts: { group: 'manager', hl: ['manager'] },
          },
        ],
      },
      problems: [
        {
          q: "Who earns at least 80% of their manager's salary?",
          answer: 'SELECT e.name, e.salary, m.name AS manager, m.salary AS manager_salary\nFROM employees AS e\nJOIN employees AS m ON m.id = e.manager_id\nWHERE e.salary >= 0.8 * m.salary;',
        },
        {
          q: 'How many direct reports does each manager have?',
          answer: 'SELECT m.name AS manager, COUNT(*) AS reports\nFROM employees AS e\nJOIN employees AS m ON m.id = e.manager_id\nGROUP BY m.id, m.name;',
        },
        {
          q: 'List every pair of customers who live in the same city, each pair once.',
          answer: 'SELECT a.name, b.name, a.city\nFROM customers AS a\nJOIN customers AS b\n  ON a.city = b.city\n AND a.id < b.id;',
          why: '`a.id < b.id` stops both (Asha, Chen) and (Chen, Asha), and stops anyone pairing with themselves.',
        },
      ],
    },

    {
      id: 'join-types',
      title: 'Join Types & the Fan-out Trap',
      minutes: 14,
      level: 'Advanced',
      summary: 'RIGHT, FULL and CROSS joins, and why joins can silently double your totals.',
      concept: `
        | Join | Keeps |
        |---|---|
        | \`INNER JOIN\` | only matched pairs |
        | \`LEFT JOIN\` | all left rows + matches |
        | \`RIGHT JOIN\` | all right rows + matches (a LEFT JOIN written backwards) |
        | \`FULL OUTER JOIN\` | everything from both sides, NULL where unmatched |
        | \`CROSS JOIN\` | every left row paired with every right row (a × b rows) |

        ### Fan-out: the most common silent bug
        Joining a one-to-many relationship repeats the "one" side once per match. Sum a column from the "one" side after that and you count it several times.

        - orders → order_items: an order with 2 items appears twice, so \`SUM(o.amount)\` counts it twice.
        - **Fix:** aggregate each many-side table *before* joining (in a subquery or CTE), then join the small results.
        - \`COUNT(DISTINCT …)\` fixes counts but not sums.

        > Sanity check: when a join changes the row count unexpectedly, compare \`COUNT(*)\` before and after.
      `,
      walk: {
        sql: `SELECT c.name,
       SUM(o.amount)        AS spent,
       COUNT(oi.product_id) AS items
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
JOIN order_items AS oi ON oi.order_id = o.id
WHERE c.id = 1
GROUP BY c.name;`,
        steps: [
          {
            lines: [4, 5],
            clause: 'JOIN',
            title: 'Asha and her orders',
            text: 'Three orders that add up to **290.5**. (Showing customer 1 only.)',
            panels: [{ title: 'customers × orders', sql: 'SELECT c.name, o.id AS order_id, o.amount FROM customers c JOIN orders o ON o.customer_id = c.id WHERE c.id = 1', hl: ['amount'] }],
          },
          {
            lines: [6],
            clause: 'JOIN',
            title: 'Adding items repeats the amount',
            text: 'Orders 101 and 103 have two items each, so their amounts now appear **twice**.',
            panels: [{ title: '× order_items', sql: 'SELECT c.name, o.id AS order_id, o.amount, oi.product_id FROM customers c JOIN orders o ON o.customer_id = c.id JOIN order_items oi ON oi.order_id = o.id WHERE c.id = 1', group: 'order_id', hl: ['amount'] }],
          },
          {
            lines: [2, 3, 8],
            clause: 'GROUP BY',
            title: 'The total is inflated',
            text: "SUM adds every repeated amount: **486** instead of 290.5. The item count of 5 is right.",
            result: true,
            resultOpts: { hl: ['spent'] },
          },
          {
            lines: [],
            clause: 'SELECT',
            title: 'Fix: aggregate before joining',
            text: 'Count items per order first, so each order is one row when it meets the orders table.',
            panels: [{
              role: 'result',
              title: 'fixed',
              sql: 'WITH items AS (SELECT order_id, COUNT(*) AS n FROM order_items GROUP BY order_id) SELECT c.name, SUM(o.amount) AS spent, SUM(i.n) AS items FROM customers c JOIN orders o ON o.customer_id = c.id LEFT JOIN items i ON i.order_id = o.id WHERE c.id = 1 GROUP BY c.name',
              hl: ['spent'],
            }],
          },
        ],
      },
      problems: [
        {
          q: 'How many rows does a CROSS JOIN of customers and products produce?',
          answer: 'SELECT COUNT(*) AS combos\nFROM customers\nCROSS JOIN products;',
          why: '8 customers × 6 products = 48.',
        },
        {
          q: 'List order ids and customer names, keeping unmatched rows from **both** tables.',
          answer: 'SELECT o.id AS order_id, c.name\nFROM orders AS o\nFULL OUTER JOIN customers AS c ON c.id = o.customer_id;',
          why: 'Order 108 appears with no name; Farah and Hana appear with no order.',
        },
        {
          q: 'This returns 1696, but the orders that have items only add up to 1170.5. Why? Fix it so each order is summed once.\n\n```sql\nSELECT SUM(o.amount)\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.id;\n```',
          answer: 'SELECT SUM(amount) AS total\nFROM orders\nWHERE id IN (SELECT order_id FROM order_items);',
          why: 'Each order is repeated once per item before summing. Testing membership with IN (or EXISTS) keeps one row per order.',
        },
      ],
    },
  ],
};
