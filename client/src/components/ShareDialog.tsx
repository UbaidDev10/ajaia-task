import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../lib/api";
import { DEMO_ACCOUNTS } from "../lib/demo-accounts";
import {
  addShare,
  listShares,
  removeShare,
  updateShareRole,
  type ShareEntry,
  type ShareRole,
} from "../lib/shares";
import { ConfirmModal } from "./AppModal";
import { SelectMenu } from "./SelectMenu";
import "./ShareDialog.css";

type Props = {
  open: boolean;
  documentId: string;
  onClose: () => void;
};

const ROLE_OPTIONS = [
  { value: "viewer" as const, label: "Viewer" },
  { value: "editor" as const, label: "Editor" },
];

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function ShareDialog({ open, documentId, onClose }: Props) {
  const titleId = useId();
  const emailId = useId();
  const roleId = useId();
  const emailRef = useRef<HTMLInputElement>(null);

  const [shares, setShares] = useState<ShareEntry[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<ShareEntry | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setShares(null);
    setLoadError(null);
    setFormError(null);
    setEmail("");
    setRole("viewer");
    setPendingRemove(null);

    (async () => {
      try {
        const data = await listShares(documentId);
        if (!cancelled) setShares(data.shares);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof ApiError
              ? err.message
              : "Could not load sharing settings.",
          );
        }
      }
    })();

    const focusTimer = window.setTimeout(() => emailRef.current?.focus(), 40);
    return () => {
      cancelled = true;
      window.clearTimeout(focusTimer);
    };
  }, [open, documentId]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !pendingRemove) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, pendingRemove]);

  if (!open) return null;

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setFormError("Enter the email of someone with an account.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const { share } = await addShare(documentId, { email: trimmed, role });
      setShares((current) =>
        [...(current ?? []), share].sort((a, b) =>
          a.user.name.localeCompare(b.user.name),
        ),
      );
      setEmail("");
      setRole("viewer");
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Could not share document.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(entry: ShareEntry, nextRole: ShareRole) {
    if (nextRole === entry.role) return;
    setBusyUserId(entry.user.id);
    setFormError(null);
    try {
      const { share } = await updateShareRole(
        documentId,
        entry.user.id,
        nextRole,
      );
      setShares((current) =>
        (current ?? []).map((item) =>
          item.user.id === share.user.id ? share : item,
        ),
      );
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Could not update access.",
      );
    } finally {
      setBusyUserId(null);
    }
  }

  async function confirmRemove() {
    if (!pendingRemove) return;
    const entry = pendingRemove;
    setBusyUserId(entry.user.id);
    setFormError(null);
    try {
      await removeShare(documentId, entry.user.id);
      setShares((current) =>
        (current ?? []).filter((item) => item.user.id !== entry.user.id),
      );
      setPendingRemove(null);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Could not remove access.",
      );
    } finally {
      setBusyUserId(null);
    }
  }

  const suggestions = DEMO_ACCOUNTS.map((account) => account.email).join(", ");

  return (
    <>
      <div className="share-overlay" role="presentation" onClick={onClose}>
        <div
          className="share-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(event) => event.stopPropagation()}
        >
          <header className="share-dialog-head">
            <div>
              <p className="eyebrow">Access</p>
              <h2 id={titleId}>Share document</h2>
            </div>
            <button type="button" className="btn-text" onClick={onClose}>
              Close
            </button>
          </header>

          <form className="share-form" onSubmit={handleAdd}>
            <div className="share-fields">
              <label className="sr-only" htmlFor={emailId}>
                Email
              </label>
              <input
                ref={emailRef}
                id={emailId}
                type="email"
                autoComplete="off"
                placeholder="colleague@example.com"
                value={email}
                disabled={submitting}
                onChange={(event) => setEmail(event.target.value)}
              />
              <SelectMenu
                id={roleId}
                value={role}
                options={ROLE_OPTIONS}
                disabled={submitting}
                ariaLabel="Role"
                className="share-role-select"
                onChange={setRole}
              />
              <button
                type="submit"
                className="btn-secondary share-submit"
                disabled={submitting}
              >
                {submitting ? "Sharing…" : "Share"}
              </button>
            </div>
            <p className="share-hint">Demo accounts: {suggestions}</p>
          </form>

          {formError ? <p className="share-error">{formError}</p> : null}
          {loadError ? <p className="share-error">{loadError}</p> : null}

          <div className="share-list-wrap">
            {shares === null && !loadError ? (
              <p className="muted">Loading people…</p>
            ) : null}

            {shares?.length === 0 ? (
              <p className="share-empty">
                Only you can see this document. Add someone above to share it.
              </p>
            ) : null}

            {shares && shares.length > 0 ? (
              <ul className="share-list">
                {shares.map((entry) => {
                  const busy = busyUserId === entry.user.id;
                  return (
                    <li key={entry.user.id} className="share-row">
                      <span className="share-avatar" aria-hidden="true">
                        {initials(entry.user.name)}
                      </span>
                      <div className="share-person">
                        <span className="share-name">{entry.user.name}</span>
                        <span className="share-email">{entry.user.email}</span>
                      </div>
                      <SelectMenu
                        id={`share-role-${entry.user.id}`}
                        value={entry.role}
                        options={ROLE_OPTIONS}
                        disabled={busy}
                        ariaLabel={`Access for ${entry.user.name}`}
                        className="share-role-select"
                        onChange={(nextRole) =>
                          void handleRoleChange(entry, nextRole)
                        }
                      />
                      <button
                        type="button"
                        className="btn-text danger"
                        disabled={busy}
                        onClick={() => setPendingRemove(entry)}
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingRemove)}
        title="Remove access?"
        description={
          pendingRemove
            ? `${pendingRemove.user.name} will lose access to this document.`
            : ""
        }
        confirmLabel="Remove"
        danger
        busy={busyUserId === pendingRemove?.user.id}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => void confirmRemove()}
      />
    </>
  );
}
