import { describe, expect, it } from "vitest";
import {
  importFileToDocument,
  plainTextToDocument,
  markdownToDocument,
  titleFromFileName,
} from "../src/lib/import-file.js";
import { createDocumentFromImport, getDocument } from "../src/services/documents.js";
import {
  createTestDb,
  emptyDoc,
  expectAppError,
  MAYA,
} from "./helpers.js";

describe("import helpers", () => {
  it("derives a title from the file name stem", () => {
    expect(titleFromFileName("meeting-notes.md")).toBe("meeting-notes");
    expect(titleFromFileName("/tmp/path/Brief.txt")).toBe("Brief");
    expect(titleFromFileName("   ")).toBe("Untitled");
  });

  it("splits plain text into paragraphs on blank lines", () => {
    const doc = plainTextToDocument("Hello\nworld\n\nSecond block");
    expect(doc).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello" },
            { type: "hardBreak" },
            { type: "text", text: "world" },
          ],
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "Second block" }],
        },
      ],
    });
  });

  it("returns an empty document for blank text", () => {
    expect(plainTextToDocument("   \n\n  ")).toEqual(emptyDoc());
  });

  it("converts markdown headings, emphasis, and lists", () => {
    const doc = markdownToDocument(
      "# Title\n\nA **bold** and *italic* line.\n\n- one\n- two\n",
    );

    expect(doc.content?.[0]).toEqual({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Title" }],
    });
    expect(doc.content?.[1]).toEqual({
      type: "paragraph",
      content: [
        { type: "text", text: "A " },
        { type: "text", text: "bold", marks: [{ type: "bold" }] },
        { type: "text", text: " and " },
        { type: "text", text: "italic", marks: [{ type: "italic" }] },
        { type: "text", text: " line." },
      ],
    });
    expect(doc.content?.[2]?.type).toBe("bulletList");
    expect(doc.content?.[2]?.content).toHaveLength(2);
  });
});

describe("importFileToDocument", () => {
  it("imports a .txt file into TipTap JSON", () => {
    const result = importFileToDocument({
      originalName: "notes.txt",
      buffer: Buffer.from("Line one\n\nLine two", "utf8"),
    });

    expect(result.title).toBe("notes");
    expect(result.content.type).toBe("doc");
    expect(result.content.content).toHaveLength(2);
    expect(JSON.parse(result.contentJson)).toEqual(result.content);
  });

  it("imports a .md file with formatting preserved", () => {
    const result = importFileToDocument({
      originalName: "brief.md",
      buffer: Buffer.from("## Hello\n\nWorld", "utf8"),
    });

    expect(result.title).toBe("brief");
    expect(result.content.content?.[0]).toMatchObject({
      type: "heading",
      attrs: { level: 2 },
    });
  });

  it("rejects empty, oversized, unsupported, and binary-looking files", () => {
    expectAppError(
      () =>
        importFileToDocument({
          originalName: "empty.txt",
          buffer: Buffer.alloc(0),
        }),
      { status: 400, code: "INVALID_FILE" },
    );

    expectAppError(
      () =>
        importFileToDocument({
          originalName: "huge.txt",
          buffer: Buffer.alloc(2 * 1024 * 1024 + 1, 97),
        }),
      { status: 400, code: "FILE_TOO_LARGE" },
    );

    expectAppError(
      () =>
        importFileToDocument({
          originalName: "slides.pdf",
          buffer: Buffer.from("%PDF-1.4", "utf8"),
        }),
      { status: 400, code: "UNSUPPORTED_TYPE" },
    );

    expectAppError(
      () =>
        importFileToDocument({
          originalName: "binary.txt",
          buffer: Buffer.from([0x00, 0x01, 0x02, 0x03]),
        }),
      { status: 400, code: "INVALID_FILE" },
    );
  });

  it("persists an imported file as an owned document", () => {
    const db = createTestDb();
    const imported = importFileToDocument({
      originalName: "kickoff.md",
      buffer: Buffer.from("# Kickoff\n\nAgenda", "utf8"),
    });

    const doc = createDocumentFromImport(db, MAYA, {
      title: imported.title,
      contentJson: imported.contentJson,
    });

    const reopened = getDocument(db, MAYA, doc.id);
    expect(reopened.title).toBe("kickoff");
    expect(reopened.role).toBe("owner");
    expect(reopened.content).toEqual(imported.content);
  });
});
