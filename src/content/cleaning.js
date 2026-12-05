// Module: Data Cleaning (Analyst & Data Scientist track)

export default {
  id: 'cleaning',
  title: 'Data Cleaning',
  blurb: 'Fill gaps, fix text and convert types before you analyse.',
  lessons: [
    {
      id: 'null-handling',
      title: 'COALESCE, NULLIF & Missing Data',
      minutes: 9,
      level: 'Intermediate',
      summary: 'Replace missing values, avoid divide-by-zero, and know where NULLs hide.',
      concept: `
        Real data has gaps. Decide on purpose what each NULL should become.

        | Function | Does |
        |---|---|
        | \`COALESCE(a, b, c)\` | first argument that isn't NULL |
        | \`NULLIF(a, b)\` | NULL if a = b, otherwise a |
        | \`IFNULL(a, b)\` / \`ISNULL\` | two-argument COALESCE (SQLite, MySQL / SQL Server) |

        ### Common moves
        - Label missing categories: \`COALESCE(city, 'Unknown')\`, so they group and sort predictably.
        - Show zero instead of NULL after a LEFT JOIN: \`COALESCE(SUM(o.amount), 0)\`.
        - Safe division: \`total / NULLIF(count, 0)\` returns NULL instead of an error when count is 0.
        - Turn "fake" values into real NULLs: \`NULLIF(TRIM(city), '')\` makes blank strings NULL.

        > Don't fill gaps blindly. Replacing a missing salary with 0 changes the average. Sometimes the honest answer is to leave NULL, or to exclude the row and say so.
      `,
      walk: {
        sql: `SELECT name,
       COALESCE(city, 'Unknown') AS city,
       country
FROM customers
ORDER BY city;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'One missing city',
            text: "Farah's city is NULL.",
            panels: [{ sql: 'SELECT id, name, city, country FROM customers', keep: 'city IS NOT NULL', hl: ['city'] }],
          },
          {
            lines: [2],
            clause: 'SELECT',
            title: 'COALESCE fills the gap',
            text: 'Where `city` is NULL, the second argument is used instead.',
            panels: [{ sql: "SELECT name, city AS original, COALESCE(city, 'Unknown') AS cleaned FROM customers", key: 'name', hl: ['cleaned'] }],
          },
          {
            lines: [5],
            clause: 'ORDER BY',
            title: 'Now it sorts like any value',
            text: "'Unknown' sorts alphabetically, instead of jumping to the top as NULL would in SQLite.",
            result: true,
            resultOpts: { hl: ['city'] },
          },
        ],
      },
      problems: [
        {
          q: 'For each department, show budget per employee. Legal has no employees, so it should show NULL instead of failing.',
          answer: 'SELECT d.name,\n       d.budget / NULLIF(COUNT(e.id), 0) AS budget_per_head\nFROM departments AS d\nLEFT JOIN employees AS e ON e.dept_id = d.id\nGROUP BY d.id, d.name;',
          why: 'SQLite returns NULL for division by zero anyway, but Postgres and SQL Server raise an error. NULLIF makes it safe everywhere.',
        },
        {
          q: 'Count customers per city, grouping the missing city as "Unknown".',
          answer: "SELECT COALESCE(city, 'Unknown') AS city, COUNT(*) AS customers\nFROM customers\nGROUP BY COALESCE(city, 'Unknown');",
        },
        {
          q: "Show every customer's total spend, with 0 for customers who never ordered.",
          answer: 'SELECT c.name, COALESCE(SUM(o.amount), 0) AS spent\nFROM customers AS c\nLEFT JOIN orders AS o ON o.customer_id = c.id\nGROUP BY c.id, c.name;',
        },
      ],
    },

    {
      id: 'text-types',
      title: 'Text Functions & Types',
      minutes: 9,
      level: 'Intermediate',
      summary: 'Trim, slice, combine and convert values.',
      concept: `
        | Task | SQLite | Notes |
        |---|---|---|
        | join text | \`a \\|\\| ' ' \\|\\| b\` | \`CONCAT(a, b)\` in Postgres / MySQL |
        | change case | \`UPPER(x)\`, \`LOWER(x)\` | compare case-insensitively with \`LOWER(a) = LOWER(b)\` |
        | strip spaces | \`TRIM(x)\`, \`LTRIM\`, \`RTRIM\` | |
        | slice | \`SUBSTR(x, start, length)\` | positions start at 1 |
        | find | \`INSTR(x, 'needle')\` | 0 if absent |
        | replace | \`REPLACE(x, 'old', 'new')\` | |
        | length | \`LENGTH(x)\` | |
        | convert | \`CAST(x AS INTEGER)\` | also \`REAL\`, \`TEXT\` |

        - \`||\` with a NULL gives NULL. Wrap parts in COALESCE when building labels.
        - Normalise before grouping: \`LOWER(TRIM(country))\` turns " uk" and "UK" into one group.
        - Postgres adds regex tools (\`~\`, \`regexp_replace\`) and \`SPLIT_PART\` for delimited text.
      `,
      walk: {
        sql: `SELECT name,
       UPPER(SUBSTR(name, 1, 1)) || '.' AS initial,
       LOWER(country) AS country_key,
       name || ' (' || COALESCE(city, '?') || ')' AS label
FROM customers;`,
        steps: [
          {
            lines: [5],
            clause: 'FROM',
            title: 'Raw customers',
            text: 'Names, countries and one missing city.',
            panels: [{ sql: 'SELECT id, name, city, country FROM customers' }],
          },
          {
            lines: [2],
            clause: 'SELECT',
            title: 'Slice and join',
            text: '`SUBSTR(name, 1, 1)` takes the first letter; `||` adds a full stop.',
            panels: [{ role: 'result', title: 'initial', sql: "SELECT name, UPPER(SUBSTR(name, 1, 1)) || '.' AS initial FROM customers", key: 'name', hl: ['initial'] }],
          },
          {
            lines: [3, 4],
            clause: 'SELECT',
            title: 'Normalise and label',
            text: "A lowercase key for joining or grouping, and a readable label. COALESCE stops Farah's label from becoming NULL.",
            result: true,
            resultOpts: { key: 'name', hl: ['country_key', 'label'] },
          },
        ],
      },
      problems: [
        {
          q: 'Make an email for each customer: their name in lowercase followed by `@example.com`.',
          answer: "SELECT name, LOWER(name) || '@example.com' AS email\nFROM customers;",
        },
        {
          q: 'Extract the month number (as an integer) from each order date.',
          answer: 'SELECT id, order_date,\n       CAST(SUBSTR(order_date, 6, 2) AS INTEGER) AS month\nFROM orders;',
        },
        {
          q: 'Which products have a name longer than 6 characters?',
          answer: 'SELECT name, LENGTH(name) AS chars\nFROM products\nWHERE LENGTH(name) > 6;',
        },
      ],
    },
  ],
};
