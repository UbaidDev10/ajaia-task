import { beforeEach, describe, expect, it } from "vitest";
import type { SqliteDatabase } from "../src/db/database.js";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from "../src/services/documents.js";
import {
  addShare,
  listShares,
  removeShare,
  updateShareRole,
} from "../src/services/shares.js";
import {
  createTestDb,
  expectAppError,
  JORDAN,
  MAYA,
  paragraphDoc,
  SAM,
} from "./helpers.js";

let db: SqliteDatabase;

beforeEach(() => {
  db = createTestDb();
});

function mayaDocument(title = "Roadmap") {
  return createDocument(db, MAYA, title);
}

describe("document ownership", () => {
  it("lets the owner rename and edit content", () => {
    const { id } = mayaDocument();

    updateDocument(db, MAYA, id, {
      title: "Roadmap 2026",
      content: paragraphDoc("edited"),
    });

    const reopened = getDocument(db, MAYA, id);
    expect(reopened.title).toBe("Roadmap 2026");
    expect(reopened.content).toEqual(paragraphDoc("edited"));
    expect(reopened.role).toBe("owner");
  });

  it("hides documents from users without access", () => {
    const { id } = mayaDocument("Private notes");

    expectAppError(() => getDocument(db, JORDAN, id), { status: 404 });
    expectAppError(
      () => updateDocument(db, JORDAN, id, { title: "Hijacked" }),
      { status: 404 },
    );
    expectAppError(() => deleteDocument(db, JORDAN, id), { status: 404 });

    const jordansList = listDocuments(db, JORDAN);
    expect(jordansList.shared.map((doc) => doc.id)).not.toContain(id);
  });
});

describe("sharing", () => {
  it("gives a viewer read-only access", () => {
    const { id } = mayaDocument("Viewer doc");
    addShare(db, MAYA, id, {
      email: "jordan@example.com",
      role: "viewer",
    });

    const asJordan = getDocument(db, JORDAN, id);
    expect(asJordan.role).toBe("viewer");

    expectAppError(
      () =>
        updateDocument(db, JORDAN, id, {
          content: paragraphDoc("edited by jordan"),
        }),
      { status: 403, code: "FORBIDDEN" },
    );
    expectAppError(
      () => updateDocument(db, JORDAN, id, { title: "Renamed" }),
      { status: 403, code: "FORBIDDEN" },
    );

    expect(getDocument(db, MAYA, id).title).toBe("Viewer doc");
  });

  it("lets an editor change content but not share or delete", () => {
    const { id } = mayaDocument("Editor doc");
    addShare(db, MAYA, id, {
      email: "jordan@example.com",
      role: "editor",
    });

    updateDocument(db, JORDAN, id, {
      content: paragraphDoc("edited by jordan"),
    });
    expect(getDocument(db, MAYA, id).content).toEqual(
      paragraphDoc("edited by jordan"),
    );

    // Non-owners get a generic not-found for manage actions.
    expectAppError(
      () =>
        addShare(db, JORDAN, id, {
          email: "sam@example.com",
          role: "editor",
        }),
      { status: 404 },
    );
    expectAppError(() => listShares(db, JORDAN, id), { status: 404 });
    expectAppError(() => deleteDocument(db, JORDAN, id), { status: 404 });
  });

  it("separates owned documents from shared documents", () => {
    const shared = mayaDocument("Shared with Sam");
    const samsOwn = createDocument(db, SAM, "Sam's notes");
    addShare(db, MAYA, shared.id, {
      email: "sam@example.com",
      role: "editor",
    });

    const list = listDocuments(db, SAM);

    expect(list.owned.map((doc) => doc.id)).toEqual([samsOwn.id]);
    expect(list.shared).toEqual([
      expect.objectContaining({
        id: shared.id,
        role: "editor",
        owner: expect.objectContaining({ name: "Maya Chen" }),
      }),
    ]);
  });

  it("applies role changes and revocation immediately", () => {
    const { id } = mayaDocument("Changing access");
    addShare(db, MAYA, id, {
      email: "jordan@example.com",
      role: "viewer",
    });

    updateShareRole(db, MAYA, id, JORDAN, "editor");
    updateDocument(db, JORDAN, id, { title: "Jordan can edit now" });
    expect(getDocument(db, MAYA, id).title).toBe("Jordan can edit now");

    removeShare(db, MAYA, id, JORDAN);
    expectAppError(() => getDocument(db, JORDAN, id), { status: 404 });
    expect(listShares(db, MAYA, id)).toEqual([]);
  });

  it("rejects unknown users, self-share, and duplicates", () => {
    const { id } = mayaDocument("Validation");

    expectAppError(
      () =>
        addShare(db, MAYA, id, {
          email: "nobody@example.com",
          role: "viewer",
        }),
      { status: 404, code: "USER_NOT_FOUND" },
    );
    expectAppError(
      () =>
        addShare(db, MAYA, id, {
          email: "maya@example.com",
          role: "viewer",
        }),
      { status: 400, code: "VALIDATION_ERROR" },
    );

    addShare(db, MAYA, id, {
      email: "Jordan@Example.com",
      role: "viewer",
    });
    expectAppError(
      () =>
        addShare(db, MAYA, id, {
          email: "jordan@example.com",
          role: "editor",
        }),
      { status: 409, code: "ALREADY_SHARED" },
    );
  });

  it("removes shares when the owner deletes the document", () => {
    const { id } = mayaDocument("To delete");
    addShare(db, MAYA, id, {
      email: "jordan@example.com",
      role: "editor",
    });

    deleteDocument(db, MAYA, id);

    expectAppError(() => getDocument(db, MAYA, id), { status: 404 });
    const jordansList = listDocuments(db, JORDAN);
    expect(jordansList.shared.map((doc) => doc.id)).not.toContain(id);
  });
});
