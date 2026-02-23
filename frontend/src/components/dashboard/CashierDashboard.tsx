import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { api } from "@/services/api";
import { formatBirr } from "@/lib/utils";
import { WelcomeCard } from "./WelcomeCard";
import { QuickLinksGrid, type QuickLink } from "./QuickLinksGrid";
import { getToday } from "./dateUtils";
import { ArrowLeftRight, History, DollarSign, ShoppingCart } from "lucide-react";

const CASHIER_LINKS: QuickLink[] = [
  { label: "Recent Sales", path: "/recent-sales", icon: History },
];

export function CashierDashboard() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const [todaySales, setTodaySales] = useState<{ count: number; total: number } | null>(null);

  useEffect(() => {
    const today = getToday();
    api.sales
      .list({ from: today, to: today, branch: branchCtx?.branchParam ?? undefined })
      .then((sales) => {
        const total = sales.reduce((sum, s) => sum + s.totalAmount, 0);
        setTodaySales({ count: sales.length, total });
      })
      .catch(() => { });
  }, [branchCtx?.branchParam]);

  return (
    <>
      <WelcomeCard firstName={user?.firstName} subtitle="Quick access to point of sale and today's sales." />

      {/* ── Hero CTA: Start New Sale ── */}
      <Link
        to="/transactions"
        className="mt-6 flex items-center justify-between gap-4 rounded-xl border-2 border-accent bg-accent/10 p-6 transition-all hover:bg-accent/20 hover:shadow-md animate-slide-up group"
        style={{ animationDelay: "20ms", animationFillMode: "both" }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent mb-1">
            Ready to serve?
          </p>
          <h2 className="text-2xl font-bold">Start New Sale</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Open the Point of Sale terminal
          </p>
        </div>
        <div className="shrink-0 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-lg group-hover:scale-105 transition-transform">
          <ShoppingCart className="h-8 w-8" />
        </div>
      </Link>

      {/* Today's Sales */}
      {todaySales !== null && (
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden mt-6 animate-slide-up" style={{ animationDelay: "80ms", animationFillMode: "both" }}>
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-accent" />
              Today&apos;s Sales
            </h2>
            <p className="text-sm text-muted-foreground mt-1">Your branch</p>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">Transactions</p>
              <p className="text-xl font-bold">{todaySales.count}</p>
            </div>
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">Revenue</p>
              <p className="text-xl font-bold">{formatBirr(todaySales.total)}</p>
            </div>
          </div>
        </div>
      )}

      <QuickLinksGrid links={CASHIER_LINKS} />
    </>
  );
}
