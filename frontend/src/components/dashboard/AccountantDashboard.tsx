import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { api } from "@/services/api";
import { formatBirr } from "@/lib/utils";
import { WelcomeCard } from "./WelcomeCard";
import { QuickLinksGrid, type QuickLink } from "./QuickLinksGrid";
import { getToday, getFirstDayOfMonth } from "./dateUtils";
import { Receipt, BarChart3, DollarSign, Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const ACCOUNTANT_LINKS: QuickLink[] = [
  { label: "Expenses", path: "/expenses", icon: Receipt },
  { label: "Reports", path: "/reports", icon: BarChart3 },
  { label: "Sales Reports", path: "/sales-reports", icon: DollarSign },
];

export function AccountantDashboard() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const [inventoryValuation, setInventoryValuation] = useState<{
    totalValue: number;
    byBranch: { Konel: number; Sabiyan: number };
  } | null>(null);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState<string | null>(null);
  const [expenseSummary, setExpenseSummary] = useState<{ totalAmount: number } | null>(null);
  const [expenseLoading, setExpenseLoading] = useState(true);
  const [expenseError, setExpenseError] = useState<string | null>(null);
  const [profitLoss, setProfitLoss] = useState<{ netProfit: number } | null>(null);
  const [profitLossLoading, setProfitLossLoading] = useState(true);
  const [profitLossError, setProfitLossError] = useState<string | null>(null);

  const fetchInventory = useCallback(() => {
    setInventoryLoading(true);
    setInventoryError(null);
    api.reports
      .getInventoryValuation({ branch: branchCtx?.branchParam ?? undefined })
      .then(setInventoryValuation)
      .catch(() => setInventoryError("Unable to load inventory valuation."))
      .finally(() => setInventoryLoading(false));
  }, [branchCtx?.branchParam]);

  const fetchExpenseSummary = useCallback(() => {
    setExpenseLoading(true);
    setExpenseError(null);
    const from = getFirstDayOfMonth();
    const to = getToday();
    api.expenses
      .getSummary({ from, to, branch: branchCtx?.branchParam ?? undefined })
      .then((s) => setExpenseSummary({ totalAmount: s.totalAmount }))
      .catch(() => setExpenseError("Unable to load expense summary."))
      .finally(() => setExpenseLoading(false));
  }, [branchCtx?.branchParam]);

  const fetchProfitLoss = useCallback(() => {
    setProfitLossLoading(true);
    setProfitLossError(null);
    const from = getFirstDayOfMonth();
    const to = getToday();
    api.reports
      .getProfitLoss({ from, to, branch: branchCtx?.branchParam ?? undefined })
      .then((p) => setProfitLoss({ netProfit: p.netProfit }))
      .catch(() => setProfitLossError("Unable to load profit & loss."))
      .finally(() => setProfitLossLoading(false));
  }, [branchCtx?.branchParam]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    fetchExpenseSummary();
  }, [fetchExpenseSummary]);

  useEffect(() => {
    fetchProfitLoss();
  }, [fetchProfitLoss]);

  return (
    <>
      <WelcomeCard firstName={user?.firstName} subtitle="Financial overview and reports." />

      {/* Inventory Valuation */}
      <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "40ms", animationFillMode: "both" }}>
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
              <Button variant="outline" size="sm" onClick={fetchInventory}>
                Retry
              </Button>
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

      {/* This Month: Expenses & Profit-Loss */}
      <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "80ms", animationFillMode: "both" }}>
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold">This Month</h2>
          <p className="text-sm text-muted-foreground mt-1">Expenses and net profit</p>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {expenseLoading && !expenseSummary ? (
              <Skeleton className="h-20 rounded-lg" />
            ) : expenseError && !expenseSummary ? (
              <div className="rounded-lg bg-muted/50 p-4 flex flex-col items-center gap-2">
                <p className="text-sm text-muted-foreground">{expenseError}</p>
                <Button variant="outline" size="sm" onClick={fetchExpenseSummary}>
                  Retry
                </Button>
              </div>
            ) : expenseSummary !== null ? (
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Expenses</p>
                <p className="text-xl font-bold">{formatBirr(expenseSummary.totalAmount)}</p>
              </div>
            ) : null}
            {profitLossLoading && !profitLoss ? (
              <Skeleton className="h-20 rounded-lg" />
            ) : profitLossError && !profitLoss ? (
              <div className="rounded-lg bg-muted/50 p-4 flex flex-col items-center gap-2">
                <p className="text-sm text-muted-foreground">{profitLossError}</p>
                <Button variant="outline" size="sm" onClick={fetchProfitLoss}>
                  Retry
                </Button>
              </div>
            ) : profitLoss !== null ? (
              <div className="rounded-lg bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">Net Profit</p>
                <p className={`text-xl font-bold ${profitLoss.netProfit >= 0 ? "text-accent" : "text-destructive"}`}>
                  {formatBirr(profitLoss.netProfit)}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <QuickLinksGrid links={ACCOUNTANT_LINKS} />
    </>
  );
}
