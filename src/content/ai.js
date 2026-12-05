// Module: SQL for AI Engineers (SWE / AI Engineer track)

const SCORE = 'd.e1 * 0.85 + d.e2 * 0.15 + d.e3 * 0.2';

export default {
  id: 'ai',
  title: 'SQL for AI Engineers',
  blurb: 'JSON columns, vector similarity for retrieval, and keeping LLM- and app-generated SQL safe.',
  lessons: [
    {
      id: 'json',
      title: 'JSON Columns',
      minutes: 11,
      level: 'Intermediate',
      summary: 'Query semi-structured data stored inside a column.',
      concept: `
        LLM outputs, event payloads and API responses are often JSON. Modern databases can store it in a column and query inside it.

        | Task | SQLite | Postgres (jsonb) |
        |---|---|---|
        | read a field as a value | \`meta ->> '$.views'\` or \`json_extract(meta, '$.views')\` | \`meta ->> 'views'\` |
        | read nested | \`meta ->> '$.author.name'\` | \`meta #>> '{author,name}'\` |
        | expand an array to rows | \`json_each(meta, '$.tags')\` | \`jsonb_array_elements(meta->'tags')\` |
        | build JSON | \`json_object('id', id)\`, \`json_group_array(x)\` | \`jsonb_build_object\`, \`json_agg\` |
        | does a key exist? | \`json_extract(meta, '$.k') IS NOT NULL\` | \`meta ? 'k'\` |

        ### Columns or JSON?
        - Use **real columns** for anything you filter, join, sort or constrain often: they're typed, indexed and validated.
        - Use **JSON** for flexible or sparse attributes, raw payloads, and data you mostly read whole.
        - If you filter on a JSON field a lot, index the expression (\`CREATE INDEX … ON docs (meta ->> '$.lang')\`) or promote it to a column.
      `,
      walk: {
        sql: `SELECT title,
       meta ->> '$.views' AS views,
       meta ->> '$.lang'  AS lang
FROM docs
WHERE meta ->> '$.lang' = 'en'
ORDER BY views DESC;`,
        steps: [
          {
            lines: [4],
            clause: 'FROM',
            title: 'A JSON column',
            text: '`meta` holds a small JSON object per doc.',
            panels: [{ sql: 'SELECT id, title, meta FROM docs', hl: ['meta'] }],
          },
          {
            lines: [2, 3],
            clause: 'SELECT',
            title: 'Pull fields out',
            text: '`->>` reads a field as a plain value (a number or text), ready to compare and sort.',
            panels: [{ sql: "SELECT id, title, meta ->> '$.views' AS views, meta ->> '$.lang' AS lang FROM docs", hl: ['views', 'lang'] }],
          },
          {
            lines: [5],
            clause: 'WHERE',
            title: 'Filter on a JSON field',
            text: 'Exactly like a normal column.',
            panels: [{ sql: "SELECT id, title, meta ->> '$.views' AS views, meta ->> '$.lang' AS lang FROM docs", keep: "lang = 'en'", hl: ['lang'] }],
          },
          {
            lines: [6],
            clause: 'ORDER BY',
            title: 'Most viewed English docs',
            text: 'Sorted by the extracted number.',
            result: true,
            resultOpts: { key: 'title', hl: ['views'] },
          },
        ],
      },
      problems: [
        {
          q: 'Total views per topic.',
          answer: "SELECT topic, SUM(meta ->> '$.views') AS views\nFROM docs\nGROUP BY topic;",
        },
        {
          q: 'Which docs have more than 100 views?',
          answer: "SELECT title\nFROM docs\nWHERE meta ->> '$.views' > 100;",
        },
        {
          q: "Turn the JSON array `[\"sql\", \"ai\", \"rag\"]` into one row per value.",
          answer: "SELECT value\nFROM json_each('[\"sql\", \"ai\", \"rag\"]');",
        },
      ],
    },

    {
      id: 'vector-search',
      title: 'Vector Similarity Search (RAG)',
      minutes: 14,
      level: 'Advanced',
      summary: 'Find the documents closest in meaning to a query: the retrieval step of RAG.',
      concept: `
        An **embedding model** turns text into a vector of numbers, so that texts with similar meaning get similar vectors. Retrieval-augmented generation (**RAG**) embeds the user's question, finds the nearest document vectors, and passes those documents to the LLM as context.

        Our \`docs\` table has toy 3-number embeddings (\`e1, e2, e3\`). Real ones have hundreds or thousands of dimensions, but the SQL idea is the same.

        ### Similarity
        - **Dot product**: \`a1*b1 + a2*b2 + a3*b3\`. Higher means more similar. Equals cosine similarity when vectors are normalised (length 1), which most embedding APIs do.
        - **Cosine similarity**: dot product ÷ (length of a × length of b). Ignores vector length.
        - **Euclidean distance**: smaller means more similar.

        ### Top-k retrieval
        \`ORDER BY score DESC LIMIT k\`. Combine it with ordinary filters (language, tenant, permissions): that's **hybrid search**, and it's where SQL shines.

        ### In production
        - Postgres + **pgvector**: a \`vector(1536)\` column, \`ORDER BY embedding <=> :q LIMIT 5\` (\`<=>\` is cosine distance), with an HNSW or IVFFlat index for approximate nearest-neighbour speed.
        - SQLite: the **sqlite-vec** extension. Also dedicated vector DBs; the concepts transfer.
        - Always filter by permissions **in the query**, so the model never retrieves what the user can't see.
      `,
      walk: {
        sql: `WITH q AS (SELECT 0.85 AS q1, 0.15 AS q2, 0.2 AS q3)
SELECT d.title,
       d.e1 * q.q1 + d.e2 * q.q2 + d.e3 * q.q3 AS score
FROM docs AS d, q
ORDER BY score DESC
LIMIT 3;`,
        steps: [
          {
            lines: [1],
            clause: 'FROM',
            title: "The question's embedding",
            text: '"I can\'t log in" embedded as (0.85, 0.15, 0.2). Heavy on dimension 1, which our toy space uses for account topics.',
            panels: [{ title: 'query vector', sql: 'SELECT 0.85 AS q1, 0.15 AS q2, 0.2 AS q3', hl: ['q1', 'q2', 'q3'] }],
          },
          {
            lines: [4],
            clause: 'FROM',
            title: 'Every document has a vector',
            text: 'Six docs, three dimensions each.',
            panels: [{ sql: 'SELECT id, title, topic, e1, e2, e3 FROM docs', group: 'topic', hl: ['e1', 'e2', 'e3'] }],
          },
          {
            lines: [2, 3],
            clause: 'SELECT',
            title: 'Score each doc by dot product',
            text: 'Multiply matching dimensions and add them up. Account docs score highest.',
            panels: [{ title: 'scored', sql: `SELECT d.id, d.title, d.topic, ROUND(${SCORE}, 3) AS score FROM docs d`, group: 'topic', hl: ['score'] }],
          },
          {
            lines: [5, 6],
            clause: 'LIMIT',
            title: 'Top 3 → context for the LLM',
            text: 'These three docs would be pasted into the prompt.',
            result: true,
            resultOpts: { key: 'title', hl: ['score'] },
          },
        ],
      },
      problems: [
        {
          q: "Hybrid search: same query vector (0.85, 0.15, 0.2), but only English docs (`meta ->> '$.lang' = 'en'`). Top 2.",
          answer: "SELECT title,\n       e1 * 0.85 + e2 * 0.15 + e3 * 0.2 AS score\nFROM docs\nWHERE meta ->> '$.lang' = 'en'\nORDER BY score DESC\nLIMIT 2;",
          ordered: true,
        },
        {
          q: 'Rank all docs by **cosine** similarity to the query (0.1, 0.8, 0.3).',
          hint: 'Divide the dot product by both vector lengths: SQRT(e1*e1 + e2*e2 + e3*e3).',
          answer: 'SELECT title,\n       (e1 * 0.1 + e2 * 0.8 + e3 * 0.3)\n       / (SQRT(e1 * e1 + e2 * e2 + e3 * e3) * SQRT(0.1 * 0.1 + 0.8 * 0.8 + 0.3 * 0.3)) AS cosine\nFROM docs\nORDER BY cosine DESC;',
          ordered: true,
        },
        {
          q: 'Which doc is most similar to doc 3 ("Refund policy"), excluding itself?',
          hint: 'Self-join docs: one side is doc 3, the other is every other doc.',
          answer: 'SELECT b.title,\n       a.e1 * b.e1 + a.e2 * b.e2 + a.e3 * b.e3 AS score\nFROM docs AS a\nJOIN docs AS b ON b.id <> a.id\nWHERE a.id = 3\nORDER BY score DESC\nLIMIT 1;',
        },
      ],
    },

    {
      id: 'safe-sql',
      title: 'Safe SQL from Apps & LLMs',
      minutes: 12,
      level: 'Advanced',
      summary: 'Parameterised queries, injection, and guardrails for text-to-SQL agents.',
      concept: `
        ### SQL injection
        Building SQL by pasting user input into a string lets the input **become code**:
        \`\`\`
        "SELECT * FROM customers WHERE name = '" + input + "'"
        input = Nobody' OR '1'='1
        \`\`\`
        The WHERE becomes always-true and the whole table leaks. With \`'; DROP TABLE …\` it can be worse.

        ### The fix: parameters
        Send the SQL and the values **separately**. The driver never treats a value as SQL:
        \`\`\`
        db.prepare("SELECT * FROM customers WHERE name = ?").all(input)        // JS
        cur.execute("SELECT * FROM customers WHERE name = %s", (input,))       # Python
        \`\`\`
        Parameters can't stand in for table or column names. For those, pick from an allowlist in code.

        ### Guardrails for text-to-SQL agents
        When an LLM writes SQL, assume it will sometimes write something wrong or harmful:
        - connect as a **read-only role** with access only to approved **views**, not raw tables;
        - parse the SQL and accept a **single SELECT** only; reject \`;\`-chained statements;
        - enforce a \`LIMIT\` and a **statement timeout**;
        - apply tenant and permission filters with row-level security or in the views, never by asking the model nicely;
        - give the model the schema plus column descriptions and a few example queries, which improves accuracy far more than prompt tricks.
      `,
      walk: {
        sql: `SELECT id, name, plan
FROM customers
WHERE name = 'Nobody' OR '1' = '1';`,
        steps: [
          {
            lines: [3],
            clause: 'WHERE',
            title: 'What the developer intended',
            text: "Look up one customer by name. For the input `Nobody`, nothing matches.",
            panels: [{ title: "WHERE name = 'Nobody'", sql: 'SELECT id, name, plan FROM customers', keep: "name = 'Nobody'" }],
          },
          {
            lines: [3],
            clause: 'WHERE',
            title: "What the input `Nobody' OR '1'='1` produced",
            text: "The quote in the input closed the string, and `OR '1' = '1'` is true for every row.",
            panels: [{ title: 'injected WHERE', sql: 'SELECT id, name, plan FROM customers', keep: "name = 'Nobody' OR '1' = '1'", hl: ['name'] }],
          },
          {
            lines: [1, 2, 3],
            clause: 'SELECT',
            title: 'The whole table leaks',
            text: 'With a parameter (`WHERE name = ?`), the same input would just be an odd name that matches nobody.',
            result: true,
          },
        ],
      },
      problems: [
        {
          q: "Rewrite `\"SELECT * FROM orders WHERE status = '\" + status + \"'\"` safely, in any language.",
          answerMd: 'Use a placeholder and pass the value separately:\n\n- JS (better-sqlite3): `db.prepare("SELECT * FROM orders WHERE status = ?").all(status)`\n- Python: `cur.execute("SELECT * FROM orders WHERE status = ?", (status,))`\n- Postgres drivers often use `$1` or `%s`.',
        },
        {
          q: 'Create a view `public_customers` with only `id`, `name` and `country`, the safe surface you would let an LLM query.',
          answer: 'CREATE VIEW public_customers AS\nSELECT id, name, country\nFROM customers;',
          check: 'SELECT * FROM public_customers;',
        },
        {
          q: 'An agent generated these. Which should a read-only guardrail reject?\n\n1. `SELECT name FROM customers LIMIT 10`\n2. `SELECT * FROM orders; DELETE FROM orders`\n3. `UPDATE customers SET plan = \'pro\'`\n4. `WITH t AS (SELECT * FROM orders) SELECT COUNT(*) FROM t`',
          answerMd: 'Reject **2** (two statements, one of them a DELETE) and **3** (a write). Accept 1 and 4: a CTE that only reads is still a single read-only query.',
        },
      ],
    },
  ],
};
