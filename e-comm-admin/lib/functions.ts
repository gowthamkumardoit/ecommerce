import { getFunctions, httpsCallable } from "firebase/functions";
import app from "./firebase";

const functions = getFunctions(app, "us-central1");

export async function callGenerateInvoice(orderId: string) {
  const fn = httpsCallable<{ orderId: string }, { pdfBase64: string; filename: string }>(
    functions,
    "generateInvoice"
  );
  return (await fn({ orderId })).data;
}

export async function callSendAbandonedCartEmail(cartUserId: string) {
  const fn = httpsCallable<{ cartUserId: string }, { sent: boolean; error?: string }>(
    functions,
    "sendAbandonedCartEmail"
  );
  return (await fn({ cartUserId })).data;
}

export async function callReindexProducts() {
  const fn = httpsCallable<Record<string, never>, { indexed: number; index: string }>(
    functions,
    "reindexProducts"
  );
  return (await fn({})).data;
}
