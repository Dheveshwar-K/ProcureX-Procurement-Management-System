import sanitizeHtml from "sanitize-html";

export const sanitizeOutput = (text) => {
  if (typeof text !== "string") return "";
  return sanitizeHtml(text, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
};

export const sanitizeString = (val) => {
  if (typeof val !== "string") return val;
  return sanitizeHtml(val, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();
};

export const sanitizeObject = (obj) => {
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  if (obj && typeof obj === "object" && !(obj instanceof Date)) {
    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      cleaned[key] = sanitizeObject(value);
    }
    return cleaned;
  }
  return sanitizeString(obj);
};

export default sanitizeOutput;
