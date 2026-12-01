import { apiFetch } from "./api";

export type DocumentRole = "owner" | "editor" | "viewer";

export type DocumentListItem = {
  id: string;
  title: string;
  role: DocumentRole;
  created_at: string;
  updated_at: string;
  owner: { id: string; name: string; email: string };
};

export type DocumentDetail = {
  id: string;
  title: string;
  content: unknown;
  role: DocumentRole;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

export function listDocuments() {
  return apiFetch<{ owned: DocumentListItem[]; shared: DocumentListItem[] }>(
    "/api/documents",
  );
}

export function createDocument(title?: string) {
  return apiFetch<{ document: DocumentDetail }>("/api/documents", {
    method: "POST",
    body: JSON.stringify(title ? { title } : {}),
  });
}

export function getDocument(id: string) {
  return apiFetch<{ document: DocumentDetail }>(`/api/documents/${id}`);
}

export function renameDocument(id: string, title: string) {
  return apiFetch<{ document: DocumentDetail }>(`/api/documents/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

export function saveDocument(
  id: string,
  patch: { title?: string; content?: unknown },
) {
  return apiFetch<{ document: DocumentDetail }>(`/api/documents/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function deleteDocument(id: string) {
  return apiFetch<null>(`/api/documents/${id}`, { method: "DELETE" });
}

export const IMPORT_EXTENSIONS = [".txt", ".md"] as const;
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;

export function importDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  return apiFetch<{ document: DocumentDetail }>("/api/documents/import", {
    method: "POST",
    body: form,
  });
}

export function getImportExtension(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot).toLowerCase();
}

export function validateImportFile(file: File): string | null {
  const extension = getImportExtension(file.name);
  if (!(IMPORT_EXTENSIONS as readonly string[]).includes(extension)) {
    return `Unsupported file type. Allowed: ${IMPORT_EXTENSIONS.join(", ")}.`;
  }
  if (file.size <= 0) {
    return "The selected file is empty.";
  }
  if (file.size > IMPORT_MAX_BYTES) {
    return "File is too large. Maximum size is 2 MB.";
  }
  return null;
}

export function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}
