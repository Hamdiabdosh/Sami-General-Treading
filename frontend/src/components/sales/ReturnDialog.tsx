import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RotateCcw, Loader2 } from "lucide-react";
import { formatBirr } from "@/lib/utils";
import { api, type Sale } from "@/services/api";

interface ReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saleId: number | null;
  onSuccess?: () => void;
}

export function ReturnDialog({ open, onOpenChange, saleId, onSuccess }: ReturnDialogProps) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  useEffect(() => {
    if (open && saleId) {
      setLoading(true);
      setError("");
      api.sales
        .get(saleId)
        .then((s) => {
          setSale(s);
          const initial: Record<number, number> = {};
          (s.SaleItems || []).forEach((item) => {
            initial[item.id] = item.quantity;
          });
          setQuantities(initial);
        })
        .catch(() => setError("Failed to load sale."))
        .finally(() => setLoading(false));
    } else {
      setSale(null);
      setQuantities({});
    }
  }, [open, saleId]);

  const handleQuantityChange = (saleItemId: number, value: string) => {
    const n = parseInt(value, 10);
    setQuantities((prev) => ({ ...prev, [saleItemId]: isNaN(n) ? 0 : Math.max(0, n) }));
  };

  const totalRefund = sale
    ? (sale.SaleItems || []).reduce((sum, item) => {
        const qty = quantities[item.id] ?? 0;
        const unitPrice = parseFloat(String(item.unitPrice)) || 0;
        return sum + qty * unitPrice;
      }, 0)
    : 0;

  const hasSelection = sale && (sale.SaleItems || []).some((item) => (quantities[item.id] ?? 0) > 0);

  const handleSubmit = async () => {
    if (!saleId || !sale || !hasSelection) return;
    const items = (sale.SaleItems || [])
      .filter((item) => (quantities[item.id] ?? 0) > 0)
      .map((item) => ({ saleItemId: item.id, quantity: quantities[item.id] }));
    if (items.length === 0) return;

    setSubmitting(true);
    setError("");
    try {
      await api.sales.processPartialReturn(saleId, items);
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process return.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="h-5 w-5" />
            Initiate Return
          </DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading sale...
          </div>
        ) : sale ? (
          <>
            <p className="text-sm text-muted-foreground">
              Sale #{sale.id} — {sale.branch} — {formatBirr(sale.totalAmount)}
            </p>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              <p className="text-sm font-medium">Select items and quantities to return:</p>
              {(sale.SaleItems || []).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.Product?.name || `Product #${item.productId}`}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatBirr(parseFloat(String(item.unitPrice)))} × {item.quantity} = {formatBirr(parseFloat(String(item.subtotal)) || 0)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-xs text-muted-foreground">Qty:</label>
                    <Input
                      type="number"
                      min={0}
                      max={item.quantity}
                      value={quantities[item.id] ?? 0}
                      onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                      className="w-16 h-8 text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>
            {hasSelection && (
              <p className="text-sm font-semibold">
                Total refund: {formatBirr(totalRefund)}
              </p>
            )}
            {error && (
              <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleSubmit}
                disabled={!hasSelection || submitting}
                className="gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Process Return
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
