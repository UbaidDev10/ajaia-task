import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DocumentRow } from "../components/DocumentRow";
import { UploadButton } from "../components/UploadButton";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  createDocument,
  deleteDocument,
  listDocuments,
  renameDocument,
  type DocumentDetail,
  type DocumentListItem,
} from "../lib/documents";
import "./HomePage.css";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const firstName = user?.name.split(" ")[0] ?? "there";

  const [owned, setOwned] = useState<DocumentListItem[]>([]);
  const [shared, setShared] = useState<DocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await listDocuments();
    setOwned(data.owned);
    setShared(data.shared);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await refresh();
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load documents.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  async function handleCreate() {
    setBusy(true);
    setError(null);
    try {
      const { document } = await createDocument("Untitled");
      navigate(`/docs/${document.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not create document.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRename(doc: DocumentListItem) {
    const next = window.prompt("Rename document", doc.title);
    if (next === null) return;
    const title = next.trim();
    if (!title || title === doc.title) return;

    setBusy(true);
    setError(null);
    try {
      await renameDocument(doc.id, title);
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not rename document.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(doc: DocumentListItem) {
    const ok = window.confirm(`Delete “${doc.title}”? This cannot be undone.`);
    if (!ok) return;

    setBusy(true);
    setError(null);
    try {
      await deleteDocument(doc.id);
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not delete document.",
      );
    } finally {
      setBusy(false);
    }
  }

  function handleImported(document: DocumentDetail) {
    navigate(`/docs/${document.id}`);
  }

  return (
    <div className="home">
      <header className="home-topbar">
        <p className="brand-mark">Ajaia Task</p>
        <div className="home-user">
          <span className="user-avatar" aria-hidden="true">
            {user ? initials(user.name) : "?"}
          </span>
          <div className="user-meta">
            <p className="user-name">{user?.name}</p>
            <p className="user-email">{user?.email}</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => logout()}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-copy">
          <p className="eyebrow">Workspace</p>
          <h1>Hello, {firstName}</h1>
          <p className="lede">
            Open a document to keep writing, start a fresh draft, or upload a
            text file.
          </p>
        </div>
        <div className="home-actions">
          <button
            type="button"
            className="btn-primary home-create"
            disabled={busy || loading}
            onClick={handleCreate}
          >
            New document
          </button>
          <UploadButton
            disabled={busy || loading}
            onImported={handleImported}
            onError={(message) => setError(message || null)}
          />
        </div>
      </section>

      {error ? <p className="home-error">{error}</p> : null}

      {loading ? (
        <p className="muted">Loading documents…</p>
      ) : (
        <>
          <section className="doc-section" aria-labelledby="owned-heading">
            <div className="doc-section-head">
              <h2 id="owned-heading">My documents</h2>
              <span className="doc-count">{owned.length}</span>
            </div>
            {owned.length === 0 ? (
              <div className="home-empty compact">
                <div className="empty-glow" aria-hidden="true" />
                <h3>No documents yet</h3>
                <p>Create your first draft to get started.</p>
              </div>
            ) : (
              <ul className="doc-list">
                {owned.map((doc) => (
                  <DocumentRow
                    key={doc.id}
                    doc={doc}
                    busy={busy}
                    onRename={handleRename}
                    onDelete={handleDelete}
                  />
                ))}
              </ul>
            )}
          </section>

          <section className="doc-section" aria-labelledby="shared-heading">
            <div className="doc-section-head">
              <h2 id="shared-heading">Shared with me</h2>
              <span className="doc-count">{shared.length}</span>
            </div>
            {shared.length === 0 ? (
              <p className="doc-empty-note">
                Documents others share with you will appear here.
              </p>
            ) : (
              <ul className="doc-list">
                {shared.map((doc) => (
                  <DocumentRow
                    key={doc.id}
                    doc={doc}
                    busy={busy}
                    onRename={
                      doc.role === "editor" ? handleRename : undefined
                    }
                    onDelete={undefined}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
