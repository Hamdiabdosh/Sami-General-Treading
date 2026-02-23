import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { api, type Product } from "@/services/api";

interface ReconciliationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  branch: "Konel" | "Sabiyan";
  branchLocked?: boolean; // true for Inventory Staff
  onSuccess: () => void;
}

export function ReconciliationDialog({
  open,
  onOpenChange,
  product,
  branch,
  branchLocked = false,
  onSuccess,
}: ReconciliationDialogProps) {
  const [physicalCount, setPhysicalCount] = useState("");
  const [reason, setReason] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<"Konel" | "Sabiyan">(branch);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveBranch = branchLocked ? branch : selectedBranch;
  const currentStock = product ? (product.stocks[effectiveBranch]?.quantity ?? 0) : 0;

  useEffect(() => {
    if (open) setSelectedBranch(branch);
  }, [open, branch]);
  const physicalNum = parseInt(physicalCount, 10);
  const isValidCount = !isNaN(physicalNum) && physicalNum >= 0;
  const difference = isValidCount ? physicalNum - currentStock : 0;
  const needsChange = difference !== 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setError("");
    setIsSubmitting(true);
    try {
      if (!reason.trim()) {
        setError("Reason is required for reconciliation.");
        setIsSubmitting(false);
        return;
      }
      if (!needsChange) {
        setError("Physical count matches system. No adjustment needed.");
        setIsSubmitting(false);
        return;
      }
      await api.inventory.adjust({
        productId: product.id,
        branch: effectiveBranch,
        adjustmentType: "reconciliation",
        quantityChange: difference,
        reason: reason.trim(),
      });
      setPhysicalCount("");
      setReason("");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reconcile stock.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setPhysicalCount("");
    setReason("");
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Stock Reconciliation
            {product && ` — ${product.name}`}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg bg-destructive/10 text-destructive text-sm p-3">
              {error}
            </div>
          )}
          {!branchLocked && (
            <div className="space-y-2">
              <Label>Branch</Label>
              <Select
                value={selectedBranch}
                onValueChange={(v: "Konel" | "Sabiyan") => setSelectedBranch(v)}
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
          )}
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p className="text-muted-foreground">
              Current system stock ({effectiveBranch}): <strong>{currentStock}</strong>
            </p>
          </div>
          <div className="space-y-2">
            <Label>Physical Count</Label>
            <Input
              type="number"
              min="0"
              value={physicalCount}
              onChange={(e) => setPhysicalCount(e.target.value)}
              placeholder="Enter counted quantity"
            />
          </div>
          {isValidCount && (
            <div className="rounded-lg border border-border p-3 text-sm">
              <p>
                Difference:{" "}
                <strong className={difference > 0 ? "text-success" : "text-destructive"}>
                  {difference > 0 ? "+" : ""}{difference}
                </strong>
                {difference > 0
                  ? " (will add to stock)"
                  : " (will remove from stock)"}
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label>Reason *</Label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Physical count audit"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={isSubmitting || !needsChange || !reason.trim()}
            >
              {isSubmitting ? "Reconciling..." : "Reconcile"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
