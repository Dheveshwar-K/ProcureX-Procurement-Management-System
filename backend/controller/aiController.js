import getGeminiClient from "../config/gemini.js";
import sanitizeOutput from "../utils/sanitizeOutput.js";
import {
  PurchaseOrder,
  PurchaseRequisition,
  Supplier,
  Product,
  Budget,
  SupplierInvoice,
  roundMoney,
  normalizeRole,
} from "../model/user.js";

export const askGemini = async (req, res) => {
  try {
    const { question, history = [] } = req.body || {};
    if (!question || typeof question !== "string" || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please enter a procurement question or prompt.",
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        providerConfigured: false,
        message:
          "AI provider is not configured (GEMINI_API_KEY missing in backend/.env). Configure a valid Gemini API key to enable live ProcureX AI intelligence.",
      });
    }

    const role = normalizeRole(req.user?.role);
    const dept = req.user?.department;
    const reqFilter = { isDeleted: { $ne: true } };
    const poFilter = { isDeleted: { $ne: true } };
    const budgetFilter = { status: "Active" };

    if (role === "employee") {
      reqFilter.requester = req.user._id;
      poFilter.department = dept;
      budgetFilter.department = dept;
    } else if (role === "department_manager") {
      reqFilter.department = dept;
      poFilter.department = dept;
      budgetFilter.department = dept;
    }

    const [orders, reqs, suppliers, products, budgets, invoices] = await Promise.all([
      PurchaseOrder.find(poFilter).populate("supplier", "companyName").sort({ createdAt: -1 }).limit(30),
      PurchaseRequisition.find(reqFilter).sort({ createdAt: -1 }).limit(25),
      Supplier.find({ isDeleted: { $ne: true } }).limit(25),
      Product.find({ isActive: true }).limit(40),
      Budget.find(budgetFilter),
      SupplierInvoice.find({ isDeleted: { $ne: true } }).limit(25),
    ]);

    const now = new Date();
    const validPos = orders.filter((p) => p.status !== "Cancelled");
    const totalSpend = roundMoney(validPos.reduce((s, p) => s + p.grandTotal, 0));
    const overduePos = validPos
      .filter(
        (p) =>
          ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(p.status) &&
          new Date(p.expectedDeliveryDate) < now
      )
      .map((p) => ({
        poNumber: p.poNumber,
        supplier: p.supplier?.companyName || "Supplier",
        grandTotal: p.grandTotal,
        expectedDeliveryDate: p.expectedDeliveryDate,
      }));

    const lowStockItems = products
      .filter((p) => p.availableStock <= p.reorderLevel)
      .map((p) => ({
        sku: p.sku,
        name: p.name,
        availableStock: p.availableStock,
        reorderLevel: p.reorderLevel,
      }));

    const budgetSummary = budgets.map((b) => ({
      department: b.department,
      allocated: b.allocatedAmount,
      committed: b.committedAmount,
      actualSpent: b.actualSpent,
      utilizationPercent: b.allocatedAmount
        ? roundMoney(((b.committedAmount + b.actualSpent) / b.allocatedAmount) * 100)
        : 0,
    }));

    const supplierRatings = suppliers.slice(0, 10).map((s) => ({
      companyName: s.companyName,
      category: s.category,
      status: s.status,
      rating: s.performance?.overallRating ?? 4.3,
      onTimeDeliveryRate: s.performance?.onTimeDeliveryRate ?? 100,
    }));

    const telemetryContext = {
      userRole: role,
      department: dept,
      totalPurchaseOrders: orders.length,
      totalSpendINR: totalSpend,
      pendingRequisitionsCount: reqs.filter((r) =>
        ["Submitted", "Under Review", "Pending Approval"].includes(r.status)
      ).length,
      overduePOs: overduePos,
      lowStockItems,
      budgetSummary,
      supplierRatings,
      openInvoicesCount: invoices.filter((i) => i.outstandingAmount > 0).length,
    };

    const conversationSnippet = Array.isArray(history)
      ? history
          .slice(-4)
          .map((h) => `${h.role === "user" ? "User" : "Assistant"}: ${String(h.content || "").slice(0, 300)}`)
          .join("\n")
      : "";

    const promptPayload =
      "You are ProcureX AI, an enterprise procurement intelligence copilot (similar to SAP Ariba / Coupa Insights). " +
      "Answer strictly using the live authorized procurement telemetry JSON below when answering data questions. " +
      "Never fabricate numbers not present in telemetry. Provide structured, concise bullet insights and actionable recommendations.\n\n" +
      `LIVE AUTHORIZED TELEMETRY:\n${JSON.stringify(telemetryContext)}\n\n` +
      (conversationSnippet ? `RECENT CONVERSATION:\n${conversationSnippet}\n\n` : "") +
      `USER QUESTION: ${question.trim()}`;

    let response;
    const candidateModels = ["gemini-2.5-flash", "gemini-2.0-flash"];
    let lastModelError;
    for (const modelName of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents: promptPayload,
        });
        break;
      } catch (modelErr) {
        lastModelError = modelErr;
        if (modelErr?.status !== 404) throw modelErr;
      }
    }
    if (!response) throw lastModelError;

    const answer = sanitizeOutput(response.text || "");
    if (!answer) {
      return res.status(502).json({
        success: false,
        providerConfigured: true,
        message: "Gemini returned an empty response. Please rephrase your question and try again.",
      });
    }
    return res.status(200).json({
      success: true,
      providerConfigured: true,
      answer,
      telemetry: {
        totalSpend,
        overdueCount: overduePos.length,
        lowStockCount: lowStockItems.length,
        budgetSummary: budgetSummary.slice(0, 5),
        lowStockItems: lowStockItems.slice(0, 5),
      },
    });
  } catch (error) {
    const rawMsg = String(error?.message || "");
    console.error("Gemini Error:", rawMsg);

    let friendlyMsg =
      "AI provider request failed. Verify GEMINI_API_KEY and network availability, then try again.";
    if (
      error?.status === 401 ||
      rawMsg.includes("API key not valid") ||
      rawMsg.includes("ACCESS_TOKEN_TYPE_UNSUPPORTED")
    ) {
      friendlyMsg =
        "Invalid GEMINI_API_KEY in backend/.env. Replace it with a valid Google AI Studio Gemini API key (starts with 'AIza...'), then restart the backend server.";
    } else if (error?.status === 429 || rawMsg.toLowerCase().includes("quota")) {
      friendlyMsg = "Gemini API rate limit or quota exceeded. Wait a moment or check your Google AI Studio quota.";
    }

    return res.status(503).json({
      success: false,
      providerConfigured: Boolean(process.env.GEMINI_API_KEY),
      message: friendlyMsg,
    });
  }
};
