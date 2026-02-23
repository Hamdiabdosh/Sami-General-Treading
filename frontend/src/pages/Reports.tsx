import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Input } from "@/components/ui/input";
import { api, type ProfitLossReport, type InventoryTurnoverReport, type BranchComparisonReport, type ReconciliationReport } from "@/services/api";
import { useBranch } from "@/contexts/BranchContext";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart3, DollarSign, TrendingUp, LineChartIcon, GitCompare, ClipboardCheck, Printer, Download } from "lucide-react";
import { formatBirr, CURRENCY_SYMBOL } from "@/lib/utils";
import { DateRangePresets } from "@/components/dashboard/DateRangePresets";
import { Button } from "@/components/ui/button";

export default function Reports() {
  const branchCtx = useBranch();
  const [report, setReport] = useState<ProfitLossReport | null>(null);
  const [turnover, setTurnover] = useState<InventoryTurnoverReport | null>(null);
  const [branchComparison, setBranchComparison] = useState<BranchComparisonReport | null>(null);
  const [reconciliation, setReconciliation] = useState<ReconciliationReport | null>(null);
  const [reconciliationLoading, setReconciliationLoading] = useState(false);
  const [revenueTrends, setRevenueTrends] = useState<{ month: string; revenue: number }[]>([]);
  const [expenseTrends, setExpenseTrends] = useState<{ month: string; totalAmount: number }[]>([]);
  const [inventoryTrends, setInventoryTrends] = useState<{ month: string; totalValue: number }[]>([]);
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [branchLoading, setBranchLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.reports.getProfitLoss({ from, to, branch: branchCtx?.branchParam ?? undefined }),
      api.reports.getInventoryTurnover({ from, to, branch: branchCtx?.branchParam ?? undefined }),
    ])
      .then(([pl, to]) => {
        setReport(pl);
        setTurnover(to);
      })
      .catch(() => {
        setReport(null);
        setTurnover(null);
      })
      .finally(() => setLoading(false));
  }, [from, to, branchCtx?.branchParam]);

  useEffect(() => {
    setTrendsLoading(true);
    Promise.all([
      api.reports.getRevenueTrends({ months: 12, branch: branchCtx?.branchParam ?? undefined }),
      api.reports.getExpenseTrends({ months: 12, branch: branchCtx?.branchParam ?? undefined }),
      api.reports.getInventoryValueTrends({ months: 12 }),
    ])
      .then(([rev, exp, inv]) => {
        setRevenueTrends(rev.map((r) => ({ month: r.month, revenue: r.revenue })));
        setExpenseTrends(exp.map((e) => ({ month: e.month, totalAmount: e.totalAmount })));
        setInventoryTrends(inv.map((i) => ({ month: i.month, totalValue: i.totalValue })));
      })
      .catch(() => {
        setRevenueTrends([]);
        setExpenseTrends([]);
        setInventoryTrends([]);
      })
      .finally(() => setTrendsLoading(false));
  }, [branchCtx?.branchParam]);

  useEffect(() => {
    setBranchLoading(true);
    api.reports
      .getBranchComparison({ from, to })
      .then(setBranchComparison)
      .catch(() => setBranchComparison(null))
      .finally(() => setBranchLoading(false));
  }, [from, to]);

  useEffect(() => {
    setReconciliationLoading(true);
    api.reports
      .getReconciliation({ from, to, branch: branchCtx?.branchParam ?? undefined })
      .then(setReconciliation)
      .catch(() => setReconciliation(null))
      .finally(() => setReconciliationLoading(false));
  }, [from, to, branchCtx?.branchParam]);

  const chartData = report
    ? [
      { name: "Revenue", value: report.totalRevenue, fill: "hsl(var(--primary))" },
      { name: "COGS", value: report.totalCostOfGoodsSold, fill: "hsl(var(--destructive))" },
      { name: "Operating Expenses", value: report.totalOperatingExpenses, fill: "hsl(var(--muted-foreground))" },
      { name: "Net Profit", value: Math.max(0, report.netProfit), fill: "hsl(142, 76%, 36%)" },
    ]
    : [];

  const handleExportReconciliationCSV = () => {
    if (!reconciliation) return;
    const computed = reconciliation.salesTotal - reconciliation.cogs - reconciliation.expenses;
    const diff = Math.abs(computed - reconciliation.netProfit);
    const isBalanced = diff < 0.01;

    const rows = [
      ["Metric", "Value"],
      ["Sales Total (Revenue)", reconciliation.salesTotal],
      ["Cost of Goods Sold", reconciliation.cogs],
      ["Operating Expenses", reconciliation.expenses],
      ["Gross Profit", reconciliation.grossProfit],
      ["Net Profit", reconciliation.netProfit],
      ["Transaction Count", reconciliation.transactionCount],
      ["Inventory Value (Current)", reconciliation.inventoryValue],
      ["Inventory - Konel", reconciliation.inventoryByBranch.Konel],
      ["Inventory - Sabiyan", reconciliation.inventoryByBranch.Sabiyan],
      ["Balance Check", isBalanced ? "Balanced" : `Imbalance: ${diff}`]
    ];

    const csvContent = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reconciliation_${from}_to_${to}.csv`;
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <DashboardLayout title="Financial Reports">
      <div className="space-y-6" id="report-print-content">
        <div className="flex flex-wrap gap-4 items-center print:flex print:flex-wrap">
          <span className="print:hidden">
            <DateRangePresets onPresetSelect={(f, t) => { setFrom(f); setTo(t); }} />
          </span>
          <div className="flex gap-2 items-center">
            <label className="text-sm">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          </div>
          <div className="flex gap-2 items-center">
            <label className="text-sm">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="print:hidden"
          >
            <Printer className="h-4 w-4 mr-2" />
            Print Report
          </Button>
        </div>

        <Tabs defaultValue="pl" className="space-y-4">
          <TabsList className="print:hidden">
            <TabsTrigger value="pl">Profit & Loss</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="branch">Branch Comparison</TabsTrigger>
            <TabsTrigger value="reconciliation">Reconciliation</TabsTrigger>
          </TabsList>

          <TabsContent value="pl" className="space-y-6">
            {loading ? (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                Loading report...
              </div>
            ) : report ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <div className="flex items-center gap-3 mb-2">
                      <DollarSign className="h-8 w-8 text-primary" />
                      <span className="text-sm text-muted-foreground">Total Revenue</span>
                    </div>
                    <p className="text-2xl font-bold">{formatBirr(report.totalRevenue)}</p>
                  </div>
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <span className="text-sm text-muted-foreground">Cost of Goods Sold</span>
                    <p className="text-xl font-semibold text-destructive">
                      {formatBirr(report.totalCostOfGoodsSold)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <span className="text-sm text-muted-foreground">Operating Expenses</span>
                    <p className="text-xl font-semibold">{formatBirr(report.totalOperatingExpenses)}</p>
                  </div>
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <span className="text-sm text-muted-foreground">Gross Profit</span>
                    <p className="text-xl font-semibold">{formatBirr(report.grossProfit)}</p>
                    {report.totalRevenue > 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        Gross Margin: {((report.grossProfit / report.totalRevenue) * 100).toFixed(1)}%
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <div className="flex items-center gap-3 mb-2">
                      <TrendingUp className="h-8 w-8 text-success" />
                      <span className="text-sm text-muted-foreground">Net Profit</span>
                    </div>
                    <p
                      className={`text-2xl font-bold ${report.netProfit >= 0 ? "text-success" : "text-destructive"
                        }`}
                    >
                      {formatBirr(report.netProfit)}
                    </p>
                    {report.totalRevenue > 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        Net Margin: {((report.netProfit / report.totalRevenue) * 100).toFixed(1)}%
                      </p>
                    )}
                  </div>
                </div>

                {turnover && (
                  <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
                    <h3 className="font-semibold mb-3">Inventory Turnover</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">COGS</p>
                        <p className="font-semibold">{formatBirr(turnover.cogs)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Avg Inventory</p>
                        <p className="font-semibold">{formatBirr(turnover.averageInventoryValue)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Turnover Ratio</p>
                        <p className="font-semibold">{turnover.turnoverRatio.toFixed(2)}x</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Days of Inventory</p>
                        <p className="font-semibold">
                          {turnover.daysOfInventory != null
                            ? `${turnover.daysOfInventory.toFixed(1)} days`
                            : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Period</p>
                        <p className="font-semibold">{from} to {to}</p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-card border border-border p-6 stat-card-shadow">
                  <h2 className="font-semibold mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Revenue vs. Expense
                  </h2>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="name" className="text-xs" />
                        <YAxis
                          className="text-xs"
                          tickFormatter={(v) => `${CURRENCY_SYMBOL} ${Number(v).toLocaleString()}`}
                        />
                        <Tooltip formatter={(v: number) => [formatBirr(v), ""]} />
                        <Legend />
                        <Bar dataKey="value" name={`Amount (${CURRENCY_SYMBOL})`} radius={[4, 4, 0, 0]}>
                          {chartData.map((entry, i) => (
                            <Cell key={i} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-xl bg-card border border-border p-12 stat-card-shadow animate-slide-up text-center">
                <div className="max-w-md mx-auto">
                  <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                    <BarChart3 className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h2 className="text-lg font-semibold mb-2">Profit & Loss Report</h2>
                  <p className="text-muted-foreground text-sm">
                    Financial data will appear here once sales and expenses are recorded. Select a date range to view the report.
                  </p>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="trends" className="space-y-6">
            {trendsLoading ? (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                Loading trends...
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-card border border-border p-6 stat-card-shadow">
                  <h2 className="font-semibold mb-4 flex items-center gap-2">
                    <LineChartIcon className="h-5 w-5" />
                    Revenue Trend (Last 12 Months)
                  </h2>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={revenueTrends} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="month" className="text-xs" />
                        <YAxis
                          className="text-xs"
                          tickFormatter={(v) => `${CURRENCY_SYMBOL} ${Number(v).toLocaleString()}`}
                        />
                        <Tooltip formatter={(v: number) => [formatBirr(v), "Revenue"]} />
                        <Legend />
                        <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} name="Revenue" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-card border border-border p-6 stat-card-shadow">
                  <h2 className="font-semibold mb-4 flex items-center gap-2">
                    <LineChartIcon className="h-5 w-5" />
                    Expenses Trend (Last 12 Months)
                  </h2>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={expenseTrends} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="month" className="text-xs" />
                        <YAxis
                          className="text-xs"
                          tickFormatter={(v) => `${CURRENCY_SYMBOL} ${Number(v).toLocaleString()}`}
                        />
                        <Tooltip formatter={(v: number) => [formatBirr(v), "Expenses"]} />
                        <Legend />
                        <Line type="monotone" dataKey="totalAmount" stroke="hsl(var(--destructive))" strokeWidth={2} name="Expenses" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-card border border-border p-6 stat-card-shadow">
                  <h2 className="font-semibold mb-4 flex items-center gap-2">
                    <LineChartIcon className="h-5 w-5" />
                    Inventory Value Trend (Last 12 Months)
                  </h2>
                  {inventoryTrends.length > 0 ? (
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={inventoryTrends} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                          <XAxis dataKey="month" className="text-xs" />
                          <YAxis
                            className="text-xs"
                            tickFormatter={(v) => `${CURRENCY_SYMBOL} ${Number(v).toLocaleString()}`}
                          />
                          <Tooltip formatter={(v: number) => [formatBirr(v), "Inventory Value"]} />
                          <Legend />
                          <Line type="monotone" dataKey="totalValue" stroke="hsl(217, 91%, 60%)" strokeWidth={2} name="Inventory Value" />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="text-muted-foreground py-8 text-center">
                      No inventory snapshot data yet. Snapshots are recorded daily at 23:55. Data will appear after the first snapshot.
                    </p>
                  )}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="branch" className="space-y-6">
            {branchLoading ? (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                Loading branch comparison...
              </div>
            ) : branchComparison ? (
              <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
                <div className="p-4 border-b border-border">
                  <h2 className="font-semibold flex items-center gap-2">
                    <GitCompare className="h-5 w-5" />
                    Konel vs Sabiyan
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {branchComparison.period.from} to {branchComparison.period.to}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground px-4 py-2">
                  Total Revenue: {formatBirr(branchComparison.summary.totalRevenue)} | Total Net Profit: {formatBirr(branchComparison.summary.totalNetProfit)}
                </p>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metric</TableHead>
                        <TableHead className="text-right">Konel</TableHead>
                        <TableHead className="text-right">Sabiyan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Revenue</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Konel.revenue)}</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Sabiyan.revenue)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>COGS</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Konel.cogs)}</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Sabiyan.cogs)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Gross Profit</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Konel.grossProfit)}</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Sabiyan.grossProfit)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Gross Margin %</TableCell>
                        <TableCell className="text-right">{branchComparison.branches.Konel.grossMarginPercent.toFixed(1)}%</TableCell>
                        <TableCell className="text-right">{branchComparison.branches.Sabiyan.grossMarginPercent.toFixed(1)}%</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Expenses</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Konel.expenses)}</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Sabiyan.expenses)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Net Profit</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Konel.netProfit)}</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(branchComparison.branches.Sabiyan.netProfit)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Transactions</TableCell>
                        <TableCell className="text-right">{branchComparison.branches.Konel.transactionCount}</TableCell>
                        <TableCell className="text-right">{branchComparison.branches.Sabiyan.transactionCount}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Inventory Value</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Konel.inventoryValue)}</TableCell>
                        <TableCell className="text-right">{formatBirr(branchComparison.branches.Sabiyan.inventoryValue)}</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                No branch comparison data available.
              </div>
            )}
          </TabsContent>

          <TabsContent value="reconciliation" className="space-y-6">
            {reconciliationLoading ? (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                Loading reconciliation...
              </div>
            ) : reconciliation ? (
              <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
                <div className="p-4 border-b border-border flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold flex items-center gap-2">
                      <ClipboardCheck className="h-5 w-5 text-accent" />
                      Reconciliation Statement
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Match sales, expenses, and inventory for consistency. Period: {reconciliation.period.from} to {reconciliation.period.to}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleExportReconciliationCSV}>
                    <Download className="h-4 w-4 mr-2" /> Export CSV
                  </Button>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Metric</TableHead>
                        <TableHead className="text-right">Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell>Sales Total (Revenue)</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(reconciliation.salesTotal)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Cost of Goods Sold</TableCell>
                        <TableCell className="text-right">{formatBirr(reconciliation.cogs)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Operating Expenses</TableCell>
                        <TableCell className="text-right">{formatBirr(reconciliation.expenses)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Gross Profit</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(reconciliation.grossProfit)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Net Profit</TableCell>
                        <TableCell className="text-right font-medium">{formatBirr(reconciliation.netProfit)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Transaction Count</TableCell>
                        <TableCell className="text-right">{reconciliation.transactionCount}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Inventory Value (Current)</TableCell>
                        <TableCell className="text-right">{formatBirr(reconciliation.inventoryValue)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Inventory – Konel</TableCell>
                        <TableCell className="text-right">{formatBirr(reconciliation.inventoryByBranch.Konel)}</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell>Inventory – Sabiyan</TableCell>
                        <TableCell className="text-right">{formatBirr(reconciliation.inventoryByBranch.Sabiyan)}</TableCell>
                      </TableRow>
                      {/* ── Balance Check Row ── */}
                      {(() => {
                        const computed = reconciliation.salesTotal - reconciliation.cogs - reconciliation.expenses;
                        const diff = Math.abs(computed - reconciliation.netProfit);
                        const isBalanced = diff < 0.01;
                        return (
                          <TableRow className={isBalanced ? "bg-success/10" : "bg-destructive/10"}>
                            <TableCell className={`font-semibold ${isBalanced ? "text-success" : "text-destructive"}`}>
                              {isBalanced ? "✓ Balance Check" : "✗ Balance Check"}
                            </TableCell>
                            <TableCell className={`text-right font-semibold text-sm ${isBalanced ? "text-success" : "text-destructive"}`}>
                              {isBalanced
                                ? "Revenue − COGS − Expenses = Net Profit ✓"
                                : `Discrepancy: ${formatBirr(diff)}`}
                            </TableCell>
                          </TableRow>
                        );
                      })()}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-card border border-border p-12 text-center text-muted-foreground">
                No reconciliation data available.
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
