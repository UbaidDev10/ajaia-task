import { Router } from "express";
import { getDb } from "../db/client.js";
import { requireUser } from "../middleware/session.js";
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from "../services/documents.js";

export const documentsRouter = Router();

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
