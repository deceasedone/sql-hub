// Module: Data Modeling (SWE / AI Engineer track)

const SCHEMA = (t) => `SELECT name AS column, type, "notnull" AS not_null, pk, dflt_value AS default_value FROM pragma_table_info('${t}')`;

const REVIEWS = `CREATE TABLE reviews (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products(id),
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        TEXT,
  created_at  TEXT NOT NULL DEFAULT (date('now'))
);`;

// A tiny two-table schema for the foreign-key lesson, built fresh in each step.
const TEAMS = `CREATE TABLE teams (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);`;
const MEMBERS = (onDelete) => `CREATE TABLE members (
  id      INTEGER PRIMARY KEY,
  name    TEXT NOT NULL,
  team_id INTEGER REFERENCES teams(id) ON DELETE ${onDelete}
);`;
const TEAM_ROWS = "INSERT INTO teams VALUES (1, 'Search'), (2, 'Billing'), (3, 'Growth');\nINSERT INTO members VALUES (1, 'Ana', 1), (2, 'Bo', 2), (3, 'Cy', 2), (4, 'Di', 3), (5, 'Ed', 1);";
const FK_BASE = (onDelete = 'CASCADE') => `PRAGMA foreign_keys = ON;\n${TEAMS}\n${MEMBERS(onDelete)}\n${TEAM_ROWS}`;
const MEMBER_LINKS = { from: 0, to: 1, sql: 'SELECT id, team_id FROM members WHERE team_id IS NOT NULL' };

