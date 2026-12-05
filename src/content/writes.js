// Module: Writing Data (SWE / AI Engineer track)
// Every step runs its writes on a throwaway copy, so the saved tables never change.

const TX_BODY = 'BEGIN;\nUPDATE orders SET amount = amount - 20 WHERE id = 104;\nUPDATE orders SET amount = amount + 20 WHERE id = 107;';

// Two users buying the last item. Each "request" records how many rows its
// UPDATE changed (changes()), the way an app would check before confirming a sale.
const SHOP = "CREATE TABLE inventory (id INTEGER PRIMARY KEY, product TEXT, stock INTEGER);\nINSERT INTO inventory VALUES (1, 'Headphones', 1);\nCREATE TABLE sales (request TEXT, rows_updated INTEGER);";
const NAIVE = (who) => `UPDATE inventory SET stock = 0 WHERE id = 1;\nINSERT INTO sales VALUES ('${who}', changes());`;
const ATOMIC = (who) => `UPDATE inventory SET stock = stock - 1 WHERE id = 1 AND stock > 0;\nINSERT INTO sales VALUES ('${who}', changes());`;

const ADD_EMAIL = 'ALTER TABLE customers ADD COLUMN email TEXT;';
const BACKFILL = "UPDATE customers SET email = lower(name) || '@example.com' WHERE email IS NULL;";
const UNIQUE_EMAIL = 'CREATE UNIQUE INDEX ux_customers_email ON customers (email);';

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

    {
      id: 'concurrency',
      title: 'Two Users at Once',
      minutes: 13,
      level: 'Advanced',
      summary: 'Race conditions: when two requests read the same data and both act on it.',
      concept: `
        A web app serves many requests at the same time. Each one can be correct on its own and still be wrong **together**.

        ### The read-modify-write race
        1. Request A reads \`stock = 1\`.
        2. Request B reads \`stock = 1\`.
        3. A works out \`1 - 1 = 0\`, writes 0, and confirms a sale.
        4. B does the same. Two sales, one item: a **lost update**.

        Nothing errored. Each request did exactly what its code said.

        ### Fixes, simplest first
        - **Let the database do the check and the change in one statement**: \`UPDATE … SET stock = stock - 1 WHERE id = ? AND stock > 0\`. Then look at how many rows changed: 0 means "sold out".
        - **Unique constraints** stop "check, then insert" races: two signups with the same email can't both get in.
        - **Lock the row while you decide**: \`SELECT … FOR UPDATE\` inside a transaction (Postgres, MySQL) makes the second request wait.
        - **Optimistic locking**: add a \`version\` column; update \`WHERE id = ? AND version = ?\` and bump it. 0 rows changed means someone else got there first, so reload and retry.
        - **Serializable isolation** makes the database detect conflicts for you, at the cost of retrying failed transactions.

        > SQLite allows only one writer at a time, so this lesson replays the two requests one after the other. On Postgres or MySQL they really do interleave.
      `,
      walk: {
        rail: false,
        badges: false,
        sql: `-- requests A and B both read the stock
SELECT stock FROM inventory WHERE id = 1;  -- A sees 1
SELECT stock FROM inventory WHERE id = 1;  -- B sees 1

-- each writes back what it worked out: 1 - 1 = 0
UPDATE inventory SET stock = 0 WHERE id = 1;  -- A
UPDATE inventory SET stock = 0 WHERE id = 1;  -- B

-- the fix: check and change in one statement
UPDATE inventory SET stock = stock - 1
WHERE id = 1 AND stock > 0;`,
        steps: [
          {
            lines: [2, 3],
            title: 'Both requests see one in stock',
            text: 'Two people press Buy at the same moment. Each request reads the stock first: both see **1**.',
            setup: SHOP,
            panels: [{ title: 'inventory', sql: 'SELECT * FROM inventory', hl: ['stock'] }],
          },
          {
            lines: [6, 7],
            title: 'Both write 0, both sell',
            text: "Each request writes the value it calculated and records a sale. Both UPDATEs change a row, so both buyers get a confirmation. Two sales, one pair of headphones.",
            setup: `${SHOP}\n${NAIVE('A')}\n${NAIVE('B')}`,
            panels: [
              { title: 'inventory', sql: 'SELECT * FROM inventory', hl: ['stock'] },
              { title: 'sales', sql: 'SELECT * FROM sales', hl: ['rows_updated'] },
            ],
          },
          {
            lines: [10, 11],
            title: 'Fix: one statement checks and changes',
            text: "Now the condition lives in the UPDATE. A's update matches and takes the stock to 0. B's matches **0 rows**, because `stock > 0` is no longer true. The app sees 0 and tells B it's sold out.",
            setup: `${SHOP}\n${ATOMIC('A')}\n${ATOMIC('B')}`,
            panels: [
              { title: 'inventory', sql: 'SELECT * FROM inventory', hl: ['stock'] },
              { title: 'sales', sql: 'SELECT * FROM sales', keep: 'rows_updated = 1', hl: ['rows_updated'] },
            ],
          },
        ],
      },
      problems: [
        {
          q: "Add a `version` column to products (starting at 0). Then change product 4's price to 95 **only if** its version is still 0, and bump the version.",
          answer: 'ALTER TABLE products ADD COLUMN version INTEGER NOT NULL DEFAULT 0;\n\nUPDATE products\nSET price = 95, version = version + 1\nWHERE id = 4 AND version = 0;',
          check: 'SELECT id, name, price, version FROM products WHERE id = 4;',
          why: 'If another request changed the product first, its version is 1 and this UPDATE changes 0 rows. Your app then reloads and retries instead of overwriting their change.',
        },
        {
          q: 'Make it impossible for two customers to share a name, even if two signups race each other.',
          answer: 'CREATE UNIQUE INDEX ux_customers_name ON customers (name);',
          check: 'SELECT name, "unique" FROM pragma_index_list(\'customers\');',
          why: 'Checking "does this name exist?" in app code and then inserting leaves a gap for a second request. A unique index closes it: the second insert fails.',
        },
        {
          q: 'Two people edit the same help article. One saves two seconds after the other. How do you stop the second save from silently wiping out the first?',
          answerMd: 'Send the version you loaded with the save (a `version` column or an ETag) and update `WHERE id = ? AND version = ?`. If 0 rows change, someone saved in between: show "this article changed while you were editing" instead of overwriting.',
        },
      ],
    },

    {
      id: 'migrations',
      title: 'Changing a Live Schema',
      minutes: 12,
      level: 'Advanced',
      summary: 'Add, fill and enforce new columns without breaking the app that is running right now.',
      concept: `
        Your app keeps serving requests while you change the database. Old code is still running during a deploy, so every step of a schema change must work with **both** the old and the new code.

        ### Expand → migrate → contract
        1. **Expand**: add the new thing in a form old code ignores, like a nullable column or a new table.
        2. **Migrate**: deploy code that writes it, then backfill old rows (in batches on big tables).
        3. **Contract**: once every row and every running version complies, enforce it (\`NOT NULL\`, \`UNIQUE\`, a foreign key) and remove what's no longer used.

        ### Renaming without downtime
        Renaming a column in one step breaks every running query that uses the old name. Instead:
        1. add the new column;
        2. write to both;
        3. backfill;
        4. switch reads to the new column;
        5. stop writing the old one;
        6. drop it.

        ### Locks and big tables
        Some changes rewrite or lock a whole table. Prefer the cheap forms: add columns as nullable, create indexes with \`CREATE INDEX CONCURRENTLY\` (Postgres), and backfill in small batches.

        > Keep every change as a numbered migration file in version control, with a plan for rolling it back.
      `,
      walk: {
        rail: false,
        badges: false,
        sql: `-- 1. expand: add the new column, empty for now
${ADD_EMAIL}

-- 2. backfill the rows that already exist
UPDATE customers
SET email = lower(name) || '@example.com'
WHERE email IS NULL;

-- 3. contract: enforce the rule once every row complies
${UNIQUE_EMAIL}`,
        steps: [
          {
            lines: [1, 2],
            title: 'Expand: add a nullable column',
            text: "Every row gets an empty `email`. Running code never mentions it, so nothing breaks.",
            setup: ADD_EMAIL,
            panels: [{ title: 'customers', sql: 'SELECT id, name, email FROM customers', hl: ['email'] }],
          },
          {
            lines: [4, 5, 6, 7],
            title: 'Migrate: fill in the old rows',
            text: 'New code writes emails for new customers; this backfill fills the existing ones. On a big table, run it in batches.',
            setup: `${ADD_EMAIL}\n${BACKFILL}`,
            panels: [{ title: 'customers', sql: 'SELECT id, name, email FROM customers', hl: ['email'] }],
          },
          {
            lines: [9, 10],
            title: 'Contract: enforce the rule',
            text: 'With every email filled and different, the unique index can be created, and from now on a duplicate is refused.',
            setup: `${ADD_EMAIL}\n${BACKFILL}\n${UNIQUE_EMAIL}`,
            attempt: { title: 'INSERT a duplicate email', sql: "INSERT INTO customers (id, name, country, plan, signup_date, email) VALUES (9, 'Ivy', 'UK', 'free', '2024-06-01', 'asha@example.com');" },
            panels: [{ title: 'customers', sql: 'SELECT id, name, email FROM customers', hl: ['email'] }],
          },
          {
            lines: [],
            title: 'Why a one-step rename hurts',
            text: "`city` was renamed to `town`. That's instant, but the code still running in production asks for `city` and every one of those queries now fails.",
            setup: 'ALTER TABLE customers RENAME COLUMN city TO town;',
            attempt: { title: 'old code: SELECT name, city', sql: 'SELECT name, city FROM customers;' },
            panels: [{ title: 'customers', sql: 'SELECT id, name, town FROM customers', hl: ['town'] }],
          },
        ],
      },
      problems: [
        {
          q: 'Add a `discount` column to orders that defaults to 0, then give shipped orders over 200 a discount of 10.',
          answer: "ALTER TABLE orders ADD COLUMN discount REAL NOT NULL DEFAULT 0;\n\nUPDATE orders\nSET discount = 10\nWHERE status = 'shipped' AND amount > 200;",
          check: 'SELECT id, status, amount, discount FROM orders;',
        },
        {
          q: "Add a `country_code` column the safe way: add it, backfill it from `country` (India → IN, UK → GB, Norway → NO, UAE → AE, USA → US), then confirm no row is left without one.",
          answer: "ALTER TABLE customers ADD COLUMN country_code TEXT;\n\nUPDATE customers\nSET country_code = CASE country\n  WHEN 'India' THEN 'IN' WHEN 'UK' THEN 'GB' WHEN 'Norway' THEN 'NO'\n  WHEN 'UAE' THEN 'AE' WHEN 'USA' THEN 'US'\nEND;\n\nSELECT COUNT(*) AS missing FROM customers WHERE country_code IS NULL;",
          why: 'Only when `missing` is 0 is it safe to add a NOT NULL rule, the contract step.',
        },
        {
          q: 'List the deploys needed to rename `customers.city` to `town` with zero downtime.',
          answerMd: '1. Add `town`. 2. Deploy code that writes both `city` and `town`. 3. Backfill `town` from `city`. 4. Deploy code that reads `town`. 5. Deploy code that stops writing `city`. 6. Drop `city`. Every running version works at every step.',
        },
      ],
    },
  ],
};
