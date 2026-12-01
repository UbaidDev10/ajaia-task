import { DEMO_ACCOUNTS, DEMO_PASSWORD, WELCOME_DOC_ID } from "./demo-accounts.js";
import type { SqliteDatabase } from "./database.js";
import { hashPassword } from "./passwords.js";

const WELCOME_CONTENT = JSON.stringify({
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Welcome to Ajaia Task" }],
    },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "This is a seeded document for Maya. Use it to try editing, saving, and sharing once those flows are available.",
        },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Sign in with a demo account" }],
            },
          ],
        },
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Open this document and make a change" }],
            },
          ],
        },
        {
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: [
                { type: "text", text: "Share it with Jordan or Sam to test access" },
              ],
            },
          ],
        },
      ],
    },
  ],
});

export function seed(db: SqliteDatabase): void {
  const now = new Date().toISOString();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  const insertUser = db.prepare(`
    INSERT INTO users (id, email, name, password_hash, created_at)
    VALUES (@id, @email, @name, @password_hash, @created_at)
    ON CONFLICT(email) DO UPDATE SET
      name = excluded.name,
      password_hash = excluded.password_hash
  `);

  const insertDoc = db.prepare(`
    INSERT INTO documents (id, owner_id, title, content, ydoc_state, revision, created_at, updated_at)
    VALUES (@id, @owner_id, @title, @content, NULL, 0, @created_at, @updated_at)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      content = excluded.content,
      ydoc_state = NULL,
      revision = revision + 1,
      updated_at = excluded.updated_at
  `);

  db.exec("BEGIN");
  try {
    for (const account of DEMO_ACCOUNTS) {
      insertUser.run({
        id: account.id,
        email: account.email,
        name: account.name,
        password_hash: passwordHash,
        created_at: now,
      });
    }

    insertDoc.run({
      id: WELCOME_DOC_ID,
      owner_id: DEMO_ACCOUNTS[0].id,
      title: "Welcome to Ajaia Task",
      content: WELCOME_CONTENT,
      created_at: now,
      updated_at: now,
    });

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
