import { apiFetch } from "./api";

export type ShareRole = "viewer" | "editor";

export type ShareEntry = {
  role: ShareRole;
  created_at: string;
  user: { id: string; email: string; name: string };
};

export function listShares(documentId: string) {
  return apiFetch<{ shares: ShareEntry[] }>(
    `/api/documents/${documentId}/shares`,
  );
}

export function addShare(
  documentId: string,
  input: { email: string; role: ShareRole },
) {
  return apiFetch<{ share: ShareEntry }>(
    `/api/documents/${documentId}/shares`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function updateShareRole(
  documentId: string,
  userId: string,
  role: ShareRole,
) {
  return apiFetch<{ share: ShareEntry }>(
    `/api/documents/${documentId}/shares/${userId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    },
  );
}

export function removeShare(documentId: string, userId: string) {
  return apiFetch<null>(`/api/documents/${documentId}/shares/${userId}`, {
    method: "DELETE",
  });
}
