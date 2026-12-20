import { useEffect, useMemo, useState } from "react";
import {
  getProducts,
  createProduct,
  bulkImportProducts,
  updateProduct,
  deleteProduct,
  recordStockMovement,
  getStockMovements,
  getGoodsReceipts,
  createGoodsReceipt,
  getPurchaseOrders,
  getSuppliers,
} from "../services/UserApi";
import {
  formatCurrency,
  formatDate,
  normalizeRoleClient,
  offsetIsoDate,
  roundMoney,
  exportToCsv,
} from "../lib/utils";
import {
  PageHeader,
  KpiCard,
  StatusBadge,
  ToastBanner,
  EmptyState,
  LoadingSkeleton,
  PaginationBar,
} from "./ui/card";
import {
  Package,
  PackageCheck,
  Warehouse,
  Plus,
  Search,
  AlertTriangle,
  X,
  Download,
  Upload,
  CheckCircle2,
  Boxes,
  IndianRupee,
  QrCode,
} from "lucide-react";

const PAGE_SIZE = 8;

const Counter = ({ user, initialTab = "products" }) => {
  const [tab, setTab] = useState(initialTab);
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [grns, setGrns] = useState([]);
  const [receivablePos, setReceivablePos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [showProdModal, setShowProdModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState(
    "SKU,Name,Category,Unit,Price,Stock,Reorder\nIT-SSD-101,NVMe 1TB Enterprise SSD,IT Hardware,Units,7800,15,5"
  );
  const [editProdId, setEditProdId] = useState(null);
  const [detailProd, setDetailProd] = useState(null);
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [stockModalProd, setStockModalProd] = useState(null);
  const [stockForm, setStockForm] = useState({ movementType: "issued", quantity: 1, reason: "" });
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [prodForm, setProdForm] = useState({
    sku: "",
    name: "",
    category: "IT Hardware",
    manufacturer: "",
    preferredSupplier: "",
    description: "",
    specifications: "",
    unitOfMeasure: "Units",
    estimatedUnitPrice: 0,
    defaultGstRate: 18,
    minStockLevel: 5,
    maxStockLevel: 500,
    reorderLevel: 10,
    availableStock: 0,
    warehouseLocation: "Main Warehouse - Bay A",
    barcode: "",
  });

  const [grnForm, setGrnForm] = useState(() => ({
    purchaseOrderId: "",
    receivedDate: offsetIsoDate(0),
    deliveryNoteNumber: "",
    inspectionNotes: "",
    items: [],
  }));

  const role = normalizeRoleClient(user?.role);
  const canManage = ["super_admin", "procurement_manager"].includes(role);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, movRes, grnRes, poRes, supRes] = await Promise.all([
        getProducts(),
        getStockMovements(),
        getGoodsReceipts(),
        getPurchaseOrders(),
        getSuppliers({ status: "active" }),
      ]);
      setProducts(prodRes.products || []);
      setMovements(movRes.movements || []);
      setGrns(grnRes.goodsReceipts || []);
      setSuppliers(supRes.suppliers || []);
      setReceivablePos(
        (poRes.purchaseOrders || []).filter((p) =>
          ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(p.status)
        )
      );
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to load inventory data." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [prodRes, movRes, grnRes, poRes, supRes] = await Promise.all([
          getProducts(),
          getStockMovements(),
          getGoodsReceipts(),
          getPurchaseOrders(),
          getSuppliers({ status: "active" }),
        ]);
        if (!active) return;
        setProducts(prodRes.products || []);
        setMovements(movRes.movements || []);
        setGrns(grnRes.goodsReceipts || []);
        setSuppliers(supRes.suppliers || []);
        setReceivablePos(
          (poRes.purchaseOrders || []).filter((p) =>
            ["Approved", "Sent to Supplier", "Acknowledged", "Partially Received"].includes(p.status)
          )
        );
      } catch (err) {
        if (active) setBanner({ type: "error", text: err.response?.data?.message || "Failed to load data." });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const kpis = useMemo(() => {
    const total = products.length;
    const activeCount = products.filter((p) => p.isActive).length;
    const lowStock = products.filter((p) => p.availableStock > 0 && p.availableStock <= p.reorderLevel).length;
    const outOfStock = products.filter((p) => p.availableStock === 0).length;
    const invValue = roundMoney(
      products.reduce((s, p) => s + Number(p.availableStock || 0) * Number(p.estimatedUnitPrice || 0), 0)
    );
    const categoriesCount = new Set(products.map((p) => p.category)).size;
    return { total, activeCount, lowStock, outOfStock, invValue, categoriesCount };
  }, [products]);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...prodForm, preferredSupplier: prodForm.preferredSupplier || null };
      if (editProdId) {
        await updateProduct(editProdId, payload);
        setBanner({ type: "success", text: "Product & price history updated." });
      } else {
        await createProduct(payload);
        setBanner({ type: "success", text: "Product added to catalog." });
      }
      setShowProdModal(false);
      setEditProdId(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Failed to save product." });
    }
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    try {
      const lines = importText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const parsed = lines.slice(1).map((line) => {
        const [sku, name, category, unitOfMeasure, price, stock, reorder] = line.split(",");
        return {
          sku,
          name,
          category: category || "General",
          unitOfMeasure: unitOfMeasure || "Units",
          estimatedUnitPrice: Number(price || 0),
          availableStock: Number(stock || 0),
          reorderLevel: Number(reorder || 5),
        };
      });
      const res = await bulkImportProducts(parsed);
      setBanner({ type: "success", text: res.message });
      setShowImportModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Bulk import failed." });
    }
  };

  const handleStockAdjust = async (e) => {
    e.preventDefault();
    try {
      await recordStockMovement(stockModalProd._id, stockForm);
      setBanner({ type: "success", text: "Stock movement recorded." });
      setStockModalProd(null);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "Stock update failed." });
    }
  };

  const handlePickPoForGrn = (poId) => {
    const po = receivablePos.find((p) => p._id === poId);
    if (!po) return;
    setGrnForm({
      ...grnForm,
      purchaseOrderId: po._id,
      items: po.items
        .map((it) => {
          const outstanding = it.quantity - ((it.acceptedQuantity || 0) + (it.rejectedQuantity || 0));
          return {
            poItemId: it._id,
            itemName: it.itemName,
            orderedQuantity: it.quantity,
            outstanding,
            receivedQuantity: outstanding,
            acceptedQuantity: outstanding,
            rejectedQuantity: 0,
            damagedQuantity: 0,
            remarks: "",
          };
        })
        .filter((it) => it.outstanding > 0),
    });
  };

  const handleSubmitGrn = async (e) => {
    e.preventDefault();
    try {
      await createGoodsReceipt(grnForm);
      setBanner({
        type: "success",
        text: "Goods Receipt Note recorded. Accepted inventory & supplier performance updated.",
      });
      setShowGrnModal(false);
      loadData();
    } catch (err) {
      setBanner({ type: "error", text: err.response?.data?.message || "GRN recording failed." });
    }
  };

  const categories = [...new Set(products.map((p) => p.category))];
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !search ||
      p.name?.toLowerCase().includes(search.toLowerCase()) ||
      p.sku?.toLowerCase().includes(search.toLowerCase()) ||
      p.category?.toLowerCase().includes(search.toLowerCase());
    const matchesCat = !categoryFilter || p.category === categoryFilter;
    const matchesLow = !lowStockOnly || p.availableStock <= p.reorderLevel;
    return matchesSearch && matchesCat && matchesLow;
  });

  const totalPages = Math.max(Math.ceil(filteredProducts.length / PAGE_SIZE), 1);
  const pagedProducts = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={tab === "products" ? Package : tab === "goods-receipts" ? PackageCheck : Warehouse}
        title="Products, Materials & Warehouse Inventory"
        description="Manage SKU catalog, valuation, warehouse locations, reorder alerts, and PO goods receipts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-semibold">
              {[
                { id: "products", label: "Products" },
                { id: "goods-receipts", label: "Goods Receipts (GRN)" },
                { id: "stock", label: "Stock Movements" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    tab === t.id ? "bg-white text-teal-700 shadow-xs" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  "procurex-inventory.csv",
                  filteredProducts.map((p) => ({
                    SKU: p.sku,
                    Name: p.name,
                    Category: p.category,
                    Location: p.warehouseLocation || "",
                    AvailableStock: p.availableStock,
                    ReorderLevel: p.reorderLevel,
                    UnitPrice: p.estimatedUnitPrice,
                    Valuation: roundMoney(p.availableStock * p.estimatedUnitPrice),
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {canManage && tab === "products" && (
              <>
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Bulk Import
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditProdId(null);
                    setProdForm({
                      sku: "",
                      name: "",
                      category: "IT Hardware",
                      manufacturer: "",
                      preferredSupplier: "",
                      description: "",
                      specifications: "",
                      unitOfMeasure: "Units",
                      estimatedUnitPrice: 0,
                      defaultGstRate: 18,
                      minStockLevel: 5,
                      maxStockLevel: 500,
                      reorderLevel: 10,
                      availableStock: 0,
                      warehouseLocation: "Main Warehouse - Bay A",
                      barcode: "",
                    });
                    setShowProdModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Product
                </button>
              </>
            )}
            {canManage && tab === "goods-receipts" && (
              <button
                type="button"
                onClick={() => setShowGrnModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Record GRN
              </button>
            )}
          </div>
        }
      />

      <ToastBanner banner={banner} onDismiss={() => setBanner({ type: "", text: "" })} />

      {/* 6 Analytics KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Total SKUs" value={kpis.total} icon={Package} />
        <KpiCard
          label="Active Items"
          value={kpis.activeCount}
          icon={CheckCircle2}
          iconColor="text-emerald-600 bg-emerald-50"
        />
        <KpiCard
          label="Low Stock"
          value={kpis.lowStock}
          icon={AlertTriangle}
          iconColor="text-amber-600 bg-amber-50"
        />
        <KpiCard
          label="Out of Stock"
          value={kpis.outOfStock}
          icon={AlertTriangle}
          iconColor="text-rose-600 bg-rose-50"
        />
        <KpiCard
          label="Inventory Value"
          value={formatCurrency(kpis.invValue)}
          icon={IndianRupee}
          iconColor="text-indigo-600 bg-indigo-50"
        />
        <KpiCard label="Categories" value={kpis.categoriesCount} icon={Boxes} />
      </div>

      {tab === "products" && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-3 justify-between items-center shadow-xs">
            <div className="relative flex-1 min-w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                placeholder="Search products by SKU, name, category..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              Low-Stock / Reorder Alerts Only
            </label>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <LoadingSkeleton rows={5} />
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No products match this view"
              description="Add a new SKU or import products via CSV."
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">SKU & Material</th>
                      <th className="px-4 py-3">Warehouse & Category</th>
                      <th className="px-4 py-3">Unit Price & GST</th>
                      <th className="px-4 py-3">Stock & Reorder Suggestion</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedProducts.map((p) => {
                      const isLow = p.availableStock <= p.reorderLevel;
                      const suggestedReorder = isLow
                        ? Math.max((p.maxStockLevel || 50) - p.availableStock, p.reorderLevel * 2)
                        : 0;
                      return (
                        <tr key={p._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{p.name}</p>
                            <p className="text-[11px] text-slate-500">
                              SKU: {p.sku} {p.manufacturer ? `• ${p.manufacturer}` : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-800">{p.category}</p>
                            <p className="text-[11px] text-slate-500">
                              {p.warehouseLocation || "Main Warehouse"}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold">{formatCurrency(p.estimatedUnitPrice)}</p>
                            <p className="text-[10px] text-slate-500">
                              GST {p.defaultGstRate}% • Val:{" "}
                              {formatCurrency(p.availableStock * p.estimatedUnitPrice)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-extrabold text-slate-900">
                              {p.availableStock} {p.unitOfMeasure}
                            </span>{" "}
                            <span className="text-slate-400">(Reorder ≤ {p.reorderLevel})</span>
                            {isLow && (
                              <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" /> Suggest Reorder +{suggestedReorder}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.isActive ? "active" : "inactive"} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDetailProd(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                            >
                              <QrCode className="w-3 h-3" /> Specs
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditProdId(p._id);
                                    setProdForm({ ...p, preferredSupplier: p.preferredSupplier || "" });
                                    setShowProdModal(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStockModalProd(p);
                                    setStockForm({ movementType: "issued", quantity: 1, reason: "" });
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
                                >
                                  Stock In/Out
                                </button>
                                {p.isActive && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await deleteProduct(p._id);
                                      loadData();
                                    }}
                                    className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Deactivate
                                  </button>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={page}
                totalPages={totalPages}
                totalItems={filteredProducts.length}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}

      {tab === "goods-receipts" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">GRN Number</th>
                  <th className="px-4 py-3">Purchase Order & Supplier</th>
                  <th className="px-4 py-3">Received Date</th>
                  <th className="px-4 py-3">Quantities (Recv / Acc / Rej)</th>
                  <th className="px-4 py-3">Inspection</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {grns.map((g) => {
                  const rec = g.items.reduce((s, i) => s + i.receivedQuantity, 0);
                  const acc = g.items.reduce((s, i) => s + i.acceptedQuantity, 0);
                  const rej = g.items.reduce((s, i) => s + i.rejectedQuantity, 0);
                  return (
                    <tr key={g._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-bold text-slate-900">{g.grnNumber}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{g.purchaseOrder?.poNumber}</p>
                        <p className="text-[11px] text-slate-500">{g.supplier?.companyName}</p>
                      </td>
                      <td className="px-4 py-3">{formatDate(g.receivedDate)}</td>
                      <td className="px-4 py-3 font-semibold">
                        {rec} / <span className="text-emerald-700">{acc}</span> /{" "}
                        <span className="text-rose-600">{rej}</span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={g.inspectionStatus} />
                      </td>
                    </tr>
                  );
                })}
                {grns.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No Goods Receipt Notes recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "stock" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Stock (Prev → New)</th>
                  <th className="px-4 py-3">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m._id}>
                    <td className="px-4 py-3 text-slate-500">{formatDate(m.createdAt)}</td>
                    <td className="px-4 py-3 font-semibold">
                      {m.product?.sku} — {m.product?.name}
                    </td>
                    <td className="px-4 py-3 capitalize font-semibold">{m.movementType}</td>
                    <td className="px-4 py-3 font-bold">{m.quantity}</td>
                    <td className="px-4 py-3">
                      {m.previousStock} → <strong>{m.newStock}</strong>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {m.referenceNumber || m.referenceType} {m.reason ? `• ${m.reason}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Detail + Barcode + Price History Modal */}
      {detailProd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-start border-b border-slate-200 pb-3">
              <div>
                <span className="text-[11px] font-bold text-teal-600">{detailProd.sku}</span>
                <h3 className="text-base font-extrabold text-slate-900">{detailProd.name}</h3>
              </div>
              <button type="button" onClick={() => setDetailProd(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-800">SKU Barcode Identifier</p>
                <p className="font-mono text-slate-600 mt-0.5">{detailProd.barcode || detailProd.sku}</p>
              </div>
              <svg width="110" height="32" viewBox="0 0 110 32" aria-label="SKU Barcode">
                {String(detailProd.sku || "SKU")
                  .split("")
                  .map((ch, i) => (
                    <rect
                      key={i}
                      x={4 + i * 9}
                      y={2}
                      width={(ch.charCodeAt(0) % 4) + 2}
                      height={26}
                      fill="#0f172a"
                    />
                  ))}
              </svg>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <p><strong>Manufacturer:</strong> {detailProd.manufacturer || "—"}</p>
              <p><strong>Location:</strong> {detailProd.warehouseLocation || "Main Warehouse"}</p>
              <p><strong>Min / Max:</strong> {detailProd.minStockLevel} / {detailProd.maxStockLevel || 500}</p>
              <p><strong>Current Price:</strong> {formatCurrency(detailProd.estimatedUnitPrice)}</p>
            </div>
            <div>
              <p className="font-bold text-slate-800 mb-1">Price History</p>
              {(detailProd.priceHistory || []).length === 0 ? (
                <p className="text-slate-400">No price revisions recorded yet.</p>
              ) : (
                detailProd.priceHistory.map((h, i) => (
                  <p key={i} className="text-slate-600">
                    • {formatDate(h.changedAt)}: <strong>{formatCurrency(h.price)}</strong> by {h.changedByName}
                  </p>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Bulk CSV Product Import</h3>
              <button type="button" onClick={() => setShowImportModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleBulkImport} className="space-y-3">
              <textarea
                rows={6}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 font-mono text-[11px]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Import SKUs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showProdModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editProdId ? "Edit Product / Material" : "Add Product / Material"}
              </h3>
              <button type="button" onClick={() => setShowProdModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  disabled={Boolean(editProdId)}
                  placeholder="SKU (e.g. IT-MON-004) *"
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value.toUpperCase() })}
                  className="px-3 py-2 rounded-lg border border-slate-200 uppercase"
                />
                <input
                  required
                  placeholder="Product Name *"
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  required
                  placeholder="Category"
                  value={prodForm.category}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Manufacturer"
                  value={prodForm.manufacturer || ""}
                  onChange={(e) => setProdForm({ ...prodForm, manufacturer: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <select
                  value={prodForm.preferredSupplier || ""}
                  onChange={(e) => setProdForm({ ...prodForm, preferredSupplier: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Preferred Supplier (Optional)</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.companyName}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Warehouse Location"
                  value={prodForm.warehouseLocation || ""}
                  onChange={(e) => setProdForm({ ...prodForm, warehouseLocation: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="Unit Price (₹)"
                  value={prodForm.estimatedUnitPrice}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, estimatedUnitPrice: Number(e.target.value) })
                  }
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  type="number"
                  min={0}
                  max={28}
                  placeholder="Default GST %"
                  value={prodForm.defaultGstRate}
                  onChange={(e) => setProdForm({ ...prodForm, defaultGstRate: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                {!editProdId && (
                  <input
                    type="number"
                    min={0}
                    placeholder="Opening Stock"
                    value={prodForm.availableStock}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, availableStock: Number(e.target.value) })
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                )}
                <input
                  type="number"
                  min={0}
                  placeholder="Reorder Alert Level"
                  value={prodForm.reorderLevel}
                  onChange={(e) => setProdForm({ ...prodForm, reorderLevel: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProdModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  {editProdId ? "Update Product" : "Save Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Stock Movement: {stockModalProd.name}
            </h3>
            <form onSubmit={handleStockAdjust} className="space-y-3 text-xs">
              <select
                value={stockForm.movementType}
                onChange={(e) => setStockForm({ ...stockForm, movementType: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="issued">Stock Out / Issued</option>
                <option value="received">Stock In / Received</option>
                <option value="adjustment">Audit Adjustment (+/- Delta)</option>
              </select>
              <input
                type="number"
                required
                placeholder="Quantity"
                value={stockForm.quantity}
                onChange={(e) => setStockForm({ ...stockForm, quantity: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <input
                required
                placeholder="Reason / Issue Reference *"
                value={stockForm.reason}
                onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStockModalProd(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record GRN Modal */}
      {showGrnModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Record Goods Receipt Note (GRN)</h3>
              <button type="button" onClick={() => setShowGrnModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitGrn} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={grnForm.purchaseOrderId}
                  onChange={(e) => handlePickPoForGrn(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">Select Receivable PO *</option>
                  {receivablePos.map((po) => (
                    <option key={po._id} value={po._id}>
                      {po.poNumber} — {po.supplier?.companyName}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={grnForm.receivedDate}
                  onChange={(e) => setGrnForm({ ...grnForm, receivedDate: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
                <input
                  placeholder="Supplier Delivery Note #"
                  value={grnForm.deliveryNoteNumber}
                  onChange={(e) => setGrnForm({ ...grnForm, deliveryNoteNumber: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>

              {grnForm.items.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
                  <p className="font-bold text-slate-800">Inspect Received Quantities</p>
                  {grnForm.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200"
                    >
                      <div className="col-span-4">
                        <p className="font-semibold">{it.itemName}</p>
                        <p className="text-[10px] text-slate-400">Outstanding: {it.outstanding}</p>
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] text-slate-500">Received</label>
                        <input
                          type="number"
                          min={0}
                          max={it.outstanding}
                          value={it.receivedQuantity}
                          onChange={(e) => {
                            const next = [...grnForm.items];
                            next[idx].receivedQuantity = Number(e.target.value);
                            setGrnForm({ ...grnForm, items: next });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] text-emerald-700">Accepted</label>
                        <input
                          type="number"
                          min={0}
                          max={it.receivedQuantity}
                          value={it.acceptedQuantity}
                          onChange={(e) => {
                            const next = [...grnForm.items];
                            next[idx].acceptedQuantity = Number(e.target.value);
                            setGrnForm({ ...grnForm, items: next });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] text-rose-700">Rejected</label>
                        <input
                          type="number"
                          min={0}
                          max={it.receivedQuantity}
                          value={it.rejectedQuantity}
                          onChange={(e) => {
                            const next = [...grnForm.items];
                            next[idx].rejectedQuantity = Number(e.target.value);
                            setGrnForm({ ...grnForm, items: next });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[10px] text-amber-700">Damaged</label>
                        <input
                          type="number"
                          min={0}
                          value={it.damagedQuantity}
                          onChange={(e) => {
                            const next = [...grnForm.items];
                            next[idx].damagedQuantity = Number(e.target.value);
                            setGrnForm({ ...grnForm, items: next });
                          }}
                          className="w-full px-2 py-1 rounded border border-slate-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                rows={2}
                placeholder="Quality Inspection Notes..."
                value={grnForm.inspectionNotes}
                onChange={(e) => setGrnForm({ ...grnForm, inspectionNotes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGrnModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Submit Inspection & Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Counter;
