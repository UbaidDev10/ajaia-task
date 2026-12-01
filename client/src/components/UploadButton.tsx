import { useRef, useState } from "react";
import { ApiError } from "../lib/api";
import {
  IMPORT_EXTENSIONS,
  importDocument,
  validateImportFile,
  type DocumentDetail,
} from "../lib/documents";

type Props = {
  disabled?: boolean;
  onImported: (document: DocumentDetail) => void;
  onError: (message: string) => void;
};

export function UploadButton({ disabled, onImported, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;

    const localError = validateImportFile(file);
    if (localError) {
      onError(localError);
      return;
    }

    setUploading(true);
    onError("");
    try {
      const { document } = await importDocument(file);
      onImported(document);
    } catch (err) {
      onError(
        err instanceof ApiError
          ? err.message
          : "Could not upload that file.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="upload-control">
      <input
        ref={inputRef}
        type="file"
        accept={IMPORT_EXTENSIONS.join(",")}
        hidden
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        className="btn-secondary home-upload"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? "Uploading…" : "Upload file"}
      </button>
      <p className="upload-hint">
        Supported: {IMPORT_EXTENSIONS.join(", ")} · max 2 MB
      </p>
    </div>
  );
}
