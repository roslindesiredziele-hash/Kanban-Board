import express from "express";
import morgan from "morgan";
import { apiRouter } from "./routes/api.ts";

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use(morgan("dev"));
app.use(express.static("./public"));
app.use("/api", apiRouter);
app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
