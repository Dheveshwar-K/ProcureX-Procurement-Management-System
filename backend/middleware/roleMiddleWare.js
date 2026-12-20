import { normalizeRole, AuditLog } from "../model/user.js";

const roleMiddleWare = (...allowedRoles) => {
  const normalizedAllowed = allowedRoles.map(normalizeRole);

  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const userRole = normalizeRole(req.user.role);
    if (!normalizedAllowed.includes(userRole)) {
      try {
        await AuditLog.create({
          user: req.user._id || null,
          userName: req.user.name || "Unknown",
          userEmail: req.user.email || "",
          userRole,
          action: "UNAUTHORIZED_ACCESS_ATTEMPT",
          entityType: "Endpoint",
          entityIdentifier: `${req.method} ${req.originalUrl}`,
          changes: { requiredRoles: normalizedAllowed },
          result: "DENIED",
          ipAddress: req.ip || "",
        });
      } catch {
        // Do not block response if audit write fails
      }

      return res.status(403).json({
        success: false,
        message: "Access Denied: Insufficient role permissions.",
      });
    }

    next();
  };
};

export default roleMiddleWare;
