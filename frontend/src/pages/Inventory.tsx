import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api, type Product, type Category, type Supplier, type RecentActivityItem, type AuditTrailItem, type InventoryOverview } from "@/services/api";
import { useBranch } from "@/contexts/BranchContext";
import BikeRiderSpinner from "@/components/loading/BikeRiderSpinner";
import { ReconciliationDialog } from "@/components/inventory/ReconciliationDialog";
import { ProductImageInput } from "@/components/inventory/ProductImageInput";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Search, Package, PackagePlus, ChevronDown, Settings2, ClipboardList } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { cn, formatBirr } from "@/lib/utils";

export default function Inventory() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const isStaff = user?.role === "Inventory Staff";
  const isManager = user?.role === "Manager";
  const canSetThreshold = isManager;
  const canSeeFinancials = isManager;
  const staffBranch = (user?.branch as "Konel" | "Sabiyan") || "Konel";
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [addCategoryOpen, setAddCategoryOpen] = useState(false);
  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const [reconciliationDialogOpen, setReconciliationDialogOpen] = useState(false);
  const [reconciliationProduct, setReconciliationProduct] = useState<Product | null>(null);
  const [thresholdDialogOpen, setThresholdDialogOpen] = useState(false);
  const [thresholdProduct, setThresholdProduct] = useState<Product | null>(null);
  const [thresholdBranch, setThresholdBranch] = useState<"Konel" | "Sabiyan">("Konel");
  const [thresholdValue, setThresholdValue] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [productForm, setProductForm] = useState({
    name: "",
    sku: "",
    imageUrl: "",
    categoryId: "",
    supplierId: "",
    description: "",
    costPrice: "",
    retailPrice: "",
    wholesalePrice: "",
  });

  const [stockForm, setStockForm] = useState({
    type: "restock" as "restock" | "damaged" | "expired" | "return_to_supplier",
    branch: staffBranch,
    quantity: "",
    reason: "",
  });
  const [recentActivity, setRecentActivity] = useState<RecentActivityItem[]>([]);
  const [auditTrail, setAuditTrail] = useState<AuditTrailItem[]>([]);
  const [overview, setOverview] = useState<InventoryOverview | null>(null);

  const fetchProducts = async () => {
    try {
      const data = await api.products.list({
        search: search || undefined,
        categoryId: categoryFilter !== "all" ? categoryFilter : undefined,
        branch: branchCtx?.branchParam ?? undefined,
      });
      setProducts(data);
    } catch (err) {
      console.error(err);
      setError("Failed to load products.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await api.products.getCategories();
      setCategories(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSuppliers = async () => {
    if (isManager) {
      api.suppliers.list().then(setSuppliers).catch(() => {});
    }
  };

  const fetchRecentActivity = () => {
    api.inventory.getRecentActivity().then(setRecentActivity).catch(() => {});
  };

  useEffect(() => {
    fetchProducts();
  }, [search, categoryFilter, branchCtx?.branchParam]);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [isManager]);

  useEffect(() => {
    fetchRecentActivity();
  }, []);

  useEffect(() => {
    if (isManager) {
      api.inventory.getAuditTrail().then(setAuditTrail).catch(() => {});
      api.inventory.getOverview({ branch: branchCtx?.branchParam ?? undefined }).then(setOverview).catch(() => {});
    }
  }, [isManager, branchCtx?.branchParam]);

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await api.products.create({
        name: productForm.name.trim(),
        sku: productForm.sku.trim() || undefined,
        imageUrl: productForm.imageUrl.trim() || undefined,
        categoryId: productForm.categoryId ? parseInt(productForm.categoryId, 10) : undefined,
        supplierId: productForm.supplierId ? parseInt(productForm.supplierId, 10) : undefined,
        description: productForm.description.trim() || undefined,
        costPrice: canSeeFinancials ? parseFloat(productForm.costPrice) || 0 : 0,
        retailPrice: canSeeFinancials ? parseFloat(productForm.retailPrice) || 0 : 0,
        wholesalePrice: canSeeFinancials ? parseFloat(productForm.wholesalePrice) || 0 : 0,
      });
      setProductForm({ name: "", sku: "", imageUrl: "", categoryId: "", supplierId: "", description: "", costPrice: "", retailPrice: "", wholesalePrice: "" });
      setAddProductOpen(false);
      fetchProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create product.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setError("");
    setIsSubmitting(true);
    try {
      const qty = parseInt(stockForm.quantity, 10);
      if (qty < 1) {
        setError("Quantity must be at least 1.");
        setIsSubmitting(false);
        return;
      }
      if (stockForm.type === "restock") {
        await api.inventory.receive({
          productId: selectedProduct.id,
          branch: stockForm.branch,
          quantity: qty,
          reason: stockForm.reason.trim() || undefined,
        });
      } else {
        if (!stockForm.reason.trim()) {
          setError("Reason is required for adjustments.");
          setIsSubmitting(false);
          return;
        }
        await api.inventory.adjust({
          productId: selectedProduct.id,
          branch: stockForm.branch,
          adjustmentType: stockForm.type as "damaged" | "expired" | "return_to_supplier",
          quantity: qty,
          reason: stockForm.reason.trim(),
        });
      }
      setStockForm({ type: "restock", branch: isStaff ? staffBranch : "Konel", quantity: "", reason: "" });
      setStockDialogOpen(false);
      setSelectedProduct(null);
      fetchProducts();
      fetchRecentActivity();
      if (isManager) {
        api.inventory.getAuditTrail().then(setAuditTrail).catch(() => {});
        api.inventory.getOverview().then(setOverview).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update stock.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openStockDialog = (product: Product, type: "restock" | "damaged" | "expired" | "return_to_supplier") => {
    setSelectedProduct(product);
    setStockForm((f) => ({ ...f, type, quantity: "", reason: "", branch: isStaff ? staffBranch : f.branch }));
    setStockDialogOpen(true);
  };

  const openReconciliationDialog = (product: Product) => {
    setReconciliationProduct(product);
    setReconciliationDialogOpen(true);
  };

  const openThresholdDialog = (product: Product, branch: "Konel" | "Sabiyan") => {
    setThresholdProduct(product);
    setThresholdBranch(branch);
    setThresholdValue(String(product.stocks[branch].lowThreshold));
    setThresholdDialogOpen(true);
  };

  const handleSetThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!thresholdProduct) return;
    setError("");
    setIsSubmitting(true);
    try {
      await api.inventory.setThreshold(thresholdProduct.id, thresholdBranch, parseInt(thresholdValue, 10) || 0);
      setThresholdDialogOpen(false);
      setThresholdProduct(null);
      fetchProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set threshold.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = (e.target as HTMLFormElement).categoryName?.value?.trim();
    if (!name) return;
    setError("");
    try {
      await api.products.createCategory({ name });
      setAddCategoryOpen(false);
      fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category.");
    }
  };

  return (
    <DashboardLayout title="Inventory">
      <div className="space-y-6">
        {/* Recent Activity (Staff) / Global Overview (Manager) */}
        {isStaff && recentActivity.length > 0 && (
          <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden animate-slide-up">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold">Recent Activity</h2>
              <p className="text-sm text-muted-foreground">Today&apos;s stock changes at your branch</p>
            </div>
            <div className="overflow-x-auto max-h-48 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="px-4 py-2 text-left font-medium">Product</th>
                    <th className="px-4 py-2 text-left font-medium">Type</th>
                    <th className="px-4 py-2 text-right font-medium">Qty</th>
                    <th className="px-4 py-2 text-left font-medium">By</th>
                    <th className="px-4 py-2 text-left font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentActivity.slice(0, 10).map((a) => (
                    <tr key={a.id} className="border-b border-border/50">
                      <td className="px-4 py-2">{a.productName}</td>
                      <td className="px-4 py-2 capitalize">{a.type}</td>
                      <td className="px-4 py-2 text-right font-medium">{a.quantityChange > 0 ? `+${a.quantityChange}` : a.quantityChange}</td>
                      <td className="px-4 py-2 text-muted-foreground">{a.adjustedBy}</td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">{new Date(a.createdAt).toLocaleTimeString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isManager && overview && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-card border border-border p-4 stat-card-shadow">
              <p className="text-sm text-muted-foreground">Total Cost Value</p>
              <p className="text-xl font-bold">{formatBirr(overview.totalCostValue)}</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-4 stat-card-shadow">
              <p className="text-sm text-muted-foreground">Total Retail Value</p>
              <p className="text-xl font-bold">{formatBirr(overview.totalRetailValue)}</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-4 stat-card-shadow">
              <p className="text-sm text-muted-foreground">Konel Branch</p>
              <p className="text-lg font-semibold">{overview.byBranch.Konel.items} units</p>
              <p className="text-xs text-muted-foreground">{formatBirr(overview.byBranch.Konel.cost, 0)} cost</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-4 stat-card-shadow">
              <p className="text-sm text-muted-foreground">Sabiyan Branch</p>
              <p className="text-lg font-semibold">{overview.byBranch.Sabiyan.items} units</p>
              <p className="text-xs text-muted-foreground">{formatBirr(overview.byBranch.Sabiyan.cost, 0)} cost</p>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex gap-2 flex-wrap">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Dialog open={addCategoryOpen} onOpenChange={setAddCategoryOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm">+ Category</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Category</DialogTitle></DialogHeader>
                <form onSubmit={handleAddCategory} className="space-y-4">
                  {error && <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>}
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input name="categoryName" placeholder="Category name" required />
                  </div>
                  <Button type="submit" variant="accent">Create</Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
          <Dialog open={addProductOpen} onOpenChange={setAddProductOpen}>
            <DialogTrigger asChild>
              <Button variant="accent">
                <Plus className="h-4 w-4" />
                Add Product
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Register New Product</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddProduct} className="space-y-4">
                {error && (
                  <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
                )}
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input
                    value={productForm.name}
                    onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Product name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>SKU</Label>
                  <Input
                    value={productForm.sku}
                    onChange={(e) => setProductForm((f) => ({ ...f, sku: e.target.value }))}
                    placeholder="Optional"
                  />
                </div>
                <ProductImageInput
                  value={productForm.imageUrl}
                  onChange={(v) => setProductForm((f) => ({ ...f, imageUrl: v }))}
                />
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={productForm.categoryId}
                    onValueChange={(v) => setProductForm((f) => ({ ...f, categoryId: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {canSeeFinancials && suppliers.length > 0 && (
                  <div className="space-y-2">
                    <Label>Supplier</Label>
                    <Select
                      value={productForm.supplierId || "__none__"}
                      onValueChange={(v) => setProductForm((f) => ({ ...f, supplierId: v === "__none__" ? "" : v }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select supplier (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={String(s.id)}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {canSeeFinancials && (
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Cost</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={productForm.costPrice}
                      onChange={(e) => setProductForm((f) => ({ ...f, costPrice: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Retail</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={productForm.retailPrice}
                      onChange={(e) => setProductForm((f) => ({ ...f, retailPrice: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Wholesale</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={productForm.wholesalePrice}
                      onChange={(e) => setProductForm((f) => ({ ...f, wholesalePrice: e.target.value }))}
                      placeholder="0"
                    />
                  </div>
                </div>
              )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setAddProductOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="accent" disabled={isSubmitting}>
                    Create Product
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Product Catalog */}
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center gap-3">
              <BikeRiderSpinner size="medium" showBackground />
              <p className="text-sm text-muted-foreground">Loading products...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No products yet. Add your first product to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Konel</TableHead>
                  <TableHead>Sabiyan</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{p.name}</p>
                        {p.sku && <p className="text-xs text-muted-foreground">{p.sku}</p>}
                      </div>
                    </TableCell>
                    <TableCell>{p.category || "—"}</TableCell>
                    <TableCell>{p.supplierName || "—"}</TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => canSetThreshold && openThresholdDialog(p, "Konel")}
                        className={cn(
                          "text-left",
                          canSetThreshold && "cursor-pointer hover:underline",
                          p.stocks.Konel.quantity <= p.stocks.Konel.lowThreshold && p.stocks.Konel.lowThreshold > 0
                            ? "text-destructive font-medium"
                            : ""
                        )}
                      >
                        {p.stocks.Konel.quantity}
                        {canSetThreshold && (
                          <Settings2 className="inline h-3 w-3 ml-1 text-muted-foreground" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => canSetThreshold && openThresholdDialog(p, "Sabiyan")}
                        className={cn(
                          "text-left",
                          canSetThreshold && "cursor-pointer hover:underline",
                          p.stocks.Sabiyan.quantity <= p.stocks.Sabiyan.lowThreshold && p.stocks.Sabiyan.lowThreshold > 0
                            ? "text-destructive font-medium"
                            : ""
                        )}
                      >
                        {p.stocks.Sabiyan.quantity}
                        {canSetThreshold && (
                          <Settings2 className="inline h-3 w-3 ml-1 text-muted-foreground" />
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="font-medium">{p.totalStock}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1 items-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openStockDialog(p, "restock")}
                          className="text-success hover:text-success"
                          title="Receive stock"
                        >
                          <PackagePlus className="h-4 w-4" />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" title="Record waste/damage">
                              <ChevronDown className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openStockDialog(p, "damaged")}>
                              Record Damage
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openStockDialog(p, "expired")}>
                              Record Expiry
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openStockDialog(p, "return_to_supplier")}>
                              Return to Supplier
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openReconciliationDialog(p)}
                          className="text-muted-foreground hover:text-foreground"
                          title="Reconcile stock"
                        >
                          <ClipboardList className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Audit Trail (Manager only) */}
        {isManager && auditTrail.length > 0 && (
          <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold">Audit Trail</h2>
              <p className="text-sm text-muted-foreground">Who changed stock and when</p>
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="px-4 py-2 text-left font-medium">Product</th>
                    <th className="px-4 py-2 text-left font-medium">Branch</th>
                    <th className="px-4 py-2 text-left font-medium">Type</th>
                    <th className="px-4 py-2 text-right font-medium">Change</th>
                    <th className="px-4 py-2 text-left font-medium">By</th>
                    <th className="px-4 py-2 text-left font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {auditTrail.slice(0, 20).map((a) => (
                    <tr key={a.id} className="border-b border-border/50">
                      <td className="px-4 py-2">{a.productName}</td>
                      <td className="px-4 py-2">{a.branch}</td>
                      <td className="px-4 py-2 capitalize">{a.type}</td>
                      <td className="px-4 py-2 text-right font-medium">{a.quantityChange > 0 ? `+${a.quantityChange}` : a.quantityChange}</td>
                      <td className="px-4 py-2 text-muted-foreground">{a.adjustedBy}</td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">{new Date(a.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reconciliation Dialog */}
        <ReconciliationDialog
          open={reconciliationDialogOpen}
          onOpenChange={(open) => {
            setReconciliationDialogOpen(open);
            if (!open) setReconciliationProduct(null);
          }}
          product={reconciliationProduct}
          branch={isStaff ? staffBranch : (branchCtx?.branchParam as "Konel" | "Sabiyan") || "Konel"}
          branchLocked={isStaff}
          onSuccess={() => {
            fetchProducts();
            fetchRecentActivity();
            if (isManager) {
              api.inventory.getAuditTrail().then(setAuditTrail).catch(() => {});
              api.inventory.getOverview().then(setOverview).catch(() => {});
            }
          }}
        />

        {/* Stock Adjustment Dialog */}
        <Dialog open={stockDialogOpen} onOpenChange={setStockDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {stockForm.type === "restock"
                  ? "Receive Stock"
                  : stockForm.type === "return_to_supplier"
                    ? "Return to Supplier"
                    : stockForm.type === "expired"
                      ? "Record Expiry"
                      : "Record Damage"}
                {selectedProduct && ` — ${selectedProduct.name}`}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleStockAdjust} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
              )}
              <div className="space-y-2">
                <Label>Branch</Label>
                {isStaff ? (
                  <Input value={stockForm.branch} disabled className="bg-muted" />
                ) : (
                  <Select
                    value={stockForm.branch}
                    onValueChange={(v: "Konel" | "Sabiyan") => setStockForm((f) => ({ ...f, branch: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Konel">Konel</SelectItem>
                      <SelectItem value="Sabiyan">Sabiyan</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  min="1"
                  value={stockForm.quantity}
                  onChange={(e) => setStockForm((f) => ({ ...f, quantity: e.target.value }))}
                  placeholder={stockForm.type === "restock" ? "e.g. 100" : "e.g. 5"}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Reason {stockForm.type !== "restock" && "*"}</Label>
                <Input
                  value={stockForm.reason}
                  onChange={(e) => setStockForm((f) => ({ ...f, reason: e.target.value }))}
                  placeholder={
                    stockForm.type === "restock"
                      ? "Optional"
                      : stockForm.type === "return_to_supplier"
                        ? "e.g. Defective batch returned"
                        : "Required for damaged/expired"
                  }
                  required={stockForm.type !== "restock"}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setStockDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="accent" disabled={isSubmitting}>
                  {stockForm.type === "restock" ? "Add Stock" : "Remove Stock"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Threshold Dialog (Manager) */}
        <Dialog open={thresholdDialogOpen} onOpenChange={setThresholdDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Set Low-Stock Threshold
                {thresholdProduct && ` — ${thresholdProduct.name} (${thresholdBranch})`}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSetThreshold} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
              )}
              <div className="space-y-2">
                <Label>Alert when quantity falls below</Label>
                <Input
                  type="number"
                  min="0"
                  value={thresholdValue}
                  onChange={(e) => setThresholdValue(e.target.value)}
                  placeholder="e.g. 10"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setThresholdDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="accent" disabled={isSubmitting}>Save</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
