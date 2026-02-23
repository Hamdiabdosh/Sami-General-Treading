import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ManagerAuthDialog } from "@/components/sales/ManagerAuthDialog";
import { api, type Product, type Category, type Sale } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { Search, Plus, Minus, Trash2, Receipt, Printer, Package, LayoutGrid, List, Pencil, Loader2, Share2, MessageCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { formatBirr } from "@/lib/utils";
import { cn } from "@/lib/utils";

const HOLD_ORDER_KEY = "sami_pos_held_order";
const TAX_RATE_PERCENT = parseFloat(import.meta.env.VITE_TAX_RATE_PERCENT || "15", 10) || 0;

interface BasketItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

const PAYMENT_METHODS = ["Cash", "Bank Transfer", "Mobile Agent"] as const;

export default function Transactions() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const isCashier = user?.role === "Cashier";
  const branch = (isCashier ? (user?.branch as "Konel" | "Sabiyan") : (branchCtx?.branchParam as "Konel" | "Sabiyan")) || "Konel";

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<typeof PAYMENT_METHODS[number]>("Cash");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successSale, setSuccessSale] = useState<Sale | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [hasHeldOrder, setHasHeldOrder] = useState(false);
  const [imageErrorIds, setImageErrorIds] = useState<Set<number>>(new Set());
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [managerAuthOpen, setManagerAuthOpen] = useState(false);
  const [managerOverrideToken, setManagerOverrideToken] = useState<string | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<number | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState("");
  const [editingQtyId, setEditingQtyId] = useState<number | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);

  const searchRef = useRef<HTMLInputElement>(null);

  // Auto-focus search for barcode scanners
  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  const effectiveBranchForStock = branch;

  const handleImageError = (productId: number) => {
    setImageErrorIds((prev) => new Set(prev).add(productId));
  };

  const fetchProducts = async () => {
    try {
      const data = await api.products.list({
        search: search || undefined,
        categoryId: categoryFilter !== "all" ? categoryFilter : undefined,
        branch: effectiveBranchForStock,
      });
      setProducts(data);
    } catch (err) {
      console.error(err);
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

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => fetchProducts(), 300);
    return () => clearTimeout(t);
  }, [search, categoryFilter, effectiveBranchForStock]);

  useEffect(() => {
    try {
      const held = localStorage.getItem(HOLD_ORDER_KEY);
      setHasHeldOrder(!!held);
    } catch {
      setHasHeldOrder(false);
    }
  }, []);

  const addToBasket = (product: Product) => {
    const qty = product.stocks[branch]?.quantity ?? 0;
    if (qty < 1) {
      setError(`No stock at ${branch} branch.`);
      return;
    }
    const price = (product as Product & { retailPrice?: number }).retailPrice ?? 0;
    const existing = basket.find((b) => b.product.id === product.id);
    if (existing) {
      if (existing.quantity >= qty) {
        setError(`Only ${qty} units available.`);
        return;
      }
      setBasket(basket.map((b) => (b.product.id === product.id ? { ...b, quantity: b.quantity + 1, subtotal: (b.quantity + 1) * b.unitPrice } : b)));
    } else {
      setBasket([...basket, { product, quantity: 1, unitPrice: price, subtotal: price }]);
    }
    setError("");
  };

  const updateQty = (productId: number, delta: number) => {
    setBasket(
      basket
        .map((b) => {
          if (b.product.id !== productId) return b;
          const maxQty = b.product.stocks[branch]?.quantity ?? 0;
          const newQty = Math.max(0, Math.min(maxQty, b.quantity + delta));
          if (newQty === 0) return null;
          return { ...b, quantity: newQty, subtotal: newQty * b.unitPrice };
        })
        .filter((b): b is BasketItem => b !== null)
    );
  };

  const removeFromBasket = (productId: number) => {
    setBasket(basket.filter((b) => b.product.id !== productId));
  };

  const updateBasketPrice = (productId: number, newUnitPrice: number) => {
    setBasket(
      basket.map((b) =>
        b.product.id === productId
          ? { ...b, unitPrice: Math.max(0, newUnitPrice), subtotal: b.quantity * Math.max(0, newUnitPrice) }
          : b
      )
    );
    setEditingPriceId(null);
    setEditingPriceValue("");
  };

  const subtotal = useMemo(() => basket.reduce((s, b) => s + b.subtotal, 0), [basket]);
  const taxable = useMemo(() => Math.max(0, subtotal - discountAmount), [subtotal, discountAmount]);
  const taxAmount = useMemo(() => Math.round(taxable * (TAX_RATE_PERCENT / 100) * 100) / 100, [taxable]);
  const total = useMemo(() => Math.round((taxable + taxAmount) * 100) / 100, [taxable, taxAmount]);

  const hasDiscountInBasket = useMemo(() => {
    const retail = (p: Product) => (p as Product & { retailPrice?: number }).retailPrice ?? 0;
    return basket.some((b) => b.unitPrice < retail(b.product));
  }, [basket]);

  const handlePayClick = () => {
    if (hasDiscountInBasket && isCashier) {
      setManagerOverrideToken(null);
      setManagerAuthOpen(true);
    } else {
      setConfirmPayOpen(true);
    }
  };

  const handleManagerAuthConfirm = async (creds: { managerUsername: string; managerPin: string }) => {
    const res = await api.auth.verifyManager(creds.managerUsername, creds.managerPin);
    if (res.success && res.overrideToken) {
      setManagerOverrideToken(res.overrideToken);
      setManagerAuthOpen(false);
      setConfirmPayOpen(true);
    }
  };

  const handleCompleteSale = async () => {
    if (basket.length === 0) {
      setError("Add at least one item to complete the sale.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      const sale = await api.sales.create({
        branch,
        paymentMethod,
        items: basket.map((b) => ({
          productId: b.product.id,
          quantity: b.quantity,
          unitPrice: b.unitPrice,
        })),
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        overrideToken: managerOverrideToken ?? undefined,
      });
      setSuccessSale(sale);
      setConfirmPayOpen(false);
      setManagerOverrideToken(null);
      setReceiptOpen(true);
      setBasket([]);
      setDiscountAmount(0);
      window.dispatchEvent(new CustomEvent("sale:completed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete sale.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const clearBasket = () => {
    setBasket([]);
    setDiscountAmount(0);
    setError("");
  };

  const holdOrder = () => {
    if (basket.length === 0) return;
    try {
      const payload = {
        branch,
        paymentMethod,
        items: basket.map((b) => ({
          product: b.product,
          quantity: b.quantity,
          unitPrice: b.unitPrice,
          subtotal: b.subtotal,
        })),
        discountAmount,
        heldAt: new Date().toISOString(),
      };
      localStorage.setItem(HOLD_ORDER_KEY, JSON.stringify(payload));
      setBasket([]);
      setError("");
      setHasHeldOrder(true);
    } catch (err) {
      setError("Failed to hold order.");
    }
  };

  const restoreHeldOrder = () => {
    try {
      const data = localStorage.getItem(HOLD_ORDER_KEY);
      if (!data) return;
      const parsed = JSON.parse(data);
      const items: BasketItem[] = parsed.items.map((i: { product: Product; quantity: number; unitPrice: number; subtotal: number }) => ({
        product: i.product,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        subtotal: i.subtotal,
      }));
      setBasket(items);
      setPaymentMethod(parsed.paymentMethod || "Cash");
      setDiscountAmount(parsed.discountAmount ?? 0);
      localStorage.removeItem(HOLD_ORDER_KEY);
      setHasHeldOrder(false);
    } catch (err) {
      setError("Failed to restore held order.");
    }
  };

  const discardHeldOrder = () => {
    localStorage.removeItem(HOLD_ORDER_KEY);
    setHasHeldOrder(false);
  };

  return (
    <DashboardLayout title="Point of Sale">
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-12rem)]">
          {/* Left Pane: Product Catalog */}
          <div className="lg:col-span-2 flex flex-col overflow-hidden">
            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  placeholder="Search items here..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && products.length === 1) {
                      const p = products[0];
                      const stock = p.stocks[branch]?.quantity ?? 0;
                      if (stock >= 1) {
                        addToBasket(p);
                        setSearch("");
                      }
                    } else if (e.key === "Escape") {
                      setSearch("");
                    }
                  }}
                />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant={viewMode === "grid" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setViewMode("grid")}
                  title="Grid view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setViewMode("list")}
                  title="List view"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Category Tabs */}
            {categories.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-thin">
                <Button
                  variant={categoryFilter === "all" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCategoryFilter("all")}
                  className={cn("shrink-0", categoryFilter === "all" && "bg-primary")}
                >
                  All
                </Button>
                {categories.map((c) => (
                  <Button
                    key={c.id}
                    variant={categoryFilter === String(c.id) ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCategoryFilter(String(c.id))}
                    className={cn("shrink-0", categoryFilter === String(c.id) && "bg-primary")}
                  >
                    {c.name}
                  </Button>
                ))}
              </div>
            )}

            {/* Product Grid / List */}
            <div className="flex-1 overflow-y-auto rounded-xl border border-border bg-card">
              {loading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 p-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="flex flex-col rounded-xl border border-border bg-card p-4 gap-2">
                      <Skeleton className="aspect-square w-full rounded-lg" />
                      <Skeleton className="h-4 w-3/4 rounded" />
                      <Skeleton className="h-4 w-1/2 rounded" />
                    </div>
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">No products found.</div>
              ) : viewMode === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 p-4">
                  {products.map((p) => {
                    const stock = p.stocks[branch]?.quantity ?? 0;
                    const price = (p as Product & { retailPrice?: number }).retailPrice ?? 0;
                    const outOfStock = stock < 1;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => !outOfStock && addToBasket(p)}
                        disabled={outOfStock}
                        className={cn(
                          "relative flex flex-col rounded-xl border border-border bg-card p-4 text-left transition-all",
                          outOfStock
                            ? "cursor-not-allowed opacity-70"
                            : "hover:border-primary/50 hover:shadow-md"
                        )}
                      >
                        {outOfStock && (
                          <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/40 z-10">
                            <span className="bg-destructive text-destructive-foreground text-xs font-bold px-2 py-1 rounded rotate-[-12deg] tracking-widest shadow-lg">
                              OUT OF STOCK
                            </span>
                          </div>
                        )}
                        <div className="aspect-square rounded-lg bg-muted flex items-center justify-center mb-2 overflow-hidden">
                          {p.imageUrl && !imageErrorIds.has(p.id) ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-full h-full object-cover"
                              onError={() => handleImageError(p.id)}
                            />
                          ) : (
                            <Package className="h-12 w-12 text-muted-foreground" />
                          )}
                        </div>
                        <p className="font-medium text-sm line-clamp-2 mb-1">{p.name}</p>
                        <p className="text-sm font-semibold text-accent">{formatBirr(price)}</p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {products.map((p) => {
                    const stock = p.stocks[branch]?.quantity ?? 0;
                    const price = (p as Product & { retailPrice?: number }).retailPrice ?? 0;
                    const outOfStock = stock < 1;
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          "flex items-center gap-4 p-3 transition-colors",
                          outOfStock ? "opacity-70 bg-destructive/5" : "hover:bg-muted/30"
                        )}
                      >
                        <div className="h-12 w-12 shrink-0 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                          {p.imageUrl && !imageErrorIds.has(p.id) ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-full w-full object-cover"
                              onError={() => handleImageError(p.id)}
                            />
                          ) : (
                            <Package className="h-6 w-6 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{p.name}</p>
                          {outOfStock ? (
                            <span className="inline-block text-[10px] font-bold tracking-widest text-destructive-foreground bg-destructive rounded px-1.5 py-0.5 mt-0.5">
                              OUT OF STOCK
                            </span>
                          ) : (
                            <p className="text-sm font-semibold text-accent">{formatBirr(price)}</p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => !outOfStock && addToBasket(p)}
                          disabled={outOfStock}
                          className="shrink-0"
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Pane: Checkout */}
          <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow flex flex-col overflow-hidden">
            <h2 className="font-semibold text-lg mb-2">Checkout</h2>
            {!isCashier && (
              <p className="text-sm text-muted-foreground mb-3">Branch: {branch}</p>
            )}
            {error && (
              <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3 mb-3">{error}</div>
            )}

            {/* Held Order Banner */}
            {hasHeldOrder && (
              <div className="rounded-lg bg-accent/20 border border-accent/40 p-3 mb-3 flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Order on hold</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={restoreHeldOrder}>
                    Restore
                  </Button>
                  <Button variant="ghost" size="sm" onClick={discardHeldOrder} className="text-destructive">
                    Discard
                  </Button>
                </div>
              </div>
            )}

            {/* Order List */}
            <div className="flex-1 min-h-0 overflow-y-auto border border-border rounded-lg">
              {basket.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground text-sm">Basket is empty</div>
              ) : (
                <div className="divide-y divide-border">
                  {basket.map((b) => (
                    <div key={b.product.id} className="flex items-center gap-3 p-3">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 text-destructive hover:text-destructive"
                        onClick={() => removeFromBasket(b.product.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{b.product.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => updateQty(b.product.id, -1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="text-sm font-medium w-8 flex justify-center items-center">
                            {editingQtyId === b.product.id ? (
                              <Input
                                type="number"
                                min={1}
                                autoFocus
                                defaultValue={b.quantity}
                                className="w-full h-7 p-0 text-center text-sm"
                                onBlur={(e) => {
                                  const val = parseInt(e.target.value, 10);
                                  if (!isNaN(val) && val > 0) {
                                    const maxQty = b.product.stocks[branch]?.quantity ?? 0;
                                    const newQty = Math.min(maxQty, Math.max(1, val));
                                    setBasket(basket.map(item => item.product.id === b.product.id ? { ...item, quantity: newQty, subtotal: newQty * item.unitPrice } : item));
                                  }
                                  setEditingQtyId(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                                }}
                              />
                            ) : (
                              <button
                                type="button"
                                className="w-full h-full hover:bg-muted rounded px-1 transition-colors"
                                onClick={() => setEditingQtyId(b.product.id)}
                                title="Click to edit quantity"
                              >
                                {b.quantity}
                              </button>
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => updateQty(b.product.id, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {editingPriceId === b.product.id ? (
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min={0}
                              step={0.01}
                              value={editingPriceValue}
                              onChange={(e) => setEditingPriceValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const v = parseFloat(editingPriceValue);
                                  if (!isNaN(v)) updateBasketPrice(b.product.id, v);
                                }
                                if (e.key === "Escape") {
                                  setEditingPriceId(null);
                                  setEditingPriceValue("");
                                }
                              }}
                              className="w-20 h-8 text-sm"
                              autoFocus
                            />
                            <Button size="sm" variant="ghost" onClick={() => updateBasketPrice(b.product.id, parseFloat(editingPriceValue) || 0)}>
                              OK
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-auto py-1 px-2 text-sm font-mono gap-1"
                            onClick={() => {
                              setEditingPriceId(b.product.id);
                              setEditingPriceValue(String(b.unitPrice));
                            }}
                            title="Edit price (Manager can approve discounts)"
                          >
                            {formatBirr(b.subtotal)}
                            <Pencil className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="border-t border-border pt-4 mt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span className="font-mono font-medium">{formatBirr(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>Discount (Br)</span>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={discountAmount || ""}
                  onChange={(e) => setDiscountAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="h-8 w-24 font-mono text-right"
                />
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>After discount</span>
                  <span className="font-mono">{formatBirr(taxable)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span>Tax ({TAX_RATE_PERCENT}%)</span>
                <span className="font-mono">{formatBirr(taxAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-lg">
                <span>Total</span>
                <span className="font-mono">{formatBirr(total)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2 mt-4">
              <label className="text-sm font-medium">Payment Method</label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as typeof PAYMENT_METHODS[number])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((pm) => (
                    <SelectItem key={pm} value={pm}>{pm}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 mt-4">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 border-destructive text-destructive hover:bg-destructive/10"
                  onClick={clearBasket}
                  disabled={basket.length === 0}
                >
                  Cancel Order
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={holdOrder}
                  disabled={basket.length === 0}
                >
                  Hold Order
                </Button>
              </div>
              <Button
                variant="accent"
                className="w-full py-6 text-lg font-semibold"
                onClick={handlePayClick}
                disabled={basket.length === 0 || isSubmitting}
              >
                {isSubmitting ? "Processing..." : `Pay (${formatBirr(total)})`}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Manager Auth for Price Override (discounts) */}
      <ManagerAuthDialog
        open={managerAuthOpen}
        onOpenChange={setManagerAuthOpen}
        onConfirm={handleManagerAuthConfirm}
        title="Manager Authorization Required"
        description="A price below retail requires Manager approval. Enter Manager username and PIN/Password."
        buttonText="Authorize Discount"
      />

      {/* Confirm Payment Dialog */}
      <AlertDialog open={confirmPayOpen} onOpenChange={(open) => !isSubmitting && setConfirmPayOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm payment</AlertDialogTitle>
            <AlertDialogDescription>
              Complete this sale for {formatBirr(total)} via {paymentMethod}? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
            <Button
              onClick={() => handleCompleteSale()}
              disabled={isSubmitting}
              className="bg-accent hover:bg-accent/90 gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  Processing...
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Receipt Dialog */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Sale Complete
            </DialogTitle>
          </DialogHeader>
          {successSale && (
            <>
              <div id="receipt-content" className="space-y-4 font-mono text-sm receipt-print">
                <div className="text-center mb-4">
                  <h3 className="font-bold text-lg">Sami General Trading</h3>
                  <p className="text-xs text-muted-foreground">Thank you for your purchase</p>
                </div>
                <div className="flex justify-between">
                  <span>Transaction ID</span>
                  <span>{successSale.transactionId ?? `#${successSale.id}`}</span>
                </div>
                <div className="flex justify-between">
                  <span>Date</span>
                  <span>{new Date(successSale.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Branch</span>
                  <span>{successSale.branch}</span>
                </div>
                <div className="flex justify-between">
                  <span>Payment</span>
                  <span>{successSale.paymentMethod}</span>
                </div>
                <hr />
                {successSale.SaleItems?.map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>{item.Product?.name} x{item.quantity}</span>
                    <span>{formatBirr(item.subtotal || 0)}</span>
                  </div>
                ))}
                <hr />
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{formatBirr(successSale.subtotalAmount ?? successSale.SaleItems?.reduce((s, i) => s + (i.subtotal || 0), 0) ?? 0)}</span>
                </div>
                {(successSale.discountAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Discount</span>
                    <span>-{formatBirr(successSale.discountAmount ?? 0)}</span>
                  </div>
                )}
                {(successSale.taxAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-sm">
                    <span>Tax</span>
                    <span>{formatBirr(successSale.taxAmount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base">
                  <span>Total</span>
                  <span>{formatBirr(successSale.totalAmount)}</span>
                </div>
                <div className="text-center text-xs text-muted-foreground pt-4">
                  Please come again
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" className="print:hidden" onClick={() => {
                  let txt = `*${successSale.branch} Branch Receipt*\n`;
                  txt += `ID: #${successSale.id}\n`;
                  txt += `Date: ${new Date(successSale.createdAt).toLocaleString()}\n\n`;
                  (successSale.SaleItems ?? []).forEach(item => {
                    txt += `${item.Product?.name} x${item.quantity} - ${formatBirr(item.subtotal ?? item.unitPrice * item.quantity)}\n`;
                  });
                  const sub = successSale.subtotalAmount ?? (successSale.SaleItems ?? []).reduce((s, i) => s + (i.subtotal ?? 0), 0);
                  txt += `\nSubtotal: ${formatBirr(sub)}\n`;
                  if ((successSale.discountAmount ?? 0) > 0) txt += `Discount: -${formatBirr(successSale.discountAmount ?? 0)}\n`;
                  if ((successSale.taxAmount ?? 0) > 0) txt += `Tax: ${formatBirr(successSale.taxAmount ?? 0)}\n`;
                  txt += `*Total: ${formatBirr(successSale.totalAmount)}*\n`;
                  txt += `Thank you for your visit!`;
                  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
                }}>
                  <MessageCircle className="h-4 w-4 mr-2 text-green-600" /> Share
                </Button>
                <Button onClick={() => window.print()} className="print:hidden">
                  <Printer className="mr-2 h-4 w-4" /> Print Receipt
                </Button>
                <Button onClick={() => setReceiptOpen(false)}>Close</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
