export type ShareRole = "viewer" | "editor";

export type UserRow = {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
};

export type DocumentRow = {
  id: string;
  owner_id: string;
  title: string;
  content: string;
  /** Yjs CRDT state; null until the document is first opened for editing. */
  ydoc_state: Uint8Array | Buffer | null;
  revision: number;
  created_at: string;
  updated_at: string;
};

export type DocumentShareRow = {
  document_id: string;
  user_id: string;
  role: ShareRole;
  created_at: string;
};

export type DocumentPresenceRow = {
  document_id: string;
  user_id: string;
  last_seen_at: string;
};

/** Empty TipTap/ProseMirror document JSON. */
export const EMPTY_DOC_CONTENT = JSON.stringify({
  type: "doc",
  content: [{ type: "paragraph" }],
});

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  ydoc_state BLOB,
  revision INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS documents_owner_id_idx ON documents(owner_id);

CREATE TABLE IF NOT EXISTS document_shares (
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (document_id, user_id)
);

CREATE INDEX IF NOT EXISTS document_shares_user_id_idx ON document_shares(user_id);

CREATE TABLE IF NOT EXISTS document_presence (
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY (document_id, user_id)
);
`;
