import type { NextFunction, Request, Response } from "express";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../config/env.js";
import { getDb } from "../db/client.js";
import type { UserRow } from "../db/schema.js";
import type { SessionUser } from "../types/session.js";
import { AppError } from "./errors.js";

const secret = () => new TextEncoder().encode(env.sessionSecret);

function toSessionUser(row: UserRow): SessionUser {
  return { id: row.id, email: row.email, name: row.name };
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${env.sessionTtlSeconds}s`)
    .sign(secret());
}

export function setSessionCookie(res: Response, token: string): void {
  const secure = process.env.NODE_ENV === "production";
  res.cookie(env.sessionCookieName, token, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    maxAge: env.sessionTtlSeconds * 1000,
    path: "/",
  });
}

export function clearSessionCookie(res: Response): void {
  const secure = process.env.NODE_ENV === "production";
  res.clearCookie(env.sessionCookieName, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    secure,
    path: "/",
  });
}

async function loadUserFromToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    const userId = typeof payload.sub === "string" ? payload.sub : null;
    if (!userId) return null;

    const row = getDb()
      .prepare(
        `SELECT id, email, name, password_hash, created_at
         FROM users WHERE id = ?`,
      )
      .get(userId) as UserRow | undefined;

    return row ? toSessionUser(row) : null;
  } catch {
    return null;
  }
}

/** Attaches req.user when a valid session cookie is present. */
export async function attachUser(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies?.[env.sessionCookieName];
    if (typeof token === "string" && token.length > 0) {
      req.user = (await loadUserFromToken(token)) ?? undefined;
    }
    next();
  } catch (err) {
    next(err);
  }
}

/** Requires a logged-in user. */
export function requireUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    next(new AppError(401, "UNAUTHORIZED", "Sign in to continue."));
    return;
  }
  next();
}
