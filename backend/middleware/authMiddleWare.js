import jwt from "jsonwebtoken";
import User, { normalizeRole } from "../model/user.js";

const authMiddleWare = async (req, res, next) => {
  try {
    let token = req.cookies?.token;
    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const dbUser = await User.findById(decoded.id).select("-password");

    if (!dbUser) {
      return res.status(401).json({
        success: false,
        message: "User account not found.",
      });
    }

    if (dbUser.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "Account is deactivated. Contact your Super Admin.",
      });
    }

    req.user = {
      id: dbUser._id.toString(),
      _id: dbUser._id,
      name: dbUser.name,
      email: dbUser.email,
      department: dbUser.department,
      role: normalizeRole(dbUser.role),
      rawRole: dbUser.role,
    };
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session token.",
    });
  }
};

export default authMiddleWare;
