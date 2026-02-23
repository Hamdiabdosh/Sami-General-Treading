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
} from "@/components/ui/dialog";
import { api, type PurchaseOrder, type Supplier, type SuggestedOrderItem } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { formatBirr } from "@/lib/utils";
import { Plus, Package, CheckCircle } from "lucide-react";

export default function PurchaseOrders() {
  const { user } = useAuth();
  const isStaff = user?.role === "Inventory Staff";
  const staffBranch = (user?.branch as "Konel" | "Sabiyan") || "Konel";
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [suggestedOrders, setSuggestedOrders] = useState<SuggestedOrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>(isStaff ? staffBranch : "all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [createForm, setCreateForm] = useState({
    supplierId: "",
    branch: isStaff ? staffBranch : "Konel",
    items: [] as Array<{ productId: number; productName: string; quantity: number; unitCost: number }>,
    notes: "",
  });

  const fetchOrders = async () => {
    try {
      const data = await api.purchaseOrders.list({
        branch: branchFilter !== "all" ? branchFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      });
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const data = await api.suppliers.list();
      setSuppliers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchSuggestedOrders = async () => {
    try {
      const data = await api.inventory.getSuggestedOrders({
        branch: branchFilter !== "all" ? branchFilter : undefined,
      });
      setSuggestedOrders(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [branchFilter, statusFilter]);

  useEffect(() => {
    fetchSuppliers();
  }, []);

  useEffect(() => {
    if (createOpen) fetchSuggestedOrders();
  }, [createOpen]);

  const handleCreateFromSuggested = (items: SuggestedOrderItem[]) => {
    const bySupplier = new Map<number, SuggestedOrderItem[]>();
    for (const item of items) {
      if (item.supplierId) {
        const list = bySupplier.get(item.supplierId) || [];
        list.push(item);
        bySupplier.set(item.supplierId, list);
      }
    }
    const first = Array.from(bySupplier.entries())[0];
    if (first) {
      const [supplierId, list] = first;
      setCreateForm({
        supplierId: String(supplierId),
        branch: list[0].branch,
        items: list.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.suggestedQuantity || i.lowThreshold,
          unitCost: i.estimatedCost ? i.estimatedCost / (i.suggestedQuantity || 1) : 0,
        })),
        notes: "",
      });
      setCreateOpen(true);
    }
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      if (!createForm.supplierId || createForm.items.length === 0) {
        setError("Select a supplier and add at least one item.");
        setIsSubmitting(false);
        return;
      }
      await api.purchaseOrders.create({
        supplierId: parseInt(createForm.supplierId, 10),
        branch: createForm.branch,
        items: createForm.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitCost: i.unitCost || undefined,
        })),
        notes: createForm.notes.trim() || undefined,
      });
      setCreateOpen(false);
      setCreateForm({ supplierId: "", branch: isStaff ? staffBranch : "Konel", items: [], notes: "" });
      fetchOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setError("");
    setIsSubmitting(true);
    try {
      await api.purchaseOrders.receive(selectedOrder.id);
      setReceiveOpen(false);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to receive order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const addItemFromSuggested = (item: SuggestedOrderItem) => {
    if (createForm.items.some((i) => i.productId === item.productId)) return;
    setCreateForm((f) => ({
      ...f,
      items: [
        ...f.items,
        {
          productId: item.productId,
          productName: item.productName,
          quantity: item.suggestedQuantity || item.lowThreshold,
          unitCost: item.estimatedCost ? item.estimatedCost / (item.suggestedQuantity || 1) : 0,
        },
      ],
    }));
  };

  const removeItem = (productId: number) => {
    setCreateForm((f) => ({ ...f, items: f.items.filter((i) => i.productId !== productId) }));
  };

  const updateItemQty = (productId: number, quantity: number) => {
    setCreateForm((f) => ({
      ...f,
      items: f.items.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
    }));
  };

  return (
    <DashboardLayout title="Purchase Orders">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex gap-2 flex-wrap">
            {!isStaff && (
              <Select value={branchFilter} onValueChange={setBranchFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All branches</SelectItem>
                  <SelectItem value="Konel">Konel</SelectItem>
                  <SelectItem value="Sabiyan">Sabiyan</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="received">Received</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button variant="accent" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Purchase Order
          </Button>
        </div>

        {loading ? (
          <div className="rounded-xl bg-card border border-border p-8 text-center text-muted-foreground">
            Loading...
          </div>
        ) : orders.length === 0 ? (
          <div className="rounded-xl bg-card border border-border p-12 text-center">
            <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">No purchase orders yet.</p>
            <Button variant="accent" className="mt-4" onClick={() => setCreateOpen(true)}>
              Create your first PO
            </Button>
          </div>
        ) : (
          <div className="rounded-xl bg-card border border-border stat-card-shadow overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-medium">#{po.id}</TableCell>
                    <TableCell>{po.Supplier?.name}</TableCell>
                    <TableCell>{po.branch}</TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                          po.status === "received"
                            ? "bg-success/20 text-success"
                            : po.status === "cancelled"
                              ? "bg-muted text-muted-foreground"
                              : "bg-amber-500/20 text-amber-600"
                        }`}
                      >
                        {po.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(po.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      {po.status !== "received" && po.status !== "cancelled" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedOrder(po);
                            setReceiveOpen(true);
                          }}
                        >
                          <CheckCircle className="h-4 w-4" />
                          Receive
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Create PO Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Purchase Order</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreatePO} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Supplier</Label>
                  <Select
                    value={createForm.supplierId}
                    onValueChange={(v) => setCreateForm((f) => ({ ...f, supplierId: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select supplier" />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Branch</Label>
                  {isStaff ? (
                    <Input value={createForm.branch} disabled className="bg-muted" />
                  ) : (
                    <Select
                      value={createForm.branch}
                      onValueChange={(v: "Konel" | "Sabiyan") => setCreateForm((f) => ({ ...f, branch: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Konel">Konel</SelectItem>
                        <SelectItem value="Sabiyan">Sabiyan</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
              {suggestedOrders.length > 0 && (
                <div className="space-y-2">
                  <Label>Add from suggested orders</Label>
                  <div className="border rounded-lg p-2 max-h-32 overflow-y-auto space-y-1">
                    {suggestedOrders
                      .filter((s) => !createForm.items.some((i) => i.productId === s.productId))
                      .slice(0, 10)
                      .map((item) => (
                        <div
                          key={`${item.productId}-${item.branch}`}
                          className="flex justify-between items-center text-sm py-1 px-2 hover:bg-muted/50 rounded"
                        >
                          <span>
                            {item.productName} — Qty: {item.suggestedQuantity ?? item.lowThreshold}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => addItemFromSuggested(item)}
                          >
                            Add
                          </Button>
                        </div>
                      ))}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <Label>Items</Label>
                {createForm.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Add items from suggested orders or enter manually.</p>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted/30">
                          <th className="px-3 py-2 text-left">Product</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Unit Cost</th>
                          <th className="w-10" />
                        </tr>
                      </thead>
                      <tbody>
                        {createForm.items.map((i) => (
                          <tr key={i.productId} className="border-t">
                            <td className="px-3 py-2">{i.productName}</td>
                            <td className="px-3 py-2 text-right">
                              <Input
                                type="number"
                                min="1"
                                className="w-20 text-right"
                                value={i.quantity}
                                onChange={(e) => updateItemQty(i.productId, parseInt(e.target.value, 10) || 1)}
                              />
                            </td>
                            <td className="px-3 py-2 text-right">{formatBirr(i.unitCost)}</td>
                            <td>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive"
                                onClick={() => removeItem(i.productId)}
                              >
                                Remove
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={createForm.notes}
                  onChange={(e) => setCreateForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="accent" disabled={isSubmitting || createForm.items.length === 0}>
                  Create PO
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Receive Dialog */}
        <Dialog open={receiveOpen} onOpenChange={(open) => !open && setSelectedOrder(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Receive Purchase Order #{selectedOrder?.id}</DialogTitle>
            </DialogHeader>
            {selectedOrder && (
              <>
                <p className="text-sm text-muted-foreground">
                  This will add stock for all items to {selectedOrder.branch}. This action cannot be undone.
                </p>
                <form onSubmit={handleReceive} className="space-y-4">
                  {error && (
                    <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">{error}</div>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setReceiveOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="accent" disabled={isSubmitting}>
                      Confirm Receive
                    </Button>
                  </div>
                </form>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
