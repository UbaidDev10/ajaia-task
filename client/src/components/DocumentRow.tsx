import { Link } from "react-router-dom";
import {
  formatUpdatedAt,
  type DocumentListItem,
} from "../lib/documents";

type Props = {
  doc: DocumentListItem;
  busy: boolean;
  onRename: (doc: DocumentListItem) => void;
  onDelete: (doc: DocumentListItem) => void;
};

export function DocumentRow({ doc, busy, onRename, onDelete }: Props) {
  const canManage = doc.role === "owner" || doc.role === "editor";

  return (
    <li className="doc-row">
      <Link className="doc-main" to={`/docs/${doc.id}`}>
        <span className="doc-title">{doc.title}</span>
        <span className="doc-meta">
          Updated {formatUpdatedAt(doc.updated_at)}
          {doc.role !== "owner" ? ` · Shared by ${doc.owner.name}` : null}
        </span>
      </Link>
      <div className="doc-actions">
        {canManage ? (
          <button
            type="button"
            className="btn-text"
            disabled={busy}
            onClick={() => onRename(doc)}
          >
            Rename
          </button>
        ) : null}
        {doc.role === "owner" ? (
          <button
            type="button"
            className="btn-text danger"
            disabled={busy}
            onClick={() => onDelete(doc)}
          >
            Delete
          </button>
        ) : (
          <span className="role-badge">{doc.role}</span>
        )}
      </div>
    </li>
  );
}
