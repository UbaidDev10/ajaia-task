import Underline from "@tiptap/extension-underline";
import type { JSONContent } from "@tiptap/react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/api";
import {
  downloadDocumentMarkdown,
  saveDocument,
  type DocumentDetail,
} from "../../lib/documents";
import { ShareDialog } from "../ShareDialog";
import { EditorToolbar } from "./EditorToolbar";
import "./DocumentEditor.css";

type SaveState = "saved" | "unsaved" | "saving" | "error";

type Props = {
  document: DocumentDetail;
  onDocumentChange?: (doc: DocumentDetail) => void;
};

const AUTOSAVE_MS = 700;

export function DocumentEditor({ document, onDocumentChange }: Props) {
  const readOnly = document.role === "viewer";
  const isOwner = document.role === "owner";
  const [title, setTitle] = useState(document.title);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const titleRef = useRef(document.title);
  const contentRef = useRef<JSONContent>(
    (document.content as JSONContent) ?? { type: "doc", content: [] },
  );
  const saveTimer = useRef<number | null>(null);
  const saveGeneration = useRef(0);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
    ],
    content: contentRef.current,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: "doc-content",
        "aria-label": "Document content",
      },
    },
    onUpdate: ({ editor: current }) => {
      if (readOnly) return;
      contentRef.current = current.getJSON();
      queueSave();
    },
  });

  useEffect(() => {
    titleRef.current = document.title;
    setTitle(document.title);
    contentRef.current =
      (document.content as JSONContent) ?? { type: "doc", content: [] };
    setSaveState("saved");
    setSaveError(null);
    editor?.commands.setContent(contentRef.current, { emitUpdate: false });
  }, [document.id, editor]);

  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [editor, readOnly]);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (saveState === "unsaved" || saveState === "saving") {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  function queueSave() {
    setSaveState("unsaved");
    setSaveError(null);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void persist();
    }, AUTOSAVE_MS);
  }

  async function persist(overrides?: { title?: string }) {
    if (readOnly) return;
    if (saveTimer.current) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }

    const generation = ++saveGeneration.current;
    const nextTitle = (overrides?.title ?? titleRef.current).trim();
    if (!nextTitle) {
      setSaveState("error");
      setSaveError("Title cannot be empty.");
      return;
    }

    setSaveState("saving");
    try {
      const { document: updated } = await saveDocument(document.id, {
        title: nextTitle,
        content: contentRef.current,
      });
      if (generation !== saveGeneration.current) return;
      titleRef.current = updated.title;
      setTitle(updated.title);
      contentRef.current = updated.content as JSONContent;
      setSaveState("saved");
      setSaveError(null);
      onDocumentChange?.(updated);
    } catch (err) {
      if (generation !== saveGeneration.current) return;
      setSaveState("error");
      setSaveError(
        err instanceof ApiError ? err.message : "Could not save document.",
      );
    }
  }

  function handleTitleBlur() {
    if (readOnly) return;
    const next = title.trim();
    if (!next) {
      setTitle(titleRef.current);
      return;
    }
    if (next !== titleRef.current) {
      titleRef.current = next;
      void persist({ title: next });
    }
  }

  const isSaving = saveState === "unsaved" || saveState === "saving";

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      if (!readOnly && (saveState === "unsaved" || saveState === "saving")) {
        await persist();
      }
      await downloadDocumentMarkdown(document.id, titleRef.current);
    } catch (err) {
      setExportError(
        err instanceof ApiError ? err.message : "Could not export Markdown.",
      );
    } finally {
      setExporting(false);
    }
  }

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
          {!readOnly ? (
            <p
              className={`save-status ${saveState === "error" ? "is-error" : ""}`}
              aria-live="polite"
            >
              {isSaving ? (
                <>
                  <span className="save-spinner" aria-hidden="true" />
                  <span className="sr-only">Saving</span>
                </>
              ) : saveState === "error" ? (
                <>
                  Not saved
                  <button
                    type="button"
                    className="btn-text retry"
                    onClick={() => void persist()}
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
        <h1 className="editor-title-readonly">{document.title}</h1>
      ) : (
        <input
          className="editor-title-input"
          value={title}
          aria-label="Document title"
          onChange={(e) => {
            setTitle(e.target.value);
            titleRef.current = e.target.value;
            queueSave();
          }}
          onBlur={handleTitleBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
      )}

      {saveError ? <p className="editor-error">{saveError}</p> : null}
      {exportError ? <p className="editor-error">{exportError}</p> : null}

      {readOnly ? (
        <p className="viewer-banner">
          You can view this document, but only editors and the owner can change
          it.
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