const TYPES_SQL = `SELECT CAST(0.1 + 0.2 - 0.3 AS TEXT) AS leftover,
       0.1 + 0.2 = 0.3              AS is_equal,
       (10 + 20) / 100.0            AS cents_to_dollars,
       '10' = 10                    AS text_equals_int,
       typeof(amount)               AS stored_as
FROM orders
WHERE id = 103;`;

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
      id: 'foreign-keys',
      title: 'Foreign Keys & Cascades',
      minutes: 12,
      level: 'Intermediate',
      summary: 'Make the database refuse orphans, and decide what happens when a parent row is deleted.',
      concept: `
        A **foreign key** says "this column must point at a row that exists in that table":

        \`\`\`sql
        team_id INTEGER REFERENCES teams(id)
        \`\`\`

        With it, the database rejects a member whose team doesn't exist. Without it, typos and half-finished deletes leave **orphans** behind (like order 108, which points at a customer who doesn't exist).

        ### When the parent is deleted: ON DELETE
        | Option | What happens to the children |
        |---|---|
        | \`NO ACTION\` / \`RESTRICT\` (default) | the delete is **refused** while children exist |
        | \`CASCADE\` | the children are **deleted too** |
        | \`SET NULL\` | the children stay, their reference becomes NULL |
        | \`SET DEFAULT\` | the reference becomes the column's default |

        Pick per relationship: \`order_items → orders\` is a natural CASCADE (items mean nothing without their order); \`orders → customers\` usually wants RESTRICT (keep the history; deactivate the customer instead). \`ON UPDATE CASCADE\` does the same for changed keys, though keys rarely change.

        ### Practical notes
        - SQLite only enforces foreign keys after \`PRAGMA foreign_keys = ON\` (per connection). Postgres and MySQL always do.
        - Index the foreign key column: deletes and joins look rows up by it.
        - Many apps **soft delete** (\`deleted_at\`) instead, so nothing cascades by accident.
      `,
      walk: {
        rail: false,
        badges: false,
        sql: `PRAGMA foreign_keys = ON;

${TEAMS}
${MEMBERS('CASCADE')}

DELETE FROM teams WHERE id = 2;`,
        steps: [
          {
            lines: [3, 4, 5, 6, 7, 8, 9, 10, 11],
            title: 'Members point at teams',
            text: "Each member's `team_id` must match a team's `id`. The lines show the references.",
            setup: FK_BASE(),
            panels: [
              { title: 'members', sql: 'SELECT * FROM members', hl: ['team_id'] },
              { title: 'teams', sql: 'SELECT * FROM teams', hl: ['id'] },
            ],
            links: MEMBER_LINKS,
          },
          {
            lines: [1],
            title: 'Orphans are refused',
            text: "There is no team 9, so the database rejects the insert. The bad row never gets in.",
            setup: FK_BASE(),
            attempt: { title: 'INSERT a member into team 9', sql: "INSERT INTO members VALUES (6, 'Fay', 9);" },
            panels: [{ title: 'members (unchanged)', sql: 'SELECT * FROM members' }],
          },
          {
            lines: [13],
            title: 'Deleting team 2: who is affected?',
            text: 'Billing has two members, Bo and Cy. What happens to them depends on `ON DELETE`. Faded rows are the ones about to go.',
            setup: FK_BASE(),
            panels: [
              { title: 'members', sql: 'SELECT * FROM members', keep: 'team_id <> 2', hl: ['team_id'] },
              { title: 'teams', sql: 'SELECT * FROM teams', keep: 'id <> 2' },
            ],
            links: MEMBER_LINKS,
          },
          {
            lines: [10, 13],
            title: 'CASCADE deletes them too',
            text: 'One DELETE on teams removed three rows: the team and both of its members.',
            setup: `${FK_BASE()}\nDELETE FROM teams WHERE id = 2;`,
            panels: [
              { title: 'members', sql: 'SELECT * FROM members', hl: ['team_id'] },
              { title: 'teams', sql: 'SELECT * FROM teams' },
            ],
            links: MEMBER_LINKS,
          },
          {
            lines: [10],
            title: 'SET NULL keeps them, unassigned',
            text: 'Same delete with `ON DELETE SET NULL`: Bo and Cy stay, with no team.',
            setup: `${FK_BASE('SET NULL')}\nDELETE FROM teams WHERE id = 2;`,
            panels: [
              { title: 'members', sql: 'SELECT * FROM members', keep: 'team_id IS NOT NULL', hl: ['team_id'] },
              { title: 'teams', sql: 'SELECT * FROM teams' },
            ],
            links: MEMBER_LINKS,
          },
        ],
      },
      problems: [
        {
          q: 'Create a `projects` table whose `owner_id` references `employees(id)` and becomes NULL if that employee is deleted.',
          answer: 'CREATE TABLE projects (\n  id       INTEGER PRIMARY KEY,\n  name     TEXT NOT NULL,\n  owner_id INTEGER REFERENCES employees(id) ON DELETE SET NULL\n);',
          check: 'SELECT "table", "from", "to", on_delete FROM pragma_foreign_key_list(\'projects\');',
        },
        {
          q: 'Our saved `orders` table already breaks its foreign key once. Find the orphan orders.',
          answer: 'SELECT o.id, o.customer_id\nFROM orders AS o\nLEFT JOIN customers AS c ON c.id = o.customer_id\nWHERE c.id IS NULL;',
          why: 'SQLite can also list every violation for you: `PRAGMA foreign_key_check;`.',
        },
        {
          q: 'Choose ON DELETE for: (a) `order_items.order_id → orders`, (b) `orders.customer_id → customers`.',
          answerMd: '(a) **CASCADE**: an item has no meaning once its order is gone. (b) **RESTRICT** (the default): order history matters for accounting, so refuse to delete a customer who has orders, and deactivate them instead.',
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

    {
      id: 'types-keys',
      title: 'Data Types & Choosing Keys',
      minutes: 12,
      level: 'Intermediate',
      summary: "Pick types that can't drift, and keys that never need to change.",
      concept: `
        ### Types that bite
        | Data | Use | Avoid |
        |---|---|---|
        | money | \`NUMERIC(12,2)\` / \`DECIMAL\`, or integer **cents** | \`FLOAT\` / \`REAL\`: 0.1 + 0.2 isn't 0.3 |
        | counts, ids | \`INTEGER\` / \`BIGINT\` | text that looks like a number |
        | timestamps | \`TIMESTAMPTZ\`, stored in **UTC** | local time without a zone |
        | yes / no | \`BOOLEAN\` | \`'Y'\` / \`'N'\` strings |
        | flexible attributes | \`JSONB\` (Postgres) | stuffing everything into JSON |

        **SQLite is loosely typed**: a column's type is only a preference, so \`'10'\` and \`10\` can sit in the same column and compare as different. Declare tables \`STRICT\` to make SQLite reject wrong types.

        ### Choosing a primary key
        - **Surrogate key** (\`id INTEGER PRIMARY KEY\` / \`BIGSERIAL\`): meaningless, never changes. The default choice.
        - **Natural key** (email, ISBN): has meaning, but meanings change. Keep it \`UNIQUE\`, not the primary key.
        - **UUID**: unguessable and creatable anywhere (handy for public URLs and distributed systems). Prefer time-ordered **UUIDv7** over random v4 so new rows land at the end of the index.
        - **Composite key** for bridge tables: \`PRIMARY KEY (order_id, product_id)\`.

        > Sequential ids in public URLs let anyone guess \`/orders/1001\`, \`/orders/1002\`… Use a UUID or slug for anything exposed, and check permissions anyway.
      `,
      walk: {
        rail: false,
        sql: TYPES_SQL,
        steps: [
          {
            lines: [1],
            title: 'Floats are approximations',
            text: '`0.1 + 0.2 - 0.3` should be exactly 0. Instead a tiny leftover remains, because 0.1 and 0.2 have no exact binary form.',
            result: true,
            resultOpts: { hl: ['leftover'] },
          },
          {
            lines: [2],
            title: 'So equality fails',
            text: '`0.1 + 0.2 = 0.3` is **0** (false). A float total can be a fraction of a cent off, which is why money never goes in FLOAT or REAL.',
            result: true,
            resultOpts: { hl: ['is_equal'] },
          },
          {
            lines: [3],
            title: 'Store cents, convert for display',
            text: 'Keep money as whole cents (10 and 20), add exactly, and divide by 100 only when showing it. DECIMAL types do the same job.',
            result: true,
            resultOpts: { hl: ['cents_to_dollars'] },
          },
          {
            lines: [4],
            title: "Text isn't a number",
            text: "`'10' = 10` is **0** in SQLite: one is text, one is an integer. Postgres refuses to compare them at all. Store numbers as numbers.",
            result: true,
            resultOpts: { hl: ['text_equals_int'] },
          },
          {
            lines: [5],
            title: 'What SQLite actually stored',
            text: "`typeof()` shows the storage class of the value: `real` for 75.5. SQLite lets any column hold any type unless the table is `STRICT`.",
            result: true,
            resultOpts: { hl: ['stored_as'] },
          },
        ],
      },
      problems: [
        {
          q: 'Show every order amount converted to whole cents as an integer.',
          answer: 'SELECT id, amount, CAST(ROUND(amount * 100) AS INTEGER) AS amount_cents\nFROM orders;',
        },
        {
          q: 'Create a STRICT table `payments` with an id and a required integer `amount_cents`, and insert one payment of 1999 cents.',
          answer: 'CREATE TABLE payments (\n  id           INTEGER PRIMARY KEY,\n  amount_cents INTEGER NOT NULL\n) STRICT;\n\nINSERT INTO payments (amount_cents) VALUES (1999);',
          check: 'SELECT * FROM payments;',
          why: "Try inserting `'abc'` into it: a STRICT table refuses with \"cannot store TEXT value in INTEGER column\". A normal SQLite table would quietly accept it.",
        },
        {
          q: 'Pick primary keys for: (a) `users` with an email, (b) `order_items`, (c) share links that appear in public URLs.',
          answerMd: '(a) A surrogate `id`, plus `email UNIQUE`: people change emails. (b) The composite `(order_id, product_id)`. (c) A random UUID or slug, so links can\'t be guessed by counting.',
        },
      ],
    },
  ],
};
