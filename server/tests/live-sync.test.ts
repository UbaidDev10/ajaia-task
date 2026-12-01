import * as Y from "yjs";
import { describe, expect, it } from "vitest";
import { base64ToBytes } from "../src/lib/base64.js";
import { YDOC_FIELD, contentFromYDoc } from "../src/lib/ydoc.js";
import {
  createDocument,
  getDocument,
  renameDocument,
  updateDocument,
} from "../src/services/documents.js";
import { addShare } from "../src/services/shares.js";
import {
  openDocumentForEditing,
  syncDocument,
  type SyncResult,
} from "../src/services/sync.js";
import {
  createTestDb,
  expectAppError,
  JORDAN,
  MAYA,
  paragraphDoc,
  SAM,
  type SqliteDatabase,
} from "./helpers.js";

class TestClient {
  readonly ydoc = new Y.Doc();
  title = "";
  revision = 0;
  private pending: Uint8Array[] = [];

  private constructor(
    private readonly db: SqliteDatabase,
    private readonly userId: string,
    private readonly documentId: string,
  ) {
    this.ydoc.on("update", (update: Uint8Array, origin: unknown) => {
      if (origin !== "remote") this.pending.push(update);
    });
  }

  static open(
    db: SqliteDatabase,
    userId: string,
    documentId: string,
  ): TestClient {
    const opened = openDocumentForEditing(db, userId, documentId);
    const client = new TestClient(db, userId, documentId);
    Y.applyUpdate(client.ydoc, base64ToBytes(opened.ydocState), "remote");
    client.title = opened.title;
    client.revision = opened.revision;
    return client;
  }

  private get fragment() {
    return this.ydoc.getXmlFragment(YDOC_FIELD);
  }

  private paragraph(text: string): Y.XmlElement {
    const paragraph = new Y.XmlElement("paragraph");
    paragraph.insert(0, [new Y.XmlText(text)]);
    return paragraph;
  }

  appendParagraph(text: string): void {
    this.fragment.insert(this.fragment.length, [this.paragraph(text)]);
  }

  pendingUpdate(): Uint8Array | undefined {
    return this.pending.length > 0 ? Y.mergeUpdates(this.pending) : undefined;
  }

  sync(
    options: { title?: string; presence?: boolean; leave?: boolean } = {},
  ): SyncResult {
    const update = options.leave ? undefined : this.pendingUpdate();
    const result = syncDocument(this.db, this.userId, this.documentId, {
      update,
      stateVector: Y.encodeStateVector(this.ydoc),
      revision: this.revision,
      title: options.title,
      presence: options.presence,
      leave: options.leave,
    });
    this.pending = [];
    if (result.update) {
      Y.applyUpdate(this.ydoc, base64ToBytes(result.update), "remote");
    }
    this.title = result.title;
    this.revision = result.revision;
    return result;
  }

  texts(): string[] {
    return (contentFromYDoc(this.ydoc).content ?? []).map((node) =>
      (node.content ?? []).map((child) => child.text ?? "").join(""),
    );
  }
}

function sharedDocument(db: SqliteDatabase, text = "start") {
  const created = createDocument(db, MAYA, "Shared");
  updateDocument(db, MAYA, created.id, { content: paragraphDoc(text) });
  addShare(db, MAYA, created.id, {
    email: "jordan@example.com",
    role: "editor",
  });
  return created.id;
}

describe("live sync + presence", () => {
  it("delivers one editor's changes to another without a reload", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    const maya = TestClient.open(db, MAYA, id);
    const jordan = TestClient.open(db, JORDAN, id);

    jordan.appendParagraph("typed by jordan");
    jordan.sync();
    maya.sync();

    expect(maya.texts()).toEqual(["start", "typed by jordan"]);
  });

  it("merges concurrent edits instead of overwriting", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    const maya = TestClient.open(db, MAYA, id);
    const jordan = TestClient.open(db, JORDAN, id);

    maya.appendParagraph("from maya");
    jordan.appendParagraph("from jordan");
    maya.sync();
    jordan.sync();
    maya.sync();

    expect(maya.texts()).toEqual(jordan.texts());
    expect(maya.texts()).toHaveLength(3);
    expect(maya.texts()).toEqual(
      expect.arrayContaining(["start", "from maya", "from jordan"]),
    );
  });

  it("lets viewers follow along but never write", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    addShare(db, MAYA, id, { email: "sam@example.com", role: "viewer" });
    const maya = TestClient.open(db, MAYA, id);
    const sam = TestClient.open(db, SAM, id);

    maya.appendParagraph("visible to sam");
    maya.sync();
    const pulled = sam.sync();
    expect(pulled.role).toBe("viewer");
    expect(sam.texts()).toEqual(["start", "visible to sam"]);

    sam.appendParagraph("sam tries to write");
    expectAppError(() => sam.sync(), { status: 403 });
  });

  it("reports who else has the document open", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    const maya = TestClient.open(db, MAYA, id);
    const jordan = TestClient.open(db, JORDAN, id);

    const mayaFirst = maya.sync({ presence: true });
    const jordanSees = jordan.sync({ presence: true });
    const mayaSees = maya.sync({ presence: true });

    expect(mayaFirst.collaborators).toEqual([]);
    expect(jordanSees.collaborators).toEqual([
      { id: MAYA, name: "Maya Chen" },
    ]);
    expect(mayaSees.collaborators).toEqual([
      { id: JORDAN, name: "Jordan Lee" },
    ]);
  });

  it("stops showing someone when they leave", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    const maya = TestClient.open(db, MAYA, id);
    const jordan = TestClient.open(db, JORDAN, id);
    jordan.sync({ presence: true });
    expect(maya.sync({ presence: true }).collaborators).toHaveLength(1);

    syncDocument(db, JORDAN, id, {
      leave: true,
      stateVector: Y.encodeStateVector(new Y.Doc()),
    });

    expect(maya.sync({ presence: true }).collaborators).toEqual([]);
  });

  it("carries title changes across open editors", () => {
    const db = createTestDb();
    const id = sharedDocument(db);
    const maya = TestClient.open(db, MAYA, id);
    const jordan = TestClient.open(db, JORDAN, id);

    maya.sync({ title: "Renamed in the editor" });
    jordan.sync();
    expect(jordan.title).toBe("Renamed in the editor");

    renameDocument(db, MAYA, id, "Renamed from the dashboard");
    jordan.sync();
    expect(jordan.title).toBe("Renamed from the dashboard");
    expect(getDocument(db, MAYA, id).title).toBe("Renamed from the dashboard");
  });
});
