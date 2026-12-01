import { lexer, type Token, type Tokens } from "marked";
import { AppError } from "../middleware/errors.js";
import { EMPTY_DOC_CONTENT } from "../db/schema.js";
import { normalizeDocumentContent } from "./document-content.js";

export const IMPORT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const IMPORT_EXTENSIONS = [".txt", ".md"] as const;
export type ImportExtension = (typeof IMPORT_EXTENSIONS)[number];

type TipTapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: TipTapNode[];
};

const TITLE_MAX = 200;

export function getExtension(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, "");
  const dot = base.lastIndexOf(".");
  return dot === -1 ? "" : base.slice(dot).toLowerCase();
}

export function isSupportedExtension(
  extension: string,
): extension is ImportExtension {
  return (IMPORT_EXTENSIONS as readonly string[]).includes(extension);
}

export function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, "");
  const dot = base.lastIndexOf(".");
  const stem = (dot > 0 ? base.slice(0, dot) : base).trim();
  return (stem || "Untitled").slice(0, TITLE_MAX);
}

function decodeText(buffer: Buffer): string {
  if (buffer.includes(0)) {
    throw new AppError(
      400,
      "INVALID_FILE",
      "This file doesn't look like plain text. Save it as UTF-8 and try again.",
    );
  }
  return buffer.toString("utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function textNode(
  text: string,
  marks?: TipTapNode["marks"],
): TipTapNode | null {
  if (!text) return null;
  return marks && marks.length > 0
    ? { type: "text", text, marks }
    : { type: "text", text };
}

function inlineTokensToNodes(
  tokens: Token[] | undefined,
  inherited: TipTapNode["marks"] = [],
): TipTapNode[] {
  if (!tokens?.length) return [];
  const nodes: TipTapNode[] = [];

  for (const token of tokens) {
    switch (token.type) {
      case "text": {
        const textToken = token as Tokens.Text;
        if (textToken.tokens?.length) {
          nodes.push(
            ...inlineTokensToNodes(textToken.tokens, inherited),
          );
        } else {
          const node = textNode(textToken.text, inherited);
          if (node) nodes.push(node);
        }
        break;
      }
      case "escape": {
        const node = textNode((token as Tokens.Escape).text, inherited);
        if (node) nodes.push(node);
        break;
      }
      case "strong": {
        nodes.push(
          ...inlineTokensToNodes((token as Tokens.Strong).tokens, [
            ...inherited,
            { type: "bold" },
          ]),
        );
        break;
      }
      case "em": {
        nodes.push(
          ...inlineTokensToNodes((token as Tokens.Em).tokens, [
            ...inherited,
            { type: "italic" },
          ]),
        );
        break;
      }
      case "codespan": {
        const node = textNode((token as Tokens.Codespan).text, [
          ...inherited,
          { type: "code" },
        ]);
        if (node) nodes.push(node);
        break;
      }
      case "link": {
        const link = token as Tokens.Link;
        const href = link.href?.trim() ?? "";
        const marks =
          /^https?:\/\//i.test(href)
            ? [...inherited, { type: "link", attrs: { href } }]
            : inherited;
        if (link.tokens?.length) {
          nodes.push(...inlineTokensToNodes(link.tokens, marks));
        } else {
          const node = textNode(link.text || href, marks);
          if (node) nodes.push(node);
        }
        break;
      }
      case "br":
        nodes.push({ type: "hardBreak" });
        break;
      default: {
        const raw = "text" in token && typeof token.text === "string" ? token.text : "";
        const node = textNode(raw, inherited);
        if (node) nodes.push(node);
      }
    }
  }

  return nodes;
}

function paragraphFromText(text: string): TipTapNode {
  const lines = text.split("\n");
  const content: TipTapNode[] = [];
  lines.forEach((line, index) => {
    if (index > 0) content.push({ type: "hardBreak" });
    const node = textNode(line);
    if (node) content.push(node);
  });
  return content.length > 0
    ? { type: "paragraph", content }
    : { type: "paragraph" };
}

export function plainTextToDocument(text: string): TipTapNode {
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim() !== "");

  if (blocks.length === 0) {
    return JSON.parse(EMPTY_DOC_CONTENT) as TipTapNode;
  }

  return {
    type: "doc",
    content: blocks.map((block) => paragraphFromText(block)),
  };
}

