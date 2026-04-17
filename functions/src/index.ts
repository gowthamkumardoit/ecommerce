import { initializeApp } from "firebase-admin/app";
initializeApp();

export { onOrderCreated } from "./email/onOrderCreated";
export { onOrderUpdated } from "./email/onOrderUpdated";
export { onNewsletterSubscribed } from "./email/onNewsletterSubscribed";
export { sendAbandonedCartEmail } from "./email/sendAbandonedCartEmail";
export { onProductStockChanged } from "./stock/onProductStockChanged";
export { subscribeStockAlert } from "./stock/subscribeStockAlert";
export { generateInvoice } from "./invoice/generateInvoice";
export { onProductIndexed } from "./search/onProductIndexed";
export { reindexProducts } from "./search/reindexProducts";
export { onOrderNotify } from "./notifications/onOrderNotify";
