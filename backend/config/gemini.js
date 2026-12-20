import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

let cachedKey = "";
let cachedClient = null;

/**
 * Lazily instantiate the GoogleGenAI client after dotenv loads so ESM import
 * hoisting never constructs the client with an undefined API key.
 */
export const getGeminiClient = () => {
  const apiKey = String(process.env.GEMINI_API_KEY || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");
  if (!apiKey) return null;

  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
};

export default getGeminiClient;
