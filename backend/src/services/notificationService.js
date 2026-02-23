/**
 * Notification service - creates stock alerts for Manager and Inventory Staff
 * Role IDs: System Admin=1, Manager=2, Cashier=3, Inventory Staff=4, Accountant=5
 */

import Notification from "../models/Notification.js";

const MANAGER_ROLE_ID = 2;
const INVENTORY_STAFF_ROLE_ID = 4;
const ROLES_TO_NOTIFY = [MANAGER_ROLE_ID, INVENTORY_STAFF_ROLE_ID];

/**
 * Create a notification for the specified role
 * @param {string} type - 'low_stock' | 'out_of_stock'
 * @param {string} message - Human-readable message
 * @param {string} branch - 'Konel' | 'Sabiyan'
 * @param {number} roleId - Role to notify (e.g. Manager=2, Inventory Staff=4)
 * @param {number} [productId] - Optional product ID
 */
export async function createNotification(type, message, branch, roleId, productId = null) {
  await Notification.create({ type, message, branch, roleId, productId });
}

/**
 * Create notifications for all inventory-relevant roles (Manager, Inventory Staff)
 */
export async function createStockAlert(type, message, branch, productId = null) {
  const notifications = ROLES_TO_NOTIFY.map((roleId) => ({
    type,
    message,
    branch,
    roleId,
    productId,
  }));
  await Notification.bulkCreate(notifications);
}

/**
 * Create return request notification for Manager
 * @param {string} message - Human-readable message
 * @param {string} branch - 'Konel' | 'Sabiyan'
 * @param {number} saleId - Sale ID
 */
export async function createReturnRequestNotification(message, branch, saleId) {
  await Notification.create({
    type: "return_request",
    message,
    branch,
    roleId: MANAGER_ROLE_ID,
    saleId,
  });
}
