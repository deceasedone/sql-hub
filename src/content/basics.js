// Module: Foundations (shared by every track)

export default {
  id: 'basics',
  title: 'Foundations',
  blurb: 'Read a table, filter it, and learn the order SQL really runs in.',
  lessons: [
    {
      id: 'select-basics',
      title: 'Tables & Your First SELECT',
      minutes: 8,
      level: 'Beginner',
      summary: 'Pick columns from a table, rename them, and compute new ones.',
      concept: `
        A **table** is a grid. Each **row** is one thing (a customer, an order) and each **column** is one fact about it. Every lesson here uses the same [saved tables](#/tables), so you get to know the data once and then focus on the SQL.

        The smallest useful query has two parts:

        \`\`\`sql
        SELECT column_a, column_b   -- which columns
        FROM table_name;            -- which table
        \`\`\`

        ### What you can put after SELECT
        - Column names, separated by commas.
        - \`*\` for every column. Handy for exploring; in real code list the columns you need.
        - Expressions: \`amount * 1.18\`, \`price - 1\`, \`'hello'\`.
        - An alias with \`AS\` to name the output column: \`amount * 1.18 AS with_tax\`.

        ### Small rules worth knowing
        - Keywords are case-insensitive: \`select\` = \`SELECT\`. Writing them in caps is a readability habit.
        - Text values use **single** quotes: \`'Pune'\`. Double quotes are for names of columns or tables.
        - A query ends with \`;\`. Line breaks and spaces don't matter, so put each clause on its own line.

        > The result of every query is itself a table. That one idea is what lets you nest queries later.
      `,
      walk: {
        sql: `SELECT name,
       country,
       plan AS tier
FROM customers;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'FROM runs first',
            text: 'You write `SELECT` first, but the database starts by loading the table named in `FROM`. Here that is all eight rows of `customers`.',
            panels: [{ sql: 'SELECT * FROM customers' }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'SELECT keeps three columns',
            text: 'Now `SELECT` picks the columns to keep. Every row stays; only the columns shrink.',
            panels: [{ sql: 'SELECT * FROM customers', hl: ['name', 'country', 'plan'], fade: ['id', 'city', 'signup_date'] }],
          },
          {
            lines: [3],
            clause: 'SELECT',
            title: 'AS renames a column',
            text: '`plan AS tier` keeps the data but labels the output column `tier`. The table itself is unchanged.',
            result: true,
            resultOpts: { hl: ['tier'] },
          },
        ],
      },
      problems: [
        {
          q: 'List every product with its name and price.',
          answer: 'SELECT name, price\nFROM products;',
        },
        {
          q: "Show each order's `id` and `amount`, plus a column `with_tax` that is the amount times 1.18.",
          hint: 'An expression in SELECT, named with AS.',
          answer: 'SELECT id, amount, amount * 1.18 AS with_tax\nFROM orders;',
        },
        {
          q: 'Show department names as `department` and their budgets in thousands as `budget_k`.',
          answer: 'SELECT name AS department, budget / 1000 AS budget_k\nFROM departments;',
          why: 'Both columns are integers, so `/` does integer division here. Use `budget / 1000.0` if you want decimals.',
        },
      ],
    },

    {
      id: 'where',
      title: 'Filtering with WHERE',
      minutes: 10,
      level: 'Beginner',
      summary: 'Keep only the rows that pass a test.',
      concept: `
        \`WHERE\` tests every row and keeps the ones where the test is true.

        \`\`\`sql
        SELECT *
        FROM orders
        WHERE status = 'shipped';
        \`\`\`

        ### The tests you'll use most
        | Test | Meaning |
        |---|---|
        | \`=\`, \`<>\` (or \`!=\`) | equal, not equal |
        | \`<\`, \`<=\`, \`>\`, \`>=\` | comparisons; work on numbers, text and ISO dates |
        | \`BETWEEN a AND b\` | from a to b, **both ends included** |
        | \`IN ('UK', 'USA')\` | matches any value in the list |
        | \`LIKE 'P%'\` | pattern: \`%\` is any run of characters, \`_\` is exactly one |
        | \`IS NULL\` | the value is missing (next lessons) |

        Combine tests with \`AND\` (both must pass) and \`OR\` (either passes).

        > Dates here are stored as text like \`'2024-03-15'\`. Because the format is year-month-day, sorting and comparing the text gives the right date order.

        ### Case sensitivity
        In SQLite \`=\` is case-sensitive and \`LIKE\` is not (for plain letters). Other databases differ: Postgres \`LIKE\` is case-sensitive and has \`ILIKE\` for case-insensitive matching.
      `,
      walk: {
        sql: `SELECT id, customer_id, amount
FROM orders
WHERE status = 'shipped'
  AND amount >= 100;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Start with every order',
            text: 'Ten orders, in every status.',
            panels: [{ sql: 'SELECT * FROM orders' }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'Test one: is it shipped?',
            text: "Each row is checked on its own. Rows whose `status` isn't `'shipped'` drop out.",
            panels: [{ sql: 'SELECT * FROM orders', keep: "status = 'shipped'", hl: ['status'] }],
          },
          {
            lines: [3, 4],
            clause: 'WHERE',
            title: 'Test two: is it at least 100?',
            text: 'With `AND`, a row has to pass **both** tests. Order 110 is shipped but only 95, so it goes.',
            panels: [{ sql: 'SELECT * FROM orders', keep: "status = 'shipped' AND amount >= 100", hl: ['status', 'amount'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'Then SELECT trims the columns',
            text: 'Three rows survived. `SELECT` keeps the three columns we asked for.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'Find every customer on the `pro` plan.',
          answer: "SELECT *\nFROM customers\nWHERE plan = 'pro';",
        },
        {
          q: 'Find the orders placed in March 2024.',
          hint: 'BETWEEN includes both ends.',
          answer: "SELECT *\nFROM orders\nWHERE order_date BETWEEN '2024-03-01' AND '2024-03-31';",
        },
        {
          q: 'List the names and countries of customers in the UK or the USA, using `IN`.',
          answer: "SELECT name, country\nFROM customers\nWHERE country IN ('UK', 'USA');",
        },
        {
          q: "Find products whose name starts with 'P' or 'K'.",
          answer: "SELECT *\nFROM products\nWHERE name LIKE 'P%' OR name LIKE 'K%';",
        },
      ],
    },

    {
      id: 'order-of-execution',
      title: 'The Logical Order of Execution',
      minutes: 12,
      level: 'Beginner',
      summary: 'SQL runs its clauses in a fixed order that is not the order you type them.',
      concept: `
        You **write** a query in one order and the database **runs** it in another. Knowing the run order explains most "why doesn't this work?" moments.

        | Runs | Clause | What it does |
        |---|---|---|
        | 1 | \`FROM\` / \`JOIN\` | load the tables and match rows |
        | 2 | \`WHERE\` | keep rows that pass a test |
        | 3 | \`GROUP BY\` | collapse rows into groups |
        | 4 | \`HAVING\` | keep groups that pass a test |
        | 5 | window functions | \`OVER (...)\` calculations |
        | 6 | \`SELECT\` | compute output columns and aliases |
        | 7 | \`DISTINCT\` | drop duplicate rows |
        | 8 | \`ORDER BY\` | sort |
        | 9 | \`LIMIT\` / \`OFFSET\` | keep the first n |

        Every walkthrough in this hub shows this order as a strip above the tables, and numbers each line of the query by when it runs.

        ### What follows from it
        - **An alias made in SELECT doesn't exist yet in WHERE.** \`WHERE with_tax > 200\` fails in Postgres, SQL Server and MySQL. Repeat the expression, or wrap the query in a subquery or CTE. (SQLite quietly allows it. Don't rely on that.)
        - **Aggregates can't go in WHERE.** \`WHERE SUM(amount) > 100\` fails, because groups don't exist until GROUP BY. Filter groups with \`HAVING\`.
        - **ORDER BY can use aliases**, because it runs after SELECT.
        - **LIMIT is last.** It keeps the first rows *after* sorting, which is why \`ORDER BY\` + \`LIMIT\` gives a top-N.

        > This is the *logical* order. The engine may physically do things differently (use an index, filter early), but the result always matches this order.
      `,
      walk: {
        sql: `SELECT customer_id, SUM(amount) AS spent
FROM orders
WHERE status = 'shipped'
GROUP BY customer_id
HAVING SUM(amount) > 100
ORDER BY spent DESC
LIMIT 2;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: '1 · FROM loads the rows',
            text: 'All ten orders.',
            panels: [{ sql: 'SELECT * FROM orders' }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: '2 · WHERE filters rows',
            text: 'Only shipped orders go on. Three rows drop out before any grouping happens.',
            panels: [{ sql: 'SELECT * FROM orders', keep: "status = 'shipped'", hl: ['status'] }],
          },
          {
            lines: [4],
            clause: 'GROUP BY',
            title: '3 · GROUP BY makes groups',
            text: 'Rows with the same `customer_id` are gathered into one group. The colours show the five groups.',
            panels: [{ sql: "SELECT * FROM orders WHERE status = 'shipped' ORDER BY customer_id", group: 'customer_id', hl: ['customer_id'] }],
          },
          {
            lines: [5],
            clause: 'HAVING',
            title: '4 · HAVING filters groups',
            text: 'Each group is now one row with its total. `HAVING` keeps groups over 100, so customers 2 and 9 drop out.',
            panels: [{ sql: "SELECT customer_id, SUM(amount) AS total FROM orders WHERE status = 'shipped' GROUP BY customer_id", key: 'customer_id', keep: 'total > 100', hl: ['total'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: '5 · SELECT names the output',
            text: 'Only now is the alias `spent` created. That is why `WHERE` could not use it, but `ORDER BY` can.',
            panels: [{ role: 'result', title: 'after SELECT', sql: "SELECT customer_id, SUM(amount) AS spent FROM orders WHERE status = 'shipped' GROUP BY customer_id HAVING SUM(amount) > 100", hl: ['spent'] }],
          },
          {
            lines: [6],
            clause: 'ORDER BY',
            title: '6 · ORDER BY sorts',
            text: 'Biggest spender first.',
            panels: [{ role: 'result', title: 'after ORDER BY', sql: "SELECT customer_id, SUM(amount) AS spent FROM orders WHERE status = 'shipped' GROUP BY customer_id HAVING SUM(amount) > 100 ORDER BY spent DESC", hl: ['spent'] }],
          },
          {
            lines: [7],
            clause: 'LIMIT',
            title: '7 · LIMIT keeps the top two',
            text: 'LIMIT runs last, on the sorted rows. Result: the two biggest spenders.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'This query is rejected by most databases. Why? Fix it.\n\n```sql\nSELECT id, amount * 1.18 AS with_tax\nFROM orders\nWHERE with_tax > 200;\n```',
          answer: 'SELECT id, amount * 1.18 AS with_tax\nFROM orders\nWHERE amount * 1.18 > 200;',
          why: '`WHERE` runs before `SELECT`, so the alias `with_tax` does not exist yet. Repeat the expression, or put the query in a subquery and filter outside it.',
        },
        {
          q: 'Put these in the order the database runs them: `ORDER BY`, `WHERE`, `SELECT`, `FROM`, `LIMIT`, `GROUP BY`.',
          answerMd: '`FROM` → `WHERE` → `GROUP BY` → `SELECT` → `ORDER BY` → `LIMIT`',
        },
        {
          q: 'Show the total `amount` per `status`, only for statuses with more than one order, biggest total first.',
          hint: 'Counting rows per group is a group test, so it belongs in HAVING.',
          answer: 'SELECT status, SUM(amount) AS total\nFROM orders\nGROUP BY status\nHAVING COUNT(*) > 1\nORDER BY total DESC;',
          ordered: true,
        },
      ],
    },

    {
      id: 'logic-null',
      title: 'AND / OR Precedence & NULL',
      minutes: 12,
      level: 'Beginner',
      summary: 'Which operator binds first, and why NULL breaks ordinary logic.',
      concept: `
        ### Operator priority
        Inside an expression, SQL applies operators in a fixed priority, highest first:

        1. \`*\` \`/\` \`%\`, then \`+\` \`-\` (arithmetic, like school maths)
        2. comparisons: \`=\` \`<>\` \`<\` \`>\` \`LIKE\` \`IN\` \`BETWEEN\` \`IS\`
        3. \`NOT\`
        4. \`AND\`
        5. \`OR\`

        So \`a OR b AND c\` means \`a OR (b AND c)\`. When you mix AND and OR, **always add parentheses**.

        ### NULL means "unknown"
        NULL isn't zero or an empty string; it is a missing value. Any comparison with NULL gives **unknown**, and WHERE only keeps rows where the test is **true**.

        | Expression | Result |
        |---|---|
        | \`NULL = 'Pune'\` | unknown |
        | \`NULL <> 'Pune'\` | unknown |
        | \`NULL = NULL\` | unknown |
        | \`NULL IS NULL\` | true |
        | \`TRUE OR unknown\` | true |
        | \`FALSE AND unknown\` | false |

        - Test for missing values with \`IS NULL\` / \`IS NOT NULL\`, never \`= NULL\`.
        - \`x NOT IN (1, 2, NULL)\` is never true. Watch for NULLs inside NOT IN lists and subqueries.
        - \`COALESCE(city, 'unknown')\` swaps a NULL for a default.
      `,
      walk: {
        sql: `SELECT name, country, plan
FROM customers
WHERE country = 'UK' OR country = 'USA'
  AND plan = 'pro';`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'Eight customers',
            text: 'The goal was "UK or USA customers on the pro plan". Let\'s see what this query really asks for.',
            panels: [{ sql: 'SELECT * FROM customers' }],
          },
          {
            lines: [3, 4],
            clause: 'WHERE',
            title: 'AND binds first',
            text: "AND has higher priority than OR, so SQL first works out `country = 'USA' AND plan = 'pro'`. Only Gus passes.",
            panels: [{ sql: 'SELECT * FROM customers', keep: "country = 'USA' AND plan = 'pro'", hl: ['country', 'plan'] }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'Then OR adds every UK row',
            text: "The OR takes `country = 'UK'` on its own, so Ben (free) gets in. That isn't what we meant.",
            panels: [{ sql: 'SELECT * FROM customers', keep: "country = 'UK' OR (country = 'USA' AND plan = 'pro')", hl: ['country', 'plan'] }],
          },
          {
            lines: [3, 4],
            clause: 'WHERE',
            title: 'Parentheses fix it',
            text: "`(country = 'UK' OR country = 'USA') AND plan = 'pro'` checks the plan for everyone.",
            panels: [
              { title: 'as written', role: 'result', sql: "SELECT name, country, plan FROM customers WHERE country = 'UK' OR country = 'USA' AND plan = 'pro'" },
              { title: 'with parentheses', role: 'result', sql: "SELECT name, country, plan FROM customers WHERE (country = 'UK' OR country = 'USA') AND plan = 'pro'" },
            ],
          },
          {
            lines: [],
            clause: 'WHERE',
            title: 'NULL fails both tests',
            text: "A side example: `city = 'Pune' OR city <> 'Pune'` looks like it should match everyone. Farah's city is NULL, so both halves are unknown and she is dropped.",
            panels: [{ sql: 'SELECT id, name, city FROM customers', keep: "city = 'Pune' OR city <> 'Pune'", hl: ['city'] }],
          },
        ],
      },
      problems: [
        {
          q: 'Find customers in India or Norway who are on the `pro` plan.',
          answer: "SELECT *\nFROM customers\nWHERE (country = 'India' OR country = 'Norway')\n  AND plan = 'pro';",
        },
        {
          q: 'Find every customer with no city on record.',
          answer: 'SELECT *\nFROM customers\nWHERE city IS NULL;',
        },
        {
          q: "`SELECT * FROM customers WHERE city <> 'Pune'` returns 5 rows, but 6 customers don't live in Pune. Who is missing, and how do you include them?",
          answer: "SELECT *\nFROM customers\nWHERE city <> 'Pune' OR city IS NULL;",
          why: "Farah's city is NULL, and `NULL <> 'Pune'` is unknown, so WHERE drops her. Add `OR city IS NULL`.",
        },
        {
          q: 'Without running it: what do `2 + 3 * 4` and `(2 + 3) * 4` return?',
          answer: 'SELECT 2 + 3 * 4 AS a, (2 + 3) * 4 AS b;',
          answerMd: '`14` and `20`: multiplication runs before addition unless parentheses say otherwise.',
        },
      ],
    },

    {
      id: 'sort-limit-distinct',
      title: 'Sorting, LIMIT & DISTINCT',
      minutes: 10,
      level: 'Beginner',
      summary: 'Order rows, take the top few, and remove duplicates.',
      concept: `
        ### ORDER BY
        - \`ORDER BY price\` sorts low to high (\`ASC\` is the default). \`DESC\` reverses it.
        - Add more columns as tie-breakers: \`ORDER BY country, name\`.
        - You can sort by an alias or an expression: \`ORDER BY total DESC\`.
        - Without ORDER BY, row order is **not guaranteed**, even if it looks stable.
        - Where do NULLs go? SQLite and MySQL put them first in ASC; Postgres puts them last. Use \`NULLS FIRST\` / \`NULLS LAST\` to be explicit.

        ### LIMIT and OFFSET
        \`LIMIT 3\` keeps three rows. \`OFFSET 2\` skips two first. Together with ORDER BY they give "top N" and simple pages. (SQL Server uses \`TOP\` / \`OFFSET … FETCH\`.)

        ### DISTINCT
        \`SELECT DISTINCT city\` removes duplicate **rows** from the output. With several columns, the whole combination must repeat to count as a duplicate. \`COUNT(DISTINCT city)\` counts unique values.

        > DISTINCT runs after SELECT and before ORDER BY, so it de-duplicates exactly the columns you selected.
      `,
      walk: {
        sql: `SELECT DISTINCT city
FROM customers
WHERE city IS NOT NULL
ORDER BY city
LIMIT 3;`,
        steps: [
          {
            lines: [2],
            clause: 'FROM',
            title: 'All customers',
            text: 'Eight rows, with repeated cities and one NULL.',
            panels: [{ sql: 'SELECT * FROM customers' }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: 'Drop the missing city',
            text: "Farah's NULL city is filtered out.",
            panels: [{ sql: 'SELECT * FROM customers', keep: 'city IS NOT NULL', hl: ['city'] }],
          },
          {
            lines: [1],
            clause: 'SELECT',
            title: 'SELECT keeps one column',
            text: 'Seven cities, with repeats. Same colour, same value.',
            panels: [{ title: 'after SELECT city', sql: 'SELECT city FROM customers WHERE city IS NOT NULL', group: 'city', hl: ['city'] }],
          },
          {
            lines: [1],
            clause: 'DISTINCT',
            title: 'DISTINCT removes repeats',
            text: 'Each city now appears once.',
            panels: [{ title: 'after DISTINCT', sql: 'SELECT DISTINCT city FROM customers WHERE city IS NOT NULL', hl: ['city'] }],
          },
          {
            lines: [4],
            clause: 'ORDER BY',
            title: 'Sort A to Z',
            text: 'Text sorts alphabetically.',
            panels: [{ title: 'after ORDER BY', sql: 'SELECT DISTINCT city FROM customers WHERE city IS NOT NULL ORDER BY city', hl: ['city'] }],
          },
          {
            lines: [5],
            clause: 'LIMIT',
            title: 'Keep three',
            text: 'LIMIT runs last, after the sort.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: 'Show the three most expensive products, most expensive first.',
          answer: 'SELECT name, price\nFROM products\nORDER BY price DESC\nLIMIT 3;',
          ordered: true,
        },
        {
          q: 'List each order status once.',
          answer: 'SELECT DISTINCT status\nFROM orders;',
        },
        {
          q: 'List orders by customer, and newest first within each customer.',
          answer: 'SELECT *\nFROM orders\nORDER BY customer_id, order_date DESC;',
          ordered: true,
        },
        {
          q: 'Show the 2nd and 3rd most recent orders.',
          hint: 'Skip one with OFFSET.',
          answer: 'SELECT *\nFROM orders\nORDER BY order_date DESC\nLIMIT 2 OFFSET 1;',
          ordered: true,
        },
      ],
    },
  ],
};
