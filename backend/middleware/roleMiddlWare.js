
import mongoose from "mongoose";
import {
  AuditLog,
  Notification,
  ApprovalRule,
  OrganizationSettings,
  normalizeRole,
} from "../model/user.js";
import logger from "../utils/logger.js";

export const recordAuditLog = async ({
  req,
  user,
  action,
  entityType,
  entityId = "",
  entityIdentifier = "",
  changes = {},
  result = "SUCCESS",
}) => {
  try {
    const actor = user || req?.user;

    await AuditLog.create({
      user: actor?._id || actor?.id || null,
      userName: actor?.name || "System",
      userEmail: actor?.email || "",
      userRole: normalizeRole(actor?.role || ""),
      action,
      entityType,
      entityId: entityId ? String(entityId) : "",
      entityIdentifier,
      changes,
      result,
      ipAddress: req?.ip || "",
      timestamp: new Date(),
    });

    logger.info(`${action} [${entityType}]`, {
      entityId: String(entityId || ""),
      entityIdentifier,
      result,
    });
  } catch (err) {
    logger.error("AuditLog write failed", {
      error: err.message,
    });
  }
};

export const createNotification = async ({
  recipient = null,
  recipientRole = "",
  title,
  message,
  category = "System",
  entityType = "",
  entityId = null,
  severity = "info",
}) => {
  try {
    return await Notification.create({
      recipient,
      recipientRole,
      title,
      message,
      category,
      entityType,
      entityId,
      severity,
    });
  } catch (err) {
    logger.error("Notification write failed", {
      error: err.message,
    });
    return null;
  }
};

export const generateSequenceCode = async (Model, field, prefix) => {
  const year = new Date().getFullYear();
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);

  const latest = await Model.findOne({
    [field]: pattern,
  })
    .sort({ createdAt: -1 })
    .select(field)
    .lean();

  let nextNum = 1;

  if (latest && latest[field]) {
    const match = String(latest[field]).match(pattern);
    if (match) {
      nextNum = Number(match[1]) + 1;
    }
  }

  return `${prefix}-${year}-${String(nextNum).padStart(4, "0")}`;
};

export const getOrgSettings = async () => {
  let settings = await OrganizationSettings.findOne();

  if (!settings) {
    settings = await OrganizationSettings.create({});
  }

  return settings;
};

export const resolveApprovalRoles = async ({
  requestType,
  amount,
  department = "ALL",
  category = "ALL",
}) => {
  const rules = await ApprovalRule.find({
    requestType,
    isActive: true,
    minAmount: { $lte: amount },
    maxAmount: { $gte: amount },
  }).sort({ priorityOrder: 1 });

  const matched =
    rules.find(
      (r) =>
        (r.department === "ALL" || r.department === department) &&
        (r.category === "ALL" || r.category === category)
    ) || rules[0];

  if (matched) {
    return {
      approverRoles: matched.approverRoles,
      preventSelfApproval: matched.preventSelfApproval,
      ruleName: matched.name,
    };
  }

  if (amount <= 25000) {
    return {
      approverRoles: ["department_manager"],
      preventSelfApproval: true,
      ruleName: "Standard Tier 1 (<= ₹25,000)",
    };
  }

  if (amount <= 150000) {
    return {
      approverRoles: ["department_manager", "procurement_manager"],
      preventSelfApproval: true,
      ruleName: "Standard Tier 2 (₹25,001 - ₹1,50,000)",
    };
  }

  return {
    approverRoles: [
      "department_manager",
      "procurement_manager",
      "finance_manager",
    ],
    preventSelfApproval: true,
    ruleName: "High-Value Executive Tier (> ₹1,50,000)",
  };
};

export const maskSupplierForRole = (supplierObj, userRole) => {
  const role = normalizeRole(userRole);

  const canSeeBank = [
    "super_admin",
    "finance_manager",
    "procurement_manager",
  ].includes(role);

  const doc = supplierObj.toObject
    ? supplierObj.toObject()
    : { ...supplierObj };

  if (!canSeeBank && doc.bankDetails) {
    const acc = doc.bankDetails.accountNumber || "";

    doc.bankDetails = {
      bankName: doc.bankDetails.bankName || "",
      verified: Boolean(doc.bankDetails.verified),
      accountNumber: acc ? `****${acc.slice(-4)}` : "Restricted",
      ifscCode: "Restricted",
      accountHolderName: "Restricted",
    };
  }

  return doc;
};

// Runs work inside a MongoDB transaction when supported.
// Falls back to non-transactional execution on standalone MongoDB.
export const runWithTransaction = async (fn) => {
  let session = null;

  try {
    session = await mongoose.startSession();

    let result;

    await session.withTransaction(async () => {
      result = await fn(session);
    });

    return result;
  } catch (err) {
    const msg = err?.message || "";

    const unsupportedTransaction =
      msg.includes("Transaction numbers are only allowed") ||
      msg.includes("Only servers in a sharded cluster") ||
      msg.includes("not supported") ||
      msg.includes("replica set") ||
      msg.includes("does not support transactions");

    if (unsupportedTransaction) {
      logger.warn(
        "MongoDB transactions are not supported. Retrying without a transaction."
      );

      return await fn(null);
    }

    throw err;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

export default recordAuditLog;
