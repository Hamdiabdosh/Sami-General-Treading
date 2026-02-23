/**
 * Centralized API service for Sami General Trading
 * Base URL from environment variable
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3001/api";

const REFRESH_TOKEN_KEY = "refreshToken";

function getToken(): string | null {
  return localStorage.getItem("token");
}

function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

function setTokens(token: string, refreshToken?: string) {
  localStorage.setItem("token", token);
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

function clearTokens() {
  localStorage.removeItem("token");
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.dispatchEvent(new Event("auth:sessionExpired"));
}

export interface LoginResponse {
  token: string;
  refreshToken?: string;
  expiresIn?: number;
  user: {
    id: number;
    username: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    branch: string;
  };
}

export interface User {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  branch: string;
  isActive: boolean;
  createdAt: string;
}

export interface Role {
  id: number;
  name: string;
  description: string | null;
}

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  profileImageUrl?: string | null;
  role: string;
  branch: string;
}

export interface ApiError {
  error: string;
}

export interface AuditLogEntry {
  id: number;
  action: string;
  userId: number | null;
  username: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  resourceType: string | null;
  resourceId: number | null;
  details: Record<string, unknown> | null;
  success: boolean;
  createdAt: string;
}

async function doRefresh(): Promise<{ token: string; refreshToken: string; user: AuthUser }> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) throw new Error("No refresh token");
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    clearTokens();
    throw new Error((data as ApiError).error || "Session expired");
  }
  const payload = data as { token: string; refreshToken: string; user: AuthUser };
  setTokens(payload.token, payload.refreshToken);
  return payload;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  isRetry = false
): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const token = getToken();
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && !isRetry && getRefreshToken()) {
    try {
      await doRefresh();
      return request<T>(endpoint, options, true);
    } catch {
      clearTokens();
      throw new Error("Session expired. Please log in again.");
    }
  }

  if (!res.ok) {
    const errData = data as ApiError & { message?: string };
    const message = errData.error || res.statusText || "Request failed";
    const detail = errData.message ? `: ${errData.message}` : "";
    throw new Error(message + detail);
  }

  return data as T;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
}

export interface Product {
  id: number;
  sku: string | null;
  name: string;
  description: string | null;
  imageUrl?: string | null;
  categoryId: number | null;
  category: string | null;
  supplierId?: number | null;
  supplierName?: string | null;
  leadTimeDays?: number | null;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  totalStock: number;
  stocks: {
    Konel: { quantity: number; lowThreshold: number };
    Sabiyan: { quantity: number; lowThreshold: number };
  };
}

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  leadTimeDays?: number | null;
}

export interface LowStockItem {
  productId: number;
  productName: string;
  category: string | null;
  branch: string;
  quantity: number;
  lowThreshold: number;
  supplierName?: string | null;
  supplierId?: number | null;
  leadTimeDays?: number | null;
  suggestedOrderByDate?: string | null;
  suggestedQuantity?: number;
  estimatedCost?: number;
}

export interface SuggestedOrderItem extends LowStockItem {
  avgDailySales?: number;
  orderByDate?: string | null;
}

export interface PurchaseOrderItem {
  id?: number;
  productId: number;
  quantity: number;
  unitCost?: number;
  Product?: { id: number; name: string; costPrice?: number };
}

export interface PurchaseOrder {
  id: number;
  supplierId: number;
  branch: string;
  status: "draft" | "pending" | "received" | "cancelled";
  createdBy?: number | null;
  createdAt: string;
  receivedAt?: string | null;
  notes?: string | null;
  Supplier?: { id: number; name: string };
  PurchaseOrderItems?: PurchaseOrderItem[];
}

export interface RecentActivityItem {
  id: number;
  productName: string;
  branch: string;
  type: string;
  quantityChange: number;
  quantityAfter: number;
  reason: string | null;
  adjustedBy: string;
  createdAt: string;
}

export interface AuditTrailItem extends RecentActivityItem {
  role: string | null;
}

export interface InventoryOverview {
  totalCostValue: number;
  totalRetailValue: number;
  byBranch: {
    Konel: { cost: number; retail: number; items: number };
    Sabiyan: { cost: number; retail: number; items: number };
  };
}

export interface SaleItem {
  productId: number;
  quantity: number;
  unitPrice?: number;
  subtotal?: number;
}

export interface Sale {
  id: number;
  branch: string;
  paymentMethod: string;
  totalAmount: number;
  subtotalAmount?: number;
  discountAmount?: number;
  taxAmount?: number;
  status: string;
  returnRequestStatus?: "pending" | null;
  createdAt: string;
  transactionId?: string;
  receiptData?: ReceiptData;
  SaleItems?: Array<{
    id: number;
    productId: number;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    Product?: { id: number; name: string; sku?: string };
  }>;
  Cashier?: { firstName: string; lastName: string };
}

export interface ReceiptData {
  transactionId: string;
  sale: Sale;
  branch: string;
  paymentMethod: string;
  subtotalAmount?: number;
  discountAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  items: Array<{ name?: string; quantity: number; unitPrice: number; subtotal: number }>;
  cashier: string | null;
  createdAt: string;
}

export interface SalesSummary {
  totalRevenue: number;
  transactionCount: number;
  byBranch: { Konel: number; Sabiyan: number };
  byPayment: { Cash: number; "Bank Transfer": number; "Mobile Agent": number };
}

export interface Expense {
  id: number;
  category: string;
  amount: number;
  date: string;
  branch: string;
  description: string | null;
  createdAt: string;
}

export interface ExpenseSummary {
  totalAmount: number;
  byCategory: Record<string, number>;
  byBranch: { Konel: number; Sabiyan: number };
}

export interface ProfitLossReport {
  totalRevenue: number;
  totalCostOfGoodsSold: number;
  totalOperatingExpenses: number;
  netProfit: number;
  grossProfit: number;
}

export interface InventoryValuationReport {
  totalValue: number;
  byBranch: { Konel: number; Sabiyan: number };
}

export interface RevenueTrendItem {
  month: string;
  revenue: number;
  transactionCount: number;
}

export interface ExpenseTrendItem {
  month: string;
  totalAmount: number;
  byCategory: { Rent: number; Utility: number; Salary: number; Misc: number };
}

export interface InventoryValueTrendItem {
  month: string;
  totalValue: number;
  byBranch: { Konel: number; Sabiyan: number };
}

export interface InventoryTurnoverReport {
  cogs: number;
  averageInventoryValue: number;
  turnoverRatio: number;
  daysOfInventory: number | null;
  inventoryAtStart: number;
  inventoryAtEnd: number;
}

export interface Notification {
  id: number;
  type: "low_stock" | "out_of_stock" | "return_request";
  message: string;
  branch: string;
  productId?: number | null;
  saleId?: number | null;
  createdAt: string;
}

export interface ReconciliationReport {
  period: { from: string; to: string };
  salesTotal: number;
  cogs: number;
  expenses: number;
  inventoryValue: number;
  inventoryByBranch: { Konel: number; Sabiyan: number };
  grossProfit: number;
  netProfit: number;
  transactionCount: number;
}

export interface BranchComparisonReport {
  period: { from: string; to: string };
  branches: {
    Konel: {
      revenue: number;
      cogs: number;
      grossProfit: number;
      grossMarginPercent: number;
      expenses: number;
      netProfit: number;
      transactionCount: number;
      inventoryValue: number;
    };
    Sabiyan: {
      revenue: number;
      cogs: number;
      grossProfit: number;
      grossMarginPercent: number;
      expenses: number;
      netProfit: number;
      transactionCount: number;
      inventoryValue: number;
    };
  };
  summary: { totalRevenue: number; totalNetProfit: number };
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      request<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    me: () => request<AuthUser>("/auth/me"),
    updateProfile: (body: { phone?: string; profileImageUrl?: string }) =>
      request<AuthUser>("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    refresh: () => doRefresh(),
    logout: () =>
      request<{ success: boolean }>("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken: getRefreshToken() }),
      }).catch(() => ({ success: false })),
    verifyManager: (username: string, password: string) =>
      request<{ success: boolean; overrideToken: string }>("/auth/verify-manager", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
  },
  admin: {
    getUsers: () => request<User[]>("/admin/users"),
    getRoles: () => request<Role[]>("/admin/roles"),
    getAuditLogs: (params?: { action?: string; userId?: string; from?: string; to?: string; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.action) q.set("action", params.action);
      if (params?.userId) q.set("userId", params.userId);
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.limit) q.set("limit", String(params.limit));
      const query = q.toString();
      return request<AuditLogEntry[]>(query ? `/admin/audit-logs?${query}` : "/admin/audit-logs");
    },
    createUser: (body: {
      username: string;
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      roleId: number;
      branch?: string;
    }) =>
      request<User>("/admin/users", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
  products: {
    list: (params?: { search?: string; categoryId?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.search) q.set("search", params.search);
      if (params?.categoryId) q.set("categoryId", params.categoryId);
      if (params?.branch) q.set("branch", params.branch);
      return request<Product[]>(`/products?${q}`);
    },
    getCategories: () => request<Category[]>("/products/categories"),
    createCategory: (body: { name: string; description?: string }) =>
      request<Category>("/products/categories", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    create: (body: {
      name: string;
      categoryId?: number;
      supplierId?: number;
      sku?: string;
      description?: string;
      imageUrl?: string;
      costPrice?: number;
      retailPrice?: number;
      wholesalePrice?: number;
    }) =>
      request<Product>("/products", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: number, body: Partial<Product>) =>
      request<Product>(`/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
  },
  inventory: {
    receive: (body: { productId: number; branch: string; quantity: number; reason?: string }) =>
      request<{ success: boolean; quantity: number }>("/inventory/receive", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    adjust: (body: {
      productId: number;
      branch: string;
      adjustmentType: "damaged" | "expired" | "return_to_supplier" | "reconciliation";
      quantity?: number;
      quantityChange?: number;
      reason: string;
    }) =>
      request<{ success: boolean; quantity: number }>("/inventory/adjust", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    setThreshold: (productId: number, branch: string, lowThreshold: number) =>
      request(`/inventory/threshold/${productId}/${branch}`, {
        method: "PUT",
        body: JSON.stringify({ lowThreshold }),
      }),
    getLowStock: (params?: { branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<LowStockItem[]>(query ? `/inventory/low-stock?${query}` : "/inventory/low-stock");
    },
    getSuggestedOrders: (params?: { branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<SuggestedOrderItem[]>(query ? `/inventory/suggested-orders?${query}` : "/inventory/suggested-orders");
    },
    getRecentActivity: () => request<RecentActivityItem[]>("/inventory/recent-activity"),
    getAuditTrail: () => request<AuditTrailItem[]>("/inventory/audit-trail"),
    getOverview: (params?: { branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<InventoryOverview>(query ? `/inventory/overview?${query}` : "/inventory/overview");
    },
  },
  suppliers: {
    list: () => request<Supplier[]>("/suppliers"),
    create: (body: { name: string; phone?: string; email?: string; address?: string; leadTimeDays?: number }) =>
      request<Supplier>("/suppliers", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: number, body: Partial<Supplier>) =>
      request<Supplier>(`/suppliers/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request(`/suppliers/${id}`, { method: "DELETE" }),
  },
  sales: {
    create: (body: { branch: string; paymentMethod: string; items: SaleItem[]; discountAmount?: number; overrideToken?: string }) => {
      const payload: Record<string, unknown> = { branch: body.branch, paymentMethod: body.paymentMethod, items: body.items };
      if (body.discountAmount != null && body.discountAmount > 0) payload.discountAmount = body.discountAmount;
      const opts: RequestInit & { headers?: Record<string, string> } = {
        method: "POST",
        body: JSON.stringify(payload),
      };
      if (body.overrideToken) opts.headers = { "X-Manager-Override": body.overrideToken };
      return request<Sale>("/sales", opts);
    },
    list: (params?: { branch?: string | null; from?: string; to?: string; limit?: number }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.limit) q.set("limit", String(params.limit));
      return request<Sale[]>(`/sales?${q}`);
    },
    get: (id: number) => request<Sale>(`/sales/${id}`),
    requestReturn: (id: number) =>
      request<{ success: boolean; returnRequestId?: number }>(`/sales/${id}/request-return`, {
        method: "POST",
      }),
    processPartialReturn: (id: number, items: Array<{ saleItemId: number; quantity: number }>) =>
      request<{ success: boolean; totalRefunded?: number }>(`/sales/${id}/process-partial-return`, {
        method: "POST",
        body: JSON.stringify({ items }),
      }),
    approveReturn: (id: number) =>
      request<{ success: boolean }>(`/sales/${id}/approve-return`, {
        method: "POST",
      }),
    rejectReturn: (id: number) =>
      request<{ success: boolean }>(`/sales/${id}/reject-return`, {
        method: "POST",
      }),
    getSummary: (params?: { from?: string; to?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.branch) q.set("branch", params.branch);
      return request<SalesSummary>(`/sales/reports/summary?${q}`);
    },
  },
  expenses: {
    list: (params?: { branch?: string | null; from?: string; to?: string }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      return request<Expense[]>(`/expenses?${q}`);
    },
    getCategories: () => request<{ id: number; name: string; isSystem: boolean }[]>("/expenses/categories"),
    create: (body: { categoryId?: number; category?: string; amount: number; date: string; branch: string; description?: string }) =>
      request<Expense>("/expenses", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    getSummary: (params?: { from?: string; to?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.branch) q.set("branch", params.branch);
      return request<ExpenseSummary>(`/expenses/summary?${q}`);
    },
  },
  reports: {
    getProfitLoss: (params?: { from?: string; to?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<ProfitLossReport>(query ? `/reports/profit-loss?${query}` : "/reports/profit-loss");
    },
    getInventoryValuation: (params?: { branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<InventoryValuationReport>(query ? `/reports/inventory-valuation?${query}` : "/reports/inventory-valuation");
    },
    getRevenueTrends: (params?: { months?: number; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.months) q.set("months", String(params.months));
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<RevenueTrendItem[]>(query ? `/reports/trends/revenue?${query}` : "/reports/trends/revenue");
    },
    getExpenseTrends: (params?: { months?: number; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.months) q.set("months", String(params.months));
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<ExpenseTrendItem[]>(query ? `/reports/trends/expenses?${query}` : "/reports/trends/expenses");
    },
    getInventoryValueTrends: (params?: { months?: number }) => {
      const q = new URLSearchParams();
      if (params?.months) q.set("months", String(params.months));
      const query = q.toString();
      return request<InventoryValueTrendItem[]>(query ? `/reports/trends/inventory-value?${query}` : "/reports/trends/inventory-value");
    },
    getInventoryTurnover: (params?: { from?: string; to?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<InventoryTurnoverReport>(query ? `/reports/inventory-turnover?${query}` : "/reports/inventory-turnover");
    },
    getBranchComparison: (params?: { from?: string; to?: string }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      const query = q.toString();
      return request<BranchComparisonReport>(query ? `/reports/branch-comparison?${query}` : "/reports/branch-comparison");
    },
    getReconciliation: (params?: { from?: string; to?: string; branch?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.from) q.set("from", params.from);
      if (params?.to) q.set("to", params.to);
      if (params?.branch) q.set("branch", params.branch);
      const query = q.toString();
      return request<ReconciliationReport>(query ? `/reports/reconciliation?${query}` : "/reports/reconciliation");
    },
  },
  notifications: {
    list: () => request<Notification[]>("/notifications"),
    markRead: (id: number) =>
      request<{ success: boolean }>(`/notifications/${id}/read`, {
        method: "PATCH",
      }),
  },
  purchaseOrders: {
    list: (params?: { branch?: string | null; status?: string | null }) => {
      const q = new URLSearchParams();
      if (params?.branch) q.set("branch", params.branch);
      if (params?.status) q.set("status", params.status);
      const query = q.toString();
      return request<PurchaseOrder[]>(query ? `/purchase-orders?${query}` : "/purchase-orders");
    },
    get: (id: number) => request<PurchaseOrder>(`/purchase-orders/${id}`),
    create: (body: { supplierId: number; branch: string; items: Array<{ productId: number; quantity: number; unitCost?: number }>; notes?: string }) =>
      request<PurchaseOrder>("/purchase-orders", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (id: number, body: { supplierId?: number; branch?: string; items?: Array<{ productId: number; quantity: number; unitCost?: number }>; notes?: string }) =>
      request<PurchaseOrder>(`/purchase-orders/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    receive: (id: number) =>
      request<PurchaseOrder>(`/purchase-orders/${id}/receive`, { method: "POST" }),
  },
};
