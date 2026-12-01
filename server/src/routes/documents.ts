import { Router } from "express";
import multer from "multer";
import { getDb } from "../db/client.js";
import {
  IMPORT_EXTENSIONS,
  IMPORT_MAX_BYTES,
  importFileToDocument,
} from "../lib/import-file.js";
import { AppError } from "../middleware/errors.js";
import { requireUser } from "../middleware/session.js";
import {
  createDocument,
  createDocumentFromImport,
  deleteDocument,
  exportDocumentMarkdown,
  getDocument,
  listDocuments,
  updateDocument,
} from "../services/documents.js";
import { sharesRouter } from "./shares.js";

export const documentsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES, files: 1 },
});

documentsRouter.use(requireUser);

documentsRouter.get("/", (req, res, next) => {
  try {
    const data = listDocuments(getDb(), req.user!.id);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

documentsRouter.post("/", (req, res, next) => {
  try {
    const doc = createDocument(getDb(), req.user!.id, req.body?.title);
    res.status(201).json({ document: doc });
  } catch (err) {
    next(err);
  }
});

documentsRouter.post("/import", (req, res, next) => {
  upload.single("file")(req, res, (err: unknown) => {
    void (async () => {
      try {
        if (err instanceof multer.MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            throw new AppError(
              400,
              "FILE_TOO_LARGE",
              "File is too large. Maximum size is 2 MB.",
            );
          }
          throw new AppError(400, "UPLOAD_ERROR", err.message);
        }
        if (err) {
          next(err);
          return;
        }

        const file = req.file;
        if (!file) {
          throw new AppError(
            400,
            "VALIDATION_ERROR",
            `Choose a file to upload (${IMPORT_EXTENSIONS.join(", ")}).`,
          );
        }

        const imported = importFileToDocument({
          originalName: file.originalname,
          buffer: file.buffer,
        });

        const doc = createDocumentFromImport(getDb(), req.user!.id, {
          title: imported.title,
          contentJson: imported.contentJson,
        });

        res.status(201).json({ document: doc });
      } catch (error) {
        next(error);
      }
    })();
  });
});

documentsRouter.use("/:id/shares", sharesRouter);

documentsRouter.get("/:id/export.md", (req, res, next) => {
  try {
    const exported = exportDocumentMarkdown(
      getDb(),
      req.user!.id,
      req.params.id,
    );
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${exported.filename}"`,
    );
    res.send(exported.markdown);
  } catch (err) {
    next(err);
  }
});

documentsRouter.get("/:id", (req, res, next) => {
  try {
    const doc = getDocument(getDb(), req.user!.id, req.params.id);
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

documentsRouter.patch("/:id", (req, res, next) => {
  try {
    const doc = updateDocument(getDb(), req.user!.id, req.params.id, {
      title: req.body?.title,
      content: req.body?.content,
    });
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

documentsRouter.delete("/:id", (req, res, next) => {
  try {
    deleteDocument(getDb(), req.user!.id, req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
