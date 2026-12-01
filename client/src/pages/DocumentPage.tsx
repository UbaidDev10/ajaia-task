import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DocumentEditor } from "../components/editor/DocumentEditor";
import { ApiError } from "../lib/api";
import { getDocument, type DocumentDetail } from "../lib/documents";
import "./DocumentPage.css";

export function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getDocument(id);
        if (!cancelled) setDoc(data.document);
      } catch (err) {
        if (!cancelled) {
          setDoc(null);
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not open this document.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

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

      {loading ? <p className="muted">Opening document…</p> : null}

      {!loading && error ? (
        <section className="doc-missing">
          <h1>Document unavailable</h1>
          <p>{error}</p>
          <Link className="btn-primary inline" to="/">
            Back to documents
          </Link>
        </section>
      ) : null}

      {!loading && doc ? (
        <DocumentEditor document={doc} onDocumentChange={setDoc} />
      ) : null}
    </div>
  );
}
