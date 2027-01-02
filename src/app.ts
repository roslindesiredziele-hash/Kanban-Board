import express, { Request, Response, NextFunction } from "express";
import morgan from "morgan";
import { apiRouter } from "./routes/api.ts";

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(morgan("dev"));
// Serve the compiled Angular SPA first. The public directory retains static fallback assets.
app.use(express.static("./dist/kanban-frontend/browser"));
app.use(express.static("./public"));
app.use("/api", apiRouter);
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
  if (req.path.startsWith("/api")) {
    const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    const message = status === 400 ? "Invalid request body" : status === 413 ? "Request body too large" : "Internal server error";
    return res.status(status).json({ error: message });
  }
  return res.status(500).send("Internal server error");
});
