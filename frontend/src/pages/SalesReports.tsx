import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, type Sale, type SalesSummary } from "@/services/api";
import { useBranch } from "@/contexts/BranchContext";
import { DollarSign, Receipt, RotateCcw, ReceiptText, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { formatBirr } from "@/lib/utils";
import { ReturnDialog } from "@/components/sales/ReturnDialog";
import { DateRangePresets } from "@/components/dashboard/DateRangePresets";

export default function SalesReports() {
  const branchCtx = useBranch();
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [returnDialogSaleId, setReturnDialogSaleId] = useState<number | null>(null);

  const fetchSummary = async () => {
    try {
      const data = await api.sales.getSummary({ from, to, branch: branchCtx?.branchParam ?? undefined });
      setSummary(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSales = async () => {
    try {
      const data = await api.sales.list({ from, to, branch: branchCtx?.branchParam ?? undefined });
      setSales(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchSummary();
    fetchSales();
  }, [from, to, branchCtx?.branchParam]);

  const handleReturnSuccess = () => {
    toast.success("Return processed. Stock restored.");
    fetchSummary();
    fetchSales();
    window.dispatchEvent(new CustomEvent("return:processed"));
  };

  return (
    <DashboardLayout title="Sales Reports">
      <div className="space-y-6">
        {/* Date Range */}
        <div className="flex flex-wrap gap-4 items-center">
          <DateRangePresets onPresetSelect={(f, t) => { setFrom(f); setTo(t); }} />
          <div className="flex items-center gap-2">
            <label className="text-sm">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
        </div>

        {/* Summary Cards */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <DollarSign className="h-8 w-8 text-primary" />
                <span className="text-sm text-muted-foreground">Total Revenue</span>
              </div>
              <p className="text-2xl font-bold">{formatBirr(summary.totalRevenue)}</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <Receipt className="h-8 w-8 text-primary" />
                <span className="text-sm text-muted-foreground">Transactions</span>
              </div>
              <p className="text-2xl font-bold">{summary.transactionCount}</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <p className="text-sm text-muted-foreground mb-2">Konel Branch</p>
              <p className="text-xl font-semibold">{formatBirr(summary.byBranch.Konel)}</p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <p className="text-sm text-muted-foreground mb-2">Sabiyan Branch</p>
              <p className="text-xl font-semibold">{formatBirr(summary.byBranch.Sabiyan)}</p>
            </div>
          </div>
        )}

        {/* Recent Transactions */}
        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold">Recent Transactions</h2>
            <p className="text-sm text-muted-foreground">
              Initiate return — Managers and Accountants can process partial or full returns for completed sales. Select items and quantities to return; stock will be restored automatically.
            </p>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-24"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono">#{s.id}</TableCell>
                    <TableCell>{new Date(s.createdAt).toLocaleString()}</TableCell>
                    <TableCell>{s.branch}</TableCell>
                    <TableCell>{s.paymentMethod}</TableCell>
                    <TableCell className="text-right font-mono">{formatBirr(s.totalAmount)}</TableCell>
                    <TableCell>
                      <span className={s.status === "returned" ? "text-muted-foreground" : s.status === "partially_returned" || s.returnRequestStatus === "pending" ? "text-amber-600 dark:text-amber-400" : "text-success"}>
                        {s.status === "returned" ? s.status : s.status === "partially_returned" ? "Partially returned" : s.returnRequestStatus === "pending" ? "return requested" : s.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      {(s.status === "completed" || s.status === "partially_returned") && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setReturnDialogSaleId(s.id)}
                          className="text-destructive hover:text-destructive"
                          title="Initiate return (partial or full)"
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {sales.length === 0 && (
            <div className="p-12 text-center">
              <ReceiptText className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground mb-2">No transactions in this period.</p>
              <p className="text-sm text-muted-foreground mb-4">
                Sales are recorded at the POS. Try a different date range or record a new sale.
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/transactions">
                    Go to Transactions
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/recent-sales">View Recent Sales</Link>
                </Button>
              </div>
            </div>
          )}
        </div>

        <ReturnDialog
          open={returnDialogSaleId !== null}
          onOpenChange={(open) => !open && setReturnDialogSaleId(null)}
          saleId={returnDialogSaleId}
          onSuccess={handleReturnSuccess}
        />
      </div>
    </DashboardLayout>
  );
}
