import { Collaboration } from "@tiptap/extension-collaboration";
import Underline from "@tiptap/extension-underline";
import StarterKit from "@tiptap/starter-kit";
import type * as Y from "yjs";

/** Must match server `YDOC_FIELD`. */
export const YDOC_FIELD = "default";

export function createCollaborativeExtensions(ydoc: Y.Doc) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      // Undo must be per-user in a shared doc; Collaboration owns history.
      undoRedo: false,
    }),
    Underline,
    Collaboration.configure({ document: ydoc, field: YDOC_FIELD }),
  ];
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
