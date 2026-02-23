import { useState, useEffect, useCallback } from "react";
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
import { api, type Sale } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useBranch } from "@/contexts/BranchContext";
import { RotateCcw, ReceiptText, ArrowRight, Download } from "lucide-react";
import { toast } from "sonner";
import { formatBirr } from "@/lib/utils";
import { ReturnDialog } from "@/components/sales/ReturnDialog";
import { DateRangePresets } from "@/components/dashboard/DateRangePresets";

function RecentSales() {
  const { user } = useAuth();
  const branchCtx = useBranch();
  const isCashier = user?.role === "Cashier";
  const canInitiateReturn = user?.role === "Manager" || user?.role === "System Admin" || user?.role === "Accountant";
  const branch = (isCashier ? (user?.branch as "Konel" | "Sabiyan") : (branchCtx?.branchParam as "Konel" | "Sabiyan")) || null;

  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState<number | null>(null);
  const [returnDialogSaleId, setReturnDialogSaleId] = useState<number | null>(null);

  const fetchSales = useCallback(() => {
    setLoading(true);
    api.sales
      .list({ from, to, limit: 50, branch: branchCtx?.branchParam ?? undefined })
      .then(setRecentSales)
      .catch(() => setRecentSales([]))
      .finally(() => setLoading(false));
  }, [from, to, branchCtx?.branchParam]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const handleRequestReturn = async (saleId: number) => {
    setRequestingId(saleId);
    try {
      await api.sales.requestReturn(saleId);
      toast.success("Return requested. Manager will be notified.");
      fetchSales();
      window.dispatchEvent(new CustomEvent("return:requested"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to request return.";
      toast.error(msg);
    } finally {
      setRequestingId(null);
    }
  };

  const handleReturnSuccess = () => {
    toast.success("Return processed. Stock restored.");
    fetchSales();
    window.dispatchEvent(new CustomEvent("return:processed"));
  };

  const filteredSales = recentSales.filter((s) => !isCashier || s.branch === branch);

  const handleExportCSV = () => {
    const headers = ["ID", "Date", "Branch", "Amount", "Payment Method", "Status"];
    const rows = filteredSales.map(s => [
      s.id,
      new Date(s.createdAt).toLocaleString(),
      s.branch,
      s.totalAmount,
      s.paymentMethod,
      s.status
    ]);
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sales_${from}_to_${to}.csv`;
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <DashboardLayout title="Recent Sales">
      <div className="space-y-6">
        <div className="flex flex-wrap gap-4 items-center">
          <DateRangePresets onPresetSelect={(f, t) => { setFrom(f); setTo(t); }} />
          <div className="flex gap-2 items-center">
            <label className="text-sm">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          </div>
          <div className="flex gap-2 items-center">
            <label className="text-sm">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
          <Button variant="outline" onClick={handleExportCSV} className="ml-auto" disabled={filteredSales.length === 0}>
            <Download className="h-4 w-4 mr-2" /> Export CSV
          </Button>
        </div>

        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold">Recent Sales</h2>
            <p className="text-sm text-muted-foreground">
              {canInitiateReturn ? "Initiate return — Select items and quantities" : "Request return — Manager will be notified to approve"}
            </p>
          </div>
          <div className="overflow-x-auto max-h-[calc(100vh-340px)] overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center text-muted-foreground">Loading...</div>
            ) : filteredSales.length === 0 ? (
              <div className="p-12 text-center">
                <ReceiptText className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                <p className="text-muted-foreground mb-2">No sales in this period.</p>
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
                    <Link to="/sales-reports">View Sales Reports</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Branch</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono">#{s.id}</TableCell>
                      <TableCell>{new Date(s.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{s.branch}</TableCell>
                      <TableCell className="text-right font-mono">{formatBirr(s.totalAmount)}</TableCell>
                      <TableCell>{s.paymentMethod}</TableCell>
                      <TableCell>
                        <span className={s.status === "returned" ? "text-muted-foreground" : s.status === "partially_returned" || s.returnRequestStatus === "pending" ? "text-amber-600 dark:text-amber-400" : "text-success"}>
                          {s.status === "returned" ? s.status : s.status === "partially_returned" ? "Partially returned" : s.returnRequestStatus === "pending" ? "return requested" : s.status}
                        </span>
                      </TableCell>
                      <TableCell>
                        {(s.status === "completed" || s.status === "partially_returned") && canInitiateReturn && (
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
                        {s.status === "completed" && !canInitiateReturn && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRequestReturn(s.id)}
                            disabled={requestingId === s.id || s.returnRequestStatus === "pending"}
                            className="text-destructive hover:text-destructive disabled:opacity-50"
                            title={s.returnRequestStatus === "pending" ? "Awaiting Manager approval" : "Request return (Manager will be notified)"}
                          >
                            <RotateCcw className={`h-4 w-4 ${requestingId === s.id ? "animate-spin" : ""}`} />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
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

export default RecentSales;
