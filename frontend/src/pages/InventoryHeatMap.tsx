import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { api, type LowStockItem } from "@/services/api";
import { useBranch } from "@/contexts/BranchContext";
import { AlertTriangle, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatBirr } from "@/lib/utils";

export default function InventoryHeatMap() {
  const branchCtx = useBranch();
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const data = await api.inventory.getLowStock({ branch: branchCtx?.branchParam ?? undefined });
        setLowStock(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [branchCtx?.branchParam]);

  return (
    <DashboardLayout title="Low-Stock Alerts">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <p className="text-muted-foreground">
            Products below their reorder threshold at each branch. Set thresholds in Inventory to enable alerts.
          </p>
          {lowStock.length > 0 && (
            <Link to="/purchase-orders">
              <Button variant="accent">
                <Package className="h-4 w-4" />
                Create Purchase Order
              </Button>
            </Link>
          )}
        </div>

        {loading ? (
          <div className="rounded-xl bg-card border border-border p-8 text-center text-muted-foreground">
            Loading...
          </div>
        ) : lowStock.length === 0 ? (
          <div className="rounded-xl bg-card border border-border p-12 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">No low-stock alerts. All products are above threshold.</p>
          </div>
        ) : (
          <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
            <div className="p-4 border-b border-border">
              <h2 className="font-semibold">Heat Map — Products Needing Reorder</h2>
              <p className="text-sm text-muted-foreground">Red = below threshold</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="px-5 py-3 text-left font-medium">Product</th>
                    <th className="px-5 py-3 text-left font-medium">Category</th>
                    <th className="px-5 py-3 text-left font-medium">Branch</th>
                    <th className="px-5 py-3 text-right font-medium">Current</th>
                    <th className="px-5 py-3 text-right font-medium">Threshold</th>
                    <th className="px-5 py-3 text-right font-medium">Suggested Qty</th>
                    <th className="px-5 py-3 text-right font-medium">Est. Cost</th>
                    <th className="px-5 py-3 text-left font-medium">Supplier</th>
                    <th className="px-5 py-3 text-left font-medium">Order By</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map((item) => (
                    <tr
                      key={`${item.productId}-${item.branch}`}
                      className={cn(
                        "border-b border-border/50 last:border-0",
                        "bg-destructive/5"
                      )}
                    >
                      <td className="px-5 py-3 font-medium">{item.productName}</td>
                      <td className="px-5 py-3 text-muted-foreground">{item.category || "—"}</td>
                      <td className="px-5 py-3">{item.branch}</td>
                      <td className="px-5 py-3 text-right font-medium text-destructive">
                        {item.quantity}
                      </td>
                      <td className="px-5 py-3 text-right text-muted-foreground">
                        {item.lowThreshold}
                      </td>
                      <td className="px-5 py-3 text-right font-medium">
                        {item.suggestedQuantity ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {item.estimatedCost != null ? formatBirr(item.estimatedCost) : "—"}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {item.supplierName || "—"}
                      </td>
                      <td className="px-5 py-3 text-muted-foreground">
                        {item.suggestedOrderByDate || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
