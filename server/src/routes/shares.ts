import { Router, type Request, type Response, type NextFunction } from "express";
import { getDb } from "../db/client.js";
import { requireUser } from "../middleware/session.js";
import {
  addShare,
  listShares,
  removeShare,
  updateShareRole,
} from "../services/shares.js";

type ShareParams = {
  id: string;
  userId?: string;
};

export const sharesRouter = Router({ mergeParams: true });

sharesRouter.use(requireUser);

sharesRouter.get(
  "/",
  (req: Request<ShareParams>, res: Response, next: NextFunction) => {
    try {
      const shares = listShares(getDb(), req.user!.id, req.params.id);
      res.json({ shares });
    } catch (err) {
      next(err);
    }
  },
);

sharesRouter.post(
  "/",
  (req: Request<ShareParams>, res: Response, next: NextFunction) => {
    try {
      const share = addShare(getDb(), req.user!.id, req.params.id, {
        email: req.body?.email,
        role: req.body?.role ?? "viewer",
      });
      res.status(201).json({ share });
    } catch (err) {
      next(err);
    }
  },
);

sharesRouter.patch(
  "/:userId",
  (req: Request<ShareParams>, res: Response, next: NextFunction) => {
    try {
      const share = updateShareRole(
        getDb(),
        req.user!.id,
        req.params.id,
        req.params.userId!,
        req.body?.role,
      );
      res.json({ share });
    } catch (err) {
      next(err);
    }
  },
);

sharesRouter.delete(
  "/:userId",
  (req: Request<ShareParams>, res: Response, next: NextFunction) => {
    try {
      removeShare(
        getDb(),
        req.user!.id,
        req.params.id,
        req.params.userId!,
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
