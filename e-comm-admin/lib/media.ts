import { ref, uploadBytes, getDownloadURL, listAll, deleteObject, getMetadata } from "firebase/storage";
import { storage } from "./firebase";

export interface MediaItem {
  path: string;
  name: string;
  url: string;
  size?: number;
  contentType?: string;
  updatedAt?: string;
}

const ROOT = "media";

export async function uploadMedia(file: File): Promise<MediaItem> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${ROOT}/${Date.now()}-${safeName}`;
  const r = ref(storage, path);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  return { path, name: safeName, url, size: file.size, contentType: file.type };
}

export async function listMedia(): Promise<MediaItem[]> {
  const r = ref(storage, ROOT);
  const result = await listAll(r);
  const items = await Promise.all(
    result.items.map(async (item) => {
      const [url, meta] = await Promise.all([getDownloadURL(item), getMetadata(item)]);
      return {
        path: item.fullPath,
        name: item.name,
        url,
        size: meta.size,
        contentType: meta.contentType || undefined,
        updatedAt: meta.updated,
      } as MediaItem;
    })
  );
  return items.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

export async function deleteMedia(path: string) {
  await deleteObject(ref(storage, path));
}
