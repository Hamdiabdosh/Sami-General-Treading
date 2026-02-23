import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { api, type LowStockItem } from "@/services/api";
import { formatBirr } from "@/lib/utils";
import { WelcomeCard } from "./WelcomeCard";
import { QuickLinksGrid, type QuickLink } from "./QuickLinksGrid";
import { getToday, getYesterday } from "./dateUtils";
import { AlertTriangle, Wallet, ArrowLeftRight, Package, Receipt, BarChart3, DollarSign, History, ClipboardList, Truck, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const MANAGER_LINKS: QuickLink[] = [
  { label: "Transactions", path: "/transactions", icon: ArrowLeftRight },
  { label: "Inventory", path: "/inventory", icon: Package },
  { label: "Stock Alerts", path: "/inventory/alerts", icon: AlertTriangle },
  { label: "Purchase Orders", path: "/purchase-orders", icon: ClipboardList },
  { label: "Recent Sales", path: "/recent-sales", icon: History },
  { label: "Sales Reports", path: "/sales-reports", icon: DollarSign },
  { label: "Expenses", path: "/expenses", icon: Receipt },
  { label: "Reports", path: "/reports", icon: BarChart3 },
  { label: "Suppliers", path: "/suppliers", icon: Truck },
];

function TrendBadge({ today, yesterday }: { today: number; yesterday: number }) {
  if (yesterday === 0 && today === 0) return null;
  if (yesterday === 0) {
    return <span className="inline-flex items-center gap-0.5 text-xs font-medium text-success"><TrendingUp className="h-3 w-3" />New</span>;
  }
  const pct = ((today - yesterday) / yesterday) * 100;
  if (Math.abs(pct) < 0.1) {
    return <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"><Minus className="h-3 w-3" />0%</span>;
  }
  const up = pct > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${up ? "text-success" : "text-destructive"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? "+" : ""}{pct.toFixed(1)}% vs yesterday
    </span>
  );
}

export function ManagerDashboard() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [lowStockLoading, setLowStockLoading] = useState(true);
  const [lowStockError, setLowStockError] = useState<string | null>(null);
  const [inventoryValuation, setInventoryValuation] = useState<{
    totalValue: number;
    byBranch: { Konel: number; Sabiyan: number };
  } | null>(null);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [salesSummary, setSalesSummary] = useState<{
    totalRevenue: number;
    transactionCount: number;
  } | null>(null);
  const [yesterdaySummary, setYesterdaySummary] = useState<{
    totalRevenue: number;
    transactionCount: number;
  } | null>(null);
  const [salesLoading, setSalesLoading] = useState(true);
  const [salesError, setSalesError] = useState<string | null>(null);

  const fetchSalesSummary = useCallback(() => {
    setSalesLoading(true);
    setSalesError(null);
    const today = getToday();
    const yesterday = getYesterday();
    Promise.all([
      api.sales.getSummary({ from: today, to: today, branch: branchCtx?.branchParam ?? undefined }),
      api.sales.getSummary({ from: yesterday, to: yesterday, branch: branchCtx?.branchParam ?? undefined }),
    ])
      .then(([todayData, yestData]) => {
        setSalesSummary({ totalRevenue: todayData.totalRevenue, transactionCount: todayData.transactionCount });
        setYesterdaySummary({ totalRevenue: yestData.totalRevenue, transactionCount: yestData.transactionCount });
      })
      .catch(() => setSalesError("Unable to load today's sales."))
      .finally(() => setSalesLoading(false));
  }, [branchCtx?.branchParam]);

  const fetchInventoryValuation = useCallback(() => {
    setInventoryLoading(true);
    setInventoryError(null);
    api.reports
      .getInventoryValuation({ branch: branchCtx?.branchParam ?? undefined })
      .then(setInventoryValuation)
      .catch(() => setInventoryError("Unable to load inventory valuation."))
      .finally(() => setInventoryLoading(false));
  }, [branchCtx?.branchParam]);

  const fetchLowStock = useCallback(() => {
    setLowStockLoading(true);
    setLowStockError(null);
    api.inventory
      .getLowStock({ branch: branchCtx?.branchParam ?? undefined })
      .then(setLowStock)
      .catch(() => setLowStockError("Unable to load low-stock alerts."))
      .finally(() => setLowStockLoading(false));
  }, [branchCtx?.branchParam]);

  useEffect(() => { fetchSalesSummary(); }, [fetchSalesSummary]);
  useEffect(() => { fetchInventoryValuation(); }, [fetchInventoryValuation]);
  useEffect(() => { fetchLowStock(); }, [fetchLowStock]);

  return (
    <>
      <WelcomeCard firstName={user?.firstName} subtitle="Overview of sales, inventory, and financial metrics." />

      {/* Today's Sales */}
      <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "40ms", animationFillMode: "both" }}>
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-accent" />
            Today&apos;s Sales
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Revenue and transactions for today</p>
        </div>
        <div className="p-4">
          {salesLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="h-20 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          ) : salesError ? (
            <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
              <p className="text-sm">{salesError}</p>
              <Button variant="outline" size="sm" onClick={fetchSalesSummary}>Retry</Button>
            </div>
          ) : salesSummary !== null ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Revenue</p>
                <p className="text-xl font-bold">{formatBirr(salesSummary.totalRevenue)}</p>
                {yesterdaySummary && (
                  <div className="mt-1">
                    <TrendBadge today={salesSummary.totalRevenue} yesterday={yesterdaySummary.totalRevenue} />
                  </div>
                )}
              </div>
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Transactions</p>
                <p className="text-xl font-bold">{salesSummary.transactionCount}</p>
                {yesterdaySummary && (
                  <div className="mt-1">
                    <TrendBadge today={salesSummary.transactionCount} yesterday={yesterdaySummary.transactionCount} />
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Inventory Valuation */}
      <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "80ms", animationFillMode: "both" }}>
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold flex items-center gap-2">
            <Wallet className="h-5 w-5 text-accent" />
            Inventory Asset Value
          </h2>
          <p className="text-sm text-muted-foreground mt-1">Total stock value at cost price</p>
        </div>
        <div className="p-4">
          {inventoryLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Skeleton className="h-20 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
              <Skeleton className="h-20 rounded-lg" />
            </div>
          ) : inventoryError ? (
            <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
              <p className="text-sm">{inventoryError}</p>
              <Button variant="outline" size="sm" onClick={fetchInventoryValuation}>Retry</Button>
            </div>
          ) : inventoryValuation ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Total (Global)</p>
                <p className="text-xl font-bold">{formatBirr(inventoryValuation.totalValue)}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Konel Branch</p>
                <p className="text-xl font-bold">{formatBirr(inventoryValuation.byBranch.Konel)}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Sabiyan Branch</p>
                <p className="text-xl font-bold">{formatBirr(inventoryValuation.byBranch.Sabiyan)}</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Low-Stock Alerts */}
      <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "120ms", animationFillMode: "both" }}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="font-semibold flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Low-Stock Alerts
          </h2>
          {lowStock.length > 0 && (
            <Link to="/inventory/alerts" className="text-sm text-accent hover:underline font-medium">
              View all
            </Link>
          )}
        </div>
        <div className="p-4">
          {lowStockLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : lowStockError ? (
            <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
              <p className="text-sm">{lowStockError}</p>
              <Button variant="outline" size="sm" onClick={fetchLowStock}>Retry</Button>
            </div>
          ) : lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No low-stock alerts. All products are above threshold.</p>
          ) : (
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
          )}
        </div>
      </div>

      <QuickLinksGrid links={MANAGER_LINKS} />
    </>
  );
}
