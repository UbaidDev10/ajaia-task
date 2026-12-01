import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import "./EditorToolbar.css";

type Props = {
  editor: Editor;
};

export function EditorToolbar({ editor }: Props) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      bulletList: current.isActive("bulletList"),
      orderedList: current.isActive("orderedList"),
      heading1: current.isActive("heading", { level: 1 }),
      heading2: current.isActive("heading", { level: 2 }),
      heading3: current.isActive("heading", { level: 3 }),
      canUndo: current.can().chain().focus().undo().run(),
      canRedo: current.can().chain().focus().redo().run(),
    }),
  });

  return (
    <div className="editor-toolbar" role="toolbar" aria-label="Formatting">
      <button
        type="button"
        className={state.bold ? "is-active" : undefined}
        aria-pressed={state.bold}
        aria-label="Bold"
        title="Bold"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        B
      </button>
      <button
        type="button"
        className={state.italic ? "is-active" : undefined}
        aria-pressed={state.italic}
        aria-label="Italic"
        title="Italic"
        style={{ fontStyle: "italic" }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        I
      </button>
      <button
        type="button"
        className={state.underline ? "is-active" : undefined}
        aria-pressed={state.underline}
        aria-label="Underline"
        title="Underline"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        U
      </button>

      <span className="toolbar-divider" aria-hidden="true" />

      <button
        type="button"
        className={state.heading1 ? "is-active" : undefined}
        aria-pressed={state.heading1}
        aria-label="Heading 1"
        title="Heading 1"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
      >
        H1
      </button>
      <button
        type="button"
        className={state.heading2 ? "is-active" : undefined}
        aria-pressed={state.heading2}
        aria-label="Heading 2"
        title="Heading 2"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        H2
      </button>
      <button
        type="button"
        className={state.heading3 ? "is-active" : undefined}
        aria-pressed={state.heading3}
        aria-label="Heading 3"
        title="Heading 3"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        H3
      </button>

      <span className="toolbar-divider" aria-hidden="true" />

      <button
        type="button"
        className={state.bulletList ? "is-active" : undefined}
        aria-pressed={state.bulletList}
        aria-label="Bulleted list"
        title="Bulleted list"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        • List
      </button>
      <button
        type="button"
        className={state.orderedList ? "is-active" : undefined}
        aria-pressed={state.orderedList}
        aria-label="Numbered list"
        title="Numbered list"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        1. List
      </button>

      <span className="toolbar-divider" aria-hidden="true" />

      <button
        type="button"
        aria-label="Undo"
        title="Undo"
        disabled={!state.canUndo}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().undo().run()}
      >
        Undo
      </button>
      <button
        type="button"
        aria-label="Redo"
        title="Redo"
        disabled={!state.canRedo}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.chain().focus().redo().run()}
      >
        Redo
      </button>
    </div>
  );
}
