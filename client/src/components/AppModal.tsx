import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import "./AppModal.css";

type BaseProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
};

export function AppModal({
  open,
  title,
  description,
  onClose,
  children,
}: BaseProps) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="app-modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="app-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="app-modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? (
              <p id={descriptionId} className="app-modal-copy">
                {description}
              </p>
            ) : null}
          </div>
          <button type="button" className="btn-text" onClick={onClose}>
            Close
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

type ConfirmProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger,
  busy,
  onCancel,
  onConfirm,
}: ConfirmProps) {
  return (
    <AppModal
      open={open}
      title={title}
      description={description}
      onClose={onCancel}
    >
      <div className="app-modal-actions">
        <button
          type="button"
          className="btn-secondary"
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={danger ? "btn-danger" : "btn-primary"}
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </AppModal>
  );
}

type PromptProps = {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  initialValue: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

export function PromptModal({
  open,
  title,
  description,
  label,
  initialValue,
  confirmLabel = "Save",
  cancelLabel = "Cancel",
  busy,
  onCancel,
  onConfirm,
}: PromptProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open, initialValue]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onConfirm(inputRef.current?.value ?? "");
  }

  return (
    <AppModal
      open={open}
      title={title}
      description={description}
      onClose={onCancel}
    >
      <form className="app-modal-form" onSubmit={handleSubmit}>
        <label htmlFor={inputId}>
          {label}
          <input
            ref={inputRef}
            id={inputId}
            defaultValue={initialValue}
            disabled={busy}
            autoComplete="off"
          />
        </label>
        <div className="app-modal-actions">
          <button
            type="button"
            className="btn-secondary"
            disabled={busy}
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? "Saving…" : confirmLabel}
          </button>
        </div>
      </form>
    </AppModal>
  );
}
