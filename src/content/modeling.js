// Module: Data Modeling (SWE / AI Engineer track)

const SCHEMA = (t) => `SELECT name AS column, type, "notnull" AS not_null, pk, dflt_value AS default_value FROM pragma_table_info('${t}')`;

const REVIEWS = `CREATE TABLE reviews (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        TEXT,
  created_at  TEXT NOT NULL DEFAULT (date('now'))
);`;

export default {
  id: 'modeling',
  title: 'Data Modeling',
  blurb: 'Design tables that keep data correct: keys, constraints and relationships.',
  lessons: [
    {
      id: 'keys-constraints',
      title: 'Keys & Constraints',
      minutes: 13,
      level: 'Intermediate',
      summary: 'Let the database reject bad data before your code ever sees it.',
      concept: `
        Constraints are rules the database enforces on every write, whichever app, script or person does the writing.

        | Constraint | Guarantees |
        |---|---|
        | \`PRIMARY KEY\` | each row has a unique, non-NULL identifier |
        | \`FOREIGN KEY … REFERENCES\` | the value exists in the other table |
        | \`NOT NULL\` | the value is always present |
        | \`UNIQUE\` | no two rows share the value (emails, slugs) |
        | \`CHECK (…)\` | any rule you can write: \`rating BETWEEN 1 AND 5\` |
        | \`DEFAULT …\` | value used when an INSERT leaves it out |

        ### Keys
        - A **surrogate key** (\`id INTEGER PRIMARY KEY\`, auto-increment or UUID) never changes and carries no meaning. It's the usual choice.
        - A **natural key** (an email, an ISBN) has meaning but may change. Guard it with \`UNIQUE\` instead of making it the PK.
        - A **composite key** spans columns: \`order_items\` is keyed on \`(order_id, product_id)\`.

        > **SQLite gotcha:** foreign keys are only enforced after \`PRAGMA foreign_keys = ON;\` (per connection). That's why order 108 can point at a customer who doesn't exist. Postgres and MySQL (InnoDB) always enforce them.
      `,
      walk: {
        rail: false,
        sql: `${REVIEWS}

INSERT INTO reviews (product_id, rating, body)
VALUES (4, 5, 'Great sound'),
       (3, 4, 'Bright and sturdy');

INSERT INTO reviews (product_id, rating)
VALUES (5, 9);`,
        steps: [
          {
            lines: [1, 2, 3, 4, 5, 6, 7],
            title: 'CREATE TABLE declares the rules',
            text: 'Each column has a type and its constraints. `pragma_table_info` lets you read the schema back as a table.',
            setup: REVIEWS,
            panels: [{ title: 'reviews schema', sql: SCHEMA('reviews'), key: 'column', hl: ['not_null', 'pk'] }],
          },
          {
            lines: [9, 10, 11],
            title: 'Valid rows go in',
            text: 'The id is filled in automatically and `created_at` takes its default.',
            setup: `${REVIEWS}\nINSERT INTO reviews (product_id, rating, body) VALUES (4, 5, 'Great sound'), (3, 4, 'Bright and sturdy');`,
            panels: [{ title: 'reviews', sql: 'SELECT id, product_id, rating, body FROM reviews', hl: ['id'] }],
          },
          {
            lines: [13, 14],
            title: 'A bad rating is refused',
            text: 'Rating 9 breaks the CHECK. The database rejects the whole statement and the table is unchanged.',
            setup: `${REVIEWS}\nINSERT INTO reviews (product_id, rating, body) VALUES (4, 5, 'Great sound'), (3, 4, 'Bright and sturdy');`,
            attempt: { title: 'INSERT rating 9', sql: 'INSERT INTO reviews (product_id, rating) VALUES (5, 9);' },
            panels: [{ title: 'reviews (unchanged)', sql: 'SELECT id, product_id, rating, body FROM reviews' }],
          },
        ],
      },
      problems: [
        {
          q: 'Create a `wishlists` table where `customer_id` and `product_id` are both required and the pair is the primary key.',
          answer: 'CREATE TABLE wishlists (\n  customer_id INTEGER NOT NULL REFERENCES customers(id),\n  product_id  INTEGER NOT NULL REFERENCES products(id),\n  added_at    TEXT DEFAULT (date(\'now\')),\n  PRIMARY KEY (customer_id, product_id)\n);',
          check: SCHEMA('wishlists'),
        },
        {
          q: 'Create a `users` table with an id, a required email that must be unique, and a `role` that may only be `admin` or `member` (default `member`).',
          answer: "CREATE TABLE users (\n  id    INTEGER PRIMARY KEY,\n  email TEXT NOT NULL UNIQUE,\n  role  TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member'))\n);",
          check: SCHEMA('users'),
        },
        {
          q: 'Turn on foreign keys, then try to insert an order for customer 99. What happens?',
          answer: "PRAGMA foreign_keys = ON;\nINSERT INTO orders (customer_id, order_date, status, amount)\nVALUES (99, '2024-06-01', 'pending', 10);",
          why: 'It fails with "FOREIGN KEY constraint failed". Without the PRAGMA, SQLite would accept it, which is how order 108 got in.',
        },
      ],
    },

    {
      id: 'relationships',
      title: 'Relationships & Normalization',
      minutes: 12,
      level: 'Intermediate',
      summary: 'One-to-many, many-to-many, and why each fact lives in one place.',
      concept: `
        ### Relationship shapes
        | Shape | Example | How it's stored |
        |---|---|---|
        | one-to-many | a customer has many orders | FK on the "many" side: \`orders.customer_id\` |
        | many-to-many | orders ↔ products | a bridge table: \`order_items(order_id, product_id, qty)\` |
        | one-to-one | user ↔ profile | FK that is also UNIQUE (or a shared PK) |
        | self-referencing | employee → manager | FK to the same table: \`employees.manager_id\` |

        ### Normalization in one sentence each
        - **1NF:** one value per cell. No \`"pen, mug"\` lists; that's what bridge tables are for.
        - **2NF:** every column depends on the *whole* key. \`qty\` belongs in \`order_items\`; \`product name\` does not.
        - **3NF:** no column depends on another non-key column. Don't store \`customer_city\` on \`orders\`.

        The payoff: each fact is stored **once**, so updating it can't leave stale copies behind.

        ### When to denormalize
        Read-heavy systems sometimes copy data on purpose (a cached \`order_count\`, a reporting table, a JSON blob) to skip joins. Do it knowingly, and keep one source of truth.
      `,
      walk: {
        sql: `SELECT o.id,
       COUNT(oi.product_id)      AS products,
       GROUP_CONCAT(p.name, ', ') AS names
FROM orders AS o
LEFT JOIN order_items AS oi ON oi.order_id = o.id
LEFT JOIN products AS p ON p.id = oi.product_id
GROUP BY o.id;`,
        steps: [
          {
            lines: [4, 5],
            clause: 'JOIN',
            title: 'Bridge table, side one',
            text: 'Each order has zero or more `order_items` rows.',
            panels: [
              { title: 'orders', sql: 'SELECT id, status FROM orders', keep: 'id IN (SELECT order_id FROM order_items)' },
              { title: 'order_items', sql: 'SELECT * FROM order_items', key: ['order_id', 'product_id'] },
            ],
            links: { from: 0, to: 1, sql: "SELECT oi.order_id, oi.order_id || '-' || oi.product_id FROM order_items oi" },
          },
          {
            lines: [6],
            clause: 'JOIN',
            title: 'Bridge table, side two',
            text: 'Each item points at one product. A product is linked from many orders: many-to-many.',
            panels: [
              { title: 'order_items', sql: 'SELECT * FROM order_items', key: ['order_id', 'product_id'] },
              { title: 'products', sql: 'SELECT id, name FROM products', group: 'id' },
            ],
            links: { from: 0, to: 1, sql: "SELECT oi.order_id || '-' || oi.product_id, oi.product_id FROM order_items oi" },
          },
          {
            lines: [1, 2, 3, 7],
            clause: 'GROUP BY',
            title: 'Folded back to one row per order',
            text: '`GROUP_CONCAT` lists the names. Order 108 has no items: LEFT JOIN keeps it with a count of 0.',
            result: true,
            resultOpts: { hl: ['products', 'names'] },
          },
        ],
      },
      problems: [
        {
          q: 'Which products appear in more than one order?',
          answer: 'SELECT p.name, COUNT(DISTINCT oi.order_id) AS orders\nFROM products AS p\nJOIN order_items AS oi ON oi.product_id = p.id\nGROUP BY p.id, p.name\nHAVING COUNT(DISTINCT oi.order_id) > 1;',
        },
        {
          q: 'Docs need tags, and a tag can be on many docs. Create the tables for it.',
          hint: 'A tags table and a bridge table.',
          answer: 'CREATE TABLE tags (\n  id   INTEGER PRIMARY KEY,\n  name TEXT NOT NULL UNIQUE\n);\nCREATE TABLE doc_tags (\n  doc_id INTEGER NOT NULL REFERENCES docs(id),\n  tag_id INTEGER NOT NULL REFERENCES tags(id),\n  PRIMARY KEY (doc_id, tag_id)\n);',
          check: SCHEMA('doc_tags'),
        },
        {
          q: 'List each city with the names of the customers who live there, comma-separated.',
          answer: "SELECT city, GROUP_CONCAT(name, ', ') AS customers\nFROM customers\nWHERE city IS NOT NULL\nGROUP BY city;",
        },
      ],
    },
  ],
};
