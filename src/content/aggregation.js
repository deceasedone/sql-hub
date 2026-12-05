// Module: Aggregation (shared by every track)

const JOINED_COUNT = 'SELECT c.id AS cid, c.name, o.id AS order_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.id ORDER BY c.id, o.id';

export default {
  id: 'aggregation',
  title: 'Aggregation',
  blurb: 'Summarise many rows into totals, counts and averages.',
  lessons: [
    {
      id: 'aggregates',
      title: 'Aggregate Functions',
      minutes: 9,
      level: 'Beginner',
      summary: 'COUNT, SUM, AVG, MIN and MAX turn many rows into one.',
      concept: `
        An **aggregate** reads a whole column and returns one value. With no GROUP BY, the entire table becomes a single row.

        | Function | Returns | NULLs |
        |---|---|---|
        | \`COUNT(*)\` | number of rows | counted |
        | \`COUNT(col)\` | rows where col is not NULL | skipped |
        | \`COUNT(DISTINCT col)\` | number of different non-NULL values | skipped |
        | \`SUM(col)\` / \`AVG(col)\` | total / mean | skipped |
        | \`MIN(col)\` / \`MAX(col)\` | smallest / largest (numbers, text, dates) | skipped |

        - \`AVG\` ignores NULLs, so the average of \`10, NULL, 20\` is 15, not 10.
        - \`SUM\` of zero rows is NULL, not 0. Wrap it: \`COALESCE(SUM(amount), 0)\`.
        - \`ROUND(AVG(price), 2)\` tidies decimals.
        - You can't mix a plain column with an aggregate unless you GROUP BY it (next lesson).
      `,
      walk: {
        sql: `SELECT COUNT(*)             AS customers,
       COUNT(city)          AS with_city,
       COUNT(DISTINCT city) AS cities
FROM customers;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'Eight customers',
            text: 'One city is NULL and several repeat.',
            panels: [{ sql: 'SELECT * FROM customers', hl: ['city'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'COUNT(*) counts rows',
            text: "Every row counts, whatever's in it: **8**.",
            panels: [{ sql: 'SELECT * FROM customers', keep: '1 = 1' }],
          },
          {
            lines: [2],
            clause: 'SELECT',
            title: 'COUNT(city) skips NULL',
            text: "Farah's NULL city isn't counted: **7**.",
            panels: [{ sql: 'SELECT * FROM customers', keep: 'city IS NOT NULL', hl: ['city'] }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'COUNT(DISTINCT city) counts values',
            text: 'Seven cities, but only **4** different ones.',
            panels: [{ title: 'distinct cities', sql: 'SELECT DISTINCT city FROM customers WHERE city IS NOT NULL', hl: ['city'] }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'One row out',
            text: 'Aggregates without GROUP BY collapse the whole table into a single row.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'What is the total amount of all shipped orders?',
          answer: "SELECT SUM(amount) AS revenue\nFROM orders\nWHERE status = 'shipped';",
        },
        {
          q: 'Show the cheapest price, the most expensive price, and the average price rounded to 2 decimals.',
          answer: 'SELECT MIN(price) AS cheapest,\n       MAX(price) AS priciest,\n       ROUND(AVG(price), 2) AS avg_price\nFROM products;',
        },
        {
          q: 'How many different customers have placed an order?',
          answer: 'SELECT COUNT(DISTINCT customer_id) AS buyers\nFROM orders;',
        },
      ],
    },

    {
      id: 'count-variants',
      title: 'COUNT(*) vs COUNT(column)',
      minutes: 9,
      level: 'Intermediate',
      summary: 'Counting rows and counting values are different questions, and LEFT JOIN is where it bites.',
      concept: `
        Three COUNTs answer three different questions:

        | You write | It counts | NULLs |
        |---|---|---|
        | \`COUNT(*)\` (or \`COUNT(1)\`) | rows | counted |
        | \`COUNT(col)\` | rows where \`col\` has a value | skipped |
        | \`COUNT(DISTINCT col)\` | different values of \`col\` | skipped |

        On a tidy table they often agree, so the difference stays hidden until NULLs turn up. The classic place is a **LEFT JOIN**: a customer with no orders still produces one row, with NULL in every order column.

        - \`COUNT(*)\` counts that made-up row, so the customer "has 1 order".
        - \`COUNT(o.id)\` skips the NULL, so the customer correctly has 0.

        ### Counting only some rows
        COUNT skips NULLs, so a CASE without an ELSE counts just the rows that match:
        \`\`\`sql
        COUNT(CASE WHEN status = 'shipped' THEN 1 END) AS shipped
        \`\`\`

        > The same rule hides inside AVG: it divides by the number of non-NULL values, not by the number of rows.
      `,
      walk: {
        sql: `SELECT c.name,
       COUNT(*)    AS rows_joined,
       COUNT(o.id) AS orders
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id, c.name;`,
        steps: [
          {
            lines: [4, 5],
            clause: 'JOIN',
            title: 'LEFT JOIN keeps everyone',
            text: 'Farah and Hana have no orders, so each gets one row with NULL in `order_id`.',
            panels: [{ title: 'joined', sql: JOINED_COUNT, group: 'cid', hl: ['order_id'] }],
          },
          {
            lines: [6],
            clause: 'GROUP BY',
            title: 'One group per customer',
            text: "Asha's group has three rows and Chen's two. Everyone else has one, and for Farah and Hana that one row is the NULL row.",
            panels: [{ title: 'joined', sql: JOINED_COUNT, group: 'cid', hl: ['cid'] }],
          },
          {
            lines: [2],
            clause: 'SELECT',
            title: 'COUNT(*) counts every row',
            text: 'The NULL rows count too, so Farah and Hana each get **1**. Wrong, if the question was "how many orders?".',
            panels: [{ title: 'joined', sql: JOINED_COUNT, group: 'cid', keep: '1 = 1', hl: ['name'] }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'COUNT(o.id) skips the NULLs',
            text: 'Only rows with a real order id count, so Farah and Hana get **0**.',
            panels: [{ title: 'joined', sql: JOINED_COUNT, group: 'cid', keep: 'order_id IS NOT NULL', hl: ['order_id'] }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'Two counts, side by side',
            text: 'They agree for everyone who ordered, and differ exactly where the LEFT JOIN made up a row.',
            result: true,
            resultOpts: { key: 'name', hl: ['rows_joined', 'orders'] },
          },
        ],
      },
      problems: [
        {
          q: 'In one row, count all customers and the customers who have a city.',
          answer: 'SELECT COUNT(*) AS customers, COUNT(city) AS with_city\nFROM customers;',
        },
        {
          q: 'Count employees per department, including Legal with 0.',
          hint: 'LEFT JOIN from departments, and count a column from employees.',
          answer: 'SELECT d.name, COUNT(e.id) AS employees\nFROM departments AS d\nLEFT JOIN employees AS e ON e.dept_id = d.id\nGROUP BY d.id, d.name;',
        },
        {
          q: 'For each customer who ordered, show their total orders and their shipped orders, without a WHERE.',
          answer: "SELECT customer_id,\n       COUNT(*) AS orders,\n       COUNT(CASE WHEN status = 'shipped' THEN 1 END) AS shipped\nFROM orders\nGROUP BY customer_id;",
          why: 'A WHERE on status would drop customers with no shipped orders entirely. Counting with CASE keeps every customer and just counts fewer rows.',
        },
      ],
    },

    {
      id: 'group-by',
      title: 'GROUP BY',
      minutes: 11,
      level: 'Beginner',
      summary: 'Split rows into groups and get one summary row per group.',
      concept: `
        \`GROUP BY col\` puts rows with the same value of \`col\` into one bucket. Aggregates then run **per bucket**, and you get one output row per bucket.

        \`\`\`sql
        SELECT status, COUNT(*) AS orders
        FROM orders
        GROUP BY status;
        \`\`\`

        ### The one rule
        Every column in SELECT must either be **in the GROUP BY** or **inside an aggregate**. A group of three orders has three different \`id\`s, so \`SELECT id\` has no single answer.

        > Postgres and SQL Server reject breaking this rule. SQLite and older MySQL quietly pick a value from some row in the group. Don't rely on that.

        ### More ways to group
        - Several columns: \`GROUP BY country, plan\`, one group per combination.
        - An expression: \`GROUP BY strftime('%Y-%m', order_date)\` for a group per month.
        - NULL values form a group of their own.
      `,
      walk: {
        sql: `SELECT category,
       COUNT(*)   AS products,
       AVG(price) AS avg_price
FROM products
GROUP BY category;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'Six products',
            text: 'Three categories, two products each.',
            panels: [{ sql: 'SELECT * FROM products' }],
          },
          {
            lines: [5],
            clause: 'GROUP BY',
            title: 'Bucket by category',
            text: 'Rows with the same category go in the same group. The colours show three buckets.',
            panels: [{ sql: 'SELECT * FROM products ORDER BY category', group: 'category', hl: ['category'] }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'One row per bucket',
            text: 'COUNT and AVG run inside each bucket. Electronics: (89 + 49) / 2 = 69.',
            result: true,
            resultOpts: { key: 'category', hl: ['products', 'avg_price'] },
          },
        ],
      },
      problems: [
        {
          q: 'How many orders are there in each status?',
          answer: 'SELECT status, COUNT(*) AS orders\nFROM orders\nGROUP BY status;',
        },
        {
          q: 'How much has each customer spent on shipped orders? Biggest spender first.',
          answer: "SELECT customer_id, SUM(amount) AS spent\nFROM orders\nWHERE status = 'shipped'\nGROUP BY customer_id\nORDER BY spent DESC;",
          ordered: true,
        },
        {
          q: 'Count customers for every country and plan combination.',
          answer: 'SELECT country, plan, COUNT(*) AS customers\nFROM customers\nGROUP BY country, plan;',
        },
        {
          q: 'Count orders per month, in month order.',
          hint: "`strftime('%Y-%m', order_date)` gives '2024-03'.",
          answer: "SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS orders\nFROM orders\nGROUP BY month\nORDER BY month;",
          ordered: true,
        },
      ],
    },

    {
      id: 'having',
      title: 'HAVING vs WHERE',
      minutes: 9,
      level: 'Beginner',
      summary: 'Filter rows before grouping, filter groups after.',
      concept: `
        Both clauses filter. The difference is **when**:

        | | WHERE | HAVING |
        |---|---|---|
        | runs | before GROUP BY | after GROUP BY |
        | tests | each row | each group |
        | can use aggregates? | no | yes |

        You can use both in one query: WHERE trims rows first, then HAVING trims the groups built from what's left.

        > If a condition doesn't need an aggregate, put it in WHERE. Fewer rows get grouped, so the query does less work.
      `,
      walk: {
        sql: `SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS total
FROM orders
WHERE status <> 'cancelled'
GROUP BY customer_id
HAVING COUNT(*) >= 2;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'All orders',
            text: 'Ten rows.',
            panels: [{ sql: 'SELECT * FROM orders' }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'WHERE drops a row',
            text: 'The cancelled order goes before any grouping.',
            panels: [{ sql: 'SELECT * FROM orders', keep: "status <> 'cancelled'", hl: ['status'] }],
          },
          {
            lines: [4],
            clause: 'GROUP BY',
            title: 'Group by customer',
            text: 'Six groups. Customer 1 has three orders, customer 3 has two, the rest have one each.',
            panels: [{ sql: "SELECT * FROM orders WHERE status <> 'cancelled' ORDER BY customer_id", group: 'customer_id', hl: ['customer_id'] }],
          },
          {
            lines: [5],
            clause: 'HAVING',
            title: 'HAVING drops groups',
            text: 'Only groups with two or more orders stay.',
            panels: [{ sql: "SELECT customer_id, COUNT(*) AS orders, SUM(amount) AS total FROM orders WHERE status <> 'cancelled' GROUP BY customer_id", key: 'customer_id', keep: 'orders >= 2', hl: ['orders'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'The repeat customers',
            text: 'Two customers ordered at least twice.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'Which categories have an average price above 20?',
          answer: 'SELECT category, AVG(price) AS avg_price\nFROM products\nGROUP BY category\nHAVING AVG(price) > 20;',
        },
        {
          q: 'Which countries have at least two customers?',
          answer: 'SELECT country, COUNT(*) AS customers\nFROM customers\nGROUP BY country\nHAVING COUNT(*) >= 2;',
        },
        {
          q: 'Ignoring anyone hired after 2022, which `dept_id`s pay more than 250000 in total salary?',
          hint: 'The hire-date rule is about rows; the total is about groups.',
          answer: "SELECT dept_id, SUM(salary) AS payroll\nFROM employees\nWHERE hire_date <= '2022-12-31'\nGROUP BY dept_id\nHAVING SUM(salary) > 250000;",
        },
      ],
    },

    {
      id: 'case',
      title: 'CASE Expressions',
      minutes: 10,
      level: 'Intermediate',
      summary: 'If/then logic inside a query, and conditional totals.',
      concept: `
        \`CASE\` returns a value based on conditions, like if / else-if / else:

        \`\`\`sql
        CASE
          WHEN amount >= 200 THEN 'large'
          WHEN amount >= 100 THEN 'medium'
          ELSE 'small'
        END
        \`\`\`

        - Conditions are checked **top to bottom; the first true one wins**. Order them from most to least specific.
        - With no ELSE, unmatched rows get NULL.
        - A short form compares one value: \`CASE plan WHEN 'pro' THEN 1 WHEN 'team' THEN 2 ELSE 3 END\`.
        - CASE works anywhere a value does: SELECT, WHERE, ORDER BY, GROUP BY, and inside aggregates.

        ### Conditional aggregation
        Put CASE inside SUM or COUNT to total only some rows. This is how you turn rows into columns (a pivot):

        \`\`\`sql
        SELECT SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped_revenue
        FROM orders;
        \`\`\`

        > Postgres also has \`COUNT(*) FILTER (WHERE status = 'shipped')\`, which does the same thing more readably.
      `,
      walk: {
        sql: `SELECT id, amount,
       CASE
         WHEN amount >= 200 THEN 'large'
         WHEN amount >= 100 THEN 'medium'
         ELSE 'small'
       END AS size
FROM orders;`,
        steps: [
          {
            lines: [7],
            clause: 'FROM',
            title: 'Ten orders',
            text: 'Amounts from 40 to 330.',
            panels: [{ sql: 'SELECT id, amount FROM orders', hl: ['amount'] }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: "First WHEN: 'large'",
            text: 'Every row is checked against the first condition. Two orders are 200 or more.',
            panels: [{ sql: 'SELECT id, amount FROM orders', keep: 'amount >= 200', hl: ['amount'] }],
          },
          {
            lines: [4],
            clause: 'SELECT',
            title: "Second WHEN: 'medium'",
            text: "Only rows that didn't match yet are checked. `amount >= 100` would also be true for 210 and 330, but those were already decided.",
            panels: [{ sql: 'SELECT id, amount FROM orders', keep: 'amount >= 100 AND amount < 200', hl: ['amount'] }],
          },
          {
            lines: [5],
            clause: 'SELECT',
            title: "ELSE: 'small'",
            text: 'Everything left over.',
            panels: [{ sql: 'SELECT id, amount FROM orders', keep: 'amount < 100', hl: ['amount'] }],
          },
          {
            lines: [6],
            clause: 'SELECT',
            title: 'A new column',
            text: 'CASE produced one value per row, named `size`.',
            result: true,
            resultOpts: { group: 'size', hl: ['size'] },
          },
        ],
      },
      problems: [
        {
          q: "Label each product 'cheap' (under 10), 'mid' (10 to 50) or 'premium' (over 50).",
          answer: "SELECT name, price,\n       CASE\n         WHEN price < 10 THEN 'cheap'\n         WHEN price <= 50 THEN 'mid'\n         ELSE 'premium'\n       END AS band\nFROM products;",
        },
        {
          q: 'In one row, count shipped orders and all other orders.',
          answer: "SELECT SUM(CASE WHEN status = 'shipped' THEN 1 ELSE 0 END) AS shipped,\n       SUM(CASE WHEN status <> 'shipped' THEN 1 ELSE 0 END) AS other\nFROM orders;",
        },
        {
          q: 'List customers with pro first, then team, then free, by name within each plan.',
          answer: "SELECT name, plan\nFROM customers\nORDER BY CASE plan WHEN 'pro' THEN 1 WHEN 'team' THEN 2 ELSE 3 END,\n         name;",
          ordered: true,
        },
      ],
    },
  ],
};