function listItemFromToken(item: Tokens.ListItem): TipTapNode {
  const inline = inlineTokensToNodes(item.tokens);
  // marked nests block tokens inside list items; prefer paragraphs
  const blocks =
    item.tokens?.filter((t) =>
      ["paragraph", "text", "list"].includes(t.type),
    ) ?? [];

  const content: TipTapNode[] = [];
  if (blocks.length === 0) {
    content.push(
      inline.length > 0 ? { type: "paragraph", content: inline } : { type: "paragraph" },
    );
  } else {
    for (const token of blocks) {
      if (token.type === "paragraph") {
        const nodes = inlineTokensToNodes((token as Tokens.Paragraph).tokens);
        content.push(
          nodes.length > 0 ? { type: "paragraph", content: nodes } : { type: "paragraph" },
        );
      } else if (token.type === "text") {
        const nodes = inlineTokensToNodes([token]);
        content.push(
          nodes.length > 0 ? { type: "paragraph", content: nodes } : { type: "paragraph" },
        );
      } else if (token.type === "list") {
        content.push(listFromToken(token as Tokens.List));
      }
    }
  }

  return { type: "listItem", content };
}

function listFromToken(token: Tokens.List): TipTapNode {
  return {
    type: token.ordered ? "orderedList" : "bulletList",
    content: token.items.map((item) => listItemFromToken(item)),
  };
}

export function markdownToDocument(markdown: string): TipTapNode {
  const tokens = lexer(markdown);
  const content: TipTapNode[] = [];

  for (const token of tokens) {
    switch (token.type) {
      case "heading": {
        const heading = token as Tokens.Heading;
        const level = Math.min(3, Math.max(1, heading.depth)) as 1 | 2 | 3;
        const nodes = inlineTokensToNodes(heading.tokens);
        content.push({
          type: "heading",
          attrs: { level },
          content: nodes.length > 0 ? nodes : undefined,
        });
        break;
      }
      case "paragraph": {
        const nodes = inlineTokensToNodes((token as Tokens.Paragraph).tokens);
        content.push(
          nodes.length > 0 ? { type: "paragraph", content: nodes } : { type: "paragraph" },
        );
        break;
      }
      case "list":
        content.push(listFromToken(token as Tokens.List));
        break;
      case "blockquote": {
        // Flatten quotes into normal paragraphs for our editor schema.
        const quote = token as Tokens.Blockquote;
        if (quote.tokens?.length) {
          const nested = markdownToDocument(
            quote.tokens.map((t) => ("raw" in t ? String(t.raw) : "")).join(""),
          );
          if (nested.content?.length) content.push(...nested.content);
        }
        break;
      }
      case "code": {
        const code = token as Tokens.Code;
        content.push({
          type: "paragraph",
          content: [{ type: "text", text: code.text, marks: [{ type: "code" }] }],
        });
        break;
      }
      case "space":
        break;
      default:
        break;
    }
  }

  if (content.length === 0) {
    return JSON.parse(EMPTY_DOC_CONTENT) as TipTapNode;
  }
  return { type: "doc", content };
}

export function importFileToDocument(input: {
  originalName: string;
  buffer: Buffer;
}): { title: string; content: TipTapNode; contentJson: string } {
  if (!input.buffer.length) {
    throw new AppError(400, "INVALID_FILE", "The uploaded file is empty.");
  }
  if (input.buffer.byteLength > IMPORT_MAX_BYTES) {
    throw new AppError(
      400,
      "FILE_TOO_LARGE",
      "File is too large. Maximum size is 2 MB.",
    );
  }

  const extension = getExtension(input.originalName);
  if (!isSupportedExtension(extension)) {
    throw new AppError(
      400,
      "UNSUPPORTED_TYPE",
      `Unsupported file type. Allowed: ${IMPORT_EXTENSIONS.join(", ")}.`,
    );
  }

  const text = decodeText(input.buffer);
  const content =
    extension === ".md" ? markdownToDocument(text) : plainTextToDocument(text);
  const contentJson = normalizeDocumentContent(content);

  return {
    title: titleFromFileName(input.originalName),
    content,
    contentJson,
  };
}
