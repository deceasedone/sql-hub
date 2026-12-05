// Module: Analytics Patterns (Analyst & Data Scientist track)

const JOINED = 'SELECT p.category, o.order_date, oi.qty FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id';
const ORDERED = 'SELECT amount, ROW_NUMBER() OVER (ORDER BY amount) AS rn, COUNT(*) OVER () AS n FROM orders';

export default {
  id: 'analytics',
  title: 'Analytics Patterns',
  blurb: 'Time buckets, funnels, cohorts, pivots and distributions: the everyday questions of analysis.',
  lessons: [
    {
      id: 'dates',
      title: 'Dates & Time Buckets',
      minutes: 11,
      level: 'Intermediate',
      summary: 'Group events by day, week or month and measure time between them.',
      concept: `
        Most analysis questions are "per period": revenue per month, signups per week. The pattern: turn each timestamp into a **bucket**, then GROUP BY the bucket.

        | Need | SQLite | Postgres |
        |---|---|---|
        | month bucket | \`strftime('%Y-%m', d)\` | \`date_trunc('month', d)\` |
        | year / month number | \`strftime('%Y', d)\`, \`strftime('%m', d)\` | \`EXTRACT(year FROM d)\` |
        | day of week (0 = Sunday) | \`strftime('%w', d)\` | \`EXTRACT(dow FROM d)\` |
        | add time | \`date(d, '+7 days')\` | \`d + INTERVAL '7 days'\` |
        | days between | \`julianday(b) - julianday(a)\` | \`b::date - a::date\` |
        | start of month | \`date(d, 'start of month')\` | \`date_trunc('month', d)\` |

        - Store dates as ISO text (\`2024-03-15\`) or real date types, so text order matches time order.
        - Filter ranges with \`>=\` start and \`<\` next start: \`order_date >= '2024-03-01' AND order_date < '2024-04-01'\`. It works for timestamps too, where BETWEEN would miss the last day's later times.
        - Months with no rows simply don't appear. To show zeros, join to a calendar (a recursive CTE of months) with LEFT JOIN.
      `,
      walk: {
        sql: `SELECT strftime('%Y-%m', order_date) AS month,
       COUNT(*)    AS orders,
       SUM(amount) AS revenue
FROM orders
WHERE status = 'shipped'
GROUP BY month
ORDER BY month;`,
        steps: [
          {
            lines: [4, 5],
            clause: 'WHERE',
            title: 'Shipped orders',
            text: 'Seven rows with their dates.',
            panels: [{ sql: 'SELECT id, order_date, status, amount FROM orders', keep: "status = 'shipped'", hl: ['order_date'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Turn each date into a bucket',
            text: "`strftime('%Y-%m', …)` keeps the year and month and drops the day.",
            panels: [{ sql: "SELECT id, order_date, strftime('%Y-%m', order_date) AS month, amount FROM orders WHERE status = 'shipped'", group: 'month', hl: ['month'] }],
          },
          {
            lines: [6],
            clause: 'GROUP BY',
            title: 'Group by the bucket',
            text: 'Four months, four groups.',
            panels: [{ sql: "SELECT id, strftime('%Y-%m', order_date) AS month, amount FROM orders WHERE status = 'shipped' ORDER BY month", group: 'month', hl: ['month'] }],
          },
          {
            lines: [2, 3, 7],
            clause: 'ORDER BY',
            title: 'Revenue per month',
            text: 'April was the biggest month.',
            result: true,
            resultOpts: { key: 'month', hl: ['revenue'] },
          },
        ],
      },
      problems: [
        {
          q: 'How many customers signed up each month?',
          answer: "SELECT strftime('%Y-%m', signup_date) AS month, COUNT(*) AS signups\nFROM customers\nGROUP BY month\nORDER BY month;",
          ordered: true,
        },
        {
          q: 'For each customer who ordered, how many days passed between signup and their first order?',
          answer: 'SELECT c.name,\n       julianday(MIN(o.order_date)) - julianday(c.signup_date) AS days_to_first_order\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name;',
        },
        {
          q: 'Which orders were placed on a weekend?',
          hint: "`strftime('%w', d)` is '0' for Sunday and '6' for Saturday.",
          answer: "SELECT id, order_date\nFROM orders\nWHERE strftime('%w', order_date) IN ('0', '6');",
        },
      ],
    },

    {
      id: 'funnels',
      title: 'Funnel Analysis',
      minutes: 12,
      level: 'Intermediate',
      summary: 'How many users reach each step, and what share converts.',
      concept: `
        A **funnel** is an ordered list of steps: visit → signup → purchase. The question is how many distinct users reach each step.

        ### Count distinct users per step
        \`\`\`sql
        COUNT(DISTINCT CASE WHEN event = 'signup' THEN user_id END)
        \`\`\`
        The CASE gives the user_id on signup rows and NULL elsewhere; COUNT DISTINCT ignores the NULLs. One pass over the table gives every step.

        ### Conversion rates
        Divide each step by the one before it: \`100.0 * signed_up / visited\`. The \`100.0\` forces decimal maths. Integer division would round 4 / 5 down to 0.

        ### Strict funnels
        The simple version counts a purchase even if it came before the signup. For a strict funnel, take each user's first time at each step (\`MIN(CASE WHEN … THEN ts END)\`) and require every step to come after the previous one.
      `,
      walk: {
        sql: `SELECT COUNT(DISTINCT CASE WHEN event = 'visit'    THEN user_id END) AS visited,
       COUNT(DISTINCT CASE WHEN event = 'signup'   THEN user_id END) AS signed_up,
       COUNT(DISTINCT CASE WHEN event = 'purchase' THEN user_id END) AS purchased
FROM events;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'The event log',
            text: 'Twelve events from five users. Colour = user.',
            panels: [{ sql: 'SELECT * FROM events', group: 'user_id', hl: ['event'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Step 1: visits',
            text: 'Six visit rows, but user 3 visited twice, so **5** distinct users.',
            panels: [{ sql: 'SELECT * FROM events', keep: "event = 'visit'", group: 'user_id', hl: ['user_id'] }],
          },
          {
            lines: [2],
            clause: 'SELECT',
            title: 'Step 2: signups',
            text: '**4** users signed up.',
            panels: [{ sql: 'SELECT * FROM events', keep: "event = 'signup'", group: 'user_id', hl: ['user_id'] }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'Step 3: purchases',
            text: '**2** users bought.',
            panels: [{ sql: 'SELECT * FROM events', keep: "event = 'purchase'", group: 'user_id', hl: ['user_id'] }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'The funnel, and its rates',
            text: '80% of visitors signed up; half of those bought.',
            result: true,
            panels: [{
              role: 'result',
              title: 'conversion',
              sql: "WITH f AS (SELECT COUNT(DISTINCT CASE WHEN event = 'visit' THEN user_id END) AS visited, COUNT(DISTINCT CASE WHEN event = 'signup' THEN user_id END) AS signed_up, COUNT(DISTINCT CASE WHEN event = 'purchase' THEN user_id END) AS purchased FROM events) SELECT ROUND(100.0 * signed_up / visited, 1) AS signup_rate, ROUND(100.0 * purchased / signed_up, 1) AS purchase_rate FROM f",
            }],
          },
        ],
      },
      problems: [
        {
          q: 'What percent of users who signed up went on to purchase?',
          answer: "SELECT ROUND(100.0 * COUNT(DISTINCT CASE WHEN event = 'purchase' THEN user_id END)\n             / COUNT(DISTINCT CASE WHEN event = 'signup' THEN user_id END), 1) AS purchase_rate\nFROM events;",
        },
        {
          q: 'One row per user with 1/0 flags: visited, signed_up, purchased.',
          hint: 'In SQLite a comparison is already 1 or 0, so MAX(event = …) works.',
          answer: "SELECT user_id,\n       MAX(event = 'visit')    AS visited,\n       MAX(event = 'signup')   AS signed_up,\n       MAX(event = 'purchase') AS purchased\nFROM events\nGROUP BY user_id;",
        },
        {
          q: 'For users who purchased, how many minutes passed between signup and purchase?',
          answer: "SELECT user_id,\n       ROUND((julianday(MIN(CASE WHEN event = 'purchase' THEN ts END))\n            - julianday(MIN(CASE WHEN event = 'signup' THEN ts END))) * 24 * 60) AS minutes\nFROM events\nGROUP BY user_id\nHAVING MIN(CASE WHEN event = 'purchase' THEN ts END) IS NOT NULL;",
        },
      ],
    },

    {
      id: 'cohorts',
      title: 'Cohorts & Retention',
      minutes: 13,
      level: 'Advanced',
      summary: 'Group customers by when they joined and track what they did next.',
      concept: `
        A **cohort** is everyone who started in the same period, for example everyone who signed up in March. Comparing cohorts shows whether newer customers behave better or worse than older ones.

        ### The recipe
        1. Give each customer a cohort: \`strftime('%Y-%m', signup_date)\`.
        2. Join their activity (orders) with a **LEFT JOIN**, so customers who never acted still count in the cohort size.
        3. Group by cohort: \`COUNT(DISTINCT c.id)\` is the size, \`COUNT(DISTINCT o.customer_id)\` is how many acted.

        ### Retention by month number
        "Month 0" is the signup month, "month 1" the next one, and so on:
        \`\`\`sql
        (strftime('%Y', o.order_date) - strftime('%Y', c.signup_date)) * 12
          + strftime('%m', o.order_date) - strftime('%m', c.signup_date) AS month_number
        \`\`\`
        Then pivot with \`COUNT(DISTINCT CASE WHEN month_number = 1 THEN c.id END)\` per column, and divide by cohort size for percentages.
      `,
      walk: {
        sql: `SELECT strftime('%Y-%m', c.signup_date) AS cohort,
       COUNT(DISTINCT c.id)          AS customers,
       COUNT(DISTINCT o.customer_id) AS buyers
FROM customers AS c
LEFT JOIN orders AS o
  ON o.customer_id = c.id
 AND o.status = 'shipped'
GROUP BY cohort
ORDER BY cohort;`,
        steps: [
          {
            lines: [1, 4],
            clause: 'FROM',
            title: 'Each customer gets a cohort',
            text: 'Their signup month. Five cohorts.',
            panels: [{ sql: "SELECT id, name, signup_date, strftime('%Y-%m', signup_date) AS cohort FROM customers", group: 'cohort', hl: ['cohort'] }],
          },
          {
            lines: [5, 6, 7],
            clause: 'JOIN',
            title: 'Attach shipped orders',
            text: "LEFT JOIN keeps customers with no shipped order. Dara's order is pending and Gus's was cancelled, so they link to nothing.",
            panels: [
              { title: 'customers', sql: "SELECT id, name, strftime('%Y-%m', signup_date) AS cohort FROM customers", keep: "id IN (SELECT customer_id FROM orders WHERE status = 'shipped')", group: 'cohort' },
              { title: 'shipped orders', sql: "SELECT id, customer_id FROM orders WHERE status = 'shipped'", keep: 'customer_id IN (SELECT id FROM customers)' },
            ],
            links: { from: 0, to: 1, sql: "SELECT c.id, o.id FROM customers c JOIN orders o ON o.customer_id = c.id AND o.status = 'shipped'" },
          },
          {
            lines: [2, 3, 8, 9],
            clause: 'GROUP BY',
            title: 'Size and buyers per cohort',
            text: 'The February cohort fully converted. The May cohort has not bought yet.',
            result: true,
            resultOpts: { key: 'cohort', hl: ['buyers'] },
          },
        ],
      },
      problems: [
        {
          q: 'For each signup cohort, show its size and the percent who ever placed an order (any status).',
          answer: "SELECT strftime('%Y-%m', c.signup_date) AS cohort,\n       COUNT(DISTINCT c.id) AS customers,\n       ROUND(100.0 * COUNT(DISTINCT o.customer_id) / COUNT(DISTINCT c.id), 1) AS pct_ordered\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nGROUP BY cohort\nORDER BY cohort;",
          ordered: true,
        },
        {
          q: 'For every order, show how many months after the customer\'s signup it was placed (0 = same month).',
          answer: "SELECT o.id, c.name,\n       (strftime('%Y', o.order_date) - strftime('%Y', c.signup_date)) * 12\n         + strftime('%m', o.order_date) - strftime('%m', c.signup_date) AS month_number\nFROM orders AS o\nJOIN customers AS c ON c.id = o.customer_id;",
        },
        {
          q: 'Build a retention table: per cohort, how many customers ordered in month 0, month 1 and month 2.',
          answer: "WITH x AS (\n  SELECT strftime('%Y-%m', c.signup_date) AS cohort, c.id,\n         (strftime('%Y', o.order_date) - strftime('%Y', c.signup_date)) * 12\n           + strftime('%m', o.order_date) - strftime('%m', c.signup_date) AS m\n  FROM customers AS c\n  JOIN orders AS o ON o.customer_id = c.id\n)\nSELECT cohort,\n       COUNT(DISTINCT CASE WHEN m = 0 THEN id END) AS m0,\n       COUNT(DISTINCT CASE WHEN m = 1 THEN id END) AS m1,\n       COUNT(DISTINCT CASE WHEN m = 2 THEN id END) AS m2\nFROM x\nGROUP BY cohort\nORDER BY cohort;",
          ordered: true,
        },
      ],
    },

    {
      id: 'pivot',
      title: 'Pivoting Rows into Columns',
      minutes: 10,
      level: 'Intermediate',
      summary: 'Turn category values into columns with conditional aggregation.',
      concept: `
        Reports often want one column per category, month or status. SQL returns rows, so you **pivot** with conditional aggregation: one \`SUM(CASE …)\` per output column.

        \`\`\`sql
        SELECT category,
               SUM(CASE WHEN month = '2024-03' THEN qty ELSE 0 END) AS mar,
               SUM(CASE WHEN month = '2024-04' THEN qty ELSE 0 END) AS apr
        FROM sales
        GROUP BY category;
        \`\`\`

        - Use \`ELSE 0\` for sums, so empty cells show 0 instead of NULL.
        - You have to know the column values in advance. For truly dynamic columns, pivot in your BI tool or in Python (\`df.pivot_table\`).
        - Some databases have shortcuts: SQL Server's \`PIVOT\`, Postgres's \`crosstab()\`, \`FILTER (WHERE …)\`.

        ### Unpivot: columns back to rows
        Stack one SELECT per column with \`UNION ALL\`: \`SELECT name, 'city' AS field, city AS value … UNION ALL SELECT name, 'country', country …\`.
      `,
      walk: {
        sql: `SELECT p.category,
       SUM(CASE WHEN o.order_date <  '2024-04-01' THEN oi.qty ELSE 0 END) AS q1_units,
       SUM(CASE WHEN o.order_date >= '2024-04-01' THEN oi.qty ELSE 0 END) AS q2_units
FROM order_items AS oi
JOIN orders AS o ON o.id = oi.order_id
JOIN products AS p ON p.id = oi.product_id
GROUP BY p.category;`,
        steps: [
          {
            lines: [4, 5, 6],
            clause: 'JOIN',
            title: 'Every item with its category and date',
            text: 'Three tables joined: twelve item rows.',
            panels: [{ title: 'joined', sql: `${JOINED} ORDER BY p.category`, group: 'category', hl: ['order_date'] }],
          },
          {
            lines: [2, 3],
            clause: 'SELECT',
            title: 'CASE routes each qty into one column',
            text: 'Before April → `q1_units`, otherwise → `q2_units`. The other column gets 0.',
            panels: [{ title: 'per row', sql: `SELECT p.category, o.order_date, CASE WHEN o.order_date < '2024-04-01' THEN oi.qty ELSE 0 END AS q1, CASE WHEN o.order_date >= '2024-04-01' THEN oi.qty ELSE 0 END AS q2 FROM order_items oi JOIN orders o ON o.id = oi.order_id JOIN products p ON p.id = oi.product_id ORDER BY p.category`, group: 'category', hl: ['q1', 'q2'] }],
          },
          {
            lines: [7],
            clause: 'GROUP BY',
            title: 'Sum each column per category',
            text: 'One row per category, one column per quarter.',
            result: true,
            resultOpts: { key: 'category', hl: ['q1_units', 'q2_units'] },
          },
        ],
      },
      problems: [
        {
          q: 'In a single row, count customers on each plan, with one column per plan (free, pro, team).',
          answer: "SELECT SUM(CASE WHEN plan = 'free' THEN 1 ELSE 0 END) AS free,\n       SUM(CASE WHEN plan = 'pro'  THEN 1 ELSE 0 END) AS pro,\n       SUM(CASE WHEN plan = 'team' THEN 1 ELSE 0 END) AS team\nFROM customers;",
        },
        {
          q: 'Per customer, show shipped revenue and other revenue as two columns.',
          answer: "SELECT customer_id,\n       SUM(CASE WHEN status = 'shipped' THEN amount ELSE 0 END) AS shipped,\n       SUM(CASE WHEN status <> 'shipped' THEN amount ELSE 0 END) AS other\nFROM orders\nGROUP BY customer_id;",
        },
        {
          q: "Unpivot customers' `city` and `country` into rows of (name, field, value).",
          answer: "SELECT name, 'city' AS field, city AS value FROM customers\nUNION ALL\nSELECT name, 'country', country FROM customers;",
        },
      ],
    },

    {
      id: 'distributions',
      title: 'Medians, Percentiles & Distributions',
      minutes: 13,
      level: 'Advanced',
      summary: 'Describe a column beyond its average: median, percentiles, histograms, spread.',
      concept: `
        Averages hide skew. One 330 order pulls the mean of our orders to 122.55, while the typical order is closer to 90. Data scientists look at the whole **distribution**.

        ### Median
        Postgres has \`PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY amount)\`. Without it, number the sorted rows and average the middle one or two:
        - \`ROW_NUMBER() OVER (ORDER BY amount)\` gives the position;
        - \`COUNT(*) OVER ()\` gives n;
        - keep \`rn IN ((n + 1) / 2, (n + 2) / 2)\`, which is one row when n is odd and two when it's even.

        ### Percentiles and buckets
        - \`PERCENT_RANK()\` (0 to 1) and \`CUME_DIST()\` place each row in the distribution.
        - \`NTILE(4)\` splits rows into quartiles.
        - Histogram: \`CAST(amount / 100 AS INT) * 100\` buckets amounts into 0–99, 100–199, and so on; then GROUP BY the bucket.

        ### Spread
        Standard deviation is \`STDDEV\` in Postgres. Anywhere else: \`SQRT(AVG(x * x) - AVG(x) * AVG(x))\` (population).
      `,
      walk: {
        badges: false,
        sql: `WITH ordered AS (
  SELECT amount,
         ROW_NUMBER() OVER (ORDER BY amount) AS rn,
         COUNT(*) OVER () AS n
  FROM orders
)
SELECT AVG(amount) AS median
FROM ordered
WHERE rn IN ((n + 1) / 2, (n + 2) / 2);`,
        steps: [
          {
            lines: [2, 3, 4, 5],
            clause: 'WINDOW',
            title: 'Sort and number the amounts',
            text: '`rn` is the position in sorted order; `n` is the count, 10.',
            panels: [{ title: 'ordered', sql: ORDERED, hl: ['rn', 'n'] }],
          },
          {
            lines: [9],
            clause: 'WHERE',
            title: 'Keep the middle',
            text: 'With n = 10, the middle positions are 5 and 6. (Integer division: 11 / 2 = 5, 12 / 2 = 6.)',
            panels: [{ title: 'ordered', sql: ORDERED, keep: 'rn IN ((n + 1) / 2, (n + 2) / 2)', hl: ['amount'] }],
          },
          {
            lines: [7],
            clause: 'SELECT',
            title: 'Average the middle pair',
            text: '(90 + 95) / 2 = **92.5**.',
            result: true,
          },
          {
            lines: [],
            clause: 'SELECT',
            title: 'Mean vs median',
            text: 'The mean is pulled up by the 330 order. When the two differ this much, the data is skewed.',
            panels: [{ role: 'result', title: 'comparison', sql: 'SELECT ROUND(AVG(amount), 2) AS mean, 92.5 AS median, MIN(amount) AS min, MAX(amount) AS max FROM orders' }],
          },
        ],
      },
      problems: [
        {
          q: 'Show each product with its percent rank by price, rounded to 2 decimals.',
          answer: 'SELECT name, price,\n       ROUND(PERCENT_RANK() OVER (ORDER BY price), 2) AS pct_rank\nFROM products;',
        },
        {
          q: 'Build a histogram of order amounts in buckets of 100 (0, 100, 200, 300).',
          answer: 'SELECT CAST(amount / 100 AS INTEGER) * 100 AS bucket_start,\n       COUNT(*) AS orders\nFROM orders\nGROUP BY bucket_start\nORDER BY bucket_start;',
          ordered: true,
        },
        {
          q: 'Compute the population standard deviation of order amounts without a STDDEV function.',
          answer: 'SELECT SQRT(AVG(amount * amount) - AVG(amount) * AVG(amount)) AS stddev\nFROM orders;',
        },
      ],
    },
  ],
};
