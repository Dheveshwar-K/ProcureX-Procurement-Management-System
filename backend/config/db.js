import dns from "node:dns";
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGO_URL;
    if (!mongoUri) {
      throw new Error("MongoDB connection string (MONGO_URI / MONGO_URL) is missing in backend/.env");
    }
    if (mongoUri.startsWith("mongodb+srv://")) {
      dns.setServers(["8.8.8.8", "8.8.4.4"]);
    }
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000,
      family: 4,
    });
    console.log("MongoDB Connected...");
  } catch (error) {
    console.error("DataBase connection failed ...", error.message);
    throw error;
  }
};

export default connectDB;
