import { getSchema, type JSONContent } from "@tiptap/core";
import Underline from "@tiptap/extension-underline";
import type { Schema } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { prosemirrorJSONToYDoc, yDocToProsemirrorJSON } from "@tiptap/y-tiptap";
import type * as Y from "yjs";

/** Must match the Collaboration `field` on the client. */
export const YDOC_FIELD = "default";

export const EMPTY_DOCUMENT: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const STARTER_KIT_OPTIONS = {
  heading: { levels: [1, 2, 3] as (1 | 2 | 3)[] },
};

const editorExtensions = [
  StarterKit.configure(STARTER_KIT_OPTIONS),
  Underline,
];

let cachedSchema: Schema | undefined;

export function getDocumentSchema(): Schema {
  cachedSchema ??= getSchema(editorExtensions);
  return cachedSchema;
}

export function canonicalContent(content: JSONContent): JSONContent {
  return getDocumentSchema().nodeFromJSON(content).toJSON() as JSONContent;
}

export function yDocFromContent(content: JSONContent): Y.Doc {
  return prosemirrorJSONToYDoc(getDocumentSchema(), content, YDOC_FIELD);
}

export function contentFromYDoc(ydoc: Y.Doc): JSONContent {
  const json = yDocToProsemirrorJSON(ydoc, YDOC_FIELD) as JSONContent;
  if (!json.content || json.content.length === 0) return EMPTY_DOCUMENT;
  return canonicalContent(json);
}
