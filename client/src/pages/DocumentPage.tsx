import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DocumentEditor } from "../components/editor/DocumentEditor";
import { EmptyState } from "../components/EmptyState";
import { LoadingBlock } from "../components/LoadingBlock";
import { ApiError } from "../lib/api";
import { getDocument, type DocumentDetail } from "../lib/documents";
import "./DocumentPage.css";

export function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDocument = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const data = await getDocument(id);
      setDoc(data.document);
    } catch (err) {
      setDoc(null);
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorStatus(err.status);
      } else {
        setError("Could not open this document.");
        setErrorStatus(null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    if (!id) return;

    (async () => {
      setLoading(true);
      setError(null);
      setErrorStatus(null);
      try {
        const data = await getDocument(id);
        if (!cancelled) setDoc(data.document);
      } catch (err) {
        if (!cancelled) {
          setDoc(null);
          if (err instanceof ApiError) {
            setError(err.message);
            setErrorStatus(err.status);
          } else {
            setError("Could not open this document.");
            setErrorStatus(null);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const missingCopy =
    errorStatus === 404
      ? "This document may have been deleted, or it hasn’t been shared with the account you’re using."
      : error ?? "Something went wrong while opening this document.";

  return (
    <div className="doc-page">
      <header className="doc-page-bar">
        <button
          type="button"
          className="btn-text"
          onClick={() => navigate("/")}
        >
          ← Documents
        </button>
        <Link to="/" className="brand-mark">
          Ajaia Task
        </Link>
      </header>

      {loading ? <LoadingBlock label="Opening document…" lines={5} /> : null}

      {!loading && error ? (
        <EmptyState
          title={
            errorStatus === 404
              ? "Document unavailable"
              : "Couldn’t open document"
          }
          description={missingCopy}
          action={
            <>
              {errorStatus !== 404 ? (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void loadDocument()}
                >
                  Try again
                </button>
              ) : null}
              <Link className="btn-secondary inline-link" to="/">
                Back to documents
              </Link>
            </>
          }
        />
      ) : null}

      {!loading && doc ? (
        <DocumentEditor
          key={doc.id}
          document={doc}
          onDocumentChange={setDoc}
        />
      ) : null}
    </div>
  );
}
