import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { getDb, migrate } from "./db/index.js";

const app = express();

// Ensure schema exists when the API starts (seed separately via npm run db:setup).
migrate(getDb());

app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api", (_req, res) => {
  res.json({
    name: "ajaia-task",
    layer: "server",
    status: "ok",
  });
});

app.listen(env.port, () => {
  console.log(`server listening on http://localhost:${env.port}`);
});
