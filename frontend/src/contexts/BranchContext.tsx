import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";

export type BranchFilter = "Global" | "Konel" | "Sabiyan";

const BRANCH_LOCKED_ROLES = ["Cashier", "Inventory Staff"];

interface BranchContextValue {
  branch: BranchFilter;
  setBranch: (b: BranchFilter) => void;
  branchParam: string | null; // null = all branches, "Konel" | "Sabiyan" for API filter
  isBranchLocked: boolean;
}

const BranchContext = createContext<BranchContextValue | null>(null);

export function BranchProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [branch, setBranchState] = useState<BranchFilter>("Global");

  const isBranchLocked = Boolean(user && BRANCH_LOCKED_ROLES.includes(user.role));
  const lockedBranch = (user?.branch as BranchFilter) || "Konel";

  useEffect(() => {
    if (isBranchLocked) {
      setBranchState(lockedBranch);
    }
  }, [isBranchLocked, lockedBranch]);

  const setBranch = useCallback((b: BranchFilter) => {
    if (!isBranchLocked) {
      setBranchState(b);
    }
  }, [isBranchLocked]);

  const effectiveBranch = isBranchLocked ? lockedBranch : branch;
  const branchParam = effectiveBranch === "Global" ? null : effectiveBranch;

  return (
    <BranchContext.Provider value={{ branch: effectiveBranch, setBranch, branchParam, isBranchLocked }}>
      {children}
    </BranchContext.Provider>
  );
}

export function useBranch(): BranchContextValue | null {
  return useContext(BranchContext);
}
