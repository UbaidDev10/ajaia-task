import { EditorContent, useEditor } from "@tiptap/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDocumentSync } from "../../hooks/useDocumentSync";
import { ApiError } from "../../lib/api";
import { createCollaborativeExtensions, initials } from "../../lib/collab";
import {
  downloadDocumentMarkdown,
  type DocumentDetail,
} from "../../lib/documents";
import { createCollabSession } from "../../lib/sync-engine";
import { ShareDialog } from "../ShareDialog";
import { EditorToolbar } from "./EditorToolbar";
import "./DocumentEditor.css";

type Props = {
  document: DocumentDetail;
  onDocumentChange?: (doc: DocumentDetail) => void;
};

export function DocumentEditor({ document, onDocumentChange }: Props) {
  const readOnly = document.role === "viewer";
  const isOwner = document.role === "owner";
  const canEdit = !readOnly;

  const [session] = useState(() =>
    createCollabSession({
      ydocState: document.ydocState,
      revision: document.revision,
    }),
  );

  const extensions = useMemo(
    () => createCollaborativeExtensions(session.ydoc),
    [session],
  );

  const editor = useEditor({
    extensions,
    editable: canEdit,
    editorProps: {
      attributes: {
        class: "doc-content",
        "aria-label": "Document content",
      },
    },
  });

  useEffect(() => {
    editor?.setEditable(canEdit);
  }, [editor, canEdit]);

  const [title, setTitle] = useState(document.title);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const handleRemoteTitle = useCallback(
    (remoteTitle: string) => {
      if (globalThis.document.activeElement === titleInputRef.current) return;
      setTitle(remoteTitle);
      onDocumentChange?.({ ...document, title: remoteTitle });
    },
    [document, onDocumentChange],
  );

  const { status, collaborators, saveTitle, flush, retry } = useDocumentSync({
    documentId: document.id,
    session,
    role: document.role,
    onRemoteTitle: handleRemoteTitle,
  });

  function handleTitleChange(value: string) {
    setTitle(value);
    if (value.trim() !== "") saveTitle(value.trim());
  }

  function handleTitleBlur() {
    if (!canEdit) return;
    const next = title.trim();
    if (!next) {
      setTitle(document.title);
      return;
    }
    if (next !== document.title) {
      saveTitle(next);
      onDocumentChange?.({ ...document, title: next });
    }
  }

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      if (canEdit && status.state !== "saved") {
        const ok = await flush();
        if (!ok) {
          throw new Error("Save your changes before exporting.");
        }
      }
      await downloadDocumentMarkdown(document.id, title);
    } catch (err) {
      setExportError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not export Markdown.",
      );
    } finally {
      setExporting(false);
    }
  }

  const isSaving = status.state === "unsaved" || status.state === "saving";

  return (
    <div className="document-editor">
      <div className="editor-meta">
        <p className="eyebrow">
          {document.role === "owner"
            ? "Owned by you"
            : document.role === "editor"
              ? "Can edit"
              : "View only"}
        </p>
        <div className="editor-meta-actions">
          {collaborators.length > 0 ? (
            <ul
              className="presence-avatars"
              aria-label="Also in this document"
            >
              {collaborators.map((person) => (
                <li
                  key={person.id}
                  className="presence-avatar"
                  title={`${person.name} is here`}
                >
                  <span aria-hidden="true">{initials(person.name)}</span>
                  <span className="sr-only">{person.name}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            className="btn-secondary share-open"
            disabled={exporting}
            onClick={() => void handleExport()}
          >
            {exporting ? "Exporting…" : "Export .md"}
          </button>
          {isOwner ? (
            <button
              type="button"
              className="btn-secondary share-open"
              onClick={() => setShareOpen(true)}
            >
              Share
            </button>
          ) : null}
          {canEdit ? (
            <p
              className={`save-status ${status.state === "error" ? "is-error" : ""}`}
              aria-live="polite"
            >
              {isSaving ? (
                <>
                  <span className="save-spinner" aria-hidden="true" />
                  <span className="sr-only">Saving</span>
                </>
              ) : status.state === "error" ? (
                <>
                  Not saved
                  <button
                    type="button"
                    className="btn-text retry"
                    onClick={() => retry()}
                  >
                    Retry
                  </button>
                </>
              ) : (
                "Saved"
              )}
            </p>
          ) : null}
        </div>
      </div>

      {isOwner ? (
        <ShareDialog
          open={shareOpen}
          documentId={document.id}
          onClose={() => setShareOpen(false)}
        />
      ) : null}

      {readOnly ? (
        <h1 className="editor-title-readonly">{title}</h1>
      ) : (
        <input
          ref={titleInputRef}
          className="editor-title-input"
          value={title}
          aria-label="Document title"
          onChange={(e) => handleTitleChange(e.target.value)}
          onBlur={handleTitleBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
      )}

      {status.state === "error" ? (
        <p className="editor-error">{status.message}</p>
      ) : null}
      {exportError ? <p className="editor-error">{exportError}</p> : null}

      {readOnly ? (
        <p className="viewer-banner">
          You can view this document, but only editors and the owner can change
          it. Live updates still appear while others edit.
        </p>
      ) : editor ? (
        <EditorToolbar editor={editor} />
      ) : null}

      <div className={`editor-sheet ${readOnly ? "is-readonly" : ""}`}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
