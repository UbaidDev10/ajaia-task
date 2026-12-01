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
