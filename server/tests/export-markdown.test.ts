import { describe, expect, it } from "vitest";
import {
  markdownFilename,
  tipTapToMarkdown,
} from "../src/lib/export-markdown.js";
import {
  createDocument,
  exportDocumentMarkdown,
  updateDocument,
} from "../src/services/documents.js";
import {
  createTestDb,
  expectAppError,
  JORDAN,
  MAYA,
  paragraphDoc,
} from "./helpers.js";

describe("tipTapToMarkdown", () => {
  it("exports headings, marks, and lists", () => {
    const markdown = tipTapToMarkdown({
      type: "doc",
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Plan" }],
        },
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Ship " },
            { type: "text", text: "fast", marks: [{ type: "bold" }] },
            { type: "text", text: " and " },
            { type: "text", text: "clear", marks: [{ type: "italic" }] },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "one" }],
                },
              ],
            },
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "two" }],
                },
              ],
            },
          ],
        },
      ],
    });

    expect(markdown).toContain("## Plan");
    expect(markdown).toContain("Ship **fast** and *clear*");
    expect(markdown).toContain("- one");
    expect(markdown).toContain("- two");
  });

  it("builds a safe download filename from the title", () => {
    expect(markdownFilename("Welcome to Ajaia Task")).toBe(
      "welcome-to-ajaia-task.md",
    );
    expect(markdownFilename("   ")).toBe("document.md");
  });
});

describe("exportDocumentMarkdown", () => {
  it("exports an accessible document and rejects strangers", () => {
    const db = createTestDb();
    const doc = createDocument(db, MAYA, "Roadmap");
    updateDocument(db, MAYA, doc.id, {
      content: paragraphDoc("Ship markdown export"),
    });

    const exported = exportDocumentMarkdown(db, MAYA, doc.id);
    expect(exported.filename).toBe("roadmap.md");
    expect(exported.markdown).toContain("# Roadmap");
    expect(exported.markdown).toContain("Ship markdown export");

    expectAppError(() => exportDocumentMarkdown(db, JORDAN, doc.id), {
      status: 404,
    });
  });
});
