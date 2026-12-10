import express from "express";
import cors from "cors";
import helmet from "helmet";
import { errorHandler, notFoundHandler } from "./middleware/error.js";

export function createApp({ env, db }) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // Phase 1: Better Auth handler is mounted at /api/auth/* BEFORE express.json().
  // Phase 6: Stripe webhook needs the raw body, so it is also mounted before express.json().

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ status: "ok", db: "up", time: new Date().toISOString() });
  });

  // Phase 1+: app.use("/api/v1", v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
