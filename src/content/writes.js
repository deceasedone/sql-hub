// Module: Writing Data (SWE / AI Engineer track)
// Every step runs its writes on a throwaway copy, so the saved tables never change.

const TX_BODY = 'BEGIN;\nUPDATE orders SET amount = amount - 20 WHERE id = 104;\nUPDATE orders SET amount = amount + 20 WHERE id = 107;';

export default {
  id: 'writes',
  title: 'Writing Data',
  blurb: 'Insert, update and delete safely; upserts; transactions and isolation.',
  lessons: [
    {
      id: 'crud',
      title: 'INSERT, UPDATE & DELETE',
      minutes: 11,
      level: 'Beginner',
      summary: 'Change rows, and never forget the WHERE.',
      concept: `
        \`\`\`sql
        INSERT INTO products (name, category, price) VALUES ('Monitor', 'Electronics', 199);
        UPDATE orders SET status = 'shipped' WHERE id = 105;
        DELETE FROM orders WHERE status = 'cancelled';
        \`\`\`

        - **List the columns in INSERT.** It keeps working when someone adds a column later.
        - **UPDATE and DELETE without WHERE hit every row.** Run the same WHERE as a SELECT first and check the count.
        - \`INSERT INTO t (…) SELECT …\` copies rows from a query.
        - \`UPDATE … SET price = price * 1.1\`: the right side reads the row's *old* value.
        - Many teams **soft delete** (\`deleted_at = now()\`) instead of DELETE, so data can be restored and audited.

        > Write statements return a count of changed rows, not a table. \`RETURNING\` (next lesson) gives you the rows back.
      `,
      walk: {
        rail: false,
        sql: `UPDATE orders
SET status = 'shipped'
WHERE status = 'pending';`,
        steps: [
          {
            lines: [3],
            title: 'WHERE picks the target rows',
            text: 'Same filter as a SELECT would use. One pending order: 105.',
            panels: [{ sql: 'SELECT * FROM orders', keep: "status = 'pending'", hl: ['status'] }],
          },
          {
            lines: [1, 2],
            title: 'SET changes only those rows',
            text: 'Order 105 is now shipped. Every other row is untouched.',
            setup: "UPDATE orders SET status = 'shipped' WHERE status = 'pending';",
            attempt: { title: 'result of the UPDATE', sql: 'SELECT changes() AS rows_changed;' },
            panels: [{ title: 'orders after', sql: 'SELECT * FROM orders', keep: 'id = 105', hl: ['status'] }],
          },
          {
            lines: [1, 2],
            title: 'What a missing WHERE does',
            text: 'Without line 3, **every** order becomes shipped: the cancelled and returned ones too. This is why you test with SELECT first.',
            setup: "UPDATE orders SET status = 'shipped';",
            panels: [{ title: 'orders after (no WHERE)', sql: 'SELECT * FROM orders', hl: ['status'] }],
          },
        ],
      },
      problems: [
        {
          q: "Add a product: 'Monitor', category 'Electronics', price 199.",
          answer: "INSERT INTO products (name, category, price)\nVALUES ('Monitor', 'Electronics', 199);",
          check: 'SELECT * FROM products;',
        },
        {
          q: 'Raise the price of every Electronics product by 10%.',
          answer: "UPDATE products\nSET price = price * 1.10\nWHERE category = 'Electronics';",
          check: 'SELECT * FROM products;',
        },
        {
          q: 'Delete every cancelled order.',
          answer: "DELETE FROM orders\nWHERE status = 'cancelled';",
          check: 'SELECT * FROM orders;',
        },
      ],
    },

    {
      id: 'upsert-returning',
      title: 'UPSERT & RETURNING',
      minutes: 11,
      level: 'Intermediate',
      summary: 'Insert-or-update in one statement, and get the written rows back.',
      concept: `
        ### UPSERT: insert, or update if it already exists
        \`\`\`sql
        INSERT INTO products (id, name, category, price)
        VALUES (6, 'Mug', 'Home', 11)
        ON CONFLICT (id) DO UPDATE SET price = excluded.price;
        \`\`\`
        - The conflict target must be a PRIMARY KEY or UNIQUE column.
        - \`excluded\` is the row you tried to insert.
        - \`ON CONFLICT DO NOTHING\` skips duplicates.
        - MySQL spells it \`ON DUPLICATE KEY UPDATE\`; SQL Server and others use \`MERGE\`.

        Upserts make writes **idempotent**: running the same sync job twice gives the same result, which is exactly what retries and queues need.

        ### RETURNING
        \`RETURNING id, price\` makes INSERT, UPDATE or DELETE hand back the rows it wrote, including generated ids and defaults. No second round trip. (Postgres, SQLite; SQL Server uses \`OUTPUT\`.)
      `,
      walk: {
        rail: false,
        sql: `INSERT INTO products (id, name, category, price)
VALUES (6, 'Mug', 'Home', 11),
       (7, 'Webcam', 'Electronics', 59)
ON CONFLICT (id) DO UPDATE
SET price = excluded.price
RETURNING id, name, price;`,
        steps: [
          {
            lines: [2, 3],
            title: 'Two incoming rows',
            text: 'Id 6 already exists (the Mug at 9). Id 7 is new.',
            panels: [{ title: 'products before', sql: 'SELECT * FROM products', keep: 'id = 6', hl: ['id'] }],
          },
          {
            lines: [4, 5],
            title: 'Conflict → update, otherwise insert',
            text: "Id 6 hits the primary key, so its price is set from `excluded.price`. Id 7 is simply inserted.",
            setup: "INSERT INTO products (id, name, category, price) VALUES (6, 'Mug', 'Home', 11), (7, 'Webcam', 'Electronics', 59) ON CONFLICT (id) DO UPDATE SET price = excluded.price;",
            panels: [{ title: 'products after', sql: 'SELECT * FROM products', keep: 'id IN (6, 7)', hl: ['price'] }],
          },
          {
            lines: [6],
            title: 'RETURNING hands the rows back',
            text: 'The statement itself returns the written rows. No follow-up SELECT needed.',
            attempt: { title: 'what the INSERT returns', sql: "INSERT INTO products (id, name, category, price) VALUES (6, 'Mug', 'Home', 11), (7, 'Webcam', 'Electronics', 59) ON CONFLICT (id) DO UPDATE SET price = excluded.price RETURNING id, name, price;" },
          },
        ],
      },
      problems: [
        {
          q: "Upsert customer 2 (Ben) with plan 'pro': insert if missing, otherwise update only the plan.",
          answer: "INSERT INTO customers (id, name, city, country, plan, signup_date)\nVALUES (2, 'Ben', 'Leeds', 'UK', 'pro', '2024-02-03')\nON CONFLICT (id) DO UPDATE SET plan = excluded.plan;",
          check: 'SELECT * FROM customers WHERE id = 2;',
        },
        {
          q: 'Insert a pending order of 42 for customer 6 dated 2024-06-01, and return its new id.',
          answer: "INSERT INTO orders (customer_id, order_date, status, amount)\nVALUES (6, '2024-06-01', 'pending', 42)\nRETURNING id;",
        },
        {
          q: 'Copy every shipped order into a new table `shipped_orders`.',
          answer: "CREATE TABLE shipped_orders AS\nSELECT * FROM orders WHERE status = 'shipped';",
          check: 'SELECT * FROM shipped_orders;',
        },
      ],
    },

    {
      id: 'transactions',
      title: 'Transactions & Isolation',
      minutes: 14,
      level: 'Advanced',
      summary: 'All-or-nothing changes, and what concurrent users can see.',
      concept: `
        A **transaction** groups statements so they succeed or fail together:
        \`\`\`sql
        BEGIN;
        UPDATE accounts SET balance = balance - 50 WHERE id = 1;
        UPDATE accounts SET balance = balance + 50 WHERE id = 2;
        COMMIT;   -- or ROLLBACK to undo both
        \`\`\`

        ### ACID
        - **Atomic:** all or nothing.
        - **Consistent:** constraints hold before and after.
        - **Isolated:** concurrent transactions don't see each other's half-done work.
        - **Durable:** once committed, it survives a crash.

        ### Isolation levels and anomalies
        | Level | Prevents |
        |---|---|
        | Read Committed (Postgres default) | dirty reads |
        | Repeatable Read | + non-repeatable reads |
        | Serializable | + phantoms and write skew: as if run one at a time |

        ### Lost updates: the classic app bug
        Two requests read \`stock = 1\`, both decide to sell, both write. Fixes:
        - an **atomic update**: \`UPDATE … SET stock = stock - 1 WHERE id = ? AND stock > 0\`, then check the changed-row count;
        - **pessimistic locking**: \`SELECT … FOR UPDATE\` (Postgres, MySQL);
        - **optimistic locking**: a \`version\` column, \`WHERE id = ? AND version = ?\`.
      `,
      walk: {
        rail: false,
        sql: `BEGIN;
UPDATE orders SET amount = amount - 20 WHERE id = 104;
UPDATE orders SET amount = amount + 20 WHERE id = 107;
ROLLBACK;`,
        steps: [
          {
            lines: [1],
            title: 'Before',
            text: 'Moving 20 from order 104 to order 107. Both rows must change, or neither.',
            panels: [{ sql: 'SELECT id, status, amount FROM orders', keep: 'id IN (104, 107)', hl: ['amount'] }],
          },
          {
            lines: [2, 3],
            title: 'Inside the transaction',
            text: 'Both updates are applied, but only this connection can see them. Other users still see 210 and 90.',
            setup: TX_BODY,
            panels: [{ title: 'seen inside the transaction', sql: 'SELECT id, status, amount FROM orders', keep: 'id IN (104, 107)', hl: ['amount'] }],
          },
          {
            lines: [4],
            title: 'ROLLBACK undoes everything',
            text: 'As if it never happened. `COMMIT` here would have made both changes permanent together.',
            setup: `${TX_BODY}\nROLLBACK;`,
            panels: [{ title: 'after ROLLBACK', sql: 'SELECT id, status, amount FROM orders', keep: 'id IN (104, 107)', hl: ['amount'] }],
          },
        ],
      },
      problems: [
        {
          q: "In one transaction, move 50 from order 106's amount to order 102, and commit.",
          answer: 'BEGIN;\nUPDATE orders SET amount = amount - 50 WHERE id = 106;\nUPDATE orders SET amount = amount + 50 WHERE id = 102;\nCOMMIT;',
          check: 'SELECT id, amount FROM orders WHERE id IN (102, 106);',
        },
        {
          q: 'Mark order 105 as shipped, but only if it is still pending, so a concurrent change (say, a cancellation) is never overwritten.',
          answer: "UPDATE orders\nSET status = 'shipped'\nWHERE id = 105 AND status = 'pending';",
          check: 'SELECT id, status FROM orders WHERE id = 105;',
          why: 'If someone else changed the status first, the WHERE matches 0 rows. Your code checks the changed-row count and reports a conflict instead of silently overwriting.',
        },
        {
          q: 'Two shoppers both read `stock = 1` and both buy the last item. Which anomaly is this, and which isolation level prevents it?',
          answerMd: 'A **lost update**. Serializable prevents it, and so do an atomic `UPDATE … WHERE stock > 0`, `SELECT … FOR UPDATE`, or optimistic locking with a version column. Most apps use one of the last three, since Serializable adds retry overhead.',
        },
      ],
    },
  ],
};
