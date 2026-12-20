import { useEffect, useState } from "react";
import { askProcurementAI } from "../services/UserApi";
import { formatCurrency } from "../lib/utils";
import { PageHeader } from "./ui/card";
import {
  Bot,
  Send,
  Sparkles,
  AlertCircle,
  Plus,
  Trash2,
  Download,
  MessageSquare,
  BarChart3,
} from "lucide-react";

const SUGGESTED_QUERIES = [
  "Analyze our procurement spending this month.",
  "Which products are running low on stock?",
  "Which purchase orders are overdue?",
  "Show departments exceeding their budgets.",
  "Which suppliers offer the best pricing and performance?",
  "Recommend ways to reduce procurement costs.",
];

let messageCounter = 0;
const createMessage = (role, content, telemetry = null) => {
  messageCounter += 1;
  return {
    id: `${role[0]}-${Date.now()}-${messageCounter}`,
    role,
    content,
    ...(telemetry ? { telemetry } : {}),
  };
};

const createThread = () => ({
  id: `thread-${Date.now()}`,
  title: "New Procurement Session",
  messages: [],
});

function GeminiChat() {
  const [threads, setThreads] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("px_ai_threads") || "[]");
      return saved.length > 0 ? saved : [createThread()];
    } catch {
      return [createThread()];
    }
  });
  const [activeId, setActiveId] = useState(() => threads[0]?.id);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [providerError, setProviderError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem("px_ai_threads", JSON.stringify(threads.slice(0, 12)));
    } catch {
      // Ignore storage quota issues
    }
  }, [threads]);

  const activeThread = threads.find((t) => t.id === activeId) || threads[0];

  const handleAsk = async (questionText) => {
    const q = (questionText ?? prompt).trim();
    if (!q || loading) return;

    const userMsg = createMessage("user", q);
    const updatedMessages = [...(activeThread?.messages || []), userMsg];

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: t.messages.length === 0 ? q.slice(0, 36) : t.title,
              messages: updatedMessages,
            }
          : t
      )
    );
    setPrompt("");
    setProviderError("");
    setLoading(true);

    try {
      const data = await askProcurementAI(q, updatedMessages);
      const aiMsg = createMessage("assistant", data.answer, data.telemetry || null);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, aiMsg] } : t
        )
      );
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        "Procurement AI provider is currently unavailable.";
      setProviderError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleExportThread = () => {
    if (!activeThread?.messages?.length) return;
    const md = [
      `# ProcureX AI Intelligence Report: ${activeThread.title}`,
      "",
      ...activeThread.messages.map(
        (m) => `### ${m.role === "user" ? "Query" : "ProcureX AI Insight"}\n${m.content}\n`
      ),
    ].join("\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "procurex-ai-report.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        icon={Bot}
        title="ProcureX AI Procurement Copilot"
        description="Context-aware procurement intelligence grounded in your authorized live POs, budgets, stock, and supplier telemetry."
        actions={
          <>
            <button
              type="button"
              onClick={handleExportThread}
              disabled={!activeThread?.messages?.length}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Report
            </button>
            <button
              type="button"
              onClick={() => {
                const nt = createThread();
                setThreads((prev) => [nt, ...prev]);
                setActiveId(nt.id);
                setProviderError("");
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Analysis
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[70vh]">
        {/* Chat History Sidebar */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-3 flex flex-col gap-2 shadow-xs">
          <p className="px-2 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Analysis History ({threads.length})
          </p>
          <div className="flex-1 space-y-1 overflow-y-auto max-h-[58vh]">
            {threads.map((t) => (
              <div
                key={t.id}
                onClick={() => {
                  setActiveId(t.id);
                  setProviderError("");
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer ${
                  t.id === activeThread?.id
                    ? "bg-teal-50 text-teal-800 font-bold border border-teal-200"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.title}</span>
                </span>
                {threads.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = threads.filter((x) => x.id !== t.id);
                      setThreads(next);
                      if (activeId === t.id) setActiveId(next[0]?.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </aside>

        {/* Conversational Workspace */}
        <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
              <Sparkles className="w-4 h-4 text-teal-600" /> Live Telemetry Grounding Active
            </span>
            <span className="text-[11px] text-slate-500">Model: Gemini • Server-Verified RBAC</span>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[54vh]">
            {!activeThread?.messages?.length ? (
              <div className="py-6 space-y-4">
                <div className="text-center space-y-1">
                  <p className="text-sm font-extrabold text-slate-900">
                    Ask ProcureX AI about your procurement operations
                  </p>
                  <p className="text-xs text-slate-500">
                    Queries are grounded against your live authorized MongoDB records.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SUGGESTED_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleAsk(q)}
                      className="p-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50/40 text-left text-xs font-medium text-slate-700 flex items-start gap-2 cursor-pointer transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-2xl rounded-2xl px-4 py-3 text-xs leading-relaxed space-y-3 ${
                      m.role === "user"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-50 border border-slate-200 text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>

                    {/* Inline Telemetry Visualization Card */}
                    {m.telemetry && (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <p className="text-[10px] font-bold uppercase text-teal-700 flex items-center gap-1">
                          <BarChart3 className="w-3 h-3" /> Live Snapshot Used
                        </p>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2 rounded-lg bg-white border border-slate-200">
                            <p className="text-[10px] text-slate-400">Spend</p>
                            <p className="font-bold text-slate-900">
                              {formatCurrency(m.telemetry.totalSpend)}
                            </p>
                          </div>
                          <div className="p-2 rounded-lg bg-white border border-slate-200">
                            <p className="text-[10px] text-slate-400">Overdue POs</p>
                            <p className="font-bold text-rose-600">{m.telemetry.overdueCount}</p>
                          </div>
                          <div className="p-2 rounded-lg bg-white border border-slate-200">
                            <p className="text-[10px] text-slate-400">Low Stock</p>
                            <p className="font-bold text-amber-600">{m.telemetry.lowStockCount}</p>
                          </div>
                        </div>
                        {m.telemetry.budgetSummary?.length > 0 && (
                          <div className="space-y-1">
                            {m.telemetry.budgetSummary.map((b) => (
                              <div key={b.department} className="text-[10px]">
                                <div className="flex justify-between font-semibold">
                                  <span>{b.department}</span>
                                  <span>{b.utilizationPercent}% used</span>
                                </div>
                                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-teal-600"
                                    style={{ width: `${Math.min(b.utilizationPercent, 100)}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500 px-3 py-2 rounded-xl bg-slate-50 w-fit border border-slate-200">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:150ms]" />
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:300ms]" />
                <span className="ml-1 font-medium">Analyzing live procurement telemetry...</span>
              </div>
            )}

            {providerError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">AI Provider Unavailable</p>
                  <p>{providerError}</p>
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="p-3 border-t border-slate-200 bg-slate-50/70 flex gap-2"
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about spending trends, overdue POs, low-stock items, or supplier risk..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default GeminiChat;
