import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { getDb, migrate } from "./db/index.js";
import { errorHandler } from "./middleware/errors.js";
import { attachUser } from "./middleware/session.js";
import { authRouter } from "./routes/auth.js";
import { documentsRouter } from "./routes/documents.js";

const app = express();

migrate(getDb());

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

app.listen(env.port, () => {
  console.log(`server listening on http://localhost:${env.port}`);
});
