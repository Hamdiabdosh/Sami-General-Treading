import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { api, type LowStockItem } from "@/services/api";
import { WelcomeCard } from "./WelcomeCard";
import { QuickLinksGrid, type QuickLink } from "./QuickLinksGrid";
import { AlertTriangle, Package, ClipboardList } from "lucide-react";

const INVENTORY_STAFF_LINKS: QuickLink[] = [
  { label: "Inventory", path: "/inventory", icon: Package },
  { label: "Stock Alerts", path: "/inventory/alerts", icon: AlertTriangle },
  { label: "Purchase Orders", path: "/purchase-orders", icon: ClipboardList },
];

export function InventoryStaffDashboard() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);

  useEffect(() => {
    api.inventory.getLowStock({ branch: branchCtx?.branchParam ?? undefined }).then(setLowStock).catch(() => {});
  }, [branchCtx?.branchParam]);

  return (
    <>
      <WelcomeCard firstName={user?.firstName} subtitle="Manage inventory and stock alerts for your branch." />

      {lowStock.length > 0 && (
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h2 className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Low-Stock Alerts
            </h2>
            <Link to="/inventory/alerts" className="text-sm text-accent hover:underline font-medium">
              View all
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="px-5 py-2 text-left font-medium">Product</th>
                  <th className="px-5 py-2 text-left font-medium">Branch</th>
                  <th className="px-5 py-2 text-right font-medium">Stock</th>
                  <th className="px-5 py-2 text-right font-medium">Threshold</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.slice(0, 5).map((item) => (
                  <tr key={`${item.productId}-${item.branch}`} className="border-b border-border/50 last:border-0 bg-destructive/5">
                    <td className="px-5 py-2 font-medium">{item.productName}</td>
                    <td className="px-5 py-2">{item.branch}</td>
                    <td className="px-5 py-2 text-right text-destructive font-medium">{item.quantity}</td>
                    <td className="px-5 py-2 text-right text-muted-foreground">{item.lowThreshold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <QuickLinksGrid links={INVENTORY_STAFF_LINKS} />
    </>
  );
}
