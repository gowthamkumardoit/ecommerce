import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc, setDoc,
  query, where, orderBy, limit, serverTimestamp, type DocumentData,
} from "firebase/firestore";
import { db, auth } from "./firebase";
import type { ContentPage, ProductQuestion, Return, Integrations } from "./types";
import { writeAudit } from "./firestore";

// ============ CONTENT PAGES ============

export async function getContentPages() {
  const snap = await getDocs(query(collection(db, "content_pages"), orderBy("updatedAt", "desc")));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (ContentPage & { id: string })[];
}

export async function getContentPageBySlug(slug: string) {
  const snap = await getDocs(query(collection(db, "content_pages"), where("slug", "==", slug), limit(1)));
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as ContentPage & { id: string };
}

export async function createContentPage(data: Omit<ContentPage, "id" | "createdAt" | "updatedAt">) {
  const ref = await addDoc(collection(db, "content_pages"), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await writeAudit("content_page.create", { targetId: ref.id });
  return ref.id;
}

export async function updateContentPage(id: string, data: Partial<ContentPage>) {
  await updateDoc(doc(db, "content_pages", id), { ...data, updatedAt: serverTimestamp() });
  await writeAudit("content_page.update", { targetId: id });
}

export async function deleteContentPage(id: string) {
  await deleteDoc(doc(db, "content_pages", id));
  await writeAudit("content_page.delete", { targetId: id });
}

// ============ PRODUCT Q&A ============

export async function getAllQuestions(max = 500) {
  const q = query(collection(db, "product_questions"), orderBy("createdAt", "desc"), limit(max));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (ProductQuestion & { id: string })[];
}

export async function getQuestionsByProduct(productId: string) {
  const snap = await getDocs(
    query(collection(db, "product_questions"), where("productId", "==", productId))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (ProductQuestion & { id: string })[];
}

export async function answerQuestion(id: string, answer: string) {
  await updateDoc(doc(db, "product_questions", id), {
    answer,
    status: "answered",
    answeredBy: auth.currentUser?.email || "admin",
    answeredAt: serverTimestamp(),
  });
  await writeAudit("question.answer", { targetId: id });
}

export async function rejectQuestion(id: string) {
  await updateDoc(doc(db, "product_questions", id), { status: "rejected" });
  await writeAudit("question.reject", { targetId: id });
}

export async function deleteQuestion(id: string) {
  await deleteDoc(doc(db, "product_questions", id));
  await writeAudit("question.delete", { targetId: id });
}

// ============ RETURNS / RMA ============

export async function getAllReturns() {
  const q = query(collection(db, "returns"), orderBy("createdAt", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Return & { id: string })[];
}

export async function getReturnById(id: string) {
  const snap = await getDoc(doc(db, "returns", id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as Return & { id: string };
}

export async function updateReturn(id: string, data: Partial<Return>) {
  await updateDoc(doc(db, "returns", id), { ...data, updatedAt: serverTimestamp() } as DocumentData);
  await writeAudit("return.update", { targetId: id, metadata: { status: data.status } });
}

export async function resolveReturn(id: string, refunded: boolean, adminNote?: string) {
  await updateDoc(doc(db, "returns", id), {
    status: refunded ? "refunded" : "cancelled",
    adminNote: adminNote || null,
    resolvedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await writeAudit("return.resolve", { targetId: id, metadata: { refunded } });
}

// ============ INTEGRATIONS ============

export async function getIntegrations(): Promise<Integrations | null> {
  const snap = await getDoc(doc(db, "settings", "integrations"));
  if (!snap.exists()) return null;
  return snap.data() as Integrations;
}

export async function saveIntegrations(data: Partial<Integrations>) {
  await setDoc(doc(db, "settings", "integrations"), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  await writeAudit("integrations.save");
}
