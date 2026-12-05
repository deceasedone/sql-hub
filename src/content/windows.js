// Module: Window Functions (shared by every track)

const RANKED = 'SELECT name, dept_id, salary, ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rn FROM employees WHERE dept_id IS NOT NULL';

export default {
  id: 'windows',
  title: 'Window Functions',
  blurb: 'Calculate across related rows without collapsing them: ranks, running totals, previous values.',
  lessons: [
    {
      id: 'window-basics',
      title: 'OVER & PARTITION BY',
      minutes: 12,
      level: 'Intermediate',
      summary: 'Aggregates that keep every row.',
      concept: `
        GROUP BY collapses rows: five orders become one total. A **window function** computes the same kind of value but **keeps every row**, writing the result next to each one.

        \`\`\`sql
        SUM(amount) OVER (PARTITION BY customer_id)
        \`\`\`

        - \`OVER (...)\` makes it a window function. Empty \`OVER ()\` means "all rows".
        - \`PARTITION BY\` splits rows into independent windows, like GROUP BY without the collapse.
        - \`ORDER BY\` inside OVER (next lessons) makes it a running calculation.
        - Any aggregate works: SUM, AVG, COUNT, MIN, MAX. So do special ones: ROW_NUMBER, RANK, LAG.

        ### Where it fits in the order
        Window functions run **after** WHERE, GROUP BY and HAVING, and before ORDER BY. So:
        - they see only rows that survived WHERE;
        - you **can't filter on them in WHERE**. Compute them in a CTE, then filter outside.
      `,
      walk: {
        sql: `SELECT id, customer_id, amount,
       SUM(amount) OVER (PARTITION BY customer_id) AS customer_total
FROM orders
WHERE customer_id IN (1, 3, 5);`,
        steps: [
          {
            lines: [3],
            clause: 'FROM',
            title: 'Orders',
            text: 'All ten.',
            panels: [{ sql: 'SELECT id, customer_id, amount FROM orders' }],
          },
          {
            lines: [4],
            clause: 'WHERE',
            title: 'WHERE runs before the window',
            text: 'Only customers 1, 3 and 5. The window will never see the others.',
            panels: [{ sql: 'SELECT id, customer_id, amount FROM orders', keep: 'customer_id IN (1, 3, 5)', hl: ['customer_id'] }],
          },
          {
            lines: [2],
            clause: 'WINDOW',
            title: 'PARTITION BY makes windows',
            text: 'One window per customer. Each window is calculated on its own.',
            panels: [{ sql: 'SELECT id, customer_id, amount FROM orders WHERE customer_id IN (1, 3, 5) ORDER BY customer_id', group: 'customer_id', hl: ['customer_id'] }],
          },
          {
            lines: [2],
            clause: 'WINDOW',
            title: 'SUM fills every row',
            text: "Each row gets its window's total, and **no rows are collapsed**.",
            result: true,
            resultOpts: { group: 'customer_id', hl: ['customer_total'] },
          },
          {
            lines: [],
            clause: 'GROUP BY',
            title: 'Compare: GROUP BY collapses',
            text: 'Same totals, but the individual orders are gone.',
            panels: [{ role: 'result', title: 'with GROUP BY instead', sql: 'SELECT customer_id, SUM(amount) AS customer_total FROM orders WHERE customer_id IN (1, 3, 5) GROUP BY customer_id', key: 'customer_id' }],
          },
        ],
      },
      problems: [
        {
          q: "Show each product with its category's average price beside it.",
          answer: 'SELECT name, category, price,\n       AVG(price) OVER (PARTITION BY category) AS category_avg\nFROM products;',
        },
        {
          q: "Show each employee's salary as a percent of their department's total payroll, to 1 decimal.",
          answer: 'SELECT name, dept_id, salary,\n       ROUND(100.0 * salary / SUM(salary) OVER (PARTITION BY dept_id), 1) AS pct\nFROM employees;',
        },
        {
          q: 'Show every order with the grand total of all orders on each row.',
          answer: 'SELECT id, amount,\n       SUM(amount) OVER () AS grand_total\nFROM orders;',
        },
      ],
    },

    {
      id: 'ranking',
      title: 'Ranking & Top-N per Group',
      minutes: 13,
      level: 'Intermediate',
      summary: 'ROW_NUMBER, RANK, DENSE_RANK, NTILE, and the latest-row-per-group pattern.',
      concept: `
        Ranking functions number rows in the order given inside \`OVER (ORDER BY …)\`:

        | Function | Ties | Example for values 10, 10, 8 |
        |---|---|---|
        | \`ROW_NUMBER()\` | broken arbitrarily | 1, 2, 3 |
        | \`RANK()\` | share a rank, then skip | 1, 1, 3 |
        | \`DENSE_RANK()\` | share a rank, no gap | 1, 1, 2 |
        | \`NTILE(4)\` | splits rows into 4 near-equal buckets | quartiles |

        ### Top-N per group
        Add \`PARTITION BY\` to restart the numbering in each group, then keep the first few. Window functions can't go in WHERE, so rank inside a CTE:
        \`\`\`sql
        WITH ranked AS (
          SELECT *, ROW_NUMBER() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rn
          FROM employees
        )
        SELECT * FROM ranked WHERE rn <= 2;
        \`\`\`
        The same shape gives "latest order per customer", "first event per user" and de-duplication.
      `,
      walk: {
        badges: false,
        sql: `WITH ranked AS (
  SELECT name, dept_id, salary,
         ROW_NUMBER() OVER (PARTITION BY dept_id
                            ORDER BY salary DESC) AS rn
  FROM employees
  WHERE dept_id IS NOT NULL
)
SELECT name, dept_id, salary
FROM ranked
WHERE rn = 1;`,
        steps: [
          {
            lines: [5, 6],
            clause: 'WHERE',
            title: 'Employees with a department',
            text: 'Tara has no department, so she is left out.',
            panels: [{ sql: 'SELECT name, dept_id, salary FROM employees', key: 'name', keep: 'dept_id IS NOT NULL', hl: ['dept_id'] }],
          },
          {
            lines: [3, 4],
            clause: 'WINDOW',
            title: 'Partition, then sort each one',
            text: 'One window per department, highest salary first.',
            panels: [{ sql: 'SELECT name, dept_id, salary FROM employees WHERE dept_id IS NOT NULL ORDER BY dept_id, salary DESC', key: 'name', group: 'dept_id', hl: ['salary'] }],
          },
          {
            lines: [3, 4],
            clause: 'WINDOW',
            title: 'Number the rows',
            text: 'ROW_NUMBER starts at 1 again in every department.',
            panels: [{ title: 'ranked', sql: RANKED, key: 'name', group: 'dept_id', hl: ['rn'] }],
          },
          {
            lines: [10],
            clause: 'WHERE',
            title: 'Keep rank 1',
            text: 'The outer query can filter on `rn`, because the CTE already computed it.',
            panels: [{ title: 'ranked', sql: RANKED, key: 'name', keep: 'rn = 1', hl: ['rn'] }],
          },
          {
            lines: [8, 9],
            clause: 'SELECT',
            title: 'Top earner per department',
            text: 'One row per department.',
            result: true,
          },
          {
            lines: [],
            clause: 'WINDOW',
            title: 'Ties: ROW_NUMBER vs RANK vs DENSE_RANK',
            text: 'Ranking customers by plan, where many share a value. RANK skips numbers after a tie; DENSE_RANK doesn\'t.',
            panels: [{
              role: 'result',
              title: 'by plan',
              sql: 'SELECT name, plan, ROW_NUMBER() OVER (ORDER BY plan) AS row_number, RANK() OVER (ORDER BY plan) AS rank, DENSE_RANK() OVER (ORDER BY plan) AS dense_rank FROM customers',
              group: 'plan',
              hl: ['row_number', 'rank', 'dense_rank'],
            }],
          },
        ],
      },
      problems: [
        {
          q: 'Rank products by price within each category, most expensive = 1.',
          answer: 'SELECT name, category, price,\n       RANK() OVER (PARTITION BY category ORDER BY price DESC) AS price_rank\nFROM products;',
        },
        {
          q: 'Find the most recent order for every customer.',
          hint: 'ROW_NUMBER per customer, newest first, keep 1.',
          answer: 'WITH r AS (\n  SELECT *,\n         ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC) AS rn\n  FROM orders\n)\nSELECT id, customer_id, order_date\nFROM r\nWHERE rn = 1;',
        },
        {
          q: 'Split employees into 4 salary quartiles, highest paid in quartile 1.',
          answer: 'SELECT name, salary,\n       NTILE(4) OVER (ORDER BY salary DESC) AS quartile\nFROM employees;',
        },
      ],
    },

    {
      id: 'running-totals',
      title: 'Running Totals & Moving Averages',
      minutes: 12,
      level: 'Advanced',
      summary: 'ORDER BY inside OVER, and window frames.',
      concept: `
        Put \`ORDER BY\` inside OVER and an aggregate becomes **cumulative**: each row sees itself and every row before it.

        \`\`\`sql
        SUM(amount) OVER (ORDER BY order_date) AS running_total
        \`\`\`

        ### Frames: which rows count
        A **frame** says which neighbouring rows the window includes:
        - \`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\`: this row and the two before it, for a 3-row moving average.
        - \`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\`: everything so far.
        - \`ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING\`: a centred window.

        > **The default frame has a catch.** With ORDER BY and no frame, the default is \`RANGE … CURRENT ROW\`, which treats rows with the *same* order value as one step. Two orders on the same date would both show the total including each other. Write \`ROWS\` explicitly when you mean "row by row".

        Add \`PARTITION BY\` to restart the running total for each customer, month or product.
      `,
      walk: {
        sql: `SELECT order_date, amount,
       SUM(amount) OVER (ORDER BY order_date) AS running_total,
       AVG(amount) OVER (ORDER BY order_date
                         ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS moving_avg_3
FROM orders
WHERE status = 'shipped';`,
        steps: [
          {
            lines: [5, 6],
            clause: 'WHERE',
            title: 'Shipped orders',
            text: 'Seven rows go into the window.',
            panels: [{ sql: 'SELECT id, order_date, status, amount FROM orders', keep: "status = 'shipped'", hl: ['status'] }],
          },
          {
            lines: [2],
            clause: 'WINDOW',
            title: 'Running total',
            text: 'Sorted by date, each row adds its amount to everything before it.',
            panels: [{ role: 'result', title: 'running total', sql: "SELECT order_date, amount, SUM(amount) OVER (ORDER BY order_date) AS running_total FROM orders WHERE status = 'shipped'", hl: ['running_total'] }],
          },
          {
            lines: [3, 4],
            clause: 'WINDOW',
            title: 'A 3-row moving average',
            text: 'The frame holds the current row and the two before it. The first rows have fewer neighbours, so they average fewer values.',
            result: true,
            resultOpts: { hl: ['moving_avg_3'] },
          },
        ],
      },
      problems: [
        {
          q: "Show a running total of each customer's order amounts, by date.",
          answer: 'SELECT customer_id, order_date, amount,\n       SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS running\nFROM orders;',
        },
        {
          q: 'For each customer signup, show how many customers had signed up by that date.',
          answer: 'SELECT name, signup_date,\n       COUNT(*) OVER (ORDER BY signup_date) AS signups_so_far\nFROM customers;',
        },
        {
          q: 'For each order (by date), average its amount with the order just before it.',
          answer: 'SELECT id, order_date, amount,\n       AVG(amount) OVER (ORDER BY order_date\n                         ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS avg_2\nFROM orders;',
        },
      ],
    },

    {
      id: 'lag-lead',
      title: 'LAG, LEAD & Neighbouring Rows',
      minutes: 11,
      level: 'Advanced',
      summary: 'Compare a row with the one before or after it.',
      concept: `
        - \`LAG(col)\`: the value of \`col\` from the **previous** row in the window.
        - \`LEAD(col)\`: the value from the **next** row.
        - \`LAG(col, 2, 0)\`: two rows back, with 0 instead of NULL when there's no such row.
        - \`FIRST_VALUE(col)\` / \`LAST_VALUE(col)\`: the first or last value in the frame. LAST_VALUE needs \`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\` to see the true last row.

        "Previous" only means something with an order, so these always need \`ORDER BY\` inside OVER, and usually \`PARTITION BY\` too (previous order *of the same customer*).

        ### Typical uses
        - Change since last time: \`amount - LAG(amount) OVER (...)\`.
        - Time between events: \`julianday(ts) - julianday(LAG(ts) OVER (...))\`.
        - Spotting a status change, or a gap that starts a new session.
      `,
      walk: {
        sql: `SELECT id, order_date, amount,
       LAG(amount) OVER (ORDER BY order_date) AS prev_amount,
       amount - LAG(amount) OVER (ORDER BY order_date) AS change
FROM orders
WHERE customer_id = 1;`,
        steps: [
          {
            lines: [4, 5],
            clause: 'WHERE',
            title: "Asha's orders",
            text: 'Three orders, which the window will sort by date.',
            panels: [{ sql: 'SELECT id, customer_id, order_date, amount FROM orders', keep: 'customer_id = 1', hl: ['customer_id'] }],
          },
          {
            lines: [2],
            clause: 'WINDOW',
            title: 'LAG reaches back one row',
            text: 'Each row borrows the amount of the row before it. The first row has nothing before it, so it gets NULL.',
            panels: [{ title: 'with LAG', sql: 'SELECT id, order_date, amount, LAG(amount) OVER (ORDER BY order_date) AS prev_amount FROM orders WHERE customer_id = 1', hl: ['prev_amount'] }],
            links: { from: 0, to: 0, sql: 'SELECT id, LAG(id) OVER (ORDER BY order_date) FROM orders WHERE customer_id = 1' },
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'Subtract to get the change',
            text: 'Down 44.5, then up 19.5.',
            result: true,
            resultOpts: { hl: ['change'] },
          },
        ],
      },
      problems: [
        {
          q: "How many days passed between each of Asha's orders (customer 1)?",
          hint: '`julianday()` turns a date into a day number.',
          answer: 'SELECT id, order_date,\n       julianday(order_date) - julianday(LAG(order_date) OVER (ORDER BY order_date)) AS days_since_prev\nFROM orders\nWHERE customer_id = 1;',
        },
        {
          q: 'For every event, show the next event the same user did.',
          answer: 'SELECT user_id, event, ts,\n       LEAD(event) OVER (PARTITION BY user_id ORDER BY ts) AS next_event\nFROM events;',
        },
        {
          q: 'Show every employee with the name of the top earner in their department.',
          answer: 'SELECT name, dept_id, salary,\n       FIRST_VALUE(name) OVER (PARTITION BY dept_id ORDER BY salary DESC) AS top_earner\nFROM employees;',
        },
      ],
    },
  ],
};
