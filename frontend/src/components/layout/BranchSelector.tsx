import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useBranch, type BranchFilter } from "@/contexts/BranchContext";
import { Store } from "lucide-react";

const BRANCH_OPTIONS: { value: BranchFilter; label: string }[] = [
  { value: "Global", label: "All Branches" },
  { value: "Konel", label: "Konel" },
  { value: "Sabiyan", label: "Sabiyan" },
];

export default function BranchSelector() {
  const branchCtx = useBranch();
  if (!branchCtx) return null;

  const { branch, setBranch } = branchCtx;

  return (
    <Select value={branch} onValueChange={(v) => setBranch(v as BranchFilter)}>
      <SelectTrigger className="w-[140px] h-9 gap-1.5 border-accent/40 focus:ring-accent/50">
        <Store className="h-4 w-4 text-accent shrink-0" />
        <SelectValue placeholder="Branch" />
      </SelectTrigger>
      <SelectContent>
        {BRANCH_OPTIONS.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
