import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DocumentRow } from "../components/DocumentRow";
import { EmptyState } from "../components/EmptyState";
import { LoadingBlock } from "../components/LoadingBlock";
import { StatusBanner } from "../components/StatusBanner";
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
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await listDocuments();
    setOwned(data.owned);
    setShared(data.shared);
  }, []);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError(null);
    try {
      await refresh();
    } catch (err) {
      setLoadFailed(true);
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load documents.",
      );
    } finally {
      setLoading(false);
    }
  }, [refresh]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadFailed(false);
      setError(null);
      try {
        await refresh();
      } catch (err) {
        if (!cancelled) {
          setLoadFailed(true);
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

      {error ? (
        <StatusBanner
          message={error}
          onRetry={loadFailed ? () => void loadDocuments() : undefined}
          onDismiss={() => setError(null)}
        />
      ) : null}

      {loading ? (
        <LoadingBlock label="Loading documents…" lines={4} />
      ) : null}

      {!loading && loadFailed ? (
        <EmptyState
          title="Couldn’t load your workspace"
          description="Check that the API is running, then try again."
          action={
            <button
              type="button"
              className="btn-primary"
              onClick={() => void loadDocuments()}
            >
              Try again
            </button>
          }
        />
      ) : null}

      {!loading && !loadFailed ? (
        <>
          <section className="doc-section" aria-labelledby="owned-heading">
            <div className="doc-section-head">
              <h2 id="owned-heading">My documents</h2>
              <span className="doc-count">{owned.length}</span>
            </div>
            {owned.length === 0 ? (
              <EmptyState
                compact
                title="No documents yet"
                description="Start a blank draft or upload a .txt / .md file."
                action={
                  <>
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={busy}
                      onClick={handleCreate}
                    >
                      New document
                    </button>
                    <UploadButton
                      disabled={busy}
                      onImported={handleImported}
                      onError={(message) => setError(message || null)}
                    />
                  </>
                }
              />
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
              <EmptyState
                compact
                title="Nothing shared yet"
                description="When someone shares a document with you, it shows up here with a viewer or editor badge."
              />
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
      ) : null}
    </div>
  );
}
