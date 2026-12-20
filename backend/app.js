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





// import express from "express";
// import helmet from "helmet";
// import cors from "cors";
// import cookieParser from "cookie-parser";
// import errorHandler from "./middleware/errorHandler.js";
// import userRouter, { procurementRouter } from "./route/userRouter.js";
// import aiRouter from "./route/aiRouter.js";

// const app = express();

// const allowedOrigins = [
//   // "https://procure-x-procurement-management-system-58nheugo8.vercel.app",
//   "https://procure-x-procurement-management-sy.vercel.app",
//   "http://localhost:5173",
//   "http://localhost:5174",
//   process.env.CLIENT_URL,
// ].filter(Boolean);

// // Security middleware
// app.use(
//   helmet({
//     crossOriginResourcePolicy: { policy: "cross-origin" },
//   })
// );

// // CORS middleware
// app.use(
//   cors({
//     origin: (origin, callback) => {
//       console.log("Incoming origin:", origin);

//       if (!origin || allowedOrigins.includes(origin)) {
//         return callback(null, true);
//       }

//       console.error("CORS blocked origin:", origin);
//       return callback(new Error("Not allowed by CORS"));
//     },
//     credentials: true,
//     methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
//     allowedHeaders: ["Content-Type", "Authorization"],
//   })
// );

// app.use(express.json({ limit: "2mb" }));
// app.use(express.urlencoded({ extended: true }));
// app.use(cookieParser());

// // Static uploads
// app.use("/uploads", express.static("uploads"));

// // Health check
// app.get("/health", (req, res) => {
//   res.status(200).json({
//     status: "ok",
//     service: "ProcureX Enterprise Procurement API",
//   });
// });

// // API routes
// app.use("/api/users", userRouter);
// app.use("/api/procurement", procurementRouter);
// app.use("/api/ai", aiRouter);

// // Error handler
// app.use(errorHandler);

// export default app;
