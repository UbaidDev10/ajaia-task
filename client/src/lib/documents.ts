import { ApiError, apiFetch, apiUrl } from "./api";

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
  revision: number;
  /** Base64-encoded Yjs state for live co-editing. */
  ydocState: string;
  owner: { id: string; name: string; email: string };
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

function filenameFromDisposition(header: string | null, fallback: string) {
  if (!header) return fallback;
  const utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      /* fall through */
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(header);
  return plainMatch?.[1]?.trim() || fallback;
}

/** Downloads the Markdown export for a document the current user can access. */
export async function downloadDocumentMarkdown(id: string, title: string) {
  const res = await fetch(apiUrl(`/api/documents/${id}/export.md`), {
    credentials: "include",
  });

  if (!res.ok) {
    let code = "REQUEST_FAILED";
    let message = `Export failed (${res.status})`;
    try {
      const body = (await res.json()) as {
        error?: { message?: string; code?: string };
      };
      code = body.error?.code ?? code;
      message = body.error?.message ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message);
  }

  const blob = await res.blob();
  const filename = filenameFromDisposition(
    res.headers.get("Content-Disposition"),
    `${title.trim() || "document"}.md`,
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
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
