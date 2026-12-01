import cors from "cors";
import express from "express";
import { env } from "./config/env.js";

const app = express();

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
    status: "structure-ready",
  });
});

app.listen(env.port, () => {
  console.log(`server listening on http://localhost:${env.port}`);
});
