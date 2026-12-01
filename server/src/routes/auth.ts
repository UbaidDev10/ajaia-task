import { Router } from "express";
import { getDb } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import {
  clearSessionCookie,
  createSessionToken,
  requireUser,
  setSessionCookie,
} from "../middleware/session.js";
import { authenticateUser } from "../services/auth.js";

export const authRouter = Router();

authRouter.post("/login", async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!email.trim() || !password) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Email and password are required.",
      );
    }

    const user = authenticateUser(getDb(), email, password);
    const token = await createSessionToken(user.id);
    setSessionCookie(res, token);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireUser, (req, res) => {
  res.json({ user: req.user });
});
