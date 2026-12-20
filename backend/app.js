import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import errorHandler from "./middleware/errorHandler.js";
import userRouter, { procurementRouter } from "./route/userRouter.js";
import aiRouter from "./route/aiRouter.js";

const app = express();

// Security & Core Middleware (ordered properly before routes)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(
  cors({
    origin: [
      process.env.CLIENT_URL || "http://localhost:5173",
      "http://localhost:5174",
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static access for locally uploaded fallback documents
app.use("/uploads", express.static("uploads"));

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "ProcureX Enterprise Procurement API",
  });
});

app.use("/api/users", userRouter);
app.use("/api/procurement", procurementRouter);
app.use("/api/ai", aiRouter);

app.use(errorHandler);

export default app;
