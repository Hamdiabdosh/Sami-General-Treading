export const salesSummary = [
  { label: "Total Revenue", value: "Br 48,250", change: "+12.5%", trend: "up" as const, icon: "dollar" },
  { label: "Total Orders", value: "1,284", change: "+8.2%", trend: "up" as const, icon: "shopping-cart" },
  { label: "Inventory Items", value: "432", change: "-3.1%", trend: "down" as const, icon: "package" },
  { label: "Active Customers", value: "892", change: "+15.3%", trend: "up" as const, icon: "users" },
];

export const recentActivity = [
  { id: 1, type: "sale", description: "Order #1284 completed", customer: "John Doe", amount: "Br 245.00", time: "2 min ago", status: "completed" },
  { id: 2, type: "expense", description: "Office supplies purchased", customer: "—", amount: "Br 89.50", time: "15 min ago", status: "pending" },
  { id: 3, type: "sale", description: "Order #1283 completed", customer: "Sarah Chen", amount: "Br 1,120.00", time: "1 hr ago", status: "completed" },
  { id: 4, type: "refund", description: "Refund processed #1280", customer: "Mike Ross", amount: "Br 65.00", time: "2 hrs ago", status: "refunded" },
  { id: 5, type: "sale", description: "Order #1282 completed", customer: "Emma Wilson", amount: "Br 340.00", time: "3 hrs ago", status: "completed" },
  { id: 6, type: "inventory", description: "Stock updated - Widget A", customer: "—", amount: "—", time: "4 hrs ago", status: "updated" },
];

export const inventoryItems = [
  { id: 1, name: "Premium Widget A", sku: "WDG-001", category: "Electronics", stock: 145, price: 49.99, status: "in-stock" },
  { id: 2, name: "Deluxe Gadget B", sku: "GDG-002", category: "Electronics", stock: 8, price: 129.99, status: "low-stock" },
  { id: 3, name: "Standard Part C", sku: "PRT-003", category: "Parts", stock: 0, price: 12.50, status: "out-of-stock" },
  { id: 4, name: "Pro Tool Kit D", sku: "TLK-004", category: "Tools", stock: 67, price: 89.00, status: "in-stock" },
  { id: 5, name: "Basic Supply E", sku: "SPL-005", category: "Supplies", stock: 234, price: 5.99, status: "in-stock" },
  { id: 6, name: "Ultra Sensor F", sku: "SNS-006", category: "Electronics", stock: 3, price: 299.99, status: "low-stock" },
  { id: 7, name: "Heavy Duty Mount G", sku: "MNT-007", category: "Parts", stock: 52, price: 34.50, status: "in-stock" },
  { id: 8, name: "Compact Module H", sku: "MDL-008", category: "Electronics", stock: 0, price: 199.00, status: "out-of-stock" },
];

export const transactions = [
  { id: "TXN-001", date: "2026-02-16", customer: "John Doe", items: 3, total: "Br 245.00", payment: "Cash", status: "completed" },
  { id: "TXN-002", date: "2026-02-16", customer: "Sarah Chen", items: 5, total: "Br 1,120.00", payment: "Transfer", status: "completed" },
  { id: "TXN-003", date: "2026-02-15", customer: "Mike Ross", items: 1, total: "Br 65.00", payment: "Cash", status: "refunded" },
  { id: "TXN-004", date: "2026-02-15", customer: "Emma Wilson", items: 2, total: "Br 340.00", payment: "Transfer", status: "completed" },
  { id: "TXN-005", date: "2026-02-14", customer: "David Kim", items: 4, total: "Br 580.00", payment: "Transfer", status: "completed" },
  { id: "TXN-006", date: "2026-02-14", customer: "Lisa Park", items: 1, total: "Br 49.99", payment: "Cash", status: "pending" },
  { id: "TXN-007", date: "2026-02-13", customer: "Tom Brown", items: 6, total: "Br 720.00", payment: "Transfer", status: "completed" },
  { id: "TXN-008", date: "2026-02-13", customer: "Amy Liu", items: 2, total: "Br 259.98", payment: "Cash", status: "completed" },
];

export const expenses = [
  { id: 1, date: "2026-02-16", category: "Office Supplies", description: "Printer paper and ink", amount: 89.50, status: "pending" },
  { id: 2, date: "2026-02-15", category: "Utilities", description: "Electricity bill - February", amount: 342.00, status: "paid" },
  { id: 3, date: "2026-02-14", category: "Marketing", description: "Google Ads campaign", amount: 500.00, status: "paid" },
  { id: 4, date: "2026-02-13", category: "Rent", description: "Monthly office rent", amount: 2500.00, status: "paid" },
  { id: 5, date: "2026-02-12", category: "Salaries", description: "Staff payroll", amount: 8500.00, status: "paid" },
  { id: 6, date: "2026-02-11", category: "Maintenance", description: "AC unit repair", amount: 275.00, status: "pending" },
  { id: 7, date: "2026-02-10", category: "Software", description: "SaaS subscriptions", amount: 199.00, status: "paid" },
];

export const categories = ["All", "Electronics", "Parts", "Tools", "Supplies"];

export const expenseCategories = ["All", "Office Supplies", "Utilities", "Marketing", "Rent", "Salaries", "Maintenance", "Software"];

export const monthlyRevenue = [
  { month: "Sep", revenue: 32000, expenses: 18000 },
  { month: "Oct", revenue: 38000, expenses: 20000 },
  { month: "Nov", revenue: 35000, expenses: 19500 },
  { month: "Dec", revenue: 42000, expenses: 22000 },
  { month: "Jan", revenue: 45000, expenses: 21000 },
  { month: "Feb", revenue: 48250, expenses: 23500 },
];

export const topProducts = [
  { name: "Premium Widget A", sales: 342, revenue: "Br 17,094" },
  { name: "Deluxe Gadget B", sales: 128, revenue: "Br 16,639" },
  { name: "Pro Tool Kit D", sales: 95, revenue: "Br 8,455" },
  { name: "Ultra Sensor F", sales: 45, revenue: "Br 13,500" },
];
