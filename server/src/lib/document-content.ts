import { AppError } from "../middleware/errors.js";

/** Max serialized TipTap JSON size (1 MB). */
export const CONTENT_MAX_BYTES = 1_000_000;

const BLOCK_TYPES = new Set([
  "doc",
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "text",
]);

const MARK_TYPES = new Set(["bold", "italic", "underline", "code", "link"]);

type JsonNode = {
  type?: unknown;
  attrs?: unknown;
  content?: unknown;
  text?: unknown;
  marks?: unknown;
};

function assertNode(node: unknown, path: string): void {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Invalid document node at ${path}.`,
    );
  }

  const value = node as JsonNode;
  if (typeof value.type !== "string" || !BLOCK_TYPES.has(value.type)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Unsupported node type at ${path}.`,
    );
  }

  if (value.type === "text") {
    if (typeof value.text !== "string") {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Text node at ${path} is missing text.`,
      );
    }
    if (value.content !== undefined) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Text node at ${path} cannot have nested content.`,
      );
    }
  }

  if (value.type === "heading") {
    const level =
      value.attrs && typeof value.attrs === "object" && !Array.isArray(value.attrs)
        ? (value.attrs as { level?: unknown }).level
        : undefined;
    if (level !== undefined && ![1, 2, 3].includes(level as number)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Heading level at ${path} must be 1, 2, or 3.`,
      );
    }
  }

  if (value.marks !== undefined) {
    if (!Array.isArray(value.marks)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Marks at ${path} must be an array.`,
      );
    }
    for (const [i, mark] of value.marks.entries()) {
      if (!mark || typeof mark !== "object" || Array.isArray(mark)) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          `Invalid mark at ${path}.marks[${i}].`,
        );
      }
      const markType = (mark as { type?: unknown }).type;
      if (typeof markType !== "string" || !MARK_TYPES.has(markType)) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          `Unsupported mark at ${path}.marks[${i}].`,
        );
      }
      if (markType === "link") {
        const href =
          (mark as { attrs?: { href?: unknown } }).attrs?.href ?? null;
        if (typeof href !== "string" || !/^https?:\/\//i.test(href)) {
          throw new AppError(
            400,
            "VALIDATION_ERROR",
            `Link at ${path}.marks[${i}] must use http or https.`,
          );
        }
      }
    }
  }

  if (value.content !== undefined) {
    if (!Array.isArray(value.content)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        `Content at ${path} must be an array.`,
      );
    }
    value.content.forEach((child, index) => {
      assertNode(child, `${path}.content[${index}]`);
    });
  }
}

/**
 * Validates TipTap/ProseMirror-like JSON and returns the serialized string
 * to store in SQLite.
 */
export function normalizeDocumentContent(raw: unknown): string {
  if (raw === undefined || raw === null) {
    throw new AppError(400, "VALIDATION_ERROR", "Content is required.");
  }

  assertNode(raw, "content");
  const root = raw as JsonNode;
  if (root.type !== "doc") {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Document content must be a TipTap doc node.",
    );
  }
  if (!Array.isArray(root.content)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Document content must include a content array.",
    );
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(raw);
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "Content could not be serialized.");
  }

  if (Buffer.byteLength(serialized, "utf8") > CONTENT_MAX_BYTES) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Document content is too large (max 1 MB).",
    );
  }

  return serialized;
}
