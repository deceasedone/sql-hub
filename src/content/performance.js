// Module: Performance (SWE / AI Engineer track)

const PLAN = (sql) => `EXPLAIN QUERY PLAN ${sql}`;
const IDX = 'CREATE INDEX idx_orders_customer ON orders (customer_id);';

export default {
  id: 'performance',
  title: 'Performance',
  blurb: 'Indexes, query plans, pagination and avoiding N+1 queries.',
  lessons: [
    {
      id: 'indexes',
      title: 'Indexes & Query Plans',
      minutes: 14,
      level: 'Advanced',
      summary: 'Why some queries read every row and others jump straight to the answer.',
      concept: `
        Without an index, \`WHERE customer_id = 3\` has to **scan** every row. An **index** is a sorted copy of one or more columns, with pointers to the rows (a B-tree). The database can **search** it like a phone book: jump to 3, read the matches, stop.

        ### Read the plan
        \`EXPLAIN QUERY PLAN\` (SQLite) or \`EXPLAIN ANALYZE\` (Postgres) shows what the engine will do:
        - \`SCAN orders\`: reads every row.
        - \`SEARCH orders USING INDEX idx (customer_id=?)\`: jumps to the matches.

        ### Rules that matter in practice
        - Index the columns you filter, join and sort on: foreign keys first.
        - **Composite indexes follow the leftmost-prefix rule.** An index on \`(status, order_date)\` helps \`WHERE status = ?\` and \`WHERE status = ? ORDER BY order_date\`, but not \`WHERE order_date = ?\` alone.
        - **Wrapping the column in a function hides it from the index.** \`WHERE strftime('%Y', order_date) = '2024'\` scans; \`WHERE order_date >= '2024-01-01' AND order_date < '2025-01-01'\` can search.
        - A **covering index** contains every column the query needs, so the table itself is never read.
        - Indexes aren't free: every INSERT and UPDATE must maintain them, and they take space.
      `,
      walk: {
        rail: false,
        sql: `CREATE INDEX idx_orders_customer ON orders (customer_id);

EXPLAIN QUERY PLAN
SELECT * FROM orders WHERE customer_id = 3;`,
        steps: [
          {
            lines: [3, 4],
            title: 'No index: a full scan',
            text: 'The plan says **SCAN**: every row is read and tested.',
            attempt: { title: 'plan without the index', sql: PLAN('SELECT * FROM orders WHERE customer_id = 3') },
            panels: [{ title: 'orders (every row checked)', sql: 'SELECT id, customer_id, amount FROM orders', keep: 'customer_id = 3', hl: ['customer_id'] }],
          },
          {
            lines: [1],
            title: 'The index is a sorted lookup',
            text: 'Conceptually: customer_id values in order, each pointing at its row. Finding 3 means jumping to the 3s and stopping.',
            panels: [{ title: 'idx_orders_customer', sql: 'SELECT customer_id, id AS row_id FROM orders ORDER BY customer_id', key: 'row_id', keep: 'customer_id = 3', hl: ['customer_id'] }],
          },
          {
            lines: [3, 4],
            title: 'With the index: a search',
            text: 'Same query, new plan: **SEARCH … USING INDEX**.',
            setup: IDX,
            attempt: { title: 'plan with the index', sql: PLAN('SELECT * FROM orders WHERE customer_id = 3') },
          },
          {
            lines: [],
            title: 'A function on the column defeats it',
            text: '`customer_id + 0 = 3` means the same thing, but the engine can no longer use the sorted index, so it falls back to a scan.',
            setup: IDX,
            attempt: { title: 'plan with an expression', sql: PLAN('SELECT * FROM orders WHERE customer_id + 0 = 3') },
          },
        ],
      },
      problems: [
        {
          q: "Create an index that helps `SELECT * FROM orders WHERE status = 'shipped' ORDER BY order_date`. Check the plan.",
          answer: "CREATE INDEX idx_orders_status_date ON orders (status, order_date);\nEXPLAIN QUERY PLAN\nSELECT * FROM orders WHERE status = 'shipped' ORDER BY order_date;",
          why: 'Equality column first, then the sort column. The plan shows a SEARCH with no separate sort step ("USE TEMP B-TREE FOR ORDER BY" disappears).',
        },
        {
          q: "With an index on `customers (country, city)`, does `WHERE city = 'Pune'` use it? Check with a plan.",
          answer: "CREATE INDEX idx_country_city ON customers (country, city);\nEXPLAIN QUERY PLAN\nSELECT * FROM customers WHERE city = 'Pune';",
          why: '`city` is not the leftmost column, so the index can\'t be searched by city alone. The plan shows a SCAN.',
        },
        {
          q: "Rewrite `WHERE strftime('%Y', order_date) = '2024'` so an index on `order_date` could be used.",
          answer: "SELECT *\nFROM orders\nWHERE order_date >= '2024-01-01'\n  AND order_date <  '2025-01-01';",
        },
      ],
    },

    {
      id: 'pagination',
      title: 'Pagination: OFFSET vs Keyset',
      minutes: 11,
      level: 'Advanced',
      summary: 'Page through results without slowing down on page 1000.',
      concept: `
        ### OFFSET pagination
        \`ORDER BY id LIMIT 20 OFFSET 40\` is simple and lets you jump to any page, but:
        - the database still **reads and discards** the skipped rows, so deep pages get slower and slower;
        - rows inserted or deleted between requests shift pages, causing duplicates or skipped rows.

        ### Keyset (seek) pagination
        Remember the last row you showed and ask for rows **after** it:
        \`\`\`sql
        SELECT * FROM orders
        WHERE id > :last_id
        ORDER BY id
        LIMIT 20;
        \`\`\`
        With an index on the sort column, every page is a fast search, however deep. The trade-off: you can only go next/previous, not jump to page 37. That's fine for feeds, APIs and infinite scroll.

        ### Sort keys must be unique
        Sorting by \`order_date\` alone is ambiguous when two rows share a date. Add a tie-breaker and compare both: \`WHERE (order_date, id) > (:d, :id) ORDER BY order_date, id\`. That's a **row-value** comparison, supported by Postgres, MySQL and SQLite.
      `,
      walk: {
        sql: `SELECT id, order_date, amount
FROM orders
WHERE id > 104
ORDER BY id
LIMIT 4;`,
        steps: [
          {
            lines: [],
            clause: 'LIMIT',
            title: 'Page 1 ended at id 104',
            text: 'The app showed four rows and kept the last id as its cursor.',
            panels: [{ role: 'result', title: 'page 1', sql: 'SELECT id, order_date, amount FROM orders ORDER BY id LIMIT 4' }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'Seek past the cursor',
            text: 'Rows up to 104 are skipped by the index search, never read.',
            panels: [{ sql: 'SELECT id, order_date, amount FROM orders', keep: 'id > 104', hl: ['id'] }],
          },
          {
            lines: [4, 5],
            clause: 'LIMIT',
            title: 'Page 2',
            text: 'Next four rows. The new cursor is 108.',
            result: true,
          },
          {
            lines: [],
            clause: 'LIMIT',
            title: 'Same page with OFFSET',
            text: 'Same rows, but the engine read and threw away four rows to get there. On page 1000 it would throw away 3996.',
            panels: [{ role: 'result', title: 'LIMIT 4 OFFSET 4', sql: 'SELECT id, order_date, amount FROM orders ORDER BY id LIMIT 4 OFFSET 4' }],
          },
        ],
      },
      problems: [
        {
          q: 'Show page 3 of products sorted by price, 2 per page, using OFFSET.',
          answer: 'SELECT *\nFROM products\nORDER BY price, id\nLIMIT 2 OFFSET 4;',
          ordered: true,
        },
        {
          q: "Using keyset pagination, get the next 3 orders sorted by (order_date, id) after the last one shown: ('2024-03-15', 105).",
          answer: "SELECT *\nFROM orders\nWHERE (order_date, id) > ('2024-03-15', 105)\nORDER BY order_date, id\nLIMIT 3;",
          ordered: true,
        },
        {
          q: 'Why does keyset pagination need a unique tie-breaker column in the sort?',
          answerMd: 'If several rows share the cursor value (the same `order_date`), `WHERE order_date > :d` skips the rest of them and `>=` repeats them. Adding a unique column (`id`) makes every position in the order unambiguous.',
        },
      ],
    },

    {
      id: 'n-plus-one',
      title: 'The N+1 Query Problem',
      minutes: 10,
      level: 'Intermediate',
      summary: 'One query per row is the most common performance bug in app code.',
      concept: `
        App code (and especially ORMs) often does this:
        \`\`\`
        customers = SELECT * FROM customers            -- 1 query
        for c in customers:
            c.orders = SELECT * FROM orders WHERE customer_id = c.id   -- N queries
        \`\`\`
        With 8 customers that's 9 round trips; with 10,000 it's 10,001. Each one pays network latency.

        ### Fixes
        - **Join and aggregate** in one query, when you need summaries.
        - **Batch** the lookups: \`WHERE customer_id IN (1, 2, 3, …)\`, then group in code. ORMs call this eager loading (\`includes\`, \`select_related\`, \`prefetch_related\`).
        - **Nest in SQL**: \`json_group_array\` (SQLite) or \`json_agg\` (Postgres) returns each parent with its children as JSON in a single query.

        > Spot it in logs: the same query shape repeated many times with a different id.
      `,
      walk: {
        sql: `SELECT c.id, c.name,
       COUNT(o.id)                AS orders,
       COALESCE(SUM(o.amount), 0) AS spent
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id, c.name;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'The N+1 way: query 1',
            text: 'Fetch the list of customers…',
            panels: [{ title: 'query 1', sql: 'SELECT id, name FROM customers' }],
          },
          {
            lines: [],
            clause: 'WHERE',
            title: '…then N more queries',
            text: '…then one `WHERE customer_id = ?` query per customer. Each colour is a separate round trip: **8 extra queries**.',
            panels: [{ title: 'queries 2 to 9', sql: 'SELECT id, customer_id, amount FROM orders WHERE customer_id IN (SELECT id FROM customers) ORDER BY customer_id', group: 'customer_id', hl: ['customer_id'] }],
          },
          {
            lines: [5],
            clause: 'JOIN',
            title: 'One query instead',
            text: 'A LEFT JOIN matches every customer to their orders in a single pass.',
            panels: [
              { title: 'customers', sql: 'SELECT id, name FROM customers', keep: '1 = 1' },
              { title: 'orders', sql: 'SELECT id, customer_id, amount FROM orders', keep: 'customer_id IN (SELECT id FROM customers)' },
            ],
            links: { from: 0, to: 1, sql: 'SELECT c.id, o.id FROM customers c JOIN orders o ON o.customer_id = c.id' },
          },
          {
            lines: [1, 2, 3, 6],
            clause: 'GROUP BY',
            title: 'Everything in one round trip',
            text: 'Same information, 1 query instead of 9.',
            result: true,
            resultOpts: { hl: ['orders', 'spent'] },
          },
        ],
      },
      problems: [
        {
          q: 'Fetch the orders of customers 1, 3 and 5 in a single query.',
          answer: 'SELECT *\nFROM orders\nWHERE customer_id IN (1, 3, 5)\nORDER BY customer_id;',
        },
        {
          q: 'Return each customer who has orders with a JSON array of their order ids, in one query.',
          answer: 'SELECT c.name, json_group_array(o.id) AS order_ids\nFROM customers AS c\nJOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name;',
        },
        {
          q: 'List every order with its number of items, without a query per order.',
          answer: 'SELECT o.id, COUNT(oi.product_id) AS items\nFROM orders AS o\nLEFT JOIN order_items AS oi ON oi.order_id = o.id\nGROUP BY o.id;',
        },
      ],
    },
  ],
};
