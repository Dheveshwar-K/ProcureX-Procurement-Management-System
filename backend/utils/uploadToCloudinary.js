import { Readable } from "stream";
import fs from "node:fs/promises";
import path from "node:path";
import cloudinary from "../config/cloudinary.js";

const uploadToCloudinary = async (buffer, originalName = "document", folder = "procurex-docs") => {
  const hasCloudinary =
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET;

  if (hasCloudinary) {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder, resource_type: "auto" },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      Readable.from(buffer).pipe(uploadStream);
    });
  }

  // Safe local uploads fallback in existing backend/uploads folder
  const safeName = `${Date.now()}-${String(originalName).replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const destPath = path.resolve("uploads", safeName);
  await fs.writeFile(destPath, buffer);
  return {
    secure_url: `/uploads/${safeName}`,
    public_id: safeName,
  };
};

export default uploadToCloudinary;
