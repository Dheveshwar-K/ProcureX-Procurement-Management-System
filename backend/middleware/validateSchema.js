import { sanitizeObject } from "../utils/sanitizeOutput.js";

const validateSchema = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeObject(req.body);
  }

  const { name, email, department, age } = req.body || {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof department !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !department.trim()
  ) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and department are required.",
    });
  }

  if (age !== undefined && age !== "") {
    const userAge = Number(age);
    if (Number.isNaN(userAge) || userAge < 18 || userAge > 100) {
      return res.status(400).json({
        success: false,
        message: "Age must be a valid number between 18 and 100.",
      });
    }
    req.body.age = userAge;
  }

  next();
};

export const sanitizeRequestBody = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeObject(req.body);
  }
  next();
};

export default validateSchema;
