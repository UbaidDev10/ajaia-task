import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { closeDb, getDb, migrate, seed } from "./db/index.js";
import { errorHandler } from "./middleware/errors.js";
import { attachUser } from "./middleware/session.js";
import { authRouter } from "./routes/auth.js";
import { documentsRouter } from "./routes/documents.js";

const app = express();

const db = getDb();
migrate(db);
seed(db);

app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(attachUser);

app.get("/api", (_req, res) => {
  res.json({
    name: "ajaia-task",
    layer: "server",
    status: "ok",
  });
});

app.use("/api/auth", authRouter);
app.use("/api/documents", documentsRouter);

app.use(errorHandler);

const server = app.listen(env.port, "0.0.0.0", () => {
  console.log(`server listening on http://0.0.0.0:${env.port}`);
});

function shutdown(signal: string) {
  console.log(`\n${signal} received, shutting down…`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  // Avoid hanging forever if connections stick around.
  setTimeout(() => {
    closeDb();
    process.exit(0);
  }, 1500).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
