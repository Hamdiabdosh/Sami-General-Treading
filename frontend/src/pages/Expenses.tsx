import { useState, useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api, type Expense, type ExpenseSummary } from "@/services/api";
import { useBranch } from "@/contexts/BranchContext";
import { Receipt, Plus, Loader2, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { formatBirr } from "@/lib/utils";
import { DateRangePresets } from "@/components/dashboard/DateRangePresets";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";

export default function Expenses() {
  const branchCtx = useBranch();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "amount" | "category">("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const PAGE_SIZE = 20;

  const [form, setForm] = useState({
    categoryId: "" as string,
    amount: "",
    date: new Date().toISOString().slice(0, 10),
    branch: (branchCtx?.branchParam as "Konel" | "Sabiyan") || "Konel",
    description: "",
  });

  const fetchData = async () => {
    try {
      const [expList, sumData] = await Promise.all([
        api.expenses.list({ from, to, branch: branchCtx?.branchParam ?? undefined }),
        api.expenses.getSummary({ from, to, branch: branchCtx?.branchParam ?? undefined }),
      ]);
      setExpenses(expList);
      setSummary(sumData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.expenses.getCategories().then((cats) => {
      setCategories(cats);
      setForm((f) => (f.categoryId ? f : { ...f, categoryId: cats[0] ? String(cats[0].id) : "" }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [from, to, branchCtx?.branchParam]);

  useEffect(() => {
    setPage(1);
  }, [from, to, categoryFilter]);

  const filteredExpenses = categoryFilter
    ? expenses.filter((e) => e.category === categoryFilter)
    : expenses;

  const sortedExpenses = [...filteredExpenses].sort((a, b) => {
    let cmp = 0;
    if (sortBy === "date") cmp = a.date.localeCompare(b.date);
    else if (sortBy === "amount") cmp = a.amount - b.amount;
    else if (sortBy === "category") cmp = (a.category || "").localeCompare(b.category || "");
    return sortDir === "asc" ? cmp : -cmp;
  });

  const totalPages = Math.max(1, Math.ceil(sortedExpenses.length / PAGE_SIZE));
  const paginatedExpenses = sortedExpenses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggleSort = (col: "date" | "amount" | "category") => {
    if (sortBy === col) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(col);
      setSortDir(col === "date" ? "desc" : "asc");
    }
    setPage(1);
  };

  const SortHeader = ({
    col,
    align = "left",
    children,
  }: {
    col: "date" | "amount" | "category";
    align?: "left" | "right";
    children: React.ReactNode;
  }) => (
    <TableHead
      className={`cursor-pointer select-none hover:bg-muted/50 ${align === "right" ? "text-right" : ""}`}
      onClick={() => toggleSort(col)}
    >
      <div className={`flex items-center gap-1 ${align === "right" ? "justify-end" : ""}`}>
        {children}
        {sortBy === col ? (
          sortDir === "asc" ? (
            <ArrowUp className="h-4 w-4" />
          ) : (
            <ArrowDown className="h-4 w-4" />
          )
        ) : (
          <ArrowUpDown className="h-4 w-4 opacity-50" />
        )}
      </div>
    </TableHead>
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const addAnother = (e.nativeEvent as unknown as { submitter?: HTMLButtonElement }).submitter?.name === "addAnother";
    setError("");
    setIsSubmitting(true);
    try {
      const amt = parseFloat(form.amount);
      if (isNaN(amt) || amt < 0) {
        setError("Enter a valid positive amount.");
        return;
      }
      await api.expenses.create({
        categoryId: form.categoryId ? parseInt(form.categoryId, 10) : undefined,
        category: !form.categoryId && categories.length === 0 ? "Misc" : undefined,
        amount: amt,
        date: form.date,
        branch: form.branch,
        description: form.description.trim() || undefined,
      });
      const firstCat = categories[0];
      setForm({
        categoryId: form.categoryId || (firstCat ? String(firstCat.id) : ""),
        amount: "",
        date: new Date().toISOString().slice(0, 10),
        branch: (branchCtx?.branchParam as "Konel" | "Sabiyan") || "Konel",
        description: "",
      });
      if (!addAnother) setOpen(false);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create expense.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Expenses">
      <div className="space-y-6">
        <div className="flex flex-wrap gap-4 items-center justify-between">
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
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="accent">
                <Plus className="h-4 w-4" />
                Add Expense
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Log Expense</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
                )}
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select
                    value={form.categoryId}
                    onValueChange={(v) => setForm((f) => ({ ...f, categoryId: v }))}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Amount (Br)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                    placeholder="0.00"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Branch</Label>
                  <Select
                    value={form.branch}
                    onValueChange={(v) => setForm((f) => ({ ...f, branch: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Konel">Konel</SelectItem>
                      <SelectItem value="Sabiyan">Sabiyan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Description (optional)</Label>
                  <Input
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="e.g. Monthly rent payment"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    name="addAnother"
                    variant="outline"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save & Add Another"
                    )}
                  </Button>
                  <Button type="submit" variant="accent" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Expense"
                    )}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <div className="flex items-center gap-3 mb-2">
                <Receipt className="h-8 w-8 text-primary" />
                <span className="text-sm text-muted-foreground">Total Expenses</span>
              </div>
              <p className="text-2xl font-bold">
                {formatBirr(summary.totalAmount)}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <p className="text-sm text-muted-foreground mb-2">Konel Branch</p>
              <p className="text-xl font-semibold">
                {formatBirr(summary.byBranch.Konel)}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <p className="text-sm text-muted-foreground mb-2">Sabiyan Branch</p>
              <p className="text-xl font-semibold">
                {formatBirr(summary.byBranch.Sabiyan)}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-border p-5 stat-card-shadow">
              <p className="text-sm text-muted-foreground mb-2">By Category</p>
              <div className="text-xs space-y-1">
                {Object.entries(summary.byCategory).map(([cat, amt]) => (
                  <div key={cat} className="flex justify-between">
                    <span>{cat}</span>
                    <span>{formatBirr(amt)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
          <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-semibold">Expense Records</h2>
              <p className="text-sm text-muted-foreground">All logged expenses in the selected period</p>
            </div>
            {!loading && expenses.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-sm text-muted-foreground">Category</label>
                <Select value={categoryFilter || "all"} onValueChange={(v) => setCategoryFilter(v === "all" ? "" : v)}>
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="All" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    {Array.from(new Set(expenses.map((e) => e.category).filter((c): c is string => Boolean(c))))
                      .sort()
                      .map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : expenses.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Receipt className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No expenses recorded yet. Add your first expense to get started.</p>
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <p>No expenses in this category for the selected period.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortHeader col="date">Date</SortHeader>
                      <SortHeader col="category">Category</SortHeader>
                      <TableHead>Branch</TableHead>
                      <SortHeader col="amount" align="right">
                        Amount
                      </SortHeader>
                      <TableHead>Description</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedExpenses.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{e.date}</TableCell>
                        <TableCell>{e.category}</TableCell>
                        <TableCell>{e.branch}</TableCell>
                        <TableCell className="text-right font-mono">
                          {formatBirr(e.amount)}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-xs truncate">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="block truncate cursor-default">
                                {e.description || "—"}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs">{e.description || "—"}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {totalPages > 1 && (
                <div className="p-4 border-t border-border flex justify-center">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page <= 1}
                        >
                          Previous
                        </Button>
                      </PaginationItem>
                      <PaginationItem>
                        <span className="px-2 text-sm text-muted-foreground">
                          Page {page} of {totalPages}
                        </span>
                      </PaginationItem>
                      <PaginationItem>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          disabled={page >= totalPages}
                        >
                          Next
                        </Button>
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
