import express from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { createV1Router } from "./routes.js";

export function createApp({ env, db, auth }) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // Better Auth reads the raw request, so it is mounted BEFORE express.json().
  // Phase 6: the Stripe webhook also needs the raw body and goes here too.
  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", async (req, res) => {
    await db.command({ ping: 1 });
    res.json({ status: "ok", db: "up", time: new Date().toISOString() });
  });

  app.use("/api/v1", createV1Router({ db, auth }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
