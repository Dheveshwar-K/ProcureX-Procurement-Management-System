import express from "express";
import { askGemini } from "../controller/aiController.js";
import aiRateLimiter from "../middleware/aiRateLimiter.js";
import authMiddleWare from "../middleware/authMiddleWare.js";

const router = express.Router();

router.post("/ask", authMiddleWare, aiRateLimiter, askGemini);

export default router;
